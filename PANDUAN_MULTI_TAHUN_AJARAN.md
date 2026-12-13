# PANDUAN SISTEM MULTI TAHUN AJARAN — WEBSITE MMD DARUSSALAMAH

Dokumen ini memuat hasil **audit struktur data**, **rancangan arsitektur Multi Tahun Ajaran**, **prosedur migrasi aman (backup + dry-run)**, **daftar konfigurasi/URL yang perlu dilengkapi pengurus**, serta **SOP pengisian data periode 2027–2028** dan periode berikutnya.

---

## 1. HASIL AUDIT STRUKTUR DATA & INTEGRASI SAAT INI

Audit dilakukan langsung terhadap seluruh file sumber aplikasi dan 6 lembar kerja Google Sheets produksi (100% *read-only*):

| Modul | Struktur Nyata Spreadsheet 2026–2027 | Jumlah Data Saat Ini | Metode Pemisahan Dipilih | Catatan Audit Penting |
| :--- | :--- | :---: | :---: | :--- |
| **WAKA I** (Santri & Takziran) | 13 kolom horizontal: `Tingkat, Kelas, No, Nama, Domisili, Data Takziran, Jml_Bulan_Takziran, Takziran_Dzulqo'dah ... Takziran_RTsani` (header baris 4) | 1.098 santri (854 Bebas, 244 Takzir) | **Metode B** (Tab/Spreadsheet terpisah per Tahun Ajaran) | Kolom bulan bersifat horizontal sehingga tab terpisah menjaga formula & format utuh. Identitas santri dikelola sebagai master bersama; kelas & catatan takziran per periode. |
| **WAKA II** (Absensi & Jurnal 3 Program) | 32 kolom tabular multi-bulan (`Bulan, Program, Tingkat, Kelas, No, Nama, Domisili, Usbu1..4, Total_*`) + Google Docs published URL | Aliyah 67, Tsanawiyah 82, Mubahitsin 100 (5 bulan) | **Metode B** (Tab/CSV absensi & Dokumen Google Docs baru per Tahun Ajaran; juga mendukung kolom `Tahun Ajaran` otomatis) | Dokumen Google Docs Jurnal 2026–2027 tetap tersimpan utuh; 2027–2028 memakai URL Google Docs baru per program/periode. |
| **WAKA III — Anggota LBM** (`PERKEMBANGAN`) | 10 kolom (`No., NAMA, KELAS, ID, PERKEMBANGAN, TTL, ALAMAT, DOMISILI, AYAH/IBU, BAHTSU YANG DIDATANGI`) | 25 santri LBM | **Master Biodata Bersama** + Tab histori tahunan (`RIWAYAT_ANGGOTA_LBM` & `RIWAYAT_BAHSU_2027_2028`) | Biodata tidak digandakan. Riwayat forum pada periode 2027–2028 dihitung khusus dari agenda Bahsu 2027–2028 sehingga Kolom J 2026–2027 tidak bocor maupun tertimpa. |
| **WAKA III — Delegasi Bahsu** (`DAFTAR PEMBERANGKATAN BAHSU`) | 5 kolom (`No., Bahtsul Masail, Tanggal, Delegasi, Keterangan`), 1 baris = 1 catatan forum, terhubung 2-arah ke Apps Script & `/api/sheets` POST | 47 forum (39 Sudah, 1 Belum, 7 Izin) | **Metode A** (Tambahkan Kolom F: `Tahun Ajaran`) + dukungan opsional tab/spreadsheet terpisah | Ideal untuk Metode A karena 1 baris = 1 catatan agenda. Apps Script `v3.0.0-MULTI-YEAR` memvalidasi `tahunAjaran`, memulai nomor `No.` dari 1 untuk periode baru, dan menyinkron 2027–2028 ke tab `RIWAYAT_BAHSU_2027_2028`. |
| **Keuangan** (RAB & LPJ) | Baris 2 tertulis jelas: **`Tahun Ajaran 1447-1448 H / 2026-2027 M`**. Terdiri dari 1 tab Ringkasan + 7 tab rincian bulanan (`R. Awal`, `R. Tsani`, `Dzulqo'dah`, `Dzulhijjah`, `Muharrom`) | 5 periode, RAB Rp 73.438.000, LPJ Rp 67.632.000, Saldo Rp 5.806.000 | **Metode B** (Spreadsheet/Tab Ringkasan & Detail terpisah per Tahun Ajaran) | Terkonfirmasi memakai **Tahun Ajaran** (bukan tahun anggaran kalender terpisah). Fallback hardcode `R. Awwal` & `R. Tsani` di `lib/fetchCSV.js` kini dikunci ketat **hanya untuk `2026-2027`**. |
| **Kalender MMD** | Baris 2 tertulis jelas: `Syawwal 1447 H – Sya'ban 1448 H \| Maret 2026 – Januari 2027`. Format 5 kolom (`Tanggal Lengkap, Waktu, Hari, Kegiatan, Kordinator`) | 427 agenda (11 bulan; 78 agenda WAKA III) | **Metode B** (Tab/Spreadsheet terpisah per Tahun Ajaran) | Kalender 2027–2028 dimulai bersih dengan 0 agenda lama. |

---

## 2. ARSITEKTUR SISTEM MULTI TAHUN AJARAN

### A. Master Konfigurasi (`lib/academicYears.js`)
- `2026-2027`: `status: 'current'`, `isDefault: true`, `hijriLabel: '1447–1448 H'`.
- `2027-2028`: `status: 'upcoming'`, `isDefault: false`, `hijriLabel` opsional melalui `NEXT_PUBLIC_TA_2027_2028_HIJRI` (ditampilkan hanya setelah dikonfirmasi resmi).
- Untuk menambah periode berikutnya (mis. `2028-2029`), cukup tambah 1 objek di `ACADEMIC_YEARS` (`lib/academicYears.js`) dan konfigurasi URL/env di `lib/dataLinks.js` tanpa membangun ulang struktur website.

### B. Navigasi & Parameter URL (`?tahunAjaran=...`)
- Dropdown Tahun Ajaran tersedia di **Navbar Desktop**, **Navbar Mobile**, **Mobile Drawer**, **Dashboard WAKA III**, dan **Halaman Admin (`/login`)**.
- Pilihan dipertahankan di seluruh perpindahan halaman lewat query parameter `?tahunAjaran=2026-2027` atau `?tahunAjaran=2027-2028` sambil **tetap mempertahankan parameter lain** (contoh: `/waka-ii/aliyah?tab=jurnal&tahunAjaran=2027-2028`).
- Apabila periode `2027-2028` belum memiliki data, seluruh halaman menampilkan **Empty State informatif** (`components/PeriodEmptyState.js`), bukan error dan bukan data 2026–2027.

### C. Keamanan Penulisan & Perlindungan Data Lama (`/api/sheets` & Apps Script v3.0.0)
1. **Validasi Server Wajib:** Setiap permintaan `POST /api/sheets` **wajib** menyertakan `tahunAjaran` yang valid; jika kosong atau tidak terdaftar, server langsung menolak dengan HTTP `400`.
2. **Guard Anti-Kebocoran Periode Baru:** Sebelum menulis data `2027-2028` melalui URL Apps Script bersama, server memeriksa endpoint `doGet` Apps Script. Apabila Apps Script yang ter-deploy masih versi lama (`v2.1.0` yang belum mengenal `tahunAjaran`), server **memblokir penulisan dengan HTTP `409 Conflict`** agar data 2027–2028 tidak mungkin masuk ke data 2026–2027.
3. **Tombol Edit di Sheets per Periode:** Pada `2026-2027`, tombol membuka spreadsheet lama. Pada `2027-2028`, tombol **hanya** membuka URL spreadsheet 2027–2028 yang dikonfigurasi — jika belum dikonfigurasi, tombol menampilkan status *"Sheets 2027–2028 Belum Diatur"* dan tidak pernah membuka spreadsheet 2026–2027 secara keliru.

---

## 3. LANGKAH MIGRASI GOOGLE SHEETS (AMAN, BACKUP, DRY-RUN, IDEMPOTEN)

### Langkah 0: Uji Dry-Run Lokal (Read-Only)
Jalankan dari terminal folder proyek:
```bash
node scripts/dry-run-migration-multi-year.mjs
```
Script ini 100% *read-only*, menghitung seluruh baris data 2026–2027 dan memverifikasi isolasi 2027–2028.

### Langkah 1: Perbarui Kode Google Apps Script (WAKA III)
1. Buka Spreadsheet WAKA III (`1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4`) → **Extensions → Apps Script**.
2. Salin isi terbaru [google-apps-script/Code.js](google-apps-script/Code.js) (**versi `3.0.0-MULTI-YEAR`**) ke file `Code.gs`.
3. Tambahkan file script ke-2 bernama `MigrationMultiYear.gs` dan salin isi [google-apps-script/MigrationMultiYear.js](google-apps-script/MigrationMultiYear.js).
4. Jika Anda juga ingin mem-backup & membuat template WAKA I & WAKA II otomatis via script, masukkan File ID Google Drive spreadsheet WAKA I & WAKA II pada objek `MIGRASI_CONFIG.SPREADSHEETS` di `MigrationMultiYear.gs`.
5. Simpan (`Ctrl+S`).

### Langkah 2: Backup Penuh Sebelum Migrasi (WAJIB)
1. Pada editor Apps Script, pilih file `MigrationMultiYear.gs`.
2. Pilih fungsi **`backupSemuaSpreadsheet`** di dropdown atas lalu klik **Run**.
3. Catat dan simpan URL folder backup `BACKUP_MMD_PRE_MIGRASI_YYYYMMDD_HHMM` dari Log Eksekusi.

### Langkah 3: Dry-Run di Apps Script (WAJIB)
1. Pilih fungsi **`dryRunMigrasiMultiTahunAjaran`** lalu klik **Run**.
2. Periksa Log Eksekusi: pastikan jumlah baris agenda Bahsu yang akan ditandai `2026-2027`, jumlah master anggota LBM (`25`), dan nama tab template 2027–2028 sudah sesuai.

### Langkah 4: Eksekusi Migrasi & Pembuatan Template 2027–2028
Setelah backup & dry-run terverifikasi:
1. Jalankan **`eksekusiMigrasiWaka3SetelahBackup`**:
   - Menambahkan kolom F `Tahun Ajaran` + validasi dropdown pada `DAFTAR PEMBERANGKATAN BAHSU`.
   - Menandai seluruh 47 baris agenda lama sebagai `2026-2027` tanpa mengubah kolom A–E maupun formula.
   - Membuat tab kosong (header saja) `RIWAYAT_ANGGOTA_LBM` dan `RIWAYAT_BAHSU_2027_2028`.
   - Aman dijalankan ulang (*idempoten*, tidak membuat duplikasi).
2. Jalankan **`buatSemuaTemplatePeriode2027_2028SetelahBackup`**:
   - Menggandakan struktur header, lebar kolom, format, dan validasi untuk **Kalender**, **Keuangan**, **WAKA I**, dan **WAKA II** ke tab baru `... 2027-2028`, lalu membersihkan seluruh baris data lama (0 transaksi/agenda/takziran lama yang tersalin).
3. **Deploy Ulang Web App Apps Script:**
   - Klik **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**.
   - Verifikasi lewat tombol **Tes Koneksi** di halaman Admin (harus menampilkan versi `3.0.0-MULTI-YEAR` dan status `multiYearSupported`).

---

## 4. DAFTAR KEKURANGAN / KONFIGURASI YANG HARUS DILENGKAPI PENGURUS

Karena tidak boleh mengarang File ID, URL CSV publikasi, maupun dokumen Google Docs baru, berikut daftar item yang belum ada di repository dan perlu Anda lengkapi saat mulai mengaktifkan data periode **2027–2028**:

| No | Item yang Perlu Dilengkapi | Variabel Lingkungan (`.env.local` & Vercel) | Keterangan |
| :-: | :--- | :--- | :--- |
| 1 | **File ID Google Drive WAKA I & WAKA II** | *(Diisi di `MigrationMultiYear.js`)* + `NEXT_PUBLIC_WAKA1_2026_2027_EDIT_URL`, `NEXT_PUBLIC_WAKA2_2026_2027_EDIT_URL` | Saat ini repo hanya menyimpan URL publikasi CSV (`2PACX-...`) untuk WAKA I & WAKA II, belum menyimpan URL `/edit` spreadsheet aslinya. |
| 2 | **Tahun Hijriah Resmi 2027–2028** | `NEXT_PUBLIC_TA_2027_2028_HIJRI` | Isi misalnya `1448–1449 H` hanya setelah dikonfirmasi resmi oleh pengurus. |
| 3 | **Sumber Data WAKA I (2027–2028)** | `NEXT_PUBLIC_WAKA1_2027_2028_CSV_URL`, `NEXT_PUBLIC_WAKA1_2027_2028_EDIT_URL` | Publish tab/spreadsheet template `2027-2028` ke web sebagai CSV (`File → Share → Publish to web → CSV`). |
| 4 | **Sumber Absensi & Dokumen Jurnal WAKA II (2027–2028)** | `NEXT_PUBLIC_WAKA2_2027_2028_CSV_URL`, `NEXT_PUBLIC_WAKA2_2027_2028_EDIT_URL`, serta `NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_ALIYAH_URL`, `..._TSANAWIYAH_URL`, `..._MUBAHITSIN_URL` (atau `..._JURNAL_URL`) | Buat dokumen Google Docs **baru** untuk Jurnal 2027–2028 (jangan menimpa dokumen 2026–2027), lalu pilih *Publish to web*. |
| 5 | **WAKA III (Bahsu & Riwayat Anggota 2027–2028)** | Opsional: `NEXT_PUBLIC_ANGGOTA_RIWAYAT_2027_2028_CSV_URL`, `NEXT_PUBLIC_ANGGOTA_2027_2028_EDIT_URL`, `NEXT_PUBLIC_BAHSU_2027_2028_EDIT_URL` (dan `NEXT_PUBLIC_BAHSU_2027_2028_CSV_URL` jika memakai tab terpisah) | Untuk Metode A (kolom `Tahun Ajaran`), data Bahsu 2027–2028 langsung terbaca otomatis setelah `Code.js` v3.0.0 di-deploy. Isi `EDIT_URL` agar tombol *Edit di Sheets* aktif untuk 2027–2028. |
| 6 | **Sumber Data Keuangan RAB & LPJ (2027–2028)** | `NEXT_PUBLIC_KEUANGAN_2027_2028_CSV_URL`, `NEXT_PUBLIC_KEUANGAN_2027_2028_EDIT_URL`, `NEXT_PUBLIC_KEUANGAN_2027_2028_DETAIL_SHEETS_JSON` | Salin template spreadsheet/tab keuangan 2027–2028, publish ke CSV, dan daftarkan tab rincian bulanan dalam format JSON array. |
| 7 | **Sumber Data Kalender MMD (2027–2028)** | `NEXT_PUBLIC_KALENDER_2027_2028_CSV_URL`, `NEXT_PUBLIC_KALENDER_2027_2028_EDIT_URL` | Publish tab template kalender `2027-2028` ke CSV. |
| 8 | **Deployment Apps Script v3.0.0** | `GOOGLE_SHEETS_SCRIPT_URL` (atau `GOOGLE_SHEETS_SCRIPT_URL_2027_2028` jika terpisah) | Wajib deploy `google-apps-script/Code.js` v3.0.0 sebelum menambah agenda Bahsu 2027–2028 dari website. |

---

## 5. SOP PENGISIAN DATA BARU PERIODE 2027–2028

1. **Pindah ke Periode 2027–2028** melalui dropdown Tahun Ajaran di Navbar (`TA 2027–2028`).
2. **WAKA I:** Isi daftar kelas terbaru 2027–2028 dan catatan takziran bulanan pada tab/spreadsheet WAKA I `2027-2028` (master biodata santri lama tidak perlu dihapus).
3. **WAKA II:** Isi presensi bulanan pada tab/spreadsheet Absensi `2027-2028` dan tulis notulensi kajian pada dokumen Google Docs Jurnal `2027-2028`.
4. **WAKA III:**
   - **Anggota LBM:** Master biodata 25 santri tetap terbaca otomatis tanpa duplikasi. Jika ada kenaikan kelas / perubahan jabatan tahunan, catat pada tab `RIWAYAT_ANGGOTA_LBM` dengan kolom `Tahun Ajaran = 2027-2028`.
   - **Delegasi Bahsu:** Login sebagai Admin → buka `/bahsu?tahunAjaran=2027-2028` → klik **Tambah Agenda (2027–2028)**. Sistem otomatis memberi label `Tahun Ajaran = 2027-2028`, nomor urut mulai dari `#1`, dan menyinkronkan ke tab `RIWAYAT_BAHSU_2027_2028` tanpa menyentuh data 2026–2027.
5. **Keuangan:** Masukkan rekap bulanan RAB & LPJ periode 2027–2028 pada tab/spreadsheet Keuangan `2027-2028` beserta tab rincian bulanan.
6. **Kalender MMD:** Isi jadwal kegiatan tahun ajaran 2027–2028 pada tab/spreadsheet Kalender `2027-2028` dengan format 5 kolom (`Tanggal Lengkap, Waktu, Hari, Kegiatan, Kordinator`).

### Cara Mengganti Default ke 2027–2028 Saat Tahun Ajaran Baru Resmi Dimulai
Saat kepengurusan resmi beralih ke 2027–2028, cukup ubah 2 properti di [lib/academicYears.js](lib/academicYears.js):
- `2026-2027`: `status: 'archived'`, `isDefault: false`
- `2027-2028`: `status: 'current'`, `isDefault: true`

---

## 6. VERIFIKASI & PENGUJIAN OTOMATIS

Jalankan perintah berikut kapan saja untuk memverifikasi integritas sistem Multi Tahun Ajaran:
```bash
node scripts/dry-run-migration-multi-year.mjs
node scripts/test-multi-year.mjs
npm run lint
npm run build
```
