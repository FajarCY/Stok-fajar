---
name: emerald-clean-ui-system
description: Sistem desain antarmuka modern bertema Emerald Clean (berdasarkan referensi Cargo Lagos) untuk aplikasi web/mobile operasional, marketplace O2O, dan logistik.
---

# UI Design Skill: Emerald Clean System

Dokumen ini berisi hasil analisis desain antarmuka dari referensi **Cargo Lagos** yang diubah menjadi panduan teknis (*design skill*) siap pakai untuk membangun UI/UX yang bersih, terpercaya, dan fokus pada kejelasan status (*status-driven*).

## 1. Analisis Desain Visual & UX

### Kekuatan Utama Desain
* **Kepercayaan & Efisiensi (*Trust & Freshness*)**: Dominasi warna putih bersih dipadukan dengan hijau emerald gelap menciptakan kesan profesional, cepat, ramah lingkungan (sangat cocok untuk *rescue marketplace* seperti Stokita), dan menenangkan mata.
* **Hierarki Status yang Instan (*Glanceable Status*)**: Penggunaan *pill badges* dengan kontras warna lembut (*pastel background* + teks gelap/terang yang kontras) membuat status seperti `Delivered`, `In Transit`, `Pending`, dan `Cancelled` langsung terbaca dalam hitungan detik.
* **Arsitektur Kartu & Spasi (*Card & Whitespace*)**: Elemen dikelompokkan dengan latar abu-abu sangat tipis (`#F3F4F6` / `#F9FAFB`) atau bayangan halus di atas kanvas putih murni (`#FFFFFF`), menjaga beban kognitif pengguna tetap rendah.
* **Aksi Utama yang Tegas**: Tombol primer (`Primary CTA`) selalu berbentuk penuh (*full-width*), bersudut membulat halus (`8px–12px`), dan diletakkan di bagian bawah area pandang (*thumb-zone* pada mobile).

## 2. Design Tokens (Warna, Tipografi & Spasi)

### Palet Warna (Color Palette)

| Peran Token | Kode Hex (Estimasi) | Penggunaan Utama |
| :--- | :--- | :--- |
| **Primary (Emerald)** | `#0A6C35` | Tombol CTA utama, header wallet, ikon aktif, garis progres, splash screen |
| **Primary Hover/Dark** | `#075128` | State hover/active tombol utama, gradien gelap |
| **Secondary Accent** | `#F5A623` | Ilustrasi paket, bintang rating, aksen status `In Transit` / `Pending` |
| **Canvas Background** | `#FFFFFF` | Latar belakang utama halaman |
| **Surface / Input** | `#F3F4F6` | Latar kolom input, kartu aksi cepat, pemisah halus |
| **Text Primary** | `#111827` | Judul halaman, nominal angka, label utama |
| **Text Secondary** | `#6B7280` | Subjudul, metadata waktu, placeholder input, ikon tidak aktif |
| **Border / Divider** | `#E5E7EB` | Garis pemisah daftar transaksi, outline tombol sekunder |

### Warna Semantik (Status Badges)
* **Success / Delivered / Aman**: BG `#DCFCE7` | Text `#166534`
* **Warning / In Transit / Waspada**: BG `#FEF9C3` | Text `#854D0E`
* **Neutral / Pending**: BG `#F3F4F6` | Text `#374151`
* **Danger / Cancelled / Log Out**: BG `#FEE2E2` | Text `#991B1B`

### Tipografi
* **Font Family**: *Sans-serif* geometris/humanis yang sangat terbaca (Rekomendasi: `Inter` atau `Plus Jakarta Sans`).
* **Skala Ukuran**:
  * Display / Saldo (`Wallet Balance`): `28px–32px`, `Bold (700)`
  * Page Title (`Welcome Back`, `My Orders`): `20px–24px`, `Bold (700)`
  * Card Title / ID Order (`CLG10234`): `14px–16px`, `SemiBold (600)`
  * Body / Subtitle: `13px–14px`, `Regular (400)`
  * Badge / Caption / Microcopy: `11px–12px`, `Medium (500)`

### Border Radius & Elevation
* **Tombol & Input**: `rounded-lg` (`8px` – `10px`)
* **Kartu Utama & Modal**: `rounded-2xl` (`16px`)
* **Status Badges & Avatar**: `rounded-full` (`9999px`)
* **Bayangan (Shadow)**: Sangat minimal (`shadow-sm`: `0 1px 2px rgba(0,0,0,0.05)` atau tanpa bayangan dengan *border* `1px solid #E5E7EB`).

## 3. Aturan Implementasi Komponen (Skill Rules)

Saat membangun UI menggunakan *skill* ini (khususnya dengan **Tailwind CSS / Next.js**), ikuti pola berikut:

1. **Form & Input**:
   * Gunakan latar `#F3F4F6` tanpa border tegas (`border-transparent`), ikon di sisi kiri (`lucide-react`), dan fokus dengan *ring* hijau emerald (`focus:ring-2 focus:ring-[#0A6C35]`).
2. **Tombol (Buttons)**:
   * **Primary**: `bg-[#0A6C35] text-white font-semibold py-3 rounded-lg w-full hover:bg-[#075128] transition`
   * **Secondary / Outline**: `bg-white border border-gray-200 text-gray-800 font-medium py-3 rounded-lg w-full hover:bg-gray-50`
   * **Destructive (Log Out / Tolak)**: `bg-white border border-red-200 text-red-600 font-medium py-3 rounded-lg w-full hover:bg-red-50`
3. **Kartu Daftar (List Item Cards)**:
   * Susunan 3 kolom horizontal: `[Ikon Bulat / Gambar di Kiri]` + `[Judul ID Tebal & Subjudul Abu-abu di Tengah]` + `[Status Badge / Nominal di Kanan]`.
4. **Filter Tab (Segmented Control)**:
   * Gunakan deretan *pill* horizontal (`All`, `Ongoing`, `Completed`, `Cancelled`). Tab aktif berwarna `#0A6C35` teks putih; tab tidak aktif transparan/abu-abu dengan teks `#6B7280`.
5. **Tracking / Timeline Vertikal**:
   * Gunakan titik bulat hijau solid untuk langkah selesai, titik hijau dengan *ring* untuk langkah aktif, dan abu-abu untuk langkah mendatang yang dihubungkan garis vertikal tipis `2px`.

## 4. Panduan Adaptasi untuk Proyek **Stokita**

Jika *skill* desain ini diterapkan ke dalam aplikasi web **Stokita** (Next.js + Tailwind CSS):

* **Stokita Store (`/store`)**:
  * Adaptasi layar *Home* (dua tombol aksi cepat: **Cari Paket** & **Cek Klaim**) dan kartu daftar pesanan menjadi katalog paket *near-expiry* dengan hitung mundur pukul `16:00 WIB`.
* **Stokita Gudang & Dashboard (`/dashboard`, `/inventory`)**:
  * Adaptasi kartu **Wallet Balance** (hijau emerald solid) menjadi kartu KPI utama **`Saved Revenue`** atau **`Write-off Avoided`**.
  * Adaptasi *Status Badges* untuk 5 status batch: `Aman` (Hijau), `Waspada H-14` (Kuning), `Kritis H-7` (Oranye), `Darurat H-3` (Merah), dan `Lewat Kedaluwarsa` (Abu-abu).
* **Alur Persetujuan (`/approvals`, `/boss-review`)**:
  * Adaptasi komponen **Timeline Vertikal** (*Delivery In Progress*) untuk menampilkan riwayat audit `AI Draft -> Karyawan Review -> Boss Approval -> Tayang di Store`.