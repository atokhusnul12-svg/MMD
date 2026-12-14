/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT — SINKRONISASI OTOMATIS WEBSITE WAKA I -> GOOGLE SHEETS
 * VERSION: 1.0.0-MULTI-YEAR
 * ==============================================================================
 * Spreadsheet WAKA I: 17ghJsX3SGpOBNxISMJE7D7cLGzIjHtwKTytIrb29vnM
 * Tab Default 2026-2027 (gid): 1873344202
 *
 * CARA PASANG (1 MENIT):
 * 1. Buka Google Sheets WAKA I:
 *    https://docs.google.com/spreadsheets/d/17ghJsX3SGpOBNxISMJE7D7cLGzIjHtwKTytIrb29vnM/edit?gid=1873344202#gid=1873344202
 * 2. Klik Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus kode default, tempel SELURUH isi file ini, lalu Save (Ctrl+S).
 * 4. Klik Deploy -> New deployment -> pilih jenis: Web app.
 *    - Execute as: Me (akun Anda)
 *    - Who has access: Anyone (Siapa saja)
 * 5. Klik Deploy -> izinkan akses -> salin URL Web App (/exec) dan kirim ke Admin/Vercel
 *    sebagai environment variable: WAKA1_SHEETS_SCRIPT_URL
 * ==============================================================================
 */

var SCRIPT_VERSION = "1.0.0-WAKA1-MULTI-YEAR";
var SPREADSHEET_ID = "17ghJsX3SGpOBNxISMJE7D7cLGzIjHtwKTytIrb29vnM";
var DEFAULT_GID = 1873344202;
var DEFAULT_ACADEMIC_YEAR = "2026-2027";
var SUPPORTED_ACADEMIC_YEARS = ["2026-2027", "2027-2028"];

var VALID_TOKENS = [
  "waka3_sec_8f92e4c107b36a1829e5d41f0bc98a3e72154d89601f3bc8a7e492015c7e14ab",
  "waka3_internal_token_2026"
];

var MONTH_METADATA = [
  { id: "dzulqodah", header: "Takziran_Dzulqo'dah", shortLabel: "Dzulqo'dah", aliases: ["dzulqodah", "dzulqadah", "dzulqoidah", "dzulqaadah", "zulqodah"] },
  { id: "dzulhijjah", header: "Takziran_Dzulhijjah", shortLabel: "Dzulhijjah", aliases: ["dzulhijjah", "zulhijjah"] },
  { id: "muharram", header: "Takziran_Muharram", shortLabel: "Muharram", aliases: ["muharram", "muharrom"] },
  { id: "shofar", header: "Takziran_Shofar", shortLabel: "Shofar", aliases: ["shofar", "safar", "shafar"] },
  { id: "rawai", header: "Takziran_RAwal", shortLabel: "R. Awal", aliases: ["rawal", "rawwal", "rabiulawal", "rabiulawwal", "robiulawal", "rawai"] },
  { id: "rtsani", header: "Takziran_RTsani", shortLabel: "R. Tsani", aliases: ["rtsani", "rakhir", "rabiultsani", "rabiulakhir", "robiultsani"] },
  { id: "jula", header: "Takziran_JUla", shortLabel: "J. Ula", aliases: ["jula", "jawal", "jawwal", "jumadalula", "jumadalawal", "jumadilula", "jumadilawal"] },
  { id: "jakhir", header: "Takziran_JAkhir", shortLabel: "J. Akhir", aliases: ["jakhir", "jtsani", "jumadalakhir", "jumadaltsani", "jumadilakhir", "jumadiltsani"] },
  { id: "rajab", header: "Takziran_Rajab", shortLabel: "Rajab", aliases: ["rajab", "rojab"] },
  { id: "syaban", header: "Takziran_Syaban", shortLabel: "Sya'ban", aliases: ["syaban", "syaaban", "saban"] },
  { id: "ramadhan", header: "Takziran_Ramadhan", shortLabel: "Ramadhan", aliases: ["ramadhan", "romadhan", "ramadan", "romadhon"] },
  { id: "syawal", header: "Takziran_Syawal", shortLabel: "Syawal", aliases: ["syawal", "syawwal"] }
];

function createJsonResponse(success, message, statusCode, extra) {
  var body = {
    success: Boolean(success),
    message: message || "",
    statusCode: statusCode || (success ? 200 : 400),
    version: SCRIPT_VERSION,
    timestamp: new Date().toISOString()
  };
  if (extra) {
    for (var k in extra) {
      if (extra.hasOwnProperty(k)) body[k] = extra[k];
    }
  }
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeYear(raw) {
  return String(raw || "").trim().replace(/[–—\/]/g, "-").replace(/\s*-\s*/g, "-");
}

function normKey(raw) {
  return String(raw || "").toLowerCase().replace(/['’`._\-\s]+/g, "");
}

function normStudentName(raw) {
  return String(raw || "").toLowerCase().replace(/['’`.]/g, "").replace(/\s+/g, " ").trim();
}

function normKelas(raw) {
  return String(raw || "").toUpperCase().replace(/\s+/g, " ").trim();
}

function getTargetSpreadsheet() {
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) {}
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getSheetByGid(ss, gid) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === gid) return sheets[i];
  }
  return sheets[0] || null;
}

/**
 * Mengambil tab WAKA I sesuai Tahun Ajaran:
 * - 2026-2027 -> Tab utama eksisting (gid: 1873344202).
 * - 2027-2028 (atau periode baru) -> Tab terpisah "WAKA1_2027_2028" dengan header bersih.
 */
function resolveWaka1SheetForYear(ss, tahunAjaran) {
  var yearId = normalizeYear(tahunAjaran) || DEFAULT_ACADEMIC_YEAR;
  if (yearId === DEFAULT_ACADEMIC_YEAR) {
    return getSheetByGid(ss, DEFAULT_GID);
  }
  var tabName = "WAKA1_" + yearId.replace(/-/g, "_");
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.getRange(1, 1).setValue("DATA SISWA MADRASAH ISLAMIYAH DARUSSALAMAH — TAHUN AJARAN " + yearId);
    sheet.getRange(2, 1).setValue("Gabungan MI + MTs + MA (Periode " + yearId + ")");
    var headers = [
      "Tingkat", "Kelas", "No", "Nama", "Domisili",
      "Data Takziran", "Jml_Bulan_Takziran",
      "Takziran_Dzulqo'dah", "Takziran_Dzulhijjah", "Takziran_Muharram",
      "Takziran_Shofar", "Takziran_RAwal", "Takziran_RTsani", "Takziran_JUla"
    ];
    sheet.getRange(4, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(4, 1, 1, headers.length).setFontWeight("bold");
    sheet.setFrozenRows(4);
    SpreadsheetApp.flush();
  }
  return sheet;
}

function findHeaderRowIndex(values) {
  for (var r = 0; r < Math.min(10, values.length); r++) {
    var row = values[r] || [];
    for (var c = 0; c < row.length; c++) {
      var cell = String(row[c] || "").trim().toUpperCase();
      if (cell === "TINGKAT") {
        return r; // 0-indexed
      }
    }
  }
  return 3; // Baris ke-4 default WAKA I
}

function resolveMonthMeta(monthId, monthName, shortName) {
  var keyId = normKey(monthId);
  var keyName = normKey(monthName);
  for (var i = 0; i < MONTH_METADATA.length; i++) {
    var m = MONTH_METADATA[i];
    if (m.id === keyId || m.aliases.indexOf(keyId) !== -1 || m.aliases.indexOf(keyName) !== -1) {
      return m;
    }
  }
  var label = String(shortName || monthName || monthId || "").trim();
  var cleanSuffix = label.replace(/[^a-zA-Z0-9']/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  return {
    id: keyId || "bulan",
    header: "Takziran_" + (cleanSuffix || "Baru"),
    shortLabel: label || monthId,
    aliases: [keyId, keyName].filter(Boolean)
  };
}

function getShortLabelForHeader(rawHeader) {
  var suffix = String(rawHeader || "").trim().replace(/^takziran[_\s-]+/i, "");
  var key = normKey(suffix);
  for (var i = 0; i < MONTH_METADATA.length; i++) {
    var m = MONTH_METADATA[i];
    if (m.id === key || m.aliases.indexOf(key) !== -1) {
      return m.shortLabel;
    }
  }
  return suffix.replace(/[_-]+/g, " ").trim() || rawHeader;
}

function findOrCreateMonthColumn(sheet, headerRowIdx, headerRow, monthId, monthName, shortName) {
  var meta = resolveMonthMeta(monthId, monthName, shortName);

  for (var c = 0; c < headerRow.length; c++) {
    var raw = String(headerRow[c] || "").trim();
    if (!/^takziran[_\s-]+/i.test(raw)) continue;
    var suffix = raw.replace(/^takziran[_\s-]+/i, "");
    var k = normKey(suffix);
    if (k === meta.id || meta.aliases.indexOf(k) !== -1) {
      return { colIdx: c, headerRow: headerRow };
    }
  }

  // Belum ada -> tambahkan kolom baru di ujung kanan
  var newColIdx = headerRow.length;
  sheet.getRange(headerRowIdx + 1, newColIdx + 1).setValue(meta.header).setFontWeight("bold");
  headerRow.push(meta.header);
  return { colIdx: newColIdx, headerRow: headerRow };
}

function recalcSummaryForRow(sheet, rowNumber1Based, headerRow) {
  var rowVals = sheet.getRange(rowNumber1Based, 1, 1, headerRow.length).getValues()[0];
  var activeLabels = [];
  for (var c = 7; c < headerRow.length; c++) {
    var h = String(headerRow[c] || "").trim();
    if (!/^takziran[_\s-]+/i.test(h)) continue;
    var val = String(rowVals[c] || "").trim().toUpperCase();
    if (val === "YA" || val === "YES" || val === "1" || val === "TRUE" || val === "TAKZIR") {
      activeLabels.push(getShortLabelForHeader(h));
    }
  }
  // Col 6 (F) = Data Takziran, Col 7 (G) = Jml_Bulan_Takziran
  sheet.getRange(rowNumber1Based, 6).setValue(activeLabels.join(", "));
  sheet.getRange(rowNumber1Based, 7).setValue(activeLabels.length);
}

function findStudentRow(values, headerRowIdx, tingkat, kelas, nama) {
  var tTarget = String(tingkat || "").trim().toUpperCase();
  var kTarget = normKelas(kelas);
  var nTarget = normStudentName(nama);
  var fallbackNameRow = -1;

  for (var r = headerRowIdx + 1; r < values.length; r++) {
    var row = values[r];
    var rTingkat = String(row[0] || "").trim().toUpperCase();
    var rKelas = normKelas(row[1]);
    var rNama = normStudentName(row[3]);
    if (!rNama) continue;

    if (rTingkat === tTarget && rKelas === kTarget && rNama === nTarget) {
      return r + 1; // 1-indexed
    }
    if (fallbackNameRow === -1 && rTingkat === tTarget && rNama === nTarget) {
      fallbackNameRow = r + 1;
    }
  }
  return fallbackNameRow;
}

function isAuthorizedRequest(payload, e) {
  var tokens = VALID_TOKENS.slice();
  try {
    var prop = PropertiesService.getScriptProperties().getProperty("SHEETS_API_SECRET_TOKEN");
    if (prop && prop.trim()) tokens.push(prop.trim());
  } catch (err) {}
  var provided = (payload && payload.token) || (e && e.parameter && e.parameter.token) || "";
  return tokens.indexOf(String(provided).trim()) !== -1;
}

function doGet() {
  var ss = getTargetSpreadsheet();
  return createJsonResponse(true, "WAKA I Google Sheets Sync API aktif.", 200, {
    status: "online",
    service: "WAKA I Google Sheets Sync API",
    multiYear: true,
    supportedAcademicYears: SUPPORTED_ACADEMIC_YEARS,
    spreadsheetId: ss ? ss.getId() : SPREADSHEET_ID,
    spreadsheetName: ss ? ss.getName() : null
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return createJsonResponse(false, "Spreadsheet WAKA I sedang sibuk (lock timeout).", 429);
  }

  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!isAuthorizedRequest(payload, e)) {
      return createJsonResponse(false, "Otorisasi ditolak: token tidak valid.", 401);
    }

    var tahunAjaran = normalizeYear(payload.tahunAjaran) || DEFAULT_ACADEMIC_YEAR;
    if (SUPPORTED_ACADEMIC_YEARS.indexOf(tahunAjaran) === -1) {
      return createJsonResponse(false, "Tahun ajaran tidak didukung: " + tahunAjaran, 400);
    }

    var ss = getTargetSpreadsheet();
    var sheet = resolveWaka1SheetForYear(ss, tahunAjaran);
    if (!sheet) {
      return createJsonResponse(false, "Tab WAKA I tidak ditemukan.", 404);
    }

    var action = String(payload.action || "").trim();
    var lastRow = Math.max(sheet.getLastRow(), 4);
    var lastCol = Math.max(sheet.getLastColumn(), 13);
    var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headerRowIdx = findHeaderRowIndex(values);
    var headerRow = (values[headerRowIdx] || []).slice();

    // Trim trailing empty header columns
    while (headerRow.length > 7 && String(headerRow[headerRow.length - 1] || "").trim() === "") {
      headerRow.pop();
    }

    if (action === "waka1_add_student") {
      var tingkat = String(payload.tingkat || "").trim();
      var kelas = String(payload.kelas || "").trim();
      var nama = String(payload.nama || "").trim();
      var domisili = String(payload.domisili || "-").trim() || "-";
      if (!tingkat || !kelas || !nama) {
        return createJsonResponse(false, "Tingkat, kelas, dan nama santri wajib diisi.", 400);
      }

      var existingRow = findStudentRow(values, headerRowIdx, tingkat, kelas, nama);
      if (existingRow > 0) {
        sheet.getRange(existingRow, 5).setValue(domisili);
        SpreadsheetApp.flush();
        return createJsonResponse(true, "Data santri '" + nama + "' diperbarui di Google Sheets WAKA I.", 200);
      }

      // Hitung nomor urut terakhir di Tingkat & Kelas yang sama
      var maxNo = 0;
      for (var r = headerRowIdx + 1; r < values.length; r++) {
        if (String(values[r][0] || "").trim().toUpperCase() === tingkat.toUpperCase() && normKelas(values[r][1]) === normKelas(kelas)) {
          var n = parseInt(values[r][2], 10);
          if (!isNaN(n) && n > maxNo) maxNo = n;
        }
      }

      var newRow = [];
      for (var c = 0; c < headerRow.length; c++) newRow.push("");
      newRow[0] = tingkat;
      newRow[1] = kelas;
      newRow[2] = maxNo + 1;
      newRow[3] = nama;
      newRow[4] = domisili;
      newRow[5] = "";
      newRow[6] = 0;

      sheet.appendRow(newRow);
      SpreadsheetApp.flush();
      return createJsonResponse(true, "Santri '" + nama + "' berhasil ditambahkan ke Google Sheets WAKA I.", 200);
    }

    if (action === "waka1_delete_student") {
      var delRow = findStudentRow(values, headerRowIdx, payload.tingkat, payload.kelas, payload.nama);
      if (delRow > 0) {
        sheet.deleteRow(delRow);
        SpreadsheetApp.flush();
        return createJsonResponse(true, "Santri '" + payload.nama + "' berhasil dihapus dari Google Sheets WAKA I.", 200);
      }
      return createJsonResponse(true, "Santri tidak ditemukan di Google Sheets WAKA I.", 200);
    }

    if (action === "waka1_add_month") {
      findOrCreateMonthColumn(sheet, headerRowIdx, headerRow, payload.monthId, payload.monthName, payload.shortName);
      SpreadsheetApp.flush();
      return createJsonResponse(true, "Kolom bulan '" + payload.monthName + "' siap di Google Sheets WAKA I.", 200);
    }

    if (action === "waka1_update_takziran") {
      var entries = Array.isArray(payload.entries) ? payload.entries : [];
      var updatedCount = 0;
      var touchedRows = {};

      for (var i = 0; i < entries.length; i++) {
        var ent = entries[i];
        if (!ent || !ent.nama || !ent.monthId) continue;

        var colInfo = findOrCreateMonthColumn(
          sheet,
          headerRowIdx,
          headerRow,
          ent.monthId,
          ent.monthName || (payload.monthMeta && payload.monthMeta.monthName),
          ent.shortName || (payload.monthMeta && payload.monthMeta.shortName)
        );
        headerRow = colInfo.headerRow;

        var targetRow = findStudentRow(values, headerRowIdx, ent.tingkat, ent.kelas, ent.nama);
        if (targetRow === -1) {
          // Jika santri belum ada di sheet (mis. baru ditambahkan), tambahkan dulu barisnya
          var addRow = [];
          for (var cc = 0; cc < headerRow.length; cc++) addRow.push("");
          addRow[0] = ent.tingkat || "MA";
          addRow[1] = ent.kelas || "-";
          addRow[2] = "";
          addRow[3] = ent.nama;
          addRow[4] = ent.domisili || "-";
          addRow[5] = "";
          addRow[6] = 0;
          sheet.appendRow(addRow);
          targetRow = sheet.getLastRow();
          values.push(addRow);
        }

        sheet.getRange(targetRow, colInfo.colIdx + 1).setValue(ent.isTakzir ? "YA" : "");
        touchedRows[targetRow] = true;
        updatedCount++;
      }

      for (var rowKey in touchedRows) {
        if (touchedRows.hasOwnProperty(rowKey)) {
          recalcSummaryForRow(sheet, parseInt(rowKey, 10), headerRow);
        }
      }

      SpreadsheetApp.flush();
      return createJsonResponse(true, updatedCount + " data takziran tersinkron ke Google Sheets WAKA I.", 200, {
        updatedCount: updatedCount
      });
    }

    return createJsonResponse(false, "Aksi tidak dikenali: " + action, 400);
  } catch (err) {
    return createJsonResponse(false, "Error WAKA I Sync: " + err.message, 500);
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}
