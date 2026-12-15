import { cacheLife, cacheTag } from 'next/cache';
import { getWaka1Data } from './fetchWaka1';
import { getWaka2Absensi } from './fetchWaka2';
import { getDatabaseSantriData } from './fetchDatabaseSantri';
import { getInitialServerData } from './serverFetch';
import {
  getAnggotaServerData,
  getBahsuServerData,
  getKalenderServerData,
} from './sheets';
import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears';

/**
 * ==============================================================================
 * NEXT.JS 16 CACHE COMPONENTS LAYER ('use cache' + cacheLife + cacheTag)
 * ==============================================================================
 * - Mempercepat navigasi & TTFB dari detik-an menjadi instan (< 150ms saat warm)
 *   untuk seluruh halaman publik (WAKA I, WAKA II, WAKA III, Anggota, Bahsu,
 *   Kalender MMD, dan Database Santri).
 * - Seluruh entri di-tag dengan 'waka-mutations' sehingga setiap kali Admin
 *   menyimpan perubahan via /api/waka-mutations atau /api/sheets, cache langsung
 *   di-invalidasi secara instan (revalidateTag('waka-mutations', { expire: 0 })).
 * - Data Keuangan (khusus Admin) TIDAK pernah di-cache di sini.
 */

const PUBLIC_CACHE_PROFILE = {
  stale: 60,
  revalidate: 120,
  expire: 3600,
};

export async function getCachedWaka1Data(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka1', `waka1:${yearId}`);
  return getWaka1Data({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedWaka2Absensi(programSlug, tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka2', `waka2:${programSlug}:${yearId}`);
  return getWaka2Absensi(programSlug, { tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedDatabaseSantriData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'database-santri', `database-santri:${yearId}`);
  return getDatabaseSantriData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedInitialServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka3', `waka3:${yearId}`);
  return getInitialServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedAnggotaServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'anggota', `anggota:${yearId}`);
  return getAnggotaServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedBahsuServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'bahsu', `bahsu:${yearId}`);
  return getBahsuServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedKalenderServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'kalender', `kalender:${yearId}`);
  return getKalenderServerData({ tahunAjaran: yearId, revalidate: 120 });
}

const ID_MONTH_MAP = {
  januari: 0,
  jan: 0,
  februari: 1,
  feb: 1,
  maret: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  juni: 5,
  jun: 5,
  juli: 6,
  jul: 6,
  agustus: 7,
  agu: 7,
  agust: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  november: 10,
  nov: 10,
  desember: 11,
  des: 11,
};

function parseMasehiFromTanggalLengkap(tanggalLengkap) {
  if (!tanggalLengkap) return null;
  const masehiPart = String(tanggalLengkap).split('/')[0]?.trim() || '';
  const match = masehiPart.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!match) return null;
  const day = Number.parseInt(match[1], 10);
  const monthIdx = ID_MONTH_MAP[match[2].toLowerCase()];
  const year = Number.parseInt(match[3], 10);
  if (!Number.isFinite(day) || monthIdx === undefined || !Number.isFinite(year)) return null;
  return new Date(year, monthIdx, day).getTime();
}

function normalizeHijriKey(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.includes('syawal') || lower.includes('syawwal')) return 'syawal';
  if (lower.includes('dzulq') || lower.includes('zulq')) return 'dzulqodah';
  if (lower.includes('dzulh') || lower.includes('zulh')) return 'dzulhijjah';
  if (lower.includes('muhar')) return 'muharram';
  if (lower.includes('shaf') || lower.includes('safar') || lower.includes('shof') || lower.includes('sofar')) return 'shafar';
  if (lower.includes('rabi') || lower.includes('robi')) {
    if (lower.includes('akhir') || lower.includes('tsani')) return 'rabiul_akhir';
    return 'rabiul_awal';
  }
  if (lower.includes('jumad') || lower.startsWith('j.')) {
    if (lower.includes('akhir') || lower.includes('tsani')) return 'jumadal_akhir';
    return 'jumadal_ula';
  }
  if (lower.includes('rajab')) return 'rajab';
  if (lower.includes('syab') || lower.includes("sya'b")) return 'syaban';
  if (lower.includes('ramad')) return 'ramadhan';
  return lower.replace(/[^a-z0-9]/g, '');
}

function shortenMonthLabel(name) {
  const key = normalizeHijriKey(name);
  const map = {
    syawal: 'Syw',
    dzulqodah: 'Dzq',
    dzulhijjah: 'Dzh',
    muharram: 'Muh',
    shafar: 'Shf',
    rabiul_awal: 'R.Aw',
    rabiul_akhir: 'R.Ts',
    jumadal_ula: 'J.Ul',
    jumadal_akhir: 'J.Ak',
    rajab: 'Rjb',
    syaban: 'Syb',
    ramadhan: 'Rmd',
  };
  return map[key] || String(name || '-').trim().slice(0, 4);
}

function compactWaka2Program(raw, fallbackId, fallbackName) {
  if (!raw) {
    return {
      id: fallbackId,
      name: fallbackName,
      totalSantri: 0,
      totalBulanTercatat: 0,
      persenNum: 0,
      persenText: '0%',
      isEmpty: true,
      months: [],
    };
  }
  const months = (raw.monthlyAggregates || []).map((m) => ({
    id: m.monthId,
    hijriKey: normalizeHijriKey(m.monthName),
    label: m.monthName,
    shortLabel: shortenMonthLabel(m.monthName),
    persen: typeof m.rasioKehadiranTotal === 'number' ? m.rasioKehadiranTotal : 0,
    hadir: m.totalHadirSemua || 0,
    kesempatan: m.totalKesempatanHadir || 0,
  }));
  const parsedPersen = Number.parseFloat(
    String(raw.summary?.persenKehadiranKeseluruhan || '0').replace('%', '')
  );
  const persenNum = Number.isFinite(parsedPersen) ? parsedPersen : 0;

  return {
    id: raw.programId || fallbackId,
    name: raw.programName || fallbackName,
    totalSantri: raw.summary?.totalSantri || 0,
    totalBulanTercatat: raw.summary?.totalBulanTercatat || months.length,
    persenNum,
    persenText: raw.summary?.persenKehadiranKeseluruhan || `${persenNum}%`,
    isEmpty: Boolean(raw.isEmptyPeriod || months.length === 0),
    months,
  };
}

function pickKalenderHighlights(allActivities = [], maxItems = 5) {
  if (!Array.isArray(allActivities) || allActivities.length === 0) return [];
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  const enriched = allActivities.map((item, idx) => ({
    ...item,
    _idx: idx,
    _ts: parseMasehiFromTanggalLengkap(item.tanggalLengkap),
  }));

  const upcoming = enriched.filter((it) => it._ts !== null && it._ts >= todayStart);
  const pool = upcoming.length > 0 ? upcoming : enriched.slice(-40).reverse();

  const chosen = [];
  const seenTitles = new Set();

  const pushItem = (item) => {
    const parts = String(item.tanggalLengkap || '').split('/');
    chosen.push({
      id: item.id,
      masehiDate: parts[0]?.trim() || item.tanggalLengkap || '-',
      hijriDate: parts[1]?.trim() || '',
      tanggalLengkap: item.tanggalLengkap || '-',
      hari: item.hari || '',
      waktu: item.waktu && item.waktu !== '-' ? item.waktu : '',
      kegiatan: item.kegiatan,
      kordinator: item.kordinator || 'MMD',
      isUpcoming: item._ts !== null && item._ts >= todayStart,
    });
  };

  for (const item of pool) {
    if (chosen.length >= maxItems) break;
    const normTitle = String(item.kegiatan || '').trim().toLowerCase();
    if (!normTitle || seenTitles.has(normTitle)) continue;
    seenTitles.add(normTitle);
    pushItem(item);
  }

  if (chosen.length < maxItems) {
    const chosenIds = new Set(chosen.map((c) => c.id));
    for (const item of pool) {
      if (chosen.length >= maxItems) break;
      if (chosenIds.has(item.id)) continue;
      pushItem(item);
    }
  }

  return chosen;
}

function pickBahsuHighlights(events = [], maxItems = 4) {
  if (!Array.isArray(events) || events.length === 0) return [];
  const upcoming = events.filter((e) => e.statusKeberangkatan === 'BELUM_BERANGKAT');
  const recentDone = events
    .filter((e) => e.statusKeberangkatan !== 'BELUM_BERANGKAT')
    .slice()
    .reverse();

  return [...upcoming, ...recentDone].slice(0, maxItems).map((e, idx) => ({
    id: e.id || `bm-${idx}`,
    acara: e.acara || 'Forum Bahtsul Masail',
    tanggal: e.tanggal || 'Menunggu Jadwal',
    statusKeberangkatan: e.statusKeberangkatan || 'SUDAH_BERANGKAT',
    keterangan: e.keterangan || '',
    delegasiCount: Array.isArray(e.delegasi) ? e.delegasi.length : 0,
  }));
}

/**
 * Loader ringkasan khusus Dashboard HOME Finova (~4 KB payload publik, TANPA data Keuangan
 * dan TANPA array santriList penuh). Di-cache penuh dan di-invalidasi via tag 'waka-mutations'.
 */
export async function getCachedHomeDashboardData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'home', `home:${yearId}`);

  const [dbData, waka1Data, w2AliyahRaw, w2TsanawiyahRaw, w2MubahitsinRaw, kalenderData, bahsuData] =
    await Promise.all([
      getCachedDatabaseSantriData(yearId).catch(() => null),
      getCachedWaka1Data(yearId).catch(() => null),
      getCachedWaka2Absensi('aliyah', yearId).catch(() => null),
      getCachedWaka2Absensi('tsanawiyah', yearId).catch(() => null),
      getCachedWaka2Absensi('mubahitsin', yearId).catch(() => null),
      getCachedKalenderServerData(yearId).catch(() => null),
      getCachedBahsuServerData(yearId).catch(() => null),
    ]);

  const dbSummary = dbData?.summary || {};
  const totalSantri = dbSummary.totalSantri || 0;
  const totalBebasTakziran = waka1Data?.summary?.totalBebasTakziran ?? dbSummary.totalBebasTakziran ?? 0;
  const totalPernahTakziran = waka1Data?.summary?.totalKenaTakziran ?? dbSummary.totalPernahTakziran ?? 0;
  const totalWaka1Terdaftar = waka1Data?.summary?.totalSiswa ?? (totalBebasTakziran + totalPernahTakziran);

  const bebasPersen =
    totalWaka1Terdaftar > 0
      ? Math.round((totalBebasTakziran / totalWaka1Terdaftar) * 1000) / 10
      : null;
  const takzirPersen =
    totalWaka1Terdaftar > 0
      ? Math.round((totalPernahTakziran / totalWaka1Terdaftar) * 1000) / 10
      : null;

  const w2Aliyah = compactWaka2Program(w2AliyahRaw, 'aliyah', 'Tafaqquh Aliyah');
  const w2Tsanawiyah = compactWaka2Program(w2TsanawiyahRaw, 'tsanawiyah', 'Tafaqquh Tsanawiyah');
  const w2Mubahitsin = compactWaka2Program(w2MubahitsinRaw, 'mubahitsin', 'Tarbiyatul Mubahitsin');

  // Gabungkan rasio hadir WAKA II gabungan per bulan Hijriah
  const w2ByHijri = new Map();
  for (const prog of [w2Aliyah, w2Tsanawiyah, w2Mubahitsin]) {
    for (const m of prog.months) {
      if (!w2ByHijri.has(m.hijriKey)) {
        w2ByHijri.set(m.hijriKey, { hadir: 0, kesempatan: 0, label: m.label });
      }
      const acc = w2ByHijri.get(m.hijriKey);
      acc.hadir += m.hadir;
      acc.kesempatan += m.kesempatan;
    }
  }

  // Serial bulan gabungan untuk grafik dual-line Finova (% Tertib WAKA I vs % Hadir WAKA II)
  const monthlyComparison = [];
  const seenKeys = new Set();

  for (const b of waka1Data?.bulanList || []) {
    const key = normalizeHijriKey(b.name);
    seenKeys.add(key);
    const kena = waka1Data?.monthlyCounts?.[b.id] || 0;
    const tertibPct =
      totalWaka1Terdaftar > 0
        ? Math.round(((totalWaka1Terdaftar - kena) / totalWaka1Terdaftar) * 1000) / 10
        : null;
    const w2Acc = w2ByHijri.get(key);
    const hadirPct =
      w2Acc && w2Acc.kesempatan > 0
        ? Math.round((w2Acc.hadir / w2Acc.kesempatan) * 1000) / 10
        : null;

    monthlyComparison.push({
      key,
      label: b.name,
      shortLabel: shortenMonthLabel(b.name),
      tertibPct,
      hadirPct,
      kenaCount: kena,
    });
  }

  // Tambahkan bulan yang hanya ada di WAKA II jika belum masuk dari WAKA I
  for (const [key, acc] of w2ByHijri.entries()) {
    if (seenKeys.has(key) || acc.kesempatan <= 0) continue;
    monthlyComparison.push({
      key,
      label: acc.label,
      shortLabel: shortenMonthLabel(acc.label),
      tertibPct: null,
      hadirPct: Math.round((acc.hadir / acc.kesempatan) * 1000) / 10,
      kenaCount: 0,
    });
  }

  // Urutkan kronologis tahun ajaran Hijriah (Syawwal -> Ramadhan) agar J. Ula tampil sebelum J. Akhir
  const HIJRI_ACADEMIC_ORDER = {
    syawal: 0,
    dzulqodah: 1,
    dzulhijjah: 2,
    muharram: 3,
    shafar: 4,
    rabiul_awal: 5,
    rabiul_akhir: 6,
    jumadal_ula: 7,
    jumadal_akhir: 8,
    rajab: 9,
    syaban: 10,
    ramadhan: 11,
  };
  monthlyComparison.sort((a, b) => {
    const oa = HIJRI_ACADEMIC_ORDER[a.key] ?? 99;
    const ob = HIJRI_ACADEMIC_ORDER[b.key] ?? 99;
    return oa - ob;
  });

  const angkatanStats = (dbData?.angkatanList || []).map((ag) => ({
    id: ag.id,
    label: ag.label,
    jenjang: ag.jenjang,
    count: ag.count || 0,
    isEmptyIntake: Boolean(ag.isEmptyIntake),
  }));

  const jenjangTotals = { MTs: 0, MI: 0, MA: 0 };
  for (const ag of angkatanStats) {
    if (ag.jenjang === 'MTs') jenjangTotals.MTs += ag.count;
    else if (ag.jenjang === 'MA') jenjangTotals.MA += ag.count;
    else jenjangTotals.MI += ag.count;
  }

  const kalenderPayload = kalenderData?.data || kalenderData || {};
  const bahsuPayload = bahsuData?.data || bahsuData || {};

  return {
    tahunAjaran: yearId,
    santriSummary: {
      totalSantri,
      totalAngkatan: angkatanStats.length,
      activeAngkatanCount: angkatanStats.filter((a) => a.count > 0).length,
      totalTerdaftarWaka2: dbSummary.totalTerdaftarWaka2 || 0,
      totalAnggotaLbm: dbSummary.totalAnggotaLbm || 0,
      totalPernahBahtsu: dbSummary.totalPernahBahtsu || 0,
      totalBebasTakziran,
      totalPernahTakziran,
      totalWaka1Terdaftar,
      bebasPersen,
      takzirPersen,
      promotionInfo: dbData?.promotionInfo || null,
    },
    jenjangBreakdown: [
      { id: 'MTs', label: 'MTs (1–3)', count: jenjangTotals.MTs, color: '#1E635D' },
      { id: 'MI', label: 'MI / MIS', count: jenjangTotals.MI, color: '#2D8A57' },
      { id: 'MA', label: 'MA (1–3)', count: jenjangTotals.MA, color: '#C69C45' },
    ],
    angkatanStats,
    monthlyComparison,
    waka2Programs: [w2Aliyah, w2Tsanawiyah, w2Mubahitsin],
    kalenderHighlights: {
      totalKegiatan: kalenderPayload.totalKegiatan || 0,
      upcomingItems: pickKalenderHighlights(kalenderPayload.allActivities || [], 5),
    },
    bahsuHighlights: {
      totalAgenda: bahsuPayload.totalAgenda || 0,
      recentEvents: pickBahsuHighlights(bahsuPayload.events || [], 4),
    },
  };
}
