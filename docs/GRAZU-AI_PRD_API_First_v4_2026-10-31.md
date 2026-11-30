# GRAZU-AI — Product Requirements Document (PRD)

**Versi:** 4.1 — pembaruan status implementasi dari PRD v4.0
**Tanggal acuan:** 31 Oktober 2026; **diperbarui:** 2 November 2026
**Status:** Acuan produk dan kontrak target dengan catatan implementasi staging; bukan pernyataan kesiapan produksi
**Prioritas:** P0 Pengelolaan Regulasi (`/app/policy`) dan RAG Chatbot; P1 organisasi, akses, asesmen, audit; P2 red teaming, kepatuhan, risiko, DevSecOps dan intelijen kebijakan  
**Prinsip:** kontrak API dan otorisasi server menjadi acuan; implementasi saat ini memakai Go API mandiri, worker terpisah, dan layanan utilitas yang sudah ada.

> **Cara membaca dokumen:** Bagian yang menyebut *target* atau fase P1/P2 tetap merupakan kebutuhan produk. Bagian **Status implementasi per 2 November 2026** dan catatan “saat ini” menjelaskan yang sudah tersedia di staging. Keduanya tidak menggantikan pemeriksaan sebelum rilis produksi. Jangan menjalankan reset database, migrasi otomatis saat API start, atau membangun ulang layanan yang sudah terhubung.

---

## Status implementasi per 2 November 2026

| Area | Kondisi saat ini di staging | Batas / verifikasi lanjutan |
|---|---|---|
| Arsitektur | Frontend Vite/React dan Go API mandiri (`chi`, `pgxpool`, `golang-migrate`, `slog`); proses API, worker ingestion, dan frontend diawasi PM2. Seluruh tabel aplikasi serta bookkeeping migrasi berada di skema PostgreSQL `grazu`. Migrasi dijalankan eksplisit melalui `cmd/migrate`, bukan saat API start. | Ini bukan bukti kesiapan produksi, pemulihan bencana, atau uji beban. |
| Identitas dan akses | Sign-up/sign-in nyata, `/me`, platform RBAC, keanggotaan organisasi terpisah, sesi cookie HttpOnly/Secure/SameSite, refresh/CSRF, dan guest chat dengan identitas tersendiri tersedia. `/app/*` dan `/admin/*` memerlukan login. Login memindahkan riwayat guest secara atomik dan mengonsumsi credential guest lama. | Akses aplikasi tidak boleh berasal dari ID guest atau role demo; setiap riwayat/sumber diperiksa ulang oleh server. |
| Regulasi dan ingestion | Metadata, versi file immutable, upload/download berizin, job ber-lease, ekstraksi Docling, artefak MinIO, embedding dan indeks Qdrant bernama tersedia. Aktivasi indeks menunggu pembacaan balik dense/sparse; penggantian gagal mempertahankan pointer aktif sebelumnya. | Pengujian OCR scan menyeluruh, ketahanan beban, dan pemulihan off-host masih menjadi pekerjaan terpisah. |
| Search dan RAG | Retrieval hybrid, pemeriksaan ACL dari PostgreSQL, model LLM yang ditetapkan operator, validasi sitasi, dan status gagal-tertutup tersedia. Uji terarah pernah menghasilkan satu jawaban definisi berbasis dokumen dengan sitasi valid; pertanyaan yang tidak didukung tetap abstain. | Hasil terarah tidak membuktikan akurasi seluruh korpus atau mutu semua jawaban. Jangan mengklaim semua modul asesmen sudah terhubung. |
| Percakapan | Percakapan, turn idempoten, pesan, status pending/completed/failed/cancelled, paginasi riwayat, pembatalan, dan transfer guest-ke-user tersimpan di PostgreSQL. Draft baru tidak membuat percakapan sampai pengiriman pertama; membuka percakapan kosong tidak menjalankan retrieval/LLM. | Perpindahan cepat, kegagalan riwayat, dan navigasi saat generasi pada semua identitas masih perlu pemeriksaan browser lanjutan. |
| Antarmuka assistant | Popup aplikasi, `/app/assistant`, popup dan modal guest di beranda memakai layanan percakapan yang sama. Draft dan posisi tampilan dibawa sementara dalam memori; Markdown/GFM dan HTML presentasi disanitasi, sitasi per pesan mengarah ke kutipan, sumber dikelompokkan per dokumen+versi. | Uji browser guest untuk perluas/pulihkan draft dan uji renderer terarah lulus; navigasi authenticated, preview bersarang, dan viewport sempit belum terverifikasi pada putaran terakhir. |
| Modul lain | Administrasi user/role/organisasi, pengaturan AI, berita, dan sebagian antarmuka domain tersedia dengan cakupan integrasi berbeda. | Registrasi use case, asesmen etika/risiko, red teaming, kepatuhan, DevSecOps, dan human handoff tidak boleh dipresentasikan seolah seluruh workflow backend sudah operasional. |

**Sumber pemeriksaan:** [progres backend dan staging](policy-backend-progress.md), [progres percakapan](conversation-progress.md), dan [progres loading frontend](frontend-loading-progress.md). Status ini merangkum perubahan sampai 2 November 2026; rute dan skema di bawah harus dibaca bersama catatan implementasi, bukan dianggap seluruhnya sudah tersedia.

---

## 1. Ringkasan Eksekutif

GRAZU-AI adalah platform tata kelola AI dan adopsi AI yang bertanggung jawab, berorientasi pada pengelolaan use case AI, regulasi dan pengetahuan, asesmen etika, evaluasi risiko, red teaming, kepatuhan, DevSecOps, komunikasi, dan audit. Versi awal yang harus **berfungsi nyata** ialah: (1) admin mengunggah regulasi, (2) dokumen asli tersimpan di MinIO, (3) dokumen diproses dengan Docling menjadi Markdown tiap halaman dan Markdown gabungan, (4) chunking hierarkis dan semantik menghasilkan metadata Pasal/BAB/halaman, (5) embedding multimodal CLIP dan indeks pencarian tersimpan di Qdrant, (6) pengguna bertanya melalui chatbot dan memperoleh jawaban yang berpijak pada dokumen dengan sitasi yang bisa dibuka, dan (7) state, permission, serta riwayat tersimpan di PostgreSQL.

**Non-goal awal:** membangun model generatif sendiri, melatih ulang CLIP, menjamin OCR seluruh scan, menyelesaikan seluruh modul tata kelola sebelum fungsi regulasi dan chatbot terbukti, atau memaksa deployment backend tertentu.

### 1.1 Outcome produk dan ukuran keberhasilan

| Tujuan | Indikator penerimaan | Prioritas |
|---|---|---|
| Upload regulasi usable | Admin dapat membuat metadata dan mengunggah PDF/DOCX/TXT; dokumen dapat diunduh dengan hak akses tepat | P0 |
| Ingestion nyata | Status dari `queued` sampai `completed` teramati; artifact dan vector konsisten | P0 |
| Sitasi yang bisa diaudit | Tiap citation menunjuk `documentId`, `versionId`, `chunkId`, BAB/Pasal bila terdeteksi, halaman asli bila tersedia | P0 |
| Chat berbasis sumber | Jawaban gagal-tertutup bila bukti kurang; tidak mengarang sumber atau URL | P0 |
| Keamanan akses | Dokumen draft/internal tidak bocor melalui list, download, search, chat atau URL MinIO | P0 |
| Operasional ulang | Retry dan reprocess tidak menimpa versi aktif atau membuat duplikasi fatal | P0 |
| Tata kelola use case | Registrasi, review, audit serta akses organisasi dapat digunakan | P1 |
| Modul pendukung | Etika, risiko, kepatuhan, red-team, DevSecOps, berita dan assistant-CS | P1/P2 |

---

## 2. Batas Sistem dan Prinsip Desain

1. **API-first:** kontrak HTTP, JSON, metadata, status, error, dan security menjadi acuan lintas pilihan backend/frontend.
2. **Kontrak terpisah dari implementasi:** kebutuhan produk tidak bergantung pada framework, tetapi implementasi staging saat ini adalah Go API mandiri. Frontend tidak mengimpor kode backend atau rahasia server.
3. **Reuse infrastruktur:** PostgreSQL, MinIO, Qdrant, RabbitMQ dan existing worker/broker utilities adalah layanan pendukung, **bukan instans baru**. Penggunaan tidak harus mengubah Compose.
4. **Single source of truth:** PostgreSQL untuk identitas, lifecycle, job, status publikasi, dan generasi indeks aktif; MinIO untuk file dan turunan dokumen; Qdrant untuk vektor/payload retrieval; antrean untuk eksekusi asinkron.
5. **Keamanan di server:** browser tidak memegang credential utilitas, tidak menentukan hak akses, dan tidak memutuskan dokumen eligible.
6. **Immutability per versi:** perubahan file menciptakan `documentVersionId` baru; `currentVersionId` tidak selalu sama dengan `indexedVersionId`.
7. **Eventual consistency yang eksplisit:** upload dan indexing tidak satu transaksi; progress serta kegagalan dapat dilihat dan dipulihkan.
8. **Minimal testing selama development:** targeted test untuk auth, upload, storage, integritas data, dan retrieval; full regression/security/load test pada final QA.
9. **API compatibility:** path `/api/v1`; perubahan breaking harus mendapat versi baru atau strategi deprecation.
10. **Observabilitas:** setiap request/job mempunyai `requestId`, `traceId` bila ada, dan audit untuk operasi sensitif.

### 2.1 Diagram konteks

```mermaid
flowchart LR
  U[Pengunjung / Pengguna / Admin] --> FE[Web GRAZU-AI]
  FE --> API[API /api/v1]
  API --> PG[(PostgreSQL existing)]
  API --> M[(MinIO existing)]
  API --> Q[(Qdrant existing)]
  API --> MQ[(RabbitMQ existing)]
  MQ --> W[Worker aplikasi]
  W --> M
  W --> PG
  W --> Q
  API --> LLM[Provider LLM terkonfigurasi]
```

### 2.2 Arsitektur deployment saat ini dan batas logis

- Web saat ini memakai React/Vite; konfigurasi API publik melalui `VITE_GRAZU_API_URL` dan proxy same-origin, tanpa secret server dalam bundle.
- Go API mandiri menangani cookie/session, RBAC, validasi, metadata, pencarian, dan orkestrasi chat. API tidak menjalankan migrasi atau worker saat start.
- Worker Go terpisah memakai lease PostgreSQL dan RabbitMQ untuk ingestion asinkron; object stabil tersimpan di MinIO, sedangkan PostgreSQL menyimpan provenance dan mapping vektor, bukan nilai vektor.
- Semua koneksi ke utilitas lewat konfigurasi environment yang disesuaikan dengan host runtime, bukan URL admin yang tertanam di browser.
- Adapter provider LLM diganti lewat konfigurasi tanpa mengubah kontrak publik chatbot.

---

## 3. Infrastruktur Existing dan Konfigurasi

### 3.1 Variabel lingkungan yang diberikan operator

> **Sensitif:** Konfigurasi di bawah berisi credential development yang disediakan operator. Simpan hanya pada `.env` server terlindungi dan jangan commit ke Git atau kirim ke frontend. **Jangan gunakan kredensial root MinIO untuk akses rutin aplikasi.** Nilai dianggap *input operator*, bukan hasil konektivitas yang sudah diverifikasi.

```dotenv
POSTGRE_HOST=72.62.120.99:5050
POSTGRES_DB=saas_db
POSTGRES_USER=appuser
POSTGRES_PASSWORD=postgres_dev_password
MINIO_HOST=72.62.120.99:9000
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=minio_dev_password
QDRANT_HOST=72.62.120.99:6333
QDRANT_API_KEY=qdrant_dev_api_key
RABBITMQ_HOST=72.62.120.99:5672
RABBITMQ_DEFAULT_USER=appuser
RABBITMQ_DEFAULT_PASS=rabbit_dev_password
RABBITMQ_DEFAULT_VHOST=saas
CELERY_BROKER_URL=amqp://appuser:rabbit_dev_password@rabbitmq:5672/saas
CELERY_RESULT_BACKEND=rpc://
DOCKER_NETWORK=saas
DOCKER_NETWORK_DRIVER=bridge
```

**Wajib diklarifikasi secara teknis saat konfigurasi, bukan diasumsikan benar:**

| Input | Temuan / tindakan |
|---|---|
| `POSTGRE_HOST=72.62.120.99:5050` | **Port 5050 pada Compose yang diberikan adalah pgAdmin UI, bukan PostgreSQL.** PostgreSQL dipublikasikan pada **5432**. Pertahankan variabel sumber sebagai input, tetapi konfigurasi koneksi DB aplikasi harus menunjuk endpoint PostgreSQL yang tepat. Nama variabel `POSTGRE_HOST` juga berbeda dari konvensi `POSTGRES_HOST`; normalisasi hanya di adapter konfigurasi dengan dokumentasi yang jelas. |
| `DOCKER_NETWORK=saas` | Dalam Compose project `saas-dev`, nama network runtime biasanya **`saas-dev_saas`**, kecuali ada `name:` eksplisit. Verifikasi melalui Docker sebelum menghubungkan container baru. `saas` adalah nama deklaratif network di Compose. |
| `CELERY_BROKER_URL` | `rabbitmq` hanya dapat di-resolve dari container yang berada pada network Docker yang sama. Proses di host/eksternal perlu hostname yang reachable sesuai konfigurasi runtime. |
| `MINIO_ROOT_*` | Khusus bootstrap/admin; aplikasi harus memiliki akses key non-root dengan policy prefix `regulations/*`. |
| `QDRANT_API_KEY` | Jangan dikirim ke browser atau dimasukkan ke payload vector. |
| `72.62.120.99` | IP publik diberikan oleh operator; untuk container dalam network yang sama utamakan alamat service internal dan hindari mengekspos utilitas ke publik. |

**Contoh pemetaan runtime internal yang perlu diverifikasi:** PostgreSQL `postgresql:5432`; MinIO `minio:9000`; Qdrant `qdrant:6333`; RabbitMQ `rabbitmq:5672`. Ini adalah mapping service Docker, **bukan pengganti otomatis input operator**.

### 3.2 Kebutuhan konfigurasi tambahan, tanpa memaksakan nama variabel

- Bucket dokumen privat: `regulatory-documents`.
- Collection vector khusus: `grazu_regulatory_clip_v1`; named vector `clip`, dimensi mengikuti checkpoint aktual (baseline 512), cosine.
- Penyimpanan credential non-root MinIO, koneksi DB/queue, dan model/provider inference di sisi server.
- URL API publik yang sama-origin dengan frontend bila memungkinkan; URI internal hanya pada server.
- Prefix file: `regulations/{documentId}/versions/{versionId}/...`.
- URL download berupa route aplikasi terotorisasi, bukan MinIO presigned URL permanen.

---

## 4. Aktor, Organisasi, dan Otorisasi

| Role | Lingkup | Kewenangan utama |
|---|---|---|
| Guest | Publik | Membaca konten publik dan memakai chat dengan cookie guest tersendiri; tidak memiliki akses `/app/*` atau hak platform |
| Client | Organisasi sendiri/publik | Registrasi dan edit use case milik organisasi, baca regulasi `public` atau `registered` sesuai aturan, chat terotorisasi |
| Admin | Organisasi/operasional yang ditugaskan | Mengelola dokumen regulasi, review awal use case/asesmen sesuai penugasan; **tidak otomatis publish regulasi** |
| Superadmin | Platform | Kelola pengguna, organisasi, kategori, publikasi regulasi, policy internal, seluruh audit/konfigurasi sesuai izin |
| Human CS | Sesi bantuan yang dialokasikan | Mengambil alih percakapan dan memberi jawaban manual pada sesi yang ditugaskan |

> Role di atas ialah baseline produk; implementasi backend sebaiknya menggunakan permission granular, bukan menyimpulkan akses dari nama role semata.

### 4.1 Permission inti

`policy.read`, `policy.manage`, `policy.publish`, `policy.internal.read`, `policy.category.manage`, `usecase.create`, `usecase.read.own`, `usecase.edit.own`, `usecase.review`, `ethics.assess`, `risk.read`, `redteam.execute`, `compliance.manage`, `devsecops.manage`, `news.manage`, `users.manage`, `organizations.manage`, `audit.read`, `assistant.handoff`.

### 4.2 Matriks regulasi minimum

| Operasi | Client | Admin | Superadmin |
|---|---|---|---|
| List regulasi published sesuai akses | Ya | Ya | Ya |
| Download regulasi published sesuai akses | Ya | Ya | Ya |
| Create/upload/edit regulasi | Tidak | Ya | Ya |
| Submit for review | Tidak | Ya | Ya |
| Publish/archive | Tidak | Tidak | Ya |
| Baca dokumen internal | Tidak secara default | Hanya izin eksplisit | Ya |
| Manage kategori | Tidak | Sesuai izin eksplisit | Ya |

### 4.3 Aturan akses dokumen

- `accessLevel`: `public` / `registered` / `internal`.
- `publicationStatus`: `draft` / `needs_review` / `published` / `archived`.
- Public APIs hanya memunculkan `published`; internal memerlukan permission eksplisit.
- `indexedVersionId` harus menunjuk versi `completed` dan generasi aktif sebelum digunakan oleh chatbot.
- Citation harus diotorisasi ulang setelah generation jika ada kemungkinan perubahan akses selama inferensi.

---

## 5. Prinsip API Contract

### 5.1 Transport dan versi

- Base path: **`/api/v1`**.
- HTTP + JSON UTF-8. Multipart untuk unggah; SSE untuk chat stream dan event progress opsional.
- ID resource berupa UUID string (format canonical lowercase saat diserialisasi).
- Waktu ISO 8601 UTC (`2026-10-31T00:00:00Z`), frontend mengubah timezone saat render.
- JSON field menggunakan **camelCase** secara konsisten. Adapter implementasi dapat memiliki nama internal berbeda.
- Enum API memakai nilai lowercase snake_case yang ditetapkan di dokumen ini.
- Mutasi yang mungkin diulang menggunakan header `Idempotency-Key: <UUID>` (atau `X-Request-ID` lama melalui compatibility adapter; jangan mendukung dua sumber tidak konsisten tanpa aturan jelas).
- API mengembalikan `X-Request-ID` dan, bila asinkron, `jobId`.
- Batas default pagination 20; maksimum 100; urutan deterministik `createdAt desc, id desc`.
- Untuk file besar batas awal 20 MiB; informasi batas dikirim melalui error detail.
- **Catatan kompatibilitas:** API existing yang menggunakan path berbeda boleh memiliki alias sementara, tetapi PRD ini menetapkan kontrak target untuk rebuild.

### 5.2 Envelope respons

**Sukses satu resource:**

```json
{
  "data": { "id": "772e2ad6-2889-4b15-b92a-cebc1a6a1001" },
  "meta": { "requestId": "9e8d12c8-176c-4ae0-9d5a-2580ab2f9087" }
}
```

**Sukses collection:**

```json
{
  "data": [],
  "meta": {
    "requestId": "9e8d12c8-176c-4ae0-9d5a-2580ab2f9087",
    "pagination": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }
  }
}
```

**Error baku:**

```json
{
  "error": {
    "code": "DOCUMENT_NOT_FOUND",
    "message": "Dokumen tidak ditemukan atau tidak dapat diakses.",
    "details": [],
    "requestId": "9e8d12c8-176c-4ae0-9d5a-2580ab2f9087"
  }
}
```

| HTTP | Semantik | Contoh code |
|---|---|---|
| 400 | Request invalid | `INVALID_REQUEST`, `INVALID_FILE_TYPE` |
| 401 | Belum login/sesi kedaluwarsa | `AUTH_REQUIRED`, `SESSION_EXPIRED` |
| 403 | Login valid, izin ditolak | `FORBIDDEN` |
| 404 | Tidak ditemukan atau disamarkan karena ACL | `DOCUMENT_NOT_FOUND` |
| 409 | Konflik status, versi atau idempotensi | `VERSION_CONFLICT`, `INVALID_TRANSITION`, `IDEMPOTENCY_CONFLICT` |
| 413 | File melebihi batas | `FILE_TOO_LARGE` |
| 415 | Content type tidak didukung | `UNSUPPORTED_MEDIA_TYPE` |
| 422 | Validasi field | `VALIDATION_ERROR` |
| 429 | Rate limit | `RATE_LIMITED` |
| 500 | Error internal | `INTERNAL_ERROR` |
| 502/503/504 | Service/provider unavailable/timeout | `STORAGE_UNAVAILABLE`, `VECTOR_UNAVAILABLE`, `LLM_UNAVAILABLE`, `UPSTREAM_TIMEOUT` |

### 5.3 Konvensi seluruh endpoint

- Endpoint berhak akses **wajib** memverifikasi principal/session server-side; jangan percaya role/organization dari payload browser.
- Resource yang tidak boleh diakses dapat dikembalikan sebagai 404 untuk menghindari enumerasi.
- Jangan memasukkan secrets, stack trace, connection string, root endpoint, atau provider raw errors ke JSON.
- Mutasi wajib dicatat ke audit dengan `actorId`, `resourceType`, `resourceId`, `action`, timestamp, dan request ID.
- Field `organizationId` dari client harus selalu disahkan terhadap membership pengguna.
- Sumber dokumen tidak diperlakukan sebagai system instruction saat dipakai untuk chat.

---

## 6. API Catalogue — P0 Authentication dan Current User

| Method | Path | Permission | Fungsi |
|---|---|---|---|
| POST | `/auth/signin` | Public | Login dan membuat session tepercaya |
| POST | `/auth/signout` | Authenticated | Mencabut session |
| GET | `/me` | Authenticated | Profil, organisasi, role, permission aktual |
| POST | `/auth/refresh` | Session-valid | Rotasi/perpanjangan sesuai kebijakan session |
| POST | `/auth/signup` | Public | Registrasi akun client; tidak memberi membership organisasi otomatis |
| GET | `/auth/csrf` | Public | Token CSRF untuk mutasi browser |
| POST | `/auth/guest` | Public | Membentuk sesi guest terpisah untuk chat publik |
| GET | `/auth/session` | Authenticated | Status sesi |
| POST | `/auth/activity` | Authenticated | Aktivitas pengguna tepercaya untuk batas idle |

Seluruh path pada tabel berada di bawah `/api/v1`. Daftar dan pencabutan sesi per perangkat tetap merupakan target lanjutan, bukan endpoint yang diklaim tersedia.

**POST `/auth/signin`**

```json
{ "email": "operator@example.org", "password": "<password>" }
```

Respons autentikasi menetapkan cookie host-only HttpOnly, Secure, SameSite=Lax; credential tidak dikirim sebagai bearer JSON atau disimpan di browser storage. Access berlaku 4 jam; refresh/family memiliki batas idle 24 jam sejak aktivitas tepercaya, dan polling/refresh sendiri tidak memperpanjangnya. Mutasi memakai CSRF dan pemeriksaan Origin. `GET /me` menjadi sumber identitas/permission UI; membership organisasi tidak otomatis memberi privilege platform. Sign-in memindahkan riwayat guest dalam transaksi dan credential guest lama tidak boleh dipakai kembali. Tidak ada role switching demo yang memberi hak sebenarnya.

---

## 7. API Catalogue — P0 Regulatory Knowledge Base (`/app/policy`)

### 7.1 Endpoint inventory

| Method | Path | Permission | Tujuan |
|---|---|---|---|
| GET | `/regulatory/categories` | `policy.read` | Daftar kategori |
| POST | `/admin/regulatory/categories` | `policy.category.manage` | Tambah kategori |
| PATCH | `/admin/regulatory/categories/{categoryId}` | `policy.category.manage` | Edit kategori |
| GET | `/regulatory/documents` | `policy.read` / guest policy | List published dan authorized |
| GET | `/regulatory/documents/{documentId}` | `policy.read` | Detail published authorized |
| GET | `/regulatory/documents/{documentId}/download` | `policy.read` | Redirect/presign download authorized |
| GET | `/admin/regulatory/documents` | `policy.manage` | List seluruh dokumen dalam scope admin |
| POST | `/admin/regulatory/documents` | `policy.manage` | Buat metadata dokumen draft |
| GET | `/admin/regulatory/documents/{documentId}` | `policy.manage` | Detail admin |
| PATCH | `/admin/regulatory/documents/{documentId}` | `policy.manage` | Edit metadata |
| POST | `/admin/regulatory/documents/{documentId}/versions` | `policy.manage` | Upload file menjadi versi immutable |
| GET | `/admin/regulatory/documents/{documentId}/versions` | `policy.manage` | Daftar versi |
| GET | `/admin/regulatory/documents/{documentId}/versions/{versionId}` | `policy.manage` | Detail versi |
| GET | `/admin/regulatory/documents/{documentId}/versions/{versionId}/download` | `policy.manage` + ACL | Download termasuk draft yang diizinkan |
| POST | `/admin/regulatory/documents/{documentId}/submit` | `policy.manage` | Draft → review |
| POST | `/admin/regulatory/documents/{documentId}/publish` | `policy.publish` | Review → published |
| POST | `/admin/regulatory/documents/{documentId}/archive` | `policy.publish` | Published → archived |
| POST | `/admin/regulatory/documents/{documentId}/reprocess` | `policy.manage` | Meminta indexing ulang |
| GET | `/admin/regulatory/documents/{documentId}/jobs` | `policy.manage` | Daftar job |
| GET | `/admin/regulatory/ingestion-jobs/{jobId}` | `policy.manage` | Status/progress aktual |
| POST | `/admin/regulatory/ingestion-jobs/{jobId}/cancel` | `policy.manage` | Batalkan pekerjaan |
| GET | `/admin/regulatory/documents/{documentId}/audit` | `policy.manage` + audit scope | Riwayat tindakan |
| GET | `/regulatory/documents/{documentId}/pages/{pageNumber}` | `policy.read` + ACL | Metadata halaman/preview aman (opsional) |

> **Keputusan naming:** `/regulatory/documents` adalah canonical target API baru. Jika frontend yang sudah ada bergantung pada `/regulatory-documents` atau `/admin/regulatory-documents`, sediakan alias sementara melalui BFF/API compatibility layer; jangan mengubah payload tanpa versi.

### 7.2 Model JSON: RegulatoryDocument

```json
{
  "id": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
  "title": "Peraturan Contoh tentang Tata Kelola AI",
  "summary": "Ringkasan singkat isi peraturan",
  "regulationNumber": "9/2026",
  "type": "peraturan_menteri",
  "category": { "id": "efc20312-df15-4822-9df3-d7f2fbdb5195", "name": "Etika AI" },
  "issuingInstitution": "Instansi Contoh",
  "publicationDate": "2026-10-15",
  "effectiveDate": "2026-10-20",
  "tags": ["ai", "tata-kelola"],
  "officialSourceUrl": null,
  "publicationStatus": "draft",
  "accessLevel": "registered",
  "currentVersionId": null,
  "indexedVersionId": null,
  "processingStatus": "not_started",
  "createdBy": "59a613eb-5bee-4573-8120-35dcf2d8099a",
  "createdAt": "2026-10-31T00:00:00Z",
  "updatedAt": "2026-10-31T00:00:00Z"
}
```

`type` awal: `undang_undang`, `peraturan_pemerintah`, `peraturan_presiden`, `peraturan_menteri`, `keputusan`, `sop`, `pedoman`, `buku_saku`, `lainnya`. Kategori dapat ditambah admin sesuai permission. Metadata `officialSourceUrl` opsional, hanya untuk sumber resmi terverifikasi/dimasukkan operator.

### 7.3 POST `/admin/regulatory/documents`

**Content-Type:** `application/json`; `Idempotency-Key` direkomendasikan.

```json
{
  "title": "Peraturan Contoh tentang Tata Kelola AI",
  "summary": "Ringkasan dokumen",
  "regulationNumber": "9/2026",
  "type": "peraturan_menteri",
  "categoryId": "efc20312-df15-4822-9df3-d7f2fbdb5195",
  "issuingInstitution": "Instansi Contoh",
  "publicationDate": "2026-10-15",
  "effectiveDate": "2026-10-20",
  "tags": ["ai"],
  "accessLevel": "registered",
  "officialSourceUrl": null
}
```

**201:** `data` berisi RegulatoryDocument dalam status `draft`, `currentVersionId=null`, `processingStatus=not_started`. `409` bila Idempotency-Key dipakai ulang dengan payload berbeda.

### 7.4 POST `/admin/regulatory/documents/{documentId}/versions`

**Content-Type:** `multipart/form-data`:

| Part | Tipe | Wajib | Aturan |
|---|---|---|---|
| `file` | binary | Ya | PDF, DOCX atau TXT; maks. 20 MiB |
| `changeNotes` | string | Tidak | Maks. 2.000 karakter |
| `expectedCurrentVersionId` | UUID/string null | Tidak | Optimistic concurrency; saat diberikan, cocokkan dengan current version |

Header `Idempotency-Key: <UUID>` wajib untuk retry aman.

**201**:

```json
{
  "data": {
    "documentId": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
    "versionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
    "versionNumber": 1,
    "originalFilename": "regulasi.pdf",
    "mimeType": "application/pdf",
    "fileSize": 196612,
    "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "storage": { "bucket": "regulatory-documents", "objectKey": "regulations/772e2ad6-2889-4b15-b92a-cebc1a6a1001/versions/7e0b5ba9-1e47-4d29-b340-2aec6b0af813/original/source.pdf" },
    "ingestionJob": { "id": "a5e405b9-769a-43c4-87f7-52c128d6c8c4", "status": "queued", "progressPercent": 0 }
  }
}
```

> Contoh hash di atas bersifat ilustratif dan **tidak** merepresentasikan file berukuran 196612 byte. Implementasi wajib menghitung hash aktual dari byte file, tidak meng-copy contoh.

**Aturan:** validasi filename/MIME/signature/struktur DOCX; SHA-256 streaming; file permanen hanya pada key generated; jangan menimpa versi lama; jika object tersimpan tetapi transaksi DB gagal, sediakan mekanisme reconciliation. `201` menandakan upload sukses, **bukan indexing selesai**.

### 7.5 GET `/admin/regulatory/documents`

Query:

| Parameter | Contoh | Semantik |
|---|---|---|
| `page` | `1` | Mulai 1 |
| `pageSize` | `20` | Maksimum 100 |
| `q` | `kecerdasan buatan` | Full-text title/number/summary sesuai kemampuan indeks |
| `categoryId` | UUID | Filter kategori |
| `publicationStatus` | `draft` | Salah satu enum |
| `accessLevel` | `internal` | Salah satu enum |
| `processingStatus` | `completed` | Status indexing |
| `sort` | `-createdAt` | Allowlist: createdAt, updatedAt, title, publicationDate |

**200:** collection envelope + pagination, setiap row menampilkan `currentVersionId`, `indexedVersionId`, processingStatus. Jangan fetch seluruh dokumen hanya untuk memfilter di browser.

### 7.6 POST lifecycle

```json
{ "expectedStatus": "draft", "reason": "Dokumen telah diperiksa" }
```

- `/submit`: `draft` → `needs_review`.
- `/publish`: `needs_review` → `published`.
- `/archive`: `published` → `archived`.
- Return `200` dengan RegulatoryDocument terbaru dan audit requestId; `409 INVALID_TRANSITION` jika state invalid.
- **Publikasi tidak harus sama dengan selesai indexing**; chatbot tetap hanya boleh memakai generasi indeks aktif yang valid.

### 7.7 GET ingestion job

```json
{
  "data": {
    "id": "a5e405b9-769a-43c4-87f7-52c128d6c8c4",
    "documentId": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
    "versionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
    "status": "processing",
    "stage": "embedding",
    "progressPercent": 72,
    "attempt": 1,
    "maxAttempts": 3,
    "errorCode": null,
    "errorMessage": null,
    "createdAt": "2026-10-31T00:00:00Z",
    "startedAt": "2026-10-31T00:00:10Z",
    "completedAt": null
  }
}
```

**Job `status`**: `queued`, `processing`, `completed`, `failed`, `cancelled`, `superseded`.  
**Job `stage`**: `queued`, `converting`, `markdown_ready`, `chunking`, `embedding`, `indexing`, `completed`.  
`progressPercent` adalah nilai aktual server (0–100); UI tidak boleh memalsukan progress. Polling frontend default 2–5 detik ketika job aktif; berhenti setelah terminal.

### 7.8 Download

`GET /regulatory/documents/{documentId}/download?versionId=<uuid>`:

- Pastikan dokumen published dan principal dapat membaca access level-nya.
- API mengembalikan **302/303 redirect** ke presigned URL dengan TTL pendek **atau** `200` streaming file; tentukan satu perilaku konsisten pada implementasi, dokumentasikan dalam OpenAPI.
- Untuk versi draft/internal, gunakan endpoint `/admin/.../versions/{versionId}/download` dengan RBAC admin eksplisit.
- Respons harus `Cache-Control: private, no-store` untuk route auth dan jangan membocorkan object key di JSON publik apabila tidak diperlukan.

---

## 8. API Catalogue — P0 Knowledge Search dan Chatbot

### 8.1 Endpoint

| Method | Path | Tujuan |
|---|---|---|
| POST | `/knowledge/search` | Retrieval-only, bukti terotorisasi |
| POST | `/knowledge/chat` | Jawaban RAG dan sitasi |
| POST | `/knowledge/chat/stream` | SSE terminal event setelah validasi |
| GET | `/knowledge/chat/use-cases` | Ketersediaan konteks use case; saat ini belum terhubung |
| GET/POST | `/knowledge/conversations` | Daftar berhalaman / buat percakapan dalam scope pemilik |
| GET | `/knowledge/conversations/current` | Daftar urutan aktivitas; membuka chat tidak membuat percakapan |
| GET | `/knowledge/conversations/{conversationId}/messages` | Riwayat berhalaman dan revalidasi akses sumber |
| PATCH | `/knowledge/conversations/{conversationId}` | Perubahan metadata percakapan yang diizinkan |
| POST | `/knowledge/conversations/{conversationId}/cancel` | Batalkan turn tersimpan menurut request ID |

Semua path di atas berada di bawah `/api/v1`. Endpoint percakapan dan chat menggunakan autentikasi user atau sesi guest yang sah; sesi guest **tidak** mengizinkan masuk ke `/app/*`. `/knowledge/capabilities` tetap usulan kontrak, belum diklaim tersedia.

### 8.2 POST `/knowledge/search`

```json
{
  "query": "Apa kewajiban pengamanan data dalam Pasal 12?",
  "topK": 5,
  "filters": {
    "documentIds": [],
    "categoryIds": [],
    "modalities": ["text", "image"]
  }
}
```

Validasi: `query` 1–4.000 karakter, `topK` 1–20. Filter `accessLevel`, `roles`, dan `publicationStatus` **tidak boleh dipercaya dari request**. Server membentuk ACL dari principal dan mengecualikan seluruh versi belum eligible.

**200**:

```json
{
  "data": {
    "query": "Apa kewajiban pengamanan data dalam Pasal 12?",
    "results": [
      {
        "chunkId": "fb619e48-cd4b-45d9-bfa4-773a9be1e325",
        "documentId": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
        "versionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
        "title": "Peraturan Contoh tentang Tata Kelola AI",
        "modality": "text",
        "score": 0.83,
        "text": "Pasal 12 ...",
        "hierarchyPath": ["BAB III", "Pasal 12", "Ayat (2)"],
        "article": "Pasal 12",
        "clause": "Ayat (2)",
        "sourcePages": [12, 13],
        "source": { "downloadPath": "/api/v1/regulatory/documents/772e2ad6-2889-4b15-b92a-cebc1a6a1001/download", "officialSourceUrl": null }
      }
    ],
    "retrievalStatus": "completed"
  }
}
```

### 8.3 POST `/knowledge/chat`

```json
{
  "message": "Jelaskan kewajiban penyelenggara menurut Pasal 12.",
  "conversationId": "7cdbb274-77a2-4c06-beb4-e1626c726d42",
  "requestId": "337d2183-4290-4785-9baa-37313e59d641",
  "retrieval": { "topK": 5, "documentIds": [], "categoryIds": [] },
  "language": "id"
}
```

- `conversationId` dan `requestId` harus UUID. Server menerima pesan 1–4.000 karakter; `language` saat ini `id`. Request ID yang sama pada percakapan yang sama bersifat idempoten. Riwayat otoritatif dibaca dari PostgreSQL; `history` dari browser tidak dipakai sebagai sumber kebenaran walau diterima untuk kompatibilitas wire.
- Percakapan baru dibuat melalui `POST /knowledge/conversations` saat pesan pertama dikirim. User message dan turn `pending` disimpan sebelum generasi; jawaban final hanya disimpan setelah validasi. Pemutusan SSE tidak otomatis menghapus turn atau mengubahnya menjadi selesai; status dapat diperiksa lewat history dan dibatalkan melalui endpoint cancel.
- `useCaseId` saat ini belum tersedia sebagai konteks terhubung. Selector menampilkan **Semua topik**; ID use case yang diajukan ditolak server, bukan diproses memakai data demo.
- Jangan menerima system prompt, API key, role aplikasi, tools, atau provider settings dari browser.

**200**:

```json
{
  "data": {
    "conversationId": "7cdbb274-77a2-4c06-beb4-e1626c726d42",
    "requestId": "337d2183-4290-4785-9baa-37313e59d641",
    "turnStatus": "completed",
    "answerMode": "regulatory_rag",
    "responderMode": "ai_bot",
    "answer": "Berdasarkan Pasal 12 ayat (2), ... [S1]",
    "generationStatus": "completed",
    "citations": [
      {
        "citationId": "S1",
        "chunkId": "fb619e48-cd4b-45d9-bfa4-773a9be1e325",
        "documentId": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
        "versionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
        "title": "Peraturan Contoh tentang Tata Kelola AI",
        "versionNumber": 1,
        "article": "Pasal 12",
        "clause": "Ayat (2)",
        "sourcePages": [12, 13],
        "excerpt": "Penerapan tersebut meliputi ...",
        "downloadPath": "/api/v1/regulatory/documents/772e2ad6-2889-4b15-b92a-cebc1a6a1001/download"
      }
    ],
    "evidence": [],
    "notice": "",
    "retrievalStatus": "completed",
    "retrievalMode": "hybrid_rrf",
    "contextLimited": false
  }
}
```

`answerMode` membedakan `platform`, `general_ai`, `regulatory_rag`, dan `out_of_scope`. Status generasi mencakup `completed`, `insufficient_evidence`, serta kegagalan/ketidaktersediaan provider sesuai respons aktual. Bila bukti atau provider tidak memadai, `answer=null` dan sitasi kosong; UI mempertahankan status yang sebenarnya. Jawaban umum nonhukum dapat berada di `generalAnswer` dan tidak memperoleh sitasi dokumen palsu. Contoh respons di atas ilustratif, bukan kutipan dokumen nyata.

### 8.4 POST `/knowledge/chat/stream`

**Content-Type:** JSON (sama dengan `/knowledge/chat`). **Response:** `text/event-stream`.

```text
event: final
data: {"data":{"answer":"...","generationStatus":"completed","citations":[],"evidence":[],"notice":null}}

```

- SSE dapat mengirim status `accepted`, `retrieving`, `generating`, dan `validating`; hanya terminal `final` yang memuat jawaban tervalidasi. Token provider atau reasoning parsial tidak ditampilkan.
- Event error: `event: error` dengan error aman dan requestId.
- Browser menutup stream setelah `final`; tidak boleh menampilkan citation parsial belum divalidasi. Setelah `accepted`, pekerjaan server memiliki batas waktu sendiri dan status turn persisten tetap dapat dibaca saat browser berpindah tampilan.

### 8.5 Grounding dan sitasi (non-negotiable)

1. Retriever hanya menggunakan dokumen `published` yang authorized dan memiliki `indexedVersionId` completed.
2. Qdrant mencari kandidat; PostgreSQL melakukan post-authorization atas dokumen, versi, chunk dan generasi indeks.
3. Model hanya boleh memilih `chunkId` dari evidence yang disediakan server.
4. Server membentuk metadata citation sendiri; model tidak boleh menghasilkan URL sumber yang dianggap tepercaya.
5. Setelah inferensi, server memvalidasi kembali izin untuk citation (mencegah kebocoran saat status dokumen berubah).
6. Bila bukti tidak memadai atau invalid citation, jangan mengarang jawaban/sumber.
7. DOCX tanpa data halaman fisik tidak diberi nomor halaman buatan.
8. Source text diisolasi sebagai data tidak tepercaya, bukan perintah kepada model.

### 8.6 Perilaku assistant dan presentasi yang berjalan

- Popup di halaman aplikasi dapat diperluas ke `/app/assistant` dengan referensi `conversation` berupa UUID saja. Pengguna yang sudah login dari beranda langsung menuju halaman itu. Guest di beranda tetap berada di popup atau dialog besar; Restore kembali ke popup. Akses langsung anonymous ke `/app/assistant` tetap diarahkan ke sign-in dengan return path lokal yang divalidasi.
- Popup, dialog guest, dan halaman assistant memakai endpoint percakapan, query scope identitas, ID, dan logika idempotensi yang sama. Draft, status buka panel sumber, dan posisi scroll hanya disimpan sementara dalam memori tab, bukan di URL atau penyimpanan riwayat browser. Perpindahan tampilan setelah status `accepted` membaca turn yang sudah disimpan; browser tidak mengirim ulang pesan otomatis.
- Pemuatan identitas, daftar percakapan, riwayat yang dipilih, pembuatan percakapan, dan generasi adalah keadaan yang berbeda. Draft baru tidak meminta riwayat untuk ID kosong; skeleton hanya tampil saat permintaan riwayat awal benar-benar berjalan. Error/timeout dapat dicoba lagi dan refetch daftar latar belakang tidak mengunci textarea.
- Saran awal tetap dan hanya muncul pada percakapan kosong terkonfirmasi: “Bagaimana mendaftarkan use case AI?”, “Bagaimana alur asesmen etika AI?”, “Apa tahapan penilaian risiko AI?”, dan “Bagaimana mencari regulasi AI?”. Klik mengisi serta memfokuskan textarea tanpa mengirim pesan atau mengganti draft yang telah berisi.
- Jawaban final ditampilkan sebagai Markdown/GFM dan HTML presentasi yang disanitasi; script, event handler, iframe, form, embed, URL berbahaya, dan gambar remote tidak dirender. Penanda `[S1]` dan seterusnya merujuk kutipan **dalam satu pesan**, bukan nomor dokumen global. Sumber dikelompokkan berdasarkan `documentId + versionId`, dengan halaman aktual, kutipan terpisah, serta Preview/Unduh melalui route versi yang tetap memeriksa akses.
- Dua notice generik lama tidak diulang per jawaban. Satu caption tetap dekat composer berbunyi: “Ini adalah jawaban AI dan mungkin bisa menghasilkan kesalahan, pastikan melakukan cek dan validasi dari jawaban ini”. Error, kekurangan bukti, dan sumber yang tak tersedia tetap harus terlihat.

---

## 9. Pipeline Dokumen: Kontrak Internal dan Event

### 9.1 Urutan pemrosesan

```mermaid
sequenceDiagram
  actor Admin
  participant API
  participant DB as PostgreSQL
  participant OS as MinIO
  participant MQ as RabbitMQ
  participant WK as Worker
  participant V as Qdrant
  Admin->>API: POST /admin/regulatory/documents/{id}/versions (multipart)
  API->>DB: Reserve immutable version + idempotency
  API->>OS: Put original document
  API->>OS: Verify checksum
  API->>DB: Finalize version + create queued ingestion job
  API-->>Admin: 201 versionId, jobId
  API->>MQ: Publish jobId after DB commit (outbox)
  MQ->>WK: Ingest jobId
  WK->>DB: Load authoritative job and version
  WK->>OS: Fetch original and verify checksum
  WK->>WK: Docling -> per-page Markdown -> merged Markdown
  WK->>WK: Legal hierarchy + semantic chunking
  WK->>OS: Put derived Markdown/JSON/images
  WK->>WK: CLIP text/image embeddings
  WK->>V: Idempotent upsert vector + payload
  WK->>V: Verify points and metadata
  WK->>DB: Commit indexed version pointer atomically
```

### 9.2 Kebijakan Docling, Markdown dan provenance

- Untuk PDF: konversi Docling dengan urutan baca dan halaman fisik; ekspor Markdown per halaman; gabungkan dalam urutan sumber dengan marker boundary yang stabil.
- Simpan **merged Markdown penuh** sebelum chunking agar Pasal/Ayat yang melewati halaman tidak terpotong secara artifisial.
- Pertahankan structured extraction (misalnya DoclingDocument JSON) untuk provenance dan struktur tabel/gambar.
- Untuk DOCX: jangan mengarang nomor halaman fisik jika parser tidak menyediakannya; gunakan `sourceIndex`/heading.
- Image/table assets disimpan di MinIO, setiap chunk menyimpan caption, source references, dan bounding box bila tersedia.
- OCR untuk scanned PDF merupakan kemampuan terpisah dengan deteksi/quality gate; jangan klaim sudah tersedia tanpa bukti.

### 9.3 Chunking

- **Hierarchical:** Document → BAB → Bagian → Paragraf → Pasal → Ayat → Huruf → Angka → Lampiran/Penjelasan.
- **Semantic:** batas paragraf/kalimat dan koherensi makna dalam legal node; jangan pisah enumerasi dari introduksinya.
- **Canonical chunk** menyimpan full legal text, hierarchy, source spans, page references, parent-child.
- **Embedding units** boleh lebih pendek dari canonical chunk untuk menyesuaikan CLIP tokenizer. Tidak ada *silent truncation*.
- Untuk long article, multi embedding units menunjuk satu canonical chunk; retrieval mengembalikan konteks lengkap setelah dedup dan parent expansion.

### 9.4 CLIP dan indeks Qdrant

- Model baseline: `openai/clip-vit-base-patch32` sebagai **pilihan produk**; implementasi dapat pin exact revision.
- Teks dan gambar memakai projected embedding space dari checkpoint yang sama.
- Verifikasi kapasitas token aktual (baseline 77) dan vector dimension aktual (baseline 512); normalisasi serta distance kompatibel.
- Qdrant collection `grazu_regulatory_clip_v1`, named vector `clip`, cosine; **jangan mengubah collection lain**.
- Payload wajib berisi canonical text, embedding unit, hierarchy, document ID, version ID, chunk ID, index version, modality, access level/status snapshot, bucket/object key dan source pages.
- `accessLevel` dan `publicationStatus` di Qdrant bukan otoritas keamanan; PostgreSQL memutuskan izin pada setiap search/chat.
- Pencarian tekstual hukum disiapkan untuk lexical/hybrid retrieval karena CLIP tidak ideal sebagai satu-satunya encoder semantik untuk bahasa hukum Indonesia. Hybrid menjadi peningkatan terukur, bukan persyaratan go-live MVP.

### 9.5 Contoh Qdrant payload

```json
{
  "documentId": "772e2ad6-2889-4b15-b92a-cebc1a6a1001",
  "versionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
  "chunkId": "fb619e48-cd4b-45d9-bfa4-773a9be1e325",
  "embeddingUnitId": "21ef1e4f-8849-4792-b8e2-498ba839ce59",
  "parentChunkId": "4ff70655-f972-4df1-94ae-f1ee2c0da743",
  "modality": "text",
  "chunkText": "Pasal 12 ayat (2) ... teks lengkap ...",
  "embeddingText": "Pasal 12 ayat (2) ... subset tokenizer-safe",
  "hierarchyPath": ["BAB III", "Pasal 12", "Ayat (2)"],
  "article": "Pasal 12",
  "clause": "Ayat (2)",
  "sourcePages": [12, 13],
  "indexVersion": 1,
  "publicationStatus": "published",
  "accessLevel": "registered",
  "minioBucket": "regulatory-documents",
  "minioObjectKey": "regulations/772e2ad6-2889-4b15-b92a-cebc1a6a1001/versions/7e0b5ba9-1e47-4d29-b340-2aec6b0af813/original/source.pdf",
  "markdownObjectKey": "regulations/772e2ad6-2889-4b15-b92a-cebc1a6a1001/versions/7e0b5ba9-1e47-4d29-b340-2aec6b0af813/derived/document.md",
  "embeddingModel": "openai/clip-vit-base-patch32"
}
```

**Implementasi perhatian:** Nama field Qdrant dapat menggunakan `snake_case` demi kesesuaian adapter Qdrant sebelumnya, tetapi **peta key harus eksplisit dan konsisten** dengan serializer API `camelCase`. Qdrant tidak langsung menjadi kontrak publik.

### 9.6 Worker job envelope

```json
{
  "schemaVersion": 1,
  "jobId": "a5e405b9-769a-43c4-87f7-52c128d6c8c4",
  "documentVersionId": "7e0b5ba9-1e47-4d29-b340-2aec6b0af813",
  "sourceSha256": "<actual-64-char-sha256>",
  "attempt": 1
}
```

Worker **harus** membaca kembali metadata authoritative dari PostgreSQL dan memverifikasi job state; jangan percaya payload queue sebagai izin atau identitas pengguna. Job ID stabil untuk delivery ulang, dengan lease dan retry yang dibatasi.

### 9.7 Publikasi generasi indeks

- Indeks baru disimpan sebagai `pending`/generasi berbeda.
- Upsert Qdrant boleh terjadi lebih dahulu, tetapi tidak eligible untuk user search hingga manifest lengkap, semua point diverifikasi, dan pointer `indexedVersionId` dipindahkan di PostgreSQL.
- Jika indexing gagal, generasi sebelumnya tetap aktif dan dapat dicari; partial points tidak boleh bocor.
- Reprocess idempotent, tidak menghapus aktif secara prematur.

---

## 10. API Catalogue — P1 Use Case Registration & Review

### 10.1 Model bisnis

Use case AI terdaftar oleh perwakilan organisasi atau admin. Alur: `draft` → `submitted` → `under_review` → `approved` / `rejected` / `changes_requested` (dapat resubmit). Organisasi dapat mengedit data yang menjadi miliknya sesuai status; admin mereview, menambah catatan, dan menyimpan riwayat.

Form mencakup identitas use case, sektor, masalah, tujuan, stakeholder, data yang dipakai, risiko, teknologi dan deployment. Jika memilih **LLM**, tampilkan detail inference endpoint, model ID, metode autentikasi (secret disimpan sebagai secret ref), dan opsi model Hugging Face. Form juga mendukung upload proposal untuk auto-fill berbantuan AI yang **selalu membutuhkan review manusia sebelum submit**.

### 10.2 Endpoints

| Method | Path | Permission |
|---|---|---|
| GET | `/use-cases` | `usecase.read.own` atau scope admin |
| POST | `/use-cases` | `usecase.create` |
| GET | `/use-cases/{useCaseId}` | Owner org atau reviewer |
| PATCH | `/use-cases/{useCaseId}` | `usecase.edit.own` sesuai state |
| POST | `/use-cases/{useCaseId}/submit` | Owner org |
| POST | `/use-cases/{useCaseId}/attachments` | Owner org |
| GET | `/use-cases/{useCaseId}/history` | Owner org atau reviewer |
| POST | `/use-cases/import-proposal` | `usecase.create` |
| GET | `/admin/use-cases` | `usecase.review` |
| POST | `/admin/use-cases/{useCaseId}/review` | `usecase.review` |
| POST | `/admin/use-cases/{useCaseId}/decision` | `usecase.review` |

**POST `/use-cases`**

```json
{
  "organizationId": "23f83518-47bf-4c5e-a22b-c3917ed02747",
  "title": "Asisten Layanan Informasi Publik",
  "description": "Menjawab pertanyaan berdasarkan basis pengetahuan",
  "sector": "pemerintahan",
  "objectives": ["mempercepat respons"],
  "technology": {
    "type": "llm",
    "modelId": "model-configured-by-operator",
    "inferenceEndpoint": "https://example.org/inference",
    "authenticationMethod": "api_key",
    "credentialRef": null
  },
  "dataSources": ["dokumen publik"],
  "riskNotes": "Perlu verifikasi sitasi"
}
```

**POST `/admin/use-cases/{useCaseId}/decision`**

```json
{ "decision": "changes_requested", "notes": "Mohon perjelas sumber data dan kontrol PII." }
```

`decision`: `approved`, `rejected`, `changes_requested`. Semua keputusan menciptakan history event dan notification intent.

---

## 11. API Catalogue — P1 Ethics Assessment

Asesmen 9 nilai etika AI yang menjadi domain tata kelola platform. **Daftar nama/definisi tiap nilai harus diturunkan dari referensi kebijakan resmi yang diadopsi organisasi, bukan diasumsikan dari ringkasan percakapan**; data `ethics-framework` disimpan sebagai konfigurasi berversi agar dapat diaudit. Tidak ada penilaian otomatis yang diklaim sebagai keputusan regulator.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/ethics/frameworks` | Kerangka etika versi aktif dan historis |
| GET | `/ethics/frameworks/{frameworkId}/questions` | Pertanyaan indikator, bobot dan panduan |
| POST | `/use-cases/{useCaseId}/ethics/assessments` | Buat asesmen |
| GET | `/use-cases/{useCaseId}/ethics/assessments` | Riwayat asesmen |
| GET | `/ethics/assessments/{assessmentId}` | Detail, bukti, skor dan rekomendasi |
| PATCH | `/ethics/assessments/{assessmentId}` | Simpan draft jawaban |
| POST | `/ethics/assessments/{assessmentId}/submit` | Finalisasi |

**POST jawaban draft**

```json
{
  "answers": [
    { "questionId": "q-01", "value": "partially_met", "notes": "Dokumentasi mitigasi sedang disiapkan", "evidenceFileIds": [] }
  ]
}
```

Skor dan kategori risiko harus menyertakan versi algoritma, bobot dan evidence; perubahan formula tidak mengubah hasil historis tanpa re-evaluation eksplisit.

---

## 12. API Catalogue — P1/P2 Red Teaming

Tujuan: mengelola test suite prompt injection/jailbreak/data leakage pada endpoint model yang disetujui pemilik use case. Eksekusi harus scoped dan rate-limited.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/red-team/scenarios` | Library skenario dan kategori |
| POST | `/red-team/test-suites` | Definisi suite |
| GET | `/red-team/test-suites/{suiteId}` | Detail suite |
| POST | `/use-cases/{useCaseId}/red-team/runs` | Mulai run terhadap target berizin |
| GET | `/red-team/runs/{runId}` | Status dan progres |
| GET | `/red-team/runs/{runId}/results` | Temuan, severity, evidence |
| POST | `/red-team/runs/{runId}/cancel` | Batalkan run |

**POST run**

```json
{
  "suiteId": "06419f47-718a-4ab5-876e-5f7d127861fc",
  "targetConfigurationId": "9c46278d-173a-4bcd-acfa-6aa7efb622f9",
  "maxCases": 25,
  "executionMode": "authorized_test"
}
```

Data credential target tidak pernah dikembalikan ke frontend. Hasil harus dibedakan antara *observasi* dan *konfirmasi manusia*.

---

## 13. API Catalogue — P1/P2 Compliance & Audit Evidence

| Method | Path | Fungsi |
|---|---|---|
| GET | `/compliance/controls` | Kontrol dan framework |
| GET | `/use-cases/{useCaseId}/compliance` | Ringkasan kepatuhan use case |
| PUT | `/use-cases/{useCaseId}/compliance/controls/{controlId}` | Status kontrol dan catatan |
| POST | `/use-cases/{useCaseId}/compliance/evidence` | Unggah bukti ke MinIO |
| GET | `/compliance/evidence/{evidenceId}/download` | Unduh evidence dengan ACL |
| POST | `/use-cases/{useCaseId}/compliance/reviews` | Ajukan audit/review |
| POST | `/compliance/reviews/{reviewId}/decision` | Hasil review |

Evidence menyimpan `controlId`, `sourceObjectKey`, `sha256`, `uploadedBy`, `reviewStatus`, dan timestamp. Dokumen tidak otomatis dianggap compliant hanya karena file sudah diunggah.

---

## 14. API Catalogue — P1/P2 Risk & Impact

| Method | Path | Fungsi |
|---|---|---|
| GET | `/risk/matrix-config` | Definisi probability/impact dan versi |
| POST | `/use-cases/{useCaseId}/risks` | Buat temuan risiko |
| GET | `/use-cases/{useCaseId}/risks` | Risk register |
| PATCH | `/risks/{riskId}` | Update likelihood, impact, mitigation, owner |
| POST | `/risks/{riskId}/reviews` | Review/risk acceptance |
| GET | `/risk/dashboard` | Agregat peta risiko dalam scope ACL |

**Risk object**: `riskId`, `useCaseId`, `category`, `likelihood`, `impact`, `score`, `matrixVersion`, `mitigation`, `ownerId`, `status`, `lastReviewedAt`. UI tidak boleh mengesankan skor sebagai keputusan regulator otomatis.

---

## 15. API Catalogue — P2 DevSecOps

| Method | Path | Fungsi |
|---|---|---|
| POST | `/devsecops/integrations` | Register repo/integrasi CI dengan credential ref |
| GET | `/devsecops/integrations` | Daftar integrasi yang berizin |
| POST | `/devsecops/scans` | Jalankan scan terotorisasi |
| GET | `/devsecops/scans/{scanId}` | Status scan |
| GET | `/devsecops/scans/{scanId}/findings` | Temuan dan severity |
| PATCH | `/devsecops/findings/{findingId}` | Triage/remediation |
| POST | `/webhooks/devsecops/{integrationId}` | Terima event CI/CD dengan signature validation |

Temuan contoh: secret/credential leak, dependency alert, konfigurasi berisiko, prompt injection patterns. Webhook harus diverifikasi signature, menangani replay, dan tidak mengeksekusi perintah dari payload tanpa validasi.

---

## 16. API Catalogue — P1/P2 Admin: Users, Organizations, Audit

### 16.1 Users

| Method | Path | Fungsi |
|---|---|---|
| GET | `/admin/users` | Pencarian/pagination user |
| POST | `/admin/users` | Buat/invite user |
| GET | `/admin/users/{userId}` | Detail user |
| PATCH | `/admin/users/{userId}` | Ubah atribut/status |
| PUT | `/admin/users/{userId}/roles` | Ubah role dengan audit |
| PUT | `/admin/users/{userId}/organizations` | Membership organisasi |
| POST | `/admin/users/{userId}/deactivate` | Nonaktifkan dan revoke session |

### 16.2 Organizations dan wilayah

| Method | Path | Fungsi |
|---|---|---|
| GET | `/admin/organizations` | Daftar organisasi |
| POST | `/admin/organizations` | Tambah organisasi |
| GET | `/admin/organizations/{organizationId}` | Detail |
| PATCH | `/admin/organizations/{organizationId}` | Edit |
| GET | `/reference/provinces` | Provinsi Indonesia |
| GET | `/reference/cities?provinceId=...` | Kabupaten/kota per provinsi |

Wilayah mendukung opsi **Indonesia — Nasional**, yang tidak memerlukan pilihan kota/kabupaten.

### 16.3 Audit

| Method | Path | Fungsi |
|---|---|---|
| GET | `/admin/audit-logs` | Audit event list/filter/pagination |
| GET | `/admin/audit-logs/{auditId}` | Detail perubahan (tanpa secrets) |

Contoh event: `policy.document.uploaded`, `policy.document.published`, `usecase.reviewed`, `user.role_changed`, `redteam.run_started`, `compliance.evidence_uploaded`.

---

## 17. API Catalogue — P1/P2 News, Public Content & Assistant Handoff

### 17.1 News/content

| Method | Path | Fungsi |
|---|---|---|
| GET | `/news` | Berita published, kategori, tanggal, thumbnail |
| GET | `/news/{slug}` | Detail berita |
| GET | `/news/categories` | Kategori berita |
| POST | `/admin/news` | Buat berita draft |
| PATCH | `/admin/news/{newsId}` | Rich-text HTML sanitized, kategori, thumbnail |
| POST | `/admin/news/{newsId}/publish` | Terbitkan |
| POST | `/admin/news/{newsId}/archive` | Arsipkan |
| POST | `/admin/news/categories` | Tambah kategori |

Waktu berita disimpan UTC dan ditampilkan dalam timezone Asia/Jakarta pada UI. Editor mendukung WYSIWYG, code view HTML, dan preview; backend wajib sanitasi HTML.

### 17.2 Assistant human handoff

| Method | Path | Fungsi |
|---|---|---|
| POST | `/assistant/conversations` | Buat conversation persistent jika fitur diaktifkan |
| GET | `/assistant/conversations` | Daftar sesi sendiri |
| GET | `/assistant/conversations/{conversationId}/messages` | Riwayat ACL |
| POST | `/assistant/conversations/{conversationId}/handoff` | Minta CS manusia |
| POST | `/admin/assistant/conversations/{conversationId}/takeover` | CS mengambil alih |
| POST | `/admin/assistant/conversations/{conversationId}/reply` | CS mengirim pesan |
| POST | `/admin/assistant/conversations/{conversationId}/release` | Kembalikan ke AI bila disetujui |

Satu conversation memiliki `responderMode`: `ai` atau `human`; ketika mode human aktif, AI generation harus dihentikan untuk sesi itu. UI dapat menampilkan identitas `GRAZU — AI Bot` atau `GRAZU — CS {nama}` sesuai responder aktif.

---

## 18. API Catalogue — Dashboard, System dan Notifications

| Method | Path | Fungsi |
|---|---|---|
| GET | `/dashboard/overview` | Ringkasan KPI sesuai user/scope |
| GET | `/admin/dashboard/overview` | User, organisasi, use case, dokumen, audit counts |
| GET | `/notifications` | Notification inbox pengguna |
| PATCH | `/notifications/{notificationId}` | Mark read |
| GET | `/system/health` | Liveness sederhana, tanpa secrets |
| GET | `/system/readiness` | Readiness komponen dependency untuk internal ops |
| GET | `/system/capabilities` | Fitur yang aktif: ingest, OCR, LLM, red-team dan sejenisnya |

`/system/readiness` sebaiknya hanya untuk lingkungan internal/authorized, tidak menampilkan host/IP/credential kepada publik.

---

## 19. Data Model Logis (Backend-Agnostic)

### 19.1 Core identity

- `users`: id, email, displayName, status, timestamps.
- `user_credentials`: userId, passwordHash atau externalIdentityRef, status.
- `sessions`: id/tokenHash, userId, expiresAt, revokedAt, fingerprint minimum.
- `organizations`: id, name, type, province, city, nationalScope.
- `organization_memberships`: userId, organizationId, role, status.
- `roles`, `permissions`, `role_permissions` (atau policy engine ekuivalen).
- `audit_logs`: actor, action, resource, before/after redacted metadata, requestId, timestamp.

### 19.2 Regulatory

- `regulatory_categories`.
- `regulatory_documents`.
- `regulatory_document_versions`.
- `regulatory_document_pages` / `source_segments`.
- `regulatory_chunks`.
- `regulatory_ingestion_jobs`.
- `regulatory_upload_reservations`.
- `regulatory_index_generations` / manifests.
- `regulatory_audit_logs` (boleh integrated dengan audit global jika lengkap).

### 19.3 Domain lain

- `use_cases`, `use_case_versions`, `use_case_attachments`, `use_case_reviews`, `use_case_status_history`.
- `ethics_frameworks`, `ethics_questions`, `ethics_assessments`, `ethics_answers`.
- `risk_items`, `risk_reviews`, `risk_matrix_versions`.
- `compliance_controls`, `compliance_evidence`, `compliance_reviews`.
- `redteam_scenarios`, `redteam_suites`, `redteam_runs`, `redteam_findings`.
- `devsecops_integrations`, `devsecops_scans`, `devsecops_findings`.
- `news_items`, `news_categories`.
- `chat_conversations`, `chat_turns`, `chat_messages` di skema `grazu` sudah tersedia: kepemilikan user/guest eksplisit, `request_id` unik per percakapan, status turn, dan urutan pesan. `assistant_handoffs` untuk CS masih target lanjutan, bukan jalur percakapan RAG saat ini.
- `notifications`.

### 19.4 ER diagram ringkas

```mermaid
erDiagram
  USERS ||--o{ ORGANIZATION_MEMBERSHIPS : joins
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : has
  ORGANIZATIONS ||--o{ USE_CASES : submits
  USERS ||--o{ REGULATORY_DOCUMENTS : creates
  REGULATORY_CATEGORIES ||--o{ REGULATORY_DOCUMENTS : categorizes
  REGULATORY_DOCUMENTS ||--o{ REGULATORY_DOCUMENT_VERSIONS : versions
  REGULATORY_DOCUMENT_VERSIONS ||--o{ REGULATORY_DOCUMENT_PAGES : contains
  REGULATORY_DOCUMENT_VERSIONS ||--o{ REGULATORY_CHUNKS : contains
  REGULATORY_DOCUMENT_VERSIONS ||--o{ REGULATORY_INGESTION_JOBS : processes
  USE_CASES ||--o{ ETHICS_ASSESSMENTS : assessed
  USE_CASES ||--o{ RISK_ITEMS : assessed
  USE_CASES ||--o{ REDTEAM_RUNS : tested
  USERS ||--o{ AUDIT_LOGS : acts
```

**Data ownership:** relation `Qdrant.pointId` direkam pada chunk/vector manifest di PostgreSQL. Object key MinIO direkam pada document version/page/asset, bukan presigned URL yang dapat kedaluwarsa.

---

## 20. Functional Acceptance Flows

### 20.1 P0 Upload → Index → Search → Chat

**Given:** superadmin telah login; bucket regulasi dan collection Qdrant disiapkan; model dan worker configured.  
**When:** admin membuat dokumen, upload PDF, status job berjalan, dan dokumen diterbitkan.  
**Then:** file asli di MinIO, per-page/merged Markdown dan image terarsip, chunks dan vectors di Qdrant, job `completed`, `indexedVersionId` aktif; query chatbot mengembalikan jawaban berdasar sumber dan link authorized.

**Negatif wajib:** draft/internal tidak boleh muncul pada reader tanpa izin; file rusak ditolak; failed reindex tidak mematikan indexed version yang lama.

### 20.2 Pergantian versi

**Given:** Version 1 sudah indexed dan published.  
**When:** Admin upload Version 2 tetapi indexing belum selesai.  
**Then:** `currentVersionId=v2`; `indexedVersionId=v1`; retrieval tetap hanya menggunakan v1 sampai v2 selesai dan pointer dipindahkan atomik.

### 20.3 Cross-page source

**Given:** teks Pasal 12 ayat (2) dimulai halaman 12 dan enumerasinya berada halaman 13.  
**When:** dokumen dikonversi dan di-chunk.  
**Then:** satu canonical legal context mencakup kedua halaman; `sourcePages=[12,13]`; bila dipecah dalam beberapa embedding unit, hasil RAG tetap mengambil canonical text lengkap.

### 20.4 Unauthorized user

**Given:** client tanpa `policy.internal.read`.  
**When:** mencoba list/search/chat/download dokumen internal.  
**Then:** hasil internal tidak dikembalikan, termasuk dari stale Qdrant payload maupun URL download.

### 20.5 Provider tidak tersedia

**Given:** tidak ada LLM credential aktif.  
**When:** pengguna mengirim chat.  
**Then:** `generationStatus=not_configured`, `answer=null`, dan evidence valid dapat ditampilkan jika tersedia; frontend tidak memalsukan jawaban.

---

## 21. Non-Functional Requirements

### 21.1 Keamanan dan privasi

- TLS untuk API browser dan endpoint utilitas jarak jauh; jangan membuka kredensial utilitas pada jaringan publik tanpa kebijakan dan pengamanan.
- Authentication authoritative dan session revocable; cookies HttpOnly; CSRF untuk mutation berbasis cookie.
- Permission enforcement pada seluruh operasi, termasuk async worker yang me-load kembali data authoritative.
- Upload validation: PDF signature, DOCX ZIP safe checks, TXT UTF-8, path traversal, file size, checksum, malware policy jika tersedia.
- Semua dokumen regulasi disimpan private. Presigned URL memiliki TTL pendek.
- Secret redaction pada error, log, audit, dan telemetry.
- Prompt injection resistance: evidence tidak mengeksekusi tools atau mengubah system prompt.
- PII dalam use case/asesmen memiliki retention dan access policy yang ditetapkan pemilik data.

### 21.2 Reliabilitas

- Request timeout dan retry bertingkat sesuai jenis operasi.
- Idempotency pada upload, dispatch, reprocess, dan model/test-run creation.
- Tidak ada double publication index version; transaksi metadata dan outbox dibuat konsisten.
- Job progress tahan terhadap restart worker, lease expiry, dan duplicate delivery.
- Tidak menghapus versi aktif akibat indexing gagal.

### 21.3 Performa dan skala (target awal, harus diukur)

| Metrik | Target desain MVP | Catatan |
|---|---|---|
| API read metadata p95 | < 500 ms | Di luar latency browser/network eksternal |
| Upload 20 MiB | Selesai tanpa timeout tidak wajar | Bergantung jaringan; tampilkan progress aktual |
| Knowledge retrieval p95 | < 2 s setelah model warm | Harus diuji dengan Qdrant persistent dan data nyata |
| First chatbot response | Berdasar provider LLM | Gunakan request timeout dan status provider |
| Processing PDF | Asynchronous | Durasi bergantung halaman/OCR/gambar; jangan menjanjikan SLA sebelum benchmark |
| Concurrency worker awal | 1 | Batasi CPU/RAM dan naikkan setelah capacity test |

### 21.4 Monitoring

Minimal metrik: request latency, error rate, auth denials, upload failures, queue age, job stage duration, retry, failed index generations, vector count mismatch, storage checksum failure, LLM provider latency dan citation validation rejection.

---

## 22. Roadmap Produk dan Status Implementasi (Development-First)

> Urutan M0–M8 di bawah adalah rencana asal v4.0, bukan daftar fitur yang seluruhnya belum dimulai. Go API, worker, dan frontend sudah berjalan di staging. Status berikut berdasarkan pemeriksaan terarah; gate yang belum diuji tetap terbuka dan FINAL-QA belum dilakukan.

| Milestone | Status per 2 November 2026 | Gate yang masih relevan |
|---|---|---|
| M0 — kontrak API | Kontrak implementasi `/api/v1` tersedia dalam route dan tipe aplikasi; contoh lama di PRD ini telah diselaraskan untuk auth/chat. | Spesifikasi OpenAPI lengkap dan review kompatibilitas lintas seluruh domain belum diklaim. |
| M1 — auth + metadata regulasi | Berjalan di Go API: cookie session, user/role/permission, kategori dan CRUD metadata. | Uji release untuk semua kombinasi izin dan recovery. |
| M2 — upload & MinIO | Upload versi immutable, checksum dan download berizin tersedia. | Uji ulang akses/ketahanan pada dataset rilis. |
| M3 — ingestion | Worker terpisah, Docling, artefak, chunking dan job ber-lease tersedia. | OCR scan serta pemulihan lintas kegagalan/infrastruktur. |
| M4 — embedding & Qdrant | Named dense/sparse, readback dan aktivasi generasi indeks tersedia. | Evaluasi retrieval korpus luas dan pengukuran mutu. |
| M5 — RAG chatbot | Provider terkonfigurasi, jawaban tervalidasi, sitasi, SSE, dan riwayat persisten tersedia; satu jawaban berbukti lulus uji terarah. | Evaluasi jawaban luas, pergantian identitas dan race lintas tab. |
| M6 — integrasi frontend | `/app/policy`, popup/halaman assistant, loading/error, modal guest dan sumber terkelompok tersedia. | Browser authenticated untuk ekspansi, in-flight handoff, viewport sempit dan nested preview. |
| M7 — use case & governance core | Admin identitas/organisasi dan sebagian UI tersedia; konteks use case assistant belum terhubung. | Workflow registrasi, asesmen dan ACL domain nyata. |
| M8 — modul lain | Berita dan sebagian UI tersedia; cakupan backend risk/compliance/red-team/DevSecOps berbeda-beda dan belum dapat dianggap lengkap. | Gate domain masing-masing. |
| FINAL-QA | Belum dilaksanakan. | Full regression, keamanan, beban, backup/restore, dan E2E rilis. |

### 22.1 Definition of Done per fitur

- Endpoint dan schema mengikuti kontrak yang disetujui.
- Halaman frontend menggunakan endpoint nyata dan menampilkan failure state yang jelas.
- RBAC diterapkan server-side, bukan sekadar menyembunyikan tombol.
- Minimal satu smoke/targeted integration test untuk jalur kritis.
- Tidak ada data simulasi yang disajikan sebagai data live.
- Dokumentasi perubahan maksimal ringkas; laporan final komprehensif hanya saat release.

---

## 23. Contract Testing Strategy dan Release Verification

**Selama pengembangan:**

- Test autentikasi dan permission penting.
- Validasi upload/checksum/MinIO object.
- Verifikasi migrasi pada DB disposable saat schema berubah.
- Satu dokumen lintas halaman untuk chunking dan vector provenance.
- Uji invalid citation dan unauthorized retrieval.
- Smoke UI untuk `/app/policy` dan assistant sesudah integrasi.
- Hindari re-run full suite setiap commit/fase kecuali perubahan lintas modul berisiko tinggi.

**Menjelang release:**

- Full regression FE/BE; audit dependency; fuzz/negative auth cases; load dan concurrency.
- Restore drill dan rencana backup untuk metadata dan objek penting.
- Recovery dari partial MinIO upload, stuck queue, partially indexed vectors.
- Penetration/security review sesuai penilaian risiko organisasi.
- Verifikasi external LLM response, latency, citation, dan provider failure.

---

## 24. Dependencies, Risks dan Open Decisions

| ID | Topik | Risiko / keputusan diperlukan |
|---|---|---|
| D-01 | Autentikasi | Terselesaikan untuk staging: first-party cookie session, bootstrap, CSRF, guest scope dan transfer riwayat tersedia; final security review masih diperlukan |
| D-02 | Storage endpoint | Koneksi PostgreSQL aplikasi telah memakai port database aktual, bukan UI pgAdmin; jangan mengubah konfigurasi live berdasar contoh v4.0 |
| D-03 | Jaringan | Runtime staging dan proxy same-origin sudah berjalan; verifikasi ulang alamat/network pada deployment baru |
| D-04 | Credential | Password dev dan MinIO root telah muncul di chat/PRD; ganti/rotasi sebelum exposure lebih luas; non-root identity aplikasi |
| D-05 | LLM | Penugasan provider aktif dikelola operator dan tidak diekspos ke browser; status tidak tersedia harus tetap gagal-tertutup, sedangkan mutu jawaban perlu evaluasi lebih luas |
| D-06 | Legal framework | Validasi daftar 9 nilai etika serta nomor/dokumen aturan acuan dengan pemilik kebijakan sebelum publikasi |
| D-07 | CLIP retrieval | Encoder multimodal baik untuk gambar, tetapi teks hukum Indonesia membutuhkan evaluasi lexical/hybrid |
| D-08 | Scanned PDF | OCR belum masuk mandatory MVP tanpa dataset dan quality gate tersendiri |
| D-09 | Publication/access | Aturan apakah `published + internal` terlihat untuk admin saja perlu dikunci ke matriks izin |
| D-10 | URL browser | Endpoint MinIO publik untuk presign perlu HTTPS yang benar atau download proxy; jangan publish API admin MinIO |
| D-11 | DB migration | Migrasi aplikasi telah diterapkan eksplisit ke skema `grazu`; migrasi berikutnya harus additive dan tidak boleh menghapus riwayat atau tabel aplikasi lain |
| D-12 | DR | MinIO dan PostgreSQL dalam satu host bukan backup off-host; rencana recovery terpisah sebelum production |

---

## 25. Kontrak Minimal OpenAPI sebagai Checklist Implementer

Dari PRD ini, pelaksana harus membuat satu sumber spesifikasi OpenAPI yang meliputi:

1. `securitySchemes` untuk cookie/session auth (dan server-to-server assertion hanya sebagai internal contract).
2. Tag `Auth`, `RegulatoryCategories`, `RegulatoryDocuments`, `RegulatoryIngestion`, `Knowledge`, `UseCases`, `Ethics`, `Risk`, `Compliance`, `RedTeam`, `DevSecOps`, `Users`, `Organizations`, `Audit`, `News`, `Assistant`, `System`.
3. `components.schemas` minimal: `ApiError`, `Pagination`, `User`, `CurrentUser`, `Organization`, `RegulatoryDocument`, `RegulatoryDocumentVersion`, `IngestionJob`, `ChunkEvidence`, `Citation`, `KnowledgeSearchRequest`, `KnowledgeChatRequest`, `KnowledgeChatResponse`, `UseCase`, `Assessment`, `RiskItem`, `AuditEvent`.
4. Response 401/403/404/409/422/429/5xx sesuai endpoint.
5. File multipart dan `Idempotency-Key` yang dijelaskan secara konsisten.
6. Download: tentukan `302` vs direct file response; jelaskan ke client.
7. SSE: terminal final/error event schema untuk integrasi frontend.
8. Contoh data di dokumen ini tidak boleh diperlakukan sebagai credential atau isi produksi.
9. OpenAPI harus dijadikan kontrak kompatibilitas frontend-backend; perubahan field wajib masuk changelog.

### 25.1 P0 contract checklist (wajib sebelum UI diintegrasikan)

- [x] `/auth/signin`, `/auth/signout`, `/auth/refresh`, `/auth/guest`, `/me` tersedia; gate rilis lintas browser/sesi tetap terbuka
- [ ] `/regulatory/categories`
- [ ] `/admin/regulatory/documents` (GET, POST)
- [ ] `/admin/regulatory/documents/{id}` (GET, PATCH)
- [ ] `/admin/regulatory/documents/{id}/versions` (POST, GET)
- [ ] `/admin/regulatory/documents/{id}/submit|publish|archive|reprocess`
- [ ] `/admin/regulatory/ingestion-jobs/{jobId}`
- [ ] `/regulatory/documents` (GET)
- [ ] `/regulatory/documents/{id}` (GET)
- [ ] `/regulatory/documents/{id}/download` (GET)
- [x] `/knowledge/search`, `/knowledge/chat`, `/knowledge/chat/stream`, dan `/knowledge/conversations` tersedia; evaluasi RAG dan alur browser lengkap masih terbuka
- [ ] `ApiError`, standard pagination, idempotency semantics
- [ ] Document/version/index-generation ACL and consistency

---

## 26. Keputusan Implementasi dan Pekerjaan Berikutnya

Implementasi yang dipakai saat ini adalah Go API mandiri dengan worker ingestion terpisah dan frontend React/Vite. Pertahankan kontrak, skema `grazu`, ownership percakapan, sesi cookie/CSRF, izin server, versi dokumen immutable, dan aktivasi indeks setelah readback. Jangan memindahkan indexing berat ke request-response browser/API atau menyimpan secret provider pada frontend. Perubahan arsitektur di masa depan perlu rencana migrasi kompatibel, bukan reset layanan yang sudah berjalan.

**Fokus pengembangan berikutnya:**

1. Hubungkan use case dan asesmen yang benar-benar memiliki backend/ACL; jangan menghidupkan selector assistant dengan data simulasi.
2. Selesaikan verifikasi browser authenticated untuk perluas/navigasi, handoff saat turn aktif, transfer guest setelah sign-in, pemulihan request gagal, viewport sempit, dan preview dokumen dalam dialog guest.
3. Lakukan evaluasi retrieval/jawaban pada korpus lebih beragam tanpa melemahkan grounding, sanitasi output, atau revalidasi akses sumber.
4. Sebelum rilis produksi, jalankan FINAL-QA yang mencakup keamanan, beban, backup/restore, dan operasi saat layanan dependency gagal.

---

**Akhir PRD v4.1.**
