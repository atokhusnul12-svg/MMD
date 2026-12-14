/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT — SINKRONISASI OTOMATIS WEBSITE WAKA II -> GOOGLE SHEETS
 * VERSION: 1.0.0-MULTI-YEAR
 * ==============================================================================
 * Spreadsheet WAKA II: 19gipXmGxkKUauCl1YTw1mhpWr-jPyoR3JHeJtFRaxvg
 * Tab Default 2026-2027 (gid): 279726127
 *
 * CARA PASANG (1 MENIT):
 * 1. Buka Google Sheets WAKA II:
 *    https://docs.google.com/spreadsheets/d/19gipXmGxkKUauCl1YTw1mhpWr-jPyoR3JHeJtFRaxvg/edit?gid=279726127#gid=279726127
 * 2. Klik Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus kode default, tempel SELURUH isi file ini, lalu Save (Ctrl+S).
 * 4. Klik Deploy -> New deployment -> pilih jenis: Web app.
 *    - Execute as: Me (akun Anda)
 *    - Who has access: Anyone (Siapa saja)
 * 5. Klik Deploy -> izinkan akses -> salin URL Web App (/exec) dan kirim ke Admin/Vercel
 *    sebagai environment variable: WAKA2_SHEETS_SCRIPT_URL
 * ==============================================================================
 */

var SCRIPT_VERSION = "1.0.0-WAKA2-MULTI-YEAR";
var SPREADSHEET_ID = "19gipXmGxkKUauCl1YTw1mhpWr-jPyoR3JHeJtFRaxvg";
var DEFAULT_GID = 279726127;
var DEFAULT_ACADEMIC_YEAR = "2026-2027";
var SUPPORTED_ACADEMIC_YEARS = ["2026-2027", "2027-2028"];

var VALID_TOKENS = [
  "waka3_sec_8f92e4c107b36a1829e5d41f0bc98a3e72154d89601f3bc8a7e492015c7e14ab",
  "waka3_internal_token_2026"
];

var HEADERS_WAKA2 = [
  "Bulan", "Program", "Tingkat", "Kelas", "No", "Nama", "Domisili",
  "Usbu1_H", "Usbu1_S", "Usbu1_I", "Usbu1_A",
  "Usbu2_H", "Usbu2_S", "Usbu2_I", "Usbu2_A",
  "Usbu3_H", "Usbu3_S", "Usbu3_I", "Usbu3_A",
  "Usbu4_H", "Usbu4_S", "Usbu4_I", "Usbu4_A",
  "Total_H", "Total_S", "Total_I", "Total_A",
  "Total_Pertemuan", "Persen_H", "Persen_S", "Persen_I", "Persen_A"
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

function normName(raw) {
  return String(raw || "").toLowerCase().replace(/['’`.]/g, "").replace(/\s+/g, " ").trim();
}

function normMonth(raw) {
  return String(raw || "").toLowerCase().replace(/['’`._\-\s]+/g, "");
}

function mapProgramMeta(programId) {
  var p = String(programId || "").toLowerCase().trim();
  if (p === "aliyah") {
    return { program: "Tafaqquh Fiddin", tingkat: "MA", tingkatAliases: ["MA"], programKeywords: ["TAFAQQUH"] };
  }
  if (p === "tsanawiyah") {
    return { program: "Tafaqquh Fiddin", tingkat: "MTs", tingkatAliases: ["MTS"], programKeywords: ["TAFAQQUH"] };
  }
  return { program: "Tarbiyatul Mubahitsin", tingkat: "MI", tingkatAliases: ["MI", "MIS", "MI-MIS"], programKeywords: ["MUBAHITSIN"] };
}

function rowMatchesProgram(row, progMeta) {
  var rProg = String(row[1] || "").trim().toUpperCase();
  var rTingkat = String(row[2] || "").trim().toUpperCase();
  var okProg = false;
  for (var i = 0; i < progMeta.programKeywords.length; i++) {
    if (rProg.indexOf(progMeta.programKeywords[i]) !== -1) okProg = true;
  }
  var okTingkat = progMeta.tingkatAliases.indexOf(rTingkat) !== -1;
  return okProg && okTingkat;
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
 * Mengambil tab WAKA II sesuai Tahun Ajaran:
 * - 2026-2027 -> Tab utama eksisting (gid: 279726127).
 * - 2027-2028 (atau periode baru) -> Tab terpisah "WAKA2_2027_2028" dengan 32 kolom header bersih.
 */
function resolveWaka2SheetForYear(ss, tahunAjaran) {
  var yearId = normalizeYear(tahunAjaran) || DEFAULT_ACADEMIC_YEAR;
  if (yearId === DEFAULT_ACADEMIC_YEAR) {
    return getSheetByGid(ss, DEFAULT_GID);
  }
  var tabName = "WAKA2_" + yearId.replace(/-/g, "_");
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.getRange(1, 1, 1, HEADERS_WAKA2.length).setValues([HEADERS_WAKA2]);
    sheet.getRange(1, 1, 1, HEADERS_WAKA2.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
    SpreadsheetApp.flush();
  }
  return sheet;
}

function buildPresensiMetrics(u1, u2, u3, u4, pertemuanCount) {
  var list = [
    String(u1 || "").trim().toUpperCase(),
    String(u2 || "").trim().toUpperCase(),
    String(u3 || "").trim().toUpperCase(),
    String(u4 || "").trim().toUpperCase()
  ];
  var cells = [];
  var totH = 0, totS = 0, totI = 0, totA = 0;
  for (var i = 0; i < 4; i++) {
    var c = list[i];
    var h = c === "H" ? 1 : 0;
    var s = c === "S" ? 1 : 0;
    var iz = c === "I" ? 1 : 0;
    var a = c === "A" ? 1 : 0;
    cells.push(h, s, iz, a);
    totH += h;
    totS += s;
    totI += iz;
    totA += a;
  }
  var recorded = totH + totS + totI + totA;
  var denom = recorded === 0 ? 0 : Math.max(parseInt(pertemuanCount, 10) || 4, recorded);
  var pH = denom > 0 ? Math.round((totH / denom) * 1000) / 10 : 0;
  var pS = denom > 0 ? Math.round((totS / denom) * 1000) / 10 : 0;
  var pI = denom > 0 ? Math.round((totI / denom) * 1000) / 10 : 0;
  var pA = denom > 0 ? Math.round((totA / denom) * 1000) / 10 : 0;

  return cells.concat([totH, totS, totI, totA, denom, pH, pS, pI, pA]);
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
  return createJsonResponse(true, "WAKA II Google Sheets Sync API aktif.", 200, {
    status: "online",
    service: "WAKA II Google Sheets Sync API",
    multiYear: true,
    supportedAcademicYears: SUPPORTED_ACADEMIC_YEARS,
    spreadsheetId: ss ? ss.getId() : SPREADSHEET_ID,
    spreadsheetName: ss ? ss.getName() : null
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return createJsonResponse(false, "Spreadsheet WAKA II sedang sibuk (lock timeout).", 429);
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
    var sheet = resolveWaka2SheetForYear(ss, tahunAjaran);
    if (!sheet) {
      return createJsonResponse(false, "Tab WAKA II tidak ditemukan.", 404);
    }

    var action = String(payload.action || "").trim();
    var progMeta = mapProgramMeta(payload.programId);
    var lastRow = Math.max(sheet.getLastRow(), 1);
    var values = sheet.getRange(1, 1, lastRow, 32).getValues();

    if (action === "waka2_add_student") {
      var nama = String(payload.nama || "").trim();
      var kelas = String(payload.kelas || "-").trim() || "-";
      var domisili = String(payload.domisili || "-").trim() || "-";
      if (!nama) {
        return createJsonResponse(false, "Nama santri wajib diisi.", 400);
      }

      // Cari bulan terakhir yang tercatat untuk program ini, dan nomor urut terbesar
      var latestMonth = String(payload.defaultMonthName || "").trim();
      var maxNo = 0;
      var alreadyExists = false;
      for (var r = 1; r < values.length; r++) {
        if (!rowMatchesProgram(values[r], progMeta)) continue;
        if (String(values[r][0] || "").trim()) latestMonth = String(values[r][0]).trim();
        var n = parseInt(values[r][4], 10);
        if (!isNaN(n) && n > maxNo) maxNo = n;
        if (normName(values[r][5]) === normName(nama)) {
          alreadyExists = true;
        }
      }
      if (!latestMonth) latestMonth = "Dzulqo'dah";

      if (alreadyExists) {
        return createJsonResponse(true, "Santri '" + nama + "' sudah tercatat di Google Sheets WAKA II.", 200);
      }

      var metricsZero = buildPresensiMetrics("", "", "", "", 0);
      var newRow = [latestMonth, progMeta.program, progMeta.tingkat, kelas, maxNo + 1, nama, domisili].concat(metricsZero);
      sheet.appendRow(newRow);
      SpreadsheetApp.flush();
      return createJsonResponse(true, "Santri '" + nama + "' ditambahkan ke Google Sheets WAKA II.", 200);
    }

    if (action === "waka2_delete_student") {
      var targetName = normName(payload.nama);
      var deletedRows = 0;
      for (var d = values.length - 1; d >= 1; d--) {
        if (rowMatchesProgram(values[d], progMeta) && normName(values[d][5]) === targetName) {
          sheet.deleteRow(d + 1);
          deletedRows++;
        }
      }
      SpreadsheetApp.flush();
      return createJsonResponse(true, deletedRows + " baris santri '" + payload.nama + "' dihapus dari Google Sheets WAKA II.", 200, {
        deletedRows: deletedRows
      });
    }

    if (action === "waka2_add_month") {
      return createJsonResponse(true, "Bulan '" + payload.monthName + "' siap dicatat saat presensi diinput.", 200);
    }

    if (action === "waka2_update_presensi") {
      var entries = Array.isArray(payload.entries) ? payload.entries : [];
      var updatedCount = 0;

      for (var i = 0; i < entries.length; i++) {
        var ent = entries[i];
        if (!ent || !ent.nama || !ent.monthName) continue;

        var mNorm = normMonth(ent.monthName);
        var nNorm = normName(ent.nama);
        var metrics = buildPresensiMetrics(ent.u1, ent.u2, ent.u3, ent.u4, ent.pertemuanCount || 4);

        var matchRow = -1;
        var maxNoMonth = 0;
        for (var rr = 1; rr < values.length; rr++) {
          if (!rowMatchesProgram(values[rr], progMeta)) continue;
          if (normMonth(values[rr][0]) !== mNorm) continue;
          var rn = parseInt(values[rr][4], 10);
          if (!isNaN(rn) && rn > maxNoMonth) maxNoMonth = rn;
          if (normName(values[rr][5]) === nNorm) {
            matchRow = rr + 1;
            break;
          }
        }

        if (matchRow > 0) {
          // Update 25 kolom presensi & persentase (kolom H..AF = indeks 8..32)
          sheet.getRange(matchRow, 8, 1, 25).setValues([metrics]);
        } else {
          var rowToAppend = [
            ent.monthName,
            progMeta.program,
            progMeta.tingkat,
            ent.kelas || "-",
            maxNoMonth + 1,
            ent.nama,
            ent.domisili || "-"
          ].concat(metrics);
          sheet.appendRow(rowToAppend);
          values.push(rowToAppend);
        }
        updatedCount++;
      }

      SpreadsheetApp.flush();
      return createJsonResponse(true, updatedCount + " presensi tersinkron ke Google Sheets WAKA II.", 200, {
        updatedCount: updatedCount
      });
    }

    return createJsonResponse(false, "Aksi tidak dikenali: " + action, 400);
  } catch (err) {
    return createJsonResponse(false, "Error WAKA II Sync: " + err.message, 500);
  } finally {
    try { lock.releaseLock(); } catch (eRel) {}
  }
}
