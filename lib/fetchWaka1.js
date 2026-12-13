import Papa from 'papaparse';
import { fetchRawCSV } from './fetchCSV.js';
import { getWaka1ConfigForYear } from './waka1Config.js';
import {
  DEFAULT_ACADEMIC_YEAR_ID,
  normalizeAcademicYearId,
  resolveAcademicYearId,
} from './academicYears.js';

function clean(val) {
  return val !== null && val !== undefined ? String(val).trim() : '';
}

function buildEmptyWaka1Result(config, isConfigured = false) {
  return {
    tahunAjaran: config.tahunAjaran,
    title: config.title,
    subtitle: config.subtitle,
    sourceUrl: config.csvUrl,
    editUrl: config.editUrl,
    isConfigured,
    isEmptyPeriod: true,
    missingEnvVars: config.missingEnvVars || [],
    bulanList: config.bulanList,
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
    monthlyCounts: {
      dzulqodah: 0,
      dzulhijjah: 0,
      muharram: 0,
      shofar: 0,
      rawai: 0,
      rtsani: 0,
    },
  };
}

export async function getWaka1Data(options = {}) {
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const config = getWaka1ConfigForYear(yearId);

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

  const headerRow = (allRows[headerIdx] || []).map((h) => clean(h).toLowerCase());
  const colTahunAjaran = headerRow.findIndex(
    (h) => h === 'tahun ajaran' || h === 'tahun_ajaran' || h === 'periode'
  );
  const dataRows = allRows.slice(headerIdx + 1);

  if (dataRows.length === 0) {
    return buildEmptyWaka1Result(config, true);
  }

  const students = [];
  const tingkatStats = {
    MI: { total: 0, bebas: 0, takzir: 0 },
    MTs: { total: 0, bebas: 0, takzir: 0 },
    MA: { total: 0, bebas: 0, takzir: 0 },
  };

  const monthlyCounts = {
    dzulqodah: 0,
    dzulhijjah: 0,
    muharram: 0,
    shofar: 0,
    rawai: 0,
    rtsani: 0,
  };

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
    const dataTakziran = clean(r[5]);
    const jmlTakziranRaw = clean(r[6]);

    // Abaikan baris kosong atau baris judul/rekap yang tidak valid
    if (!nama || nama.toUpperCase().startsWith('DATA') || nama.toUpperCase().startsWith('TOTAL')) {
      return;
    }

    const jmlTakziran = parseInt(jmlTakziranRaw, 10) || 0;
    const isDzulqodah = clean(r[7]).toUpperCase() === 'YA';
    const isDzulhijjah = clean(r[8]).toUpperCase() === 'YA';
    const isMuharram = clean(r[9]).toUpperCase() === 'YA';
    const isShofar = clean(r[10]).toUpperCase() === 'YA';
    const isRawai = clean(r[11]).toUpperCase() === 'YA';
    const isRtsani = clean(r[12]).toUpperCase() === 'YA';

    if (isDzulqodah) monthlyCounts.dzulqodah++;
    if (isDzulhijjah) monthlyCounts.dzulhijjah++;
    if (isMuharram) monthlyCounts.muharram++;
    if (isShofar) monthlyCounts.shofar++;
    if (isRawai) monthlyCounts.rawai++;
    if (isRtsani) monthlyCounts.rtsani++;

    if (domisili) domisiliSet.add(domisili);
    if (kelas) kelasSet.add(kelas);

    // Statistik per tingkat
    const tKey = tingkat.toUpperCase().includes('MTS')
      ? 'MTs'
      : tingkat.toUpperCase().includes('MA')
      ? 'MA'
      : 'MI';

    if (tingkatStats[tKey]) {
      tingkatStats[tKey].total++;
      if (jmlTakziran === 0) tingkatStats[tKey].bebas++;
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
      dataTakziran: dataTakziran || '—',
      jmlBulanTakziran: jmlTakziran,
      isBebasTakziran: jmlTakziran === 0,
      isPerhatianKhusus: jmlTakziran >= 3,
      takziranBulanan: {
        dzulqodah: isDzulqodah,
        dzulhijjah: isDzulhijjah,
        muharram: isMuharram,
        shofar: isShofar,
        rawai: isRawai,
        rtsani: isRtsani,
      },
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
    bulanList: config.bulanList,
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
