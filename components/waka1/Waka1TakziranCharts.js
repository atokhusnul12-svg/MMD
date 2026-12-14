'use client';

import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  PieChart as PieChartIcon,
  GraduationCap,
  Home,
  ChevronDown,
  ChevronUp,
  Filter,
  CheckCircle2,
} from 'lucide-react';
import { useInViewOnce } from '@/lib/useInViewOnce';
import CountUp from '@/components/motion/CountUp';

// Palet harmonis selaras tema Islamic Contemporary MMD (untuk segmen diagram domisili)
const DOMISILI_PALETTE = [
  '#8A2F1B', // Terracotta Crimson (#1)
  '#B5522E', // Burnt Sienna (#2)
  '#C47C35', // Warm Ochre (#3)
  '#A58438', // Antique Gold (#4)
  '#2D6A9F', // Muted Slate Blue (#5)
  '#1D7A6F', // Emerald Teal (#6)
  '#7C8B84', // Neutral Slate (Lainnya)
];

const TINGKAT_BADGE = {
  MI: 'bg-[#EFF5F9] text-[#224A63] border-[#C5D9E8]',
  MTs: 'bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]',
  MA: 'bg-[#E8F5F3] text-[#155D54] border-[#C8E3DC]',
};

function formatPercent(value) {
  if (!Number.isFinite(value) || value <= 0) return '0%';
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}%`;
}

/**
 * Waka1TakziranCharts
 * Menampilkan dua diagram analitik interaktif pada halaman WAKA I:
 * 1. Diagram Batang Horizontal: Peringkat & Persentase Kelas Paling Banyak Kena Takziran
 * 2. Diagram Donut SVG + Batang Proporsi: Distribusi & Persentase Domisili Paling Banyak Kena Takziran
 *
 * Seluruh angka dihitung langsung secara reaktif dari data santri (`students`),
 * mendukung filter Bulan (Global / per bulan), filter Tingkat (Semua / MI / MTs / MA),
 * dan dua mode persentase (Porsi dari Total Takziran vs Rasio di dalam Kelas/Domisili).
 */
export default function Waka1TakziranCharts({
  students = [],
  bulanList = [],
  onFilterByKelas,
  onFilterByDomisili,
}) {
  const [sectionRef, isInView] = useInViewOnce({ threshold: 0.15 });
  const [selectedMonthId, setSelectedMonthId] = useState('ALL');
  const [selectedTingkat, setSelectedTingkat] = useState('ALL');
  const [metricMode, setMetricMode] = useState('share'); // 'share' (% dari total takziran) | 'rate' (% rasio di kelas/domisili)
  const [showAllKelas, setShowAllKelas] = useState(false);
  const [hoveredDomIndex, setHoveredDomIndex] = useState(null);

  const selectedMonthObj = useMemo(
    () => bulanList.find((b) => b.id === selectedMonthId) || null,
    [bulanList, selectedMonthId]
  );

  // Hitung agregasi kelas dan domisili secara real-time mengikuti filter aktif
  const analytics = useMemo(() => {
    const scopedStudents =
      selectedTingkat === 'ALL'
        ? students
        : students.filter((s) => s.tingkat === selectedTingkat);

    const kelasMap = new Map();
    const domMap = new Map();
    let totalSantriScope = 0;
    let totalTakzirScope = 0;

    for (const s of scopedStudents) {
      totalSantriScope += 1;
      const isTakzirInScope =
        selectedMonthId === 'ALL'
          ? (s.totalTakziran || 0) > 0
          : Boolean(s.takziranBulanan && s.takziranBulanan[selectedMonthId]);

      if (isTakzirInScope) {
        totalTakzirScope += 1;
      }

      // 1. Agregasi per Kelas (Tingkat + Kelas agar "MI 1 A" tidak bercampur dengan "MTs 1 A")
      const kelasLabel = `${s.tingkat} ${s.kelas}`.trim();
      if (!kelasMap.has(kelasLabel)) {
        kelasMap.set(kelasLabel, {
          key: kelasLabel,
          label: kelasLabel,
          tingkat: s.tingkat,
          kelas: s.kelas,
          totalSantri: 0,
          kenaTakzir: 0,
        });
      }
      const kItem = kelasMap.get(kelasLabel);
      kItem.totalSantri += 1;
      if (isTakzirInScope) kItem.kenaTakzir += 1;

      // 2. Agregasi per Domisili
      const domClean =
        s.domisili && String(s.domisili).trim() !== '' && String(s.domisili).trim() !== '-'
          ? String(s.domisili).trim()
          : 'Belum Tercatat';
      if (!domMap.has(domClean)) {
        domMap.set(domClean, {
          key: domClean,
          label: domClean,
          rawDomisili: s.domisili && s.domisili !== '-' ? String(s.domisili).trim() : '-',
          totalSantri: 0,
          kenaTakzir: 0,
        });
      }
      const dItem = domMap.get(domClean);
      dItem.totalSantri += 1;
      if (isTakzirInScope) dItem.kenaTakzir += 1;
    }

    const enrichAndSort = (mapObj) => {
      const list = Array.from(mapObj.values()).map((item) => {
        const sharePercent =
          totalTakzirScope > 0 ? (item.kenaTakzir / totalTakzirScope) * 100 : 0;
        const ratePercent =
          item.totalSantri > 0 ? (item.kenaTakzir / item.totalSantri) * 100 : 0;
        return {
          ...item,
          sharePercent: Math.round(sharePercent * 10) / 10,
          ratePercent: Math.round(ratePercent * 10) / 10,
        };
      });

      list.sort((a, b) => {
        if (metricMode === 'rate') {
          if (b.ratePercent !== a.ratePercent) return b.ratePercent - a.ratePercent;
          if (b.kenaTakzir !== a.kenaTakzir) return b.kenaTakzir - a.kenaTakzir;
        } else {
          if (b.kenaTakzir !== a.kenaTakzir) return b.kenaTakzir - a.kenaTakzir;
          if (b.ratePercent !== a.ratePercent) return b.ratePercent - a.ratePercent;
        }
        return a.label.localeCompare(b.label, 'id', { numeric: true });
      });

      return list;
    };

    const allKelas = enrichAndSort(kelasMap);
    const allDomisili = enrichAndSort(domMap);

    const activeKelas = allKelas.filter((k) => k.kenaTakzir > 0);
    const activeDomisili = allDomisili.filter((d) => d.kenaTakzir > 0);

    return {
      totalSantriScope,
      totalTakzirScope,
      allKelas,
      activeKelas,
      allDomisili,
      activeDomisili,
      topKelas: activeKelas[0] || null,
      topDomisili: activeDomisili[0] || null,
    };
  }, [students, selectedMonthId, selectedTingkat, metricMode]);

  // Siapkan data segmen SVG Donut untuk Domisili (Top 6 + Lainnya agar diagram tidak penuh sesak)
  const donutConfig = useMemo(() => {
    const active = analytics.activeDomisili;
    const total = analytics.totalTakzirScope;
    const size = 188;
    const strokeWidth = 26;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;

    if (total === 0 || active.length === 0) {
      return { size, strokeWidth, radius, circumference, segments: [] };
    }

    const grouped = [];
    if (active.length <= 6) {
      active.forEach((d, idx) => {
        grouped.push({
          ...d,
          color: DOMISILI_PALETTE[idx % (DOMISILI_PALETTE.length - 1)],
          isOther: false,
        });
      });
    } else {
      active.slice(0, 6).forEach((d, idx) => {
        grouped.push({
          ...d,
          color: DOMISILI_PALETTE[idx],
          isOther: false,
        });
      });
      const rest = active.slice(6);
      const restTakzir = rest.reduce((acc, r) => acc + r.kenaTakzir, 0);
      const restTotalSantri = rest.reduce((acc, r) => acc + r.totalSantri, 0);
      grouped.push({
        key: '__OTHER__',
        label: `Lainnya (${rest.length} domisili)`,
        rawDomisili: null,
        totalSantri: restTotalSantri,
        kenaTakzir: restTakzir,
        sharePercent: Math.round((restTakzir / total) * 1000) / 10,
        ratePercent:
          restTotalSantri > 0 ? Math.round((restTakzir / restTotalSantri) * 1000) / 10 : 0,
        color: DOMISILI_PALETTE[6],
        isOther: true,
      });
    }

    let accumulatedRatio = 0;
    const segments = grouped.map((seg, idx) => {
      const ratio = seg.kenaTakzir / total;
      const length = ratio * circumference;
      const offset = -accumulatedRatio * circumference;
      accumulatedRatio += ratio;
      return {
        ...seg,
        index: idx,
        length,
        offset,
      };
    });

    return { size, strokeWidth, radius, circumference, segments };
  }, [analytics]);

  const visibleKelas = showAllKelas
    ? analytics.activeKelas
    : analytics.activeKelas.slice(0, 12);

  const maxKelasMetric = useMemo(() => {
    if (analytics.activeKelas.length === 0) return 1;
    return Math.max(
      ...analytics.activeKelas.map((k) =>
        metricMode === 'rate' ? k.ratePercent : k.sharePercent
      ),
      1
    );
  }, [analytics.activeKelas, metricMode]);

  const maxDomMetric = useMemo(() => {
    if (analytics.activeDomisili.length === 0) return 1;
    return Math.max(
      ...analytics.activeDomisili.map((d) =>
        metricMode === 'rate' ? d.ratePercent : d.sharePercent
      ),
      1
    );
  }, [analytics.activeDomisili, metricMode]);

  const activeHoveredSegment =
    hoveredDomIndex !== null ? donutConfig.segments[hoveredDomIndex] || null : null;

  const scopeLabel = selectedMonthObj
    ? `Bulan ${selectedMonthObj.name}`
    : `Seluruh Periode (${bulanList.length} Bulan)`;

  return (
    <section
      ref={sectionRef}
      aria-label="Diagram Analitik Takziran per Kelas dan Domisili"
      className="space-y-4 sm:space-y-5"
    >
      {/* Baris Kontrol Analitik (Filter Bulan, Tingkat & Mode Persentase) */}
      <div className="bg-white rounded-2xl border border-[#DCE5E0] shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#26332E] font-serif flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#8A2F1B] shrink-0" aria-hidden="true" />
              <span>Diagram Persentase Takziran per Kelas &amp; Domisili</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6E66] mt-0.5">
              Menampilkan sebaran {analytics.totalTakzirScope} santri kena takziran dari {analytics.totalSantriScope} santri pada {scopeLabel}.
            </p>
          </div>

          {/* Kontrol Filter & Mode */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Bulan */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="waka1-chart-bulan" className="sr-only">
                Filter Bulan Diagram
              </label>
              <select
                id="waka1-chart-bulan"
                value={selectedMonthId}
                onChange={(e) => setSelectedMonthId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#DCE5E0] bg-[#F7F5EF] text-xs font-semibold text-[#26332E] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] cursor-pointer"
              >
                <option value="ALL">Semua Bulan (Global)</option>
                {bulanList.map((b) => (
                  <option key={b.id} value={b.id}>
                    Bulan {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter Tingkat */}
            <div
              role="group"
              aria-label="Filter Tingkat Madrasah"
              className="inline-flex rounded-lg border border-[#DCE5E0] bg-[#F7F5EF] p-0.5"
            >
              {['ALL', 'MI', 'MTs', 'MA'].map((t) => {
                const active = selectedTingkat === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTingkat(t)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                      active
                        ? 'bg-[#1D7A6F] text-white shadow-2xs'
                        : 'text-[#5C6E66] hover:text-[#26332E]'
                    }`}
                  >
                    {t === 'ALL' ? 'Semua' : t}
                  </button>
                );
              })}
            </div>

            {/* Toggle Mode Persentase */}
            <div
              role="group"
              aria-label="Mode Perhitungan Persentase"
              className="inline-flex rounded-lg border border-[#DCE5E0] bg-[#F7F5EF] p-0.5"
            >
              <button
                type="button"
                aria-pressed={metricMode === 'share'}
                onClick={() => setMetricMode('share')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                  metricMode === 'share'
                    ? 'bg-[#8A2F1B] text-white shadow-2xs'
                    : 'text-[#5C6E66] hover:text-[#26332E]'
                }`}
                title="Persentase kontribusi dari seluruh santri yang kena takziran"
              >
                % dari Total Takzir
              </button>
              <button
                type="button"
                aria-pressed={metricMode === 'rate'}
                onClick={() => setMetricMode('rate')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                  metricMode === 'rate'
                    ? 'bg-[#8A2F1B] text-white shadow-2xs'
                    : 'text-[#5C6E66] hover:text-[#26332E]'
                }`}
                title="Persentase santri kena takziran dibanding jumlah penghuni kelas/domisili masing-masing"
              >
                % Rasio Internal
              </button>
            </div>
          </div>
        </div>

        {/* Kartu Sorotan Peringkat #1 Kelas & Domisili */}
        {analytics.totalTakzirScope > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {analytics.topKelas && (
              <button
                type="button"
                onClick={() =>
                  onFilterByKelas &&
                  onFilterByKelas({
                    tingkat: analytics.topKelas.tingkat,
                    kelas: analytics.topKelas.kelas,
                    bulanId: selectedMonthId,
                  })
                }
                className="text-left p-3.5 rounded-xl bg-[#FAF0ED]/70 border border-[#E8BCB0] hover:border-[#8A2F1B] transition-colors flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#8A2F1B]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#8A2F1B] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A2F1B]">
                      {metricMode === 'rate'
                        ? 'Rasio Takziran Tertinggi (Kelas)'
                        : 'Kelas Terbanyak Kena Takziran'}
                    </p>
                    <p className="text-base sm:text-lg font-extrabold text-[#26332E] font-serif truncate">
                      {analytics.topKelas.label}
                    </p>
                    <p className="text-xs text-[#5C6E66]">
                      {analytics.topKelas.kenaTakzir} dari {analytics.topKelas.totalSantri} santri ({formatPercent(analytics.topKelas.ratePercent)} di kelas)
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xl sm:text-2xl font-black text-[#8A2F1B] font-serif block leading-none">
                    <CountUp
                      target={
                        metricMode === 'rate'
                          ? analytics.topKelas.ratePercent
                          : analytics.topKelas.sharePercent
                      }
                      decimals={1}
                      suffix="%"
                      duration={700}
                    />
                  </span>
                  <span className="text-[10px] font-semibold text-[#5C6E66] mt-1 block">
                    {metricMode === 'rate' ? 'rasio kelas' : 'dari total takzir'}
                  </span>
                </div>
              </button>
            )}

            {analytics.topDomisili && (
              <button
                type="button"
                onClick={() =>
                  onFilterByDomisili &&
                  analytics.topDomisili.rawDomisili &&
                  onFilterByDomisili({
                    domisili: analytics.topDomisili.rawDomisili,
                    tingkat: selectedTingkat,
                    bulanId: selectedMonthId,
                  })
                }
                className="text-left p-3.5 rounded-xl bg-[#FAF3E6]/80 border border-[#E8D5A7] hover:border-[#8C6D23] transition-colors flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#8C6D23]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#8C6D23] text-white flex items-center justify-center shrink-0">
                    <Home className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6D23]">
                      {metricMode === 'rate'
                        ? 'Rasio Takziran Tertinggi (Domisili)'
                        : 'Domisili Terbanyak Kena Takziran'}
                    </p>
                    <p className="text-base sm:text-lg font-extrabold text-[#26332E] font-serif truncate">
                      {analytics.topDomisili.label}
                    </p>
                    <p className="text-xs text-[#5C6E66]">
                      {analytics.topDomisili.kenaTakzir} dari {analytics.topDomisili.totalSantri} santri ({formatPercent(analytics.topDomisili.ratePercent)} penghuni)
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xl sm:text-2xl font-black text-[#8C6D23] font-serif block leading-none">
                    <CountUp
                      target={
                        metricMode === 'rate'
                          ? analytics.topDomisili.ratePercent
                          : analytics.topDomisili.sharePercent
                      }
                      decimals={1}
                      suffix="%"
                      duration={700}
                    />
                  </span>
                  <span className="text-[10px] font-semibold text-[#5C6E66] mt-1 block">
                    {metricMode === 'rate' ? 'rasio domisili' : 'dari total takzir'}
                  </span>
                </div>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Empty State jika belum ada pelanggaran pada cakupan filter aktif */}
      {analytics.totalTakzirScope === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE5E0] p-8 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-[#E8F5F3] text-[#1D7A6F] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-[#26332E] font-serif">
            Nihil Takziran pada Filter Ini
          </h3>
          <p className="text-xs sm:text-sm text-[#5C6E66] max-w-md mx-auto">
            Tidak ada santri yang tercatat terkena takziran pada {scopeLabel}
            {selectedTingkat !== 'ALL' ? ` untuk tingkat ${selectedTingkat}` : ''}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* ============================================================== */}
          {/* DIAGRAM 1: BAR CHART HORIZONTAL — KELAS PALING BANYAK TAKZIRAN */}
          {/* ============================================================== */}
          <div className="xl:col-span-6 bg-white rounded-2xl border border-[#DCE5E0] shadow-xs p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DCE5E0]">
                <div>
                  <h3 className="text-base font-bold text-[#26332E] font-serif flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#8A2F1B] shrink-0" aria-hidden="true" />
                    <span>Diagram Takziran per Kelas</span>
                  </h3>
                  <p className="text-xs text-[#5C6E66] mt-0.5">
                    {metricMode === 'rate'
                      ? 'Diurutkan dari rasio tertinggi di masing-masing kelas'
                      : 'Diurutkan dari jumlah & kontribusi terbanyak terhadap total takziran'}
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0] shrink-0">
                  {analytics.activeKelas.length} / {analytics.allKelas.length} Kelas
                </span>
              </div>

              <div className="space-y-2">
                {visibleKelas.map((item, idx) => {
                  const primaryPct =
                    metricMode === 'rate' ? item.ratePercent : item.sharePercent;
                  const secondaryPct =
                    metricMode === 'rate' ? item.sharePercent : item.ratePercent;
                  const barScale = Math.min(Math.max(primaryPct / maxKelasMetric, 0.03), 1);
                  const isTopThree = idx < 3;
                  const badgeStyle =
                    TINGKAT_BADGE[item.tingkat] || 'bg-[#F7F5EF] text-[#26332E] border-[#DCE5E0]';

                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onFilterByKelas &&
                        onFilterByKelas({
                          tingkat: item.tingkat,
                          kelas: item.kelas,
                          bulanId: selectedMonthId,
                        })
                      }
                      className="w-full text-left group p-2 rounded-xl border border-transparent hover:border-[#DCE5E0] hover:bg-[#F7F5EF]/70 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
                      title={`Klik untuk melihat daftar santri kena takziran di ${item.label}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md text-[11px] font-bold font-mono flex items-center justify-center shrink-0 ${
                              isTopThree
                                ? 'bg-[#8A2F1B] text-white'
                                : 'bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-bold text-xs sm:text-sm text-[#26332E] group-hover:text-[#1D7A6F] truncate">
                            {item.label}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${badgeStyle}`}
                          >
                            {item.tingkat}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2 shrink-0 text-right">
                          <span className="text-[11px] text-[#5C6E66] hidden sm:inline">
                            {item.kenaTakzir}/{item.totalSantri} santri
                          </span>
                          <span
                            className={`text-sm font-black font-mono ${
                              isTopThree ? 'text-[#8A2F1B]' : 'text-[#26332E]'
                            }`}
                          >
                            {formatPercent(primaryPct)}
                          </span>
                        </div>
                      </div>

                      {/* Batang Diagram Horizontal */}
                      <div className="w-full h-2.5 bg-[#EFECE4] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-transform duration-700 ease-out origin-left motion-reduce:transition-none ${
                            idx === 0
                              ? 'bg-[#8A2F1B]'
                              : idx === 1
                              ? 'bg-[#B5522E]'
                              : idx === 2
                              ? 'bg-[#C47C35]'
                              : 'bg-[#1D7A6F]/80'
                          }`}
                          style={{
                            transform: isInView ? `scaleX(${barScale})` : 'scaleX(0)',
                            transitionDelay: `${Math.min(idx * 45, 360)}ms`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-[#5C6E66] mt-1">
                        <span className="sm:hidden">
                          {item.kenaTakzir} dari {item.totalSantri} santri
                        </span>
                        <span className="ml-auto">
                          {metricMode === 'rate'
                            ? `Porsi dari total takziran: ${formatPercent(secondaryPct)}`
                            : `Rasio di kelas ini: ${formatPercent(secondaryPct)} (${item.kenaTakzir}/${item.totalSantri})`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer / Toggle Tampilkan Semua Kelas */}
            <div className="pt-3 border-t border-[#DCE5E0] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#5C6E66] inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" />
                <span>Klik baris kelas untuk menyaring tabel santri</span>
              </span>

              {analytics.activeKelas.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowAllKelas((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-[#F7F5EF] hover:bg-[#E8F5F3] text-xs font-semibold text-[#1D7A6F] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
                >
                  {showAllKelas ? (
                    <>
                      <span>Tampilkan Top 12</span>
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Lihat Semua ({analytics.activeKelas.length} Kelas)</span>
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* DIAGRAM 2: DONUT SVG + BAR — DOMISILI PALING BANYAK TAKZIRAN   */}
          {/* ============================================================== */}
          <div className="xl:col-span-6 bg-white rounded-2xl border border-[#DCE5E0] shadow-xs p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#DCE5E0]">
                <div>
                  <h3 className="text-base font-bold text-[#26332E] font-serif flex items-center gap-2">
                    <PieChartIcon className="w-4 h-4 text-[#8C6D23] shrink-0" aria-hidden="true" />
                    <span>Diagram Takziran per Domisili</span>
                  </h3>
                  <p className="text-xs text-[#5C6E66] mt-0.5">
                    Proporsi kontribusi (diagram lingkaran) dan rasio per asrama/pondok
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0] shrink-0">
                  {analytics.activeDomisili.length} Domisili Aktif
                </span>
              </div>

              {/* Donut Chart Interaktif + Legenda Ringkas Top 6 */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#F7F5EF]/60 rounded-xl p-4 border border-[#DCE5E0]/80">
                <div className="sm:col-span-5 flex justify-center">
                  <div className="relative" style={{ width: donutConfig.size, height: donutConfig.size }}>
                    <svg
                      width={donutConfig.size}
                      height={donutConfig.size}
                      viewBox={`0 0 ${donutConfig.size} ${donutConfig.size}`}
                      className="-rotate-90"
                      role="img"
                      aria-label={`Diagram lingkaran proporsi takziran per domisili dari ${analytics.totalTakzirScope} santri`}
                    >
                      <circle
                        cx={donutConfig.size / 2}
                        cy={donutConfig.size / 2}
                        r={donutConfig.radius}
                        fill="none"
                        stroke="#E8E4DA"
                        strokeWidth={donutConfig.strokeWidth}
                      />
                      {donutConfig.segments.map((seg) => {
                        const isHovered = hoveredDomIndex === seg.index;
                        const isDimmed = hoveredDomIndex !== null && !isHovered;
                        return (
                          <circle
                            key={seg.key}
                            cx={donutConfig.size / 2}
                            cy={donutConfig.size / 2}
                            r={donutConfig.radius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={
                              isHovered
                                ? donutConfig.strokeWidth + 4
                                : donutConfig.strokeWidth
                            }
                            strokeDasharray={`${isInView ? seg.length : 0} ${donutConfig.circumference}`}
                            strokeDashoffset={seg.offset}
                            opacity={isDimmed ? 0.35 : 1}
                            className="transition-all duration-500 ease-out cursor-pointer motion-reduce:transition-none"
                            onMouseEnter={() => setHoveredDomIndex(seg.index)}
                            onMouseLeave={() => setHoveredDomIndex(null)}
                            onClick={() => {
                              if (!seg.isOther && seg.rawDomisili && onFilterByDomisili) {
                                onFilterByDomisili({
                                  domisili: seg.rawDomisili,
                                  tingkat: selectedTingkat,
                                  bulanId: selectedMonthId,
                                });
                              }
                            }}
                          />
                        );
                      })}
                    </svg>

                    {/* Label Tengah Donut */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                      {activeHoveredSegment ? (
                        <>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66] truncate max-w-[120px]">
                            {activeHoveredSegment.label}
                          </span>
                          <span
                            className="text-2xl font-black font-serif leading-tight mt-0.5"
                            style={{ color: activeHoveredSegment.color }}
                          >
                            {formatPercent(activeHoveredSegment.sharePercent)}
                          </span>
                          <span className="text-[11px] font-semibold text-[#5C6E66]">
                            {activeHoveredSegment.kenaTakzir} santri
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                            Total Takzir
                          </span>
                          <span className="text-2xl font-black text-[#26332E] font-serif leading-tight mt-0.5">
                            <CountUp target={analytics.totalTakzirScope} duration={700} formatThousand={false} />
                          </span>
                          <span className="text-[11px] font-medium text-[#5C6E66]">
                            santri
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Legenda Donut */}
                <div className="sm:col-span-7 space-y-1.5">
                  {donutConfig.segments.map((seg) => {
                    const isHovered = hoveredDomIndex === seg.index;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onMouseEnter={() => setHoveredDomIndex(seg.index)}
                        onMouseLeave={() => setHoveredDomIndex(null)}
                        onFocus={() => setHoveredDomIndex(seg.index)}
                        onBlur={() => setHoveredDomIndex(null)}
                        onClick={() => {
                          if (!seg.isOther && seg.rawDomisili && onFilterByDomisili) {
                            onFilterByDomisili({
                              domisili: seg.rawDomisili,
                              tingkat: selectedTingkat,
                              bulanId: selectedMonthId,
                            });
                          }
                        }}
                        disabled={seg.isOther}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                          seg.isOther ? 'cursor-default' : 'cursor-pointer'
                        } ${
                          isHovered ? 'bg-white shadow-2xs ring-1 ring-[#DCE5E0]' : 'hover:bg-white/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="text-xs font-bold text-[#26332E] truncate">
                            {seg.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                          <span className="text-[#5C6E66]">{seg.kenaTakzir}</span>
                          <span className="font-bold text-[#26332E] w-12 text-right">
                            {formatPercent(seg.sharePercent)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daftar Lengkap Peringkat Domisili + Bar Perbandingan (tanpa potong scroll) */}
              <div className="space-y-1.5">
                {analytics.activeDomisili.map((dom, idx) => {
                  const primaryPct =
                    metricMode === 'rate' ? dom.ratePercent : dom.sharePercent;
                  const secondaryPct =
                    metricMode === 'rate' ? dom.sharePercent : dom.ratePercent;
                  const barScale = Math.min(Math.max(primaryPct / maxDomMetric, 0.04), 1);
                  const segColor =
                    idx < 6 ? DOMISILI_PALETTE[idx] : DOMISILI_PALETTE[6];

                  return (
                    <button
                      key={dom.key}
                      type="button"
                      onClick={() =>
                        onFilterByDomisili &&
                        dom.rawDomisili &&
                        onFilterByDomisili({
                          domisili: dom.rawDomisili,
                          tingkat: selectedTingkat,
                          bulanId: selectedMonthId,
                        })
                      }
                      className="w-full text-left group py-1.5 px-2 rounded-xl border border-transparent hover:border-[#DCE5E0] hover:bg-[#F7F5EF]/70 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
                      title={`Klik untuk melihat santri takziran dari domisili ${dom.label}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-mono font-bold text-[#5C6E66] w-5 text-center shrink-0">
                            #{idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#26332E] group-hover:text-[#1D7A6F] truncate">
                            {dom.label}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 shrink-0">
                          <span className="text-[11px] text-[#5C6E66]">
                            {dom.kenaTakzir}/{dom.totalSantri} santri
                          </span>
                          <span className="text-xs sm:text-sm font-black font-mono text-[#26332E]">
                            {formatPercent(primaryPct)}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2 bg-[#EFECE4] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-transform duration-700 ease-out origin-left motion-reduce:transition-none"
                          style={{
                            backgroundColor: segColor,
                            transform: isInView ? `scaleX(${barScale})` : 'scaleX(0)',
                            transitionDelay: `${Math.min(idx * 40, 320)}ms`,
                          }}
                        />
                      </div>

                      <div className="flex justify-end text-[10px] text-[#5C6E66] mt-0.5">
                        {metricMode === 'rate'
                          ? `Porsi dari total takziran: ${formatPercent(secondaryPct)}`
                          : `Rasio internal ${dom.label}: ${formatPercent(secondaryPct)}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCE5E0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C6E66]">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" />
                <span>Klik domisili pada diagram untuk menyaring tabel santri</span>
              </span>
              <span>
                {analytics.allDomisili.length - analytics.activeDomisili.length} domisili nihil takziran
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
