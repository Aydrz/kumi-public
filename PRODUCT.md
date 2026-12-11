# PRODUCT.md

## Identitas Produk
- **Nama Aplikasi:** KuMi
- **Subjudul:** Kuliah Kami
- **Tujuan:** Aplikasi web responsif dan PWA untuk mencatat tugas kuliah dan jadwal kuliah mingguan secara bersama oleh beberapa akun terpisah.
- **Bahasa Antarmuka:** Bahasa Indonesia sehari-hari yang jelas dan langsung ke inti.

## Pengguna & Akses
- **Akun:** Tanpa password bawaan.
  - Pada **Mode Demo Lokal** (tanpa konfigurasi Supabase), pengguna membuat akun lokal sendiri di browser dengan password minimal 10 karakter (disimpan dengan hash `PBKDF2-SHA256` + salt acak). Pengguna dapat membuat lebih dari satu akun lokal untuk menguji perilaku multi-akun.
  - Pada **Mode Cloud (Supabase)**, akun dikelola melalui Supabase Authentication milik masing-masing pengguna dan dihubungkan ke tabel `public.profiles`.
- **Kepemilikan Data:** Daftar tugas, mata kuliah, semester, dan jadwal kuliah dikelola bersama oleh semua anggota yang terdaftar. Status selesai tugas disimpan per akun di `public.tugas_selesai`, sehingga saat satu akun menandai tugas selesai, akun lain tetap melihat tugas tersebut belum selesai sampai menandainya sendiri.
- **Penanda Pembuat:** Menampilkan nama tampil pembuat dan pengubah terakhir pada kartu dan detail tugas.
- **Keamanan Akun:** Login username/email dan password (minimal 10 karakter) langsung menuju ruang kerja tanpa langkah PIN tambahan. Sesi tetap aktif di perangkat hingga pengguna keluar atau sesi kedaluwarsa.

## Cakupan Fitur
- **Beranda:** Kartu tanggal dan jam langsung sesuai zona waktu terkonfigurasi (`VITE_TIMEZONE`), ringkasan tugas belum selesai dan terlambat, serta daftar tugas aktif.
- **Tugas:** Tambah cepat dengan tombol Enter, pengelompokan otomatis (`Terlambat`, `Hari ini`, `Besok`, `Minggu ini`, `Nanti`, `Selesai`), filter mata kuliah dan jenis tugas, urutkan (deadline terdekat atau terbaru), pencarian judul/catatan, gestur geser kanan selesai (dengan Urungkan) dan geser kiri hapus, detail tugas, dan banyak link lampiran.
- **Jadwal:** Kartu jadwal kuliah terdekat dan daftar jadwal mingguan lengkap (`Senin` sampai `Minggu`) untuk semester aktif.
- **Kalender:** Tampilan Bulan dan Minggu, titik berwarna per mata kuliah untuk deadline tugas dan jadwal kuliah rutin, serta panel detail tanggal yang diketuk.
- **Kuliah:** Manajemen semester (satu semester aktif, semester lama bisa diarsipkan), CRUD mata kuliah (nama, kode/kelas, dosen, 8 pilihan warna label), jadwal kuliah mingguan multi-sesi, dan halaman detail per mata kuliah.
- **Pengaturan:** Tema (`Terang`, `Gelap`, `Sistem`), ubah nama tampil akun aktif, manajemen anggota penuh (CRUD: `Tambahkan User`, daftar anggota, `Ubah` username/nama tampil/password opsional, serta `Hapus` akun non-diri dengan perlindungan tugas bersama) khusus akun admin (`VITE_ADMIN_USERNAMES` / `ADMIN_USERNAMES`, atau akun pertama pada Mode Demo Lokal), pengingat Web Push dan jam ringkasan pagi, panduan pemasangan ke layar utama iPhone/iPad, Simpan & Pulihkan cadangan JSON (dengan cadangan pengaman otomatis sebelum menimpa data), daftar `Baru Dihapus` (soft delete 30 hari), Ganti password, dan Keluar.

## Zona Waktu & Ketahanan
- Semua tanggal disimpan sebagai UTC (`timestamptz`), lalu dihitung dan ditampilkan konsisten pada zona waktu IANA yang diatur melalui `VITE_TIMEZONE` (default `Asia/Jakarta` / WIB, dapat diubah ke `Asia/Makassar` / WITA, `Asia/Jayapura` / WIT, atau zona lain).
- Web Push terjadwal berjalan melalui Supabase Edge Function (`send-reminders`) dan `pg_cron` setiap 15 menit, disertai workflow keep-alive GitHub Actions untuk menjaga proyek Supabase Free tier tetap aktif.
- **Dual Adapter Seam:** Otomatis memakai Supabase jika `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` tersedia, atau otomatis beralih ke `LocalDemoAdapter` di browser tanpa perlu konfigurasi server.
