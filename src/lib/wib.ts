/** Tanggal kalender WIB (UTC+7, tanpa DST) dalam format YYYY-MM-DD, apa pun zona waktu server. */
export function wibDateKey(date: Date | string): string {
    return new Date(new Date(date).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Bulan kalender WIB dalam format YYYY-MM. */
export function wibMonthKey(date: Date | string): string {
    return wibDateKey(date).slice(0, 7);
}
