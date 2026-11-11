-- ============================================================================
-- SUPABASE POSTGRESQL SEED, AUTH TRIGGER, & MONTHLY LEDGER VIEW (PRESYNC ISC)
-- ============================================================================

-- 1. Seed 3 Divisi Utama
INSERT INTO public.divisions (code, prefix_code, name, description)
VALUES
  ('WEB_DEV', '01', 'Web Development', 'Divisi Pengembangan Aplikasi Web'),
  ('UI_UX',   '02', 'UI/UX',           'Divisi Desain Antarmuka & Pengalaman Pengguna'),
  ('ML',      '03', 'Machine Learning','Divisi Kecerdasan Buatan & Machine Learning')
ON CONFLICT (code) DO NOTHING;

-- 2. Seed 4 Role RBAC
INSERT INTO public.roles (code, name, description)
VALUES
  ('ADMIN',         'Administrator',  'Akses penuh seluruh modul dan manajemen role'),
  ('CLASS_MANAGER', 'Pengelola Kelas','Manajemen kelas, sesi pertemuan, dan scan absensi'),
  ('TREASURER',     'Bendahara',      'Pencatatan uang kas masuk/keluar dan buku besar'),
  ('MEMBER',        'Anggota',        'Anggota aktif pemilik kartu QR & Barcode 128')
ON CONFLICT (code) DO NOTHING;

-- 3. Sequence nomor urut anggota untuk barcode_id (contoh: 001..999)
CREATE SEQUENCE IF NOT EXISTS public.isc_member_barcode_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.user_barcode_seq START 1;

-- 4. Trigger Function: Otomatis buat public.users + barcode_id (ISC2601009) + role MEMBER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_div_code    VARCHAR(20);
  v_division_id UUID;
  v_prefix_code VARCHAR(2);
  v_year_2d     TEXT;
  v_seq_3d      TEXT;
  v_barcode_id  VARCHAR(32);
  v_member_role UUID;
BEGIN
  v_div_code := COALESCE(NEW.raw_user_meta_data->>'division_code', 'WEB_DEV');

  SELECT id, prefix_code
    INTO v_division_id, v_prefix_code
    FROM public.divisions
   WHERE code = v_div_code
   LIMIT 1;

  IF v_prefix_code IS NULL THEN
    v_prefix_code := '01';
  END IF;

  v_year_2d := TO_CHAR(NOW(), 'YY');
  v_seq_3d  := LPAD(NEXTVAL('public.isc_member_barcode_seq')::TEXT, 3, '0');
  v_barcode_id := 'ISC' || v_year_2d || v_prefix_code || v_seq_3d;

  INSERT INTO public.users (id, email, full_name, barcode_id, division_id, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    v_barcode_id,
    v_division_id,
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_member_role FROM public.roles WHERE code = 'MEMBER' LIMIT 1;

  IF v_member_role IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (NEW.id, v_member_role)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. View Rekapitulasi Kas Bulanan (vw_monthly_cash_ledger)
CREATE OR REPLACE VIEW public.vw_monthly_cash_ledger AS
SELECT
  TO_CHAR(DATE_TRUNC('month', transaction_date), 'YYYY-MM') AS month_key,
  COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE 0 END), 0)::INTEGER AS total_in,
  COALESCE(SUM(CASE WHEN type = 'OUT' THEN amount ELSE 0 END), 0)::INTEGER AS total_out,
  COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE -amount END), 0)::INTEGER AS net_change,
  COUNT(*)::INTEGER AS tx_count
FROM public.cash_transactions
GROUP BY DATE_TRUNC('month', transaction_date)
ORDER BY month_key DESC;
