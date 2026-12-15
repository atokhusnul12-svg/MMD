'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Users,
  BookOpen,
  ArrowLeft,
  Layers,
} from 'lucide-react';
import { useAcademicYear } from '@/components/AcademicYearContext';

export default function Waka3SubNav() {
  const pathname = usePathname();
  const { academicYear, withYear } = useAcademicYear();

  const waka3Routes = ['/waka-iii', '/anggota', '/bahsu'];
  const isInsideWaka3 = waka3Routes.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`)
  );

  if (!isInsideWaka3) return null;

  const tabs = [
    { name: 'Ringkasan WAKA III', href: '/waka-iii', icon: Layers },
    { name: 'Anggota LBM', href: '/anggota', icon: Users },
    { name: 'Delegasi Bahsu', href: '/bahsu', icon: BookOpen },
  ];

  const isTabActive = (href) => {
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 xl:px-10 pb-2 no-print max-w-[1680px] mx-auto w-full">
      <div className="bg-white border border-[#DCEBD8] rounded-full px-3 py-1.5 bento-shadow flex items-center justify-between gap-3 overflow-x-auto subtle-scroll">
        {/* Label WAKA III & Tombol Kembali */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={withYear('/')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#157A46] bg-[#E3F7EC] hover:bg-[#157A46] hover:text-white transition-colors"
            title="Kembali ke Beranda MMD"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Beranda</span>
          </Link>
          <div className="h-4 w-px bg-[#DCEBD8] hidden md:block" />
          <div className="hidden md:flex items-center gap-1.5 text-xs font-bold text-[#0F1714]">
            <Layers className="w-3.5 h-3.5 text-[#246D67]" aria-hidden="true" />
            <span>WAKA III • Lajnah Bahtsul Masail</span>
            <span className="ml-1 text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-[#E3F7EC] text-[#157A46]">
              {academicYear.shortLabel}
            </span>
          </div>
        </div>

        {/* Tab Navigasi Internal WAKA III dengan Pil Meluncur */}
        <div className="flex items-center gap-1 bg-[#F4F8F5] p-1 rounded-full shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = isTabActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={withYear(tab.href)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  active ? 'text-white' : 'text-[#5C6D66] hover:text-[#0F1714]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="waka3-subnav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#0D1110] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                <span className="relative z-10">{tab.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
