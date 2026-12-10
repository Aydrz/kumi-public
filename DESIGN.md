# DESIGN.md

## Arah Visual: Editorial Hangat & Kontras Tinggi
1. **Struktur & Tipografi (`Poppins` + `Montserrat`):**
   - `Montserrat` dipakai untuk judul dan angka besar (`300`, `400`, `600`, `700`, tracking rapat `-0.025em`) dipadukan `Poppins` untuk teks antarmuka dan isi (`14px` body compact, `tabular-nums` pada tanggal, jam langsung, dan penghitung progress).
   - Tangga ketebalan font eksplisit: `300`, `400`, `600`, `700`.
   - Hierarki bersih: latar belakang kanvas hangat terpisah jelas dari permukaan kartu, kontrol konsisten, target sentuh minimal `44x44px` (`48px` di kontrol utama mobile).
2. **Komponen Identitas Visual:**
   - **Kartu Tanggal Split Kaca Buram (`FrostedDateCard`):** Split pane kiri-kanan dengan orb oranye hangat di balik tepi kaca buram (parallax pointer pegas halus), menampilkan tanggal besar, jam langsung sesuai zona waktu terkonfigurasi, dan ringkasan tugas hari ini.
   - **Tombol Aksi Utama Pill-Bridge:** Kapsul pill dengan segmen lingkaran panah yang menyatu sebagai penanda satu aksi utama per layar (Masuk, Buat akun, Tambah tugas).
   - **Dropdown Tema Kustom (`KumiSelect`):** Seluruh kontrol pilih memakai `KumiSelect` berbasis portal solid (`bg-[var(--bg-surface)]`) dengan radius `16px`, panah putar halus, warna mata kuliah, badge semester, dan navigasi keyboard.
   - **Batas Maksimal Kaca Buram:** `backdrop-filter: blur(...)` hanya dipakai pada maksimal 2 elemen fungsional: panel kiri kartu tanggal/login split dan bilah navigasi mengambang mobile. Kartu tugas, modal, dan pengaturan tetap solid agar teks kontras tinggi di segala kondisi cahaya.

## Keputusan Utama
- **Palet Warna:** Kanvas hangat netral (`#F7F6F3` terang / `#111113` gelap) dipadukan 1 aksen Oranye Hangat (`#C2410C` terang / `#FF7A33` gelap) agar mata kuliah dan status terlambat langsung menonjol.
- **Tata Letak:** Sidebar 248px di desktop dan bilah bawah 5 tab mengambang di ponsel, menyisakan ruang atas untuk header bersih dan ikon profil di pojok kanan atas.
- **Tipografi:** Angka, jam langsung, dan judul memakai `Montserrat`, sedangkan teks bacaan memakai `Poppins`.
- **Spasi & Radius:** Kartu menggunakan radius `24px` untuk komponen utama dan `16px` sampai `18px` untuk baris tugas, sedangkan pill penuh (`9999px`) dipakai pada tombol aksi utama dan tab aktif.
- **Ikon:** Set ikon SVG geometris khusus (`src/components/Icons.tsx`) dengan ketebalan garis 1.75px agar selaras dengan tipografi.
- **Gerak & Interaksi:** Transisi halaman (`AnimatePresence`), kapsul navigasi & kalender berbagian (`layoutId`), orb reaktif pointer, tekan tombol skala `0.97`, swipe kartu pegas, dan dukungan penuh `prefers-reduced-motion`.

## Token Warna Terverifikasi WCAG AA (>= 4.5:1 teks normal, >= 3:1 kontrol)

### Mode Terang (Light)
- `--bg-canvas`: `#F7F6F3`
- `--bg-surface`: `#FFFFFF`
- `--bg-elevated`: `#EFECE6`
- `--text-primary`: `#18181B`
- `--text-muted`: `#52525B`
- `--accent`: `#C2410C`
- `--on-accent`: `#FFFFFF`
- `--orb-warm`: `#FF7A33`
- `--cta-bg`: `#18181B`
- `--cta-fg`: `#FFFFFF`
- `--danger`: `#B91C1C` / `--danger-bg`: `#FEF2F2`
- `--success`: `#15803D` / `--success-bg`: `#F0FDF4`
- `--warning`: `#A16207` / `--warning-bg`: `#FEFCE8`
- `--border-subtle`: `#E4E0D8`
- `--border-control`: `#8E8E93`
- `--glass-bg`: `rgba(255, 255, 255, 0.78)`
- `--glass-border`: `rgba(24, 24, 27, 0.10)`

### Mode Gelap (Dark)
- `--bg-canvas`: `#111113`
- `--bg-surface`: `#1C1C1F`
- `--bg-elevated`: `#26262A`
- `--text-primary`: `#F4F4F5`
- `--text-muted`: `#B0B0B8`
- `--accent`: `#FF7A33`
- `--on-accent`: `#111113`
- `--orb-warm`: `#E85D1A`
- `--cta-bg`: `#F4F4F5`
- `--cta-fg`: `#111113`
- `--danger`: `#FCA5A5` / `--danger-bg`: `#3B1518`
- `--success`: `#86EFAC` / `--success-bg`: `#112B1E`
- `--warning`: `#FCD34D` / `--warning-bg`: `#33250B`
- `--border-subtle`: `#2D2D33`
- `--border-control`: `#6B6B75`
- `--glass-bg`: `rgba(28, 28, 31, 0.82)`
- `--glass-border`: `rgba(244, 244, 245, 0.12)`

### 8 Warna Label Mata Kuliah
- `terracotta`: `#C2410C` (Terang) / `#FB923C` (Gelap)
- `cobalt`: `#1D4ED8` (Terang) / `#60A5FA` (Gelap)
- `emerald`: `#15803D` (Terang) / `#4ADE80` (Gelap)
- `plum`: `#7E22CE` (Terang) / `#C084FC` (Gelap)
- `teal`: `#0F766E` (Terang) / `#2DD4BF` (Gelap)
- `crimson`: `#BE123C` (Terang) / `#FB7185` (Gelap)
- `amber`: `#A16207` (Terang) / `#FBBF24` (Gelap)
- `slate`: `#334155` (Terang) / `#CBD5E1` (Gelap)
