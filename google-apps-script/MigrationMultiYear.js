/**
 * ==============================================================================
 * SCRIPT MIGRASI AMAN MULTI TAHUN AJARAN — GOOGLE APPS SCRIPT (MMD DARUSSALAMAH)
 * ==============================================================================
 * File: MigrationMultiYear.js (tambahkan sebagai file ke-2 di editor Apps Script)
 *
 * ATURAN KESELAMATAN UTAMA:
 * 1. WAJIB jalankan `backupSemuaSpreadsheet()` terlebih dahulu sebelum migrasi.
 * 2. WAJIB jalankan `dryRunMigrasiMultiTahunAjaran()` dan periksa Log Eksekusi.
 * 3. JANGAN pernah menghapus atau menimpa data lama 2026-2027.
 * 4. Seluruh fungsi migrasi bersifat IDEMPOTEN — aman dijalankan ulang tanpa
 *    membuat kolom ganda, tab ganda, atau data duplikat.
 * 5. Template periode baru 2027-2028 HANYA menyalin struktur header, lebar kolom,
 *    format, dan validasi — TIDAK menyalin transaksi, takziran, absensi, atau agenda lama.
 *
 * URUTAN PENGGUNAAN DI DROPDOWN GOOGLE APPS SCRIPT:
 *   Langkah 1 -> backupSemuaSpreadsheet()
 *   Langkah 2 -> dryRunMigrasiMultiTahunAjaran()
 *   Langkah 3 -> eksekusiMigrasiWaka3SetelahBackup()
 *   Langkah 4 -> buatSemuaTemplatePeriode2027_2028SetelahBackup()
 */

var MIGRASI_CONFIG = {
  TAHUN_LAMA: "2026-2027",
  TAHUN_BARU: "2027-2028",

  // Spreadsheet ID yang sudah terverifikasi pada project MMD (jangan ubah ID lama!)
  SPREADSHEETS: {
    waka3: {
      label: "WAKA III (Anggota LBM & Delegasi Bahsu)",
      id: "1WzcN4eAqKNfGQVIO-WyT17J-FVwWcon-Zt5ewbhjGv4",
      tabAnggota: "PERKEMBANGAN",
      tabBahsu: "DAFTAR PEMBERANGKATAN BAHSU",
      metode: "A_KOLOM_TAHUN_AJARAN_DAN_TAB_RIWAYAT"
    },
    kalender: {
      label: "Kalender Kerja MMD",
      id: "1W8esndDx5uyjaKmrGpnwV6t56jTM_Gnt",
      headerRows: 4,
      metode: "B_TAB_TERPISAH"
    },
    keuangan: {
      label: "Keuangan RAB & LPJ MMD",
      id: "1aiOhu-06XW4U2WYQWl0WKuIqyiFG5CE6",
      headerRows: 5,
      metode: "B_TAB_TERPISAH"
    },
    // Isi ID spreadsheet WAKA I dan WAKA II di bawah jika ingin dibackup & dibuat template otomatis via script ini
    // (Saat ini website hanya menyimpan URL publikasi CSV 2PACX- untuk WAKA I & WAKA II, bukan File ID Drive)
    waka1: {
      label: "WAKA I (Data Santri & Takziran)",
      id: "", // ISI DENGAN FILE ID SPREADSHEET WAKA I DARI GOOGLE DRIVE
      headerRows: 4,
      metode: "B_TAB_TERPISAH"
    },
    waka2: {
      label: "WAKA II (Absensi Tafaqquh & Mubahitsin)",
      id: "", // ISI DENGAN FILE ID SPREADSHEET WAKA II DARI GOOGLE DRIVE
      headerRows: 1,
      metode: "B_TAB_TERPISAH"
    }
  }
};

/**
 * ==============================================================================
 * LANGKAH 1: BACKUP PENUH SELURUH SPREADSHEET KE GOOGLE DRIVE
 * ==============================================================================
 * Membuat salinan penuh di folder Google Drive bernama:
 * "BACKUP_MMD_PRE_MIGRASI_YYYYMMDD_HHMM"
 */
function backupSemuaSpreadsheet() {
  var stamp = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyyMMdd_HHmm");
  var folderName = "BACKUP_MMD_PRE_MIGRASI_" + stamp;
  var backupFolder = DriveApp.createFolder(folderName);

  Logger.log("==================================================================");
  Logger.log("LANGKAH 1: BACKUP SPREADSHEET SEBELUM MIGRASI MULTI TAHUN AJARAN");
  Logger.log("Folder Backup: " + folderName);
  Logger.log("URL Folder: " + backupFolder.getUrl());
  Logger.log("==================================================================");

  var keys = Object.keys(MIGRASI_CONFIG.SPREADSHEETS);
  var backedUpCount = 0;

  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var cfg = MIGRASI_CONFIG.SPREADSHEETS[key];
    if (!cfg.id) {
      Logger.log("[LEWATI] " + cfg.label + " — File ID belum diisi pada MIGRASI_CONFIG.");
      continue;
    }

    try {
      var file = DriveApp.getFileById(cfg.id);
      var copyName = "[BACKUP_" + stamp + "] " + file.getName();
      var copied = file.makeCopy(copyName, backupFolder);
      backedUpCount++;
      Logger.log("[BERHASIL] " + cfg.label + " -> " + copyName + " (ID: " + copied.getId() + ")");
    } catch (err) {
      Logger.log("[GAGAL] " + cfg.label + " (ID: " + cfg.id + "): " + err.message);
    }
  }

  Logger.log("------------------------------------------------------------------");
  Logger.log("Total spreadsheet ter-backup: " + backedUpCount);
  Logger.log("Simpan URL folder backup ini sebelum melanjutkan ke Langkah 2 & 3.");
  Logger.log("==================================================================");
  return backupFolder.getUrl();
}

/**
 * ==============================================================================
 * LANGKAH 2: DRY-RUN MIGRASI (100% READ-ONLY — TIDAK MENGUBAH DATA APA PUN)
 * ==============================================================================
 * Menghitung jumlah baris yang akan ditandai sebagai 2026-2027, mengecek status
 * idempotensi, dan memverifikasi kesiapan template 2027-2028.
 */
function dryRunMigrasiMultiTahunAjaran() {
  Logger.log("==================================================================");
  Logger.log("LANGKAH 2: DRY-RUN MIGRASI MULTI TAHUN AJARAN (READ-ONLY)");
  Logger.log("Periode Lama: " + MIGRASI_CONFIG.TAHUN_LAMA + " | Periode Baru: " + MIGRASI_CONFIG.TAHUN_BARU);
  Logger.log("==================================================================");

  var report = {
    mode: "DRY_RUN",
    timestamp: new Date().toISOString(),
    waka3: null,
    methodB: []
  };

  // 1. Audit WAKA III (Metode A pada Bahsu + Master Anggota + Tab Riwayat 2027-2028)
  try {
    var ssW3 = SpreadsheetApp.openById(MIGRASI_CONFIG.SPREADSHEETS.waka3.id);
    var bahsuSheet = ssW3.getSheetByName(MIGRASI_CONFIG.SPREADSHEETS.waka3.tabBahsu);
    var anggotaSheet = ssW3.getSheetByName(MIGRASI_CONFIG.SPREADSHEETS.waka3.tabAnggota);

    var bVals = bahsuSheet ? bahsuSheet.getDataRange().getValues() : [];
    var headerRowIdx = 1;
    var yearColIdx = -1;

    for (var r = 0; r < Math.min(10, bVals.length); r++) {
      var norm = bVals[r].map(function(c) { return String(c || "").trim().toUpperCase(); });
      if (norm.indexOf("BAHTSUL MASAIL") !== -1) {
        headerRowIdx = r;
        yearColIdx = norm.indexOf("TAHUN AJARAN");
        break;
      }
    }

    var totalBahsuEvents = 0;
    var needTag2026 = 0;
    var alreadyTagged2026 = 0;
    var alreadyTagged2027 = 0;

    for (var bi = headerRowIdx + 1; bi < bVals.length; bi++) {
      var acara = String(bVals[bi][1] || "").trim();
      if (!acara) continue;
      totalBahsuEvents++;
      var curYear = yearColIdx !== -1 ? String(bVals[bi][yearColIdx] || "").trim() : "";
      if (!curYear) needTag2026++;
      else if (curYear === MIGRASI_CONFIG.TAHUN_LAMA) alreadyTagged2026++;
      else if (curYear === MIGRASI_CONFIG.TAHUN_BARU) alreadyTagged2027++;
    }

    var masterAnggotaCount = 0;
    if (anggotaSheet) {
      var aVals = anggotaSheet.getDataRange().getValues();
      for (var ai = 1; ai < aVals.length; ai++) {
        if (String(aVals[ai][1] || "").trim()) masterAnggotaCount++;
      }
    }

    report.waka3 = {
      spreadsheetName: ssW3.getName(),
      hasYearColumn: yearColIdx !== -1,
      totalBahsuEvents: totalBahsuEvents,
      akanDitandai2026_2027: needTag2026,
      sudahBertanda2026_2027: alreadyTagged2026,
      sudahBertanda2027_2028: alreadyTagged2027,
      masterAnggotaLBM: masterAnggotaCount,
      tabRiwayatAnggotaAda: Boolean(ssW3.getSheetByName("RIWAYAT_ANGGOTA_LBM")),
      tabRiwayatBahsu2027Ada: Boolean(ssW3.getSheetByName("RIWAYAT_BAHSU_2027_2028"))
    };

    Logger.log("\n[1] WAKA III — " + ssW3.getName());
    Logger.log("    - Master Anggota LBM (tetap bersama, TIDAK digandakan): " + masterAnggotaCount + " santri");
    Logger.log("    - Total baris agenda Bahsu terdeteksi: " + totalBahsuEvents);
    Logger.log("    - Kolom 'Tahun Ajaran' sudah ada?: " + (yearColIdx !== -1 ? "YA (Kolom " + (yearColIdx + 1) + ")" : "BELUM (akan ditambahkan di Kolom F)"));
    Logger.log("    - Baris yang AKAN ditandai '" + MIGRASI_CONFIG.TAHUN_LAMA + "': " + needTag2026);
    Logger.log("    - Baris yang SUDAH bertanda '" + MIGRASI_CONFIG.TAHUN_LAMA + "': " + alreadyTagged2026);
    Logger.log("    - Baris yang SUDAH bertanda '" + MIGRASI_CONFIG.TAHUN_BARU + "': " + alreadyTagged2027);
    Logger.log("    - Tab RIWAYAT_ANGGOTA_LBM: " + (report.waka3.tabRiwayatAnggotaAda ? "SUDAH ADA" : "AKAN DIBUAT (kosong + header)"));
    Logger.log("    - Tab RIWAYAT_BAHSU_2027_2028: " + (report.waka3.tabRiwayatBahsu2027Ada ? "SUDAH ADA" : "AKAN DIBUAT (kosong + header)"));
  } catch (errW3) {
    Logger.log("[ERROR WAKA III]: " + errW3.message);
  }

  // 2. Audit Dataset Metode B (Kalender, Keuangan, WAKA I, WAKA II)
  var methodBKeys = ["kalender", "keuangan", "waka1", "waka2"];
  for (var m = 0; m < methodBKeys.length; m++) {
    var mKey = methodBKeys[m];
    var mCfg = MIGRASI_CONFIG.SPREADSHEETS[mKey];
    if (!mCfg.id) {
      Logger.log("\n[" + (m + 2) + "] " + mCfg.label + " — File ID belum diisi di MIGRASI_CONFIG (silakan isi atau duplikasi tab manual sesuai panduan).");
      continue;
    }

    try {
      var ssB = SpreadsheetApp.openById(mCfg.id);
      var tabs = ssB.getSheets();
      var firstTab = tabs[0];
      var lastRow = firstTab.getLastRow();
      var estimatedDataRows = Math.max(0, lastRow - mCfg.headerRows);
      var newTabName = firstTab.getName() + " " + MIGRASI_CONFIG.TAHUN_BARU;
      var newTabExists = Boolean(ssB.getSheetByName(newTabName));

      Logger.log("\n[" + (m + 2) + "] " + mCfg.label + " — " + ssB.getName());
      Logger.log("    - Tab sumber 2026-2027: '" + firstTab.getName() + "' (" + estimatedDataRows + " baris data — TIDAK disentuh)");
      Logger.log("    - Template 2027-2028 ('" + newTabName + "'): " + (newTabExists ? "SUDAH ADA (aman/idempoten)" : "AKAN DIBUAT (hanya " + mCfg.headerRows + " baris header & format, 0 baris data lama)"));

      report.methodB.push({
        key: mKey,
        spreadsheetName: ssB.getName(),
        sourceTab: firstTab.getName(),
        existingDataRows: estimatedDataRows,
        targetTab: newTabName,
        alreadyExists: newTabExists
      });
    } catch (errB) {
      Logger.log("[ERROR " + mCfg.label + "]: " + errB.message);
    }
  }

  Logger.log("\n==================================================================");
  Logger.log("DRY-RUN SELESAI. TIDAK ADA DATA YANG DIUBAH.");
  Logger.log("Jika angka di atas sesuai dan backup sudah dibuat, jalankan:");
  Logger.log("  - eksekusiMigrasiWaka3SetelahBackup()");
  Logger.log("  - buatSemuaTemplatePeriode2027_2028SetelahBackup()");
  Logger.log("==================================================================");
  return report;
}

/**
 * ==============================================================================
 * LANGKAH 3: EKSEKUSI MIGRASI WAKA III (IDEMPOTEN — AMAN DIJALANKAN ULANG)
 * ==============================================================================
 */
function eksekusiMigrasiWaka3SetelahBackup() {
  var ss = SpreadsheetApp.openById(MIGRASI_CONFIG.SPREADSHEETS.waka3.id);
  var bahsuSheet = ss.getSheetByName(MIGRASI_CONFIG.SPREADSHEETS.waka3.tabBahsu);
  if (!bahsuSheet) {
    throw new Error("Tab 'DAFTAR PEMBERANGKATAN BAHSU' tidak ditemukan.");
  }

  var bVals = bahsuSheet.getDataRange().getValues();
  var headerRowIdx = 1;
  var yearColIdx = -1;

  for (var r = 0; r < Math.min(10, bVals.length); r++) {
    var norm = bVals[r].map(function(c) { return String(c || "").trim().toUpperCase(); });
    if (norm.indexOf("BAHTSUL MASAIL") !== -1) {
      headerRowIdx = r;
      yearColIdx = norm.indexOf("TAHUN AJARAN");
      break;
    }
  }

  if (yearColIdx === -1) {
    yearColIdx = 5; // Kolom F
    var hCell = bahsuSheet.getRange(headerRowIdx + 1, yearColIdx + 1);
    hCell.setValue("Tahun Ajaran");
    hCell.setFontWeight("bold");
    Logger.log("[WAKA III] Header kolom 'Tahun Ajaran' ditambahkan pada Kolom F baris " + (headerRowIdx + 1));
  }

  // Validasi dropdown untuk kolom Tahun Ajaran agar input manual pengurus selalu konsisten
  var validationRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["2026-2027", "2027-2028"], true)
    .setAllowInvalid(false)
    .build();

  var taggedCount = 0;
  for (var bi = headerRowIdx + 1; bi < bVals.length; bi++) {
    var acara = String(bVals[bi][1] || "").trim();
    var existingYear = String(bVals[bi][yearColIdx] || "").trim();
    if (acara && !existingYear) {
      var cell = bahsuSheet.getRange(bi + 1, yearColIdx + 1);
      cell.setValue(MIGRASI_CONFIG.TAHUN_LAMA);
      taggedCount++;
    }
  }

  // Terapkan validasi dropdown pada seluruh kolom F dari baris data hingga baris 500
  bahsuSheet
    .getRange(headerRowIdx + 2, yearColIdx + 1, Math.max(200, bVals.length), 1)
    .setDataValidation(validationRule);

  // Buat tab RIWAYAT_ANGGOTA_LBM (histori kelas/jabatan/status tahunan — header saja, kosong!)
  if (!ss.getSheetByName("RIWAYAT_ANGGOTA_LBM")) {
    var histAnggota = ss.insertSheet("RIWAYAT_ANGGOTA_LBM");
    histAnggota.appendRow(["ID_Anggota", "Nama", "Tahun Ajaran", "Kelas", "Jabatan", "Status Perkembangan", "Catatan"]);
    histAnggota.getRange(1, 1, 1, 7).setFontWeight("bold");
    histAnggota.setFrozenRows(1);
    histAnggota.getRange(2, 3, 200, 1).setDataValidation(validationRule);
    Logger.log("[WAKA III] Tab 'RIWAYAT_ANGGOTA_LBM' dibuat (kosong + header + validasi).");
  } else {
    Logger.log("[WAKA III] Tab 'RIWAYAT_ANGGOTA_LBM' sudah ada (dilewati — idempoten).");
  }

  // Buat tab RIWAYAT_BAHSU_2027_2028 (histori delegasi periode baru — header saja, kosong!)
  if (!ss.getSheetByName("RIWAYAT_BAHSU_2027_2028")) {
    var histBahsu = ss.insertSheet("RIWAYAT_BAHSU_2027_2028");
    histBahsu.appendRow(["Tahun Ajaran", "ID_Anggota", "Nama", "Bahtsul Masail", "Tanggal", "SyncedAt"]);
    histBahsu.getRange(1, 1, 1, 6).setFontWeight("bold");
    histBahsu.setFrozenRows(1);
    Logger.log("[WAKA III] Tab 'RIWAYAT_BAHSU_2027_2028' dibuat (kosong + header).");
  } else {
    Logger.log("[WAKA III] Tab 'RIWAYAT_BAHSU_2027_2028' sudah ada (dilewati — idempoten).");
  }

  SpreadsheetApp.flush();
  Logger.log("==================================================================");
  Logger.log("[SELESAI WAKA III] Baris lama ditandai 2026-2027: " + taggedCount);
  Logger.log("Seluruh isi, formula, dan format kolom A–E serta tab PERKEMBANGAN tetap utuh.");
  Logger.log("==================================================================");
}

/**
 * ==============================================================================
 * LANGKAH 4: BUAT TEMPLATE KOSONG 2027-2028 UNTUK DATASET METODE B
 * ==============================================================================
 * Mengkloning struktur tab sumber (header, format, lebar kolom, validasi)
 * lalu MENGOSONGKAN seluruh baris data lama agar periode 2027-2028 mulai bersih!
 */
function buatTemplateTabPeriodeBaru(spreadsheetId, namaTabSumber, namaTabBaru, jumlahBarisHeader) {
  var ss = SpreadsheetApp.openById(spreadsheetId);
  var existing = ss.getSheetByName(namaTabBaru);
  if (existing) {
    Logger.log("[IDEMPOTEN] Tab '" + namaTabBaru + "' sudah ada di '" + ss.getName() + "'. Dilewati.");
    return existing;
  }

  var sourceSheet = namaTabSumber ? ss.getSheetByName(namaTabSumber) : ss.getSheets()[0];
  if (!sourceSheet) {
    throw new Error("Tab sumber tidak ditemukan di spreadsheet " + spreadsheetId);
  }

  // Gandakan tab untuk mempertahankan 100% styling, lebar kolom, merge header, dan validasi
  var cloned = sourceSheet.copyTo(ss);
  cloned.setName(namaTabBaru);

  // Hapus HANYA isi baris data di bawah header — header & format tetap utuh
  var maxRows = cloned.getMaxRows();
  var maxCols = cloned.getMaxColumns();
  if (maxRows > jumlahBarisHeader) {
    cloned.getRange(jumlahBarisHeader + 1, 1, maxRows - jumlahBarisHeader, maxCols).clearContent();
  }

  // Perbarui teks tahun ajaran pada baris judul (baris 1–2) jika ada
  var titleRange = cloned.getRange(1, 1, Math.min(2, jumlahBarisHeader), Math.min(5, maxCols));
  var titleVals = titleRange.getValues();
  for (var r = 0; r < titleVals.length; r++) {
    for (var c = 0; c < titleVals[r].length; c++) {
      var val = String(titleVals[r][c] || "");
      if (val.indexOf("2026-2027") !== -1 || val.indexOf("2026 – 2027") !== -1) {
        titleVals[r][c] = val
          .replace(/1447\s*[-–]\s*1448\s*H\s*\/\s*/gi, "")
          .replace(/2026\s*[-–]\s*2027/g, MIGRASI_CONFIG.TAHUN_BARU);
      }
    }
  }
  titleRange.setValues(titleVals);
  SpreadsheetApp.flush();

  Logger.log("[BERHASIL] Template '" + namaTabBaru + "' dibuat di '" + ss.getName() + "' (0 baris data lama).");
  Logger.log("   -> GID tab baru: " + cloned.getSheetId());
  Logger.log("   -> URL Edit: https://docs.google.com/spreadsheets/d/" + spreadsheetId + "/edit#gid=" + cloned.getSheetId());
  return cloned;
}

function buatSemuaTemplatePeriode2027_2028SetelahBackup() {
  var methodBKeys = ["kalender", "keuangan", "waka1", "waka2"];
  for (var i = 0; i < methodBKeys.length; i++) {
    var key = methodBKeys[i];
    var cfg = MIGRASI_CONFIG.SPREADSHEETS[key];
    if (!cfg.id) {
      Logger.log("[LEWATI] " + cfg.label + " — File ID belum diisi.");
      continue;
    }
    var ss = SpreadsheetApp.openById(cfg.id);
    var firstTab = ss.getSheets()[0];
    var targetName = firstTab.getName() + " " + MIGRASI_CONFIG.TAHUN_BARU;
    buatTemplateTabPeriodeBaru(cfg.id, firstTab.getName(), targetName, cfg.headerRows);
  }
}
