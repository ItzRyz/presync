import { redirect } from 'next/navigation';
import { connection } from 'next/server';

export default async function AttendanceScanRedirectPage({
    searchParams,
}: {
    searchParams: Promise<{ sessionId?: string }>;
}) {
    await connection();
    const { sessionId } = await searchParams;
    redirect(sessionId ? `/classes/scan?sessionId=${encodeURIComponent(sessionId)}` : '/classes/scan');
}
