/**
 * PUSAT PENGATURAN LINK DATA GOOGLE SHEETS (MULTI TAHUN AJARAN)
 * =============================================================
 * Mendukung pemisahan sumber data berdasarkan periode tahun ajaran:
 * - 2026-2027: Sumber data produksi lama (TIDAK diubah/dihapus).
 * - 2027-2028: Sumber data periode baru melalui environment variables terpisah.
 *   Jika URL periode baru belum diisi, bernilai `null` (TIDAK jatuh ke data 2026-2027!)
 *   sehingga aplikasi menampilkan empty state informatif & menolak penulisan silang.
 */

import {
  DEFAULT_ACADEMIC_YEAR_ID,
  resolveAcademicYearId,
} from './academicYears.js';

const rawGoogleSheetsCsvUrl =
  process.env.GOOGLE_SHEETS_CSV_URL ||
  process.env.NEXT_PUBLIC_GOOGLE_SHEETS_CSV_URL ||
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vTsQOTraj9_EG-AI7w9NZ67QoYCitp4oeFhL4nasln_tDGNQM54owTeLVRIKebdMwH4v6CG5OautZry/pub?output=csv';

// Normalisasi URL: pastikan awalan /2PACX- selalu kapital karena Google Docs URL case-sensitive
const GOOGLE_SHEETS_CSV_URL = rawGoogleSheetsCsvUrl.replace(/\/2PACx-/g, '/2PACX-');

function normalizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\/2PACx-/g, '/2PACX-');
}

function buildPublishedUrl(gid, baseUrl = GOOGLE_SHEETS_CSV_URL) {
  const clean = baseUrl.split('&gid=')[0].split('?gid=')[0];
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}gid=${gid}&single=true`;
}

function buildDirectExportUrl(fileId, gid) {
  if (!fileId) return null;
  return `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&gid=${gid}`;
}

function parseDetailSheetsEnv(rawJson) {
  if (!rawJson || typeof rawJson !== 'string' || !rawJson.trim()) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && s.id && s.name && s.csvUrl)
      .map((s) => ({
        id: String(s.id).trim(),
        name: String(s.name).trim(),
        type: String(s.type || 'RAB_LPJ').trim(),
        csvUrl: normalizeUrl(s.csvUrl),
      }))
      .filter((s) => Boolean(s.csvUrl));
  } catch {
    return [];
  }
}

/**
 * SUMBER DATA PERIODE 2026-2027 (PERIODE DEFAULT / DATA LAMA — TIDAK DIUBAH)
 */
const LINKS_2026_2027 = {
  tahunAjaran: '2026-2027',

  // 1. Master Biodata & Riwayat Anggota LBM (Tab PERKEMBANGAN)
  anggota: {
    title: 'Data Anggota LBM',
    storageStrategy: 'MASTER_SHARED_WITH_PERIOD_HISTORY',
    fileId: '1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4',
    gid: '211010401',
    csvUrl: buildDirectExportUrl('1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4', '211010401'),
    pubUrl: buildPublishedUrl('211010401'),
    editUrl:
      'https://docs.google.com/spreadsheets/d/1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4/edit?gid=211010401#gid=211010401',
    historyCsvUrl: null,
    isConfigured: true,
    isMasterShared: true,
  },

  // 2. Data Pemberangkatan & Delegasi Bahtsul Masail (Tab DAFTAR PEMBERANGKATAN BAHSU)
  // Metode A: Kolom "Tahun Ajaran" pada tabel 1 baris = 1 forum
  bahsu: {
    title: 'Daftar Pemberangkatan & Delegasi Bahtsul Masail',
    storageStrategy: 'COLUMN_YEAR_FILTER',
    fileId: '1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4',
    gid: '1165916830',
    csvUrl: buildDirectExportUrl('1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4', '1165916830'),
    pubUrl: buildPublishedUrl('1165916830'),
    editUrl:
      'https://docs.google.com/spreadsheets/d/1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4/edit#gid=1165916830',
    usesSharedSheetFilter: true,
    isConfigured: true,
  },

  // 3. Kalender Kerja MMD (Jadwal Kegiatan Lengkap 1 Tahun) — Metode B: Tab/Sheet per Tahun Ajaran
  kalender: {
    title: 'Kalender Kerja MMD Darussalamah',
    storageStrategy: 'SEPARATE_PERIOD_SHEET',
    fileId: '1W8esndDx5uyjaKmrGpnwV6t56jTM_Gnt',
    csvUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vTssIohT9n46MGtnmqjSvbeJ6TJSYbd5O-14cs1rGRDAU6BFBhG0qine2z5J6BdyQ/pub?output=csv',
    editUrl: 'https://docs.google.com/spreadsheets/d/1W8esndDx5uyjaKmrGpnwV6t56jTM_Gnt/edit',
    isConfigured: true,
  },

  // 4. Data Keuangan (Ringkasan RAB & LPJ) — Metode B: Tab/Sheet per Tahun Ajaran
  // Terverifikasi pada Baris 2 spreadsheet: "Tahun Ajaran 1447-1448 H / 2026-2027 M"
  keuangan: {
    title: 'Ringkasan RAB & LPJ',
    storageStrategy: 'SEPARATE_PERIOD_SHEET',
    fileId: '1aiOhu-06XW4U2WYQWl0WKuIqyiFG5CE6',
    csvUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv',
    editUrl:
      'https://docs.google.com/spreadsheets/d/1aiOhu-06XW4U2WYQWl0WKuIqyiFG5CE6/edit#gid=2108096053',
    rawwalUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1269501839',
    rtsaniUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1807267650',
    isConfigured: true,
    detailSheets: [
      {
        id: 'rawwal',
        name: 'Rabiul Awal (RAB & LPJ)',
        type: 'RAB_LPJ',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1269501839',
      },
      {
        id: 'rtsani',
        name: 'Rabiul Tsani (RAB & LPJ)',
        type: 'RAB_LPJ',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1807267650',
      },
      {
        id: 'dzulqadah_rab',
        name: "Dzulqo'dah (RAB Detail)",
        type: 'RAB',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1964400659',
      },
      {
        id: 'dzulqadah_lpj',
        name: "Dzulqo'dah (LPJ Realisasi)",
        type: 'LPJ',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=641880896',
      },
      {
        id: 'dzulhijjah_rab',
        name: 'Dzulhijjah (RAB Detail)',
        type: 'RAB',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=272874659',
      },
      {
        id: 'dzulhijjah_lpj',
        name: 'Dzulhijjah (LPJ Realisasi)',
        type: 'LPJ',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=1148796307',
      },
      {
        id: 'muharrom_rab',
        name: 'Muharrom (RAB Detail)',
        type: 'RAB',
        csvUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vSWsyJOblj1xA0YbUcp8re6fc1vBmNj_5HE7f6AV2xkwGnS4YPBD8O-67KOMChaZw/pub?output=csv&gid=933774264',
      },
    ],
  },

  // 5. WAKA II MMD (Absensi & Jurnal 3 Program) — Metode B: Tab/Sheet & Docs terpisah
  waka2: {
    title: 'WAKA II MMD',
    storageStrategy: 'SEPARATE_PERIOD_SHEET',
    dashboardUrl: '/waka-ii',
    fileId: '19gipXmGxkKUauCl1YTw1mhpWr-jPyoR3JHeJtFRaxvg',
    gid: '279726127',
    csvUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQt8wNHfopVgwuUolH-1vXLnlUdIJqyhed0HtSkHziGFAEi9ta3x92pwPsZ2B9PlsyNlAK5fz_RXb8e/pub?output=csv',
    editUrl:
      normalizeUrl(process.env.NEXT_PUBLIC_WAKA2_2026_2027_EDIT_URL) ||
      'https://docs.google.com/spreadsheets/d/19gipXmGxkKUauCl1YTw1mhpWr-jPyoR3JHeJtFRaxvg/edit?gid=279726127#gid=279726127',
    jurnalDocUrl:
      'https://docs.google.com/document/d/e/2PACx-1vTZlL7Qv41JtwyWAN6lbqWbhF7Qagxt0ElQacDOUb3Y8g7oY4vOx-6HGsvyoXYZqFd32ELE2l8eqGvT/pub',
    isConfigured: true,
  },

  // 6. WAKA I MMD (Data Siswa & Kedisiplinan Takziran MI, MTs, MA) — Metode B
  waka1: {
    title: 'WAKA I (Data Siswa & Kedisiplinan Takziran)',
    storageStrategy: 'SEPARATE_PERIOD_SHEET',
    fileId: '17ghJsX3SGpOBNxISMJE7D7cLGzIjHtwKTytIrb29vnM',
    gid: '1873344202',
    csvUrl:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vSOHHhcx4Sw1547wclkJDAUrXnIOPYLj-nA8x_A1pP-x4ZQs0iKEYDKGqbacrxnZN2AuRQfGhzgopWs/pub?output=csv',
    editUrl:
      normalizeUrl(process.env.NEXT_PUBLIC_WAKA1_2026_2027_EDIT_URL) ||
      'https://docs.google.com/spreadsheets/d/17ghJsX3SGpOBNxISMJE7D7cLGzIjHtwKTytIrb29vnM/edit?gid=1873344202#gid=1873344202',
    pageUrl: '/waka-i',
    isConfigured: true,
  },

  // 7. WAKA III MMD
  waka3: {
    title: 'WAKA III MMD',
    dashboardUrl: '/waka-iii',
    editUrl:
      'https://docs.google.com/spreadsheets/d/1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4/edit?gid=211010401#gid=211010401',
    isConfigured: true,
  },
};

/**
 * Resolver dinamis sumber data periode 2027-2028 (dan periode baru lainnya).
 * TIDAK PERNAH mengarang ID/URL atau mengambil data transaksi 2026-2027!
 */
function buildLinksFor20272028() {
  // WAKA III Master Biodata Anggota LBM tetap menggunakan Master Data bersama (tidak duplikat),
  // sementara riwayat kelas/keanggotaan tahunan 2027-2028 bersifat opsional via env.
  const anggotaHistoryCsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_ANGGOTA_RIWAYAT_2027_2028_CSV_URL ||
      process.env.ANGGOTA_RIWAYAT_2027_2028_CSV_URL
  );
  const anggotaEditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_ANGGOTA_2027_2028_EDIT_URL ||
      process.env.ANGGOTA_2027_2028_EDIT_URL
  );

  // WAKA III Bahsu 2027-2028:
  // - Jika admin menyediakan spreadsheet/tab CSV terpisah (NEXT_PUBLIC_BAHSU_2027_2028_CSV_URL), gunakan itu.
  // - Jika tidak, sistem dapat membaca tabel yang sama dengan filter ketat kolom `Tahun Ajaran === "2027-2028"`
  //   (baris lama tanpa kolom Tahun Ajaran atau berlabel 2026-2027 otomatis DIABAIKAN sehingga 2027-2028 tetap 0 / bersih!).
  const dedicatedBahsuCsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_BAHSU_2027_2028_CSV_URL ||
      process.env.BAHSU_2027_2028_CSV_URL
  );
  const dedicatedBahsuEditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_BAHSU_2027_2028_EDIT_URL ||
      process.env.BAHSU_2027_2028_EDIT_URL
  );

  // Kalender MMD 2027-2028 (Metode B: Tab/Spreadsheet terpisah — dimulai kosong!)
  const kalenderCsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_KALENDER_2027_2028_CSV_URL ||
      process.env.KALENDER_2027_2028_CSV_URL
  );
  const kalenderEditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_KALENDER_2027_2028_EDIT_URL ||
      process.env.KALENDER_2027_2028_EDIT_URL
  );

  // Keuangan 2027-2028 (Metode B: Tab/Spreadsheet terpisah — dimulai kosong!)
  const keuanganCsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_KEUANGAN_2027_2028_CSV_URL ||
      process.env.KEUANGAN_2027_2028_CSV_URL
  );
  const keuanganEditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_KEUANGAN_2027_2028_EDIT_URL ||
      process.env.KEUANGAN_2027_2028_EDIT_URL
  );
  const keuanganDetailSheets = parseDetailSheetsEnv(
    process.env.NEXT_PUBLIC_KEUANGAN_2027_2028_DETAIL_SHEETS_JSON ||
      process.env.KEUANGAN_2027_2028_DETAIL_SHEETS_JSON
  );

  // WAKA I 2027-2028 (Metode B: Tab/Spreadsheet takziran terpisah — dimulai kosong!)
  const waka1CsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_WAKA1_2027_2028_CSV_URL ||
      process.env.WAKA1_2027_2028_CSV_URL
  );
  const waka1EditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_WAKA1_2027_2028_EDIT_URL ||
      process.env.WAKA1_2027_2028_EDIT_URL
  );

  // WAKA II 2027-2028 (Metode B: Absensi CSV & Dokumen Jurnal Google Docs baru — dimulai kosong!)
  const waka2CsvUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_WAKA2_2027_2028_CSV_URL ||
      process.env.WAKA2_2027_2028_CSV_URL
  );
  const waka2EditUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_WAKA2_2027_2028_EDIT_URL ||
      process.env.WAKA2_2027_2028_EDIT_URL
  );
  const waka2JurnalUrl = normalizeUrl(
    process.env.NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_URL ||
      process.env.WAKA2_2027_2028_JURNAL_URL
  );

  return {
    tahunAjaran: '2027-2028',

    anggota: {
      title: 'Data Anggota LBM (Master Data)',
      storageStrategy: 'MASTER_SHARED_WITH_PERIOD_HISTORY',
      fileId: LINKS_2026_2027.anggota.fileId,
      gid: LINKS_2026_2027.anggota.gid,
      // Master biodata bersama (tidak digandakan)
      csvUrl: LINKS_2026_2027.anggota.csvUrl,
      pubUrl: LINKS_2026_2027.anggota.pubUrl,
      // Riwayat keanggotaan/status khusus 2027-2028 (opsional)
      historyCsvUrl: anggotaHistoryCsvUrl,
      // Jika tab/sheet khusus 2027-2028 dikonfigurasi, arahkan ke sana;
      // jika tidak, tetap bisa membuka Master Biodata dengan catatan periode
      editUrl: anggotaEditUrl,
      masterEditUrl: LINKS_2026_2027.anggota.editUrl,
      isConfigured: true,
      isPeriodHistoryConfigured: Boolean(anggotaHistoryCsvUrl),
      isMasterShared: true,
      missingEnvVars: anggotaEditUrl
        ? []
        : ['NEXT_PUBLIC_ANGGOTA_RIWAYAT_2027_2028_CSV_URL', 'NEXT_PUBLIC_ANGGOTA_2027_2028_EDIT_URL'],
    },

    bahsu: {
      title: 'Daftar Pemberangkatan & Delegasi Bahtsul Masail (2027–2028)',
      storageStrategy: dedicatedBahsuCsvUrl ? 'SEPARATE_PERIOD_SHEET' : 'COLUMN_YEAR_FILTER',
      fileId: dedicatedBahsuCsvUrl ? null : LINKS_2026_2027.bahsu.fileId,
      // Jika belum ada CSV terpisah, baca sheet utama lalu filter ketat kolom Tahun Ajaran === "2027-2028"
      csvUrl: dedicatedBahsuCsvUrl || LINKS_2026_2027.bahsu.csvUrl,
      pubUrl: dedicatedBahsuCsvUrl || LINKS_2026_2027.bahsu.pubUrl,
      // Tombol Edit di Sheets HANYA mengarah ke URL 2027-2028 jika sudah dikonfigurasi,
      // agar admin tidak keliru mengedit sheet/tab 2026-2027 tanpa sadar!
      editUrl: dedicatedBahsuEditUrl,
      usesSharedSheetFilter: !dedicatedBahsuCsvUrl,
      isDedicatedConfigured: Boolean(dedicatedBahsuCsvUrl),
      isConfigured: true,
      missingEnvVars: dedicatedBahsuEditUrl
        ? []
        : ['NEXT_PUBLIC_BAHSU_2027_2028_CSV_URL', 'NEXT_PUBLIC_BAHSU_2027_2028_EDIT_URL'],
    },

    kalender: {
      title: 'Kalender Kerja MMD Darussalamah (2027–2028)',
      storageStrategy: 'SEPARATE_PERIOD_SHEET',
      fileId: null,
      csvUrl: kalenderCsvUrl,
      editUrl: kalenderEditUrl,
      isConfigured: Boolean(kalenderCsvUrl),
      missingEnvVars: kalenderCsvUrl
        ? []
        : ['NEXT_PUBLIC_KALENDER_2027_2028_CSV_URL', 'NEXT_PUBLIC_KALENDER_2027_2028_EDIT_URL'],
    },

    keuangan: {
      title: 'Ringkasan RAB & LPJ (2027–2028)',
      storageStrategy: 'SEPARATE_PERIOD_SHEET',
      fileId: null,
      csvUrl: keuanganCsvUrl,
      editUrl: keuanganEditUrl,
      rawwalUrl: null,
      rtsaniUrl: null,
      detailSheets: keuanganDetailSheets,
      isConfigured: Boolean(keuanganCsvUrl),
      missingEnvVars: keuanganCsvUrl
        ? []
        : [
            'NEXT_PUBLIC_KEUANGAN_2027_2028_CSV_URL',
            'NEXT_PUBLIC_KEUANGAN_2027_2028_EDIT_URL',
            'NEXT_PUBLIC_KEUANGAN_2027_2028_DETAIL_SHEETS_JSON',
          ],
    },

    waka2: {
      title: 'WAKA II MMD (2027–2028)',
      storageStrategy: 'SEPARATE_PERIOD_SHEET',
      dashboardUrl: '/waka-ii',
      csvUrl: waka2CsvUrl,
      editUrl: waka2EditUrl,
      jurnalDocUrl: waka2JurnalUrl,
      isConfigured: Boolean(waka2CsvUrl),
      missingEnvVars: waka2CsvUrl
        ? []
        : [
            'NEXT_PUBLIC_WAKA2_2027_2028_CSV_URL',
            'NEXT_PUBLIC_WAKA2_2027_2028_EDIT_URL',
            'NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_URL',
          ],
    },

    waka1: {
      title: 'WAKA I — Data Siswa & Takziran (2027–2028)',
      storageStrategy: 'SEPARATE_PERIOD_SHEET',
      csvUrl: waka1CsvUrl,
      editUrl: waka1EditUrl,
      pageUrl: '/waka-i',
      isConfigured: Boolean(waka1CsvUrl),
      missingEnvVars: waka1CsvUrl
        ? []
        : ['NEXT_PUBLIC_WAKA1_2027_2028_CSV_URL', 'NEXT_PUBLIC_WAKA1_2027_2028_EDIT_URL'],
    },

    waka3: {
      title: 'WAKA III MMD (2027–2028)',
      dashboardUrl: '/waka-iii',
      editUrl: dedicatedBahsuEditUrl || anggotaEditUrl || null,
      isConfigured: true,
    },
  };
}

/**
 * Ambil seluruh konfigurasi tautan data untuk tahun ajaran tertentu.
 * @param {string} [tahunAjaran]
 */
export function getDataLinksForYear(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  const yearId = resolveAcademicYearId(tahunAjaran);
  if (yearId === '2026-2027') {
    return LINKS_2026_2027;
  }
  if (yearId === '2027-2028') {
    return buildLinksFor20272028();
  }

  // Fallback aman untuk periode masa depan yang baru ditambahkan ke ACADEMIC_YEARS:
  // Kembalikan struktur kosong yang tidak pernah mengambil data 2026-2027.
  return {
    tahunAjaran: yearId,
    anggota: { ...LINKS_2026_2027.anggota, editUrl: null, historyCsvUrl: null, isPeriodHistoryConfigured: false },
    bahsu: { title: `Daftar Bahsu (${yearId})`, csvUrl: null, editUrl: null, isConfigured: false },
    kalender: { title: `Kalender MMD (${yearId})`, csvUrl: null, editUrl: null, isConfigured: false },
    keuangan: { title: `Ringkasan RAB & LPJ (${yearId})`, csvUrl: null, editUrl: null, detailSheets: [], isConfigured: false },
    waka1: { title: `WAKA I (${yearId})`, csvUrl: null, editUrl: null, pageUrl: '/waka-i', isConfigured: false },
    waka2: { title: `WAKA II (${yearId})`, csvUrl: null, editUrl: null, jurnalDocUrl: null, dashboardUrl: '/waka-ii', isConfigured: false },
    waka3: { title: `WAKA III (${yearId})`, dashboardUrl: '/waka-iii', editUrl: null, isConfigured: false },
  };
}

/**
 * Backward-compatible export untuk periode default (2026-2027)
 */
export const DATA_LINKS = LINKS_2026_2027;
