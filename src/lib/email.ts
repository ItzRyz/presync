import { after } from 'next/server';
import { Resend } from 'resend';
import { env } from '@/env';

export interface Email {
    to: string;
    subject: string;
    paragraphs: string[];
    action?: { label: string; url: string };
}

/** Email aktif hanya jika kunci dan pengirim Resend sudah diisi. */
export const isEmailEnabled = () => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

const escapeHtml = (text: string) =>
    text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function renderEmail({ subject, paragraphs, action }: Omit<Email, 'to'>) {
    const button = action
        ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="background:#4f46e5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p><p style="font-size:12px;color:#52525b">Jika tombol tidak bisa dibuka, salin alamat ini ke browser:<br>${escapeHtml(action.url)}</p>`
        : '';
    return {
        html: `<!doctype html><html lang="id"><body style="font-family:Arial,sans-serif;color:#18181b;line-height:1.6;max-width:560px;margin:0 auto;padding:24px"><h1 style="font-size:20px">${escapeHtml(subject)}</h1>${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}${button}<p style="font-size:12px;color:#52525b">PreSync, Informatics Study Club</p></body></html>`,
        text: [...paragraphs, ...(action ? [`${action.label}: ${action.url}`] : [])].join('\n\n'),
    };
}

/** Mengirim email dan mengembalikan jumlah yang diterima Resend. Tidak pernah melempar error. */
export async function sendEmails(emails: Email[]): Promise<number> {
    const { RESEND_API_KEY, EMAIL_FROM } = env;
    if (!RESEND_API_KEY || !EMAIL_FROM) return 0;

    const resend = new Resend(RESEND_API_KEY);
    let sent = 0;
    // Resend menerima maksimal 100 email per permintaan.
    for (let i = 0; i < emails.length; i += 100) {
        const chunk = emails.slice(i, i + 100);
        try {
            const { error } = await resend.batch.send(
                chunk.map((email) => ({
                    from: EMAIL_FROM,
                    to: email.to,
                    subject: email.subject,
                    ...renderEmail(email),
                }))
            );
            if (error) console.error('[Email] Ditolak Resend:', error.name, error.message);
            else sent += chunk.length;
        } catch (error) {
            console.error('[Email] Gagal menghubungi Resend:', error);
        }
    }
    return sent;
}

/** Menjalankan pekerjaan setelah balasan dikirim, supaya pengguna tidak menunggu. */
export function runInBackground(job: () => Promise<unknown>) {
    const safeJob = () => job().catch((error) => console.error('[Background]', error));
    try {
        after(safeJob);
    } catch {
        // Di luar permintaan Next.js, misalnya saat tes.
        void safeJob();
    }
}
