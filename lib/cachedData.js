import { cacheLife, cacheTag } from 'next/cache';
import { getWaka1Data } from './fetchWaka1';
import { getWaka2Absensi } from './fetchWaka2';
import { getDatabaseSantriData } from './fetchDatabaseSantri';
import { getInitialServerData } from './serverFetch';
import {
  getAnggotaServerData,
  getBahsuServerData,
  getKalenderServerData,
} from './sheets';
import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears';

/**
 * ==============================================================================
 * NEXT.JS 16 CACHE COMPONENTS LAYER ('use cache' + cacheLife + cacheTag)
 * ==============================================================================
 * - Mempercepat navigasi & TTFB dari detik-an menjadi instan (< 150ms saat warm)
 *   untuk seluruh halaman publik (WAKA I, WAKA II, WAKA III, Anggota, Bahsu,
 *   Kalender MMD, dan Database Santri).
 * - Seluruh entri di-tag dengan 'waka-mutations' sehingga setiap kali Admin
 *   menyimpan perubahan via /api/waka-mutations atau /api/sheets, cache langsung
 *   di-invalidasi secara instan (revalidateTag('waka-mutations', { expire: 0 })).
 * - Data Keuangan (khusus Admin) TIDAK pernah di-cache di sini.
 */

const PUBLIC_CACHE_PROFILE = {
  stale: 60,
  revalidate: 120,
  expire: 3600,
};

export async function getCachedWaka1Data(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka1', `waka1:${yearId}`);
  return getWaka1Data({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedWaka2Absensi(programSlug, tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka2', `waka2:${programSlug}:${yearId}`);
  return getWaka2Absensi(programSlug, { tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedDatabaseSantriData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'database-santri', `database-santri:${yearId}`);
  return getDatabaseSantriData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedInitialServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'waka3', `waka3:${yearId}`);
  return getInitialServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedAnggotaServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'anggota', `anggota:${yearId}`);
  return getAnggotaServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedBahsuServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'bahsu', `bahsu:${yearId}`);
  return getBahsuServerData({ tahunAjaran: yearId, revalidate: 120 });
}

export async function getCachedKalenderServerData(tahunAjaran = DEFAULT_ACADEMIC_YEAR_ID) {
  'use cache';
  const yearId = resolveAcademicYearId(tahunAjaran);
  cacheLife(PUBLIC_CACHE_PROFILE);
  cacheTag('waka-mutations', 'kalender', `kalender:${yearId}`);
  return getKalenderServerData({ tahunAjaran: yearId, revalidate: 120 });
}
