import React, { Suspense } from 'react';
import { getDatabaseSantriData } from '@/lib/fetchDatabaseSantri';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import DatabaseSantriClient from '@/components/database-santri/DatabaseSantriClient';
import PageLoading from '@/components/ui/PageLoading';

export const metadata = {
  title: 'Database Santri • MMD Darussalamah',
  description:
    'Direktori terpadu santri Madrasah Islamiyah Darussalamah terkelompok berdasarkan angkatan, lengkap dengan riwayat presensi Tafaqquh / Tarbiyatul Mubahitsin, keanggotaan LBM, delegasi Bahtsul Masail, dan catatan takziran musyawaroh.',
};

async function DatabaseSantriContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);

  let initialData = null;
  let serverError = null;
  try {
    initialData = await getDatabaseSantriData({ tahunAjaran, revalidate: 60 });
  } catch (err) {
    console.error(`Error loading Database Santri (${tahunAjaran}):`, err);
    serverError = err?.message || 'Gagal memuat Database Santri.';
  }

  return (
    <DatabaseSantriClient
      key={tahunAjaran}
      tahunAjaran={tahunAjaran}
      initialData={initialData}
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
