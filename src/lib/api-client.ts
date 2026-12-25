import { useRouter } from 'next/navigation';
import { hc, type ClientResponse } from 'hono/client';
import type { AppType } from '@/server/api/app';

export const { api } = hc<AppType>('/');

type Failure = { success: false; message: string };

/** Menunggu balasan API. Kegagalan jaringan dan server ikut menjadi `{ success: false, message }`. */
export async function send<T>(request: Promise<ClientResponse<T>>): Promise<T | Failure> {
    try {
        const response = await request;
        if (response.status === 401 && window.location.pathname !== '/login') {
            openFresh('/login');
        }
        return (await response.json()) as T | Failure;
    } catch {
        return { success: false, message: 'Tidak dapat terhubung ke server. Periksa koneksi Anda.' };
    }
}

/** Seperti `send`, lalu memuat ulang data halaman jika berhasil. */
export function useMutate() {
    const router = useRouter();
    return async <T extends { success: boolean }>(request: Promise<ClientResponse<T>>) => {
        const result = await send(request);
        if (result.success) router.refresh();
        return result;
    };
}

/** Pindah halaman secara penuh, supaya data pengguna sebelumnya tidak tersisa di browser. */
export function openFresh(path: string) {
    window.location.assign(path);
}

export async function logout() {
    await send(api.auth.logout.$post());
    openFresh('/login');
}
