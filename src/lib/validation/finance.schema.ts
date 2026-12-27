import { z } from 'zod';

export const CASH_FLOW_TYPES = ['IN', 'OUT'] as const;

export const CASH_CATEGORIES = {
    IN: ['Iuran Kas Rutin', 'Donasi / Sponsor', 'Pemasukan Lainnya'],
    OUT: ['Konsumsi Kelas', 'Perlengkapan & Alat', 'Operasional Acara', 'Pengeluaran Lainnya'],
} as const;

const sendReceiptSchema = z.boolean().default(false);

export const recordCashTransactionSchema = z
    .object({
        type: z.enum(CASH_FLOW_TYPES, { message: 'Pilih jenis transaksi (IN / OUT)' }),
        memberId: z
            .union([z.uuid({ message: 'ID anggota tidak valid' }), z.literal('')])
            .optional()
            .transform((val) => (val ? val : undefined)),
        category: z.string().trim().min(2, { message: 'Kategori wajib diisi' }).max(100),
        // Wajib integer murni tanpa floating-point untuk akurasi buku besar keuangan.
        amount: z.coerce
            .number({ message: 'Nominal harus berupa angka bulat' })
            .int({ message: 'Nominal harus bilangan bulat (tanpa desimal)' })
            .positive({ message: 'Nominal harus lebih dari Rp 0' })
            .max(1_000_000_000, { message: 'Nominal melebihi batas maksimum' }),
        description: z.string().trim().min(3, { message: 'Keterangan minimal 3 karakter' }).max(500),
        sendReceipt: sendReceiptSchema,
    });

export type RecordCashTransactionInput = z.infer<typeof recordCashTransactionSchema>;

export const recordBatchDuesSchema = z.object({
    memberIds: z
        .array(z.uuid({ message: 'ID anggota tidak valid' }))
        .min(1, { message: 'Pilih minimal satu anggota untuk input massal.' })
        .max(1000),
    category: z.string().trim().max(100).transform((v) => v || 'Iuran Kas Rutin'),
    amount: z
        .number()
        .int({ message: 'Nominal iuran harus bilangan bulat positif.' })
        .positive({ message: 'Nominal iuran harus bilangan bulat positif.' })
        .max(1_000_000_000, { message: 'Nominal melebihi batas maksimum' }),
    description: z.string().trim().min(3, { message: 'Keterangan transaksi minimal 3 karakter.' }).max(500),
    sendReceipt: sendReceiptSchema,
});

export const setDuesChargesSchema = z.object({
    semesterId: z.uuid({ message: 'Semester tidak valid' }),
    charges: z
        .array(
            z.object({
                month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Bulan tidak valid' }),
                amount: z
                    .number({ message: 'Tarif harus berupa angka' })
                    .int({ message: 'Tarif harus bilangan bulat' })
                    .positive({ message: 'Tarif harus lebih dari Rp 0' })
                    .max(10_000_000, { message: 'Tarif melebihi batas maksimum' }),
            })
        )
        .max(24)
        .refine((charges) => new Set(charges.map((c) => c.month)).size === charges.length, {
            message: 'Bulan tidak boleh ganda',
        }),
});

export type SetDuesChargesInput = z.infer<typeof setDuesChargesSchema>;

export type RecordBatchDuesInput = z.infer<typeof recordBatchDuesSchema>;
