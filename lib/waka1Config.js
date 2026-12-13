/**
 * KONFIGURASI SUMBER DATA WAKA I (MULTI TAHUN AJARAN)
 * ===================================================
 * Mengelola konfigurasi data Kesiswaan, Ketertiban & Kedisiplinan Santri
 * Madrasah Islamiyah Darussalamah (MI, MTs, MA).
 *
 * Strategi Pemisahan (Metode B):
 * - Identitas santri dikelola sebagai Master Data bersama (`MASTER_SANTRI`).
 * - Kelas tahunan & rekap takziran bulanan (6 kolom bulan horizontal) dipisahkan
 *   per tab/spreadsheet untuk setiap Tahun Ajaran.
 */

import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears.js';
import { getDataLinksForYear } from './dataLinks.js';

const BASE_BULAN_LIST = [
  { id: 'dzulqodah', name: "Dzulqo'dah", colIdx: 7 },
  { id: 'dzulhijjah', name: 'Dzulhijjah', colIdx: 8 },
  { id: 'muharram', name: 'Muharram', colIdx: 9 },
  { id: 'shofar', name: 'Shofar', colIdx: 10 },
  { id: 'rawai', name: 'Rabiul Awal', colIdx: 11 },
  { id: 'rtsani', name: 'Rabiul Tsani', colIdx: 12 },
];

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
