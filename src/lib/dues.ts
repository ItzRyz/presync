import { CASH_CATEGORIES } from '@/lib/validation/finance.schema';

/** Satu-satunya kategori yang dihitung sebagai iuran; donasi tidak ikut. */
export const DUES_CATEGORY = CASH_CATEGORIES.IN[0];

/** Tarif satu bulan (YYYY-MM). Bulan tanpa tarif tidak ditagih. */
export type DuesCharge = { month: string; amount: number };

export type DuesMonth = DuesCharge & { paid: number };

export type DuesStatus = {
    /** Bulan yang ditagih sejak anggota bergabung, dari yang tertua, termasuk bulan mendatang. */
    months: DuesMonth[];
    currentMonth: string;
    /** Bulan berjalan, atau null jika tidak ditagih. */
    current: DuesMonth | null;
    /** Bulan sebelum bulan berjalan yang belum lunas. */
    arrears: DuesMonth[];
    /** Kekurangan sampai bulan berjalan. */
    owed: number;
    /** Uang yang melebihi tagihan sampai bulan berjalan. */
    prepaid: number;
    state: DuesState;
};

export type DuesState = 'PAID' | 'PARTIAL' | 'UNPAID' | 'NOT_BILLED';

const stateOf = (months: DuesMonth[]): DuesState => {
    if (months.length === 0) return 'NOT_BILLED';
    if (months.every((m) => m.paid >= m.amount)) return 'PAID';
    return months.some((m) => m.paid > 0 && m.paid < m.amount) ? 'PARTIAL' : 'UNPAID';
};

/** Uang menutup bulan tertua dulu, dan sisanya masuk ke bulan berikutnya. */
export function computeDues(
    charges: DuesCharge[],
    joinedMonth: string,
    totalPaid: number,
    currentMonth: string
): DuesStatus {
    let left = totalPaid;
    const months = charges
        .filter((charge) => charge.month >= joinedMonth)
        .sort((a, b) => a.month.localeCompare(b.month))
        .map(({ month, amount }) => {
            const paid = Math.min(left, amount);
            left -= paid;
            return { month, amount, paid };
        });

    const due = months.filter((m) => m.month <= currentMonth);
    const billed = due.reduce((sum, m) => sum + m.amount, 0);
    return {
        months,
        currentMonth,
        current: due.find((m) => m.month === currentMonth) ?? null,
        arrears: due.filter((m) => m.month < currentMonth && m.paid < m.amount),
        owed: Math.max(0, billed - totalPaid),
        prepaid: Math.max(0, totalPaid - billed),
        state: stateOf(due),
    };
}

export function duesLabel(state: DuesState, shortfall: number): string {
    if (state === 'PAID') return 'Lunas';
    if (state === 'NOT_BILLED') return 'Tidak ditagih';
    const amount = `Rp ${shortfall.toLocaleString('id-ID')}`;
    return state === 'PARTIAL' ? `Kurang ${amount}` : `Belum bayar · ${amount}`;
}

export const duesMonthLabel = (month: DuesMonth) => duesLabel(stateOf([month]), month.amount - month.paid);

const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "2026-12" menjadi "Desember 2026". */
export const monthName = (month: string) => monthFormatter.format(new Date(`${month}-01`));

/** Semua bulan (YYYY-MM) dari tanggal mulai sampai tanggal selesai. */
export function monthsBetween(startDate: string, endDate: string): string[] {
    const months: string[] = [];
    let [year, month] = startDate.split('-').map(Number);
    for (;;) {
        const key = `${year}-${String(month).padStart(2, '0')}`;
        if (key > endDate.slice(0, 7)) return months;
        months.push(key);
        if (++month > 12) {
            month = 1;
            year++;
        }
    }
}
