# Cloudflare Worker: D1 (Data Teks) + R2 (Gambar & File)

Backend Worker untuk SOPOQTES menggunakan **Hono** dan **TypeScript** dengan arsitektur dual-storage Cloudflare:

| Layanan | Peran | Penggunaan |
| :--- | :--- | :--- |
| **Cloudflare D1** *(SQLite)* | **Data Teks & Relasional** | Quizzes (soal), Kisi-Kisi, Scans (rekap LJK), Settings, Relasi Metadata Gambar |
| **Cloudflare R2** *(Object Storage)* | **File Binary & Gambar** | Gambar ilustrasi soal, foto lembar jawaban siswa (LJK), ekspor DOCX/PDF |

---

## Prasyarat

1. **Akun Cloudflare** — Daftar gratis di [dash.cloudflare.com](https://dash.cloudflare.com)
2. **Node.js** v20+
3. **Wrangler CLI**

---

## Langkah 1: Login ke Cloudflare

```bash
npx wrangler login
```

Browser akan terbuka untuk otorisasi. Klik **Allow** untuk menghubungkan akun Cloudflare Anda.

---

## Langkah 2: Buat Database D1 & Bucket R2

### 1. Buat R2 Bucket (untuk gambar & file)
```bash
pnpm r2:create
# atau: npx wrangler r2 bucket create sopoqtes
```

### 2. Buat D1 Database (untuk data teks & JSON)
```bash
pnpm d1:create
# atau: npx wrangler d1 create sopoqtes
```

Output perintah di atas akan memberikan `database_id`, misalnya:
```toml
[[d1_databases]]
binding = "DB"
database_name = "sopoqtes"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

Salin `database_id` tersebut ke file [worker/wrangler.toml](file:///d:/0%20BAYU%20DEV/PISIKI/worker/wrangler.toml).

---

## Langkah 3: Inisialisasi Skema Database D1

Jalankan skema SQL ke database D1 lokal (untuk testing) atau remote (production):

### Untuk Pengembangan Lokal:
```bash
pnpm d1:init:local
```

### Untuk Production:
```bash
pnpm d1:init:remote
```

File skema berada di [worker/src/db/schema.sql](file:///d:/0%20BAYU%20DEV/PISIKI/worker/src/db/schema.sql), membuat 5 tabel:
- `quizzes`: Data soal, opsi, kunci, persentase grade, wacana, topik
- `kisi_kisi`: Data kisi-kisi terhubung dengan quiz_id
- `scans`: Hasil rekap penilaian lembar jawaban LJK siswa
- `settings`: Key-value store untuk konfigurasi dan API keys
- `images`: Metadata referensi gambar yang tersimpan di R2

---

## Langkah 4: Jalankan Worker Secara Lokal

```bash
pnpm worker:dev
```

Worker akan berjalan di `http://localhost:8787`.

### Tes Status Koneksi D1 & R2
```bash
# Cek semua status (Worker + D1 + R2)
curl http://localhost:8787/api/health/all

# Cek D1 saja
curl http://localhost:8787/api/health/d1

# Cek R2 saja
curl http://localhost:8787/api/health/r2
```

---

## Langkah 5: Deploy ke Production

```bash
pnpm worker:deploy
```

### Set Secret (Opsional — jika ingin proteksi API Key)
```bash
npx wrangler secret put API_SECRET --config worker/wrangler.toml --env production
```

---

## Struktur Folder Worker

```
worker/
├── src/
│   ├── index.ts              ← Entry point Hono app & route registry
│   ├── types.ts              ← Definisi tipe D1 entities, R2, dan Env
│   ├── db/
│   │   └── schema.sql        ← Skema database SQLite D1 (5 tabel)
│   ├── routes/
│   │   ├── d1.ts             ← CRUD data teks (quizzes, kisi, scans, settings, sync)
│   │   ├── images.ts         ← Kombinasi D1 + R2 (upload gambar & simpan metadata)
│   │   ├── r2.ts             ← Direct object storage R2 CRUD
│   │   └── health.ts         ← Health check endpoints (Worker, D1, R2)
│   ├── middleware/
│   │   └── auth.ts           ← API Key authentication middleware
│   └── utils/
│       └── keys.ts           ← Path generator helper
├── wrangler.toml             ← Konfigurasi binding R2 dan D1
└── tsconfig.json             ← Konfigurasi TypeScript Worker
```

---

## Ringkasan API Endpoints

### 1. Health Checks
| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status server Worker |
| `GET` | `/api/health/all` | Status Worker + D1 Database + R2 Bucket |
| `GET` | `/api/health/d1` | Cek koneksi ke database D1 |
| `GET` | `/api/health/r2` | Cek koneksi ke storage R2 |

### 2. Data Teks (Cloudflare D1)
| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/db/quizzes` | List soal teks (filter `subject`, `grade`, `search`) |
| `GET` | `/api/db/quizzes/:id` | Ambil detail soal lengkap (JSON otomatis diparse) |
| `POST` | `/api/db/quizzes` | Simpan / update soal (Upsert) |
| `DELETE` | `/api/db/quizzes/:id` | Hapus soal dari D1 |
| `GET` | `/api/db/kisi-kisi` | List kisi-kisi (filter `quiz_id`) |
| `POST` | `/api/db/kisi-kisi` | Simpan / update kisi-kisi |
| `DELETE` | `/api/db/kisi-kisi/:id` | Hapus kisi-kisi |
| `GET` | `/api/db/scans` | List hasil scan LJK (filter `quiz_id`) |
| `POST` | `/api/db/scans` | Simpan data scan nilai siswa |
| `DELETE` | `/api/db/scans/:id` | Hapus data scan |
| `GET` | `/api/db/settings` | Ambil semua settings konfigurasi |
| `POST` | `/api/db/settings` | Simpan key-value setting |
| `POST` | `/api/db/sync` | **Bulk Sync**: Migrasi langsung dari localStorage |

### 3. Gambar & File (Kombinasi D1 + R2)
| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `POST` | `/api/images/upload` | **Upload file ke R2** dan **catat metadata di D1** |
| `GET` | `/api/images?quiz_id=xxx` | Query metadata gambar suatu quiz via D1 |
| `GET` | `/api/images/file/*` | Streaming file gambar langsung dari R2 (cached) |
| `DELETE` | `/api/images/:id` | Hapus file di R2 dan hapus metadata di D1 |

---

## Contoh Penggunaan di Frontend

Semua client telah tersedia di [src/api/index.ts](file:///d:/0%20BAYU%20DEV/PISIKI/src/api/index.ts):

```typescript
import { d1Client, imageClient, r2Client } from '@/api'

// 1. Simpan Data Teks ke D1
await d1Client.saveQuiz({
  id: 'quiz_1700000000',
  subject: 'Matematika',
  grade: '5',
  curriculum: 'Kurikulum Merdeka',
  pilgan_count: 20,
  results: [/* array butir soal */]
})

// 2. Upload Gambar ke R2 (Metadata otomatis masuk D1)
const imgResult = await imageClient.upload(imageFile, {
  quizId: 'quiz_1700000000',
  category: 'soal'
})
console.log('URL gambar:', imgResult.url)

// 3. Ambil Daftar Gambar Quiz dari D1
const images = await imageClient.getImagesByQuiz('quiz_1700000000')

// 4. Migrasi / Sync Bulk Sekali Klik dari LocalStorage
await d1Client.syncFromLocalStorage()
```
