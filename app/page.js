import React, { Suspense } from 'react';
import PortalClient from '@/components/portal/PortalClient';
import PageLoading from '@/components/ui/PageLoading';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';

export const metadata = {
  title: 'MMD • HOME — Majlis Musyawaroh Darussalam',
  description:
    'Halaman utama HOME Majlis Musyawaroh Darussalam (MMD), Madrasah Islamiyah Darussalamah, Pondok Pesantren Darussalam Sumbersari Kencong Pare Kediri.',
};

async function HomeContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  return <PortalClient key={tahunAjaran} tahunAjaran={tahunAjaran} />;
}

export default function HomePage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat HOME MMD..." />}>
      <HomeContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
