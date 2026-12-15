/**
 * ==============================================================================
 * AGGREGATOR TERPADU: DATABASE SANTRI MMD DARUSSALAMAH (MULTI TAHUN AJARAN)
 * ==============================================================================
 * Menggabungkan data secara READ-ONLY (tanpa mengubah atau mengganggu modul lain):
 * 1. WAKA I  : Data induk santri (MI, MTs, MA), kelas, domisili, & riwayat takziran musyawaroh.
 * 2. WAKA II : Keanggotaan & presensi Tafaqquh Aliyah, Tafaqquh Tsanawiyah, Tarbiyatul Mubahitsin.
 * 3. WAKA III: Keanggotaan Lajnah Bahtsul Masail (LBM), biodata, status perkembangan, & riwayat Bahtsul Masail.
 *
 * Setiap santri dikelompokkan berdasarkan Angkatan (mis. 5 MI, 6 MI, MIS/SP, 1 MTs, 2 MTs, 3 MTs, 1 MA, 2 MA, 3 MA).
 */

import { getWaka1Data } from './fetchWaka1.js';
import { getWaka2Absensi } from './fetchWaka2.js';
import { getAnggotaData, getBahsuData } from './fetchCSV.js';
import { getDataLinksForYear } from './dataLinks.js';
import {
  DEFAULT_ACADEMIC_YEAR_ID,
  resolveAcademicYearId,
} from './academicYears.js';
import { attachBiodataToSantriRecords } from './matchSantriBiodata.js';

const ANGKATAN_ORDER = [
  '1_MI',
  '2_MI',
  '3_MI',
  '4_MI',
  '5_MI',
  '6_MI',
  'MIS_SP',
  '1_MTs',
  '2_MTs',
  '3_MTs',
  '1_MA',
  '2_MA',
  '3_MA',
  'LAINNYA',
];

const STANDARD_ANGKATAN_CATALOG = [
  { id: '5_MI', label: '5 MI', jenjang: 'MI', levelNum: 5 },
  { id: '6_MI', label: '6 MI', jenjang: 'MI', levelNum: 6 },
  { id: 'MIS_SP', label: 'MIS / SP', jenjang: 'MI', levelNum: 7 },
  { id: '1_MTs', label: '1 MTs', jenjang: 'MTs', levelNum: 1 },
  { id: '2_MTs', label: '2 MTs', jenjang: 'MTs', levelNum: 2 },
  { id: '3_MTs', label: '3 MTs', jenjang: 'MTs', levelNum: 3 },
  { id: '1_MA', label: '1 MA', jenjang: 'MA', levelNum: 1 },
  { id: '2_MA', label: '2 MA', jenjang: 'MA', levelNum: 2 },
  { id: '3_MA', label: '3 MA', jenjang: 'MA', levelNum: 3 },
];

const ANGKATAN_BY_ID = Object.fromEntries(STANDARD_ANGKATAN_CATALOG.map((a) => [a.id, a]));

// Aturan Kenaikan Kelas Tahunan (mis. 2026-2027 -> 2027-2028):
// - 3 MA lulus / dihapus dari angkatan aktif tahun berikutnya
// - 2 MA -> 3 MA, 1 MA -> 2 MA, 3 MTs -> 1 MA, 2 MTs -> 3 MTs, 1 MTs -> 2 MTs, 6 MI -> 1 MTs
// - 5 MI & MIS / SP bergabung naik ke 6 MI
// - 5 MI & MIS / SP pada tahun ajaran baru dibiarkan kosong terlebih dahulu untuk santri baru
const PROMOTION_NEXT_MAP = {
  '5_MI': '6_MI',
  MIS_SP: '6_MI',
  '6_MI': '1_MTs',
  '1_MTs': '2_MTs',
  '2_MTs': '3_MTs',
  '3_MTs': '1_MA',
  '1_MA': '2_MA',
  '2_MA': '3_MA',
  '3_MA': null,
};

const EMPTY_INTAKE_IDS = new Set(['5_MI', 'MIS_SP']);

function getPromotionSteps(yearId) {
  const mTarget = String(yearId || '').match(/^(\d{4})/);
  const mBase = String(DEFAULT_ACADEMIC_YEAR_ID || '').match(/^(\d{4})/);
  if (!mTarget || !mBase) return 0;
  return Math.max(0, Number(mTarget[1]) - Number(mBase[1]));
}

function advanceAngkatanId(angkatanId, steps) {
  let curr = angkatanId;
  for (let i = 0; i < steps; i++) {
    if (!curr || !Object.prototype.hasOwnProperty.call(PROMOTION_NEXT_MAP, curr)) {
      return null;
    }
    curr = PROMOTION_NEXT_MAP[curr];
    if (!curr) return null; // Lulus (3 MA -> dihapus)
  }
  return curr;
}

const GENERIC_PREFIX_TOKENS = new Set(['muhammad', 'ahmad', 'abdul']);

/**
 * Normalisasi fonetik ringan untuk ejaan nama Arab-Indonesia di pesantren
 * (mis. Sabiqun Nasih <-> Sabiqun Nasich, Abdulloh <-> Abdullah, Makhasi <-> Mahasi)
 */
function normalizePhonetic(word) {
  return String(word || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/kh/g, 'h')
    .replace(/ch/g, 'h')
    .replace(/sy/g, 's')
    .replace(/sh/g, 's')
    .replace(/ts/g, 's')
    .replace(/dz/g, 'z')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/ph/g, 'f')
    .replace(/oe/g, 'u')
    .replace(/oo/g, 'u')
    .replace(/([a-z])\1+/g, '$1');
}

function canonicalToken(raw) {
  const clean = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!clean) return '';
  if (/^(m|moh|muh|moch|mohammad|mohamad|muhamad|muhammad)$/.test(clean)) {
    return 'muhammad';
  }
  if (/^(a|ahm|ach|akhmad|achmad|ahmad)$/.test(clean)) {
    return 'ahmad';
  }
  if (/^(abd|abdul)$/.test(clean)) {
    return 'abdul';
  }
  return normalizePhonetic(clean);
}

function tokenizeName(rawName) {
  return String(rawName || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[.,\-_/()]+/g, ' ')
    .split(/\s+/)
    .map(canonicalToken)
    .filter(Boolean);
}

function normalizedFullKey(rawName) {
  return tokenizeName(rawName).join(' ');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 2) return 3;

  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function tokensCompatible(t1, t2) {
  if (!t1 || !t2) return false;
  if (t1 === t2) return true;
  // Inisial 1 huruf cocok dengan awalan token panjang (mis. "h" <-> "hasan", "t" <-> "tazkiya")
  if (t1.length === 1 && t2.length >= 2 && t2.startsWith(t1)) return true;
  if (t2.length === 1 && t1.length >= 2 && t1.startsWith(t2)) return true;
  // Prefiks potong (mis. "aufilan" <-> "aufilana")
  if (t1.length >= 5 && t2.length >= 5 && (t1.startsWith(t2) || t2.startsWith(t1))) {
    return true;
  }
  // Toleransi typo ringan (1 huruf untuk len >= 4, 2 huruf untuk len >= 7)
  const minLen = Math.min(t1.length, t2.length);
  if (minLen >= 4) {
    const dist = levenshtein(t1, t2);
    if (dist <= 1) return true;
    if (minLen >= 7 && dist <= 2) return true;
  }
  return false;
}

/**
 * Mengukur skor kecocokan dua nama santri (0..100).
 * Ketat terhadap nama awalan umum (Muhammad/Ahmad) agar tidak terjadi false positive.
 */
function scoreNameMatch(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;

  const keyA = tokensA.join(' ');
  const keyB = tokensB.join(' ');
  if (keyA === keyB) return 100;

  // Cek bentuk gabungan tanpa spasi untuk kata majemuk (mis. "lamyanam" <-> "lam yanam", "mahasimuda" <-> "makhasi muda")
  const distinctA = tokensA.filter((t) => !GENERIC_PREFIX_TOKENS.has(t));
  const distinctB = tokensB.filter((t) => !GENERIC_PREFIX_TOKENS.has(t));

  if (distinctA.length === 0 || distinctB.length === 0) return 0;

  const compactA = distinctA.join('');
  const compactB = distinctB.join('');
  if (
    compactA.length >= 6 &&
    compactB.length >= 6 &&
    (compactA === compactB || levenshtein(compactA, compactB) <= 2)
  ) {
    return 95;
  }

  // Pencocokan token distintif 1-to-1 (termasuk inisial & gabungan kata bersebelahan)
  const expandMerged = (arr) => {
    const out = [...arr];
    for (let i = 0; i < arr.length - 1; i++) {
      out.push(arr[i] + arr[i + 1]);
    }
    return out;
  };

  const poolA = expandMerged(distinctA);
  const poolB = expandMerged(distinctB);

  const shorter = distinctA.length <= distinctB.length ? distinctA : distinctB;
  const targetPool = distinctA.length <= distinctB.length ? poolB : poolA;

  let matchedFull = 0;
  let matchedInitial = 0;
  for (const tok of shorter) {
    const exactOrFuzzy = targetPool.some(
      (cand) => cand.length >= 2 && tok.length >= 2 && tokensCompatible(tok, cand)
    );
    if (exactOrFuzzy) {
      matchedFull += 1;
      continue;
    }
    const initMatch = targetPool.some(
      (cand) => (cand.length === 1 || tok.length === 1) && tokensCompatible(tok, cand)
    );
    if (initMatch) {
      matchedInitial += 1;
    }
  }

  const totalMatched = matchedFull + matchedInitial;
  const ratio = totalMatched / shorter.length;

  // Minimal 2 token distintif penuh cocok, ATAU 1 token penuh (>= 5 huruf) + minimal 1 inisial/token lain cocok & rasio >= 0.75
  if (matchedFull >= 2 && ratio >= 0.66) {
    return Math.round(70 + ratio * 25);
  }
  if (shorter.length === 2 && matchedFull === 1 && matchedInitial === 1) {
    // Pastikan token penuh cukup spesifik (>= 5 huruf) agar tidak bentrok nama singkat
    const longMatched = shorter.some(
      (tok) =>
        tok.length >= 5 &&
        targetPool.some((cand) => cand.length >= 5 && tokensCompatible(tok, cand))
    );
    if (longMatched) return 78;
  }
  if (shorter.length === 1 && matchedFull === 1 && shorter[0].length >= 6) {
    // Nama 1 kata distintif harus punya kecocokan awalan generik sama (sama-sama Muhammad/Ahmad atau keduanya tanpa awalan)
    const prefA = tokensA[0] && GENERIC_PREFIX_TOKENS.has(tokensA[0]) ? tokensA[0] : '';
    const prefB = tokensB[0] && GENERIC_PREFIX_TOKENS.has(tokensB[0]) ? tokensB[0] : '';
    if (prefA === prefB) return 82;
  }

  return 0;
}

/**
 * Mengurai Tingkat + Kelas mentah dari WAKA I / WAKA II / LBM menjadi Angkatan baku:
 * Contoh:
 * - ("MTs", "1 A") / "1 Tsanawiyah" / "1 MTS A,B" -> { id: '1_MTs', label: '1 MTs', jenjang: 'MTs', levelNum: 1 }
 * - ("MA", "3") / "3 ALIYAH" / "3 MA" -> { id: '3_MA', label: '3 MA', jenjang: 'MA', levelNum: 3 }
 * - ("MI", "6 D") / "6 MI D" -> { id: '6_MI', label: '6 MI', jenjang: 'MI', levelNum: 6 }
 * - ("MI", "MIS/SP") -> { id: 'MIS_SP', label: 'MIS / SP', jenjang: 'MI', levelNum: 7 }
 */
export function resolveAngkatanMeta(rawTingkat, rawKelas) {
  const combined = `${rawTingkat || ''} ${rawKelas || ''}`.trim().toUpperCase();

  if (/\bMIS\b|\bSP\b|MIS\/SP/.test(combined)) {
    return { id: 'MIS_SP', label: 'MIS / SP', jenjang: 'MI', levelNum: 7 };
  }

  let jenjang = '';
  if (/\bMA\b|ALIYAH/.test(combined)) jenjang = 'MA';
  else if (/\bMTS\b|TSANAWIYAH/.test(combined)) jenjang = 'MTs';
  else if (/\bMI\b|IBTIDAIYAH/.test(combined)) jenjang = 'MI';

  const numMatch = combined.match(/\b([1-6])\b/);
  const levelNum = numMatch ? parseInt(numMatch[1], 10) : null;

  if (jenjang && levelNum) {
    return {
      id: `${levelNum}_${jenjang}`,
      label: `${levelNum} ${jenjang}`,
      jenjang,
      levelNum,
    };
  }

  if (jenjang) {
    return {
      id: `LAIN_${jenjang}`,
      label: `${jenjang} Lainnya`,
      jenjang,
      levelNum: 99,
    };
  }

  return { id: 'LAINNYA', label: 'Lainnya', jenjang: 'LAINNYA', levelNum: 99 };
}

function findBestSantriMatch(targetName, targetAngkatanId, records, exactMap) {
  const exactKey = normalizedFullKey(targetName);
  if (exactKey && exactMap.has(exactKey)) {
    const candidates = exactMap.get(exactKey);
    if (candidates.length === 1) return candidates[0];
    const sameAngk = candidates.find((c) => c.angkatanId === targetAngkatanId);
    return sameAngk || candidates[0];
  }

  const targetTokens = tokenizeName(targetName);
  if (!targetTokens.length) return null;

  let bestRecord = null;
  let bestScore = 0;

  for (const rec of records) {
    // Untuk pencocokan fuzzy/inisial, utamakan angkatan yang sama agar akurat 100%
    const sameAngkatan =
      targetAngkatanId &&
      targetAngkatanId !== 'LAINNYA' &&
      rec.angkatanId === targetAngkatanId;

    const score = scoreNameMatch(targetTokens, rec._tokens);
    if (score === 0) continue;

    if (sameAngkatan) {
      if (score >= 74 && score > bestScore) {
        bestScore = score;
        bestRecord = rec;
      }
    } else if (score >= 92 && score > bestScore) {
      // Lintas angkatan hanya jika nama hampir 100% identik
      bestScore = score;
      bestRecord = rec;
    }
  }

  return bestRecord;
}

/**
 * Pengambilan data terpadu Database Santri di sisi server untuk Tahun Ajaran aktif.
 */
export async function getDatabaseSantriData(options = {}) {
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const revalidate = options.revalidate ?? 60;
  const links = getDataLinksForYear(yearId);
  const isDefaultPeriod = yearId === DEFAULT_ACADEMIC_YEAR_ID;
  const promotionSteps = getPromotionSteps(yearId);

  // 1. Ambil seluruh sumber data secara paralel & aman (tidak mengganggu modul asal)
  //    - Pada periode default (2026-2027), Anggota LBM ikut dimuat paralel untuk menghindari waterfall.
  //    - Pada periode proyeksi (2027-2028+), basis 2026-2027 dimuat paralel dan LBM non-lulus terbawa dari sana.
  const [w1Res, w2AliyahRes, w2TsanRes, w2MubRes, bahsuRes, basePeriodRes, lbmParallelRes] =
    await Promise.allSettled([
      getWaka1Data({ tahunAjaran: yearId, revalidate }),
      getWaka2Absensi('aliyah', { tahunAjaran: yearId, revalidate }),
      getWaka2Absensi('tsanawiyah', { tahunAjaran: yearId, revalidate }),
      getWaka2Absensi('mubahitsin', { tahunAjaran: yearId, revalidate }),
      getBahsuData(links.bahsu.csvUrl, {
        tahunAjaran: yearId,
        revalidate,
        usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
      }),
      promotionSteps > 0
        ? getDatabaseSantriData({ tahunAjaran: DEFAULT_ACADEMIC_YEAR_ID, revalidate })
        : Promise.resolve(null),
      isDefaultPeriod
        ? getAnggotaData(links.anggota.csvUrl, {
            tahunAjaran: yearId,
            revalidate,
            historyCsvUrl: links.anggota.historyCsvUrl,
            periodBahsuEvents: null,
          })
        : Promise.resolve(null),
    ]);

  const basePeriodData = basePeriodRes.status === 'fulfilled' ? basePeriodRes.value : null;

  const waka1 = w1Res.status === 'fulfilled' ? w1Res.value : null;
  const bahsu = bahsuRes.status === 'fulfilled' ? bahsuRes.value : null;
  const bahsuEvents = bahsu?.events || [];

  // Anggota LBM: pakai hasil paralel pada periode default; pada periode non-default tanpa promosi baru muat jika perlu
  let lbmData = lbmParallelRes.status === 'fulfilled' ? lbmParallelRes.value : null;
  if (!isDefaultPeriod && promotionSteps === 0) {
    try {
      lbmData = await getAnggotaData(links.anggota.csvUrl, {
        tahunAjaran: yearId,
        revalidate,
        historyCsvUrl: links.anggota.historyCsvUrl,
        periodBahsuEvents: bahsuEvents,
      });
    } catch (err) {
      console.warn('[DatabaseSantri] Gagal memuat Anggota LBM:', err?.message);
    }
  }

  const waka2Datasets = [
    { id: 'aliyah', name: 'Tafaqquh Aliyah', res: w2AliyahRes },
    { id: 'tsanawiyah', name: 'Tafaqquh Tsanawiyah', res: w2TsanRes },
    { id: 'mubahitsin', name: 'Tarbiyatul Mubahitsin', res: w2MubRes },
  ]
    .filter((d) => d.res.status === 'fulfilled' && d.res.value)
    .map((d) => ({ id: d.id, name: d.name, data: d.res.value }));

  const bulanListWaka1 = waka1?.bulanList || [];
  const records = [];
  const exactMap = new Map();

  const registerRecord = (rec) => {
    records.push(rec);
    const exactKey = normalizedFullKey(rec.nama);
    if (exactKey) {
      if (!exactMap.has(exactKey)) exactMap.set(exactKey, []);
      exactMap.get(exactKey).push(rec);
    }
  };

  // 2. Basis Utama: Seluruh Santri dari WAKA I (1.098 santri pada 2026-2027)
  const w1Students = waka1?.students || [];
  for (const s of w1Students) {
    const angk = resolveAngkatanMeta(s.tingkat, s.kelas);
    const riwayatTakziran = [];
    for (const b of bulanListWaka1) {
      if (s.takziranBulanan && s.takziranBulanan[b.id]) {
        const detail = s.takziranDetails?.[b.id] || null;
        riwayatTakziran.push({
          monthId: b.id,
          monthName: b.name,
          shortName: b.shortName || b.name,
          detail,
        });
      }
    }

    registerRecord({
      id: `w1_${s.studentKey || s.id}`,
      _tokens: tokenizeName(s.nama),
      nama: s.nama,
      tingkat: angk.jenjang,
      angkatanId: angk.id,
      angkatanLabel: angk.label,
      kelas: s.kelas || '-',
      kelasFull: `${s.tingkat} ${s.kelas}`.trim(),
      domisili: s.domisili && s.domisili !== '-' ? s.domisili : '-',
      sources: { waka1: true, waka2: false, lbm: false },
      waka1: {
        terdaftar: true,
        isBebasTakziran: Boolean(s.isBebasTakziran),
        isPerhatianKhusus: Boolean(s.isPerhatianKhusus),
        totalTakziran: Number(s.totalTakziran) || 0,
        riwayatTakziran,
      },
      waka2: {
        terdaftar: false,
        programs: [],
      },
      lbm: {
        terdaftar: false,
        memberId: null,
        perkembangan: null,
        ttl: '-',
        ayahIbu: '-',
        alamat: '-',
      },
      bahtsuList: [],
    });
  }

  // 2b. Kenaikan Kelas Otomatis untuk Tahun Ajaran Berikutnya (mis. 2027-2028):
  //     - 3 MA (2026-2027) lulus & dihapus
  //     - 2 MA -> 3 MA, 1 MA -> 2 MA, 3 MTs -> 1 MA, 2 MTs -> 3 MTs, 1 MTs -> 2 MTs, 6 MI -> 1 MTs, 5 MI & MIS/SP -> 6 MI
  //     - 5 MI & MIS / SP dibiarkan kosong untuk diisi santri baru tahun depan
  //     - Biodata & status master LBM (non-lulus) terbawa utuh; riwayat takziran, presensi WAKA II, & Bahsu dimulai bersih 0
  let promotionInfo = null;
  if (promotionSteps > 0 && basePeriodData?.santriList?.length > 0) {
    let graduatedCount = 0;
    let promotedCount = 0;
    // Hanya cocokkan terhadap santri LIVE yang sudah ada di WAKA I periode baru (jangan saling gabungkan santri proyeksi!)
    const liveRecordsSnapshot = records.length > 0 ? [...records] : [];
    const liveExactMap = new Map();
    for (const lr of liveRecordsSnapshot) {
      const k = normalizedFullKey(lr.nama);
      if (k) {
        if (!liveExactMap.has(k)) liveExactMap.set(k, []);
        liveExactMap.get(k).push(lr);
      }
    }

    for (const prev of basePeriodData.santriList) {
      const nextAngkatanId = advanceAngkatanId(prev.angkatanId, promotionSteps);
      if (!nextAngkatanId) {
        graduatedCount += 1;
        continue;
      }
      const nextMeta = ANGKATAN_BY_ID[nextAngkatanId];
      if (!nextMeta) continue;

      // Jika santri sudah ada di data LIVE WAKA I periode baru (saat kelak sudah diisi), cukup perkaya biodatanya tanpa duplikasi
      const existingInNewYear =
        liveRecordsSnapshot.length > 0
          ? findBestSantriMatch(prev.nama, nextMeta.id, liveRecordsSnapshot, liveExactMap)
          : null;
      if (existingInNewYear) {
        if (!existingInNewYear.biodata?.terdaftar && prev.biodata?.terdaftar) {
          existingInNewYear.biodata = prev.biodata;
        }
        if (!existingInNewYear.lbm?.terdaftar && prev.lbm?.terdaftar) {
          existingInNewYear.lbm = prev.lbm;
          existingInNewYear.sources.lbm = true;
        }
        existingInNewYear.asalAngkatanLabel = prev.angkatanLabel;
        existingInNewYear.asalKelasFull = prev.kelasFull;
        promotedCount += 1;
        continue;
      }

      promotedCount += 1;
      registerRecord({
        id: `promo_${yearId}_${prev.id}`,
        _tokens: tokenizeName(prev.nama),
        nama: prev.nama,
        tingkat: nextMeta.jenjang,
        angkatanId: nextMeta.id,
        angkatanLabel: nextMeta.label,
        kelas: nextMeta.label,
        kelasFull: `${nextMeta.label} (ex ${prev.kelasFull})`,
        domisili: prev.domisili || '-',
        isPromotedCohort: true,
        asalPeriode: DEFAULT_ACADEMIC_YEAR_ID,
        asalAngkatanLabel: prev.angkatanLabel,
        asalKelasFull: prev.kelasFull,
        sources: { waka1: false, waka2: false, lbm: Boolean(prev.lbm?.terdaftar) },
        biodata: prev.biodata || { terdaftar: false },
        waka1: {
          terdaftar: false,
          isBebasTakziran: true,
          isPerhatianKhusus: false,
          totalTakziran: 0,
          riwayatTakziran: [],
        },
        waka2: {
          terdaftar: false,
          programs: [],
        },
        lbm: prev.lbm?.terdaftar
          ? prev.lbm
          : {
              terdaftar: false,
              memberId: null,
              perkembangan: null,
              ttl: '-',
              ayahIbu: '-',
              alamat: '-',
            },
        bahtsuList: [],
      });
    }

    promotionInfo = {
      active: true,
      sourceYearId: DEFAULT_ACADEMIC_YEAR_ID,
      graduatedCount,
      promotedCount,
      emptyIntakeIds: Array.from(EMPTY_INTAKE_IDS),
      emptyIntakeLabels: ['5 MI', 'MIS / SP'],
    };
  }

  // 3. Gabungkan Data WAKA II (Tafaqquh Aliyah, Tsanawiyah, Tarbiyatul Mubahitsin + Presensi)
  for (const prog of waka2Datasets) {
    const members = prog.data?.members || [];
    const availMonths = prog.data?.availableMonths || [];

    for (const m of members) {
      const fallbackTingkat =
        prog.id === 'aliyah' ? 'MA' : prog.id === 'tsanawiyah' ? 'MTs' : 'MI';
      const angk = resolveAngkatanMeta(fallbackTingkat, m.kelas);

      const monthly = availMonths
        .map((mo) => {
          const rec = m.monthlyRecords?.[mo.id];
          if (!rec) return null;
          return {
            monthId: mo.id,
            monthName: rec.monthName || mo.name,
            pertemuanCount: rec.pertemuanCount || 0,
            hadir: rec.hadir || 0,
            sakit: rec.sakit || 0,
            izin: rec.izin || 0,
            alpa: rec.alpa || 0,
            persenHadir: rec.persenHadir ?? null,
            persenHadirText: rec.persenHadirText || '-',
            usbuCodes: Array.isArray(rec.usbu)
              ? rec.usbu.map((u) => (u && u.status ? String(u.status) : ''))
              : [],
          };
        })
        .filter(Boolean);

      const programEntry = {
        programId: prog.id,
        programName: prog.name,
        kelasProgram: m.kelas || '-',
        overall: m.overall || {
          totalPertemuanValid: 0,
          totalHadir: 0,
          totalSakit: 0,
          totalIzin: 0,
          totalAlpa: 0,
          persenHadir: null,
          persenHadirText: '-',
        },
        monthly,
      };

      const matched = findBestSantriMatch(m.nama, angk.id, records, exactMap);
      if (matched) {
        matched.sources.waka2 = true;
        matched.waka2.terdaftar = true;
        if (!matched.waka2.programs.some((p) => p.programId === prog.id)) {
          matched.waka2.programs.push(programEntry);
        }
        if ((!matched.domisili || matched.domisili === '-') && m.domisili && m.domisili !== '-') {
          matched.domisili = m.domisili;
        }
      } else {
        registerRecord({
          id: `w2_${prog.id}_${m.studentKey || m.no}`,
          _tokens: tokenizeName(m.nama),
          nama: m.nama,
          tingkat: angk.jenjang,
          angkatanId: angk.id,
          angkatanLabel: angk.label,
          kelas: m.kelas || '-',
          kelasFull: m.kelas || angk.label,
          domisili: m.domisili && m.domisili !== '-' ? m.domisili : '-',
          sources: { waka1: false, waka2: true, lbm: false },
          waka1: {
            terdaftar: false,
            isBebasTakziran: true,
            isPerhatianKhusus: false,
            totalTakziran: 0,
            riwayatTakziran: [],
          },
          waka2: {
            terdaftar: true,
            programs: [programEntry],
          },
          lbm: {
            terdaftar: false,
            memberId: null,
            perkembangan: null,
            ttl: '-',
            ayahIbu: '-',
            alamat: '-',
          },
          bahtsuList: [],
        });
      }
    }
  }

  // 4. Gabungkan Data Anggota LBM (WAKA III) — pada periode naik tingkat, anggota aktif non-lulus sudah terbawa otomatis
  const lbmMembers = lbmData?.anggota || [];
  const shouldRunLbmMerge = isDefaultPeriod || (promotionSteps === 0 && records.length > 0);

  if (shouldRunLbmMerge) {
    for (const a of lbmMembers) {
      const angk = resolveAngkatanMeta('', a.kelas);
      const lbmInfo = {
        terdaftar: true,
        memberId: a.id || null,
        perkembangan: a.perkembangan || 'Belum Ada Status',
        ttl: a.ttl || '-',
        ayahIbu: a.ayahIbu || '-',
        alamat: a.alamat || '-',
      };
      const lbmBahtsuItems = (a.bahtsuList || []).map((text) => ({
        title: String(text || '').trim(),
        tanggal: '',
        status: 'SUDAH',
        source: 'lbm',
      }));

      const matched = findBestSantriMatch(a.nama, angk.id, records, exactMap);
      if (matched) {
        matched.sources.lbm = true;
        matched.lbm = lbmInfo;
        // Gunakan nama lengkap dari master LBM jika nama WAKA I disingkat (berakhiran titik)
        if (matched.nama.trim().endsWith('.') && a.nama.length > matched.nama.length) {
          matched.nama = a.nama;
        }
        if ((!matched.domisili || matched.domisili === '-') && a.domisili && a.domisili !== '-') {
          matched.domisili = a.domisili;
        }
        for (const item of lbmBahtsuItems) {
          if (item.title && !matched.bahtsuList.some((b) => b.title.toLowerCase() === item.title.toLowerCase())) {
            matched.bahtsuList.push(item);
          }
        }
      } else if (isDefaultPeriod) {
        registerRecord({
          id: `lbm_${a.memberKey || a.id}`,
          _tokens: tokenizeName(a.nama),
          nama: a.nama,
          tingkat: angk.jenjang,
          angkatanId: angk.id,
          angkatanLabel: angk.label,
          kelas: a.kelas || '-',
          kelasFull: a.kelas || angk.label,
          domisili: a.domisili && a.domisili !== '-' ? a.domisili : '-',
          sources: { waka1: false, waka2: false, lbm: true },
          waka1: {
            terdaftar: false,
            isBebasTakziran: true,
            isPerhatianKhusus: false,
            totalTakziran: 0,
            riwayatTakziran: [],
          },
          waka2: {
            terdaftar: false,
            programs: [],
          },
          lbm: lbmInfo,
          bahtsuList: lbmBahtsuItems,
        });
      }
    }
  }

  // 5. Lengkapi Riwayat Bahtsul Masail dari Agenda Delegasi Bahsu periode aktif
  for (const evt of bahsuEvents) {
    const delegasiLines = Array.isArray(evt.delegasi) ? evt.delegasi : [];
    const evtTitle = String(evt.acara || '').trim();
    const evtTanggal = String(evt.tanggal || '').trim();
    const evtStatus = String(evt.keterangan || 'SUDAH').trim();
    if (!evtTitle) continue;

    for (const rawLine of delegasiLines) {
      const cleanedDelegate = String(rawLine || '')
        .replace(/^\d+[\.\)\-]\s*/, '')
        .replace(/\b(ust|ustadz|gus|kh|h|kyai|bpk|syaikh)\b\.?/gi, '')
        .trim();
      if (!cleanedDelegate || cleanedDelegate.length < 3) continue;

      const matched = findBestSantriMatch(cleanedDelegate, 'LAINNYA', records, exactMap);
      if (matched) {
        const evtKey = normalizePhonetic(evtTitle).replace(/\s+/g, '');
        const alreadyExists = matched.bahtsuList.some((b) => {
          const bKey = normalizePhonetic(b.title).replace(/\s+/g, '');
          return (
            bKey === evtKey ||
            (evtKey.length >= 10 && bKey.includes(evtKey.slice(0, 14))) ||
            (bKey.length >= 10 && evtKey.includes(bKey.slice(0, 14)))
          );
        });
        if (!alreadyExists) {
          matched.bahtsuList.push({
            title: evtTitle,
            tanggal: evtTanggal,
            status: evtStatus,
            source: 'bahsu',
          });
        }
      }
    }
  }

  // 5b. Tempelkan Biodata Lengkap Putra (TTL, Orang Tua, Alamat) untuk record yang belum memiliki biodata
  const recordsNeedingBio = records.filter((r) => !r.biodata?.terdaftar);
  if (recordsNeedingBio.length > 0) {
    attachBiodataToSantriRecords(recordsNeedingBio, { isDefaultPeriod });
  }

  // 6. Susun ringkasan Angkatan, Domisili & urutkan santri dengan rapi
  const angkatanMap = new Map();
  const domisiliSet = new Set();

  // Pada periode naik tingkat (mis. 2027-2028), pastikan seluruh 9 angkatan standar tampil
  // sehingga 5 MI dan MIS / SP terlihat jelas berstatus kosong (0 santri, siap diisi tahun depan).
  if (promotionSteps > 0) {
    for (const meta of STANDARD_ANGKATAN_CATALOG) {
      angkatanMap.set(meta.id, {
        id: meta.id,
        label: meta.label,
        jenjang: meta.jenjang,
        levelNum: meta.levelNum,
        count: 0,
        waka2Count: 0,
        lbmCount: 0,
        takzirCount: 0,
        bahtsuCount: 0,
        isEmptyIntake: EMPTY_INTAKE_IDS.has(meta.id),
      });
    }
  }

  for (const r of records) {
    if (r.domisili && r.domisili !== '-') domisiliSet.add(r.domisili);
    if (!angkatanMap.has(r.angkatanId)) {
      const meta = resolveAngkatanMeta(r.tingkat, r.angkatanLabel);
      angkatanMap.set(r.angkatanId, {
        id: r.angkatanId,
        label: r.angkatanLabel,
        jenjang: meta.jenjang,
        levelNum: meta.levelNum,
        count: 0,
        waka2Count: 0,
        lbmCount: 0,
        takzirCount: 0,
        bahtsuCount: 0,
      });
    }
    const ag = angkatanMap.get(r.angkatanId);
    ag.count += 1;
    if (r.waka2.terdaftar) ag.waka2Count += 1;
    if (r.lbm.terdaftar) ag.lbmCount += 1;
    if (r.waka1.totalTakziran > 0) ag.takzirCount += 1;
    if (r.bahtsuList.length > 0) ag.bahtsuCount += 1;
  }

  // Update flag isEmptyIntake jika kelak 5 MI / MIS sudah terisi di tahun depan
  for (const ag of angkatanMap.values()) {
    if (ag.count > 0) ag.isEmptyIntake = false;
  }

  const angkatanList = Array.from(angkatanMap.values()).sort((a, b) => {
    const idxA = ANGKATAN_ORDER.indexOf(a.id);
    const idxB = ANGKATAN_ORDER.indexOf(b.id);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.label.localeCompare(b.label, 'id', { numeric: true });
  });

  // Urutkan daftar santri: Angkatan -> Kelas -> Nama A-Z, lalu ringkas payload untuk RSC agar transfer cepat
  const santriList = records
    .sort((a, b) => {
      const idxA = ANGKATAN_ORDER.indexOf(a.angkatanId);
      const idxB = ANGKATAN_ORDER.indexOf(b.angkatanId);
      if (idxA !== idxB) return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      const cmpKelas = a.kelasFull.localeCompare(b.kelasFull, 'id', { numeric: true });
      if (cmpKelas !== 0) return cmpKelas;
      return a.nama.localeCompare(b.nama, 'id');
    })
    .map((rec) => {
      const slim = {
        id: rec.id,
        nama: rec.nama,
        tingkat: rec.tingkat,
        angkatanId: rec.angkatanId,
        angkatanLabel: rec.angkatanLabel,
        kelasFull: rec.kelasFull,
        domisili: rec.domisili,
        biodata: rec.biodata?.terdaftar ? rec.biodata : { terdaftar: false },
        waka1: rec.waka1.terdaftar
          ? {
              terdaftar: true,
              totalTakziran: rec.waka1.totalTakziran,
              ...(rec.waka1.totalTakziran > 0
                ? {
                    riwayatTakziran: rec.waka1.riwayatTakziran.map((rt) => ({
                      monthId: rt.monthId,
                      monthName: rt.monthName,
                      ...(rt.detail ? { detail: rt.detail } : {}),
                    })),
                  }
                : {}),
            }
          : { terdaftar: false, totalTakziran: 0 },
        waka2: rec.waka2.terdaftar
          ? { terdaftar: true, programs: rec.waka2.programs }
          : { terdaftar: false },
        lbm: rec.lbm.terdaftar
          ? {
              terdaftar: true,
              memberId: rec.lbm.memberId,
              perkembangan: rec.lbm.perkembangan,
            }
          : { terdaftar: false },
        bahtsuList: rec.bahtsuList.length > 0 ? rec.bahtsuList : [],
      };
      if (rec.isPromotedCohort) {
        slim.isPromotedCohort = true;
        slim.asalPeriode = rec.asalPeriode;
        slim.asalAngkatanLabel = rec.asalAngkatanLabel;
        slim.asalKelasFull = rec.asalKelasFull;
      }
      return slim;
    });

  const summary = {
    totalSantri: santriList.length,
    totalAngkatan: angkatanList.length,
    totalDenganBiodata: santriList.filter((s) => s.biodata?.terdaftar).length,
    totalTerdaftarWaka2: santriList.filter((s) => s.waka2.terdaftar).length,
    totalAnggotaLbm: santriList.filter((s) => s.lbm.terdaftar).length,
    totalPernahBahtsu: santriList.filter((s) => s.bahtsuList.length > 0).length,
    totalPernahTakziran: santriList.filter((s) => s.waka1.totalTakziran > 0).length,
    totalBebasTakziran: santriList.filter((s) => s.waka1.terdaftar && s.waka1.totalTakziran === 0).length,
  };

  return {
    tahunAjaran: yearId,
    summary,
    angkatanList,
    bulanListWaka1,
    domisiliList: Array.from(domisiliSet).sort((a, b) => a.localeCompare(b, 'id')),
    santriList,
    promotionInfo,
    isEmptyPeriod: santriList.length === 0,
  };
}
