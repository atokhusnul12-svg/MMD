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
import { fetchWaka1Mutations } from './supabaseWaka.js';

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

function buildEmptyWaka1Result(config, isConfigured = false, customBulanList = null) {
  const bulanList = customBulanList || config.bulanList || BASE_BULAN_LIST;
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

  return BASE_BULAN_LIST.slice(0, 6);
}

export async function getWaka1Data(options = {}) {
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const config = getWaka1ConfigForYear(yearId);
  const isLegacy2026 = yearId === DEFAULT_ACADEMIC_YEAR_ID;

  // Muat mutasi admin Supabase secara paralel (aman untuk periode 2026-2027 maupun 2027-2028)
  const mutationsPromise = options.skipCloudMutations
    ? Promise.resolve({ studentChanges: [], customMonths: [], takziranOverrides: [] })
    : fetchWaka1Mutations(yearId, { revalidate: options.revalidate });

  let csvText = '';
  if (config.csvUrl) {
    csvText = await fetchRawCSV(config.csvUrl, options);
  }

  const mutations = await mutationsPromise;
  const studentChanges = mutations.studentChanges || [];
  const customMonths = mutations.customMonths || [];
  const takziranOverrides = mutations.takziranOverrides || [];

  const deletedKeys = new Set();
  const addedStudents = [];
  for (const ch of studentChanges) {
    if (ch.change_type === 'delete') {
      deletedKeys.add(ch.student_key);
    } else if (ch.change_type === 'add') {
      addedStudents.push(ch);
    }
  }

  // Indeks override takziran: `${studentKey}||${monthId}` -> override record
  const overrideMap = new Map();
  for (const ov of takziranOverrides) {
    overrideMap.set(`${ov.student_key}||${ov.month_id}`, ov);
  }

  let dataRows = [];
  let rawHeaderRow = [];
  let colTahunAjaran = -1;

  if (csvText && csvText.trim()) {
    const parsed = Papa.parse(csvText, { skipEmptyLines: true });
    const allRows = parsed.data || [];

    if (allRows.length > 0) {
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

      rawHeaderRow = allRows[headerIdx] || [];
      const headerRow = rawHeaderRow.map((h) => clean(h).toLowerCase());
      colTahunAjaran = headerRow.findIndex(
        (h) => h === 'tahun ajaran' || h === 'tahun_ajaran' || h === 'periode'
      );
      dataRows = allRows.slice(headerIdx + 1);
    }
  }

  // Bangun daftar bulan aktif: header Google Sheets + Jumadal Ula (2026-2027) + bulan custom admin Supabase
  const detectedMonths =
    rawHeaderRow.length > 0
      ? detectMonthColumnsFromHeader(rawHeaderRow)
      : [...BASE_BULAN_LIST];
  const activeBulanList = [...detectedMonths];

  const sheetJulaCol = detectedMonths.find((b) => b.id === 'jula');
  const sheetHasJulaData = Boolean(
    sheetJulaCol &&
      dataRows.some((r) => clean(r[sheetJulaCol.colIdx]).toUpperCase() === 'YA')
  );
  const applySupplementaryJula2026 = isLegacy2026 && !sheetHasJulaData && dataRows.length > 0;

  if (applySupplementaryJula2026 && !activeBulanList.some((b) => b.id === 'jula')) {
    activeBulanList.push({
      id: 'jula',
      name: 'Jumadal Ula',
      shortName: 'J. Ula',
      colIdx: -1,
    });
  }

  for (const cm of customMonths) {
    if (cm.month_id && !activeBulanList.some((b) => b.id === cm.month_id)) {
      activeBulanList.push({
        id: cm.month_id,
        name: cm.month_name,
        shortName: cm.short_name || cm.month_name,
        colIdx: -1,
        isCustom: true,
      });
    }
  }

  if (dataRows.length === 0 && addedStudents.length === 0) {
    return buildEmptyWaka1Result(config, Boolean(config.csvUrl), activeBulanList);
  }

  // Kumpulkan daftar santri gabungan (Google Sheets + Santri Ditambahkan Admin - Santri Dihapus Admin)
  const rawStudentPool = [];
  const seenKeys = new Set();

  dataRows.forEach((r, idx) => {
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

    if (!nama || nama.toUpperCase().startsWith('DATA') || nama.toUpperCase().startsWith('TOTAL')) {
      return;
    }

    const tKey = tingkat.toUpperCase().includes('MTS')
      ? 'MTs'
      : tingkat.toUpperCase().includes('MA')
      ? 'MA'
      : 'MI';

    const studentKey = makeWaka1StudentKey(tKey, kelas, nama);
    if (deletedKeys.has(studentKey)) {
      return;
    }

    seenKeys.add(studentKey);
    rawStudentPool.push({
      studentKey,
      source: 'sheets',
      no: parseInt(noRaw, 10) || idx + 1,
      tingkat: tKey,
      kelas: kelas || '-',
      nama,
      domisili: domisili || '-',
      rawDataTakziran,
      jmlTakziranRaw,
      rowCells: r,
    });
  });

  // Tambahkan santri baru dari Supabase (yang belum ada di Google Sheets & belum dihapus)
  addedStudents.forEach((ch, idx) => {
    if (deletedKeys.has(ch.student_key) || seenKeys.has(ch.student_key)) return;
    seenKeys.add(ch.student_key);
    rawStudentPool.push({
      studentKey: ch.student_key,
      source: 'cloud',
      no: rawStudentPool.length + idx + 1,
      tingkat: ch.tingkat,
      kelas: ch.kelas || '-',
      nama: ch.nama,
      domisili: ch.domisili || '-',
      rawDataTakziran: '',
      jmlTakziranRaw: '0',
      rowCells: null,
    });
  });

  const students = [];
  const tingkatStats = {
    MI: { total: 0, bebas: 0, takzir: 0 },
    MTs: { total: 0, bebas: 0, takzir: 0 },
    MA: { total: 0, bebas: 0, takzir: 0 },
  };
  const monthlyCounts = initMonthlyCounts(activeBulanList);
  const domisiliSet = new Set();
  const kelasSet = new Set();

  rawStudentPool.forEach((entry, idx) => {
    const { studentKey, tingkat: tKey, kelas, nama, domisili, rowCells } = entry;
    const julaSupplementaryRec = isLegacy2026
      ? WAKA1_JUMADAL_ULA_2026_MAP.get(studentKey) || null
      : null;

    const takziranBulanan = {};
    const takziranDetail = {};
    const activeMonthShortNames = [];

    for (const b of activeBulanList) {
      let isKena = false;
      if (rowCells && b.colIdx >= 0) {
        isKena = clean(rowCells[b.colIdx]).toUpperCase() === 'YA';
      }
      if (b.id === 'jula' && applySupplementaryJula2026 && julaSupplementaryRec) {
        isKena = true;
      }

      // Override dari Admin Supabase selalu menjadi sumber paling baru
      const ov = overrideMap.get(`${studentKey}||${b.id}`);
      if (ov !== undefined) {
        isKena = Boolean(ov.is_takzir);
      }

      takziranBulanan[b.id] = isKena;

      if (isKena) {
        monthlyCounts[b.id] = (monthlyCounts[b.id] || 0) + 1;
        activeMonthShortNames.push(b.shortName || b.name);

        if (ov && (ov.abstain !== null || ov.kehadiran !== null || ov.hari !== null)) {
          takziranDetail[b.id] = {
            abstain: ov.abstain ?? 0,
            kehadiran: ov.kehadiran ?? 0,
            hari: ov.hari ?? 20,
          };
        } else if (b.id === 'jula' && julaSupplementaryRec) {
          takziranDetail.jula = {
            abstain: julaSupplementaryRec.abstain,
            kehadiran: julaSupplementaryRec.kehadiran,
            hari: julaSupplementaryRec.hari,
          };
        }
      }
    }

    const parsedColG = parseInt(entry.jmlTakziranRaw, 10) || 0;
    const countedFromMonths = activeMonthShortNames.length;
    const hasAnyOverride = activeBulanList.some((b) => overrideMap.has(`${studentKey}||${b.id}`));
    const totalTakziran =
      countedFromMonths > 0 || applySupplementaryJula2026 || hasAnyOverride || entry.source === 'cloud'
        ? countedFromMonths
        : parsedColG;

    const dataTakziran =
      activeMonthShortNames.length > 0
        ? activeMonthShortNames.join(', ')
        : hasAnyOverride
        ? '-'
        : entry.rawDataTakziran || '-';

    if (domisili && domisili !== '-') domisiliSet.add(domisili);
    if (kelas && kelas !== '-') kelasSet.add(kelas);

    if (tingkatStats[tKey]) {
      tingkatStats[tKey].total++;
      if (totalTakziran === 0) tingkatStats[tKey].bebas++;
      else tingkatStats[tKey].takzir++;
    }

    students.push({
      id: `w1-${yearId}-${idx + 1}`,
      studentKey,
      source: entry.source,
      tahunAjaran: yearId,
      no: entry.no,
      tingkat: tKey,
      kelas,
      nama,
      domisili,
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
  const persenDisiplin =
    totalSiswa > 0 ? Math.round((totalBebasTakziran / totalSiswa) * 1000) / 10 : 0;

  return {
    tahunAjaran: yearId,
    title: config.title,
    subtitle: config.subtitle,
    sourceUrl: config.csvUrl,
    editUrl: config.editUrl,
    isConfigured: Boolean(config.csvUrl || students.length > 0),
    isEmptyPeriod: totalSiswa === 0,
    missingEnvVars: config.missingEnvVars || [],
    bulanList: activeBulanList,
    students,
    classes: Array.from(kelasSet).sort((a, b) => a.localeCompare(b, 'id', { numeric: true })),
    domisiliList: Array.from(domisiliSet).sort((a, b) => a.localeCompare(b, 'id')),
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
