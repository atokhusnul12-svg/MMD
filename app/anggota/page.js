import { Suspense } from 'react';
import { getAnggotaServerData } from '@/lib/sheets';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import AnggotaClient from './AnggotaClient';
import PageLoading from '@/components/ui/PageLoading';

async function AnggotaContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const { data, error } = await getAnggotaServerData({ revalidate: 60, tahunAjaran });

  return (
    <AnggotaClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={data}
      serverError={error}
    />
  );
}

export default function AnggotaPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Data Anggota LBM..." minHeight="min-h-[360px]" />}>
      <AnggotaContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
