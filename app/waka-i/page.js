import React, { Suspense } from 'react';
import { getWaka1Data } from '@/lib/fetchWaka1';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import Waka1Client from '@/components/waka1/Waka1Client';
import Waka1Skeleton from '@/components/waka1/Waka1Skeleton';

export const metadata = {
  title: 'Data Santri dan Takziran • WAKA I MMD',
  description:
    'Sistem pendataan santri dan monitoring catatan kedisiplinan santri Madrasah Islamiyah Darussalamah (MI, MTs, MA).',
};

async function Waka1Content({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);

  let initialData = null;
  let serverError = null;
  try {
    initialData = await getWaka1Data({ revalidate: 60, tahunAjaran });
  } catch (err) {
    console.error(`Error fetching initial WAKA I data (${tahunAjaran}):`, err);
    serverError = err?.message || 'Gagal memuat data WAKA I dari Google Sheets.';
  }

  return (
    <Waka1Client
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={initialData}
      serverError={serverError}
    />
  );
}

export default function Waka1Page({ searchParams }) {
  return (
    <Suspense fallback={<Waka1Skeleton />}>
      <Waka1Content searchParamsPromise={searchParams} />
    </Suspense>
  );
}
