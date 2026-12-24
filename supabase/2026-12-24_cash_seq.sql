-- Nomor urut tetap untuk buku kas. Jalankan sekali di database yang sudah ada,
-- SEBELUM men-deploy kode yang memakai kolom seq. Aman dijalankan ulang.
BEGIN;

LOCK TABLE public.cash_transactions IN ACCESS EXCLUSIVE MODE;

ALTER TABLE public.cash_transactions ADD COLUMN IF NOT EXISTS seq SERIAL NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_tx_seq ON public.cash_transactions (seq);

-- Hitung ulang saldo berjalan yang mungkin salah akibat iuran massal.
UPDATE public.cash_transactions t
   SET balance_after = r.running,
       balance_before = r.running - r.delta
  FROM (
    SELECT id,
           CASE WHEN type = 'IN' THEN amount ELSE -amount END AS delta,
           SUM(CASE WHEN type = 'IN' THEN amount ELSE -amount END) OVER (ORDER BY seq) AS running
      FROM public.cash_transactions
  ) r
 WHERE r.id = t.id;

COMMIT;
