# PRD: tulodo.tech (Home Page Portofolio)

Status: **Draft, menunggu persetujuan**
Pemilik: Cakap Bagus Tulodo
Tanggal: 2026-12-13
Dokumen terkait: [PRD-PROJECT.md](PRD-PROJECT.md)

---

## 1. Executive Summary

**Problem Statement.** Cakap Bagus Tulodo butuh halaman profesional di tulodo.tech untuk memperkenalkan latar belakangnya kepada recruiter, mitra, dan orang tua murid.

**Proposed Solution.** Home page satu halaman, dua bahasa (English default, Bahasa Indonesia), berdasarkan profil LinkedIn (`docs/linkedin.pdf`).

**Success Criteria.**
- Lighthouse (mobile) untuk `/`: Performance ≥ 90, Accessibility = 100, SEO = 100.
- Semua teks tersedia di EN dan ID; tidak ada string yang tertinggal tanpa terjemahan.
- `sitemap.xml` valid dan hanya berisi URL bahasa Inggris yang publik.

---

## 2. User Experience & Functionality

### User Personas
- **Recruiter / mitra / orang tua murid**: ingin mengenal latar belakang Cakap dengan cepat.

### User Stories & Acceptance Criteria

**US-1: Melihat portofolio.**
As a recruiter, I want to see Cakap's experience, education, skills, and certifications on one page so that I can assess his background quickly.
- Home `/` (EN) dan `/id` (ID) berisi section: Hero, About, Experience, Skills, Certifications, Education, Contact.
- Experience menampilkan semua posisi dari LinkedIn dalam timeline terbaru ke terlama. Posisi bidang pendidikan dan IT tampil penuh (judul, organisasi, periode, lokasi, deskripsi). Posisi lain tampil ringkas (judul, organisasi, periode).
- Contact hanya berisi email `cakap.bagus@gmail.com`, link LinkedIn, dan lokasi "Bogor, Indonesia". Nomor HP **tidak** ditampilkan.
- Typo dari LinkedIn dirapikan (contoh: "achive" → "achieve").
- Header berisi link ke `/projects`.

**US-2: Mengganti bahasa.**
As a visitor, I want to switch between English and Indonesian so that I can read in my preferred language.
- English di root (`/`, `/projects`), Indonesia di prefix `/id`.
- Tombol EN/ID di header berpindah ke halaman yang sama di bahasa lain.
- Setiap halaman publik memiliki `<link rel="alternate" hreflang="en|id|x-default">` dan atribut `<html lang>` yang sesuai.

### Non-Goals
- Blog, CMS, atau formulir kontak.
- Sitemap berbahasa Indonesia.
- Analytics.

---

## 3. AI System Requirements

Tidak berlaku.

---

## 4. Technical Specifications

### Stack
- **Next.js (App Router) + TypeScript**, deploy di **Vercel**.
- **Tailwind CSS**. Gaya: minimalis gelap ala tech dengan satu warna aksen.
- **i18n**: segment `[locale]` dengan middleware yang memetakan path tanpa prefix ke `en`. Teks UI di `messages/en.json` dan `messages/id.json`. Konten portofolio di `content/profile.ts` dengan field `{ en, id }`.

### Route

| Path | Isi | Index | Sitemap |
|---|---|---|---|
| `/`, `/id` | Home portofolio | ya | `/` saja |
| `/sitemap.xml` | Dibuat oleh `app/sitemap.ts` | - | - |
| `/robots.txt` | Mengizinkan `/`, menolak `/projects` dan `/p/` | - | - |

### SEO
- Metadata per locale (title, description, Open Graph).
- JSON-LD `Person` di home (nama, jobTitle, sameAs LinkedIn, alumniOf).
- `sitemap.xml` hanya berisi `https://tulodo.tech/`.

### Security
- Header: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'self'`.
- Nomor HP tidak dipublikasikan.

### Konten Portofolio (sumber: `docs/linkedin.pdf`)
- **Nama**: Cakap Bagus Tulodo
- **Headline**: Headmaster at Sekolah Developer Indonesia, background in Industrial Engineering and IT Infrastructure.
- **About**: "At the end of the day, all you have to keep is management skill. Learn it, master it, and I swear you'll never look back."
- **Experience (penuh)**: Headmaster, Sekolah Developer Indonesia (Mar 2026–kini); English Teacher, SDI (Jan–Mar 2026); Freelance Teacher, Les Privat Matrix Alfa (Nov 2021–kini); Headmaster, SDIT Uwais Al Qorni (Jul–Nov 2025); Head of IT Department, SDI (Agu 2024–Jun 2025); SAP Associate Consultant SD, PT Astra Graphia Tbk (Jun 2013–Jun 2014); Product Sales Specialist, PT Virtus Technology Indonesia (Des 2012–Apr 2013).
- **Experience (ringkas)**: YouTube Freelance (2020–2024); Business Owner, Rembocell (2019–2020); Delivery Driver, Deliveree (2018–2019); Operations Manager, Bakmi Saudara (2015–2017).
- Entri "Salesperson, PT Astra Graphia" di LinkedIn memiliki deskripsi yang sama dengan posisi SAP Consultant pada periode yang sama; digabung menjadi satu entri.
- **Skills**: SAP System, Technical Engineering, SAP Skills, Database, Backend, IoT & Robotics, Management.
- **Languages**: Bahasa Indonesia (Full Professional), English (Professional Working).
- **Certifications**: SAP Fundamental; APIs in Node.js: Write a RESTful API; Backend Application; Using Python to Access Web Data; Python Data Structures; Programming for Everybody (Getting Started with Python).
- **Education**: Institut Teknologi Telkom, Sarjana Teknik, Industrial Engineering (2007–2012).

---

## 5. Risks & Roadmap

### Phased Rollout
- **MVP**: home dua bahasa, sitemap EN, robots.txt.
- **v1.1**: foto profil, halaman 404 dua bahasa, Open Graph image dinamis.

### Pengujian
- Unit test (Vitest): pemilihan locale.
- E2E (Playwright): pergantian bahasa, isi `sitemap.xml`, `hreflang`.

---

## Keputusan yang Disepakati
| # | Keputusan |
|---|---|
| Q8 | EN di root, ID di `/id`, hreflang |
| Q9 | Sitemap hanya `/` |
| Q11 | Minimalis gelap ala tech, satu aksen |
| Q15 | Semua pengalaman tampil; pendidikan/IT ditekankan |
| Q16 | Nomor HP tidak ditampilkan |
| Q17 | Projects diganti Certifications |
| Q18 | Saya menulis kedua bahasa, pemilik me-review |
