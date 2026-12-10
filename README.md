<div align="center">

<h1>KuMi (Kuliah Kami)</h1>

<p><strong>Aplikasi web dan PWA pencatat tugas serta jadwal kuliah bersama dengan status selesai per akun.</strong></p>

<p>
  <img src="https://img.shields.io/badge/React-19-18181B?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-18181B?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6-18181B?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-18181B?style=flat-square&logo=tailwindcss&logoColor=06B6D4" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-18181B?style=flat-square&logo=supabase&logoColor=3ECF8E" alt="Supabase" />
  <img src="https://img.shields.io/badge/PWA-Web_Push-C2410C?style=flat-square" alt="PWA Web Push" />
  <img src="https://img.shields.io/badge/License-MIT-15803D?style=flat-square" alt="MIT License" />
</p>

</div>

---

**KuMi (Kuliah Kami)** adalah aplikasi web responsif dan Progressive Web App (PWA) untuk mengelola daftar tugas, jadwal kuliah mingguan, kalender akademik, serta arsip semester secara bersama dalam satu ruang kerja.

Seluruh mata kuliah, jadwal, dan daftar tugas dibagikan ke semua akun dalam proyek yang sama, sementara **status selesai setiap tugas dicatat terpisah per akun**. Saat satu anggota mencentang tugas sebagai selesai, anggota lain tetap melihat tugas tersebut sebagai belum selesai sampai menyelesaikannya sendiri.

Edisi publik ini tidak memuat database pribadi, data kampus, nama pengguna bawaan, password default, maupun PIN bawaan. Kamu bisa langsung mencobanya di browser dengan akun lokal buatan sendiri atau menghubungkannya ke proyek Supabase milikmu sendiri.

---

## Mode Operasi

KuMi menggunakan pola *Dual Adapter Seam* (`src/data/supabaseAdapter.ts` dan `src/data/localDemoAdapter.ts`):

| Mode | Kondisi Aktif | Penyimpanan Data | Akun & Autentikasi |
| :--- | :--- | :--- | :--- |
| **Mode Demo Lokal** | `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` kosong | `localStorage` browser lokal | Pengguna membuat akun lokal sendiri di layar login (password min. 10 karakter, di-hash `PBKDF2-SHA256`). Tidak ada password bawaan. |
| **Mode Cloud (Supabase)** | `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` terisi di `.env.local` atau env host | PostgreSQL Supabase + Row Level Security (RLS) | Login memakai Supabase Auth dengan akun yang kamu buat di proyek Supabase milikmu sendiri. |

---

## Fitur Utama

### 1. Ruang Kerja Bersama, Selesai Per Akun
- Daftar semester, mata kuliah, jadwal kuliah, subtugas, dan detail tugas dikelola bersama.
- Tabel `public.tugas_selesai` memisahkan status selesai untuk masing-masing akun, lengkap dengan informasi anggota yang sudah menyelesaikan tugas pada halaman detail.
- Pengingat Web Push otomatis berhenti hanya untuk akun yang sudah menandai tugas selesai.

### 2. Beranda & Daftar Tugas Cepat
- Kartu tanggal split kaca buram (`FrostedDateCard`) dengan jam langsung sesuai zona waktu terkonfigurasi (`VITE_TIMEZONE`), ringkasan tugas belum selesai, dan penanda tugas terlambat.
- Tambah cepat tugas dengan tombol `Enter`, pengelompokan otomatis (`Terlambat`, `Hari ini`, `Besok`, `Minggu ini`, `Nanti`, `Selesai`), filter mata kuliah & jenis tugas, pencarian judul/catatan, serta pengurutan berdasarkan deadline terdekat atau terbaru.
- Gestur geser kanan untuk menandai selesai (dilengkapi tombol `Urungkan`) dan geser kiri untuk memindahkan tugas ke tong sampah 30 hari.

### 3. Jadwal Kuliah Mingguan & Kalender
- Halaman **Jadwal** menampilkan kartu **Jadwal kuliah terdekat** (otomatis menghitung sesi berikutnya berdasarkan hari dan jam saat ini) serta daftar jadwal mingguan dari `Senin` sampai `Minggu`.
- Halaman **Kalender** mendukung tampilan **Bulan** dan **Minggu** dengan titik warna mata kuliah untuk setiap deadline tugas dan jadwal kelas rutin pada rentang semester aktif.

### 4. Manajemen Semester & Mata Kuliah
- Mendukung banyak semester (satu semester aktif, semester lama otomatis diarsipkan).
- Pengaturan kode/kelas, nama dosen, 8 pilihan warna label dengan kontras WCAG AA (mode terang & gelap), serta jadwal multi-sesi per mata kuliah.

### 5. Keamanan Perangkat Tanpa Kredensial Bawaan
- Password akun minimal 10 karakter.
- Kunci PIN 6 digit lokal per perangkat memakai `PBKDF2-SHA256` (100.000 iterasi + salt acak 16 byte). Tidak ada PIN bawaan: pengguna langsung membuat PIN sendiri saat pertama kali masuk.
- Validasi otomatis menolak PIN lemah, angka berulang (`111111`), pola berulang (`454545`), dan angka berurutan (`123456`, `654321`).
- Salah memasukkan PIN 5 kali menghapus sesi perangkat, dan layar mengunci otomatis setelah 5 menit di latar belakang.

### 6. Cadangan JSON, Soft Delete 30 Hari & Web Push PWA
- **Simpan & Pulihkan Cadangan JSON:** Validasi skema ketat (`src/core/backupSchema.ts`) dan pengunduhan cadangan pengaman otomatis sebelum data ditimpa.
- **Baru Dihapus (30 Hari):** Tugas yang dihapus disimpan sementara selama 30 hari sebelum dibersihkan permanen.
- **PWA & Web Push:** Mendukung pemasangan ke layar utama ponsel/desktop dan pengingat terjadwal (H-3, H-1, 30 menit sebelum kuliah, serta ringkasan pagi) lewat Supabase Edge Function + `pg_cron`.

---

## Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| Frontend | React 19, TypeScript 5.7, Vite 6 |
| Styling & Motion | Tailwind CSS v4, Framer Motion 12, `@fontsource/montserrat`, `@fontsource/poppins` |
| PWA & Service Worker | `vite-plugin-pwa`, Workbox (`injectManifest`) |
| Backend Cloud (Opsional) | Supabase (PostgreSQL, Auth, RLS, Vault, `pg_cron`, Edge Functions Deno) |
| Pengujian | Vitest 3, Testing Library React, jsdom |

---

## Struktur Proyek

```text
.
├── .env.example                                  # Templat variabel lingkungan (tanpa rahasia)
├── .github/workflows/keep-alive.yml              # Keep-alive opsional Supabase Free tier
├── LICENSE                                       # Lisensi MIT
├── DESIGN.md                                     # Sistem desain, tipografi, dan token warna
├── PRODUCT.md                                    # Ringkasan fitur dan spesifikasi produk
├── index.html                                    # Entry HTML & inisialisasi tema
├── public/icons/                                 # Ikon aplikasi & PWA
├── src/
│   ├── App.tsx                                   # Router utama & tata letak aplikasi
│   ├── components/                               # Komponen UI (AppShell, FrostedDateCard, TaskCard, dll.)
│   ├── context/AppContext.tsx                    # State global, sesi, PIN gate, dan operasi data
│   ├── core/
│   │   ├── appDate.ts                            # Konversi zona waktu IANA & kalkulasi jadwal mingguan
│   │   ├── backupSchema.ts                       # Validasi ekspor/impor cadangan JSON v1
│   │   ├── courseColors.ts                       # 8 palet warna mata kuliah WCAG AA
│   │   ├── motion.ts                             # Konfigurasi animasi pegas
│   │   └── pinSecurity.ts                        # Validasi PIN, PBKDF2-SHA256, lockout & auto-lock
│   ├── data/
│   │   ├── localDemoAdapter.ts                   # Adapter browser lokal (akun buatan pengguna)
│   │   ├── pushClient.ts                         # Registrasi Web Push & Service Worker
│   │   ├── repository.ts                         # Kontrak repositori & pemetaan email internal
│   │   └── supabaseAdapter.ts                    # Adapter Supabase PostgreSQL + Auth
│   ├── pages/                                    # Beranda, Tugas, Jadwal, Kalender, Kuliah, Pengaturan, Login, PIN
│   ├── styles/                                   # Token warna tema terang/gelap & gaya global
│   ├── sw.ts                                     # Service Worker precaching & handler push
│   └── types/domain.ts                           # Definisi tipe domain TypeScript
├── supabase/
│   ├── migrations/
│   │   ├── 202611190001_init_kumi_schema.sql     # Skema tabel inti + RLS + trigger
│   │   ├── 202611190002_pg_cron_reminders.sql    # Penjadwalan pg_cron + Vault + pembersihan 30 hari
│   │   └── 202611210001_per_user_task_completion.sql # Tabel & RLS status selesai per akun
│   ├── functions/send-reminders/index.ts         # Edge Function Web Push terjadwal
│   └── seed_example.sql                          # Templat SQL pengisian profil & contoh semester
└── tests/                                        # 5 suite pengujian unit & integrasi UI
```

---

## Menjalankan Lokal (Mode Demo Lokal)

Prasyarat: **Node.js 20+** dan **npm**.

```bash
git clone https://github.com/Aydrz/kumi-public.git
cd kumi-public
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite (biasanya `http://localhost:5173`).

1. Karena `.env.local` belum dibuat, aplikasi otomatis berjalan di **Mode Demo Lokal**.
2. Di layar pertama, buat akun lokal pertamamu (nama tampil, username, dan password minimal 10 karakter).
3. Setelah akun dibuat, atur PIN 6 digit pribadimu untuk perangkat tersebut.
4. Untuk menguji fitur **selesai per akun**, klik **Pengaturan -> Keluar**, pilih tab **Buat Akun**, buat akun lokal kedua, lalu bandingkan status selesai pada tugas yang sama.

---

## Konfigurasi Variabel Lingkungan

Salin `.env.example` menjadi `.env.local` saat ingin menghubungkan KuMi ke proyek Supabase milikmu sendiri:

```bash
cp .env.example .env.local
```

| Variabel | Wajib | Default | Fungsi |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Mode Cloud | *(kosong)* | URL proyek Supabase (`https://<project-ref>.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Mode Cloud | *(kosong)* | Anon/Publishable Key proyek Supabase milikmu. |
| `VITE_VAPID_PUBLIC_KEY` | Opsional | *(kosong)* | Kunci publik VAPID untuk mengaktifkan notifikasi Web Push. |
| `VITE_TIMEZONE` | Opsional | `Asia/Jakarta` | Zona waktu IANA (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`, dll.). |
| `VITE_TIMEZONE_LABEL` | Opsional | *(otomatis)* | Label singkat zona waktu (otomatis `WIB`/`WITA`/`WIT` untuk zona Indonesia). |
| `VITE_AUTH_EMAIL_DOMAIN` | Opsional | `kumi.local` | Domain email internal jika login memakai username tanpa `@`. |

---

## Setup Produksi Mandiri (Supabase)

### 1. Buat Proyek & Jalankan Migrasi SQL
1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Buka **SQL Editor** dan jalankan ketiga file migrasi berikut secara berurutan:
   - `supabase/migrations/202611190001_init_kumi_schema.sql`
   - `supabase/migrations/202611190002_pg_cron_reminders.sql`
   - `supabase/migrations/202611210001_per_user_task_completion.sql`

### 2. Buat Akun Pengguna & Isi Profil
1. Di **Authentication -> Providers -> Email**, nonaktifkan *Confirm email* atau centang **Auto Confirm User** saat membuat akun manual. (Disarankan mematikan pendaftaran publik jika ruang kerja bersifat privat.)
2. Di **Authentication -> Users -> Add user**, buat akun anggota dengan password kuat minimal 10 karakter.
   - Jika ingin login menggunakan username singkat (misal `rina`), gunakan format email `<username>@<VITE_AUTH_EMAIL_DOMAIN>` (default: `rina@kumi.local`). Kamu juga bisa langsung memakai alamat email biasa.
3. Buka `supabase/seed_example.sql`, ganti seluruh placeholder `<...>` dengan email, username, dan nama tampil milikmu, lalu jalankan di **SQL Editor**.

### 3. Web Push & Edge Function (Opsional)
1. Buat pasangan kunci VAPID sendiri secara lokal:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Simpan `Public Key` ke `VITE_VAPID_PUBLIC_KEY` di `.env.local` dan pengaturan environment host.
3. Deploy Edge Function `send-reminders` ke proyek Supabase milikmu dan atur secret berikut (melalui `supabase secrets set` atau Supabase Vault):
   - `KUMI_CRON_SECRET`: token acak panjang untuk mengamankan endpoint cron.
   - `VAPID_PUBLIC_KEY`: kunci publik VAPID.
   - `VAPID_PRIVATE_KEY`: kunci privat VAPID.
   - `VAPID_SUBJECT`: alamat kontak VAPID (contoh: `mailto:admin@domainmu.com`).
   - `APP_TIMEZONE` *(opsional)*: zona waktu IANA Edge Function (default `Asia/Jakarta`).
4. Simpan URL proyek dan token cron ke Supabase Vault agar `pg_cron` bisa memanggil Edge Function setiap 15 menit:
   ```sql
   select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'kumi_project_url');
   select vault.create_secret('<TOKEN_ACAK_CRON>', 'kumi_cron_secret');
   ```

---

## Deploy ke Vercel & Keep-Alive

### Deploy Vercel
1. Hubungkan repositori ini ke [Vercel](https://vercel.com/) dengan framework preset **Vite** (konfigurasi rewrite SPA dan header cache sudah tersedia di `vercel.json`).
2. Tambahkan variabel lingkungan (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, `VITE_TIMEZONE`) pada pengaturan proyek Vercel.
3. Deploy produksi.

### Keep-Alive Supabase Free Tier (Opsional)
Workflow `.github/workflows/keep-alive.yml` melakukan ping ringan ke endpoint health Supabase setiap 3 hari sekali agar proyek Free tier tidak jeda otomatis. Tambahkan dua *Repository Secrets* di GitHub jika ingin mengaktifkannya:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

---

## Pengujian & Build

```bash
npm run typecheck   # Pemeriksaan tipe TypeScript
npm test            # Menjalankan seluruh suite Vitest (unit & integrasi UI)
npm run build       # Build produksi Vite + Service Worker PWA
```

| Suite Test | Cakupan |
| :--- | :--- |
| `tests/appDate.test.ts` | Konversi UTC ke zona waktu IANA (WIB/WITA/WIT), pengelompokan deadline, grid kalender, dan jadwal kuliah mingguan. |
| `tests/pinSecurity.test.ts` | Validasi PIN kuat, hashing PBKDF2-SHA256 dengan salt acak, lockout 5 percobaan, dan auto-lock 5 menit. |
| `tests/backupSchema.test.ts` | Ekspor/impor cadangan JSON v1, validasi skema ketat, kompatibilitas cadangan lama, dan deteksi cadangan usang. |
| `tests/localDemoAdapter.test.ts` | Registrasi & autentikasi lokal PBKDF2 tanpa akun bawaan, CRUD tugas/matkul/subtugas, soft delete, dan selesai per akun. |
| `tests/perUserCompletionUi.test.tsx` | Integrasi penuh `AppProvider` + `TaskDetailSheet` untuk memastikan isolasi status selesai antar-akun. |

---

## Privasi & Keamanan Rilis Publik

- Tidak ada file `.env`, kunci API, URL database pribadi, maupun riwayat commit privat di dalam repositori ini.
- Tidak ada akun bawaan, password default, maupun PIN default di dalam kode sumber atau SQL.
- Seluruh contoh mata kuliah, dosen, dan tugas pada Mode Demo Lokal bersifat fiktif dan hanya disimpan di browser pengguna masing-masing.

---

## Lisensi

Dirilis di bawah lisensi **MIT**. Lihat berkas [LICENSE](./LICENSE) untuk rincian lengkap.
