'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  ShieldCheck,
  GraduationCap,
  Layers,
  Database,
  CalendarDays,
  Wallet,
  Search,
  Sun,
  User,
  LogOut,
  Menu,
  X,
  Users,
  BookOpen,
  ArrowRight,
  Mail,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useShellStats } from '@/components/ShellStatsContext';
import { useJamIstiwa } from '@/lib/useJamIstiwa';
import { getUnifiedNextPrayerInfo } from '@/lib/prayerSchedule';
import AcademicYearSelector from '@/components/AcademicYearSelector';
import Waka3SubNav from '@/components/waka3/Waka3SubNav';

function formatIdNumber(num) {
  return new Intl.NumberFormat('id-ID').format(Number(num || 0));
}

function WhatsAppIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.33C9.33 7.33 9.04 7.4 8.8 7.66C8.56 7.92 7.87 8.57 7.87 9.91C7.87 11.24 8.84 12.52 8.98 12.71C9.11 12.9 10.89 15.63 13.62 16.81C14.27 17.09 14.78 17.26 15.17 17.39C15.83 17.59 16.43 17.57 16.9 17.5C17.43 17.42 18.53 16.83 18.76 16.19C18.99 15.54 18.99 14.99 18.92 14.87C18.85 14.76 18.66 14.69 18.37 14.55C18.08 14.41 16.65 13.7 16.38 13.6C16.12 13.51 15.92 13.46 15.73 13.75C15.53 14.04 14.97 14.69 14.8 14.89C14.63 15.08 14.46 15.11 14.17 14.96C13.88 14.82 12.94 14.51 11.83 13.52C10.97 12.75 10.39 11.8 10.22 11.51C10.05 11.22 10.2 11.06 10.35 10.92C10.48 10.79 10.65 10.57 10.79 10.4C10.94 10.23 10.99 10.11 11.09 9.91C11.18 9.72 11.14 9.55 11.06 9.4C10.99 9.26 10.41 7.83 10.17 7.25C9.93 6.69 9.69 6.77 9.53 6.76C9.37 6.75 9.18 6.75 8.98 6.75" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default function FinovaShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, logout } = useAuth();
  const { academicYear, academicYearId, withYear } = useAcademicYear();
  const { stats } = useShellStats();
  const dataWaktu = useJamIstiwa();
  const nextPrayer = getUnifiedNextPrayerInfo(dataWaktu);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const searchInputRef = useRef(null);

  const isLoginPage = pathname === '/login';
  const isSearchVisible = isAdmin && searchOpen;
  const activeStats = stats && stats.tahunAjaran === academicYearId ? stats : null;

  // Shortcut Ctrl+K / Cmd+K (khusus Admin) & Escape untuk menutup overlay
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!isAdmin) return;
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isAdmin]);

  useEffect(() => {
    if (isSearchVisible) {
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [isSearchVisible]);

  const navItems = [
    { name: 'Beranda', href: '/', icon: Home },
    { name: 'WAKA I', href: '/waka-i', icon: ShieldCheck },
    { name: 'WAKA II', href: '/waka-ii', icon: GraduationCap },
    { name: 'WAKA III', href: '/waka-iii', icon: Layers },
    ...(isAdmin
      ? [{ name: 'Data Santri', shortName: 'Santri', href: '/database-santri', icon: Database, prefetch: false, adminOnly: true }]
      : []),
    { name: 'Kalender', href: '/kalender-mmd', icon: CalendarDays },
    ...(isAdmin
      ? [{ name: 'Keuangan', href: '/keuangan', icon: Wallet, adminOnly: true }]
      : []),
  ];

  const waka3SubItems = [
    { name: 'Ringkasan WAKA III', href: '/waka-iii', icon: Layers },
    { name: 'Anggota LBM', href: '/anggota', icon: Users },
    { name: 'Delegasi Bahsu', href: '/bahsu', icon: BookOpen },
  ];

  const isActive = (href) => {
    if (href === '/') return pathname === '/';
    if (href === '/waka-i') return pathname === '/waka-i' || pathname.startsWith('/waka-i/');
    if (href === '/waka-ii') return pathname === '/waka-ii' || pathname.startsWith('/waka-ii/');
    if (href === '/waka-iii') {
      return (
        pathname === '/waka-iii' ||
        pathname.startsWith('/waka-iii/') ||
        pathname === '/anggota' ||
        pathname.startsWith('/anggota/') ||
        pathname === '/bahsu' ||
        pathname.startsWith('/bahsu/')
      );
    }
    if (href === '/keuangan') return pathname === '/keuangan' || pathname.startsWith('/keuangan/');
    if (href === '/kalender-mmd') {
      return (
        pathname === '/kalender-mmd' ||
        pathname.startsWith('/kalender-mmd/') ||
        pathname === '/kalender' ||
        pathname.startsWith('/kalender/')
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const trimmed = searchQuery.trim();
    const target = trimmed
      ? `/database-santri?q=${encodeURIComponent(trimmed)}`
      : '/database-santri';
    setSearchOpen(false);
    setMobileDrawerOpen(false);
    setSearchQuery('');
    router.push(withYear(target));
  };

  const bottomPills = [
    isAdmin
      ? {
          href: '/database-santri',
          prefetch: false,
          title: activeStats ? `${formatIdNumber(activeStats.totalSantri)} Santri` : 'Database Santri',
          subtitle: activeStats?.isPromoted ? `Proyeksi ${academicYear.name}` : 'Database Terpadu',
          align: 'md:justify-start',
        }
      : {
          href: '/waka-i',
          title: activeStats ? `${formatIdNumber(activeStats.totalSantri)} Santri` : 'WAKA I',
          subtitle: 'Data Takziran & Kedisiplinan',
          align: 'md:justify-start',
        },
    {
      href: '/kalender-mmd',
      title: activeStats ? `${formatIdNumber(activeStats.totalKegiatan)} Agenda` : 'Kalender MMD',
      subtitle: `Kalender MMD ${academicYear.name}`,
      align: 'justify-center',
    },
    {
      href: '/waka-iii',
      title: activeStats ? `${formatIdNumber(activeStats.totalAnggotaLbm)} Anggota` : 'WAKA III (LBM)',
      subtitle: 'Lajnah Bahtsul Masail',
      align: 'md:justify-end',
    },
  ];

  const isBerandaActive = isActive('/');
  const isWaka1Active = isActive('/waka-i');
  const isWaka2Active = isActive('/waka-ii');
  const isWaka3Active = isActive('/waka-iii');
  const isLainnyaActive =
    mobileDrawerOpen ||
    isActive('/kalender-mmd') ||
    (isAdmin && (isActive('/database-santri') || isActive('/keuangan')));

  return (
    <div className="finova-frame-outer min-h-screen w-full max-w-full overflow-x-clip bg-[#0B0E0D] px-0 pt-0 lg:pt-2 pb-28 lg:pb-3 flex flex-col">
      {/* MAIN FULL-BLEED PASTEL MINT-SAGE CANVAS (TANPA SISI HITAM KIRI-KANAN) */}
      <div className="finova-canvas relative w-full max-w-full min-w-0 overflow-x-clip flex-1 canvas-surface rounded-none flex flex-col justify-between">
        <div className="w-full min-w-0">
          {/* ============================================================== */}
          {/* TOP BAR ROW: LOGO | CONCAVE NOTCH TEAL CAPSULE | ACTIONS       */}
          {/* ============================================================== */}
          <header className="relative flex items-center justify-between lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center gap-1.5 sm:gap-3 lg:gap-2.5 xl:gap-3 2xl:gap-4 w-full max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-4 xl:px-5 2xl:px-10 pt-3 pb-1 no-print">
            {/* Top-Left Shoulder: Brand Emblem + Dropdown Tahun Ajaran (Desktop) */}
            <div className="relative z-10 flex items-center gap-2 xl:gap-2.5 shrink-0 lg:justify-self-start min-w-0">
              <Link
                href={withYear('/')}
                className="flex items-center gap-2.5 shrink-0 group rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2 focus-visible:ring-offset-[#EEF6F0]"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#D8E5DC] p-1 flex items-center justify-center shrink-0 group-hover:border-[#C6A66B] transition-colors duration-150">
                  <Image
                    src="/logo.png"
                    alt="Logo MIDA Sumbersari Kediri"
                    width={36}
                    height={36}
                    priority
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="leading-none">
                  <span className="block font-extrabold text-[17px] sm:text-[18px] tracking-tight text-[#0F1714]">
                    MMD
                  </span>
                  <span className="hidden min-[380px]:block lg:hidden xl:block font-serif text-[12px] font-medium text-[#5C6D66] mt-0.5">
                    Darussalamah
                  </span>
                </div>
              </Link>

              <div className="hidden lg:block shrink-0">
                <AcademicYearSelector variant="navbar" align="left" />
              </div>
            </div>

            {/* Top-Center Concave Notch: Floating Teal Navigation Capsule (Desktop >= lg) */}
            <div className="hidden lg:flex justify-center justify-self-center self-start -mt-3">
              <div className="relative bg-[#0B0E0D] px-2.5 2xl:px-3 pb-2.5 2xl:pb-3 pt-1 rounded-b-[24px] 2xl:rounded-b-[28px]">
                {/* Left Concave Fillet */}
                <svg
                  className="absolute top-0 -left-6 w-6 h-6 text-[#0B0E0D] translate-x-[0.5px] -translate-y-[0.5px] pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M24 0H0C13.2548 0 24 10.7452 24 24V0Z" />
                </svg>
                {/* Right Concave Fillet */}
                <svg
                  className="absolute top-0 -right-6 w-6 h-6 text-[#0B0E0D] -translate-x-[0.5px] -translate-y-[0.5px] pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M0 0H24C10.7452 0 0 10.7452 0 24V0Z" />
                </svg>

                <nav
                  aria-label="Navigasi Utama MMD"
                  className="flex items-center gap-0.5 2xl:gap-1 finova-capsule-bg p-1.5 rounded-full shadow-sm"
                >
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={withYear(item.href)}
                        prefetch={item.prefetch}
                        aria-current={active ? 'page' : undefined}
                        title={item.adminOnly ? `${item.name} (Khusus Admin)` : item.name}
                        className={`relative inline-flex items-center gap-1 xl:gap-1.5 px-1.5 xl:px-2 2xl:px-3.5 py-2 rounded-full text-[11px] xl:text-[11.5px] 2xl:text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white ${
                          active
                            ? 'text-[#0F1714]'
                            : 'text-white hover:bg-white/15'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="finova-top-nav-active-pill"
                            transition={{ type: 'spring', stiffness: 430, damping: 33 }}
                            className="absolute inset-0 rounded-full bg-white shadow-sm"
                          />
                        )}
                        <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="relative z-10">
                          {item.shortName ? (
                            <>
                              <span className="2xl:hidden">{item.shortName}</span>
                              <span className="hidden 2xl:inline">{item.name}</span>
                            </>
                          ) : (
                            item.name
                          )}
                        </span>
                        {item.adminOnly && (
                          <span
                            aria-hidden="true"
                            className="relative z-10 w-1.5 h-1.5 rounded-full bg-[#D9BA7C] shrink-0"
                          />
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Top-Right Shoulder: Search (Admin), Academic Year Pill (Mobile), Login/Admin Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:justify-self-end">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Cari data santri (Ctrl+K)"
                  title="Cari data santri (Ctrl+K)"
                  className="inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-full bg-white border border-[#D8E5DC] text-[#0F1714] hover:bg-[#F4F8F5] hover:border-[#246D67]/60 transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46]"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <div className="lg:hidden">
                <AcademicYearSelector variant="navbar" align="right" />
              </div>

              {isAdmin ? (
                <div className="hidden sm:flex items-center gap-1.5">
                  <span className="hidden 2xl:inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-[#E3F7EC] border border-[#157A46]/20 text-[#157A46] text-xs font-bold whitespace-nowrap">
                    <span className="w-6 h-6 rounded-full bg-[#157A46] text-white flex items-center justify-center">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Admin MMD
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    aria-label="Logout dari mode admin"
                    title="Keluar dari mode admin"
                    className="inline-flex items-center gap-1.5 h-11 lg:h-10 px-3 rounded-full bg-white border border-[#D8E5DC] text-[#B42F22] hover:bg-[#FDECEB] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#B42F22]"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden xl:inline">Logout</span>
                  </button>
                </div>
              ) : (
                <Link
                  href={withYear('/login')}
                  className={`hidden sm:inline-flex items-center gap-2 pl-1 pr-3.5 min-h-[44px] lg:min-h-[40px] py-1 rounded-full text-xs font-semibold border transition-colors duration-150 whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                    isLoginPage
                      ? 'bg-[#0D1110] text-white border-[#0D1110]'
                      : 'bg-white text-[#0F1714] border-[#D8E5DC] hover:bg-[#F4F8F5]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      isLoginPage
                        ? 'bg-[#246D67] text-white'
                        : 'bg-[#0D1110] text-white'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="hidden md:inline">Login</span>
                </Link>
              )}
            </div>
          </header>

          {/* ============================================================== */}
          {/* SLIM JAM ISTIWA' SUB-STRIP (Tampil Ringkas di Semua Halaman)   */}
          {/* ============================================================== */}
          {!isLoginPage && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-2 no-print">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 border border-[#DCEBD8] text-[#0F1714] text-[11px] sm:text-xs max-w-full">
                <Sun className="w-3.5 h-3.5 text-[#7A5600] fill-[#C6A66B] shrink-0" aria-hidden="true" />
                <span
                  suppressHydrationWarning
                  className="font-mono font-bold tabular-nums text-[#0F1714] shrink-0"
                >
                  {dataWaktu ? `${dataWaktu.wis.teks} WIS` : '--:--:-- WIS'}
                </span>
                {nextPrayer && (
                  <>
                    <span className="text-[#5C6D66]" aria-hidden="true">•</span>
                    <span
                      suppressHydrationWarning
                      className="text-[#5C6D66] font-medium truncate tabular-nums"
                    >
                      {nextPrayer.topBarText}
                    </span>
                  </>
                )}
              </div>

              <span
                suppressHydrationWarning
                className="hidden sm:inline text-[11px] sm:text-xs font-medium text-[#5C6D66] tabular-nums"
              >
                {dataWaktu?.tanggalLengkap ? `${dataWaktu.tanggalLengkap} • ` : ''}Sumbersari, Pare, Kediri
              </span>
            </div>
          )}

          {/* Sub-Navigasi Internal WAKA III (Hanya Muncul di /waka-iii, /anggota, /bahsu) */}
          <Waka3SubNav />
        </div>

        {/* ============================================================== */}
        {/* MAIN PAGE CONTENT                                              */}
        {/* ============================================================== */}
        <main className="finova-main flex-1 w-full max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 pt-1 pb-6 min-w-0">
          {children}
        </main>

        {/* ============================================================== */}
        {/* BOTTOM EDGE 3 ORGANIC CONCAVE CUTOUT TEAL PILLS (1:1 FINOVA)   */}
        {/* ============================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-4 w-full max-w-[1680px] mx-auto px-3 sm:px-6 lg:px-14 xl:px-20 pb-3 md:pb-0 items-end no-print">
          {bottomPills.map((pill) => (
            <div key={pill.href} className={`flex justify-center ${pill.align}`}>
              <div className="relative md:bg-[#0B0E0D] md:pt-3 md:px-3 md:pb-1 rounded-t-[28px] w-full md:max-w-[300px]">
                {/* Left Concave Fillet */}
                <svg
                  className="hidden md:block absolute bottom-0 -left-6 w-6 h-6 text-[#0B0E0D] translate-x-[0.5px] translate-y-[0.5px] pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M24 24H0C13.2548 24 24 13.2548 24 0V24Z" />
                </svg>
                {/* Right Concave Fillet */}
                <svg
                  className="hidden md:block absolute bottom-0 -right-6 w-6 h-6 text-[#0B0E0D] -translate-x-[0.5px] translate-y-[0.5px] pointer-events-none"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M0 24H24C10.7452 24 0 13.2548 0 0V24Z" />
                </svg>

                <Link
                  href={withYear(pill.href)}
                  prefetch={pill.prefetch}
                  className="group flex items-center justify-between gap-3 finova-capsule-bg text-white px-4 py-2 rounded-full transition-colors duration-150 hover:brightness-105 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0E0D]"
                >
                  <div className="min-w-0">
                    <span className="block font-bold text-[13px] text-white tabular-nums leading-tight truncate">
                      {pill.title}
                    </span>
                    <span className="block text-[11px] font-medium text-[#E8F5F3] truncate">
                      {pill.subtitle}
                    </span>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white text-[#0F1714] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ============================================================== */}
      {/* SLIM OBSIDIAN CONTACT FOOTER (DI DALAM BINGKAI HITAM BAWAH)    */}
      {/* ============================================================== */}
      <footer className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-3 pb-1 flex flex-col md:flex-row items-center justify-between gap-2.5 text-[11px] text-[#A8B8B1] no-print">
        <p className="text-center md:text-left">
          © {academicYear.startYear}–{academicYear.endYear}{' '}
          <span className="text-white font-semibold">MMD Darussalamah</span> • {academicYear.fullLabel}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          <a
            href="https://wa.me/6285934664067"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-[#8BE09E] transition-colors"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 text-[#8BE09E]" />
            <span className="font-mono">085934664067</span>
          </a>
          <span className="text-[#252D2B] hidden sm:inline">•</span>
          <a
            href="mailto:musyawarohdarulfalah@gmail.com"
            className="inline-flex items-center gap-1.5 hover:text-[#79C2B9] transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-[#79C2B9]" />
            <span>musyawarohdarulfalah@gmail.com</span>
          </a>
          <span className="text-[#252D2B] hidden sm:inline">•</span>
          <a
            href="https://instagram.com/turats.sumbersari"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 hover:text-[#D9BA7C] transition-colors"
          >
            <InstagramIcon className="w-3.5 h-3.5 text-[#D9BA7C]" />
            <span>turats.sumbersari</span>
          </a>
        </div>
      </footer>

      {/* ============================================================== */}
      {/* MOBILE CURVED-NOTCH BOTTOM NAVIGATION BAR (< lg)               */}
      {/* Urutan: WAKA I | WAKA II | Beranda (tengah) | WAKA III | Lainnya */}
      {/* ============================================================== */}
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 overflow-visible pb-[env(safe-area-inset-bottom)] no-print"
      >
        {/* Latar 3-bagian bebas distorsi: sayap kiri + lekukan cekung presisi 100px + sayap kanan */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col"
          style={{
            filter:
              'drop-shadow(0 -6px 18px rgba(15, 23, 20, 0.10)) drop-shadow(0 -1px 0 rgba(220, 235, 216, 0.95))',
          }}
        >
          <div className="flex w-full h-[66px] shrink-0">
            <div className="flex-1 bg-white rounded-tl-[24px] -mr-px" />
            <svg
              className="w-[100px] h-[66px] shrink-0 block"
              viewBox="0 0 100 66"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Busur lingkaran r=34 berpusat di (50,2) dengan bahu halus r=10: celah seragam 7px di sekitar tombol 54px */}
              <path
                d="M 0 0 L 6.73 0 A 10 10 0 0 1 16.56 8.18 A 34 34 0 0 0 83.44 8.18 A 10 10 0 0 1 93.27 0 L 100 0 L 100 66 L 0 66 Z"
                fill="#FFFFFF"
              />
            </svg>
            <div className="flex-1 bg-white rounded-tr-[24px] -ml-px" />
          </div>
          <div className="flex-1 w-full bg-white -mt-px" />
        </div>

        <div className="relative z-10 grid grid-cols-5 items-end h-[66px] w-full max-w-lg mx-auto px-1">
          <Link
            href={withYear('/waka-i')}
            aria-current={isWaka1Active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 h-[62px] min-w-[44px] rounded-2xl transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-inset ${
              isWaka1Active
                ? 'text-[#157A46] font-bold'
                : 'text-[#5C6D66] hover:text-[#0F1714] font-medium'
            }`}
          >
            <ShieldCheck
              className="w-5 h-5 shrink-0"
              strokeWidth={isWaka1Active ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">WAKA I</span>
            {isWaka1Active && (
              <span
                aria-hidden="true"
                className="w-1 h-1 rounded-full bg-[#157A46] absolute bottom-1.5"
              />
            )}
          </Link>

          <Link
            href={withYear('/waka-ii')}
            aria-current={isWaka2Active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 h-[62px] min-w-[44px] rounded-2xl transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-inset ${
              isWaka2Active
                ? 'text-[#157A46] font-bold'
                : 'text-[#5C6D66] hover:text-[#0F1714] font-medium'
            }`}
          >
            <GraduationCap
              className="w-5 h-5 shrink-0"
              strokeWidth={isWaka2Active ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">WAKA II</span>
            {isWaka2Active && (
              <span
                aria-hidden="true"
                className="w-1 h-1 rounded-full bg-[#157A46] absolute bottom-1.5"
              />
            )}
          </Link>

          <Link
            href={withYear('/')}
            aria-current={isBerandaActive ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-end pb-2.5 h-[66px] min-w-[54px] overflow-visible focus-visible:outline-hidden"
          >
            <span
              className={`absolute -top-[25px] left-1/2 -translate-x-1/2 w-[54px] h-[54px] rounded-full flex items-center justify-center transition-all duration-150 motion-reduce:transition-none group-active:scale-95 group-focus-visible:ring-2 group-focus-visible:ring-[#157A46] group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-[#E4F0E8] ${
                isBerandaActive
                  ? 'bg-gradient-to-br from-[#246D67] to-[#1D5752] text-white shadow-[0_8px_20px_-4px_rgba(29,87,82,0.55)]'
                  : 'bg-[#0D1110] text-white shadow-[0_8px_18px_-4px_rgba(13,17,16,0.38)] group-hover:bg-[#1E2624]'
              }`}
            >
              <Home
                className="w-[22px] h-[22px] shrink-0"
                strokeWidth={isBerandaActive ? 2.3 : 2}
                aria-hidden="true"
              />
            </span>
            <span
              className={`text-[11px] leading-none whitespace-nowrap transition-colors ${
                isBerandaActive
                  ? 'text-[#0F1714] font-bold'
                  : 'text-[#5C6D66] group-hover:text-[#0F1714] font-semibold'
              }`}
            >
              Beranda
            </span>
          </Link>

          <Link
            href={withYear('/waka-iii')}
            aria-current={isWaka3Active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 h-[62px] min-w-[44px] rounded-2xl transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-inset ${
              isWaka3Active
                ? 'text-[#157A46] font-bold'
                : 'text-[#5C6D66] hover:text-[#0F1714] font-medium'
            }`}
          >
            <Layers
              className="w-5 h-5 shrink-0"
              strokeWidth={isWaka3Active ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">WAKA III</span>
            {isWaka3Active && (
              <span
                aria-hidden="true"
                className="w-1 h-1 rounded-full bg-[#157A46] absolute bottom-1.5"
              />
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            aria-label="Buka menu lainnya"
            aria-expanded={mobileDrawerOpen}
            aria-controls="mmd-mobile-drawer"
            className={`relative flex flex-col items-center justify-center gap-1 h-[62px] min-w-[44px] rounded-2xl transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-inset ${
              isLainnyaActive
                ? 'text-[#157A46] font-bold'
                : 'text-[#5C6D66] hover:text-[#0F1714] font-medium'
            }`}
          >
            <Menu
              className="w-5 h-5 shrink-0"
              strokeWidth={isLainnyaActive ? 2.3 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[10.5px] leading-none whitespace-nowrap">Lainnya</span>
            {isLainnyaActive && (
              <span
                aria-hidden="true"
                className="w-1 h-1 rounded-full bg-[#157A46] absolute bottom-1.5"
              />
            )}
          </button>
        </div>
      </nav>

      {/* ============================================================== */}
      {/* QUICK SEARCH OVERLAY MODAL (Ctrl+K, Khusus Admin)              */}
      {/* ============================================================== */}
      <AnimatePresence>
        {isSearchVisible && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSearchOpen(false)}
              className="fixed inset-0 bg-[#0B0E0D]/60 backdrop-blur-[3px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Pencarian Cepat MMD"
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-full max-w-lg bg-white rounded-[24px] border border-[#DCEBD8] tooltip-shadow overflow-hidden p-4 space-y-3"
            >
              <form onSubmit={handleGlobalSearch} className="flex items-center gap-2.5 bg-[#F4F8F5] border border-[#D8E5DC] focus-within:border-[#157A46] focus-within:ring-2 focus-within:ring-[#157A46]/25 focus-within:bg-white rounded-xl px-3.5 h-12 transition-colors">
                <Search className="w-4 h-4 text-[#5C6D66] shrink-0" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Cari nama santri, kota asal, kelas, atau domisili"
                  placeholder="Cari nama santri, kota asal, kelas, atau domisili..."
                  className="w-full bg-transparent text-sm text-[#0F1714] placeholder:text-[#5C6D66] focus:outline-hidden"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg finova-capsule-bg text-white text-xs font-bold shrink-0 cursor-pointer hover:brightness-105"
                >
                  Cari
                </button>
              </form>

              <div className="space-y-1.5 px-1">
                <p className="text-[11px] font-semibold text-[#5C6D66]">
                  Pintasan Halaman ({academicYear.name})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {navItems.map((it) => (
                    <Link
                      key={it.href}
                      href={withYear(it.href)}
                      onClick={() => setSearchOpen(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F8F5] hover:bg-[#E3F7EC] text-xs font-semibold text-[#0F1714] hover:text-[#157A46] transition-colors"
                    >
                      <it.icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{it.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* MOBILE / TABLET SLIDE-UP MENU DRAWER (< lg)                    */}
      {/* ============================================================== */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-[#0B0E0D]/60 backdrop-blur-[2px]"
            />

            <motion.div
              id="mmd-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu Lainnya MMD"
              data-lenis-prevent
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 w-full sm:max-w-md max-h-[86vh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-[28px] border border-[#DCEBD8] tooltip-shadow p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#F4F8F5] border border-[#DCEBD8] p-1 flex items-center justify-center shrink-0">
                    <Image src="/logo.png" alt="Logo MIDA" width={32} height={32} className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#0F1714]">Menu Lainnya</p>
                    <p className="text-[11px] text-[#5C6D66]">Majlis Musyawaroh Darussalam</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Tutup menu"
                  className="w-11 h-11 rounded-full bg-[#F4F8F5] text-[#5C6D66] hover:text-[#0F1714] hover:bg-[#E3F7EC] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <AcademicYearSelector variant="mobile" onSelected={() => setMobileDrawerOpen(false)} />

              <div className="space-y-1.5">
                <Link
                  href={withYear('/kalender-mmd')}
                  aria-current={isActive('/kalender-mmd') ? 'page' : undefined}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`flex items-center gap-3 min-h-[44px] px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                    isActive('/kalender-mmd')
                      ? 'bg-[#0D1110] text-white'
                      : 'text-[#0F1714] bg-[#F4F8F5] hover:bg-[#E3F7EC] hover:text-[#157A46]'
                  }`}
                >
                  <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1">Kalender</span>
                </Link>

                {isAdmin && (
                  <Link
                    href={withYear('/database-santri')}
                    prefetch={false}
                    aria-current={isActive('/database-santri') ? 'page' : undefined}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`flex items-center gap-3 min-h-[44px] px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                      isActive('/database-santri')
                        ? 'bg-[#0D1110] text-white'
                        : 'text-[#0F1714] bg-[#F4F8F5] hover:bg-[#E3F7EC] hover:text-[#157A46]'
                    }`}
                  >
                    <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1">Data Santri</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FEF4D6] text-[#855D00]">
                      Admin
                    </span>
                  </Link>
                )}
              </div>

              <div className="pt-3 border-t border-[#DCEBD8] space-y-1">
                <p className="text-[11px] font-semibold text-[#5C6D66] px-2 pb-1">
                  Internal WAKA III (LBM)
                </p>
                {waka3SubItems.map((sub) => {
                  const SubIcon = sub.icon;
                  const activeSub = pathname === sub.href;
                  return (
                    <Link
                      key={sub.href}
                      href={withYear(sub.href)}
                      aria-current={activeSub ? 'page' : undefined}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={`flex items-center gap-3 min-h-[44px] px-4 py-2 rounded-2xl text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                        activeSub
                          ? 'bg-[#E3F7EC] text-[#157A46]'
                          : 'text-[#0F1714] hover:bg-[#F4F8F5]'
                      }`}
                    >
                      <SubIcon
                        className={`w-4 h-4 shrink-0 ${activeSub ? 'text-[#157A46]' : 'text-[#5C6D66]'}`}
                        aria-hidden="true"
                      />
                      <span>{sub.name}</span>
                    </Link>
                  );
                })}
              </div>

              {isAdmin && (
                <div className="pt-3 border-t border-[#DCEBD8]">
                  <Link
                    href={withYear('/keuangan')}
                    aria-current={isActive('/keuangan') ? 'page' : undefined}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`flex items-center gap-3 min-h-[44px] px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                      isActive('/keuangan')
                        ? 'bg-[#0D1110] text-white'
                        : 'text-[#0F1714] bg-[#F4F8F5] hover:bg-[#E3F7EC] hover:text-[#157A46]'
                    }`}
                  >
                    <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1">Keuangan</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FEF4D6] text-[#855D00]">
                      Admin
                    </span>
                  </Link>
                </div>
              )}

              <div className="pt-3 border-t border-[#DCEBD8]">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileDrawerOpen(false);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-[#C0392B] bg-[#FDECEB] hover:bg-[#FBD6D4] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C0392B] focus-visible:ring-offset-2"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Logout (Keluar Admin)</span>
                  </button>
                ) : (
                  <Link
                    href={withYear('/login')}
                    onClick={() => setMobileDrawerOpen(false)}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white bg-[#0D1110] hover:bg-[#1E2624] transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] focus-visible:ring-offset-2"
                  >
                    <User className="w-4 h-4 shrink-0 text-[#8BE09E]" aria-hidden="true" />
                    <span>Login Admin MMD</span>
                  </Link>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
