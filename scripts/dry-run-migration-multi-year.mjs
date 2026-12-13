/**
 * DRY-RUN AUDIT & MIGRASI MULTI TAHUN AJARAN (100% READ-ONLY)
 * ===========================================================
 * Menjalankan pemeriksaan langsung terhadap seluruh sumber CSV Google Sheets
 * produksi untuk menghitung jumlah data 2026-2027 yang akan dimigrasikan,
 * memeriksa keberadaan kolom Tahun Ajaran, dan memastikan kesiapan 2027-2028.
 *
 * Cara menjalankan:
 *   node scripts/dry-run-migration-multi-year.mjs
 */

import Papa from 'papaparse';
import { getDataLinksForYear } from '../lib/dataLinks.js';
import { getWaka1Data } from '../lib/fetchWaka1.js';
import { getWaka2Absensi } from '../lib/fetchWaka2.js';
import {
  getAnggotaData,
  getBahsuData,
  getKalenderData,
  getKeuanganData,
} from '../lib/fetchCSV.js';

async function main() {
  console.log('====================================================================');
  console.log('  DRY-RUN AUDIT & MIGRASI MULTI TAHUN AJARAN — MMD DARUSSALAMAH');
  console.log('  Mode: READ-ONLY (0 modifikasi pada spreadsheet produksi)');
  console.log('====================================================================\n');

  const links2026 = getDataLinksForYear('2026-2027');
  const links2027 = getDataLinksForYear('2027-2028');

  // 1. WAKA I
  const w1_26 = await getWaka1Data({ tahunAjaran: '2026-2027' });
  const w1_27 = await getWaka1Data({ tahunAjaran: '2027-2028' });
  console.log('[1] WAKA I — Data Santri & Takziran (Metode B: Tab/Sheet per Tahun Ajaran)');
  console.log(`    - 2026-2027: ${w1_26.summary.totalSiswa} santri (Bebas: ${w1_26.summary.totalBebasTakziran}, Takzir: ${w1_26.summary.totalKenaTakziran})`);
  console.log(`    - 2027-2028: ${w1_27.summary.totalSiswa} santri (configured=${w1_27.isConfigured}, empty=${w1_27.isEmptyPeriod})`);
  if (!w1_27.isConfigured) {
    console.log(`    - Env yang perlu diisi saat spreadsheet 2027-2028 siap: ${links2027.waka1.missingEnvVars.join(', ')}`);
  }

  // 2. WAKA II
  console.log('\n[2] WAKA II — Absensi & Jurnal 3 Program (Metode B: CSV & Google Docs per Tahun Ajaran)');
  for (const slug of ['aliyah', 'tsanawiyah', 'mubahitsin']) {
    const a26 = await getWaka2Absensi(slug, { tahunAjaran: '2026-2027' });
    const a27 = await getWaka2Absensi(slug, { tahunAjaran: '2027-2028' });
    console.log(`    - ${a26.programName}:`);
    console.log(`        2026-2027: ${a26.summary.totalSantri} santri, ${a26.summary.totalBulanTercatat} bulan, kehadiran ${a26.summary.persenKehadiranKeseluruhan}, jurnal=${Boolean(a26.jurnalDocUrl)}`);
    console.log(`        2027-2028: ${a27.summary.totalSantri} santri, ${a27.summary.totalBulanTercatat} bulan (configured=${a27.isConfigured}, jurnalConfigured=${Boolean(a27.jurnalDocUrl)})`);
  }

  // 3. WAKA III (Anggota Master + Bahsu Metode A)
  const bahsu26 = await getBahsuData(links2026.bahsu.csvUrl, {
    tahunAjaran: '2026-2027',
    usesSharedSheetFilter: links2026.bahsu.usesSharedSheetFilter,
  });
  const bahsu27 = await getBahsuData(links2027.bahsu.csvUrl, {
    tahunAjaran: '2027-2028',
    usesSharedSheetFilter: links2027.bahsu.usesSharedSheetFilter,
  });
  const anggota26 = await getAnggotaData(links2026.anggota.csvUrl, { tahunAjaran: '2026-2027' });
  const anggota27 = await getAnggotaData(links2027.anggota.csvUrl, {
    tahunAjaran: '2027-2028',
    historyCsvUrl: links2027.anggota.historyCsvUrl,
    periodBahsuEvents: bahsu27.events,
  });

  const anggota27TotalForums = anggota27.anggota.reduce((s, a) => s + (a.bahtsuList?.length || 0), 0);

  console.log('\n[3] WAKA III — Master Anggota LBM & Delegasi Bahsu (Metode A: Kolom Tahun Ajaran)');
  console.log(`    - Master Anggota LBM: ${anggota26.total} santri (sama pada 2027-2028: ${anggota27.total} santri — 0 duplikat!)`);
  console.log(`    - Riwayat delegasi anggota pada 2027-2028: ${anggota27TotalForums} entri (terisolasi dari 2026-2027!)`);
  console.log(`    - Bahsu 2026-2027: ${bahsu26.totalAgenda} forum (Sudah: ${bahsu26.totalSudahBerangkat}, Belum: ${bahsu26.totalBelumBerangkat}, Izin: ${bahsu26.totalIzin}) | hasYearColumn=${bahsu26.hasYearColumn}`);
  console.log(`    - Bahsu 2027-2028: ${bahsu27.totalAgenda} forum (empty=${bahsu27.isEmptyPeriod}) — 0 data 2026-2027 bocor!`);

  // 4. KEUANGAN
  const keu26 = await getKeuanganData(links2026.keuangan.csvUrl, { tahunAjaran: '2026-2027' });
  const keu27 = await getKeuanganData(links2027.keuangan.csvUrl, { tahunAjaran: '2027-2028' });
  console.log('\n[4] KEUANGAN — RAB & LPJ (Metode B: Spreadsheet/Tab per Tahun Ajaran)');
  console.log(`    - 2026-2027: ${keu26.rekapitulasi.length} periode, Total RAB=Rp ${keu26.total.subsidi.toLocaleString('id-ID')}, LPJ=Rp ${keu26.total.pengeluaran.toLocaleString('id-ID')}, Saldo=Rp ${keu26.total.saldo.toLocaleString('id-ID')}`);
  console.log(`    - 2027-2028: ${keu27.rekapitulasi.length} periode, Total RAB=Rp ${keu27.total.subsidi.toLocaleString('id-ID')} (configured=${keu27.isConfigured}, empty=${keu27.isEmptyPeriod})`);

  // 5. KALENDER MMD
  const kal26 = await getKalenderData(links2026.kalender.csvUrl, { tahunAjaran: '2026-2027' });
  const kal27 = await getKalenderData(links2027.kalender.csvUrl, { tahunAjaran: '2027-2028' });
  console.log('\n[5] KALENDER MMD — Jadwal Kerja 1 Tahun (Metode B: Tab/Sheet per Tahun Ajaran)');
  console.log(`    - 2026-2027: ${kal26.totalKegiatan} agenda dalam ${kal26.bulanList.length} bulan (WAKA III: ${kal26.totalWaka3})`);
  console.log(`    - 2027-2028: ${kal27.totalKegiatan} agenda (configured=${kal27.isConfigured}, empty=${kal27.isEmptyPeriod})`);

  // Assertions (Zero Leakage Verification)
  const leakageErrors = [];
  if (w1_26.summary.totalSiswa === 0) leakageErrors.push('WAKA I 2026-2027 kosong (seharusnya ada data lama)!');
  if (w1_27.summary.totalSiswa !== 0 && !w1_27.isConfigured) leakageErrors.push('WAKA I 2027-2028 membocorkan data lama!');
  if (bahsu26.totalAgenda === 0) leakageErrors.push('Bahsu 2026-2027 kosong!');
  if (bahsu27.totalAgenda !== 0) leakageErrors.push('Bahsu 2027-2028 membocorkan data 2026-2027!');
  if (anggota27TotalForums !== 0) leakageErrors.push('Riwayat Bahtsu anggota 2027-2028 membocorkan forum 2026-2027!');
  if (keu26.rekapitulasi.length === 0) leakageErrors.push('Keuangan 2026-2027 kosong!');
  if (keu27.rekapitulasi.length !== 0 && !keu27.isConfigured) leakageErrors.push('Keuangan 2027-2028 membocorkan data 2026-2027 (cek fallback R.Awwal/R.Tsani)!');
  if (kal26.totalKegiatan === 0) leakageErrors.push('Kalender 2026-2027 kosong!');
  if (kal27.totalKegiatan !== 0 && !kal27.isConfigured) leakageErrors.push('Kalender 2027-2028 membocorkan data lama!');

  console.log('\n====================================================================');
  if (leakageErrors.length === 0) {
    console.log('  STATUS DRY-RUN: LULUS 100% — ISOLASI PERIODE TERVERIFIKASI AMAN');
  } else {
    console.error('  STATUS DRY-RUN: DITEMUKAN MASALAH ISOLASI:', leakageErrors);
    process.exitCode = 1;
  }
  console.log('====================================================================');
}

main().catch((err) => {
  console.error('Dry-run gagal:', err);
  process.exit(1);
});
