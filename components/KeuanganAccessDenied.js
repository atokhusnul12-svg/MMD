'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, LogIn, ArrowLeft, ShieldCheck, RefreshCw, CalendarRange } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { buildHrefWithAcademicYear, getAcademicYear } from '@/lib/academicYears';

export default function KeuanganAccessDenied({ tahunAjaran }) {
  const router = useRouter();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId } = useAcademicYear();
  const hasRefreshedRef = useRef(false);

  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const loginHref = buildHrefWithAcademicYear('/login?next=/keuangan', activeYearId);
  const homeHref = buildHrefWithAcademicYear('/', activeYearId);

  // Jika sesi admin baru saja aktif (misal baru login lalu kembali ke rute ter-cache),
  // segarkan Server Component agar data Keuangan langsung dimuat dari server.
  useEffect(() => {
    if (isLoaded && isAdmin && !hasRefreshedRef.current) {
      hasRefreshedRef.current = true;
      router.refresh();
    }
  }, [isLoaded, isAdmin, router]);

  if (isLoaded && isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-12 sm:py-16">
        <div className="bg-white rounded-2xl border border-[#DCE5E0] p-8 shadow-xs text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center justify-center mx-auto">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
          <h1 className="text-lg font-bold font-serif text-[#26332E]">
            Memuat Halaman Keuangan...
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6E66]">
            Akses Administrator terverifikasi untuk {yearMeta.fullLabel}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb konsisten dengan halaman lain */}
      <div className="flex items-center gap-2 text-xs text-[#5C6E66]">
        <Link href={homeHref} className="hover:text-[#1D7A6F] flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5 text-[#C6A66B]" /> HOME
        </Link>
        <span>/</span>
        <span className="text-[#1D7A6F] font-bold">Keuangan</span>
      </div>

      {/* Kartu Pengunci Akses Khusus Admin */}
      <div className="max-w-lg mx-auto py-4 sm:py-8">
        <div className="relative overflow-hidden bg-white rounded-2xl border border-[#DCE5E0] p-7 sm:p-9 shadow-xs text-center space-y-5">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#124B44]" />

          <div className="w-16 h-16 rounded-2xl bg-[#FAF3E6] text-[#8C6D23] border border-[#ECD8A5] flex items-center justify-center mx-auto shadow-2xs">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FAF3E6] text-[#8C6D23] border border-[#ECD8A5]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Akses Terbatas • Khusus Admin</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold font-serif text-[#26332E] tracking-tight pt-1">
              Halaman Keuangan Hanya untuk Admin
            </h1>

            <p className="text-xs sm:text-sm text-[#5C6E66] leading-relaxed">
              Rekapitulasi anggaran masuk (RAB), realisasi belanja (LPJ), dan rincian saldo kas MMD Darussalamah bersifat internal dan hanya dapat dilihat setelah masuk sebagai Administrator.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F5EF] border border-[#DCE5E0] text-xs text-[#5C6E66]">
            <CalendarRange className="w-3.5 h-3.5 text-[#1D7A6F] shrink-0" />
            <span>
              Periode aktif: <strong className="text-[#26332E]">{yearMeta.fullLabel}</strong>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <Link
              href={loginHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] text-white text-sm font-semibold transition-colors shadow-xs focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
            >
              <LogIn className="w-4 h-4" />
              <span>Login sebagai Admin</span>
            </Link>

            <Link
              href={homeHref}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#F7F5EF] text-[#26332E] border border-[#DCE5E0] text-sm font-semibold transition-colors shadow-2xs focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
            >
              <ArrowLeft className="w-4 h-4 text-[#5C6E66]" />
              <span>Kembali ke HOME</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
