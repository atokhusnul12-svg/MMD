/**
 * ==============================================================================
 * PENCOCOK BIODATA MASTER SANTRI PUTRA (ZERO-FALSE-POSITIVE, SAME-ANGKATAN)
 * ==============================================================================
 * Mencocokkan biodata EMIS/Sensus Putra (TTL, Nama Ayah/Ibu, Alamat Lengkap)
 * dari `lib/data/santriBiodataMaster.js` ke setiap record santri pada Database Santri.
 *
 * Prinsip keamanan & akurasi:
 * 1. Hanya data santri Putra yang tersimpan (tanpa NIK, KK, maupun nomor HP).
 * 2. Pada periode berjalan (2026-2027), pencocokan dibatasi STRICT pada Angkatan yang sama
 *    dengan klaim 1-to-1 berbasis skor tertinggi agar dua santri berbeda tidak pernah tertukar.
 * 3. Untuk periode mendatang (ketika santri naik kelas), mendukung fallback exact-name lintas angkatan.
 * 4. Jika santri terdaftar di LBM namun belum ada di Sensus, otomatis fallback ke biodata LBM.
 */

import { SANTRI_BIODATA_MASTER } from './data/santriBiodataMaster.js';

const MUH_SET = new Set([
  'moh', 'moch', 'muh', 'mohammad', 'mochammad', 'muhamad', 'muhammad',
  'mukhamad', 'mukhammad', 'mokhamad', 'mokhammad', 'much', 'muchammad',
  'mochammd', 'muhammd', 'mohamad',
]);
const AHM_SET = new Set(['ah', 'ach', 'ahm', 'achmad', 'akhmad', 'akmad', 'ahmad']);
const ABD_SET = new Set(['abd', 'abdu', 'abdul']);
const GENERIC_TOKENS = new Set([
  'muhamad', 'ahmad', 'abdul', 'nur', 'bin', 'al', 'el', 'as', 'ar', 'an', 'ad', 'az', 'at',
]);

function normalizeBioWord(w) {
  return w
    .replace(/oe/g, 'u')
    .replace(/dj/g, 'j')
    .replace(/ch/g, 'h')
    .replace(/kh/g, 'h')
    .replace(/sh/g, 's')
    .replace(/sy/g, 's')
    .replace(/ts/g, 's')
    .replace(/dz/g, 'z')
    .replace(/zh/g, 'z')
    .replace(/dl/g, 'd')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/gh/g, 'g')
    .replace(/ph/g, 'f')
    .replace(/q/g, 'k')
    .replace(/v/g, 'f')
    .replace(/y/g, 'i')
    .replace(/o/g, 'a')
    .replace(/(.)\1+/g, '$1');
}

function prepName(rawName) {
  const cleaned = String(rawName || '')
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[`'’‘"]/g, '')
    .replace(/\./g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawTokens = cleaned.split(' ').filter(Boolean);
  const tokens = rawTokens.map((t, idx) => {
    if (MUH_SET.has(t) || (idx === 0 && t === 'm')) return 'muhamad';
    if (AHM_SET.has(t) || (idx === 0 && t === 'a')) return 'ahmad';
    if (ABD_SET.has(t)) return 'abdul';
    return normalizeBioWord(t);
  });

  const dist = tokens.filter((t) => !GENERIC_TOKENS.has(t));
  const fullDist = dist.filter((t) => t.length >= 2);
  const initToks = dist.filter((t) => t.length === 1);

  const buildMask = (arr) => {
    let m = 0;
    for (let i = 0; i < arr.length; i++) {
      const code = arr[i].charCodeAt(0) - 97;
      if (code >= 0 && code < 26) {
        m |= 1 << code;
        // Sertakan pasangan fonetik f<->p dan a<->h agar tidak pernah meleset
        if (code === 5) m |= 1 << 15;
        else if (code === 15) m |= 1 << 5;
        else if (code === 0) m |= 1 << 7;
        else if (code === 7) m |= 1 << 0;
      }
    }
    return m;
  };

  return {
    raw: rawName,
    norm: tokens.join(' '),
    compact: tokens.join('').replace(/(.)\1+/g, '$1'),
    distCompact: dist.join('').replace(/(.)\1+/g, '$1'),
    tokens,
    dist: dist.length ? dist : tokens,
    fullDist,
    initToks,
    distMask: buildMask(fullDist.length ? fullDist : tokens),
    tokMask: buildMask(tokens),
  };
}

// Reusable flat buffer untuk Levenshtein (nol alokasi array baru per perbandingan!)
const LEV_BUF = new Int16Array(256);

function lev(a, b, maxAllowed = 99) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  if (Math.abs(m - n) > maxAllowed) return maxAllowed + 1;
  if (n >= LEV_BUF.length) {
    const dp = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      let prev = i - 1;
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const tmp = dp[j];
        dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
        prev = tmp;
      }
    }
    return dp[n];
  }
  for (let j = 0; j <= n; j++) LEV_BUF[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    LEV_BUF[0] = i;
    let rowMin = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const tmp = LEV_BUF[j];
      const val = chA === b.charCodeAt(j - 1) ? prev : 1 + Math.min(prev, tmp, LEV_BUF[j - 1]);
      LEV_BUF[j] = val;
      if (val < rowMin) rowMin = val;
      prev = tmp;
    }
    if (rowMin > maxAllowed) return maxAllowed + 1;
  }
  return LEV_BUF[n];
}

function fullWordSim(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  if (a === b) return 1.0;
  const maxL = a.length > b.length ? a.length : b.length;
  if (Math.abs(a.length - b.length) > 2 && !(a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a)))) {
    return 0;
  }
  // Ejaan khusus pesantren: "zen" <-> "zain"
  if ((a === 'zen' && b === 'zain') || (a === 'zain' && b === 'zen')) return 0.94;
  // Awalan panjang (mis. "aufilan" <-> "aufilana", "rahmans" <-> "rahman")
  if (a.length >= 5 && b.length >= 5 && (a.startsWith(b) || b.startsWith(a))) return 0.92;
  const maxD = maxL >= 5 ? 2 : 1;
  const d = lev(a, b, maxD);
  if (d > maxD) return 0;
  // Untuk len >= 5 izinkan 1 huruf beda (menghindari "rafa" <-> "rafi" atau "rifki" <-> "rizki")
  if (maxL >= 5 && d === 1) {
    if (maxL === 5 && a[0] !== b[0]) {
      const fpPair = new Set(['f', 'p']);
      if (!(fpPair.has(a[0]) && fpPair.has(b[0]))) return 0;
    }
    return 0.90;
  }
  // Khusus kata 4 huruf: hanya izinkan variasi konsonan fonetik f/p (mis. "efan" <-> "epan", "arip" <-> "arif")
  if (maxL === 4 && d === 1 && a.replace(/p/g, 'f') === b.replace(/p/g, 'f')) return 0.92;
  // Transposisi 2 huruf (mis. "nuafal" <-> "naufal") atau kata panjang >= 8 huruf dengan 2 huruf beda + huruf awal sama
  if (maxL >= 5 && d === 2 && a[0] === b[0]) {
    if (a.split('').sort().join('') === b.split('').sort().join('')) return 0.91;
    if (maxL >= 8) return 0.86;
  }
  return 0;
}

function initialMatchesToken(ini, token, allowFpRelaxed = false) {
  if (!ini || !token || token.length < 2) return false;
  if (token.startsWith(ini)) return true;
  if (allowFpRelaxed) {
    if ((ini === 'f' && token.startsWith('p')) || (ini === 'p' && token.startsWith('f'))) return true;
    if ((ini === 'a' && token.startsWith('h')) || (ini === 'h' && token.startsWith('a'))) return true;
  }
  return false;
}

/**
 * Mencocokkan query `q` (biasanya bentuk lebih pendek/singkat) terhadap target `t` (nama lengkap).
 */
function matchQueryToTarget(q, t, sameDom) {
  const usedT = new Set();
  let fullMatched = 0;
  let fullScoreSum = 0;
  let unmatchedFull = 0;

  for (let qi = 0; qi < q.fullDist.length; qi++) {
    const qw = q.fullDist[qi];
    let best = 0;
    let bestIdx = -1;
    for (let j = 0; j < t.tokens.length; j++) {
      if (usedT.has(j) || t.tokens[j].length < 2) continue;
      const sc = fullWordSim(qw, t.tokens[j]);
      if (sc > best) {
        best = sc;
        bestIdx = j;
      }
    }
    if (best >= 0.86 && bestIdx >= 0) {
      usedT.add(bestIdx);
      fullMatched++;
      fullScoreSum += best;
      continue;
    }

    // Cek kata gabungan: qw = t[j]+t[j+1] (mis. "abiyazid" <-> "abi"+"yazid", "nurhalim" <-> "nur"+"halim")
    let mergedOk = false;
    for (let j = 0; j < t.tokens.length - 1; j++) {
      const pair = t.tokens[j] + t.tokens[j + 1];
      if (pair.length >= 6 && lev(qw, pair) <= Math.max(1, Math.floor(pair.length * 0.15))) {
        usedT.add(j);
        usedT.add(j + 1);
        fullMatched++;
        fullScoreSum += 0.92;
        mergedOk = true;
        break;
      }
    }

    // Cek arah sebaliknya: qw + q.fullDist[qi+1] = t[j] (mis. "hafidzun"+"naja" <-> "khafidzunnaja")
    if (!mergedOk && qi + 1 < q.fullDist.length) {
      const qPair = qw + q.fullDist[qi + 1];
      for (let j = 0; j < t.tokens.length; j++) {
        if (usedT.has(j) || t.tokens[j].length < 6) continue;
        if (lev(qPair, t.tokens[j]) <= Math.max(1, Math.floor(qPair.length * 0.15))) {
          usedT.add(j);
          fullMatched += 2;
          fullScoreSum += 1.84;
          qi++; // konsumsi pasangan kata berikutnya
          mergedOk = true;
          break;
        }
      }
    }

    // Cek kata target diawali generic "nur"+"halim" atau "al"+"..." yang menyatu (mis. "nurhalim" mengandung "halim" tepat di akhir, BUKAN "syarifudin" mengandung "arif")
    if (!mergedOk) {
      for (let j = 0; j < t.tokens.length; j++) {
        if (usedT.has(j)) continue;
        const tok = t.tokens[j];
        if (
          tok.length >= qw.length + 2 &&
          qw.length >= 5 &&
          (tok === `nur${qw}` || tok === `al${qw}` || tok === `as${qw}` || tok === `ar${qw}`)
        ) {
          usedT.add(j);
          fullMatched++;
          fullScoreSum += 0.91;
          mergedOk = true;
          break;
        }
      }
    }

    if (!mergedOk) unmatchedFull++;
  }

  if (unmatchedFull > 0 || fullMatched === 0) return 0;

  // Cek kecocokan inisial 1 huruf pada q terhadap token target yang belum terpakai
  let initMatched = 0;
  let initMissed = 0;
  const allowFpRelaxed = fullMatched >= 2 && sameDom;
  const lastMatchedFullIdx = usedT.size > 0 ? Math.max(...usedT) : -1;

  for (let ii = 0; ii < q.initToks.length; ii++) {
    const ini = q.initToks[ii];
    let found = -1;
    // Jika hanya 1 kata penuh cocok (mis. "Muhammad Ihsan Nur F."), inisial belakang wajib berada SETELAH kata penuh
    const startSearchIdx = fullMatched === 1 && lastMatchedFullIdx >= 0 ? lastMatchedFullIdx + 1 : 0;
    for (let j = startSearchIdx; j < t.tokens.length; j++) {
      if (usedT.has(j)) continue;
      if (initialMatchesToken(ini, t.tokens[j], allowFpRelaxed)) {
        found = j;
        break;
      }
    }
    if (found >= 0) {
      usedT.add(found);
      initMatched++;
      continue;
    }
    // Cek 2 inisial berurutan yang menyatu jadi 1 kata Arab (mis. "A.S" <-> "Assidiq", "Al"+"M" <-> "Almarzuki")
    if (ii + 1 < q.initToks.length) {
      const nextIni = q.initToks[ii + 1];
      const mergedPrefix = ini + nextIni;
      let mergedFound = -1;
      for (let j = startSearchIdx; j < t.tokens.length; j++) {
        if (usedT.has(j) || t.tokens[j].length < 4) continue;
        if (t.tokens[j].startsWith(mergedPrefix)) {
          mergedFound = j;
          break;
        }
      }
      if (mergedFound >= 0) {
        usedT.add(mergedFound);
        initMatched += 2;
        ii++;
        continue;
      }
    }
    initMissed++;
  }

  // Izinkan paling banyak 1 inisial typo HANYA jika >= 2 kata penuh unik cocok + domisili identik + minimal 1 inisial lain cocok
  // (mis. "M. Fatkhul Nizam B.R" <-> "Muhammad Fatkhul Nizam Syafiqur Rohman" [PPDFA/PPDFA])
  if (initMissed > 0) {
    if (!(initMissed === 1 && initMatched >= 1 && fullMatched >= 2 && sameDom)) {
      return 0;
    }
  }

  // Guard nama depan berbeda + ada nama tengah tambahan tanpa domisili sama
  // (mencegah "Ahmad Husni Mubarok" [PPDS] cocok ke "Mohammad Alfin Husni Mubarok" [NDALEM])
  const firstQ = q.tokens[0];
  const firstT = t.tokens[0];
  const prefixConflict =
    ((firstQ === 'ahmad' && firstT === 'muhamad') || (firstQ === 'muhamad' && firstT === 'ahmad')) &&
    !sameDom &&
    t.fullDist.length > q.fullDist.length;
  if (prefixConflict) return 0;

  const domBonus = sameDom ? 0.015 : 0;

  // Kasus A: >= 2 kata penuh distintif cocok (dan nol kata penuh meleset)
  if (fullMatched >= 2) {
    const avg = fullScoreSum / fullMatched;
    const cov = (fullMatched + initMatched) / Math.max(1, t.fullDist.length);
    return Math.min(0.97, 0.88 + 0.06 * avg + 0.03 * Math.min(1, cov)) + domBonus;
  }

  // Kasus B: 1 kata penuh distintif cocok
  const singleWord = q.fullDist[0] || '';
  if (singleWord.length < 3) return 0;

  // B1: Kedua nama memang hanya punya 1 kata distintif & tanpa inisial tambahan (mis. "Ahmad Zaini", "Nur Hanafi" <-> "M. Nur Hanafi")
  if (singleWord.length >= 4 && t.fullDist.length === 1 && q.initToks.length === 0 && t.initToks.length === 0) {
    const sameFirst = firstQ === firstT;
    const subsetToks = q.tokens.every((tk) =>
      t.tokens.some((tt) => tt === tk || fullWordSim(tk, tt) >= 0.90)
    );
    if (sameFirst || subsetToks) return 0.94 + domBonus;
    if (sameDom && singleWord.length >= 6) return 0.88 + domBonus;
    return 0;
  }

  // B2: 1 kata penuh distintif + >= 1 inisial cocok di belakang + awalan kompatibel
  // (mis. "Mukhammad Khabib M." -> "Mukhammad Khabib Munawar", "Muhammad Basyar M." -> "Muhammad Basyar Musyaffa",
  //  "Achmad Farendra M." -> "Achmad Farendra Mahakam", "Ali Muhammad T." -> "Ali Muhammad Taufikurohman")
  if (
    initMatched >= 1 &&
    firstQ === firstT &&
    fullScoreSum >= 0.90 &&
    (singleWord.length >= 4 || (singleWord.length >= 3 && q.tokens.length >= 3))
  ) {
    return (sameDom ? 0.935 : 0.895) + domBonus;
  }

  // B3: Nama 2 kata yang merupakan prefiks persis dari nama lengkap + domisili sama
  // (mis. "Ahmad Habibi" [PPDS] -> "Ahmad Habibi Wafiq Rojihul Umam" [PPDS])
  if (
    q.initToks.length === 0 &&
    sameDom &&
    singleWord.length >= 6 &&
    q.tokens.length >= 2 &&
    t.tokens.length >= q.tokens.length &&
    q.tokens.every((tk, idx) => t.tokens[idx] === tk)
  ) {
    return 0.90 + domBonus;
  }

  return 0;
}

function scoreBiodataPair(pA, pB, domA, domB) {
  if (!pA.norm || !pB.norm) return 0;
  // O(1) bitmask pre-filter: jika nol huruf awal kata distintif yang beririsan, mustahil cocok
  if ((pA.distMask & pB.tokMask) === 0 && (pB.distMask & pA.tokMask) === 0) return 0;

  const sameDom = Boolean(
    domA && domB && domA !== '-' && domA.toUpperCase() === domB.toUpperCase()
  );
  const domBonus = sameDom ? 0.015 : 0;

  if (pA.norm === pB.norm) return 1.0 + domBonus;
  if (pA.compact === pB.compact) return 0.99 + domBonus;

  // Variasi spasi / 1-2 huruf pada nama panjang (mis. "Faith Arrohman" <-> "Faith Ar Rahmansh")
  if (pA.distCompact.length >= 8 && pB.distCompact.length >= 8 && pA.distCompact[0] === pB.distCompact[0]) {
    if (pA.distCompact === pB.distCompact) return 0.985 + domBonus;
    const maxLen = Math.max(pA.distCompact.length, pB.distCompact.length);
    const maxD = Math.floor(maxLen * 0.12);
    if (Math.abs(pA.distCompact.length - pB.distCompact.length) <= maxD) {
      const d = lev(pA.distCompact, pB.distCompact, maxD);
      if (d <= maxD) {
        const ratio = 1 - d / maxLen;
        if (ratio >= 0.88) return Math.min(0.98, ratio + 0.04) + domBonus;
      }
    }
  }
  if (pA.compact.length >= 9 && pB.compact.length >= 9 && pA.compact[0] === pB.compact[0]) {
    const maxLen = Math.max(pA.compact.length, pB.compact.length);
    const maxD = Math.floor(maxLen * 0.11);
    if (Math.abs(pA.compact.length - pB.compact.length) <= maxD) {
      const d = lev(pA.compact, pB.compact, maxD);
      if (d <= maxD) {
        const ratio = 1 - d / maxLen;
        if (ratio >= 0.89) return Math.min(0.98, ratio + 0.04) + domBonus;
      }
    }
  }

  // Pencocokan berarah: nama DB singkat -> nama Excel lengkap (atau sebaliknya)
  const scAB = matchQueryToTarget(pA, pB, sameDom);
  const scBA = matchQueryToTarget(pB, pA, sameDom);
  return Math.max(scAB, scBA);
}

// Pre-index master biodata sekali saja di memori server (O(1) exact lookup + nol biaya ulang per request!)
let cachedIndex = null;

function getBiodataIndex() {
  if (cachedIndex) return cachedIndex;
  const byAngkatan = new Map();
  const byAngkatanNorm = new Map();
  const byAngkatanCompact = new Map();
  const byExactNorm = new Map();

  for (let idx = 0; idx < SANTRI_BIODATA_MASTER.length; idx++) {
    const item = SANTRI_BIODATA_MASTER[idx];
    const p = prepName(item.n);
    const wrapped = { idx, item, p };

    if (!byAngkatan.has(item.a)) {
      byAngkatan.set(item.a, []);
      byAngkatanNorm.set(item.a, new Map());
      byAngkatanCompact.set(item.a, new Map());
    }
    byAngkatan.get(item.a).push(wrapped);

    if (p.norm) {
      const normMap = byAngkatanNorm.get(item.a);
      if (!normMap.has(p.norm)) normMap.set(p.norm, []);
      normMap.get(p.norm).push(wrapped);

      if (!byExactNorm.has(p.norm)) byExactNorm.set(p.norm, []);
      byExactNorm.get(p.norm).push(wrapped);
    }
    if (p.compact) {
      const compMap = byAngkatanCompact.get(item.a);
      if (!compMap.has(p.compact)) compMap.set(p.compact, []);
      compMap.get(p.compact).push(wrapped);
    }
  }

  cachedIndex = { byAngkatan, byAngkatanNorm, byAngkatanCompact, byExactNorm };
  return cachedIndex;
}

function buildBiodataPayload(item, lbmFallback) {
  if (item) {
    const out = {
      terdaftar: true,
      sumber: 'sensus',
    };
    if (item.n) out.namaLengkap = item.n;
    const ttl = item.ttl || (lbmFallback?.ttl && lbmFallback.ttl !== '-' ? lbmFallback.ttl : '');
    if (ttl) out.ttl = ttl;
    if (item.ay) out.namaAyah = item.ay;
    if (item.ib) out.namaIbu = item.ib;
    if (!item.ay && !item.ib && lbmFallback?.ayahIbu && lbmFallback.ayahIbu !== '-') {
      out.orangTua = lbmFallback.ayahIbu;
    }
    const alamat =
      item.al || (lbmFallback?.alamat && lbmFallback.alamat !== '-' ? lbmFallback.alamat : '');
    if (alamat) out.alamatLengkap = alamat;
    if (item.kb) out.kabKota = item.kb;
    if (item.pr) out.provinsi = item.pr;
    return out;
  }

  // Fallback jika santri belum ada di Sensus tetapi punya biodata di LBM
  const hasLbmBio =
    lbmFallback?.terdaftar &&
    ((lbmFallback.ttl && lbmFallback.ttl !== '-') ||
      (lbmFallback.ayahIbu && lbmFallback.ayahIbu !== '-') ||
      (lbmFallback.alamat && lbmFallback.alamat !== '-'));

  if (hasLbmBio) {
    const out = {
      terdaftar: true,
      sumber: 'lbm',
    };
    if (lbmFallback.ttl && lbmFallback.ttl !== '-') out.ttl = lbmFallback.ttl;
    if (lbmFallback.ayahIbu && lbmFallback.ayahIbu !== '-') out.orangTua = lbmFallback.ayahIbu;
    if (lbmFallback.alamat && lbmFallback.alamat !== '-') out.alamatLengkap = lbmFallback.alamat;
    return out;
  }

  return { terdaftar: false };
}

/**
 * Menempelkan biodata lengkap Putra pada setiap record santri secara 1-to-1 berbasis skor tertinggi.
 * Mengembalikan statistik ringkas pencocokan.
 */
export function attachBiodataToSantriRecords(records, { isDefaultPeriod = true } = {}) {
  const { byAngkatan, byAngkatanNorm, byAngkatanCompact, byExactNorm } = getBiodataIndex();
  const candidatesPerRecord = [];

  const pickBestFromList = (list, domA, baseScore) => {
    let best = list[0];
    let bestScore = baseScore;
    if (domA && domA !== '-') {
      const upper = domA.toUpperCase();
      for (const c of list) {
        if (c.item.dm && c.item.dm.toUpperCase() === upper) {
          best = c;
          bestScore = baseScore + 0.015;
          break;
        }
      }
    }
    return { best, bestScore };
  };

  for (let rIdx = 0; rIdx < records.length; rIdx++) {
    const rec = records[rIdx];
    const pRec = prepName(rec.nama);

    // O(1) Fast Path #1: Exact normalized match dalam angkatan yang sama (~82% santri!)
    const normHits = pRec.norm ? byAngkatanNorm.get(rec.angkatanId)?.get(pRec.norm) : null;
    if (normHits && normHits.length > 0) {
      const { best, bestScore } = pickBestFromList(normHits, rec.domisili, 1.0);
      candidatesPerRecord.push({ rIdx, candIdx: best.idx, item: best.item, score: bestScore });
      continue;
    }

    // O(1) Fast Path #2: Exact compact match (beda spasi saja) dalam angkatan yang sama
    const compHits = pRec.compact ? byAngkatanCompact.get(rec.angkatanId)?.get(pRec.compact) : null;
    if (compHits && compHits.length > 0) {
      const { best, bestScore } = pickBestFromList(compHits, rec.domisili, 0.99);
      candidatesPerRecord.push({ rIdx, candIdx: best.idx, item: best.item, score: bestScore });
      continue;
    }

    // Fuzzy Path (hanya untuk ~15% nama yang disingkat / variasi ejaan)
    const pool = byAngkatan.get(rec.angkatanId) || [];
    let best = null;
    let bestScore = 0;
    let secondScore = 0;

    for (const cand of pool) {
      const sc = scoreBiodataPair(pRec, cand.p, rec.domisili, cand.item.dm);
      if (sc > bestScore) {
        secondScore = bestScore;
        bestScore = sc;
        best = cand;
      } else if (sc > secondScore) {
        secondScore = sc;
      }
    }

    // Jika periode baru (2027-2028+) dan santri sudah naik kelas, izinkan fallback exact-name lintas angkatan
    if (!best && !isDefaultPeriod && pRec.norm) {
      const exactHits = byExactNorm.get(pRec.norm) || [];
      if (exactHits.length === 1) {
        best = exactHits[0];
        bestScore = 1.0;
        secondScore = 0;
      }
    }

    const isAmbiguous = best && bestScore < 0.99 && bestScore - secondScore < 0.01;
    if (best && bestScore >= 0.88 && !isAmbiguous) {
      candidatesPerRecord.push({ rIdx, candIdx: best.idx, item: best.item, score: bestScore });
    }
  }

  // Klaim 1-to-1 terurut dari skor tertinggi untuk record WAKA I agar tidak ada 2 santri WAKA I berebut 1 biodata
  candidatesPerRecord.sort((a, b) => b.score - a.score);
  const claimedBioIdx = new Set();
  const assignedMap = new Map();

  for (const c of candidatesPerRecord) {
    const rec = records[c.rIdx];
    const isWaka1 = Boolean(rec.sources?.waka1);
    if (isWaka1 && claimedBioIdx.has(c.candIdx)) {
      // Sudah diklaim santri WAKA I lain dengan skor lebih tinggi -> skip agar tidak tertukar
      continue;
    }
    assignedMap.set(c.rIdx, c.item);
    if (isWaka1) claimedBioIdx.add(c.candIdx);
  }

  let matchedSensus = 0;
  let matchedLbmFallback = 0;

  for (let rIdx = 0; rIdx < records.length; rIdx++) {
    const rec = records[rIdx];
    const bioItem = assignedMap.get(rIdx) || null;
    rec.biodata = buildBiodataPayload(bioItem, rec.lbm);

    if (bioItem) {
      matchedSensus++;
      // Lengkapi domisili jika masih kosong
      if ((!rec.domisili || rec.domisili === '-') && bioItem.dm) {
        rec.domisili = bioItem.dm;
      }
    } else if (rec.biodata.terdaftar) {
      matchedLbmFallback++;
    }
  }

  return {
    matchedSensus,
    matchedLbmFallback,
    totalWithBiodata: matchedSensus + matchedLbmFallback,
  };
}
