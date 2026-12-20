# Asset Tracker Journal — Mini Project 3

Aplikasi monolith full-stack pencatatan jurnal transaksi aset (US Stock, Crypto, Commodity, dan Forex) berbasis **Express 5**, **Prisma 7**, **MySQL**, dan **Vanilla JavaScript ES Modules** dengan antarmuka Glassmorphism (Black, Gold & White).

---

## Fitur Utama

### Autentikasi & Profil (Semua Role)
- Registrasi dan login berbasis **JWT** (`Bearer Token`) dengan hashing password **bcrypt** (salt 10) serta proteksi rate limiting terpisah untuk `/login` dan `/register`.
- Validasi sesi langsung ke database pada setiap request terproteksi (`req.user`) sehingga perubahan role dan status langganan langsung berlaku tanpa menunggu token kedaluwarsa.
- Edit nama profil serta unggah/ganti/hapus foto profil (`.jpg`, `.jpeg`, `.png`, `.webp`, maks **2 MB**) menggunakan **Multer 2** dengan pembersihan otomatis file lama dan file gagal upload.

### Pengguna `FREE`
- CRUD jurnal penuh (`SPOT_BUY`, `LONG`, `SHORT`) dengan pencarian ticker/catatan, filter kategori & tipe posisi, toggle urutan `asc`/`desc`, dan pagination.
- Kuota aktif maksimal **10 jurnal** (`FREE_JOURNAL_LIMIT`).
- Jika akun pernah `PREMIUM` lalu masa aktifnya habis, sistem otomatis menurunkan status menjadi `FREE` (**auto-downgrade**): jurnal lama (`> 10`) tetap aman untuk dilihat, diedit, dan dihapus, namun penambahan jurnal baru diblokir sampai total jurnal `< 10` atau melakukan upgrade ulang.
- Saat mengedit jurnal, kolom catatan strategi (`strategyNote`) yang dikosongkan atau tidak dikirim tetap mempertahankan catatan lama; jika tidak ada nilai yang berubah, server mengembalikan `changed: false` tanpa menulis ulang ke database.
- Modal **Premium All-in-One**: melihat penawaran paket USD, membuat transaksi upgrade simulasi (maksimal 1 transaksi `PENDING` aktif), membatalkan order pending, mengonfirmasi pembayaran, serta melihat riwayat pembayaran.

### Pengguna `PREMIUM`
- Pencatatan jurnal **tanpa batas**.
- **Summary Analytics**:
  - Grouping **DCA** per `(ticker, directionGroup)` (`BULLISH` untuk `SPOT_BUY`/`LONG`, `BEARISH` untuk `SHORT`) dibandingkan dengan harga dummy pada tabel `AssetPrice`.
  - Rata-rata ROI, jumlah `GAIN` / `LOSS` / `BREAKEVEN`, *best* & *worst performer*, rata-rata confidence score, distribusi kategori, bucket keyakinan (`>= 80%`, `60–79%`, `< 60%`), dan tren 6 bulan terakhir.
- **Export CSV** mengikuti filter aktif dengan proteksi formula injection dan BOM UTF-8 agar rapi dibuka di spreadsheet.

### Pengguna `ADMIN` (Operasional Murni)
- Terisolasi penuh dari workspace jurnal, analytics, export CSV, dan pembayaran (`403 ADMIN_JOURNAL_FORBIDDEN`).
- Panel operasional pengguna dengan pencarian, filter role, pagination, serta badge hijau **Total User** di pojok kanan atas yang menghitung khusus akun **non-ADMIN**.
- Aksi baris seragam (**`Rename`**, **`Reset Pass`**, dan **`Status`**):
  - `ADMIN` dapat mengganti nama dan mereset password dirinya sendiri, namun perubahan role dirinya sendiri maupun modifikasi sesama `ADMIN` lain dikunci.
  - Endpoint `DELETE /api/admin/users/:id` turut menghapus file avatar fisik di folder `uploads/` (khusus akun non-ADMIN).

### Email Notifikasi (Fault-Tolerant)
- Integrasi **Nodemailer 7** (Mailtrap) untuk email sambutan saat registrasi dan email konfirmasi saat upgrade ke `PREMIUM`.
- Bersifat non-fatal: jika kredensial Mailtrap belum dikonfigurasi atau gagal mengirim, registrasi dan upgrade tetap berhasil (`emailSent: false`).

---

## Tech Stack

- **Runtime & Backend:** Node.js (ES Modules), Express `^5.3.0`, CORS `^2.8.6`, `express-rate-limit` `^8.0.0`, `dotenv` `^18.0.10`
- **Database & ORM:** MySQL, Prisma `^7.10.1` (`@prisma/client` + `@prisma/adapter-mariadb`, driver `mariadb` `^3.5.5`)
- **Keamanan & Validasi:** `bcrypt` `^6.0.0`, `jsonwebtoken` `^9.0.2`, Zod `^4.0.0` (hasil parsing disimpan di `req.validated` khusus Express 5)
- **Upload & Email:** Multer `^2.0.0`, Nodemailer `^7.0.0`
- **Frontend:** HTML5, CSS3 (Glassmorphism Black/Gold/White), Vanilla JS ES Modules (rendering DOM aman via helper `el()` tanpa `innerHTML`)

---

## Struktur Proyek

```text
TPM_BE_MiniProject3_AdliArdhiusSalam/
├── prisma/
│   ├── migrations/
│   ├── schema.prisma
│   └── seed.js
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── admin.js
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── main.js
│   │   ├── premium.js
│   │   └── ui.js
│   ├── index.html
│   └── login.html
├── src/
│   ├── config/
│   │   ├── env.js
│   │   ├── mailer.js
│   │   └── multer.js
│   ├── constants/
│   │   └── errorCodes.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── assetController.js
│   │   ├── authController.js
│   │   ├── categoryController.js
│   │   ├── journalController.js
│   │   ├── paymentController.js
│   │   └── userController.js
│   ├── generated/
│   │   └── prisma/            # Hasil generate (di-ignore Git)
│   ├── middlewares/
│   │   ├── authMiddleware.js
│   │   ├── errorHandler.js
│   │   ├── rateLimiter.js
│   │   ├── roleMiddleware.js
│   │   ├── upload.js
│   │   └── validate.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── assetRoutes.js
│   │   ├── authRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── journalRoutes.js
│   │   ├── paymentRoutes.js
│   │   └── userRoutes.js
│   ├── services/
│   │   └── analyticsService.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── fileHelper.js
│   │   ├── prismaClient.js
│   │   ├── responseHelper.js
│   │   └── subscriptionHelper.js
│   ├── validators/
│   │   ├── adminValidator.js
│   │   ├── authValidator.js
│   │   ├── journalValidator.js
│   │   ├── paymentValidator.js
│   │   └── userValidator.js
│   └── server.js
├── uploads/
│   └── .gitkeep
├── .env.example
├── .gitignore
├── package.json
├── postman_collection.json
├── prisma.config.js
└── README.md
```

---

## Prasyarat & Cara Setup

1. **Prasyarat**
   - Node.js & npm
   - MySQL Server aktif dengan database kosong `asset_tracker_mp3_db`

2. **Instalasi & Konfigurasi**
   ```bash
   npm install
   cp .env.example .env
   ```
   *(Di PowerShell: `Copy-Item .env.example .env`)*  
   Sesuaikan `DATABASE_URL` dan isi `JWT_SECRET` minimal 32 karakter di file `.env`.

3. **Generate Client, Migrasi & Seed Database**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```
   > Karena folder `src/generated/prisma/` tidak di-commit ke Git, langkah `npm run prisma:generate` wajib dijalankan setiap kali clone baru.

4. **Jalankan Server**
   ```bash
   npm run dev     # Mode development (nodemon)
   npm start       # Mode standar
   ```
   Akses aplikasi di `http://localhost:5000/login.html` dan cek status API di `http://localhost:5000/api/health`.

---

## Konfigurasi Environment (`.env`)

| Variable | Wajib | Default | Keterangan |
| :--- | :---: | :--- | :--- |
| `PORT` | Tidak | `5000` | Port server Express |
| `NODE_ENV` | Tidak | `development` | Mode runtime (`development` / `production`) |
| `DATABASE_URL` | **Ya** | — | Koneksi MySQL, mis. `mysql://user:password@localhost:3306/asset_tracker_mp3_db` |
| `JWT_SECRET` | **Ya** | — | Secret JWT (disarankan minimal 32 karakter) |
| `JWT_EXPIRES_IN` | Tidak | `1d` | Masa berlaku access token |
| `FREE_JOURNAL_LIMIT` | Tidak | `10` | Batas maksimal jurnal akun `FREE` |
| `PREMIUM_PRICE_USD` | Tidak | `5` | Harga simulasi paket Premium (USD, integer) |
| `PREMIUM_DURATION_DAYS` | Tidak | `30` | Durasi aktif paket Premium (hari) |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Tidak | `900000` | Jendela rate limiter auth (15 menit) |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | Tidak | `20` | Maks percobaan login per IP |
| `AUTH_REGISTER_RATE_LIMIT_MAX` | Tidak | `10` | Maks percobaan registrasi per IP |
| `UPLOAD_MAX_SIZE_MB` | Tidak | `2` | Batas ukuran upload avatar (MB) |
| `MAILTRAP_HOST` | Tidak | `""` | Host SMTP Mailtrap |
| `MAILTRAP_PORT` | Tidak | `2525` | Port SMTP Mailtrap |
| `MAILTRAP_USER` | Tidak | `""` | Username SMTP Mailtrap |
| `MAILTRAP_PASS` | Tidak | `""` | Password SMTP Mailtrap |
| `MAILTRAP_FROM` | Tidak | `"Asset Tracker Journal" <no-reply@assettracker.local>` | Alamat pengirim email |

---

## Script npm

| Script | Perintah | Fungsi |
| :--- | :--- | :--- |
| `npm start` | `node src/server.js` | Menjalankan server |
| `npm run dev` | `nodemon` | Menjalankan server mode development (membaca `main` di `package.json`) |
| `npm run prisma:generate` | `prisma generate --config prisma.config.js` | Membuat ulang Prisma Client ke `src/generated/prisma/` |
| `npm run prisma:migrate` | `prisma migrate dev --config prisma.config.js` | Menjalankan migrasi database saat development |
| `npm run prisma:deploy` | `prisma migrate deploy --config prisma.config.js` | Menerapkan migrasi pada environment target |
| `npm run prisma:seed` | `prisma db seed --config prisma.config.js` | Menjalankan seeding (`prisma/seed.js`) |
| `npm run prisma:studio` | `prisma studio --config prisma.config.js` | Membuka antarmuka Prisma Studio |

---

## Skema Database & Akun Seed Dummy

Model Prisma (`prisma/schema.prisma`):
- **`User`** — menyimpan akun, `role` (`FREE` | `PREMIUM` | `ADMIN`), `avatarPath`, dan `premiumExpiresAt`.
- **`AssetCategory`** — 4 kategori: `US Stock`, `Crypto`, `Commodity`, `Forex`.
- **`AssetPrice`** — 20 harga dummy pasar (rentang `100`–`200`) untuk kalkulasi ROI & DCA.
- **`JournalEntry`** — entri jurnal per user (`ticker`, `positionType`, `entryPrice`, `confidenceScore` `1`–`100`, `strategyNote`).
- **`Payment`** — transaksi simulasi (`orderCode`, `amount`, `method`, `status`: `PENDING` | `PAID` | `FAILED`, `paidAt`).

Hasil `npm run prisma:seed` (27 entri jurnal dummy, idempoten saat tabel jurnal masih kosong):

| Nama | Email | Password | Role | Jurnal | Catatan Uji |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `free1` | `free1@assettracker.local` | `free1` | `FREE` | 9 | Sisa 1 slot dari limit 10 |
| `free2` | `free2@assettracker.local` | `free2` | `FREE` | 2 | Uji ownership `403` lintas user |
| `free3` | `free3@assettracker.local` | `free3` | `FREE` | 0 | Akun kosong |
| `premium1` | `premium1@assettracker.local` | `premium1` | `PREMIUM` | 12 | DCA `NVDA` (120 & 40 → avg `$80` vs `$100` = `+25%`), `USOIL` short loss, tren 6 bulan |
| `premium2` | `premium2@assettracker.local` | `premium2` | `PREMIUM` | 3 | Uji ownership lintas user premium |
| `premium3` | `premium3@assettracker.local` | `premium3` | `PREMIUM` | 1 | Uji analytics minim data |
| `admin` | `admin@assettracker.local` | `admin123` | `ADMIN` | 0 | Operasional user murni |

> **Perhatian:** Menjalankan ulang `npm run prisma:seed` akan mereset `name`, `password`, `role`, dan `premiumExpiresAt` seluruh akun seed kembali ke nilai bawaannya.

---

## Daftar Endpoint API

Semua endpoint selain `/api/health`, `/api/auth/register`, dan `/api/auth/login` membutuhkan header `Authorization: Bearer <token>`.

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Cek kesehatan server |
| `POST` | `/api/auth/register` | Public | Registrasi akun `FREE` baru + email sambutan opsional |
| `POST` | `/api/auth/login` | Public | Login & penerbitan JWT (auto-sync expired premium) |
| `GET` | `/api/users/me` | Semua Role | Ambil profil user yang sedang login |
| `PATCH` | `/api/users/me` | Semua Role | Perbarui nama profil (`2`–`100` karakter) |
| `PUT` | `/api/users/me/avatar` | Semua Role | Upload/ganti avatar (`form-data` key `avatar`, maks 2 MB) |
| `DELETE` | `/api/users/me/avatar` | Semua Role | Hapus avatar dari DB dan folder `uploads/` |
| `GET` | `/api/categories` | Semua Role | Daftar kategori aset |
| `GET` | `/api/assets` | Semua Role | Daftar 20 harga dummy `AssetPrice` |
| `GET` | `/api/journals/stats/basic` | `FREE`, `PREMIUM` | Ringkasan total per posisi & batas kuota |
| `GET` | `/api/journals/stats/analytics` | `PREMIUM` | Summary analytics DCA, bucket, dan tren 6 bulan |
| `GET` | `/api/journals/export` | `PREMIUM` | Export jurnal ke CSV (mendukung filter aktif) |
| `GET` | `/api/journals` | `FREE`, `PREMIUM` | List jurnal (`page`, `limit`, `search`, `categoryId`, `positionType`, `sortBy`, `order`) |
| `POST` | `/api/journals` | `FREE`, `PREMIUM` | Tambah jurnal baru (dibatasi kuota 10 untuk `FREE`) |
| `GET` | `/api/journals/:id` | `FREE`, `PREMIUM` | Detail jurnal (khusus pemilik) |
| `PUT` | `/api/journals/:id` | `FREE`, `PREMIUM` | Perbarui jurnal (khusus pemilik; catatan lama dipertahankan jika kosong) |
| `DELETE` | `/api/journals/:id` | `FREE`, `PREMIUM` | Hapus jurnal (khusus pemilik) |
| `GET` | `/api/payments/me` | `FREE`, `PREMIUM` | Riwayat pembayaran & `activePendingPayment` |
| `POST` | `/api/payments/checkout` | `FREE`, `PREMIUM` | Buat order simulasi `PENDING` (maks 1 aktif) |
| `POST` | `/api/payments/:orderCode/confirm` | `FREE`, `PREMIUM` | Konfirmasi order `PENDING` → `PAID` & aktifkan `PREMIUM` |
| `POST` | `/api/payments/:orderCode/cancel` | `FREE`, `PREMIUM` | Batalkan order `PENDING` → `FAILED` |
| `GET` | `/api/admin/users` | `ADMIN` | List user + `totalNonAdminUsers` + pagination |
| `PATCH` | `/api/admin/users/:id/name` | `ADMIN` | Ganti nama user (diblokir untuk sesama `ADMIN` lain) |
| `PATCH` | `/api/admin/users/:id/password` | `ADMIN` | Reset password `6`–`72` karakter (diblokir untuk sesama `ADMIN` lain) |
| `PATCH` | `/api/admin/users/:id/role` | `ADMIN` | Ubah tier `FREE` ↔ `PREMIUM` (tidak bisa untuk diri sendiri / `ADMIN`) |
| `DELETE` | `/api/admin/users/:id` | `ADMIN` | Hapus user non-ADMIN beserta file avatar fisiknya |

---

## Kode Error Standar

Format error JSON selalu konsisten (`{ success: false, code, message, details }`):

- **`400`:** `VALIDATION_ERROR`, `INVALID_FILE_TYPE`, `FILE_REQUIRED`, `INVALID_PAYMENT_STATE`, `ADMIN_SELF_MODIFICATION`, `INVALID_TARGET_ROLE`
- **`401`:** `INVALID_CREDENTIALS`, `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`
- **`403`:** `OWNERSHIP_FORBIDDEN`, `FREE_QUOTA_EXCEEDED`, `PREMIUM_REQUIRED`, `ADMIN_REQUIRED`, `ADMIN_JOURNAL_FORBIDDEN`
- **`404`:** `RESOURCE_NOT_FOUND`, `ROUTE_NOT_FOUND`
- **`409`:** `EMAIL_ALREADY_EXISTS`
- **`413`:** `FILE_TOO_LARGE`
- **`429`:** `RATE_LIMIT_EXCEEDED`
- **`500`:** `INTERNAL_SERVER_ERROR`

---

## Pengujian dengan Postman

1. Import file `postman_collection.json` di root proyek.
2. Semua variabel (`baseUrl`, `token`, `adminToken`, `journalId`, `orderCode`, `targetUserId`) tersimpan otomatis di **Collection Variables** saat request dijalankan.
3. Jalankan **Register Akun Uji Baru** dan **Login Admin** di folder `02 - Auth` terlebih dahulu agar pengujian folder `03`–`07` tidak mengubah data akun seed.
4. Untuk endpoint **Upload My Avatar**, buka tab **Body → form-data**, lalu klik **Select Files** pada baris key `avatar`.