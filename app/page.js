import React, { Suspense } from 'react';
import HomeFinovaDashboard from '@/components/portal/HomeFinovaDashboard';
import PageLoading from '@/components/ui/PageLoading';
import { getCachedHomeDashboardData } from '@/lib/cachedData';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';

export const metadata = {
  title: 'Beranda — MMD Darussalamah',
  description:
    'Portal Resmi Majlis Musyawaroh Darussalam (MMD), Madrasah Islamiyah Darussalamah, Pondok Pesantren Darussalam Sumbersari Kencong Pare Kediri.',
};

async function HomeContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const dashboardData = await getCachedHomeDashboardData(tahunAjaran);
  return <HomeFinovaDashboard key={tahunAjaran} tahunAjaran={tahunAjaran} data={dashboardData} />;
}

export default function HomePage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Beranda MMD..." minHeight="min-h-[420px]" />}>
      <HomeContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
