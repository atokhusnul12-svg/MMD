'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Sparkles,
  BookOpen,
  BookMarked,
  MessageSquare,
  ShieldCheck,
  GraduationCap,
  Layers,
  BadgeCheck,
  CalendarDays,
  Gavel,
  Award,
  Scale,
  Clock,
  Plus,
  ChevronRight,
  ArrowUpRight,
} from 'lucide-react';
import CountUp from '@/components/motion/CountUp';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useShellStats } from '@/components/ShellStatsContext';
import { getAcademicYear } from '@/lib/academicYears';

function formatIdNumber(num) {
  return new Intl.NumberFormat('id-ID').format(Number(num || 0));
}

function formatIdPercent(num) {
  if (num === null || num === undefined || Number.isNaN(Number(num))) return '—';
  return `${Number(num).toFixed(1).replace('.', ',')}%`;
}

/**
 * Membangun path kurva Catmull-Rom cubic Bezier mulus dari pasangan koordinat valid.
 */
function buildSplineFromPoints(pts, bottomY, padTop = 18) {
  const valid = pts.filter((p) => p !== null);
  if (valid.length === 0) return { linePath: '', areaPath: '' };
  if (valid.length === 1) {
    const p = valid[0];
    return {
      linePath: `M ${p.x - 10} ${p.y} L ${p.x + 10} ${p.y}`,
      areaPath: `M ${p.x - 10} ${p.y} L ${p.x + 10} ${p.y} L ${p.x + 10} ${bottomY} L ${p.x - 10} ${bottomY} Z`,
    };
  }

  let d = `M ${valid[0].x} ${valid[0].y}`;
  for (let i = 0; i < valid.length - 1; i++) {
    const p0 = valid[i === 0 ? i : i - 1];
    const p1 = valid[i];
    const p2 = valid[i + 1];
    const p3 = valid[i + 2 < valid.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(padTop - 4, Math.min(bottomY - 2, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(padTop - 4, Math.min(bottomY - 2, p2.y - (p3.y - p1.y) / 6));

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x} ${p2.y}`;
  }

  const first = valid[0];
  const last = valid[valid.length - 1];
  const areaPath = `${d} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
  return { linePath: d, areaPath };
}

function getAgendaRowTone(kordinator = '', idx = 0) {
  const k = String(kordinator).toUpperCase();
  if (k.includes('WAKA I') || k.includes('TAKZIR')) {
    return {
      iconBg: 'bg-[#FDECEB] text-[#C0392B]',
      badge: 'bg-[#FDECEB] text-[#C0392B]',
      Icon: Gavel,
    };
  }
  if (k.includes('WAKA II') || k.includes('TAFAQ')) {
    return {
      iconBg: 'bg-[#E8F1FD] text-[#1D5BB8]',
      badge: 'bg-[#E8F1FD] text-[#1D5BB8]',
      Icon: BookOpen,
    };
  }
  if (k.includes('WAKA III') || k.includes('LBM')) {
    return {
      iconBg: 'bg-[#F9D45B] text-[#5C4300]',
      badge: 'bg-[#FEF4D6] text-[#855D00]',
      Icon: Award,
    };
  }
  if (idx % 2 === 1) {
    return {
      iconBg: 'bg-[#7FD1D4] text-[#13565C]',
      badge: 'bg-[#E3F7EC] text-[#157A46]',
      Icon: CalendarDays,
    };
  }
  return {
    iconBg: 'bg-[#8BE09E] text-[#145A32]',
    badge: 'bg-[#E3F7EC] text-[#157A46]',
    Icon: Users,
  };
}

const WAKA2_ROW_STYLES = [
  { bg: 'bg-[#8BE09E] text-[#145A32]', Icon: BookOpen },
  { bg: 'bg-[#7FD1D4] text-[#13565C]', Icon: BookMarked },
  { bg: 'bg-[#B88CFA] text-[#3F2078]', Icon: MessageSquare },
];

export default function HomeFinovaDashboard({ tahunAjaran, data }) {
  const shouldReduceMotion = useReducedMotion();
  const { isAdmin } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const { setStats } = useShellStats();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);

  const summary = useMemo(() => data?.santriSummary || {}, [data?.santriSummary]);
  const jenjangBreakdown = useMemo(() => data?.jenjangBreakdown || [], [data?.jenjangBreakdown]);
  const angkatanStats = useMemo(() => data?.angkatanStats || [], [data?.angkatanStats]);
  const monthlyComparison = useMemo(() => data?.monthlyComparison || [], [data?.monthlyComparison]);
  const waka2Programs = useMemo(() => data?.waka2Programs || [], [data?.waka2Programs]);
  const kalender = useMemo(
    () => data?.kalenderHighlights || { totalKegiatan: 0, upcomingItems: [] },
    [data?.kalenderHighlights]
  );
  const bahsu = useMemo(
    () => data?.bahsuHighlights || { totalAgenda: 0, recentEvents: [] },
    [data?.bahsuHighlights]
  );

  // Sinkronkan 3 angka real ke 3 kapsul pil lekukan bawah di FinovaShell
  useEffect(() => {
    setStats({
      tahunAjaran: activeYearId,
      totalSantri: summary.totalSantri || 0,
      totalKegiatan: kalender.totalKegiatan || 0,
      totalAnggotaLbm: summary.totalAnggotaLbm || 0,
      isPromoted: Boolean(summary.promotionInfo?.active),
    });
  }, [
    setStats,
    activeYearId,
    summary.totalSantri,
    summary.totalAnggotaLbm,
    summary.promotionInfo?.active,
    kalender.totalKegiatan,
  ]);

  const [activeMonthIdx, setActiveMonthIdx] = useState(() =>
    Math.max(0, (data?.monthlyComparison?.length || 1) - 1)
  );
  const [hoveredJenjang, setHoveredJenjang] = useState(null);
  const [donutMode, setDonutMode] = useState('jenjang'); // 'jenjang' | 'angkatan'

  const safeMonthIdx = Math.min(activeMonthIdx, Math.max(0, monthlyComparison.length - 1));
  const selectedMonth = monthlyComparison[safeMonthIdx] || null;

  // Hitung koordinat dual-line spline chart (560 x 200)
  const chartGeometry = useMemo(() => {
    const count = monthlyComparison.length;
    if (count === 0) return null;

    const allVals = [];
    for (const m of monthlyComparison) {
      if (typeof m.tertibPct === 'number') allVals.push(m.tertibPct);
      if (typeof m.hadirPct === 'number') allVals.push(m.hadirPct);
    }
    const minObserved = allVals.length ? Math.min(...allVals) : 60;
    const minYVal = Math.max(0, Math.floor((minObserved - 8) / 10) * 10);
    const maxYVal = 100;
    const span = Math.max(10, maxYVal - minYVal);

    const leftX = 56;
    const rightX = 538;
    const topY = 20;
    const bottomY = 165;
    const usableW = rightX - leftX;
    const usableH = bottomY - topY;

    const mapY = (v) =>
      Number((topY + usableH - ((Math.max(minYVal, Math.min(maxYVal, v)) - minYVal) / span) * usableH).toFixed(2));

    const tertibPts = [];
    const hadirPts = [];
    const xCoords = [];

    for (let i = 0; i < count; i++) {
      const m = monthlyComparison[i];
      const x = count === 1 ? (leftX + rightX) / 2 : Number((leftX + (i / (count - 1)) * usableW).toFixed(2));
      xCoords.push(x);
      tertibPts.push(typeof m.tertibPct === 'number' ? { x, y: mapY(m.tertibPct), value: m.tertibPct } : null);
      hadirPts.push(typeof m.hadirPct === 'number' ? { x, y: mapY(m.hadirPct), value: m.hadirPct } : null);
    }

    const step = span / 3;
    const yTicks = [maxYVal, Math.round(maxYVal - step), Math.round(minYVal + step), minYVal].map((val) => ({
      val,
      y: mapY(val),
    }));

    return {
      xCoords,
      tertibPts,
      hadirPts,
      tertib: buildSplineFromPoints(tertibPts, bottomY, topY),
      hadir: buildSplineFromPoints(hadirPts, bottomY, topY),
      yTicks,
      bottomY,
      topY,
    };
  }, [monthlyComparison]);

  // Hitung segmen donut ring (r=44, circumference ≈ 276.46)
  const donutSegments = useMemo(() => {
    const r = 44;
    const C = 2 * Math.PI * r;
    const total = jenjangBreakdown.reduce((acc, item) => acc + (item.count || 0), 0);
    if (total <= 0) return { C, segments: [], total: 0 };

    const gap = 7;
    let offset = 0;
    const segments = jenjangBreakdown.map((item) => {
      const rawLen = (item.count / total) * C;
      const segLen = Math.max(0, rawLen - gap);
      const seg = {
        ...item,
        dashArray: `${segLen.toFixed(2)} ${(C - segLen).toFixed(2)}`,
        dashOffset: -offset,
        pct: Math.round((item.count / total) * 1000) / 10,
      };
      offset += rawLen;
      return seg;
    });
    return { C, segments, total };
  }, [jenjangBreakdown]);

  const activeDonutItem = hoveredJenjang
    ? donutSegments.segments.find((s) => s.id === hoveredJenjang) || null
    : null;

  const cardMotion = (idx) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0.78, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay: idx * 0.035, ease: [0.2, 0, 0, 1] },
        };

  const quickActions = [
    {
      label: 'WAKA I',
      href: '/waka-i',
      icon: ShieldCheck,
      tileBg: 'bg-[#8BE09E] text-[#145A32]',
      glow: 'group-hover:shadow-[0_0_20px_rgba(139,224,158,0.45)] group-hover:border-[#8BE09E]/50',
    },
    {
      label: 'WAKA II',
      href: '/waka-ii',
      icon: GraduationCap,
      tileBg: 'bg-[#7FD1D4] text-[#13565C]',
      glow: 'group-hover:shadow-[0_0_20px_rgba(127,209,212,0.45)] group-hover:border-[#7FD1D4]/50',
    },
    {
      label: 'WAKA III',
      href: '/waka-iii',
      icon: Layers,
      tileBg: 'bg-[#F9D45B] text-[#5C4300]',
      glow: 'group-hover:shadow-[0_0_20px_rgba(249,212,91,0.45)] group-hover:border-[#F9D45B]/50',
    },
    isAdmin
      ? {
          label: 'Santri',
          href: '/database-santri',
          prefetch: false,
          icon: BadgeCheck,
          tileBg: 'bg-[#B88CFA] text-[#3F2078]',
          glow: 'group-hover:shadow-[0_0_20px_rgba(184,140,250,0.45)] group-hover:border-[#B88CFA]/50',
        }
      : {
          label: 'Kalender',
          href: '/kalender-mmd',
          icon: CalendarDays,
          tileBg: 'bg-[#B88CFA] text-[#3F2078]',
          glow: 'group-hover:shadow-[0_0_20px_rgba(184,140,250,0.45)] group-hover:border-[#B88CFA]/50',
        },
  ];

  // Posisi horizontal tooltip grafik agar tidak keluar sisi kanan/kiri
  const tooltipLeftPct =
    chartGeometry && monthlyComparison.length > 0
      ? Math.max(12, Math.min(72, (chartGeometry.xCoords[safeMonthIdx] / 560) * 100 - 16))
      : 50;

  return (
    <div className="bento-grid-desktop items-stretch">
      {/* ================================================================= */}
      {/* LEFT COLUMN (~26%, 3 stacked cards)                               */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-4 min-w-0">
        {/* 1. White KPI Card: Total Santri Terdata */}
        <motion.article
          {...cardMotion(0)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow flex flex-col justify-between min-w-0 max-w-full overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#4FA8A1]/50"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-[14px] font-semibold text-[#5C6D66] mb-1.5">
                Total Santri Terdata
              </h1>
              <p className="text-[34px] sm:text-[36px] leading-[42px] tracking-[-0.75px] font-extrabold text-[#0F1714] tabular-nums mb-1.5">
                <CountUp target={summary.totalSantri || 0} duration={700} />
              </p>
            </div>
            <div className="w-11 h-11 rounded-[12px] bg-[#8BE09E] text-[#145A32] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <p className="text-[12px] font-semibold text-[#157A46]">
            {summary.promotionInfo?.active
              ? `↑ ${summary.activeAngkatanCount} angkatan naik kelas • TA ${yearMeta.name}`
              : `↑ ${summary.totalAngkatan || 9} angkatan • TA ${yearMeta.name}`}
          </p>
        </motion.article>

        {/* 2. Deep Obsidian Focal Card: Portal Akademik MMD */}
        <motion.article
          {...cardMotion(1)}
          className="obsidian-card-surface text-white rounded-[22px] p-4 sm:p-[22px] bento-shadow flex flex-col justify-between gap-4 min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#A8B8B1]">
              Portal Akademik MMD
            </span>
            <Sparkles className="w-4 h-4 text-[#7FD1D4]" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[12px] bg-white/95 border border-[#252D2B] p-1.5 flex items-center justify-center shrink-0">
              <Image
                src="/logo.png"
                alt="Logo MIDA Sumbersari Kediri"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-[16px] leading-[22px] font-bold text-white text-balance">
                Majlis Musyawaroh Darussalam
              </h2>
              <p className="text-[12px] text-[#A8B8B1] mt-0.5 leading-snug">
                Madrasah Islamiyah Darussalamah • Sumbersari, Kediri
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#252D2B]">
            <span className="text-[11px] font-semibold text-[#A8B8B1] tabular-nums truncate">
              {yearMeta.hijriLabel ? `${yearMeta.hijriLabel} / ${yearMeta.name}` : yearMeta.fullLabel}
            </span>
            <Link
              href={withYear('/kalender-mmd')}
              className="text-[11px] font-semibold text-[#8BE09E] hover:underline shrink-0 whitespace-nowrap"
            >
              Lihat Kalender →
            </Link>
          </div>
        </motion.article>

        {/* 3. White List Card: Program WAKA II */}
        <motion.article
          {...cardMotion(2)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow flex-1 flex flex-col justify-between min-w-0 max-w-full overflow-hidden"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[16px] font-bold text-[#0F1714]">Program WAKA II</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F4F8F5] text-[#5C6D66] text-[11px] font-semibold">
                {waka2Programs.length} Program
              </span>
            </div>

            <ul className="divide-y divide-[#DCEBD8]">
              {waka2Programs.map((prog, idx) => {
                const st = WAKA2_ROW_STYLES[idx % WAKA2_ROW_STYLES.length];
                const Icon = st.Icon;
                return (
                  <li key={prog.id}>
                    <Link
                      href={withYear(`/waka-ii/${prog.id}`)}
                      className="py-3 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-[12px] ${st.bg} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}
                        >
                          <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-[#0F1714] group-hover:text-[#157A46] transition-colors truncate">
                            {prog.name}
                          </p>
                          <p className="text-[12px] text-[#5C6D66] tabular-nums">
                            {prog.totalSantri > 0
                              ? `${prog.totalSantri} santri aktif`
                              : 'Belum ada peserta'}
                          </p>
                        </div>
                      </div>
                      <span className="text-[13.5px] font-bold text-[#0F1714] tabular-nums shrink-0">
                        {prog.isEmpty ? '—' : prog.persenText.replace('.', ',')}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-2.5 border-t border-[#DCEBD8] mt-1">
            <Link
              href={withYear('/waka-ii')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#157A46] hover:underline"
            >
              <span>Lihat semua program</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </motion.article>
      </div>

      {/* ================================================================= */}
      {/* CENTER COLUMN (~46%, 2 stacked cards)                             */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-4 min-w-0">
        {/* 1. White Overview Chart Card: Ringkasan Bulanan */}
        <motion.article
          {...cardMotion(3)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow flex flex-col gap-4 min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold tracking-tight text-[#0F1714]">
              Ringkasan Bulanan
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F8F5] border border-[#DCEBD8] text-[#0F1714] text-[11px] font-semibold tabular-nums">
              {monthlyComparison.length > 0
                ? `${monthlyComparison.length} Bulan Hijriah`
                : `TA ${yearMeta.name}`}
            </span>
          </div>

          {/* 2 Soft Inner Mini-KPI Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href={withYear('/waka-i')}
              className="bg-[#F4F8F5] hover:bg-[#EBF4EE] rounded-[14px] p-4 flex items-center justify-between gap-2 transition-colors group"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1FA968]" aria-hidden="true" />
                  <span className="text-[12px] font-medium text-[#5C6D66]">Bebas Takziran</span>
                </div>
                <p className="text-[22px] sm:text-[24px] leading-tight font-bold text-[#0F1714] tabular-nums">
                  <CountUp target={summary.totalBebasTakziran || 0} duration={700} /> Santri
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E3F7EC] text-[#157A46] text-[11px] font-bold tabular-nums shrink-0">
                {summary.bebasPersen !== null ? formatIdPercent(summary.bebasPersen) : '—'}
              </span>
            </Link>

            <Link
              href={withYear('/waka-i')}
              className="bg-[#F4F8F5] hover:bg-[#EBF4EE] rounded-[14px] p-4 flex items-center justify-between gap-2 transition-colors group"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" aria-hidden="true" />
                  <span className="text-[12px] font-medium text-[#5C6D66]">Kena Takziran</span>
                </div>
                <p className="text-[22px] sm:text-[24px] leading-tight font-bold text-[#0F1714] tabular-nums">
                  <CountUp target={summary.totalPernahTakziran || 0} duration={700} /> Santri
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FDECEB] text-[#C0392B] text-[11px] font-bold tabular-nums shrink-0">
                {summary.takzirPersen !== null ? formatIdPercent(summary.takzirPersen) : 'Bersih'}
              </span>
            </Link>
          </div>

          {/* Dual-Line Spline Area Chart */}
          {chartGeometry ? (
            <div className="relative pt-1">
              <div className="flex flex-wrap items-center justify-end gap-4 mb-2 text-[11px] font-semibold text-[#5C6D66]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1FA968]" aria-hidden="true" />
                  % Tertib WAKA I
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" aria-hidden="true" />
                  % Hadir WAKA II
                </span>
              </div>

              <div className="relative">
                {/* Floating Interactive Tooltip Popover */}
                <AnimatePresence mode="wait">
                  {selectedMonth && (
                    <motion.div
                      key={selectedMonth.key}
                      initial={shouldReduceMotion ? false : { opacity: 0.6, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0.4, y: 2 }}
                      transition={{ duration: 0.14 }}
                      style={{ left: `${tooltipLeftPct}%` }}
                      className="hidden sm:inline-flex items-center gap-2 bg-white border border-[#DCEBD8] rounded-[12px] px-3 py-1.5 tooltip-shadow absolute -top-1 z-10 pointer-events-none whitespace-nowrap text-[11px] font-semibold"
                    >
                      <span className="text-[#0F1714] font-bold">{selectedMonth.label}</span>
                      <span className="text-[#5C6D66]">•</span>
                      <span className="text-[#157A46] tabular-nums">
                        Tertib {formatIdPercent(selectedMonth.tertibPct)}
                      </span>
                      <span className="text-[#5C6D66]">•</span>
                      <span className="text-[#1D5BB8] tabular-nums">
                        Hadir {formatIdPercent(selectedMonth.hadirPct)}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <svg
                  className="w-full max-w-full h-40 sm:h-52 block"
                  viewBox="0 0 568 200"
                  role="img"
                  aria-label="Grafik tren bulanan Tertib WAKA I dan Hadir WAKA II"
                >
                  <defs>
                    <linearGradient id="finovaGradEmerald" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1FA968" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#1FA968" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="finovaGradAzure" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.17" />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Gridlines & Y-Axis */}
                  {chartGeometry.yTicks.map((tk) => (
                    <g key={tk.val}>
                      <line
                        x1="44"
                        y1={tk.y}
                        x2="545"
                        y2={tk.y}
                        stroke="#DCEBD8"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y={tk.y + 4}
                        fill="#5C6D66"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {tk.val}%
                      </text>
                    </g>
                  ))}

                  {/* Azure Area & Line (% Hadir WAKA II) */}
                  {chartGeometry.hadir.areaPath && (
                    <path d={chartGeometry.hadir.areaPath} fill="url(#finovaGradAzure)" />
                  )}
                  {chartGeometry.hadir.linePath && (
                    <motion.path
                      d={chartGeometry.hadir.linePath}
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      initial={shouldReduceMotion ? false : { pathLength: 0.25, opacity: 0.5 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.75, ease: [0.2, 0, 0, 1] }}
                    />
                  )}

                  {/* Emerald Area & Line (% Tertib WAKA I) */}
                  {chartGeometry.tertib.areaPath && (
                    <path d={chartGeometry.tertib.areaPath} fill="url(#finovaGradEmerald)" />
                  )}
                  {chartGeometry.tertib.linePath && (
                    <motion.path
                      d={chartGeometry.tertib.linePath}
                      fill="none"
                      stroke="#1FA968"
                      strokeWidth="2.75"
                      strokeLinecap="round"
                      initial={shouldReduceMotion ? false : { pathLength: 0.25, opacity: 0.5 }}
                      animate={{ pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.65, ease: [0.2, 0, 0, 1] }}
                    />
                  )}

                  {/* Active Vertical Hairline & Data Dots */}
                  {chartGeometry.xCoords[safeMonthIdx] !== undefined && (
                    <line
                      x1={chartGeometry.xCoords[safeMonthIdx]}
                      y1="30"
                      x2={chartGeometry.xCoords[safeMonthIdx]}
                      y2={chartGeometry.bottomY}
                      stroke="#5C6D66"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                  )}

                  {monthlyComparison.map((m, idx) => {
                    const x = chartGeometry.xCoords[idx];
                    const tPt = chartGeometry.tertibPts[idx];
                    const hPt = chartGeometry.hadirPts[idx];
                    const isActive = idx === safeMonthIdx;
                    return (
                      <g
                        key={m.key}
                        className="cursor-pointer"
                        onMouseEnter={() => setActiveMonthIdx(idx)}
                        onClick={() => setActiveMonthIdx(idx)}
                      >
                        <rect
                          x={x - 24}
                          y={chartGeometry.topY - 6}
                          width="48"
                          height={chartGeometry.bottomY - chartGeometry.topY + 34}
                          fill="transparent"
                        />
                        {tPt && (
                          <circle
                            cx={tPt.x}
                            cy={tPt.y}
                            r={isActive ? 5.5 : 3}
                            fill={isActive ? '#1FA968' : '#FFFFFF'}
                            stroke={isActive ? '#FFFFFF' : '#1FA968'}
                            strokeWidth="2"
                            className="transition-all"
                          />
                        )}
                        {hPt && (
                          <circle
                            cx={hPt.x}
                            cy={hPt.y}
                            r={isActive ? 5.5 : 3}
                            fill={isActive ? '#3B82F6' : '#FFFFFF'}
                            stroke={isActive ? '#FFFFFF' : '#3B82F6'}
                            strokeWidth="2"
                            className="transition-all"
                          />
                        )}
                        <text
                          x={x}
                          y="188"
                          textAnchor="middle"
                          fill={isActive ? '#0F1714' : '#5C6D66'}
                          fontSize="11"
                          fontWeight={isActive ? '700' : '600'}
                        >
                          {m.shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Mobile Inline Selected Month Readout */}
                {selectedMonth && (
                  <div className="sm:hidden mt-2 flex items-center justify-center gap-2 text-[11px] font-semibold bg-[#F4F8F5] rounded-full py-1.5 px-3">
                    <span className="text-[#0F1714] font-bold">{selectedMonth.label}:</span>
                    <span className="text-[#157A46] tabular-nums">
                      Tertib {formatIdPercent(selectedMonth.tertibPct)}
                    </span>
                    <span className="text-[#5C6D66]">•</span>
                    <span className="text-[#1D5BB8] tabular-nums">
                      Hadir {formatIdPercent(selectedMonth.hadirPct)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-10 px-4 text-center rounded-[16px] bg-[#F4F8F5] border border-dashed border-[#C9DFC4]">
              <p className="text-sm font-bold text-[#0F1714]">
                Belum ada rekap bulanan pada TA {yearMeta.name}
              </p>
              <p className="text-xs text-[#5C6D66] mt-1 max-w-md mx-auto">
                Grafik tren kedisiplinan WAKA I dan kehadiran WAKA II akan tampil otomatis setelah data periode baru mulai diisi.
              </p>
            </div>
          )}
        </motion.article>

        {/* 2. White List Card: Agenda Kalender MMD */}
        <motion.article
          {...cardMotion(4)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow flex-1 flex flex-col justify-between min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-[18px] font-bold tracking-tight text-[#0F1714]">
              Agenda Kalender MMD
            </h2>
            <Link
              href={withYear('/kalender-mmd')}
              className="text-[12px] font-semibold text-[#157A46] hover:underline shrink-0"
            >
              Lihat Semua
            </Link>
          </div>

          {kalender.upcomingItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-[16px] bg-[#F4F8F5] border border-dashed border-[#C9DFC4]">
              <CalendarDays className="w-7 h-7 text-[#378E87] mb-2" aria-hidden="true" />
              <p className="text-sm font-bold text-[#0F1714]">
                Belum ada agenda Kalender MMD {yearMeta.name}
              </p>
              <p className="text-xs text-[#5C6D66] mt-1 max-w-sm">
                Kalender periode ini dimulai kosong agar tidak tercampur dengan agenda periode sebelumnya.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#DCEBD8]">
              {kalender.upcomingItems.map((item, idx) => {
                const tone = getAgendaRowTone(item.kordinator, idx);
                const Icon = tone.Icon;
                return (
                  <li key={item.id}>
                    <Link
                      href={withYear('/kalender-mmd')}
                      className="py-3 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-[12px] ${tone.iconBg} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105`}
                        >
                          <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-[#0F1714] group-hover:text-[#157A46] transition-colors truncate">
                            {item.kegiatan}
                          </p>
                          <p className="text-[12px] text-[#5C6D66] tabular-nums truncate">
                            {item.tanggalLengkap}
                          </p>
                        </div>
                      </div>
                      <span
                        title={item.waktu || item.kordinator}
                        className={`px-2.5 sm:px-3 py-1 rounded-full ${tone.badge} text-[10.5px] sm:text-[11px] font-semibold shrink-0 whitespace-nowrap max-w-[108px] sm:max-w-[165px] truncate`}
                      >
                        {item.waktu || item.kordinator}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </motion.article>
      </div>

      {/* ================================================================= */}
      {/* RIGHT COLUMN (~28%, 3 stacked cards)                              */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-4 min-w-0">
        {/* 1. Deep Obsidian Focal Card: Akses Cepat (4 Glowing Pastel Tiles) */}
        <motion.article
          {...cardMotion(5)}
          className="obsidian-card-surface text-white rounded-[22px] p-4 sm:p-[22px] bento-shadow min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-bold text-white">Akses Cepat</h2>
            <Link
              href={withYear('/kalender-mmd')}
              aria-label="Buka Kalender MMD"
              title="Buka Kalender MMD"
              className="w-8 h-8 rounded-full finova-capsule-bg text-white flex items-center justify-center hover:scale-105 transition-transform"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.href}
                  href={withYear(act.href)}
                  prefetch={act.prefetch}
                  className={`group min-w-0 bg-[#171C1B] border border-[#252D2B] rounded-[14px] px-1 py-2.5 sm:py-3 flex flex-col items-center gap-1.5 sm:gap-2 transition-all duration-200 hover:-translate-y-1 ${act.glow}`}
                >
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-[12px] ${act.tileBg} flex items-center justify-center transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Icon className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-semibold text-white whitespace-nowrap truncate max-w-full">
                    {act.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </motion.article>

        {/* 2. White Donut Chart Card: Sebaran Angkatan */}
        <motion.article
          {...cardMotion(6)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-bold text-[#0F1714]">Sebaran Angkatan</h2>
            <button
              type="button"
              onClick={() => setDonutMode((m) => (m === 'jenjang' ? 'angkatan' : 'jenjang'))}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F4F8F5] hover:bg-[#E3F7EC] border border-[#DCEBD8] text-[#0F1714] hover:text-[#157A46] text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <span>{donutMode === 'jenjang' ? 'Per Jenjang' : '9 Angkatan'}</span>
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>

          {donutMode === 'jenjang' ? (
            <div className="flex items-center justify-between gap-3 sm:gap-4 min-w-0">
              <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex items-center justify-center">
                <svg
                  className="w-28 h-28 sm:w-32 sm:h-32 -rotate-90"
                  viewBox="0 0 120 120"
                  role="img"
                  aria-label={`Donut sebaran ${formatIdNumber(donutSegments.total)} santri`}
                >
                  <circle cx="60" cy="60" r="44" fill="none" stroke="#F4F8F5" strokeWidth="18" />
                  {donutSegments.segments.map((seg, i) => {
                    const dimmed = hoveredJenjang && hoveredJenjang !== seg.id;
                    return (
                      <motion.circle
                        key={seg.id}
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={hoveredJenjang === seg.id ? 20 : 18}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        strokeLinecap="round"
                        initial={shouldReduceMotion ? false : { opacity: 0.3, scale: 0.94 }}
                        animate={{ opacity: dimmed ? 0.35 : 1, scale: 1 }}
                        transition={{ duration: 0.45, delay: i * 0.08 }}
                        className="cursor-pointer origin-center transition-all"
                        onMouseEnter={() => setHoveredJenjang(seg.id)}
                        onMouseLeave={() => setHoveredJenjang(null)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-[18px] font-extrabold text-[#0F1714] tabular-nums leading-none">
                    {activeDonutItem ? formatIdNumber(activeDonutItem.count) : formatIdNumber(donutSegments.total)}
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#5C6D66] mt-1">
                    {activeDonutItem ? `${activeDonutItem.pct}% ${activeDonutItem.id}` : 'Total Santri'}
                  </span>
                </div>
              </div>

              <ul className="flex-1 flex flex-col gap-3">
                {donutSegments.segments.map((seg) => (
                  <li
                    key={seg.id}
                    onMouseEnter={() => setHoveredJenjang(seg.id)}
                    onMouseLeave={() => setHoveredJenjang(null)}
                    className={`flex items-center justify-between gap-2 px-2 py-1 -mx-2 rounded-lg transition-colors cursor-pointer ${
                      hoveredJenjang === seg.id ? 'bg-[#F4F8F5]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[12px] font-medium text-[#0F1714] truncate">
                        {seg.label}
                      </span>
                    </div>
                    <span className="text-[13px] font-bold text-[#0F1714] tabular-nums shrink-0">
                      {formatIdNumber(seg.count)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {angkatanStats.map((ag) =>
                isAdmin ? (
                  <Link
                    key={ag.id}
                    href={withYear(`/database-santri?angkatan=${encodeURIComponent(ag.id)}`)}
                    prefetch={false}
                    className={`px-2.5 py-2 rounded-[12px] border text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                      ag.isEmptyIntake
                        ? 'bg-[#F4F8F5]/60 border-dashed border-[#D9B85B] text-[#855D00]'
                        : 'bg-[#F4F8F5] hover:bg-[#0D1110] hover:text-white border-[#DCEBD8] text-[#0F1714] group'
                    }`}
                  >
                    <span className="block text-[11px] font-bold leading-tight">{ag.label}</span>
                    <span className="block text-[13px] font-extrabold tabular-nums mt-0.5">
                      {ag.count}
                    </span>
                  </Link>
                ) : (
                  <div
                    key={ag.id}
                    className={`px-2.5 py-2 rounded-[12px] border text-left ${
                      ag.isEmptyIntake
                        ? 'bg-[#F4F8F5]/60 border-dashed border-[#D9B85B] text-[#855D00]'
                        : 'bg-[#F4F8F5] border-[#DCEBD8] text-[#0F1714]'
                    }`}
                  >
                    <span className="block text-[11px] font-bold leading-tight">{ag.label}</span>
                    <span className="block text-[13px] font-extrabold tabular-nums mt-0.5">
                      {ag.count}
                    </span>
                  </div>
                )
              )}
            </div>
          )}

          <p className="text-[12px] text-[#5C6D66] mt-4 pt-2.5 border-t border-[#DCEBD8]">
            {summary.promotionInfo?.active
              ? `${summary.activeAngkatanCount} angkatan terisi • 5 MI & MIS/SP siap diisi`
              : `Tersebar di ${summary.totalAngkatan || 9} angkatan aktif`}
          </p>
        </motion.article>

        {/* 3. White Feed Card: Delegasi Bahtsul Masail */}
        <motion.article
          {...cardMotion(7)}
          className="bg-white border border-[#DCEBD8] rounded-[22px] p-4 sm:p-[22px] bento-shadow flex-1 flex flex-col justify-between min-w-0 max-w-full overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-[16px] font-bold text-[#0F1714] truncate">
              Delegasi Bahtsul Masail
            </h2>
            <Link
              href={withYear('/bahsu')}
              className="text-[12px] font-semibold text-[#157A46] hover:underline shrink-0"
            >
              Lihat Semua
            </Link>
          </div>

          {bahsu.recentEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-3 rounded-[16px] bg-[#F4F8F5] border border-dashed border-[#C9DFC4]">
              <Scale className="w-6 h-6 text-[#378E87] mb-1.5" aria-hidden="true" />
              <p className="text-xs font-bold text-[#0F1714]">
                Belum ada delegasi BM {yearMeta.name}
              </p>
              <p className="text-[11px] text-[#5C6D66] mt-0.5">
                {formatIdNumber(summary.totalAnggotaLbm)} master anggota Lajnah Bahtsul Masail siap bertugas.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#DCEBD8]">
              {bahsu.recentEvents.map((evt) => {
                const isUpcoming = evt.statusKeberangkatan === 'BELUM_BERANGKAT';
                const isIzin = evt.statusKeberangkatan === 'IZIN';
                const badgeCls = isUpcoming
                  ? 'bg-[#FEF4D6] text-[#855D00]'
                  : isIzin
                    ? 'bg-[#E8F1FD] text-[#1D5BB8]'
                    : 'bg-[#E3F7EC] text-[#157A46]';
                const badgeText = isUpcoming ? 'Terjadwal' : isIzin ? 'Izin' : 'Sudah';

                return (
                  <li key={evt.id}>
                    <Link
                      href={withYear('/bahsu')}
                      className="py-2.5 flex items-center justify-between gap-2.5 group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-[12px] bg-[#F4F8F5] text-[#0F1714] flex items-center justify-center shrink-0 group-hover:bg-[#E3F7EC] group-hover:text-[#157A46] transition-colors">
                          {isUpcoming ? (
                            <Clock className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Scale className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#0F1714] group-hover:text-[#157A46] transition-colors truncate">
                            {evt.acara}
                          </p>
                          <p className="text-[11.5px] text-[#5C6D66] tabular-nums truncate">
                            {evt.tanggal}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full ${badgeCls} text-[11px] font-semibold shrink-0`}
                      >
                        {badgeText}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </motion.article>
      </div>
    </div>
  );
}
