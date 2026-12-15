'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, LogIn, ArrowLeft, ShieldCheck, RefreshCw, CalendarRange } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { buildHrefWithAcademicYear, getAcademicYear } from '@/lib/academicYears';

export default function DatabaseSantriAccessDenied({ tahunAjaran, nextPath = '/database-santri' }) {
  const router = useRouter();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId } = useAcademicYear();
  const hasRefreshedRef = useRef(false);

  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const safeNext = String(nextPath || '').startsWith('/database-santri')
    ? nextPath
    : '/database-santri';
  const loginHref = buildHrefWithAcademicYear(
    `/login?next=${encodeURIComponent(safeNext)}`,
    activeYearId
  );
  const homeHref = buildHrefWithAcademicYear('/', activeYearId);

  // Segarkan Server Component saat sesi admin baru saja aktif agar data langsung dimuat.
  useEffect(() => {
    if (isLoaded && isAdmin && !hasRefreshedRef.current) {
      hasRefreshedRef.current = true;
      router.refresh();
    }
  }, [isLoaded, isAdmin, router]);

  if (isLoaded && isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-12 sm:py-16">
        <div className="bg-white rounded-[26px] border border-[#DCEBD8] p-8 bento-shadow text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E3F7EC] text-[#157A46] border border-[#8BE09E]/50 flex items-center justify-center mx-auto">
            <RefreshCw className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-[#0F1714]">
            Memuat Database Santri...
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6D66]">
            Akses Administrator terverifikasi untuk {yearMeta.fullLabel}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#5C6D66]">
        <Link
          href={homeHref}
          className="inline-flex items-center gap-1 min-h-[44px] hover:text-[#157A46] transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46]"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#157A46]" aria-hidden="true" />
          <span>Beranda</span>
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#0F1714] font-bold">Database Santri</span>
      </nav>

      <div className="max-w-lg mx-auto py-2 sm:py-6">
        <div className="relative overflow-hidden bg-white rounded-[26px] border border-[#DCEBD8] p-6 sm:p-9 bento-shadow text-center space-y-5">
          <div className="w-16 h-16 rounded-[18px] bg-[#0D1110] text-[#F9D45B] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#FEF4D6] text-[#855D00]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Akses Terbatas • Khusus Admin</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F1714] tracking-tight pt-1">
              Halaman Database Santri Hanya untuk Admin
            </h1>

            <p className="text-xs sm:text-sm text-[#5C6D66] leading-relaxed">
              Direktori biodata santri, data orang tua, alamat asal, dan riwayat akademik lintas WAKA MMD Darussalamah bersifat internal dan hanya dapat dilihat setelah masuk sebagai Administrator.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4F8F5] border border-[#DCEBD8] text-xs text-[#5C6D66]">
            <CalendarRange className="w-3.5 h-3.5 text-[#157A46] shrink-0" aria-hidden="true" />
            <span>
              Periode aktif: <strong className="text-[#0F1714]">{yearMeta.fullLabel}</strong>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <Link
              href={loginHref}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#0D1110] hover:bg-[#1E2624] active:scale-[0.99] text-white text-sm font-semibold transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
            >
              <LogIn className="w-4 h-4 text-[#8BE09E]" aria-hidden="true" />
              <span>Login sebagai Admin</span>
            </Link>

            <Link
              href={homeHref}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#F4F8F5] hover:bg-[#E3F7EC] active:scale-[0.99] text-[#0F1714] border border-[#DCEBD8] text-sm font-semibold transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
            >
              <ArrowLeft className="w-4 h-4 text-[#5C6D66]" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
