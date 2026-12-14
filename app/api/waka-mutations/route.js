import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { verifyServerSession, validateSameOrigin } from '@/lib/serverAuth';
import {
  isValidAcademicYearId,
  normalizeAcademicYearId,
} from '@/lib/academicYears';
import { makeWaka1StudentKey } from '@/lib/waka1JumadalUla2026';
import {
  fetchAnggotaLbmChanges,
  makeAnggotaLbmKey,
  makeWaka2StudentKey,
  slugifyMonthId,
  upsertAnggotaLbmChange,
  upsertWaka1CustomMonth,
  upsertWaka1StudentChange,
  upsertWaka1TakziranOverrides,
  upsertWaka2CustomMonth,
  upsertWaka2PresensiOverrides,
  upsertWaka2StudentChange,
} from '@/lib/supabaseWaka';
import { getWaka1Data } from '@/lib/fetchWaka1';
import { getWaka2Absensi } from '@/lib/fetchWaka2';
import { getAnggotaServerData } from '@/lib/sheets';

const ACTIVE_WAKA3_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbw1gt4iIJa6yoX3wfxuwNL5yKGO3z1nTXdfNCzUBFesKxMvgtIwxpkWI6jgwl8GN6qW/exec';

const DEFAULT_WAKA3_SHEETS_TOKEN =
  'waka3_sec_8f92e4c107b36a1829e5d41f0bc98a3e72154d89601f3bc8a7e492015c7e14ab';

const VALID_TINGKAT = new Set(['MI', 'MTs', 'MA']);
const VALID_PROGRAMS = new Set(['aliyah', 'tsanawiyah', 'mubahitsin']);
const VALID_PRESENSI = new Set(['', 'H', 'S', 'I', 'A']);

function cleanText(val, maxLen = 150) {
  return String(val ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
}

function sanitizeSheetFormula(val) {
  const str = String(val ?? '').trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function parseOptionalInt(val, min = 0, max = 365) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function revalidateWakaPaths() {
  try {
    revalidateTag('waka-mutations', { expire: 0 });
    revalidatePath('/');
    revalidatePath('/waka-i');
    revalidatePath('/waka-ii');
    revalidatePath('/waka-ii/aliyah');
    revalidatePath('/waka-ii/tsanawiyah');
    revalidatePath('/waka-ii/mubahitsin');
    revalidatePath('/waka-iii');
    revalidatePath('/anggota');
    revalidatePath('/bahsu');
    revalidatePath('/database-santri');
  } catch (err) {
    console.warn('[API /api/waka-mutations] revalidatePath warning:', err?.message);
  }
}

/**
 * Best-effort dual-write Anggota LBM ke Google Apps Script WAKA III (Tab PERKEMBANGAN).
 * Jika Apps Script belum di-update ke versi v3.1.0+ yang mendukung `upsertAnggotaLbm`,
 * fungsi ini mengembalikan `{ synced: false }` tanpa menggagalkan penyimpanan utama di Supabase.
 */
async function trySyncAnggotaLbmToSheets(actionName, memberPayload) {
  try {
    const scriptUrl = (
      process.env.GOOGLE_SHEETS_SCRIPT_URL ||
      process.env.GOOGLE_APPS_SCRIPT_URL ||
      ACTIVE_WAKA3_APPS_SCRIPT_URL
    ).trim();
    const token = (
      process.env.SHEETS_API_SECRET_TOKEN || DEFAULT_WAKA3_SHEETS_TOKEN
    ).trim();

    if (!scriptUrl || !scriptUrl.startsWith('https://script.google.com')) {
      return { synced: false, reason: 'URL Apps Script tidak tersedia' };
    }

    const targetUrl = `${scriptUrl}${scriptUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: actionName,
        token,
        member: memberPayload,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });

    const txt = await res.text();
    let json = null;
    try {
      json = JSON.parse(txt);
    } catch {}

    if (res.ok && json?.success) {
      return { synced: true, message: json.message || 'Tersinkron ke Google Sheets' };
    }
    return {
      synced: false,
      reason: json?.error || json?.message || `HTTP ${res.status}`,
    };
  } catch (err) {
    return { synced: false, reason: err?.message || 'Timeout koneksi Google Sheets' };
  }
}

/**
 * Best-effort dual-write WAKA I / WAKA II ke Google Apps Script masing-masing.
 * - Jika env var (WAKA1_SHEETS_SCRIPT_URL / WAKA2_SHEETS_SCRIPT_URL) belum diatur,
 *   langsung selesai tanpa delay & penyimpanan tetap sukses penuh di Supabase.
 * - Jika sudah diatur, otomatis menulis juga ke Spreadsheet WAKA I / WAKA II.
 */
async function trySyncWakaModuleToSheets(envKey, payload) {
  try {
    const scriptUrl = (process.env[envKey] || '').trim();
    if (!scriptUrl || !scriptUrl.startsWith('https://script.google.com')) {
      return { synced: false, configured: false };
    }

    const token = (
      process.env.SHEETS_API_SECRET_TOKEN || DEFAULT_WAKA3_SHEETS_TOKEN
    ).trim();
    const targetUrl = `${scriptUrl}${scriptUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });

    const txt = await res.text();
    let json = null;
    try {
      json = JSON.parse(txt);
    } catch {}

    if (res.ok && json?.success) {
      return { synced: true, configured: true, message: json.message || 'Tersinkron ke Google Sheets' };
    }
    return {
      synced: false,
      configured: true,
      reason: json?.error || json?.message || `HTTP ${res.status}`,
    };
  } catch (err) {
    return { synced: false, configured: true, reason: err?.message || 'Timeout koneksi Google Sheets' };
  }
}

/**
 * GET Handler Publik (Read-Only):
 * Digunakan oleh client refresh Anggota LBM untuk membaca overlay perubahan dari Supabase
 * tanpa mengekspos kredensial apa pun ke browser.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const resource = cleanText(searchParams.get('resource'), 40);

    if (resource === 'anggota_lbm') {
      const changes = await fetchAnggotaLbmChanges();
      return NextResponse.json(
        { success: true, changes },
        {
          status: 200,
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Parameter resource tidak dikenali.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[API /api/waka-mutations GET] error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Gagal membaca data.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    // 1. Proteksi CSRF / Same-Origin
    if (!validateSameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: Permintaan lintas asal tidak diizinkan.' },
        { status: 403 }
      );
    }

    // 2. Guard Otorisasi Khusus Administrator (HttpOnly Signed Session Cookie)
    const session = verifyServerSession(request);
    if (!session || session.role !== 'admin') {
      return NextResponse.json(
        {
          success: false,
          error: 'Akses ditolak: Hanya Administrator yang berwenang menginput atau mengubah data.',
        },
        { status: 403 }
      );
    }

    // 3. Parse JSON body
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Payload permintaan bukan JSON yang valid.' },
        { status: 400 }
      );
    }

    const action = cleanText(body?.action, 60);
    const tahunAjaran = normalizeAcademicYearId(body?.tahunAjaran || '');

    if (!tahunAjaran || !isValidAcademicYearId(tahunAjaran)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Identitas Tahun Ajaran tidak valid atau tidak disertakan.',
        },
        { status: 400 }
      );
    }

    const updatedBy = session.username || 'MMD';
    const nowIso = new Date().toISOString();

    // =========================================================================
    // A. WAKA I — TAMBAH SANTRI BARU
    // =========================================================================
    if (action === 'waka1_add_student') {
      const tingkat = cleanText(body?.tingkat, 10);
      const kelas = cleanText(body?.kelas, 40);
      const nama = cleanText(body?.nama, 140);
      const domisili = cleanText(body?.domisili, 60) || '-';

      if (!VALID_TINGKAT.has(tingkat)) {
        return NextResponse.json(
          { success: false, error: 'Tingkat santri harus MI, MTs, atau MA.' },
          { status: 400 }
        );
      }
      if (!kelas) {
        return NextResponse.json(
          { success: false, error: 'Kelas santri wajib diisi (mis. 1 A, 5 B, 3).' },
          { status: 400 }
        );
      }
      if (!nama) {
        return NextResponse.json(
          { success: false, error: 'Nama santri wajib diisi.' },
          { status: 400 }
        );
      }

      const studentKey = makeWaka1StudentKey(tingkat, kelas, nama);
      await upsertWaka1StudentChange({
        tahun_ajaran: tahunAjaran,
        student_key: studentKey,
        change_type: 'add',
        tingkat,
        kelas,
        nama,
        domisili,
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka1Data({ tahunAjaran, revalidate: 0 });
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA1_SHEETS_SCRIPT_URL', {
        action: 'waka1_add_student',
        tahunAjaran,
        tingkat: sanitizeSheetFormula(tingkat),
        kelas: sanitizeSheetFormula(kelas),
        nama: sanitizeSheetFormula(nama),
        domisili: sanitizeSheetFormula(domisili),
      });
      const baseMsg = `Santri "${nama}" (${tingkat} ${kelas}) berhasil ditambahkan.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // B. WAKA I — HAPUS SANTRI
    // =========================================================================
    if (action === 'waka1_delete_student') {
      const tingkat = cleanText(body?.tingkat, 10);
      const kelas = cleanText(body?.kelas, 40);
      const nama = cleanText(body?.nama, 140);
      const domisili = cleanText(body?.domisili, 60) || '-';
      const studentKey =
        cleanText(body?.studentKey, 240) || makeWaka1StudentKey(tingkat, kelas, nama);

      if (!VALID_TINGKAT.has(tingkat) || !nama || !studentKey) {
        return NextResponse.json(
          { success: false, error: 'Data santri yang akan dihapus tidak lengkap.' },
          { status: 400 }
        );
      }

      await upsertWaka1StudentChange({
        tahun_ajaran: tahunAjaran,
        student_key: studentKey,
        change_type: 'delete',
        tingkat,
        kelas: kelas || '-',
        nama,
        domisili,
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka1Data({ tahunAjaran, revalidate: 0 });
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA1_SHEETS_SCRIPT_URL', {
        action: 'waka1_delete_student',
        tahunAjaran,
        tingkat: sanitizeSheetFormula(tingkat),
        kelas: sanitizeSheetFormula(kelas || '-'),
        nama: sanitizeSheetFormula(nama),
      });
      const baseMsg = `Santri "${nama}" berhasil dihapus dari periode ${tahunAjaran}.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // C. WAKA I — TAMBAH BULAN TAKZIRAN BARU
    // =========================================================================
    if (action === 'waka1_add_month') {
      const monthName = cleanText(body?.monthName, 60);
      const shortName = cleanText(body?.shortName, 30) || monthName;
      const monthId = cleanText(body?.monthId, 40) || slugifyMonthId(monthName);
      const sortOrder = parseOptionalInt(body?.sortOrder, 1, 999) ?? 100;

      if (!monthName || !monthId) {
        return NextResponse.json(
          { success: false, error: 'Nama bulan wajib diisi.' },
          { status: 400 }
        );
      }

      await upsertWaka1CustomMonth({
        tahun_ajaran: tahunAjaran,
        month_id: monthId,
        month_name: monthName,
        short_name: shortName,
        sort_order: sortOrder,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka1Data({ tahunAjaran, revalidate: 0 });
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA1_SHEETS_SCRIPT_URL', {
        action: 'waka1_add_month',
        tahunAjaran,
        monthId,
        monthName: sanitizeSheetFormula(monthName),
        shortName: sanitizeSheetFormula(shortName),
      });
      const baseMsg = `Bulan "${monthName}" berhasil ditambahkan ke WAKA I.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        monthId,
        data: updatedData,
      });
    }

    // =========================================================================
    // D. WAKA I — INPUT / UPDATE DATA TAKZIRAN (SATUAN ATAU BATCH)
    // =========================================================================
    if (action === 'waka1_update_takziran') {
      const rawEntries = Array.isArray(body?.entries) ? body.entries : [body];
      if (rawEntries.length === 0 || rawEntries.length > 500) {
        return NextResponse.json(
          { success: false, error: 'Jumlah entri takziran harus antara 1 sampai 500.' },
          { status: 400 }
        );
      }

      // Jika menyertakan definisi bulan baru sekaligus, simpan lebih dulu
      if (body?.monthMeta?.monthId && body?.monthMeta?.monthName) {
        await upsertWaka1CustomMonth({
          tahun_ajaran: tahunAjaran,
          month_id: cleanText(body.monthMeta.monthId, 40),
          month_name: cleanText(body.monthMeta.monthName, 60),
          short_name:
            cleanText(body.monthMeta.shortName, 30) ||
            cleanText(body.monthMeta.monthName, 30),
          sort_order: parseOptionalInt(body.monthMeta.sortOrder, 1, 999) ?? 100,
        });
      }

      const records = [];
      for (const item of rawEntries) {
        const studentKey = cleanText(item?.studentKey, 240);
        const monthId = cleanText(item?.monthId, 40);
        if (!studentKey || !monthId) {
          return NextResponse.json(
            { success: false, error: 'Setiap entri wajib memiliki studentKey dan monthId.' },
            { status: 400 }
          );
        }

        const isTakzir = Boolean(item?.isTakzir);
        records.push({
          tahun_ajaran: tahunAjaran,
          student_key: studentKey,
          month_id: monthId,
          is_takzir: isTakzir,
          abstain: isTakzir ? parseOptionalInt(item?.abstain, 0, 31) : null,
          kehadiran: isTakzir ? parseOptionalInt(item?.kehadiran, 0, 31) : null,
          hari: isTakzir ? parseOptionalInt(item?.hari, 1, 31) : null,
          updated_by: updatedBy,
          updated_at: nowIso,
        });
      }

      await upsertWaka1TakziranOverrides(records);
      revalidateWakaPaths();
      const updatedData = await getWaka1Data({ tahunAjaran, revalidate: 0 });

      const studentByKey = new Map(
        (updatedData?.students || []).map((s) => [s.studentKey, s])
      );
      const monthById = new Map(
        (updatedData?.months || []).map((m) => [m.id, m])
      );
      const sheetEntries = records
        .map((rec) => {
          const st = studentByKey.get(rec.student_key);
          const mo = monthById.get(rec.month_id);
          if (!st) return null;
          return {
            tingkat: sanitizeSheetFormula(st.tingkat),
            kelas: sanitizeSheetFormula(st.kelas),
            nama: sanitizeSheetFormula(st.nama),
            domisili: sanitizeSheetFormula(st.domisili || '-'),
            monthId: rec.month_id,
            monthName: sanitizeSheetFormula(mo?.name || body?.monthMeta?.monthName || rec.month_id),
            shortName: sanitizeSheetFormula(mo?.shortName || body?.monthMeta?.shortName || rec.month_id),
            isTakzir: rec.is_takzir,
          };
        })
        .filter(Boolean);

      const sheetsSync = await trySyncWakaModuleToSheets('WAKA1_SHEETS_SCRIPT_URL', {
        action: 'waka1_update_takziran',
        tahunAjaran,
        monthMeta: body?.monthMeta || null,
        entries: sheetEntries,
      });

      const baseMsg = `${records.length} catatan takziran berhasil disimpan dan persentase telah diperbarui.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // E. WAKA II — TAMBAH SANTRI BARU
    // =========================================================================
    if (action === 'waka2_add_student') {
      const programId = cleanText(body?.programId, 30).toLowerCase();
      const nama = cleanText(body?.nama, 140);
      const kelas = cleanText(body?.kelas, 40) || '-';
      const domisili = cleanText(body?.domisili, 60) || '-';

      if (!VALID_PROGRAMS.has(programId)) {
        return NextResponse.json(
          { success: false, error: 'Program WAKA II tidak valid.' },
          { status: 400 }
        );
      }
      if (!nama) {
        return NextResponse.json(
          { success: false, error: 'Nama santri wajib diisi.' },
          { status: 400 }
        );
      }

      const studentKey = makeWaka2StudentKey(nama);
      await upsertWaka2StudentChange({
        tahun_ajaran: tahunAjaran,
        program_id: programId,
        student_key: studentKey,
        change_type: 'add',
        nama,
        kelas,
        domisili,
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka2Absensi(programId, { tahunAjaran, revalidate: 0 });
      const latestMonth =
        updatedData?.availableMonths?.[updatedData.availableMonths.length - 1]?.name || '';
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA2_SHEETS_SCRIPT_URL', {
        action: 'waka2_add_student',
        tahunAjaran,
        programId,
        nama: sanitizeSheetFormula(nama),
        kelas: sanitizeSheetFormula(kelas),
        domisili: sanitizeSheetFormula(domisili),
        defaultMonthName: sanitizeSheetFormula(latestMonth),
      });
      const baseMsg = `Santri "${nama}" berhasil ditambahkan ke program ini.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // F. WAKA II — HAPUS SANTRI
    // =========================================================================
    if (action === 'waka2_delete_student') {
      const programId = cleanText(body?.programId, 30).toLowerCase();
      const nama = cleanText(body?.nama, 140);
      const kelas = cleanText(body?.kelas, 40) || '-';
      const domisili = cleanText(body?.domisili, 60) || '-';
      const studentKey =
        cleanText(body?.studentKey, 200) || makeWaka2StudentKey(nama);

      if (!VALID_PROGRAMS.has(programId) || !nama || !studentKey) {
        return NextResponse.json(
          { success: false, error: 'Data santri yang akan dihapus tidak lengkap.' },
          { status: 400 }
        );
      }

      await upsertWaka2StudentChange({
        tahun_ajaran: tahunAjaran,
        program_id: programId,
        student_key: studentKey,
        change_type: 'delete',
        nama,
        kelas,
        domisili,
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka2Absensi(programId, { tahunAjaran, revalidate: 0 });
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA2_SHEETS_SCRIPT_URL', {
        action: 'waka2_delete_student',
        tahunAjaran,
        programId,
        nama: sanitizeSheetFormula(nama),
      });
      const baseMsg = `Santri "${nama}" berhasil dihapus dan seluruh persentase kehadiran telah diperbarui.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // G. WAKA II — TAMBAH BULAN PRESENSI BARU
    // =========================================================================
    if (action === 'waka2_add_month') {
      const programId = cleanText(body?.programId, 30).toLowerCase();
      const monthName = cleanText(body?.monthName, 60);
      const monthId = cleanText(body?.monthId, 60) || slugifyMonthId(monthName);
      const pertemuanCount = parseOptionalInt(body?.pertemuanCount, 1, 10) ?? 4;

      if (!VALID_PROGRAMS.has(programId) || !monthName || !monthId) {
        return NextResponse.json(
          { success: false, error: 'Program dan nama bulan wajib diisi.' },
          { status: 400 }
        );
      }

      await upsertWaka2CustomMonth({
        tahun_ajaran: tahunAjaran,
        program_id: programId,
        month_id: monthId,
        month_name: monthName,
        pertemuan_count: pertemuanCount,
        sort_order: parseOptionalInt(body?.sortOrder, 1, 999) ?? 100,
      });

      revalidateWakaPaths();
      const updatedData = await getWaka2Absensi(programId, { tahunAjaran, revalidate: 0 });
      const sheetsSync = await trySyncWakaModuleToSheets('WAKA2_SHEETS_SCRIPT_URL', {
        action: 'waka2_add_month',
        tahunAjaran,
        programId,
        monthId,
        monthName: sanitizeSheetFormula(monthName),
        pertemuanCount,
      });
      const baseMsg = `Bulan "${monthName}" berhasil ditambahkan.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        monthId,
        data: updatedData,
      });
    }

    // =========================================================================
    // H. WAKA II — INPUT / UPDATE PRESENSI BULANAN (SATUAN ATAU BATCH)
    // =========================================================================
    if (action === 'waka2_update_presensi') {
      const programId = cleanText(body?.programId, 30).toLowerCase();
      if (!VALID_PROGRAMS.has(programId)) {
        return NextResponse.json(
          { success: false, error: 'Program WAKA II tidak valid.' },
          { status: 400 }
        );
      }

      const rawEntries = Array.isArray(body?.entries) ? body.entries : [body];
      if (rawEntries.length === 0 || rawEntries.length > 500) {
        return NextResponse.json(
          { success: false, error: 'Jumlah entri presensi harus antara 1 sampai 500.' },
          { status: 400 }
        );
      }

      if (body?.monthMeta?.monthId && body?.monthMeta?.monthName) {
        await upsertWaka2CustomMonth({
          tahun_ajaran: tahunAjaran,
          program_id: programId,
          month_id: cleanText(body.monthMeta.monthId, 60),
          month_name: cleanText(body.monthMeta.monthName, 60),
          pertemuan_count: parseOptionalInt(body.monthMeta.pertemuanCount, 1, 10) ?? 4,
          sort_order: parseOptionalInt(body.monthMeta.sortOrder, 1, 999) ?? 100,
        });
      }

      const records = [];
      for (const item of rawEntries) {
        const studentKey = cleanText(item?.studentKey, 200);
        const monthId = cleanText(item?.monthId, 60);
        const monthName = cleanText(item?.monthName, 60) || monthId;
        const u1 = cleanText(item?.u1, 2).toUpperCase();
        const u2 = cleanText(item?.u2, 2).toUpperCase();
        const u3 = cleanText(item?.u3, 2).toUpperCase();
        const u4 = cleanText(item?.u4, 2).toUpperCase();
        const pertemuanCount = parseOptionalInt(item?.pertemuanCount, 1, 10) ?? 4;

        if (!studentKey || !monthId) {
          return NextResponse.json(
            { success: false, error: 'Setiap entri wajib memiliki studentKey dan monthId.' },
            { status: 400 }
          );
        }
        if (
          !VALID_PRESENSI.has(u1) ||
          !VALID_PRESENSI.has(u2) ||
          !VALID_PRESENSI.has(u3) ||
          !VALID_PRESENSI.has(u4)
        ) {
          return NextResponse.json(
            { success: false, error: 'Kode presensi Usbu hanya boleh H, S, I, A, atau kosong.' },
            { status: 400 }
          );
        }

        records.push({
          tahun_ajaran: tahunAjaran,
          program_id: programId,
          student_key: studentKey,
          month_id: monthId,
          month_name: monthName,
          u1,
          u2,
          u3,
          u4,
          pertemuan_count: pertemuanCount,
          updated_by: updatedBy,
          updated_at: nowIso,
        });
      }

      await upsertWaka2PresensiOverrides(records);
      revalidateWakaPaths();
      const updatedData = await getWaka2Absensi(programId, { tahunAjaran, revalidate: 0 });

      const memberByKey = new Map(
        (updatedData?.members || []).map((m) => [m.studentKey, m])
      );
      const monthById = new Map(
        (updatedData?.availableMonths || []).map((m) => [m.id, m])
      );
      const sheetEntries = records
        .map((rec) => {
          const mem = memberByKey.get(rec.student_key);
          const mo = monthById.get(rec.month_id);
          if (!mem) return null;
          return {
            nama: sanitizeSheetFormula(mem.nama),
            kelas: sanitizeSheetFormula(mem.kelas || '-'),
            domisili: sanitizeSheetFormula(mem.domisili || '-'),
            monthId: rec.month_id,
            monthName: sanitizeSheetFormula(mo?.name || rec.month_name || rec.month_id),
            u1: rec.u1,
            u2: rec.u2,
            u3: rec.u3,
            u4: rec.u4,
            pertemuanCount: rec.pertemuan_count,
          };
        })
        .filter(Boolean);

      const sheetsSync = await trySyncWakaModuleToSheets('WAKA2_SHEETS_SCRIPT_URL', {
        action: 'waka2_update_presensi',
        tahunAjaran,
        programId,
        entries: sheetEntries,
      });

      const baseMsg = `${records.length} catatan presensi berhasil disimpan dan seluruh persentase kehadiran telah diperbarui.`;
      return NextResponse.json({
        success: true,
        sheetsSynced: sheetsSync.synced,
        message: sheetsSync.synced ? `${baseMsg} (Tersinkron ke Database & Google Sheets)` : baseMsg,
        data: updatedData,
      });
    }

    // =========================================================================
    // I. ANGGOTA LBM (WAKA III) — TAMBAH / EDIT SANTRI, DOMISILI & STATUS
    // =========================================================================
    if (action === 'anggota_lbm_upsert') {
      const mode = body?.mode === 'edit' ? 'edit' : 'create';
      const nama = cleanText(body?.nama, 150);
      const kelas = cleanText(body?.kelas, 60) || '-';
      const domisili = cleanText(body?.domisili, 80) || '-';
      const perkembangan = cleanText(body?.perkembangan, 80) || 'ADAPTASI TOTAL';
      const ttl = cleanText(body?.ttl, 120) || '-';
      const alamat = cleanText(body?.alamat, 260) || '-';
      const ayahIbu = cleanText(body?.ayahIbu, 160) || '-';
      const jabatan = cleanText(body?.jabatan, 80) || '-';

      if (!nama) {
        return NextResponse.json(
          { success: false, error: 'Nama lengkap santri wajib diisi.' },
          { status: 400 }
        );
      }

      let memberId = cleanText(body?.memberId, 40).toUpperCase();
      let memberKey = cleanText(body?.memberKey, 160).toLowerCase();

      // Jika tambah santri baru tanpa ID manual, hitung ID berurutan berikutnya (LBM-026, dst.)
      if (!memberId && mode === 'create') {
        const currentSnapshot = await getAnggotaServerData({ tahunAjaran, revalidate: 0 });
        const list = currentSnapshot?.data?.anggota || [];
        let maxNum = 0;
        for (const a of list) {
          const m = String(a?.id || '').match(/(\d+)/);
          const n = m ? parseInt(m[1], 10) : Number(a?.noOriginal) || 0;
          if (n > maxNum) maxNum = n;
        }
        memberId = `LBM-${String(maxNum + 1).padStart(3, '0')}`;
      }

      if (!memberKey) {
        memberKey = makeAnggotaLbmKey(memberId, nama);
      }

      await upsertAnggotaLbmChange({
        member_key: memberKey,
        member_id: memberId || null,
        change_type: 'upsert',
        nama,
        kelas,
        domisili,
        perkembangan,
        ttl,
        alamat,
        ayah_ibu: ayahIbu,
        jabatan,
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      // Best-effort dual-write ke tab PERKEMBANGAN Google Sheets WAKA III
      const sheetsSync = await trySyncAnggotaLbmToSheets('upsertAnggotaLbm', {
        mode,
        id: sanitizeSheetFormula(memberId),
        nama: sanitizeSheetFormula(nama),
        kelas: sanitizeSheetFormula(kelas),
        domisili: sanitizeSheetFormula(domisili),
        perkembangan: sanitizeSheetFormula(perkembangan),
        ttl: sanitizeSheetFormula(ttl),
        alamat: sanitizeSheetFormula(alamat),
        ayahIbu: sanitizeSheetFormula(ayahIbu),
        jabatan: sanitizeSheetFormula(jabatan),
      });

      revalidateWakaPaths();
      const updatedRes = await getAnggotaServerData({ tahunAjaran, revalidate: 0 });

      const baseMsg =
        mode === 'edit'
          ? `Data santri "${nama}" berhasil diperbarui.`
          : `Santri "${nama}" (${memberId || 'Anggota LBM'}) berhasil ditambahkan.`;

      return NextResponse.json({
        success: true,
        message: sheetsSync.synced
          ? `${baseMsg} (Tersinkron ke Database & Google Sheets)`
          : baseMsg,
        sheetsSynced: sheetsSync.synced,
        memberId,
        data: updatedRes.data,
      });
    }

    // =========================================================================
    // J. ANGGOTA LBM (WAKA III) — HAPUS SANTRI
    // =========================================================================
    if (action === 'anggota_lbm_delete') {
      const nama = cleanText(body?.nama, 150);
      const memberId = cleanText(body?.memberId, 40).toUpperCase();
      const memberKey =
        cleanText(body?.memberKey, 160).toLowerCase() || makeAnggotaLbmKey(memberId, nama);

      if (!nama || !memberKey) {
        return NextResponse.json(
          { success: false, error: 'Data santri yang akan dihapus tidak lengkap.' },
          { status: 400 }
        );
      }

      await upsertAnggotaLbmChange({
        member_key: memberKey,
        member_id: memberId || null,
        change_type: 'delete',
        nama,
        kelas: cleanText(body?.kelas, 60) || '-',
        domisili: cleanText(body?.domisili, 80) || '-',
        perkembangan: cleanText(body?.perkembangan, 80) || 'TERANCAM KELUAR',
        ttl: cleanText(body?.ttl, 120) || '-',
        alamat: cleanText(body?.alamat, 260) || '-',
        ayah_ibu: cleanText(body?.ayahIbu, 160) || '-',
        jabatan: cleanText(body?.jabatan, 80) || '-',
        updated_by: updatedBy,
        updated_at: nowIso,
      });

      const sheetsSync = await trySyncAnggotaLbmToSheets('deleteAnggotaLbm', {
        id: sanitizeSheetFormula(memberId),
        nama: sanitizeSheetFormula(nama),
      });

      revalidateWakaPaths();
      const updatedRes = await getAnggotaServerData({ tahunAjaran, revalidate: 0 });

      return NextResponse.json({
        success: true,
        message: sheetsSync.synced
          ? `Santri "${nama}" berhasil dihapus dari Database & Google Sheets.`
          : `Santri "${nama}" berhasil dihapus dari daftar Anggota LBM.`,
        sheetsSynced: sheetsSync.synced,
        data: updatedRes.data,
      });
    }

    return NextResponse.json(
      { success: false, error: `Aksi "${action}" tidak dikenali.` },
      { status: 400 }
    );
  } catch (err) {
    console.error('[API /api/waka-mutations POST] error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Terjadi kesalahan server saat menyimpan data.',
      },
      { status: 500 }
    );
  }
}
