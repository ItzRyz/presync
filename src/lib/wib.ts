/** Tanggal kalender WIB (UTC+7, tanpa DST) dalam format YYYY-MM-DD, apa pun zona waktu server. */
export function wibDateKey(date: Date | string): string {
    return new Date(new Date(date).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Bulan kalender WIB dalam format YYYY-MM. */
export function wibMonthKey(date: Date | string): string {
    return wibDateKey(date).slice(0, 7);
}

/** Sapaan menurut jam WIB, apa pun zona waktu server. */
export function greeting(now = new Date()): string {
    const hour = (now.getUTCHours() + 7) % 24;
    if (hour < 11) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    return hour < 18 ? 'Selamat Sore' : 'Selamat Malam';
}
