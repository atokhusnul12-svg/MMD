/**
 * KONFIGURASI SUMBER DATA WAKA I (MULTI TAHUN AJARAN)
 * ===================================================
 * Mengelola konfigurasi data Kesiswaan, Ketertiban & Kedisiplinan Santri
 * Madrasah Islamiyah Darussalamah (MI, MTs, MA).
 *
 * Strategi Pemisahan (Metode B):
 * - Identitas santri dikelola sebagai Master Data bersama (`MASTER_SANTRI`).
 * - Kelas tahunan & rekap takziran bulanan (kolom `Takziran_*` dinamis per bulan)
 *   dipisahkan per tab/spreadsheet untuk setiap Tahun Ajaran.
 */

import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears.js';
import { getDataLinksForYear } from './dataLinks.js';

export const BASE_BULAN_LIST = [
  { id: 'dzulqodah', name: "Dzulqo'dah", shortName: "Dzulqo'dah", colIdx: 7 },
  { id: 'dzulhijjah', name: 'Dzulhijjah', shortName: 'Dzulhijjah', colIdx: 8 },
  { id: 'muharram', name: 'Muharram', shortName: 'Muharram', colIdx: 9 },
  { id: 'shofar', name: 'Shofar', shortName: 'Shofar', colIdx: 10 },
  { id: 'rawai', name: 'Rabiul Awal', shortName: 'R. Awal', colIdx: 11 },
  { id: 'rtsani', name: 'Rabiul Tsani', shortName: 'R. Tsani', colIdx: 12 },
  { id: 'jula', name: 'Jumadal Ula', shortName: 'J. Ula', colIdx: 13 },
];

export const KNOWN_HIJRI_MONTH_META = [
  {
    id: 'dzulqodah',
    name: "Dzulqo'dah",
    shortName: "Dzulqo'dah",
    aliases: ['dzulqodah', 'dzulqadah', 'dzulqoidah', 'dzulqaadah', 'zulqodah'],
  },
  {
    id: 'dzulhijjah',
    name: 'Dzulhijjah',
    shortName: 'Dzulhijjah',
    aliases: ['dzulhijjah', 'zulhijjah'],
  },
  {
    id: 'muharram',
    name: 'Muharram',
    shortName: 'Muharram',
    aliases: ['muharram', 'muharrom'],
  },
  {
    id: 'shofar',
    name: 'Shofar',
    shortName: 'Shofar',
    aliases: ['shofar', 'safar', 'shafar'],
  },
  {
    id: 'rawai',
    name: 'Rabiul Awal',
    shortName: 'R. Awal',
    aliases: ['rawal', 'rawwal', 'rabiulawal', 'rabiulawwal', 'robiulawal', 'robiulawwal', 'rawai'],
  },
  {
    id: 'rtsani',
    name: 'Rabiul Tsani',
    shortName: 'R. Tsani',
    aliases: ['rtsani', 'rakhir', 'rabiultsani', 'rabiulakhir', 'robiultsani', 'robiulakhir'],
  },
  {
    id: 'jula',
    name: 'Jumadal Ula',
    shortName: 'J. Ula',
    aliases: [
      'jula',
      'jawal',
      'jawwal',
      'jumadalula',
      'jumadalawal',
      'jumadalawwal',
      'jumadilula',
      'jumadilawal',
      'jumadilawwal',
    ],
  },
  {
    id: 'jakhir',
    name: 'Jumadal Akhir',
    shortName: 'J. Akhir',
    aliases: [
      'jakhir',
      'jtsani',
      'jtsaniyah',
      'jakhirah',
      'jumadalakhir',
      'jumadalakhirah',
      'jumadaltsani',
      'jumadaltsaniyah',
      'jumadilakhir',
      'jumadilakhirah',
      'jumadiltsani',
      'jumadiltsaniyah',
    ],
  },
  {
    id: 'rajab',
    name: 'Rajab',
    shortName: 'Rajab',
    aliases: ['rajab', 'rojab'],
  },
  {
    id: 'syaban',
    name: "Sya'ban",
    shortName: "Sya'ban",
    aliases: ['syaban', 'syaaban', 'saban'],
  },
  {
    id: 'ramadhan',
    name: 'Ramadhan',
    shortName: 'Ramadhan',
    aliases: ['ramadhan', 'romadhan', 'ramadan', 'romadhon'],
  },
  {
    id: 'syawal',
    name: 'Syawal',
    shortName: 'Syawal',
    aliases: ['syawal', 'syawwal'],
  },
];

export function resolveHijriMonthFromHeader(rawHeader, colIdx) {
  const cleaned = String(rawHeader || '').trim();
  const match = cleaned.match(/^takziran[_\s-]+(.+)$/i);
  if (!match) return null;

  const rawSuffix = match[1].trim();
  const normalizedKey = rawSuffix
    .toLowerCase()
    .replace(/['’`._\-\s]+/g, '');

  const known = KNOWN_HIJRI_MONTH_META.find((m) =>
    m.aliases.includes(normalizedKey)
  );
  if (known) {
    return {
      id: known.id,
      name: known.name,
      shortName: known.shortName,
      colIdx,
    };
  }

  const prettyName = rawSuffix
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: normalizedKey || `bulan_${colIdx}`,
    name: prettyName || `Bulan ${colIdx}`,
    shortName: prettyName || `Bulan ${colIdx}`,
    colIdx,
  };
}

export function getWaka1ConfigForYear(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  const yearId = resolveAcademicYearId(tahunAjaran);
  const links = getDataLinksForYear(yearId);
  const waka1 = links.waka1 || {};

  return {
    tahunAjaran: yearId,
    title: 'WAKA I — Bidang Kesiswaan & Kedisiplinan',
    subtitle:
      'Pusat Pendataan Siswa, Monitoring Ketertiban, dan Rekapitulasi Takziran Bulanan',
    csvUrl: waka1.csvUrl || null,
    editUrl: waka1.editUrl || null,
    isConfigured: Boolean(waka1.csvUrl),
    missingEnvVars: waka1.missingEnvVars || [],
    tingkatList: ['MI', 'MTs', 'MA'],
    bulanList: BASE_BULAN_LIST,
  };
}

export const WAKA1_CONFIG = getWaka1ConfigForYear(DEFAULT_ACADEMIC_YEAR_ID);
