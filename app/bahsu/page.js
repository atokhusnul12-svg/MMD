import { Suspense } from 'react';
import { getCachedBahsuServerData } from '@/lib/cachedData';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import BahsuClient from './BahsuClient';
import PageLoading from '@/components/ui/PageLoading';

async function BahsuContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const { data, anggotaList, error } = await getCachedBahsuServerData(tahunAjaran);

  return (
    <BahsuClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={data}
      initialAnggotaList={anggotaList}
      serverError={error}
    />
  );
}

export default function BahsuPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Jadwal Bahtsul Masail..." minHeight="min-h-[360px]" />}>
      <BahsuContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
