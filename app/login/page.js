import React, { Suspense } from 'react';
import LoginClient from './LoginClient';
import PageLoading from '@/components/ui/PageLoading';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';

export const metadata = {
  title: 'Login Pengurus • MMD Darussalamah',
  description: 'Halaman otentikasi pengurus Majlis Musyawaroh Darussalam (MMD).',
};

async function LoginContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  return <LoginClient key={tahunAjaran} tahunAjaran={tahunAjaran} />;
}

export default function LoginPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat halaman login..." minHeight="min-h-[300px]" />}>
      <LoginContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
