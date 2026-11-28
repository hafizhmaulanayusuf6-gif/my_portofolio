# Hafizh Portfolio

Portfolio publik satu halaman dan halaman arsip proyek. Aplikasi memakai Nuxt 4, Vue 3, JavaScript, dan CSS khusus. Konten dasar berasal dari profil GitHub serta situs portofolio lama yang dicantumkan di brief.

## Arah desain

- **Pembacaan desain:** portfolio developer personal untuk tim rekrutmen dan calon kolaborator, dengan bahasa editorial yang hangat. Dial: ENERGY 2 / RHYTHM 3 / MOTION 2.
- **Navigasi:** navbar kapsul melayang di desktop (`fixed`, terpusat, latar hangat semi-transparan dengan blur halus) dan floating bottom navigation bergaya aplikasi di mobile (5 tujuan utama + sheet `More` untuk Experience, My Process, Contact, dan All Projects, lengkap dengan `safe-area-inset-bottom`).
- **Gerak:** transisi hover/tekan yang terukur serta scroll reveal sekali jalan berbasis `IntersectionObserver` (`app/composables/useScrollReveal.js`) yang aman SSR dan nonaktif otomatis saat `prefers-reduced-motion: reduce`.
- **Warna:** kertas `#FFFEFC` dan aprikot `#FFF8F3` menjaga bidang tetap hangat; tinta `#171717` dan teks `#626262` menjaga hirarki; oranye `#F36B21` memberi penanda identitas yang hemat.
- **Tipografi:** Manrope dipakai karena brief menyebutnya dan bentuknya mudah dibaca pada teks proyek.
- **Komposisi:** hero dua kolom memberi ruang pada nama dan foto. Bagian berikutnya berubah sesuai isi: narasi dan foto, daftar teknologi, proyek, pengalaman belajar, lalu urutan proses.
- **Kartu proyek:** menampilkan screenshot dan tautan nyata dalam satu unit agar orang dapat menilai karya dan membuka sumbernya.
- **Motif:** garis oranye tipis muncul sebagai penanda pada foto dan garis aktif navigasi. Ini mengikat halaman tanpa menjadikan seluruh elemen berwarna aksen.
- **Tema:** mode terang mengikuti palet dan arahan visual brief. Tidak ada toggle tema.
- **Gerak:** hanya interaksi hover, indikator aktif, dan scroll ke bagian. Animasi kompleks tidak diperlukan untuk alur baca ini.

## Struktur penting

```text
app/
  assets/css/main.css       Token, layout, responsive, dan fokus keyboard
  components/layout/        Navigasi dan footer bersama
  components/projects/      Kartu proyek
  composables/              Pemuatan data lokal atau Supabase
  data/portfolio.js         Konten portofolio yang dapat diedit
  layouts/default.vue       Kerangka halaman dan tautan skip
  pages/index.vue           Halaman Home
  pages/projects/index.vue  Arsip proyek dan filter kategori
public/images/              Foto dan screenshot proyek lokal
supabase/schema.sql         Tabel dan kebijakan baca publik
supabase/seed.sql           Konten proyek dan skill yang sudah terverifikasi
```

## Menjalankan lokal

Persyaratan: Node.js 22 atau lebih baru dan npm.

```bash
npm install
npm run dev
```

Buka alamat yang ditampilkan Nuxt di terminal. Overlay Nuxt DevTools dinonaktifkan secara default agar tidak menutupi tampilan saat pratinjau; jalankan dengan `NUXT_DEVTOOLS=true` jika ingin mengaktifkannya. Untuk membuat build produksi:

```bash
npm run build
npm run preview
```

## Konten dan aset

Edit `app/data/portfolio.js` untuk nama, deskripsi, tautan, skill, proyek, dan sertifikat. Foto profil berada di `public/images/profile/`, aset proyek di `public/images/projects/`, dan aset sertifikat di `public/images/certificates/`.

Koleksi proyek terdiri dari 11 proyek terverifikasi (3 proyek awal + 8 repositori pilihan):
- Proyek awal (dipertahankan): `tracker-io` (Tracker.io), `gadgetfix` (Landing Page GadgetFix), `personal-portfolio` (Web Portfolio lama).
- Tambahan 8 proyek pilihan: `plasvora-app`, `plasvora-landing`, `ziemarket`, `ziesocial`, `pos-kasir`, `kedai-senja`, `buku-tamu`, `personal-notes`.

Homepage menampilkan proyek `featured` dalam marquee horizontal kontinu tanpa henti berbasis CSS (`ProjectCarousel.vue`, kecepatan konstan ~52 px/detik, tanpa kontrol slider, dengan fallback row scrollable statis saat `prefers-reduced-motion: reduce`), diikuti seksi `Certificates & Learning` (`/#certificates`) beserta tautan `View all certificates`. Halaman `/projects` menampilkan seluruh 11 proyek dengan filter kategori dinamis, dan `/certificates` menjadi arsip lengkap sertifikat dengan pratinjau modal gambar serta empty state ringkas selama belum ada data sertifikat terverifikasi.

Untuk mengganti placeholder proyek dengan screenshot asli di kemudian hari:
1. Simpan screenshot ke `public/images/projects/<slug>/cover.webp` (dan opsional `gallery-01.webp`, `gallery-02.webp`, dst.).
2. Isi `coverImage: '/images/projects/<slug>/cover.webp'` (dan `gallery: [...]` jika ada) pada entri proyek terkait di `app/data/portfolio.js`.

Tidak ada CV yang tersedia, jadi tombol unduh CV tidak ditampilkan. Kontak memakai alamat email terverifikasi `hafizhmaulanayusuf6@gmail.com`. Tidak ada LinkedIn yang ditambahkan karena tidak ditemukan pada sumber yang diperiksa.

## Supabase & Admin Dashboard

Tanpa kredensial, situs memakai fallback lokal `app/data/portfolio.js` (11 proyek, 14 teknologi, 2 pengalaman, sertifikat kosong). Ketika kedua variabel lingkungan berikut tersedia, situs publik membaca konten berstatus `is_published = true` langsung dari Supabase melalui `/api/portfolio` (dan menghormati tabel kosong yang sah tanpa menimpanya secara diam-diam dengan data lokal):

```env
NUXT_PUBLIC_SUPABASE_URL=
NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

(Alias `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` juga tetap didukung di `nuxt.config.ts`.)

### Dashboard Admin (`/admin`)

- **Autentikasi**: Login email & password di `/admin/login` berbasis cookie `HttpOnly` SSR dengan verifikasi server-side terhadap `auth.users` dan allowlist `public.admin_users`. Tidak ada registrasi publik dan tidak ada auto-promosi admin.
- **Modul CRUD**: Overview (`/admin`), Projects (`/admin/projects`), Certificates (`/admin/certificates`), Skills (`/admin/skills`), Technologies (`/admin/technologies`), dan Experiences (`/admin/experiences`).
- **Migrasi & Keamanan**:
  - Jalankan `supabase/migrations/001_portfolio_content_tables.sql` sampai `004_portfolio_initial_data.sql` berurutan di Supabase SQL Editor (semua migrasi bersifat aditif dan non-destruktif; `004` memakai `on conflict do nothing`).
  - Uji kebijakan RLS menggunakan `supabase/tests/portfolio_rls.test.sql` (berjalan dalam `BEGIN ... ROLLBACK`).
  - Ikuti `supabase/ADMIN_SETUP.md` untuk membuat akun admin dan mendaftarkan UUID ke `public.admin_users`.
  - Ikuti `supabase/STORAGE_SETUP.md` untuk arsitektur dua bucket (`portfolio-public` untuk aset terbit dan `portfolio-private` untuk draft dengan signed URL dan promosi otomatis saat dipublikasikan).

## Deploy ke Vercel

1. Buat repository GitHub dan push kode secara manual.
2. Import repository tersebut ke Vercel.
3. Biarkan Vercel mendeteksi Nuxt. Build command adalah `npm run build`.
4. Tambahkan `NUXT_PUBLIC_SUPABASE_URL` dan `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di pengaturan Environment Variables Vercel setelah migrasi Supabase dan `admin_users` selesai dijalankan.
5. Deploy preview, uji halaman publik dan `/admin/login`, lalu atur domain khusus bila dibutuhkan.

Deployment belum dilakukan. Tidak ada konfigurasi DNS atau akun eksternal yang diubah.

## Catatan aset desain

Google Stitch project ID `14057915846124616864` dan empat screen ID ada di brief. Koneksi Google Stitch dan file export tidak tersedia di sesi ini. Implementasi mengikuti arahan tertulis, bukan pengukuran langsung terhadap screenshot Stitch. Screenshot Stitch masih diperlukan untuk pemeriksaan kesetiaan visual.

## Tahap berikutnya

Login admin, dashboard, CRUD, upload gambar, dan manajemen konten tetap ditunda sampai fase berikutnya. Tidak ada halaman login atau middleware autentikasi di fase ini.
