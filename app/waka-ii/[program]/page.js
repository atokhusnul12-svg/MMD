import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import ProgramDetailClient from '@/components/waka2/ProgramDetailClient';
import {
  getProgramConfigForYear,
  getAllProgramSlugs,
} from '@/lib/waka2Config';
import { getWaka2Absensi } from '@/lib/fetchWaka2';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';
import ProgramDetailSkeleton from '@/components/waka2/ProgramDetailSkeleton';

export async function generateStaticParams() {
  return getAllProgramSlugs().map((slug) => ({
    program: slug,
  }));
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const config = getProgramConfigForYear(resolvedParams?.program);
  if (!config) {
    return {
      title: 'Program Tidak Ditemukan • WAKA II MMD',
    };
  }

  return {
    title: `${config.name} • WAKA II MMD`,
    description: config.description,
  };
}

async function ProgramDetailContent({ programPromise, searchParamsPromise }) {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([
    programPromise,
    searchParamsPromise,
  ]);
  const programSlug = resolvedParams?.program;
  const tahunAjaran = extractAcademicYearFromSearchParams(resolvedSearchParams);
  const config = getProgramConfigForYear(programSlug, tahunAjaran);

  if (!config) {
    notFound();
  }

  let absensiData = null;
  let serverError = null;

  try {
    absensiData = await getWaka2Absensi(config.id, { revalidate: 60, tahunAjaran });
  } catch (err) {
    console.error(`Gagal memuat absensi server untuk program ${config.id} (${tahunAjaran}):`, err);
    serverError =
      err?.message ||
      'Gagal memuat data absensi dari Google Sheets. Silakan periksa koneksi atau tautan sumber CSV.';
  }

  return (
    <ProgramDetailClient
      key={`${config.id}-${tahunAjaran}`}
      tahunAjaran={tahunAjaran}
      program={config}
      initialData={absensiData}
      serverError={serverError}
    />
  );
}

export default function ProgramDetailPage({ params, searchParams }) {
  return (
    <Suspense fallback={<ProgramDetailSkeleton />}>
      <ProgramDetailContent
        programPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
