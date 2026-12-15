import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { getKeuanganServerData } from '@/lib/sheets';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/serverAuth';
import KeuanganClient from './KeuanganClient';
import KeuanganAccessDenied from '@/components/KeuanganAccessDenied';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'KEUANGAN • Khusus Admin MMD',
  description:
    'Halaman manajemen dan rekapitulasi keuangan MMD Darussalamah (khusus administrator).',
  robots: {
    index: false,
    follow: false,
  },
};

async function KeuanganContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);

  // Guard sisi server: hentikan prerender/prefetch di sini lalu verifikasi HttpOnly cookie bertanda tangan
  await connection();
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(sessionToken);
  const isAdmin = Boolean(session && session.role === 'admin');

  if (!isAdmin) {
    return <KeuanganAccessDenied tahunAjaran={tahunAjaran} />;
  }

  const { data, error } = await getKeuanganServerData({ revalidate: 60, tahunAjaran });

  return (
    <KeuanganClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={data}
      serverError={error}
    />
  );
}

export default function KeuanganPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat data Keuangan..." minHeight="min-h-[350px]" />}>
      <KeuanganContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
