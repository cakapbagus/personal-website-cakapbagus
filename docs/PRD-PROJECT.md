# PRD: tulodo.tech/projects (Katalog Proyek dari Cloudinary)

Status: **Draft, menunggu persetujuan**
Pemilik: Cakap Bagus Tulodo
Tanggal: 2026-12-13
Dokumen terkait: [PRD-HOME.md](PRD-HOME.md) (home page portofolio, i18n situs, sitemap)

---

## 1. Executive Summary

**Problem Statement.** Cakap Bagus Tulodo perlu menampilkan proyeknya (berupa PDF presentasi) di tulodo.tech. Sebagian proyek boleh dilihat siapa saja, sebagian hanya untuk audiens tertentu. Proyek baru harus bisa ditambahkan dari website.

**Proposed Solution.** Semua proyek disimpan di folder `projects` di Cloudinary sebagai PDF `authenticated`. `/projects` langsung menampilkan semua kartu proyek, dikelompokkan menjadi **Public** dan **Private**, lengkap dengan bulan-tahun dan status. Proyek public langsung terbuka. Proyek private meminta kode private saat diklik. Tombol **Upload new project** membuka form upload PDF yang selalu meminta kode upload; tidak ada sesi upload.

**Success Criteria.**
- Kartu semua proyek (public dan private) tampil tanpa login. Judul, bulan-tahun, dan status proyek private terlihat, tetapi PDF-nya tidak.
- `/p/[id]` untuk proyek private tanpa cookie valid mengembalikan 404. Proyek public mengembalikan PDF tanpa cookie.
- Tidak ada kode, URL Cloudinary, atau API secret di HTML/JS yang dikirim ke browser.
- Percobaan kode ke-6 dalam 1 menit dari IP yang sama ditolak.
- Cookie private kedaluwarsa 24 jam. Upload, edit, dan delete tidak membuat cookie atau sesi apa pun.
- PDF yang di-upload lewat website tampil sebagai kartu tanpa redeploy.
- Semua teks UI tersedia di EN dan ID.

---

## 2. User Experience & Functionality

### Glosarium
| Istilah | Arti |
|---|---|
| **Project** | Satu PDF di folder `projects` Cloudinary beserta metadatanya. ID Indonesia: "Proyek". |
| **Public project** | Bisa dibuka siapa saja. |
| **Private project** | Butuh **kode private**. |
| **Kode private** | 6 karakter A–Z0–9, tidak case-sensitive. Membuka semua proyek private selama 24 jam. |
| **Kode upload** | Minimal 8 karakter, case-sensitive. Diisi di form setiap kali upload, ubah, atau hapus proyek. Tidak disimpan dan tidak membuka proyek private. |
| **Status** | Salah satu dari: Not Started, In Progress, On Hold, Completed, Cancelled. |

### Personas
- **Pengunjung**: melihat daftar proyek dan membuka proyek public.
- **Audiens undangan** (contoh: investor): menerima kode private untuk membuka proyek private.
- **Pengelola** (Cakap): memakai kode upload untuk menambah, mengubah, dan menghapus proyek.

### User Flow

```mermaid
flowchart TD
  A[/projects: kartu Public + Private/] -->|klik kartu public| V[/projects/id: viewer PDF/]
  A -->|klik kartu private, sudah terbuka| V
  A -->|klik kartu private, terkunci| C[Modal: kode private 6 karakter]
  C -->|salah| C
  C -->|benar: cookie private 24 jam| V
  A -->|Upload new project| F[Modal: form upload + kode upload]
  F -->|kode salah| F
  F -->|kode benar: tiket upload sekali pakai, browser → Cloudinary| A
  A -->|Manage| M[Modal: edit/delete + kode upload] --> A
  A -->|Lock| A
```

### User Stories & Acceptance Criteria

**US-1: Melihat daftar proyek.**
As a visitor, I want to see all projects grouped as Public and Private so that I know what exists.
- `/projects` dan `/id/projects` menampilkan dua bagian: **Public** dan **Private**, masing-masing grid kartu.
- Setiap kartu menampilkan: judul (sesuai bahasa), bulan dan tahun (contoh "Dec 2026" / "Des 2026"), dan badge status.
- Kartu private memiliki ikon gembok. Ikon berubah menjadi terbuka setelah kode private benar.
- Urutan: bulan-tahun terbaru dulu, lalu judul A–Z.
- Bagian kosong menampilkan "Nothing here yet" / "Belum ada di sini". Folder kosong: "No projects yet" / "Belum ada proyek".
- Halaman `noindex` dan tidak masuk sitemap.

**US-2: Membuka proyek public.**
- Klik kartu public → `/projects/[id]` → viewer PDF (iframe `/p/[id]`) tanpa kode.

**US-3: Membuka proyek private.**
- Klik kartu private tanpa akses → modal berisi judul proyek dan 6 kotak kode (paste dan auto-submit didukung).
- Kode benar → cookie `proj_private` (24 jam) → langsung ke viewer.
- Kode salah → "Invalid code" / "Kode tidak valid". Lewat batas → "Too many attempts, try again in N seconds".
- Setelah terbuka, semua proyek private bisa diklik tanpa kode selama 24 jam.
- Akses langsung ke `/projects/[id]` private tanpa akses → redirect ke `/projects`.
- Tombol **Lock** menghapus cookie private.

**US-4: Upload proyek baru.**
As the manager, I want to upload a project PDF with its details.
- Tombol **Upload new project** selalu terlihat di `/projects`.
- Form upload langsung terbuka. Field **Kode upload** (password) wajib diisi setiap kali; tidak ada sesi.
- Kode diperiksa di server saat submit (rate limited). Kode salah → "Invalid code", file dan isian lain tetap.
- Kode benar → server mengembalikan tiket upload bertanda tangan untuk satu file itu.
- Form (semua wajib kecuali judul ID):
  - File PDF (hanya `application/pdf`, maksimal 10 MB, batas paket Cloudinary Free).
  - Judul EN, judul ID (opsional, default = judul EN).
  - Bulan dan tahun (`<input type="month">`, default bulan ini).
  - Status (5 pilihan, default Not Started).
  - Visibilitas Public / Private (default Private).
- File dikirim langsung dari browser ke Cloudinary dengan signature dari server. Folder, `type=authenticated`, `allowed_formats=pdf`, dan metadata ikut ditandatangani sehingga tidak bisa diubah browser.
- Progress bar selama upload. Setelah selesai, kartu baru muncul di bagian yang sesuai.

**US-5: Ubah dan hapus proyek.**
- Setiap kartu menampilkan tombol **Manage** yang membuka modal dengan tab **Edit** dan **Delete**. Keduanya mewajibkan kode upload di form.
- Edit mengubah judul EN/ID, bulan-tahun, status, dan visibilitas.
- Delete meminta konfirmasi dengan mengetik judul proyek, lalu menghapus PDF dari Cloudinary dan meng-invalidate CDN.

### Non-Goals
- Kode per proyek (satu kode private untuk semua proyek private).
- Akun pengguna atau OAuth.
- Format selain PDF; thumbnail halaman pertama.
- Filter atau pencarian.
- Riwayat versi atau pemulihan proyek yang dihapus.
- Mencegah pembaca yang sudah membuka PDF mengunduhnya.

---

## 3. AI System Requirements

Tidak berlaku.

---

## 4. Technical Specifications

### Stack
- Next.js 16 (App Router) + TypeScript, deploy di Vercel.
- Cloudinary Node.js SDK v2 (dynamic folder mode).
- Upstash Redis + `@upstash/ratelimit` untuk rate limit.
- zod untuk validasi env.

### Environment Variables

| Nama | Isi |
|---|---|
| `CLOUDINARY_URL` | `cloudinary://<api_key>:<api_secret>@<cloud_name>` |
| `CLOUDINARY_FOLDER` | `projects` |
| `PROJECT_PRIVATE_CODE` | 6 karakter `[A-Z0-9]` |
| `PROJECT_UPLOAD_CODE` | ≥ 8 karakter, berbeda dari kode private |
| `SESSION_SECRET` | ≥ 32 karakter acak |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limit |

### Route

| Path | Isi | Akses |
|---|---|---|
| `/projects`, `/id/projects` | Kartu Public + Private | publik |
| `/projects/[id]`, `/id/projects/[id]` | Viewer | public: semua; private: cookie private |
| `/p/[id]` | Stream PDF | sama dengan viewer; tanpa akses → 404 |
| `/presentation`, `/id/presentation` | Redirect 308 ke `/projects` | - |
| Server Action `unlock(scope, code)` | Cek kode, set cookie | publik, rate limited |
| Server Action `lock()` | Hapus kedua cookie | publik |
| Server Action `requestUpload(code, meta)`, `editProject(code, id, meta)`, `removeProject(code, id)` | Kelola proyek | kode upload di setiap panggilan, rate limited |
| Server Action `uploadFinished(public_id, version, signature)` | Refresh daftar | signature respons Cloudinary valid |

### Metadata Proyek (Cloudinary context)

| Key | Nilai | Fallback jika kosong/tidak valid |
|---|---|---|
| `title_en` | teks ≤ 120 | `display_name`, lalu nama file |
| `title_id` | teks ≤ 120 | `title_en` |
| `date` | `YYYY-MM` | bulan upload (`created_at`) |
| `status` | `not_started` \| `in_progress` \| `on_hold` \| `completed` \| `cancelled` | `not_started` |
| `visibility` | `public` \| `private` | **`private`** (fail closed) |

Nilai context di-escape (`=`, `|`, `\`). Hanya aset `image/authenticated` berformat `pdf` yang ditampilkan; aset lain di folder dicatat sebagai peringatan.

### Sesi dan Cookie
- Hanya satu cookie: `proj_private` = `private.<expiresAt>.<hmac>`, `Max-Age=86400`.
- `hmac = HMAC-SHA256(SESSION_SECRET, grant + "." + expiresAt)`, dibandingkan constant-time. Kode tidak disimpan di cookie.
- Atribut: `HttpOnly`, `Secure` (production), `SameSite=Lax`, `Path=/`.
- Upload tidak memakai sesi. Setelah upload, browser mengirim `public_id`, `version`, dan `signature` dari respons Cloudinary; server memverifikasi `SHA-1(public_id=…&version=…<api_secret>)` sebelum me-refresh cache, jadi hanya upload asli yang bisa memicunya.

### Kode
- `unlock("private", code)`: trim + huruf besar, cocokkan constant-time dengan `PROJECT_PRIVATE_CODE`.
- Kode upload: trim, cocokkan persis dengan `PROJECT_UPLOAD_CODE` di setiap `requestUpload`, `editProject`, `removeProject`. Kode private tidak diterima di sini, dan sebaliknya.
- Rate limit bersama untuk kedua scope: 5 percobaan / 60 detik / IP.

### Delivery PDF
`/p/[id]` mencari aset berdasarkan `asset_id`, memeriksa visibilitas dan akses, membuat signed URL `authenticated` di server, lalu mengalirkan PDF dengan `Content-Type: application/pdf`, `Content-Disposition: inline`, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`. URL Cloudinary tidak pernah dikirim ke browser.

### Cache
Daftar proyek di-cache 60 detik (`unstable_cache`, tag `projects`) dan di-invalidate dengan `updateTag` setelah upload, edit, atau delete.

### Migrasi dari `presentations`
1. Pindahkan aset dari folder `presentations` ke `projects` (`api.update` dengan `asset_folder`; public ID tidak berubah).
2. Tambahkan context `date`, `status`, `visibility` untuk aset lama. "Automatic Gate System": **Private**, **In Progress**, **2026-12**.
3. Ganti nama env: `PRESENTATION_READ_CODE` → `PROJECT_PRIVATE_CODE`, `PRESENTATION_RW_CODE` → `PROJECT_UPLOAD_CODE`, `CLOUDINARY_FOLDER=projects`.
4. `/presentation` di-redirect permanen ke `/projects` supaya tautan lama tetap jalan.

### Security & Privacy
- Halaman daftar hanya menerima `{ id, title, date, status, visibility }`; tidak ada `publicId` atau URL.
- Server Action pengelola memeriksa kode upload di server pada setiap panggilan; tidak ada state yang bisa dicuri dari cookie.
- CSP: `frame-src 'self'`, `object-src 'none'`, `connect-src 'self' https://api.cloudinary.com`.
- Repo privat; secret hanya di env Vercel dan `.env.local`.

---

## 5. Risks & Roadmap

### Phased Rollout
- **MVP (dokumen ini)**: kartu Public/Private dengan bulan-tahun dan status, kode private, upload dengan kode upload, edit, delete, dua bahasa.
- **v2.0**: filter status, thumbnail halaman pertama, kode per proyek.

### Technical Risks
| Risiko | Dampak | Mitigasi |
|---|---|---|
| Visibilitas salah diisi saat upload | Proyek rahasia jadi public | Default form = Private; metadata tanpa visibilitas dianggap private. |
| Judul proyek private terlihat publik | Nama proyek bocor | Diterima sesuai permintaan (kartu private ditampilkan). Gunakan judul netral bila perlu. |
| PDF delivery diblokir di akun Free | Viewer kosong | Settings → Security → Allow delivery of PDF and ZIP files. |
| Kode upload bocor | Proyek bisa diubah/dihapus | Kode ≥ 8 karakter, rate limit, tanpa sesi; ganti kode lalu redeploy. |
| Rate limit Admin API Cloudinary (Free: 500/jam) | Daftar gagal dimuat | Cache 60 detik. |

### Pengujian
- Unit (Vitest): pencocokan kode per scope, token cookie (kedaluwarsa, scope, tamper), parsing metadata dan fallback, visibilitas fail-closed, urutan, rate limit.
- E2E (Playwright, Cloudinary asli): kartu private terlihat tanpa login; proyek private terkunci → kode salah → kode benar → viewer; cookie 24 jam; upload butuh kode upload, kode private ditolak; upload → edit status/visibilitas → delete, masing-masing dengan kode; tidak ada cookie upload; rate limit; `/presentation` redirect; versi `/id/projects`.
- Smoke (HTTP): `/p/[id]` private tanpa cookie → 404; public tanpa cookie → 200; URL Cloudinary langsung ditolak.

---

## Keputusan yang Disepakati
| Keputusan |
|---|
| Glosarium "presentations" → "projects"; route `/presentation` → `/projects`; folder Cloudinary `projects`. |
| `/projects` menampilkan semua kartu, dikelompokkan Public dan Private, dengan bulan-tahun dan status. |
| Proyek private meminta kode saat diklik; satu kode private untuk semua, berlaku 24 jam. |
| Upload tidak memakai sesi: kode upload selalu diminta di modal form upload; PDF wajib. Kode yang sama diminta lagi untuk setiap edit/delete. |
| Bulan-tahun diisi manual sebagai tanggal proyek. |
| PDF disimpan `authenticated` di Cloudinary dan dialirkan lewat server. |
| Repo privat. |
