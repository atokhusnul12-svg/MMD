/**
 * PENGUJIAN OTOMATIS SISTEM MULTI TAHUN AJARAN — MMD DARUSSALAMAH
 * ===============================================================
 * Memverifikasi seluruh 10 kriteria wajib pada sistem Multi Tahun Ajaran:
 *  - Master konfigurasi & URL preservation (tahunAjaran + tab)
 *  - Isolasi data 2026-2027 vs 2027-2028 di semua 5 modul (WAKA I, WAKA II, WAKA III, Keuangan, Kalender)
 *  - Simulasi penambahan data baru ke 2027-2028 tanpa memengaruhi 2026-2027
 *  - Anti-duplikasi Master Anggota LBM & isolasi riwayat delegasi per periode
 *  - Validasi Edit URL per periode (2027-2028 tidak pernah mengarah ke sheet 2026-2027)
 *  - Validasi server API `/api/sheets` (jika server lokal berjalan pada TEST_BASE_URL)
 *
 * Cara menjalankan:
 *   node scripts/test-multi-year.mjs
 */

import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {
  ACADEMIC_YEARS,
  DEFAULT_ACADEMIC_YEAR_ID,
  buildHrefWithAcademicYear,
  getAcademicYear,
  isValidAcademicYearId,
  resolveAcademicYearId,
} from '../lib/academicYears.js';
import { getDataLinksForYear } from '../lib/dataLinks.js';
import { getProgramConfigForYear } from '../lib/waka2Config.js';
import { getWaka1Data } from '../lib/fetchWaka1.js';
import { getWaka2Absensi } from '../lib/fetchWaka2.js';
import {
  getAnggotaData,
  getBahsuData,
  getKalenderData,
  getKeuanganData,
} from '../lib/fetchCSV.js';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    console.error(`  ❌ ${name}`);
    console.error(`     -> ${err.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  console.log('==================================================================');
  console.log('  SUITE PENGUJIAN MULTI TAHUN AJARAN — MMD DARUSSALAMAH');
  console.log('==================================================================\n');

  console.log('[A] Master Konfigurasi & URL Routing');
  await test('Master ACADEMIC_YEARS memiliki 2026-2027 (current, default) & 2027-2028 (upcoming, non-default)', () => {
    const y26 = ACADEMIC_YEARS.find((y) => y.id === '2026-2027');
    const y27 = ACADEMIC_YEARS.find((y) => y.id === '2027-2028');
    assert.ok(y26 && y27);
    assert.equal(y26.status, 'current');
    assert.equal(y26.isDefault, true);
    assert.equal(y27.status, 'upcoming');
    assert.equal(y27.isDefault, false);
    assert.equal(DEFAULT_ACADEMIC_YEAR_ID, '2026-2027');
  });

  await test('Validasi ketat ID tahun ajaran menolak input tidak sah', () => {
    assert.equal(isValidAcademicYearId('2026-2027'), true);
    assert.equal(isValidAcademicYearId('2027-2028'), true);
    assert.equal(isValidAcademicYearId('2027–2028'), true);
    assert.equal(isValidAcademicYearId('2099-2100'), false);
    assert.equal(isValidAcademicYearId(''), false);
    assert.equal(resolveAcademicYearId('invalid'), '2026-2027');
  });

  await test('buildHrefWithAcademicYear mempertahankan parameter query lain (mis. tab=jurnal) dan hash', () => {
    const url1 = buildHrefWithAcademicYear('/waka-ii/aliyah?tab=jurnal', '2027-2028');
    assert.equal(url1, '/waka-ii/aliyah?tab=jurnal&tahunAjaran=2027-2028');
    const url2 = buildHrefWithAcademicYear('/waka-iii?tahunAjaran=2026-2027#waka3-bahsu', '2027-2028');
    assert.equal(url2, '/waka-iii?tahunAjaran=2027-2028#waka3-bahsu');
  });

  console.log('\n[B] Isolasi Sumber Data & Tombol Edit di Sheets');
  await test('Edit URL 2027-2028 tidak pernah jatuh ke URL spreadsheet 2026-2027', () => {
    const l26 = getDataLinksForYear('2026-2027');
    const l27 = getDataLinksForYear('2027-2028');
    assert.ok(l26.bahsu.editUrl.includes('1WzcN4eAqKNfGQVIO'));
    assert.ok(l26.keuangan.editUrl.includes('1aiOhu-06XW4U2WYQWl0WKuIqyiFG5CE6'));
    assert.ok(l26.kalender.editUrl.includes('1W8esndDx5uyjaKmrGpnwV6t56jTM_Gnt'));

    // Saat env 2027-2028 belum diatur, editUrl HARUS null (bukan URL 2026-2027!)
    assert.notEqual(l27.bahsu.editUrl, l26.bahsu.editUrl);
    assert.notEqual(l27.keuangan.editUrl, l26.keuangan.editUrl);
    assert.notEqual(l27.kalender.editUrl, l26.kalender.editUrl);
    assert.notEqual(l27.waka1.csvUrl, l26.waka1.csvUrl);
    assert.notEqual(l27.waka2.csvUrl, l26.waka2.csvUrl);
    assert.notEqual(l27.waka2.jurnalDocUrl, l26.waka2.jurnalDocUrl);
    assert.equal(l27.keuangan.detailSheets.length, 0);
  });

  await test('WAKA II Jurnal Google Docs terpisah antara 2026-2027 dan 2027-2028', () => {
    for (const slug of ['aliyah', 'tsanawiyah', 'mubahitsin']) {
      const p26 = getProgramConfigForYear(slug, '2026-2027');
      const p27 = getProgramConfigForYear(slug, '2027-2028');
      assert.ok(p26.jurnalDocUrl);
      assert.equal(p27.jurnalDocUrl, null);
    }
  });

  console.log('\n[C] Pengujian Live Data 2026-2027 vs 2027-2028 (Seluruh 5 Modul)');
  const l26 = getDataLinksForYear('2026-2027');
  const l27 = getDataLinksForYear('2027-2028');

  await test('WAKA I: 2026-2027 memuat data lama + 84 santri Jumadal Ula (7 bulan), 2027-2028 kosong bersih', async () => {
    const d26 = await getWaka1Data({ tahunAjaran: '2026-2027' });
    const d27 = await getWaka1Data({ tahunAjaran: '2027-2028' });
    assert.ok(d26.summary.totalSiswa > 1000, `Expected >1000 students, got ${d26.summary.totalSiswa}`);
    assert.ok(d26.bulanList.some((b) => b.id === 'jula' && b.name === 'Jumadal Ula'));
    assert.equal(d26.monthlyCounts.jula, 84);
    assert.equal(d26.summary.totalKenaTakziran, 263);
    assert.equal(d26.summary.totalBebasTakziran, 835);
    assert.equal(d26.summary.totalPerhatianKhusus, 81);
    const sample = d26.students.find((s) => s.nama === 'Artsanindra Faizal Rahman');
    assert.ok(sample, 'Sample student Artsanindra Faizal Rahman not found');
    assert.equal(sample.takziranBulanan.jula, true);
    assert.equal(sample.totalTakziran, sample.jmlBulanTakziran);
    assert.equal(sample.totalTakziran, 2); // Dzulhijjah + Jumadal Ula

    assert.equal(d27.summary.totalSiswa, 0);
    assert.equal(d27.monthlyCounts.jula, 0);
    assert.equal(d27.isEmptyPeriod, true);
  });

  await test('WAKA II: 3 program 2026-2027 aktif penuh, 2027-2028 kosong bersih', async () => {
    for (const slug of ['aliyah', 'tsanawiyah', 'mubahitsin']) {
      const d26 = await getWaka2Absensi(slug, { tahunAjaran: '2026-2027' });
      const d27 = await getWaka2Absensi(slug, { tahunAjaran: '2027-2028' });
      assert.ok(d26.summary.totalSantri > 0);
      assert.equal(d27.summary.totalSantri, 0);
      assert.equal(d27.isEmptyPeriod, true);
    }
  });

  await test('WAKA III: Master Anggota tidak duplikat; riwayat Bahsu & statistik forum terisolasi per periode', async () => {
    const b26 = await getBahsuData(l26.bahsu.csvUrl, {
      tahunAjaran: '2026-2027',
      usesSharedSheetFilter: true,
    });
    const b27 = await getBahsuData(l27.bahsu.csvUrl, {
      tahunAjaran: '2027-2028',
      usesSharedSheetFilter: true,
    });
    const a26 = await getAnggotaData(l26.anggota.csvUrl, { tahunAjaran: '2026-2027' });
    const a27 = await getAnggotaData(l27.anggota.csvUrl, {
      tahunAjaran: '2027-2028',
      periodBahsuEvents: b27.events,
    });

    assert.ok(b26.totalAgenda > 0);
    assert.equal(b27.totalAgenda, 0);
    assert.equal(a26.total, a27.total);
    // Pastikan tidak ada duplikasi ID anggota
    const uniqueIds = new Set(a27.anggota.map((a) => a.id));
    assert.equal(uniqueIds.size, a27.total);
    // Pastikan riwayat forum 2026-2027 tidak bocor ke profil anggota di 2027-2028
    const total27History = a27.anggota.reduce((acc, a) => acc + a.bahtsuList.length, 0);
    assert.equal(total27History, 0);
  });

  await test('KEUANGAN: 2026-2027 memuat 5 periode RAB/LPJ, 2027-2028 kosong (0 kebocoran hardcode R.Awwal/R.Tsani)', async () => {
    const k26 = await getKeuanganData(l26.keuangan.csvUrl, { tahunAjaran: '2026-2027' });
    const k27 = await getKeuanganData(l27.keuangan.csvUrl, { tahunAjaran: '2027-2028' });
    assert.ok(k26.rekapitulasi.length >= 5);
    assert.ok(k26.total.subsidi > 0);
    assert.equal(k27.rekapitulasi.length, 0);
    assert.equal(k27.total.subsidi, 0);
    assert.equal(k27.total.pengeluaran, 0);
    assert.equal(k27.isEmptyPeriod, true);
  });

  await test('KALENDER MMD: 2026-2027 memuat >400 agenda, 2027-2028 dimulai 0 agenda', async () => {
    const c26 = await getKalenderData(l26.kalender.csvUrl, { tahunAjaran: '2026-2027' });
    const c27 = await getKalenderData(l27.kalender.csvUrl, { tahunAjaran: '2027-2028' });
    assert.ok(c26.totalKegiatan > 400);
    assert.equal(c27.totalKegiatan, 0);
    assert.equal(c27.isEmptyPeriod, true);
  });

  console.log('\n[D] Simulasi Penambahan Data Baru 2027-2028 Tanpa Mengubah 2026-2027');
  await test('Menambahkan baris Bahsu berlabel 2027-2028 hanya muncul di 2027-2028 dan tidak mengubah 2026-2027', async () => {
    // Simulasi fetch global dengan CSV gabungan yang memiliki kolom F "Tahun Ajaran"
    const mockCsv = [
      ['JADWAL & DELEGASI BAHTSUL MASAIL (LBM)', '', '', '', '', ''],
      ['No.', 'Bahtsul Masail', 'Tanggal', 'Delegasi', 'Keterangan', 'Tahun Ajaran'],
      ['1', 'Forum Lama 2026', '18 Mei 2026 M.', '1. Muhammad Thohir', 'SUDAH', '2026-2027'],
      ['2', 'Forum Lama Tanpa Label', '22 Juni 2026 M.', '1. Izza Nur Muhammad', 'SUDAH', ''],
      ['1', 'Forum Baru Perdana 2027', '15 Mei 2027 M.', '1. Muhammad Aufilana Zulfa Hasan', 'BELUM', '2027-2028'],
    ]
      .map((row) => row.map((v) => `"${v}"`).join(','))
      .join('\n');

    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(mockCsv, { status: 200, headers: { 'Content-Type': 'text/csv' } });
    try {
      const res26 = await getBahsuData('https://docs.google.com/spreadsheets/mock', {
        tahunAjaran: '2026-2027',
        usesSharedSheetFilter: true,
      });
      const res27 = await getBahsuData('https://docs.google.com/spreadsheets/mock', {
        tahunAjaran: '2027-2028',
        usesSharedSheetFilter: true,
      });

      assert.equal(res26.totalAgenda, 2);
      assert.equal(res26.events.some((e) => e.acara.includes('2027')), false);
      assert.equal(res27.totalAgenda, 1);
      assert.equal(res27.events[0].acara, 'Forum Baru Perdana 2027');
      assert.equal(res27.events[0].statusKeberangkatan, 'BELUM_BERANGKAT');
      assert.equal(res27.totalBelumBerangkat, 1);
      assert.equal(res27.totalSudahBerangkat, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  // Optional live server API tests if TEST_BASE_URL is provided
  if (process.env.TEST_BASE_URL) {
    const base = process.env.TEST_BASE_URL.replace(/\/$/, '');
    console.log(`\n[E] Pengujian HTTP Live Server (${base})`);

    await test('API /api/sheets menolak tahunAjaran tidak valid dengan HTTP 400', async () => {
      const r = await fetch(`${base}/api/sheets?type=bahsu&tahunAjaran=1999-2000`);
      assert.equal(r.status, 400);
    });

    await test('API /api/sheets?type=kalender&tahunAjaran=2027-2028 mengembalikan CSV kosong & header X-Period-Configured=false', async () => {
      const r = await fetch(`${base}/api/sheets?type=kalender&tahunAjaran=2027-2028`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('x-academic-year'), '2027-2028');
      assert.equal(r.headers.get('x-period-configured'), 'false');
      const txt = await r.text();
      assert.equal(txt.trim(), '');
    });

    await test('API /api/sheets menolak akses anonim data Keuangan (type=keuangan & URL langsung) dengan HTTP 403', async () => {
      const rType = await fetch(`${base}/api/sheets?type=keuangan&tahunAjaran=2026-2027`);
      assert.equal(rType.status, 403);
      const rType27 = await fetch(`${base}/api/sheets?type=keuangan&tahunAjaran=2027-2028`);
      assert.equal(rType27.status, 403);
      const rUrl = await fetch(
        `${base}/api/sheets?url=${encodeURIComponent(l26.keuangan.csvUrl)}`
      );
      assert.equal(rUrl.status, 403);
    });

    await test('Halaman /keuangan & /waka-iii tidak membocorkan data Keuangan ke pengunjung anonim', async () => {
      const kAnon = await fetch(`${base}/keuangan?tahunAjaran=2026-2027`);
      assert.equal(kAnon.status, 200);
      const kHtml = await kAnon.text();
      assert.ok(kHtml.includes('Halaman Keuangan Hanya untuk Admin'), 'Lock screen tidak muncul untuk anonim');
      assert.equal(kHtml.includes('73.438.000'), false, 'Nominal keuangan bocor ke anonim di /keuangan!');
      assert.equal(kHtml.includes('14.448.000'), false, 'Nominal keuangan bocor ke anonim di /keuangan!');

      const w3Anon = await fetch(`${base}/waka-iii?tahunAjaran=2026-2027`);
      assert.equal(w3Anon.status, 200);
      const w3Html = await w3Anon.text();
      assert.equal(w3Html.includes('73.438.000'), false, 'Data keuangan bocor di RSC payload /waka-iii!');
    });

    await test('Admin terotentikasi dapat mengakses /keuangan (2026-2027 penuh, 2027-2028 kosong) & /api/sheets?type=keuangan', async () => {
      const loginRes = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: process.env.ADMIN_USERNAME || 'MMD',
          password: process.env.ADMIN_PASSWORD || 'WAKA3',
        }),
      });
      assert.equal(loginRes.status, 200, 'Login admin gagal saat pengujian');
      const setCookie = loginRes.headers.get('set-cookie') || '';
      const cookieMatch = setCookie.match(/waka3_admin_session=([^;]+)/i);
      assert.ok(cookieMatch, 'Cookie sesi admin tidak ditemukan');
      const cookieHeader = `waka3_admin_session=${cookieMatch[1]}`;

      const csvAuth = await fetch(`${base}/api/sheets?type=keuangan&tahunAjaran=2026-2027`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(csvAuth.status, 200);
      const csvText = await csvAuth.text();
      assert.ok(csvText.length > 50, 'CSV Keuangan untuk admin kosong');

      const k26Auth = await fetch(`${base}/keuangan?tahunAjaran=2026-2027`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(k26Auth.status, 200);
      const k26Html = await k26Auth.text();
      assert.ok(k26Html.includes('Ringkasan Keuangan RAB'), 'Konten Keuangan tidak muncul untuk admin');
      assert.equal(k26Html.includes('Halaman Keuangan Hanya untuk Admin'), false);

      const k27Auth = await fetch(`${base}/keuangan?tahunAjaran=2027-2028`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(k27Auth.status, 200);
      const k27Html = await k27Auth.text();
      assert.ok(k27Html.includes('Ringkasan Keuangan RAB'), 'Header Keuangan 2027-2028 tidak muncul untuk admin');
      assert.equal(k27Html.includes('73.438.000'), false, 'Keuangan 2026-2027 bocor ke 2027-2028!');
    });

    await test('Seluruh rute merespons HTTP 200 pada 2026-2027 dan 2027-2028', async () => {
      const routes = [
        '/',
        '/waka-i',
        '/waka-ii',
        '/waka-ii/aliyah',
        '/waka-ii/aliyah?tab=jurnal',
        '/waka-ii/tsanawiyah',
        '/waka-ii/mubahitsin',
        '/waka-iii',
        '/anggota',
        '/bahsu',
        '/keuangan',
        '/kalender-mmd',
        '/kalender',
        '/login',
      ];
      for (const year of ['2026-2027', '2027-2028']) {
        for (const rt of routes) {
          const sep = rt.includes('?') ? '&' : '?';
          const url = `${base}${rt}${sep}tahunAjaran=${year}`;
          const res = await fetch(url);
          assert.equal(res.status, 200, `Route failed: ${url} (HTTP ${res.status})`);
          const html = await res.text();
          // Verifikasi label periode tampil di HTML
          assert.ok(
            html.includes(year === '2026-2027' ? '2026–2027' : '2027–2028'),
            `Missing period label on ${url}`
          );
          // Verifikasi untuk 2027-2028 tidak ada data keuangan 2026-2027 yang bocor
          if (year === '2027-2028' && rt === '/keuangan') {
            assert.equal(html.includes('73.438.000'), false, 'Keuangan 2026-2027 bocor ke 2027-2028!');
          }
          if (year === '2027-2028' && rt === '/kalender-mmd') {
            assert.equal(html.includes('Buka kantor MMD'), false, 'Kalender 2026-2027 bocor ke 2027-2028!');
          }
          if (year === '2027-2028' && rt === '/waka-i') {
            assert.equal(html.includes('Ashfa Syifa'), false, 'WAKA I 2026-2027 bocor ke 2027-2028!');
          }
          if (year === '2027-2028' && rt === '/bahsu') {
            assert.equal(html.includes('PP. Salafiyah Kholidiyah'), false, 'Bahsu 2026-2027 bocor ke 2027-2028!');
          }
        }
      }
    });
  }

  console.log('\n==================================================================');
  console.log(`  HASIL: ${passed} pengujian selesai${process.exitCode ? ' (ADA GAGAL)' : ' — SEMUA LULUS!'}`);
  console.log('==================================================================');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
