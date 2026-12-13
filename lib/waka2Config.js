/**
 * KONFIGURASI SUMBER DATA WAKA II MMD (MULTI TAHUN AJARAN)
 * ========================================================
 * Mengelola konfigurasi data untuk 3 program kegiatan:
 * 1. Tafaqquh Aliyah
 * 2. Tafaqquh Tsanawiyah
 * 3. Tarbiyatul Mubahitsin
 *
 * Setiap tahun ajaran memiliki sumber CSV absensi dan URL Google Docs jurnal terpisah
 * agar dokumen dan absensi 2026–2027 tetap utuh sementara 2027–2028 dimulai bersih.
 */

import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears.js';
import { getDataLinksForYear } from './dataLinks.js';

function normalizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed.replace(/\/2PACx-/g, '/2PACX-') : null;
}

const BASE_PROGRAMS = {
  aliyah: {
    id: 'aliyah',
    slug: 'aliyah',
    name: 'Tafaqquh Aliyah',
    shortName: 'Aliyah',
    tingkat: 'Tingkat Madrasah Aliyah (MA)',
    description:
      'Program pendalaman kitab kuning, kajian fiqih lanjutan, dan pelatihan musyawirin tingkat santri Aliyah.',
    tingkatKeywords: ['MA'],
    programKeywords: ['TAFAQQUH'],
    badgeColor: {
      bg: 'bg-[#EBF3EF]',
      text: 'text-[#1D7A6F]',
      border: 'border-[#C2DDD6]',
    },
    iconName: 'GraduationCap',
  },

  tsanawiyah: {
    id: 'tsanawiyah',
    slug: 'tsanawiyah',
    name: 'Tafaqquh Tsanawiyah',
    shortName: 'Tsanawiyah',
    tingkat: 'Tingkat Madrasah Tsanawiyah (MTs)',
    description:
      'Program penguatan kaidah fiqhiyyah dasar-menengah dan literatur turats bagi santri Tsanawiyah.',
    tingkatKeywords: ['MTS'],
    programKeywords: ['TAFAQQUH'],
    badgeColor: {
      bg: 'bg-[#FAF3E6]',
      text: 'text-[#8C6D23]',
      border: 'border-[#ECD8A5]',
    },
    iconName: 'BookMarked',
  },

  mubahitsin: {
    id: 'mubahitsin',
    slug: 'mubahitsin',
    name: 'Tarbiyatul Mubahitsin',
    shortName: 'Mubahitsin',
    tingkat: 'Tingkat MI / MIS & Kaderisasi',
    description:
      'Program pembinaan kader musyawirin pemula dan pengenalan metodologi istinbath hukum Islam sejak dini.',
    tingkatKeywords: ['MI', 'MIS', 'MI-MIS'],
    programKeywords: ['MUBAHITSIN'],
    badgeColor: {
      bg: 'bg-[#EFF5F9]',
      text: 'text-[#2D6A9F]',
      border: 'border-[#BFD5E7]',
    },
    iconName: 'Award',
  },
};

function resolvePerProgramEnv(yearId, slug, kind) {
  if (yearId !== '2027-2028') return null;
  const upper = slug.toUpperCase();
  if (kind === 'csv') {
    if (upper === 'ALIYAH') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_ALIYAH_CSV_URL ||
          process.env.WAKA2_2027_2028_ALIYAH_CSV_URL
      );
    }
    if (upper === 'TSANAWIYAH') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_TSANAWIYAH_CSV_URL ||
          process.env.WAKA2_2027_2028_TSANAWIYAH_CSV_URL
      );
    }
    if (upper === 'MUBAHITSIN') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_MUBAHITSIN_CSV_URL ||
          process.env.WAKA2_2027_2028_MUBAHITSIN_CSV_URL
      );
    }
  }
  if (kind === 'jurnal') {
    if (upper === 'ALIYAH') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_ALIYAH_URL ||
          process.env.WAKA2_2027_2028_JURNAL_ALIYAH_URL
      );
    }
    if (upper === 'TSANAWIYAH') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_TSANAWIYAH_URL ||
          process.env.WAKA2_2027_2028_JURNAL_TSANAWIYAH_URL
      );
    }
    if (upper === 'MUBAHITSIN') {
      return normalizeUrl(
        process.env.NEXT_PUBLIC_WAKA2_2027_2028_JURNAL_MUBAHITSIN_URL ||
          process.env.WAKA2_2027_2028_JURNAL_MUBAHITSIN_URL
      );
    }
  }
  return null;
}

export function getWaka2ProgramsForYear(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  const yearId = resolveAcademicYearId(tahunAjaran);
  const waka2Links = getDataLinksForYear(yearId).waka2 || {};
  const result = {};

  for (const [slug, base] of Object.entries(BASE_PROGRAMS)) {
    const specificCsv = resolvePerProgramEnv(yearId, slug, 'csv');
    const specificJurnal = resolvePerProgramEnv(yearId, slug, 'jurnal');

    const csvUrl = specificCsv || waka2Links.csvUrl || null;
    const jurnalDocUrl = specificJurnal || waka2Links.jurnalDocUrl || null;

    result[slug] = {
      ...base,
      tahunAjaran: yearId,
      csvUrl,
      editUrl: waka2Links.editUrl || null,
      jurnalDocUrl,
      isAbsensiConfigured: Boolean(csvUrl),
      isJurnalConfigured: Boolean(jurnalDocUrl),
    };
  }

  return result;
}

export function getProgramConfigForYear(slug, tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  if (!slug) return null;
  const key = String(slug).toLowerCase().trim();
  const programs = getWaka2ProgramsForYear(tahunAjaran);
  return programs[key] || null;
}

export const WAKA2_PROGRAMS = getWaka2ProgramsForYear(DEFAULT_ACADEMIC_YEAR_ID);

export function getProgramConfig(slug, tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  return getProgramConfigForYear(slug, tahunAjaran);
}

export function getAllProgramSlugs() {
  return Object.keys(BASE_PROGRAMS);
}
