# Panduan Pemulihan (Disaster Recovery) & Setup Laptop Baru — Website MMD Darussalamah

Dokumen ini adalah panduan lengkap langkah demi langkah untuk menyiapkan ulang lingkungan pengembangan **Website MMD (Majlis Musyawaroh Darussalam)** — Madrasah Islamiyah Darussalamah — dari nol apabila suatu saat laptop mengalami error, install ulang Windows, atau pindah ke perangkat baru.

> **Kabar baik:** Seluruh kode website, data Google Sheets, database Supabase, dan hosting produksi di Vercel semuanya tersimpan aman di **Cloud**. Jika laptop rusak sekalipun, **tidak ada data produksi yang hilang** selama akun-akun Cloud di Bagian 1 tetap aman.

---

## Ringkasan Alur Pemulihan Cepat

```text
[1. Siapkan Akun Cloud]
        │
        ▼
[2. Install Software Dasar: Git, Node.js, Antigravity IDE, Chrome]
        │
        ▼
[3. Install Vercel CLI & Login GitHub / Vercel]
        │
        ▼
[4. Clone Repository MMD dari GitHub & Jalankan npm install]
        │
        ▼
[5. Pulihkan File Rahasia (.env.local) dari Vercel Dashboard]
        │
        ▼
[6. Pasang Ulang Plugin, Skill, & MCP Server di Antigravity]
        │
        ▼
[7. Verifikasi (Lint, Build, Server Lokal, & Tes Regresi 17/17)]
```

---

## 1. Daftar Akun Cloud Wajib (Simpan Aksesnya di Tempat Aman)

Pastikan email, password, dan 2FA untuk 4 akun utama berikut selalu dicatat di tempat aman (mis. Password Manager atau buku arsip pengurus):

| No | Layanan | Fungsi Utama | Detail Project |
| :--- | :--- | :--- | :--- |
| 1 | **GitHub** | Penyimpanan seluruh source code & riwayat commit | Repo: `atokhusnul12-svg/MMD` |
| 2 | **Vercel** | Hosting website produksi & penyimpanan Environment Variables | Scope/Team: `web-hki`, Project: `waka-iii`, Domain: https://waka-iii.vercel.app |
| 3 | **Supabase** | Database Cloud (mutasi Admin WAKA I, WAKA II, Anggota LBM + RLS) | Project: `mmd-darussalamah` (Region: `ap-southeast-1`) |
| 4 | **Google Account** | Pemilik file Google Sheets (WAKA I, II, III, Keuangan, Kalender), Google Docs Jurnal, & Google Apps Script | Disarankan simpan salinan daftar link Sheets & Backup berkala |

> **Peringatan Keamanan:** Jangan pernah menyimpan password Admin, token API, atau isi `.env.local` di dalam repository GitHub. Simpan di Vercel Dashboard atau Password Manager pribadi.

---

## 2. Software Dasar yang Harus Diinstall di Laptop Baru (Windows)

Install berurutan dari sumber resmi:

1. **Git for Windows**  
   - Unduh: https://git-scm.com/download/win  
   - Pilih pengaturan default saat instalasi.
   - Cek keberhasilan di PowerShell:
     ```powershell
     git --version
     ```

2. **Node.js (LTS terbaru / v22+ atau v26+)** *(sudah termasuk `npm`)*  
   - Unduh: https://nodejs.org  
   - Versi referensi laptop saat ini: Node `v26.15.0`, npm `11.21.3`.
   - Cek keberhasilan:
     ```powershell
     node -v
     cmd /c npm -v
     ```
   - **Catatan Khusus Windows PowerShell:** Jika muncul error `npm.ps1 cannot be loaded because running scripts is disabled`, ada 2 solusi:
     - **Opsi A (Direkomendasikan — sekali saja):** Jalankan di PowerShell:
       ```powershell
       Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
       ```
     - **Opsi B:** Selalu jalankan perintah npm/vercel lewat `cmd /c npm ...` atau `cmd /c vercel ...`.

3. **Google Antigravity IDE** *(AI Coding Agent & Editor utama)*  
   - Unduh dari situs resmi Google Antigravity dan login menggunakan akun Google pengembang Anda.
   - *(Opsional tambahan: VS Code jika dibutuhkan sebagai editor pendamping.)*

4. **Google Chrome**  
   - Digunakan untuk pratinjau lokal, inspeksi DevTools, cetak PDF F4 Portrait, dan fitur browser agent di Antigravity.

5. **Vercel CLI (Global)**  
   - Install via terminal:
     ```powershell
     cmd /c npm install -g vercel
     ```
   - Verifikasi & login:
     ```powershell
     cmd /c vercel --version
     cmd /c vercel login
     ```

---

## 3. Clone Project & Install Dependensi Website

Buka PowerShell di folder kerja yang diinginkan (misalnya `D:\`):

```powershell
# 1. Konfigurasi identitas Git (sekali saja di laptop baru)
git config --global user.name "Nama Anda"
git config --global user.email "email-github-anda@contoh.com"

# 2. Clone repository MMD dari GitHub
git clone https://github.com/atokhusnul12-svg/MMD.git D:\MMD
cd D:\MMD

# 3. Install seluruh library project dari package.json
cmd /c npm install
```

### Daftar Library Utama Project (Terinstall Otomatis via `npm install`)

| Paket | Versi Referensi | Kegunaan |
| :--- | :--- | :--- |
| `next` | `^16.4.3` | Framework Next.js App Router + Turbopack |
| `react` & `react-dom` | `19.3.0` | Library UI React 19 |
| `tailwindcss` & `@tailwindcss/turbopack` | `^4` | Styling Tailwind CSS v4 |
| `framer-motion` | `^14.2.0` | Animasi halaman, modal, & angka statistik (`CountUp`) |
| `lucide-react` | `^1.55.0` | Ikon antarmuka |
| `papaparse` | `^5.7.0` | Parser data CSV Google Sheets |
| `web-push` | `^3.6.7` | Notifikasi Web Push (VAPID) |
| `eslint` & `eslint-config-next` | `^9` / `^16.4.3` | Pemeriksaan kualitas kode |

> **Catatan:** File [AGENTS.md](AGENTS.md) dan skill lokal `.agents/skills/ui-ux-pro-max/` **sudah ikut tersimpan di GitHub**, sehingga otomatis hadir kembali begitu Anda melakukan `git clone`.

---

## 4. Pulihkan Konfigurasi `.env.local` (Wajib untuk Mode Lokal)

File `.env.local` sengaja **tidak disimpan di GitHub** (di-ignore di `.gitignore`) demi keamanan. Di laptop baru, buat kembali file `.env.local` di root folder `D:\MMD\.env.local`.

### Cara Cepat Menarik Variabel dari Vercel
```powershell
cd D:\MMD
cmd /c vercel link --scope web-hki --project waka-iii --yes
cmd /c vercel env pull .env.local --environment development --scope web-hki --project waka-iii
```
*(Variabel bertipe `Secret` di Production yang tidak ikut tertarik ke `development` bisa disalin secara manual dari **Vercel Dashboard → Project `waka-iii` → Settings → Environment Variables**.)*

### Daftar Nama Environment Variable yang Digunakan
Lihat template lengkapnya di file [.env.example](.env.example). Variabel inti yang wajib terisi agar fitur Admin & Sinkronisasi bekerja di lokal:

1. **Supabase Cloud (Mutasi Admin WAKA I, WAKA II, Anggota LBM):**
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_ADMIN_EMAIL`
   - `SUPABASE_ADMIN_PASSWORD` *(ambil dari Password Manager / reset password akun service admin di Supabase Auth jika lupa)*
2. **Google Apps Script Dual-Write (Tulis Otomatis ke Google Sheets):**
   - `GOOGLE_SHEETS_SCRIPT_URL` *(URL `/exec` Apps Script WAKA III `v3.1.0-ANGGOTA-SYNC`)*
   - `WAKA1_SHEETS_SCRIPT_URL` *(URL `/exec` Apps Script WAKA I `v1.0.0-WAKA1-MULTI-YEAR`)*
   - `WAKA2_SHEETS_SCRIPT_URL` *(URL `/exec` Apps Script WAKA II `v1.0.0-WAKA2-MULTI-YEAR`)*
   - `SHEETS_API_SECRET_TOKEN` *(token pengaman Apps Script)*
3. **Autentikasi Admin Website (Opsional jika pakai default, direkomendasikan diisi di produksi):**
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
4. **Sumber Data Tahun Ajaran Baru (`2027–2028`) — diisi saat periode baru siap digunakan:**
   - `NEXT_PUBLIC_TA_2027_2028_HIJRI`
   - `NEXT_PUBLIC_WAKA1_2027_2028_CSV_URL`, `NEXT_PUBLIC_WAKA1_2027_2028_EDIT_URL`
   - `NEXT_PUBLIC_WAKA2_2027_2028_CSV_URL`, `NEXT_PUBLIC_WAKA2_2027_2028_EDIT_URL`, `NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_URL`
   - `NEXT_PUBLIC_ANGGOTA_RIWAYAT_2027_2028_CSV_URL`, `NEXT_PUBLIC_BAHSU_2027_2028_CSV_URL`
   - `NEXT_PUBLIC_KEUANGAN_2027_2028_CSV_URL`, `NEXT_PUBLIC_KALENDER_2027_2028_CSV_URL`
5. **Web Push Notification (VAPID):**
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY`
   - `VAPID_SUBJECT`

---

## 5. Plugin, Skill, dan MCP Server di Antigravity yang Perlu Dipasang Ulang

Bagian ini tersimpan di folder profil Windows (`C:\Users\<NamaUser>\.gemini\config\`), sehingga **tidak ikut dalam GitHub project** dan perlu dipasang ulang saat pindah laptop (atau dicadangkan foldernya).

### A. Plugin Antigravity (`~/.gemini/config/plugins/`)

Install melalui **Antigravity Plugins Manager / Marketplace** atau dari repository resminya:

| No | Nama Plugin | Sumber / Repository | Fungsi dalam Pengembangan Web MMD |
| :--- | :--- | :--- | :--- |
| 1 | **Supabase** (`supabase`) | Marketplace resmi Antigravity / `github.com/supabase-community/supabase-plugin` | Menghubungkan **Supabase MCP Server** (`supabase_mcp`) untuk migrasi SQL, cek RLS, advisor keamanan, dan query database langsung dari Antigravity, serta memuat skill `supabase` & `supabase-postgres-best-practices`. |
| 2 | **Anti Slop** (`antislop` v4.1.0) | Marketplace / `github.com/miqdadbadjuber/anti-slop` | Menjaga kualitas UI, copywriting, aksesibilitas/kontras warna (`antislop-contrast` MCP), responsif mobile, dan kebersihan komentar kode. Memuat 7 sub-skill (`antislop`, `antislop-ui`, `antislop-copywriting`, `antislop-human`, `antislop-layoutmobile`, `antislop-code`, `antislop-pixel`). |

> **Opsional tambahan yang sangat disarankan di Antigravity Marketplace:**
> - **Vercel** (`antigravity-plugins-partners/plugin/vercel-plugin`) — jika ingin mengelola deployment & log Vercel langsung lewat MCP.
> - **Chrome DevTools** (`antigravity-plugins-official/plugin/chrome-devtools-plugin`) — untuk audit tampilan & debugging browser mendalam.

### B. Koneksi MCP Server yang Wajib Login Ulang

1. **`supabase_mcp`** *(bagian dari Plugin Supabase)*  
   - Setelah install plugin **Supabase**, buka **Plugins Manager → Supabase → Sign in / Connect Account** dan login menggunakan akun pemilik organisasi Supabase (`mmd-darussalamah`).
   - Pastikan akses ke project `mmd-darussalamah` aktif agar Antigravity bisa menjalankan `apply_migration`, `execute_sql`, dan `get_advisors`.

### C. Global Skills Antigravity (`~/.gemini/config/skills/`)

Daftar skill global yang terpasang di laptop ini dan dipakai saat mengembangkan Web MMD:

| Kategori | Nama Skill | Kegunaan Utama |
| :--- | :--- | :--- |
| **Database & Backend** | `supabase` | Integrasi Supabase, Auth, RLS, Storage, debugging |
| | `supabase-postgres-best-practices` | Best practice skema tabel, index, migrasi, dan performa RLS Postgres |
| **React, Next.js & Vercel** | `vercel-react-best-practices` | Pola performa React 19 & Next.js 16 App Router |
| | `vercel-composition-patterns` | Pola komposisi komponen React yang rapi & skalabel |
| | `deploy-to-vercel` | Alur deployment & preview di Vercel |
| | `vercel-optimize` | Optimasi biaya, caching, dan kecepatan route Vercel |
| **UI/UX & Desain** | `frontend-design` | Arahan visual & tipografi non-generik (palet Islamic Contemporary) |
| | `web-design-guidelines` | Audit UX, aksesibilitas, dan kerapian antarmuka |
| **Kualitas, Keamanan & Tes** | `production-webapp-engineering` | Standar arsitektur full-stack siap produksi |
| | `production-security-review` | Audit keamanan OWASP (CSRF, Cookie HttpOnly, Formula Injection, RLS) |
| | `webapp-testing` | Pengujian aplikasi web lokal & verifikasi tampilan |

### D. Workspace Skill (Otomatis Terbawa di Git)

| Nama Skill | Lokasi di Project | Status Backup |
| :--- | :--- | :--- |
| **`ui-ux-pro-max`** | `.agents/skills/ui-ux-pro-max/` | **Sudah tersimpan di GitHub** — otomatis ada setelah `git clone`, tidak perlu install ulang. |

### E. Cara Paling Praktis Mem-backup Plugin & Skill Saat Ini (Opsional)
Jika ingin pindah laptop dalam 1 menit tanpa install satu per satu, cukup salin (zip/copy ke Flashdisk atau Google Drive pribadi) folder berikut — **pastikan tidak berisi token login yang dibagikan ke orang lain**:
- `C:\Users\<User>\.gemini\config\skills\`
- `C:\Users\<User>\.gemini\config\plugins\`

---

## 6. Referensi File Penting di Repository (Arsitektur Web MMD)

Jika ingin melanjutkan pengembangan atau memperbaiki fitur tertentu, berikut peta file kuncinya:

- **Google Apps Script (Sinkronisasi Dua Arah ke Google Sheets):**
  - `google-apps-script/Waka1Sync.js` → Spreadsheet WAKA I (Takziran & Santri MI/MTs/MA)
  - `google-apps-script/Waka2Sync.js` → Spreadsheet WAKA II (Presensi 32 kolom & Santri)
  - `google-apps-script/Code.js` → Spreadsheet WAKA III (Anggota LBM `PERKEMBANGAN` & Delegasi Bahsu Multi-Tahun Ajaran `v3.1.0-ANGGOTA-SYNC`)
  - `google-apps-script/MigrationMultiYear.js` → Script migrasi & backup multi-tahun ajaran
- **Database & API Mutasi Admin:**
  - `lib/supabaseWaka.js` → Koneksi PostgREST Supabase (public read + server-only admin JWT write)
  - `app/api/waka-mutations/route.js` → Endpoint khusus Admin (`POST`) untuk WAKA I, WAKA II, Anggota LBM + dual-write Google Sheets
  - `app/api/sheets/route.js` → Proxy CSV Google Sheets + guard Keuangan khusus Admin + tulis agenda Bahsu
- **Konfigurasi Multi-Tahun Ajaran & Sumber Data:**
  - `lib/academicYears.js` → Master periode (`2026-2027`, `2027-2028`)
  - `lib/dataLinks.js` → Pusat tautan CSV, Edit URL, dan Google Docs Jurnal per tahun ajaran
- **Sistem Cetak Resmi (F4 Portrait, Margin Narrow, Book Antiqua, Word & PDF):**
  - `components/PrintHeaderFooter.js`, `components/PrintExportMenu.js`, `lib/exportWordDoc.js`
  - Aset Kop & Footer: `public/print-kop.jpg`, `public/print-footer.png`
- **Panduan Operasional Lainnya di Repo:**
  - [PANDUAN_PENGGUNAAN_DAN_DEPLOY.md](PANDUAN_PENGGUNAAN_DAN_DEPLOY.md)
  - [PANDUAN_MULTI_TAHUN_AJARAN.md](PANDUAN_MULTI_TAHUN_AJARAN.md)
  - [PANDUAN_SINKRONISASI_BAHSU.md](PANDUAN_SINKRONISASI_BAHSU.md)

---

## 7. Checklist Verifikasi Setelah Setup Laptop Baru

Jalankan perintah berikut di folder `D:\MMD` untuk memastikan laptop baru siap 100% untuk pengembangan dan deployment:

```powershell
# 1. Pastikan tidak ada error lint
cmd /c npm run lint

# 2. Pastikan production build lulus seluruh route (26/26)
cmd /c npm run build

# 3. Jalankan server lokal untuk pengujian
cmd /c npm run dev
# Lalu buka di Chrome: http://localhost:3000

# 4. (Opsional) Jalankan suite pengujian otomatis 17 skenario Multi-Tahun Ajaran
#    (jalankan pada terminal terpisah saat `npx next start -p 3001` aktif)
$env:TEST_BASE_URL='http://localhost:3001'; node scripts/test-multi-year.mjs
```

### Cara Deploy Perubahan ke Produksi (https://waka-iii.vercel.app)
Vercel sudah terhubung otomatis ke branch `main` GitHub (`atokhusnul12-svg/MMD`). Cukup jalankan:

```powershell
git status
git add <file-yang-diubah>
git commit -m "deskripsikan perubahan"
git push origin main
```
Dalam ±15–30 detik, Vercel otomatis membangun dan memublikasikan versi terbaru ke https://waka-iii.vercel.app.

---

## 8. Tips Perawatan Berkala Agar Selalu Aman

1. **Selalu `git push` setiap selesai sesi kerja** agar kode terbaru aman di GitHub.
2. **Jangan pernah commit `.env.local`** (pastikan selalu cek `git status` sebelum commit).
3. **Backup berkala Google Sheets** (minimal 1 bulan sekali, klik *File → Make a copy* atau *Download `.xlsx`*) untuk WAKA I, WAKA II, WAKA III, Keuangan, dan Kalender.
4. **Saat menambah periode tahun ajaran baru (mis. `2027–2028`)**, ikuti alur di [PANDUAN_MULTI_TAHUN_AJARAN.md](PANDUAN_MULTI_TAHUN_AJARAN.md) tanpa menghapus atau menimpa data `2026–2027`.
