import React, { Suspense } from 'react';
import LoginClient from './LoginClient';
import PageLoading from '@/components/ui/PageLoading';
import { extractAcademicYearFromSearchParams } from '@/lib/academicYears';

export const metadata = {
  title: 'Login Pengurus • MMD Darussalamah',
  description: 'Halaman otentikasi pengurus Majlis Musyawaroh Darussalam (MMD).',
};

function sanitizeNextPath(rawNext) {
  if (!rawNext || typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  // Hanya izinkan path internal yang aman (cegah Open Redirect)
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('://')
  ) {
    return '/';
  }
  return trimmed;
}

async function LoginContent({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const rawNext = Array.isArray(sp?.next) ? sp.next[0] : sp?.next;
  const nextPath = sanitizeNextPath(rawNext);
  return <LoginClient key={tahunAjaran} tahunAjaran={tahunAjaran} nextPath={nextPath} />;
}

export default function LoginPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat halaman login..." minHeight="min-h-[300px]" />}>
      <LoginContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
