-- =====================================================================
-- LaporWarga: view dan stored procedure (PostgreSQL 15+)
--
-- Struktur tabel dibuat oleh migrasi Prisma
-- (prisma/migrations/20261125131007_init/migration.sql).
-- File ini menambahkan objek database untuk laporan dan proses bisnis.
-- Jalankan setelah migrasi:
--   psql "$DATABASE_URL" -f database/views_dan_prosedur.sql
-- =====================================================================


-- ---------------------------------------------------------------------
-- VIEW 1: v_laporan_publik
-- Daftar laporan yang boleh dilihat publik, lengkap dengan kategori,
-- kelurahan, status, jumlah dukungan dan komentar.
-- Nama pelapor anonim disamarkan.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_laporan_publik AS
SELECT
  r.id,
  r.kode_tiket,
  r.judul,
  CASE WHEN r.is_anonim THEN 'Warga (anonim)' ELSE u.name END AS pelapor,
  c.name                                   AS kategori,
  a.name                                   AS kelurahan,
  s.name                                   AS status,
  (SELECT count(*) FROM upvotes  up WHERE up.report_id = r.id) AS jumlah_dukungan,
  (SELECT count(*) FROM comments cm WHERE cm.report_id = r.id) AS jumlah_komentar,
  r.created_at                             AS dibuat_pada
FROM reports r
JOIN users            u ON u.id = r.user_id
JOIN categories       c ON c.id = r.category_id
JOIN report_statuses  s ON s.id = r.status_id
LEFT JOIN areas       a ON a.id = r.area_id
WHERE r.is_publik = TRUE
  AND c.is_sensitive = FALSE
  AND s.code <> 'DITOLAK';


-- ---------------------------------------------------------------------
-- VIEW 2: v_kinerja_kategori
-- Rekap per kategori: total laporan, jumlah selesai, persentase selesai,
-- dan rata-rata waktu penyelesaian (jam).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_kinerja_kategori AS
WITH selesai AS (
  SELECT h.report_id, min(h.created_at) AS selesai_pada
  FROM status_histories h
  JOIN report_statuses s ON s.id = h.status_baru_id
  WHERE s.code = 'SELESAI'
  GROUP BY h.report_id
)
SELECT
  c.name                                           AS kategori,
  ag.name                                          AS dinas,
  c.sla_jam                                        AS target_respons_jam,
  count(r.id)                                      AS total_laporan,
  count(sl.report_id)                              AS total_selesai,
  round(100.0 * count(sl.report_id) / nullif(count(r.id), 0), 1) AS persen_selesai,
  round(avg(extract(epoch FROM sl.selesai_pada - r.created_at) / 3600)::numeric, 1) AS rata_jam_selesai
FROM categories c
LEFT JOIN agencies ag ON ag.id = c.agency_id
LEFT JOIN reports  r  ON r.category_id = c.id
LEFT JOIN selesai  sl ON sl.report_id = r.id
GROUP BY c.id, c.name, ag.name, c.sla_jam;


-- ---------------------------------------------------------------------
-- VIEW 3: v_laporan_terlambat
-- Laporan yang masih berstatus Diterima padahal sudah melewati
-- target respons (SLA) kategorinya.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_laporan_terlambat AS
SELECT
  r.kode_tiket,
  r.judul,
  c.name                                           AS kategori,
  c.sla_jam,
  round((extract(epoch FROM now() - r.created_at) / 3600)::numeric, 1) AS umur_jam,
  p.name                                           AS petugas
FROM reports r
JOIN categories      c ON c.id = r.category_id
JOIN report_statuses s ON s.id = r.status_id
LEFT JOIN users      p ON p.id = r.assigned_to
WHERE s.code = 'DITERIMA'
  AND now() - r.created_at > make_interval(hours => c.sla_jam);


-- ---------------------------------------------------------------------
-- VIEW 4: v_kinerja_petugas
-- Beban kerja dan hasil tiap petugas: laporan ditugaskan, sedang
-- diproses, selesai, dan rata-rata rating dari warga.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_kinerja_petugas AS
SELECT
  u.id                                             AS petugas_id,
  u.name                                           AS petugas,
  count(r.id)                                      AS total_ditugaskan,
  count(r.id) FILTER (WHERE s.code = 'DIPROSES')   AS sedang_diproses,
  count(r.id) FILTER (WHERE s.code = 'SELESAI')    AS selesai,
  round(avg(rt.nilai)::numeric, 2)                 AS rata_rating
FROM users u
JOIN roles ro             ON ro.id = u.role_id AND ro.name = 'petugas'
LEFT JOIN reports r       ON r.assigned_to = u.id
LEFT JOIN report_statuses s ON s.id = r.status_id
LEFT JOIN ratings rt      ON rt.report_id = r.id
GROUP BY u.id, u.name;


-- ---------------------------------------------------------------------
-- SP 1: sp_buat_laporan
-- Membuat laporan baru berstatus Diterima, membuat nomor tiket
-- LW-<tahun>-<id 5 digit>, dan mencatat riwayat status pertama.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_buat_laporan(
  p_user_id     INT,
  p_category_id INT,
  p_area_id     INT,
  p_judul       TEXT,
  p_deskripsi   TEXT,
  p_latitude    NUMERIC,
  p_longitude   NUMERIC,
  p_alamat      TEXT,
  p_is_anonim   BOOLEAN,
  INOUT p_kode_tiket TEXT DEFAULT NULL
)
LANGUAGE plpgsql AS $$
DECLARE
  v_id        INT;
  v_status_id INT;
BEGIN
  IF length(trim(p_judul)) < 5 THEN
    RAISE EXCEPTION 'Judul laporan minimal 5 karakter';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM categories WHERE id = p_category_id AND is_active) THEN
    RAISE EXCEPTION 'Kategori % tidak aktif atau tidak ditemukan', p_category_id;
  END IF;

  SELECT id INTO v_status_id FROM report_statuses WHERE code = 'DITERIMA';
  v_id := nextval(pg_get_serial_sequence('reports', 'id'));
  p_kode_tiket := 'LW-' || extract(year FROM now())::int || '-' || lpad(v_id::text, 5, '0');

  INSERT INTO reports (id, kode_tiket, user_id, category_id, area_id, status_id,
                       judul, deskripsi, latitude, longitude, alamat, is_anonim, updated_at)
  VALUES (v_id, p_kode_tiket, p_user_id, p_category_id, p_area_id, v_status_id,
          p_judul, p_deskripsi, p_latitude, p_longitude, p_alamat, p_is_anonim, now());

  INSERT INTO status_histories (report_id, status_lama_id, status_baru_id, changed_by, catatan)
  VALUES (v_id, NULL, v_status_id, p_user_id, 'Laporan dibuat oleh warga.');
END;
$$;


-- ---------------------------------------------------------------------
-- SP 2: sp_ubah_status
-- Mengubah status laporan sesuai alur yang sah:
--   Diterima -> Diverifikasi / Ditolak
--   Diverifikasi -> Diproses / Ditolak
--   Diproses -> Selesai
-- Status Selesai dan Ditolak wajib memakai catatan.
-- Riwayat dicatat dan pelapor mendapat notifikasi.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_ubah_status(
  p_report_id  INT,
  p_status_baru TEXT,
  p_changed_by INT,
  p_catatan    TEXT DEFAULT NULL
)
LANGUAGE plpgsql AS $$
DECLARE
  v_lama_code TEXT;
  v_lama_id   INT;
  v_baru_id   INT;
  v_baru_name TEXT;
  v_pelapor   INT;
  v_tiket     TEXT;
BEGIN
  SELECT s.code, s.id, r.user_id, r.kode_tiket
    INTO v_lama_code, v_lama_id, v_pelapor, v_tiket
  FROM reports r JOIN report_statuses s ON s.id = r.status_id
  WHERE r.id = p_report_id
  FOR UPDATE OF r;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Laporan % tidak ditemukan', p_report_id;
  END IF;

  IF NOT (
       (v_lama_code = 'DITERIMA'     AND p_status_baru IN ('DIVERIFIKASI', 'DITOLAK'))
    OR (v_lama_code = 'DIVERIFIKASI' AND p_status_baru IN ('DIPROSES', 'DITOLAK'))
    OR (v_lama_code = 'DIPROSES'     AND p_status_baru = 'SELESAI')
  ) THEN
    RAISE EXCEPTION 'Perubahan status % -> % tidak diizinkan', v_lama_code, p_status_baru;
  END IF;

  IF p_status_baru IN ('SELESAI', 'DITOLAK') AND coalesce(length(trim(p_catatan)), 0) = 0 THEN
    RAISE EXCEPTION 'Status % wajib disertai catatan', p_status_baru;
  END IF;

  SELECT id, name INTO v_baru_id, v_baru_name FROM report_statuses WHERE code = p_status_baru;

  UPDATE reports SET status_id = v_baru_id, updated_at = now() WHERE id = p_report_id;

  INSERT INTO status_histories (report_id, status_lama_id, status_baru_id, changed_by, catatan)
  VALUES (p_report_id, v_lama_id, v_baru_id, p_changed_by, p_catatan);

  INSERT INTO notifications (user_id, report_id, judul, isi)
  VALUES (v_pelapor, p_report_id,
          'Status laporan ' || v_tiket || ': ' || v_baru_name,
          coalesce(p_catatan, 'Status laporanmu diperbarui menjadi ' || v_baru_name || '.'));
END;
$$;


-- ---------------------------------------------------------------------
-- SP 3: sp_tugaskan_petugas
-- Menugaskan laporan ke seorang petugas. Pengguna yang ditugaskan
-- harus berperan petugas dan masih aktif. Petugas mendapat notifikasi.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_tugaskan_petugas(
  p_report_id  INT,
  p_petugas_id INT
)
LANGUAGE plpgsql AS $$
DECLARE
  v_tiket TEXT;
  v_judul TEXT;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM users u JOIN roles ro ON ro.id = u.role_id
    WHERE u.id = p_petugas_id AND ro.name = 'petugas' AND u.is_active
  ) THEN
    RAISE EXCEPTION 'Pengguna % bukan petugas aktif', p_petugas_id;
  END IF;

  UPDATE reports SET assigned_to = p_petugas_id, updated_at = now()
  WHERE id = p_report_id
  RETURNING kode_tiket, judul INTO v_tiket, v_judul;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Laporan % tidak ditemukan', p_report_id;
  END IF;

  INSERT INTO notifications (user_id, report_id, judul, isi)
  VALUES (p_petugas_id, p_report_id, 'Tugas baru: ' || v_tiket, 'Kamu ditugaskan menangani laporan "' || v_judul || '".');
END;
$$;


-- ---------------------------------------------------------------------
-- SP 4: fn_rekap_wilayah
-- Rekap laporan per kelurahan dalam rentang tanggal tertentu.
-- Dibuat sebagai function karena mengembalikan tabel hasil.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_rekap_wilayah(p_dari DATE, p_sampai DATE)
RETURNS TABLE (
  kelurahan      TEXT,
  total          BIGINT,
  diterima       BIGINT,
  diproses       BIGINT,
  selesai        BIGINT,
  ditolak        BIGINT
)
LANGUAGE sql STABLE AS $$
  SELECT
    coalesce(a.name, '(tanpa wilayah)'),
    count(*),
    count(*) FILTER (WHERE s.code IN ('DITERIMA', 'DIVERIFIKASI')),
    count(*) FILTER (WHERE s.code = 'DIPROSES'),
    count(*) FILTER (WHERE s.code = 'SELESAI'),
    count(*) FILTER (WHERE s.code = 'DITOLAK')
  FROM reports r
  JOIN report_statuses s ON s.id = r.status_id
  LEFT JOIN areas a      ON a.id = r.area_id
  WHERE r.created_at >= p_dari
    AND r.created_at <  p_sampai + 1
  GROUP BY a.name
  ORDER BY count(*) DESC;
$$;


-- =====================================================================
-- Contoh pemakaian
-- =====================================================================
-- SELECT * FROM v_laporan_publik ORDER BY dibuat_pada DESC;
-- SELECT * FROM v_kinerja_kategori ORDER BY total_laporan DESC;
-- SELECT * FROM v_laporan_terlambat;
-- SELECT * FROM v_kinerja_petugas;
--
-- CALL sp_buat_laporan(6, 2, 15, 'Sampah menumpuk di Jl. Melati',
--      'Sudah tiga hari tidak diangkut.', -6.9175, 107.6191, 'Jl. Melati No. 4', FALSE, NULL);
-- CALL sp_tugaskan_petugas(5, 5);
-- CALL sp_ubah_status(5, 'SELESAI', 5, 'Lubang sudah ditambal.');
-- SELECT * FROM fn_rekap_wilayah('2026-11-01', '2026-11-30');
