-- Contoh templat pengisian profil & data awal KuMi (Supabase SQL Editor).
--
-- PENTING:
-- 1. Buat akun pengguna terlebih dahulu di Supabase Dashboard -> Authentication -> Users
--    (centang "Auto Confirm User" dan tentukan password kuat milikmu sendiri, minimal 10 karakter).
-- 2. Ganti seluruh placeholder <...> di bawah ini dengan data akunmu sendiri sebelum dijalankan.
-- 3. Jangan pernah menyimpan kredensial atau data pribadi ke repositori publik.

-- 1. Tautkan akun auth.users ke tabel public.profiles
--    Contoh email internal default: <username>@kumi.local (sesuaikan dengan VITE_AUTH_EMAIL_DOMAIN)
insert into public.profiles (id, username, nama_tampil, jam_ringkasan_pagi)
select id, '<USERNAME_1>', '<NAMA_TAMPIL_1>', '07:00'
from auth.users
where email = '<EMAIL_ANGGOTA_1>'
on conflict (id) do update
  set username = excluded.username,
      nama_tampil = excluded.nama_tampil;

-- Opsional: tambahkan anggota kedua atau seterusnya
-- insert into public.profiles (id, username, nama_tampil, jam_ringkasan_pagi)
-- select id, '<USERNAME_2>', '<NAMA_TAMPIL_2>', '07:00'
-- from auth.users
-- where email = '<EMAIL_ANGGOTA_2>'
-- on conflict (id) do update
--   set username = excluded.username,
--       nama_tampil = excluded.nama_tampil;

-- 2. (Opsional) Buat satu semester aktif awal agar tab Kuliah dan Jadwal siap diisi
with new_sem as (
  insert into public.semester (nama, mulai, selesai, aktif)
  values ('Semester Ganjil 2026/2027', '2026-09-01', '2027-01-31', true)
  returning id
),
sample_courses as (
  insert into public.mata_kuliah (semester_id, nama, kode, dosen, warna)
  select id, 'Pemrograman Web', 'IF-301 · Kelas A', 'Dosen Pengampu A', 'cobalt' from new_sem
  union all
  select id, 'Basis Data Lanjut', 'IF-302 · Kelas A', 'Dosen Pengampu B', 'emerald' from new_sem
  returning id, nama
)
insert into public.jadwal_kuliah (mata_kuliah_id, hari, jam_mulai, jam_selesai)
select id, 1, '08:00', '09:40' from sample_courses where nama = 'Pemrograman Web'
union all
select id, 2, '10:00', '11:40' from sample_courses where nama = 'Basis Data Lanjut';
