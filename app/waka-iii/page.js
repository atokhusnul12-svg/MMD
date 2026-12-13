import { Suspense } from 'react';
import { getInitialServerData } from '@/lib/serverFetch';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import DashboardClient from '@/app/DashboardClient';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'WAKA III • Lembaga Bahtsul Masail & Kalender Kerja MMD',
  description:
    'Pusat pembinaan anggota santri LBM, kalender kerja madrasah, delegasi musyawarah bahtsul masail, dan transparansi anggaran belanja WAKA III.',
};

async function Waka3Content({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const initialData = await getInitialServerData({ tahunAjaran, revalidate: 60 });

  return (
    <DashboardClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={initialData}
    />
  );
}

export default function Waka3DashboardPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat data WAKA III..." />}>
      <Waka3Content searchParamsPromise={searchParams} />
    </Suspense>
  );
}
