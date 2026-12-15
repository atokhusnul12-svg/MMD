'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  GraduationCap,
  BookOpen,
  Award,
  Users,
  FileText,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { WAKA2_PROGRAMS } from '@/lib/waka2Config';
import { useAcademicYear } from '@/components/AcademicYearContext';
import CountUp from '@/components/motion/CountUp';

const ICON_MAP = {
  GraduationCap,
  BookOpen,
  Award,
};

export default function ProgramCards({
  programStats = {},
  programsConfig = null,
  tahunAjaran = null,
}) {
  const shouldReduceMotion = useReducedMotion();
  const { withYear } = useAcademicYear();
  const programs = Object.values(programsConfig || WAKA2_PROGRAMS);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
      {programs.map((prog, idx) => {
        const IconComponent = ICON_MAP[prog.iconName] || GraduationCap;
        const stats = programStats[prog.id] || null;
        const isEmpty = Boolean(!stats || stats.isEmptyPeriod || !stats.totalSantri);
        const rawPersen = stats?.persenKehadiranKeseluruhan || stats?.rataRataHadir || '0%';
        const persenNum = parseFloat(String(rawPersen).replace('%', '')) || 0;
        const persenDecimals = String(rawPersen).includes('.') ? 1 : 0;
        const pastelIconClasses = [
          'bg-[#8BE09E] text-[#145A32]',
          'bg-[#7FD1D4] text-[#13565C]',
          'bg-[#B88CFA] text-[#3F2078]',
        ][idx % 3];

        return (
          <motion.div
            key={prog.id}
            initial={shouldReduceMotion ? false : { opacity: 0.78, y: 10 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.3, delay: idx * 0.05, ease: [0.2, 0, 0, 1] }
            }
            whileHover={shouldReduceMotion ? undefined : { y: -4, transition: { duration: 0.2, ease: 'easeOut' } }}
            className="group relative bg-white rounded-[22px] border border-[#DCEBD8] hover:border-[#4FA8A1]/60 bento-shadow hover:shadow-lg transition-all duration-200 flex flex-col justify-between overflow-hidden"
          >
            <div className="p-5 sm:p-6 space-y-4 flex-1">
              {/* Header Kartu: Icon & Badge */}
              <div className="flex items-start justify-between gap-3">
                <div className={`w-12 h-12 rounded-[14px] ${pastelIconClasses} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200`}>
                  <IconComponent className="w-6 h-6" />
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-1 rounded-full bg-[#F4F8F5] text-[#0F1714] border border-[#DCEBD8]">
                  <Sparkles className="w-3 h-3 text-[#378E87]" />
                  {prog.shortName}
                </span>
              </div>

              {/* Judul & Deskripsi */}
              <div>
                <Link
                  href={withYear(`/waka-ii/${prog.slug}`)}
                  className="group/title inline-block focus:outline-hidden"
                >
                  <h3 className="text-xl font-extrabold text-[#0F1714] group-hover/title:text-[#157A46] transition-colors">
                    {prog.name}
                  </h3>
                </Link>
                <p className="text-xs font-semibold text-[#157A46] mt-0.5">{prog.tingkat}</p>
                <p className="text-xs text-[#5C6D66] mt-2 leading-relaxed line-clamp-3">
                  {prog.description}
                </p>
              </div>

              {/* Ringkasan Cepat */}
              <div className="pt-3 border-t border-[#DCEBD8] grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-[14px] bg-[#F4F8F5]">
                  <span className="text-[10.5px] text-[#5C6D66] block font-medium">Total Anggota</span>
                  <span className="font-extrabold text-[#0F1714] text-sm tabular-nums">
                    {!isEmpty ? (
                      <>
                        <CountUp target={stats.totalSantri} duration={800} formatThousand={false} /> Santri
                      </>
                    ) : (
                      <span className="text-[#855D00] font-semibold">0 Santri</span>
                    )}
                  </span>
                </div>
                <div className="p-3 rounded-[14px] bg-[#F4F8F5]">
                  <span className="text-[10.5px] text-[#5C6D66] block font-medium">Kehadiran Rata2</span>
                  <span className="font-extrabold text-[#157A46] text-sm tabular-nums">
                    {!isEmpty ? (
                      <CountUp
                        target={persenNum}
                        decimals={persenDecimals}
                        suffix="%"
                        duration={800}
                      />
                    ) : (
                      <span className="text-[#5C6D66] font-semibold text-xs">Belum ada data</span>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Menu Aksi Bawah: Absensi & Jurnal */}
            <div className="px-5 py-4 bg-[#F4F8F5]/75 border-t border-[#DCEBD8] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={withYear(`/waka-ii/${prog.slug}?tab=absensi`)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#DCEBD8] hover:border-[#157A46] text-[#0F1714] hover:text-[#157A46] text-xs font-semibold transition-all"
                >
                  <Users className="w-3.5 h-3.5 text-[#157A46]" />
                  <span>Absensi</span>
                </Link>

                <Link
                  href={withYear(`/waka-ii/${prog.slug}?tab=jurnal`)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#DCEBD8] hover:border-[#855D00] text-[#0F1714] hover:text-[#855D00] text-xs font-semibold transition-all"
                >
                  <FileText className="w-3.5 h-3.5 text-[#855D00]" />
                  <span>Jurnal</span>
                </Link>
              </div>

              <Link
                href={withYear(`/waka-ii/${prog.slug}`)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0D1110] text-white hover:bg-[#1E2624] text-xs font-bold transition-all"
              >
                <span>Buka Detail Program</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#8BE09E]" />
              </Link>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
