import Papa from 'papaparse';
import { fetchRawCSV } from './fetchCSV.js';
import {
  BASE_BULAN_LIST,
  getWaka1ConfigForYear,
  resolveHijriMonthFromHeader,
} from './waka1Config.js';
import {
  DEFAULT_ACADEMIC_YEAR_ID,
  normalizeAcademicYearId,
  resolveAcademicYearId,
} from './academicYears.js';
import {
  WAKA1_JUMADAL_ULA_2026_MAP,
  makeWaka1StudentKey,
} from './waka1JumadalUla2026.js';

function clean(val) {
  return val !== null && val !== undefined ? String(val).trim() : '';
}

function initMonthlyCounts(bulanList) {
  const counts = {};
  for (const b of bulanList) {
    counts[b.id] = 0;
  }
  return counts;
}

function buildEmptyWaka1Result(config, isConfigured = false) {
  const bulanList = config.bulanList || BASE_BULAN_LIST;
  return {
    tahunAjaran: config.tahunAjaran,
    title: config.title,
    subtitle: config.subtitle,
    sourceUrl: config.csvUrl,
    editUrl: config.editUrl,
    isConfigured,
    isEmptyPeriod: true,
    missingEnvVars: config.missingEnvVars || [],
    bulanList,
    students: [],
    classes: [],
    domisiliList: [],
    summary: {
      totalSiswa: 0,
      totalBebasTakziran: 0,
      totalKenaTakziran: 0,
      totalPerhatianKhusus: 0,
      persenDisiplin: '0%',
    },
    tingkatStats: {
      MI: { total: 0, bebas: 0, takzir: 0 },
      MTs: { total: 0, bebas: 0, takzir: 0 },
      MA: { total: 0, bebas: 0, takzir: 0 },
    },
    monthlyCounts: initMonthlyCounts(bulanList),
  };
}

function detectMonthColumnsFromHeader(rawHeaderRow) {
  const detected = [];
  const seenIds = new Set();

  (rawHeaderRow || []).forEach((cell, idx) => {
    const resolved = resolveHijriMonthFromHeader(cell, idx);
    if (resolved && !seenIds.has(resolved.id)) {
      seenIds.add(resolved.id);
      detected.push(resolved);
    }
  });

  if (detected.length > 0) {
    return detected;
  }

  // Fallback untuk sheet lama tanpa prefix Takziran_*
  return BASE_BULAN_LIST.slice(0, 6);
}

export async function getWaka1Data(options = {}) {
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const config = getWaka1ConfigForYear(yearId);
  const isLegacy2026 = yearId === DEFAULT_ACADEMIC_YEAR_ID;

  // Jika sumber CSV periode baru (mis. 2027-2028) belum dikonfigurasi,
  // kembalikan empty state bersih — JANGAN mengambil data 2026-2027!
  if (!config.csvUrl) {
    return buildEmptyWaka1Result(config, false);
  }

  const csvText = await fetchRawCSV(config.csvUrl, options);

  if (!csvText || !csvText.trim()) {
    return buildEmptyWaka1Result(config, true);
  }

  const parsed = Papa.parse(csvText, { skipEmptyLines: true });
  const allRows = parsed.data || [];

  if (allRows.length === 0) {
    return buildEmptyWaka1Result(config, true);
  }

  // Deteksi baris header secara dinamis (default baris ke-4 / indeks 3, atau baris 0 untuk template baru)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(8, allRows.length); i++) {
    const norm = (allRows[i] || []).map((h) => clean(h).toLowerCase());
    if (norm.includes('nama') && (norm.includes('tingkat') || norm.includes('kelas'))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    headerIdx = allRows.length >= 4 ? 3 : 0;
  }

  const rawHeaderRow = allRows[headerIdx] || [];
  const headerRow = rawHeaderRow.map((h) => clean(h).toLowerCase());
  const colTahunAjaran = headerRow.findIndex(
    (h) => h === 'tahun ajaran' || h === 'tahun_ajaran' || h === 'periode'
  );
  const dataRows = allRows.slice(headerIdx + 1);

  if (dataRows.length === 0) {
    return buildEmptyWaka1Result(config, true);
  }

  // Deteksi seluruh kolom Takziran_* secara dinamis dari header Google Sheets
  const detectedMonths = detectMonthColumnsFromHeader(rawHeaderRow);
  const activeBulanList = [...detectedMonths];

  // Cek apakah Google Sheets 2026-2027 sudah memiliki data kolom Jumadal Ula
  const sheetJulaCol = detectedMonths.find((b) => b.id === 'jula');
  const sheetHasJulaData = Boolean(
    sheetJulaCol &&
      dataRows.some((r) => clean(r[sheetJulaCol.colIdx]).toUpperCase() === 'YA')
  );

  // Terapkan data resmi "Data takziran bulan J. Ula.doc" KHUSUS untuk 2026-2027
  // apabila Google Sheets belum menyertakan data kolom Jumadal Ula.
  // Jika suatu saat admin menambahkan kolom Takziran_JUla di Sheets, Sheets otomatis jadi sumber utama.
  const applySupplementaryJula2026 = isLegacy2026 && !sheetHasJulaData;

  if (applySupplementaryJula2026 && !activeBulanList.some((b) => b.id === 'jula')) {
    activeBulanList.push({
      id: 'jula',
      name: 'Jumadal Ula',
      shortName: 'J. Ula',
      colIdx: -1,
    });
  }

  const students = [];
  const tingkatStats = {
    MI: { total: 0, bebas: 0, takzir: 0 },
    MTs: { total: 0, bebas: 0, takzir: 0 },
    MA: { total: 0, bebas: 0, takzir: 0 },
  };

  const monthlyCounts = initMonthlyCounts(activeBulanList);
  const domisiliSet = new Set();
  const kelasSet = new Set();

  dataRows.forEach((r, idx) => {
    // Jika sheet memiliki kolom Tahun Ajaran, filter ketat sesuai tahun ajaran terpilih
    if (colTahunAjaran !== -1) {
      const rowYear = normalizeAcademicYearId(r[colTahunAjaran]);
      if (rowYear && rowYear !== yearId) return;
    }

    const tingkat = clean(r[0]);
    const kelas = clean(r[1]);
    const noRaw = clean(r[2]);
    const nama = clean(r[3]);
    const domisili = clean(r[4]);
    const rawDataTakziran = clean(r[5]);
    const jmlTakziranRaw = clean(r[6]);

    // Abaikan baris kosong atau baris judul/rekap yang tidak valid
    if (!nama || nama.toUpperCase().startsWith('DATA') || nama.toUpperCase().startsWith('TOTAL')) {
      return;
    }

    // Normalisasi tingkat
    const tKey = tingkat.toUpperCase().includes('MTS')
      ? 'MTs'
      : tingkat.toUpperCase().includes('MA')
      ? 'MA'
      : 'MI';

    const julaSupplementaryRec = isLegacy2026
      ? WAKA1_JUMADAL_ULA_2026_MAP.get(makeWaka1StudentKey(tKey, kelas, nama)) || null
      : null;

    const takziranBulanan = {};
    const takziranDetail = {};
    const activeMonthShortNames = [];

    for (const b of activeBulanList) {
      let isKena = false;
      if (b.colIdx >= 0) {
        isKena = clean(r[b.colIdx]).toUpperCase() === 'YA';
      }
      if (b.id === 'jula' && applySupplementaryJula2026 && julaSupplementaryRec) {
        isKena = true;
      }

      takziranBulanan[b.id] = isKena;

      if (isKena) {
        monthlyCounts[b.id] = (monthlyCounts[b.id] || 0) + 1;
        activeMonthShortNames.push(b.shortName || b.name);
        if (b.id === 'jula' && julaSupplementaryRec) {
          takziranDetail.jula = {
            abstain: julaSupplementaryRec.abstain,
            kehadiran: julaSupplementaryRec.kehadiran,
            hari: julaSupplementaryRec.hari,
          };
        }
      }
    }

    const parsedColG = parseInt(jmlTakziranRaw, 10) || 0;
    const countedFromMonths = activeMonthShortNames.length;
    const totalTakziran =
      countedFromMonths > 0 || applySupplementaryJula2026
        ? countedFromMonths
        : parsedColG;

    const dataTakziran =
      activeMonthShortNames.length > 0
        ? activeMonthShortNames.join(', ')
        : rawDataTakziran || '—';

    if (domisili) domisiliSet.add(domisili);
    if (kelas) kelasSet.add(kelas);

    if (tingkatStats[tKey]) {
      tingkatStats[tKey].total++;
      if (totalTakziran === 0) tingkatStats[tKey].bebas++;
      else tingkatStats[tKey].takzir++;
    }

    students.push({
      id: `w1-${yearId}-${idx + 1}`,
      tahunAjaran: yearId,
      no: parseInt(noRaw, 10) || idx + 1,
      tingkat: tKey,
      kelas: kelas || '-',
      nama,
      domisili: domisili || '-',
      dataTakziran,
      jmlBulanTakziran: totalTakziran,
      totalTakziran,
      isBebasTakziran: totalTakziran === 0,
      isPerhatianKhusus: totalTakziran >= 3,
      takziranBulanan,
      takziranDetail,
    });
  });

  const totalSiswa = students.length;
  const totalBebasTakziran = students.filter((s) => s.isBebasTakziran).length;
  const totalKenaTakziran = totalSiswa - totalBebasTakziran;
  const totalPerhatianKhusus = students.filter((s) => s.isPerhatianKhusus).length;
  const persenDisiplin = totalSiswa > 0 ? Math.round((totalBebasTakziran / totalSiswa) * 1000) / 10 : 0;

  return {
    tahunAjaran: yearId,
    title: config.title,
    subtitle: config.subtitle,
    sourceUrl: config.csvUrl,
    editUrl: config.editUrl,
    isConfigured: true,
    isEmptyPeriod: totalSiswa === 0,
    missingEnvVars: config.missingEnvVars || [],
    bulanList: activeBulanList,
    students,
    classes: Array.from(kelasSet).sort(),
    domisiliList: Array.from(domisiliSet).sort(),
    summary: {
      totalSiswa,
      totalBebasTakziran,
      totalKenaTakziran,
      totalPerhatianKhusus,
      persenDisiplin: `${persenDisiplin}%`,
    },
    tingkatStats,
    monthlyCounts,
  };
}
