import { Suspense } from 'react';
import { getKalenderServerData } from '@/lib/sheets';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import KalenderMmdClient from '../kalender-mmd/KalenderMmdClient';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'Kalender MMD • Jadwal Agenda & Kalender Kerja Madrasah',
  description:
    'Pusat informasi dan jadwal kalender kerja Majlis Musyawaroh Darussalam (MMD), kegiatan madrasah, musyawarah, ujian, dan rutinitas santri.',
};

async function KalenderAliasContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const { data, error } = await getKalenderServerData({ revalidate: 60, tahunAjaran });

  return (
    <KalenderMmdClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={data}
      serverError={error}
    />
  );
}

export default function KalenderPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Kalender MMD..." minHeight="min-h-[350px]" />}>
      <KalenderAliasContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
