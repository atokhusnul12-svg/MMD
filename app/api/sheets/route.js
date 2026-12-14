import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { verifyServerSession, validateSameOrigin } from '@/lib/serverAuth';
import {
  ACADEMIC_YEARS,
  DEFAULT_ACADEMIC_YEAR_ID,
  isValidAcademicYearId,
  normalizeAcademicYearId,
  resolveAcademicYearId,
  getAcademicYear,
} from '@/lib/academicYears';

const PROTECTED_KEUANGAN_MARKERS = [
  '2pacx-1vswsyjoblj1xa0ybucp8re6fc1vbmnj_5he7f6av2xkwgns4ypbd8o-67komchazw',
  '1aiohu-06xw4u2wyqwl0wkuiqyifg5ce6',
];

/**
 * Deteksi apakah permintaan GET /api/sheets menargetkan data Keuangan
 * (melalui parameter type=keuangan maupun URL langsung Google Sheets Keuangan).
 */
function isProtectedKeuanganRequest(type, targetUrl) {
  if (String(type || '').trim().toLowerCase() === 'keuangan') {
    return true;
  }

  if (!targetUrl) return false;
  const normalized = String(targetUrl).trim().toLowerCase().replace(/\/2pacx-/g, '/2pacx-');

  if (PROTECTED_KEUANGAN_MARKERS.some((marker) => normalized.includes(marker))) {
    return true;
  }

  for (const yr of ACADEMIC_YEARS) {
    const links = getDataLinksForYear(yr.id);
    const k = links?.keuangan;
    if (!k) continue;

    if (k.fileId && normalized.includes(String(k.fileId).toLowerCase())) {
      return true;
    }

    const protectedUrls = [
      k.csvUrl,
      k.rawwalUrl,
      k.rtsaniUrl,
      k.editUrl,
      ...(Array.isArray(k.detailSheets) ? k.detailSheets.map((s) => s?.csvUrl) : []),
    ].filter(Boolean);

    for (const protectedUrl of protectedUrls) {
      const candidate = String(protectedUrl).trim().toLowerCase();
      if (normalized === candidate || normalized.includes(candidate)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Sanitasi string untuk mencegah Formula Injection di Google Sheets / Excel
 */
function sanitizeSpreadsheetCell(val) {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

const ACTIVE_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbw1gt4iIJa6yoX3wfxuwNL5yKGO3z1nTXdfNCzUBFesKxMvgtIwxpkWI6jgwl8GN6qW/exec';

const DEFAULT_SHEETS_SECRET_TOKEN =
  'waka3_sec_8f92e4c107b36a1829e5d41f0bc98a3e72154d89601f3bc8a7e492015c7e14ab';

const LEGACY_DEPRECATED_SCRIPT_FRAGMENTS = [
  '5SY1LiUuTg',
  'AKfycbz71opCqhj',
  'AKfycbyY5G0BrvGS87rndi5nK-nBEBRO95QxeXF2_1nYKsx0ZuJ68TzN7EJJzegaXWYZYDV2OQ',
  'AKfycbzuNoe2QQ3DVDQsIDZepDivH3-e9FBvmPYbnkvzN8Vf8phJdrDCU-PrGQqY8sWgTBQEGg',
  'AWDD_qWzKQ',
  'RLxKbZtx8w',
  'AKfycbyu_z0-iP8I5ZSOsolfi0uC-iIkxelbVciH3qvbKi41A2Wwqu0UB0mb2uP9CB8n6zmDEA',
];

function isDeprecatedScriptUrl(url) {
  if (!url) return true;
  return LEGACY_DEPRECATED_SCRIPT_FRAGMENTS.some((frag) => url.includes(frag));
}

/**
 * Resolve Google Apps Script Web App URL berdasarkan Tahun Ajaran.
 * Mendukung Apps Script terpisah per tahun ajaran (GOOGLE_SHEETS_SCRIPT_URL_2027_2028)
 * maupun satu Apps Script Multi-Year v3.0.0+ bersama.
 */
function resolveScriptConfigForYear(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  const yearId = resolveAcademicYearId(tahunAjaran);
  const envKeySuffix = yearId.replace(/-/g, '_'); // mis. 2027_2028
  const dedicatedUrl = process.env[`GOOGLE_SHEETS_SCRIPT_URL_${envKeySuffix}`]?.trim() || '';
  const dedicatedToken = process.env[`SHEETS_API_SECRET_TOKEN_${envKeySuffix}`]?.trim() || '';

  if (dedicatedUrl && !isDeprecatedScriptUrl(dedicatedUrl)) {
    return {
      tahunAjaran: yearId,
      scriptUrl: dedicatedUrl,
      secretToken:
        dedicatedToken ||
        process.env.SHEETS_API_SECRET_TOKEN ||
        DEFAULT_SHEETS_SECRET_TOKEN,
      isDedicatedPeriodScript: true,
    };
  }

  const sharedEnvUrl =
    process.env.GOOGLE_SHEETS_SCRIPT_URL || process.env.GOOGLE_APPS_SCRIPT_URL || '';
  const scriptUrl = isDeprecatedScriptUrl(sharedEnvUrl)
    ? ACTIVE_APPS_SCRIPT_URL
    : sharedEnvUrl.trim();

  return {
    tahunAjaran: yearId,
    scriptUrl,
    secretToken: process.env.SHEETS_API_SECRET_TOKEN || DEFAULT_SHEETS_SECRET_TOKEN,
    isDedicatedPeriodScript: false,
  };
}

// Cache singkat (30 detik) untuk pemeriksaan kemampuan Multi-Year Apps Script
const scriptCapabilityCache = new Map();

async function checkScriptMultiYearCapability(scriptUrl) {
  const cached = scriptCapabilityCache.get(scriptUrl);
  if (cached && Date.now() - cached.checkedAt < 30_000) {
    return cached;
  }

  try {
    const res = await fetch(scriptUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}

    const info = {
      checkedAt: Date.now(),
      reachable: Boolean(json && json.status === 'online'),
      multiYear: Boolean(json && json.multiYear === true),
      version: json?.version || null,
      supportedAcademicYears: Array.isArray(json?.supportedAcademicYears)
        ? json.supportedAcademicYears
        : [],
    };
    scriptCapabilityCache.set(scriptUrl, info);
    return info;
  } catch (err) {
    return {
      checkedAt: Date.now(),
      reachable: false,
      multiYear: false,
      version: null,
      error: err?.message,
    };
  }
}

/**
 * GET Handler:
 * 1) action=diagnose (khusus Admin): cek kesehatan Apps Script & konfigurasi periode
 * 2) Proxy CSV Google Sheets yang mendukung `tahunAjaran` & `type` atau `url`
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const rawYearParam = searchParams.get('tahunAjaran');

    // Validasi ketat tahunAjaran di sisi server jika dikirim secara eksplisit
    if (rawYearParam !== null && rawYearParam.trim() !== '' && !isValidAcademicYearId(rawYearParam)) {
      return NextResponse.json(
        {
          success: false,
          error: `Parameter tahunAjaran "${rawYearParam}" tidak valid. Periode yang didukung: 2026-2027, 2027-2028.`,
        },
        { status: 400 }
      );
    }

    const yearId = resolveAcademicYearId(rawYearParam);
    const yearMeta = getAcademicYear(yearId);

    // Fitur Diagnostik & Pemeriksaan Koneksi Aman (Hanya untuk Admin)
    if (action === 'diagnose') {
      const session = verifyServerSession(request);

      if (!session || session.role !== 'admin') {
        return NextResponse.json(
          {
            success: false,
            error: 'Akses ditolak: Fitur diagnostik hanya dapat diakses oleh Administrator.',
          },
          { status: 403 }
        );
      }

      const { scriptUrl, secretToken, isDedicatedPeriodScript } =
        resolveScriptConfigForYear(yearId);
      const links = getDataLinksForYear(yearId);

      const checks = {
        adminSession: true,
        tahunAjaran: yearId,
        tahunAjaranLabel: yearMeta.fullLabel,
        isDedicatedPeriodScript,
        urlConfigured: Boolean(scriptUrl && scriptUrl.trim().length > 0),
        tokenConfigured: Boolean(secretToken && secretToken.trim().length > 0),
        scriptReachable: false,
        scriptTokenConfigured: false,
        multiYearSupported: false,
        scriptVersion: null,
        datasets: {
          waka1Configured: Boolean(links.waka1?.isConfigured),
          waka2Configured: Boolean(links.waka2?.isConfigured),
          anggotaMasterConfigured: Boolean(links.anggota?.isConfigured),
          bahsuDedicatedConfigured: Boolean(links.bahsu?.isDedicatedConfigured || yearId === DEFAULT_ACADEMIC_YEAR_ID),
          keuanganConfigured: Boolean(links.keuangan?.isConfigured),
          kalenderConfigured: Boolean(links.kalender?.isConfigured),
        },
        statusMessage: '',
      };

      if (!checks.urlConfigured) {
        checks.statusMessage =
          'GOOGLE_SHEETS_SCRIPT_URL belum diatur pada hosting Vercel atau .env.local.';
        return NextResponse.json({ success: false, checks });
      }

      if (!checks.tokenConfigured) {
        checks.statusMessage =
          'SHEETS_API_SECRET_TOKEN belum diatur pada hosting Vercel atau .env.local.';
        return NextResponse.json({ success: false, checks });
      }

      try {
        const testRes = await fetch(scriptUrl, {
          cache: 'no-store',
          signal: AbortSignal.timeout(12000),
        });

        const contentType = testRes.headers.get('content-type') || '';
        const text = await testRes.text();
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {}

        checks.httpStatus = testRes.status;
        checks.contentType = contentType;
        checks.scriptUrlEnding = scriptUrl.slice(-15);
        checks.redirected = testRes.redirected;
        checks.diagnoseTime = new Date().toISOString();

        if (
          text.includes('<!DOCTYPE') ||
          text.includes('<html') ||
          text.includes('accounts.google.com') ||
          contentType.includes('text/html')
        ) {
          const titleMatch = text.match(/<title>(.*?)<\/title>/i);
          checks.pageTitle = titleMatch ? titleMatch[1] : '';
          const bodyText = text
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          checks.bodySnippet = bodyText.slice(0, 300);

          if (checks.pageTitle.toLowerCase().includes('error')) {
            checks.statusMessage = `Google Apps Script menghasilkan Error saat dijalankan: "${checks.bodySnippet}".`;
          } else {
            checks.statusMessage =
              'Google Apps Script merespons dengan halaman login. Pastikan saat Deploy Web App pilihan "Who has access" disetel ke "Anyone".';
          }
          return NextResponse.json({ success: false, checks });
        }

        if (json && json.status === 'online') {
          checks.scriptReachable = true;
          checks.scriptTokenConfigured = Boolean(json.configured);
          checks.scriptVersion = json.version || null;
          checks.multiYearSupported = Boolean(json.multiYear === true || isDedicatedPeriodScript);

          if (!checks.scriptTokenConfigured) {
            checks.statusMessage =
              'Web App Google Sheets aktif, namun Script Property "SHEETS_API_SECRET_TOKEN" belum disetel pada Project Settings Google Apps Script.';
            return NextResponse.json({ success: false, checks });
          }

          if (yearId !== DEFAULT_ACADEMIC_YEAR_ID && !checks.multiYearSupported) {
            checks.statusMessage = `Web App aktif (versi ${checks.scriptVersion || 'lama'}), namun belum mendukung Multi Tahun Ajaran untuk penulisan periode ${yearMeta.name}. Deploy ulang google-apps-script/Code.js v3.0.0 atau atur GOOGLE_SHEETS_SCRIPT_URL_${yearId.replace(/-/g, '_')}.`;
            return NextResponse.json({ success: false, checks });
          }

          checks.statusMessage = `Koneksi sempurna untuk ${yearMeta.fullLabel}! Google Apps Script (${checks.scriptVersion || 'aktif'}) dan token keamanan telah terverifikasi.`;
          return NextResponse.json({ success: true, checks });
        }

        checks.scriptReachable = true;
        checks.statusMessage =
          'Web App Google Sheets terhubung, tetapi masih menjalankan kode versi lama. Silakan Deploy New Version pada editor Apps Script.';
        return NextResponse.json({ success: false, checks });
      } catch (err) {
        checks.statusMessage = `Gagal menghubungi Google Apps Script: ${err.message}. Pastikan URL berakhiran /exec.`;
        return NextResponse.json({ success: false, checks });
      }
    }

    const targetUrl = searchParams.get('url');
    const type = searchParams.get('type');
    const yearLinks = getDataLinksForYear(yearId);

    // Guard Khusus Admin: Seluruh data CSV Keuangan hanya boleh diakses oleh Administrator
    const isKeuanganProtected = isProtectedKeuanganRequest(type, targetUrl);
    if (isKeuanganProtected) {
      const session = verifyServerSession(request);
      if (!session || session.role !== 'admin') {
        return NextResponse.json(
          {
            success: false,
            error: 'Akses ditolak: Data keuangan hanya dapat diakses oleh Administrator.',
          },
          {
            status: 403,
            headers: {
              'Cache-Control': 'private, no-store, no-cache, must-revalidate',
            },
          }
        );
      }
    }

    let fetchUrl = targetUrl;
    if (!fetchUrl && type && yearLinks[type]) {
      fetchUrl = yearLinks[type].csvUrl;
      // Jika periode baru belum memiliki URL CSV untuk tipe ini, kembalikan respons kosong (BUKAN data 2026-2027)
      if (!fetchUrl) {
        return new Response('', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Cache-Control': isKeuanganProtected
              ? 'private, no-store, no-cache, must-revalidate, proxy-revalidate'
              : 'no-store, no-cache, must-revalidate, proxy-revalidate',
            'X-Academic-Year': yearId,
            'X-Period-Configured': 'false',
          },
        });
      }
    }

    if (!fetchUrl) {
      return NextResponse.json({ error: 'Parameter url atau type diperlukan' }, { status: 400 });
    }

    fetchUrl = fetchUrl.replace(/\/2PACx-/g, '/2PACX-');

    if (!fetchUrl.includes('docs.google.com') && !fetchUrl.includes('googleusercontent.com')) {
      return NextResponse.json({ error: 'URL harus dari docs.google.com' }, { status: 400 });
    }

    const separator = fetchUrl.includes('?') ? '&' : '?';
    const finalUrl = `${fetchUrl}${separator}_t=${Date.now()}`;

    const res = await fetch(finalUrl, {
      cache: 'no-store',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/csv,text/plain,*/*',
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Google Sheets error (Status ${res.status}): ${res.statusText}` },
        { status: res.status }
      );
    }

    const csvData = await res.text();

    const responseHeaders = {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': isKeuanganProtected
        ? 'private, no-store, no-cache, must-revalidate, proxy-revalidate'
        : 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'X-Academic-Year': yearId,
      'X-Period-Configured': 'true',
    };

    if (!isKeuanganProtected) {
      responseHeaders['Access-Control-Allow-Origin'] = '*';
    }

    return new Response(csvData, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err) {
    if (err?.digest?.startsWith('NEXT_PRERENDER_')) {
      throw err;
    }
    console.error('API /api/sheets GET error:', err);
    return NextResponse.json(
      { error: `Gagal mengambil CSV: ${err.message}` },
      { status: 500 }
    );
  }
}

/**
 * POST Handler: Tulis Balik Agenda Bahtsul Masail ke Google Sheets dengan Isolasi Tahun Ajaran
 */
export async function POST(request) {
  try {
    // 1. Proteksi CSRF / Same-Origin
    if (!validateSameOrigin(request)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Akses ditolak: Permintaan lintas asal (Cross-Origin) tidak diizinkan.',
        },
        { status: 403 }
      );
    }

    // 2. Guard Hak Akses Administrator di Server
    const session = verifyServerSession(request);
    if (!session || session.role !== 'admin') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Akses ditolak: Hanya Administrator yang berwenang memperbarui data ke Google Sheets.',
        },
        { status: 403 }
      );
    }

    // 3. Baca dan validasi format payload JSON
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Payload permintaan bukan JSON yang valid.' },
        { status: 400 }
      );
    }

    const { action, event } = body || {};

    // 4. Guard Aksi: Hanya 'syncBahsuEvent' yang diizinkan untuk mutasi data agenda.
    if (action !== 'syncBahsuEvent' && !event) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Fitur pengeditan biodata santri dinonaktifkan. Data biodata santri pada Google Sheets bersifat tetap (read-only) dan tidak dapat diubah melalui website.',
        },
        { status: 403 }
      );
    }

    // 5. VALIDASI KETAT TAHUN AJARAN DI SISI SERVER (WAJIB DISERTAKAN & VALID)
    const rawAcademicYear = body?.tahunAjaran || event?.tahunAjaran || '';
    const normalizedYear = normalizeAcademicYearId(rawAcademicYear);

    if (!normalizedYear || !isValidAcademicYearId(normalizedYear)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Identitas Tahun Ajaran wajib disertakan dan harus valid (mis. "2026-2027" atau "2027-2028"). Penyimpanan dibatalkan demi keamanan data.',
        },
        { status: 400 }
      );
    }

    const yearMeta = getAcademicYear(normalizedYear);

    // 6. Validasi & Sanitasi Input Payload (Cegah Formula Injection)
    const eventData = event || {};
    const rawAcara = String(eventData.newAcara || eventData.acara || '').trim();
    const rawTanggal = String(eventData.newTanggal || eventData.tanggal || '').trim();
    const rawDelegasi = String(eventData.delegasi || '').trim();
    const rawKeterangan = String(eventData.keterangan || 'SUDAH').trim();
    const rawOldAcara = String(eventData.oldAcara || '').trim();
    const rawOldTanggal = String(eventData.oldTanggal || '').trim();
    const mode = eventData.mode === 'create' ? 'create' : 'edit';
    const rowNumber = Number.isInteger(Number(eventData.rowNumber))
      ? Number(eventData.rowNumber)
      : null;
    const rawNo =
      eventData.no !== undefined && eventData.no !== null ? String(eventData.no).trim() : '';

    if (!rawAcara) {
      return NextResponse.json(
        { success: false, error: 'Nama agenda Bahtsul Masail (acara) wajib diisi.' },
        { status: 400 }
      );
    }

    if (!rawTanggal) {
      return NextResponse.json(
        { success: false, error: 'Tanggal pelaksanaan kegiatan Bahtsul Masail wajib diisi.' },
        { status: 400 }
      );
    }

    const newAcara = sanitizeSpreadsheetCell(rawAcara.slice(0, 500));
    const newTanggal = sanitizeSpreadsheetCell(rawTanggal.slice(0, 100));
    const delegasi = sanitizeSpreadsheetCell(rawDelegasi.slice(0, 3000));
    const keterangan = sanitizeSpreadsheetCell(rawKeterangan.slice(0, 100));
    const oldAcara = sanitizeSpreadsheetCell(rawOldAcara.slice(0, 500));
    const oldTanggal = sanitizeSpreadsheetCell(rawOldTanggal.slice(0, 100));
    const no = sanitizeSpreadsheetCell(rawNo.slice(0, 50));

    const matchedMemberIds = Array.isArray(eventData.matchedMemberIds)
      ? eventData.matchedMemberIds
          .map((id) => sanitizeSpreadsheetCell(String(id).trim().toUpperCase()))
          .filter(Boolean)
          .slice(0, 100)
      : [];

    const selectedStudents = Array.isArray(eventData.selectedStudents)
      ? eventData.selectedStudents
          .map((s) => ({
            id: sanitizeSpreadsheetCell(String(s.id || '').trim().toUpperCase()),
            noOriginal: Number.isInteger(Number(s.noOriginal)) ? Number(s.noOriginal) : null,
            nama: sanitizeSpreadsheetCell(String(s.nama || '').trim().slice(0, 200)),
            kelas: sanitizeSpreadsheetCell(String(s.kelas || '').trim().slice(0, 100)),
          }))
          .filter((s) => s.nama || s.id)
          .slice(0, 50)
      : [];

    // 7. Resolve Konfigurasi Apps Script sesuai Tahun Ajaran
    const { scriptUrl, secretToken, isDedicatedPeriodScript } =
      resolveScriptConfigForYear(normalizedYear);

    if (!scriptUrl || typeof scriptUrl !== 'string' || scriptUrl.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Variabel lingkungan GOOGLE_SHEETS_SCRIPT_URL belum diatur di server Vercel / .env.local.',
        },
        { status: 503 }
      );
    }

    // 8. GUARD ANTI-KEBOCORAN PERIODE BARU:
    // Jika menulis ke periode non-default (mis. 2027-2028) menggunakan Apps Script bersama,
    // pastikan Apps Script yang ter-deploy sudah mendukung Multi-Year v3.0.0+!
    // Jika masih v2.1.0, TOLAK penyimpanan agar data 2027-2028 TIDAK masuk ke 2026-2027!
    if (normalizedYear !== DEFAULT_ACADEMIC_YEAR_ID && !isDedicatedPeriodScript) {
      const cap = await checkScriptMultiYearCapability(scriptUrl);
      if (!cap.multiYear) {
        return NextResponse.json(
          {
            success: false,
            error: `Penyimpanan untuk ${yearMeta.fullLabel} diblokir demi keamanan data 2026–2027: Google Apps Script yang ter-deploy (${cap.version || 'versi lama'}) belum mendukung pemisahan Multi Tahun Ajaran. Silakan deploy google-apps-script/Code.js versi 3.0.0+ atau konfigurasikan GOOGLE_SHEETS_SCRIPT_URL_${normalizedYear.replace(/-/g, '_')}.`,
            requiresAppsScriptUpgrade: true,
            tahunAjaran: normalizedYear,
          },
          { status: 409 }
        );
      }
    }

    const trimmedToken = (secretToken || DEFAULT_SHEETS_SECRET_TOKEN).trim();

    const appsScriptPayload = {
      action: 'syncBahsuEvent',
      token: trimmedToken,
      tahunAjaran: normalizedYear,
      event: {
        tahunAjaran: normalizedYear,
        mode,
        rowNumber,
        no,
        newAcara,
        newTanggal,
        delegasi,
        keterangan,
        oldAcara,
        oldTanggal,
        matchedMemberIds,
        selectedStudents,
      },
    };

    const scriptUrlWithToken = `${scriptUrl}${scriptUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(trimmedToken)}`;

    let appsScriptRes;
    try {
      appsScriptRes = await fetch(scriptUrlWithToken, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Security-Token': trimmedToken,
          'X-Academic-Year': normalizedYear,
        },
        body: JSON.stringify(appsScriptPayload),
        signal: AbortSignal.timeout(25000),
      });
    } catch (fetchErr) {
      console.error('[API /api/sheets POST] Network/Timeout error to Google Apps Script:', fetchErr);
      if (fetchErr.name === 'TimeoutError' || fetchErr.name === 'AbortError') {
        return NextResponse.json(
          {
            success: false,
            error:
              'Koneksi ke Google Sheets mengalami batas waktu (timeout). Silakan periksa jaringan dan coba kembali.',
          },
          { status: 504 }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: `Gagal menghubungi endpoint Google Apps Script: ${fetchErr.message}`,
        },
        { status: 502 }
      );
    }

    let responseData;
    const resText = await appsScriptRes.text();
    try {
      responseData = JSON.parse(resText);
    } catch {
      const titleMatch = resText.match(/<title>(.*?)<\/title>/i);
      const cleanSnippet = resText
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 250);
      console.error('[API /api/sheets POST] Non-JSON response from Google Apps Script:', resText);
      return NextResponse.json(
        {
          success: false,
          error: `Respons dari Google Apps Script bukan JSON (${titleMatch ? titleMatch[1] : 'Non-JSON'}): ${cleanSnippet}`,
        },
        { status: 502 }
      );
    }

    if (!appsScriptRes.ok || !responseData.success) {
      let errorMsg =
        responseData.error || responseData.message || 'Gagal menyimpan pembaruan ke Google Sheets.';
      if (appsScriptRes.status === 401 || responseData.statusCode === 401) {
        errorMsg =
          'Otorisasi Google Sheets ditolak: Token autentikasi tidak sesuai. Pastikan SHEETS_API_SECRET_TOKEN terkonfigurasi dengan benar.';
      }
      return NextResponse.json(
        {
          success: false,
          error: errorMsg,
        },
        { status: responseData.statusCode || appsScriptRes.status || 400 }
      );
    }

    // Invalidate Next.js server cache & 'use cache' tags for related pages
    try {
      revalidateTag('waka-mutations', { expire: 0 });
      revalidatePath('/anggota');
      revalidatePath('/bahsu');
      revalidatePath('/waka-iii');
      revalidatePath('/kalender-mmd');
      revalidatePath('/kalender');
      revalidatePath('/database-santri');
    } catch (revalErr) {
      console.warn('[API /api/sheets POST] revalidatePath warning:', revalErr);
    }

    return NextResponse.json({
      success: true,
      tahunAjaran: normalizedYear,
      message:
        responseData.message ||
        `Perubahan periode ${yearMeta.name} berhasil disimpan ke Google Sheets.`,
      data: responseData.data || null,
      isPartial: Boolean(responseData.data?.isPartial),
    });
  } catch (error) {
    console.error('[API /api/sheets POST] Unhandled server error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Terjadi kesalahan sistem saat memproses pembaruan agenda.',
      },
      { status: 500 }
    );
  }
}
