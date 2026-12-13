import { Suspense } from 'react';
import { getKeuanganServerData } from '@/lib/sheets';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import KeuanganClient from './KeuanganClient';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'KEUANGAN • Transparansi Anggaran Kas, RAB & LPJ MMD',
  description:
    'Pusat transparansi dan akuntabilitas keuangan MMD Darussalamah, rekapitulasi anggaran subsidi masuk (RAB), realisasi belanja berkala (LPJ), dan saldo kas.',
};

async function KeuanganContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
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
