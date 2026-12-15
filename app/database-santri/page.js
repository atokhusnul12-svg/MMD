import React, { Suspense } from 'react';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { getCachedDatabaseSantriData } from '@/lib/cachedData';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/serverAuth';
import DatabaseSantriClient from '@/components/database-santri/DatabaseSantriClient';
import DatabaseSantriAccessDenied from '@/components/DatabaseSantriAccessDenied';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'Database Santri • Khusus Admin MMD',
  description:
    'Direktori terpadu santri Madrasah Islamiyah Darussalamah (khusus administrator).',
  robots: {
    index: false,
    follow: false,
  },
};

async function DatabaseSantriContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const rawQ = Array.isArray(sp?.q) ? sp.q[0] : sp?.q;
  const rawAngkatan = Array.isArray(sp?.angkatan) ? sp.angkatan[0] : sp?.angkatan;
  const initialQuery = typeof rawQ === 'string' ? rawQ.trim() : '';
  const initialAngkatan = typeof rawAngkatan === 'string' && rawAngkatan.trim() ? rawAngkatan.trim() : 'ALL';

  // Guard sisi server: hentikan prerender/prefetch di sini lalu verifikasi HttpOnly cookie bertanda tangan
  await connection();
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(sessionToken);
  const isAdmin = Boolean(session && session.role === 'admin');

  if (!isAdmin) {
    const nextParams = new URLSearchParams();
    if (initialQuery) nextParams.set('q', initialQuery);
    if (initialAngkatan && initialAngkatan !== 'ALL') nextParams.set('angkatan', initialAngkatan);
    const qs = nextParams.toString();
    const nextPath = qs ? `/database-santri?${qs}` : '/database-santri';
    return <DatabaseSantriAccessDenied tahunAjaran={tahunAjaran} nextPath={nextPath} />;
  }

  let initialData = null;
  let serverError = null;
  try {
    initialData = await getCachedDatabaseSantriData(tahunAjaran);
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION') throw err;
    console.error(`Error loading Database Santri (${tahunAjaran}):`, err);
    serverError = err?.message || 'Gagal memuat Database Santri.';
  }

  return (
    <DatabaseSantriClient
      key={`${tahunAjaran}|${initialQuery}|${initialAngkatan}`}
      tahunAjaran={tahunAjaran}
      initialData={initialData}
      initialQuery={initialQuery}
      initialAngkatan={initialAngkatan}
      serverError={serverError}
    />
  );
}

export default function DatabaseSantriPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Database Santri Terpadu..." minHeight="min-h-[380px]" />}>
      <DatabaseSantriContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
