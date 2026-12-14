'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { getDataLinksForYear } from '@/lib/dataLinks';
import {
  DEFAULT_ACADEMIC_YEAR_ID,
  getAcademicYear,
} from '@/lib/academicYears';
import {
  getAnggotaData,
  getBahsuData,
  getKalenderData,
} from '@/lib/fetchCSV';
import StatCard from '@/components/StatCard';
import PieChart from '@/components/PieChart';
import AdminButton from '@/components/AdminButton';
import AcademicYearSelector from '@/components/AcademicYearSelector';
import { useAcademicYear } from '@/components/AcademicYearContext';
import CountUp from '@/components/motion/CountUp';
import {
  Users,
  TrendingUp,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Clock,
  Hourglass,
  CheckCircle2,
  XCircle,
  Printer,
} from 'lucide-react';
import { FormalPrintDocument } from '@/components/PrintHeaderFooter';
import { smartScrollTo } from '@/lib/scrollTo';
import { useBackgroundSync } from '@/lib/useBackgroundSync';

export default function DashboardClient({ tahunAjaran, initialData }) {
  const { academicYearId, withYear, setAcademicYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const links = useMemo(() => getDataLinksForYear(activeYearId), [activeYearId]);

  const hasInitial = Boolean(initialData?.anggotaData || initialData?.bahsuData);
  const [anggotaData, setAnggotaData] = useState(initialData?.anggotaData || null);
  const [bahsuData, setBahsuData] = useState(initialData?.bahsuData || null);
  const [kalenderData, setKalenderData] = useState(initialData?.kalenderData || null);
  const [loading, setLoading] = useState(!hasInitial);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(hasInitial ? 'Sinkron Server' : null);
  const lastFetchRef = useRef(0);

  // Scroll-spy untuk pintasan bagian
  const [activeSection, setActiveSection] = useState('waka3-statistik');
  // Sorotan tosca tipis saat nilai berubah
  const [highlightedCards, setHighlightedCards] = useState({});
  const highlightTimerRef = useRef(null);
  const anggotaDataRef = useRef(anggotaData);
  const bahsuDataRef = useRef(bahsuData);

  useEffect(() => {
    anggotaDataRef.current = anggotaData;
  }, [anggotaData]);

  useEffect(() => {
    bahsuDataRef.current = bahsuData;
  }, [bahsuData]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  // Filter status Bahsu di card jadwal: 'BELUM' | 'SUDAH' | 'ALL'
  const [bahsuFilter, setBahsuFilter] = useState('BELUM');

  /**
   * Fungsi memuat seluruh data WAKA III dari Google Sheets.
   * Mendukung pembaruan latar belakang (background refresh) tanpa memutus tampilan.
   */
  const loadData = async (showFullLoading = true) => {
    try {
      await Promise.resolve();
      if (showFullLoading) {
        setLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);

      const [resBahsu, resKalender] = await Promise.allSettled([
        getBahsuData(links.bahsu.csvUrl, {
          tahunAjaran: activeYearId,
          usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
        }),
        getKalenderData(links.kalender.csvUrl, {
          tahunAjaran: activeYearId,
        }),
      ]);

      const bahsuEventsForPeriod =
        resBahsu.status === 'fulfilled' ? resBahsu.value?.events || [] : [];

      const [resAnggota] = await Promise.allSettled([
        getAnggotaData(links.anggota.csvUrl, {
          tahunAjaran: activeYearId,
          historyCsvUrl: links.anggota.historyCsvUrl,
          periodBahsuEvents:
            activeYearId === DEFAULT_ACADEMIC_YEAR_ID ? null : bahsuEventsForPeriod,
        }),
      ]);

      const failedSources = [];
      const changed = {};

      if (resAnggota.status === 'fulfilled') {
        const newVal = resAnggota.value;
        const oldVal = anggotaDataRef.current;
        if (oldVal && oldVal.total !== undefined && oldVal.total !== newVal.total) {
          changed.totalAnggota = true;
        }
        setAnggotaData(newVal);
      } else {
        console.error('Gagal memuat anggota:', resAnggota.reason);
        failedSources.push(`Anggota LBM (${resAnggota.reason?.message || 'Error'})`);
      }

      if (resBahsu.status === 'fulfilled') {
        const newVal = resBahsu.value;
        const oldVal = bahsuDataRef.current;
        if (oldVal) {
          if (oldVal.totalAgenda !== undefined && oldVal.totalAgenda !== newVal.totalAgenda) changed.totalAgenda = true;
          if (oldVal.totalSudahBerangkat !== undefined && oldVal.totalSudahBerangkat !== newVal.totalSudahBerangkat) changed.totalSudahBerangkat = true;
          if (oldVal.totalBelumBerangkat !== undefined && oldVal.totalBelumBerangkat !== newVal.totalBelumBerangkat) changed.totalBelumBerangkat = true;
        }
        setBahsuData(newVal);
      } else {
        console.error('Gagal memuat bahsu:', resBahsu.reason);
        failedSources.push(`Bahtsul Masail (${resBahsu.reason?.message || 'Error'})`);
      }

      if (resKalender.status === 'fulfilled') {
        setKalenderData(resKalender.value);
      } else {
        console.error('Gagal memuat kalender:', resKalender.reason);
      }

      if (failedSources.length === 2) {
        setError(`Data WAKA III gagal dimuat. Detail: ${failedSources.join('; ')}`);
      }

      // Jika ada nilai yang berubah, sorot kartu selama 800ms
      if (Object.keys(changed).length > 0) {
        setHighlightedCards(changed);
        if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = setTimeout(() => {
          setHighlightedCards({});
        }, 800);
      }

      setLastRefreshed(new Date().toLocaleTimeString('id-ID'));
      lastFetchRef.current = Date.now();
    } catch (err) {
      console.error('Gagal mengambil data CSV Google Sheets:', err);
      setError('Terjadi kendala saat mengambil data langsung dari Google Sheets. Pastikan koneksi internet aktif.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  // Sinkronisasi data saat halaman dibuka
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(!hasInitial);
    }, 0);
    return () => clearTimeout(timer);
  }, [hasInitial]);

  // Scroll-spy observer untuk mendeteksi bagian aktif saat di-scroll
  useEffect(() => {
    const sectionIds = ['waka3-statistik', 'waka3-charts', 'waka3-bahsu'];
    const elements = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries.filter((e) => e.isIntersecting);
        if (visibleEntries.length > 0) {
          visibleEntries.sort(
            (a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top)
          );
          setActiveSection(visibleEntries[0].target.id);
        }
      },
      {
        rootMargin: '-10% 0px -40% 0px',
        threshold: [0, 0.2, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading]);

  // Sinkronisasi otomatis di latar belakang & saat tab aktif kembali
  useBackgroundSync(() => loadData(false), { lastFetchRef });

  // Filter daftar agenda Bahtsul Masail yang ditampilkan
  const displayedBahsuEvents = useMemo(() => {
    if (!bahsuData?.events) return [];
    if (bahsuFilter === 'BELUM') {
      return bahsuData.events.filter((e) => e.statusKeberangkatan === 'BELUM_BERANGKAT');
    }
    if (bahsuFilter === 'SUDAH') {
      return bahsuData.events.filter((e) => e.statusKeberangkatan === 'SUDAH_BERANGKAT');
    }
    return bahsuData.events;
  }, [bahsuData, bahsuFilter]);

  const statusEntries = useMemo(() => {
    const counts = anggotaData?.statusCounts || {};
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [anggotaData]);

  return (
    <>
      {/* DOKUMEN CETAK RESMI F4 PORTRAIT • BOOK ANTIQUA (PRINT-ONLY) */}
      <FormalPrintDocument
        title="LAPORAN EKSEKUTIF ADMINISTRASI WAKA III"
        subtitle="LEMBAGA BAHTSUL MASAIL (LBM) DARUSSALAMAH"
        tahunAjaran={activeYearId}
        filterInfo={`Ringkasan Operasional ${yearMeta.name}`}
        totalInfo={`${anggotaData?.total ?? initialData?.anggotaTotal ?? 0} Anggota LBM | ${bahsuData?.totalAgenda ?? initialData?.bahsuTotal ?? 0} Forum Bahsu`}
        signatures={{
          leftTitle: 'Mengetahui,',
          leftRole: 'Kepala MMD Darussalamah',
          rightRole: 'WAKA III MMD Darussalamah',
        }}
      >
        <div className="print-avoid-break">
          <h3 className="print-section-heading">I. Ringkasan Operasional WAKA III</h3>
          <table className="print-formal-table">
            <thead>
              <tr>
                <th style={{ width: '22%' }}>Master Anggota LBM</th>
                <th style={{ width: '20%' }}>Total Forum Bahsu</th>
                <th style={{ width: '20%' }}>Selesai Berangkat</th>
                <th style={{ width: '20%' }}>Agenda Mendatang</th>
                <th style={{ width: '18%' }}>Izin / Batal</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ textAlign: 'center', fontWeight: 700 }}>
                  {anggotaData?.total ?? initialData?.anggotaTotal ?? 0} Santri
                </td>
                <td style={{ textAlign: 'center', fontWeight: 700 }}>
                  {bahsuData?.totalAgenda ?? initialData?.bahsuTotal ?? 0} Forum
                </td>
                <td style={{ textAlign: 'center' }}>{bahsuData?.totalSudahBerangkat ?? 0} Forum</td>
                <td style={{ textAlign: 'center' }}>{bahsuData?.totalBelumBerangkat ?? 0} Forum</td>
                <td style={{ textAlign: 'center' }}>{bahsuData?.totalIzin ?? 0} Forum</td>
              </tr>
            </tbody>
          </table>
        </div>

        {statusEntries.length > 0 && (
          <div className="print-avoid-break">
            <h3 className="print-section-heading">II. Distribusi Status Evaluasi Anggota LBM</h3>
            <table className="print-formal-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>NO</th>
                  <th style={{ width: '54%' }}>STATUS EVALUASI / PERKEMBANGAN</th>
                  <th style={{ width: '19%' }}>JUMLAH SANTRI</th>
                  <th style={{ width: '19%' }}>PERSENTASE</th>
                </tr>
              </thead>
              <tbody>
                {statusEntries.map(([label, count], idx) => {
                  const total = anggotaData?.total || 1;
                  const pct = ((count / total) * 100).toFixed(1);
                  return (
                    <tr key={label}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>{label}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{count}</td>
                      <td style={{ textAlign: 'center' }}>{pct}%</td>
                    </tr>
                  );
                })}
                <tr className="print-total-row">
                  <td colSpan={2} style={{ textAlign: 'center' }}>TOTAL MASTER ANGGOTA LBM</td>
                  <td style={{ textAlign: 'center' }}>{anggotaData?.total || 0}</td>
                  <td style={{ textAlign: 'center' }}>100%</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <h3 className="print-section-heading">
          III. Daftar Agenda &amp; Delegasi Bahtsul Masail ({bahsuData?.events?.length || 0} Forum)
        </h3>
        {(bahsuData?.events?.length || 0) === 0 ? (
          <p style={{ textAlign: 'center', padding: '8mm 0', fontStyle: 'italic' }}>
            Belum ada agenda Bahtsul Masail tercatat pada {yearMeta.fullLabel}.
          </p>
        ) : (
          <table className="print-formal-table">
            <thead>
              <tr>
                <th style={{ width: '6%' }}>NO</th>
                <th style={{ width: '16%' }}>TANGGAL</th>
                <th style={{ width: '32%' }}>ACARA / FORUM</th>
                <th style={{ width: '33%' }}>UTUSAN DELEGASI</th>
                <th style={{ width: '13%' }}>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {bahsuData.events.map((evt, idx) => (
                <tr key={evt.id || idx}>
                  <td style={{ textAlign: 'center' }}>{evt.no || idx + 1}</td>
                  <td style={{ textAlign: 'center' }}>{evt.tanggal || '-'}</td>
                  <td style={{ fontWeight: 700 }}>{evt.acara}</td>
                  <td>
                    {evt.delegasi && evt.delegasi.length > 0
                      ? evt.delegasi.join('; ')
                      : '-'}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {evt.statusKeberangkatan === 'BELUM_BERANGKAT'
                      ? 'Belum'
                      : evt.statusKeberangkatan === 'IZIN'
                      ? evt.keterangan || 'Izin'
                      : evt.keterangan || 'Sudah'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </FormalPrintDocument>

      {/* TAMPILAN WEB INTERAKTIF (DISEMBUNYIKAN SAAT CETAK) */}
      <div className="space-y-7 print-screen-only">

      {/* ============================================================== */}
      {/* 1. BANNER SAMBUTAN, STATUS LIVE REAL-TIME & SINKRONISASI         */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl p-5 sm:p-7 border border-[#DCE5E0] shadow-xs no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs text-[#5C6E66] mb-1 font-medium">
              Madrasah Islamiyah Darussalamah, PP. Darussalam Sumbersari
            </div>
            <h1
              dir="rtl"
              lang="ar"
              className="text-3xl sm:text-4xl lg:text-5xl font-normal text-[#1D7A6F] tracking-normal font-diwani leading-tight sm:leading-snug py-1 w-fit"
            >
              لجنة بحث المسائل
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6E66] mt-1.5 leading-relaxed">
              Pusat pembinaan {anggotaData?.total ?? initialData?.anggotaTotal ?? '…'} santri Lembaga Bahtsul Masail (LBM), koordinasi {bahsuData?.totalAgenda ?? initialData?.bahsuTotal ?? 0} forum delegasi Bahtsul Masail se-Jawa Madura pada {yearMeta.fullLabel}, serta administrasi kepengurusan WAKA III.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Tombol Cetak Laporan */}
            <button
              onClick={handlePrint}
              disabled={loading || isRefreshing}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#26332E] hover:bg-[#F7F5EF] hover:text-[#1D7A6F] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-2xs cursor-pointer"
              title="Cetak Laporan Eksekutif Administrasi WAKA III atau Simpan sebagai PDF"
            >
              <Printer className="w-4 h-4 text-[#1D7A6F]" />
              <span>Cetak Laporan</span>
            </button>
            <button
              onClick={() => loadData(true)}
              disabled={loading || isRefreshing}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#1D7A6F] hover:bg-[#F7F5EF] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-2xs cursor-pointer"
              title="Perbarui data langsung dari Google Sheets sekarang"
            >
              <RefreshCw className={`w-4 h-4 text-[#1D7A6F] ${loading || isRefreshing ? 'animate-spin' : ''}`} />
              <span>{loading || isRefreshing ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
            </button>
            <AdminButton
              editUrl={links.waka3.editUrl}
              title="Edit di Sheets"
              tahunAjaran={activeYearId}
              missingEnvVars={links.bahsu?.missingEnvVars || []}
            />
          </div>
        </div>

        {/* Status Sinkronisasi Real-Time */}
        <div className="mt-5 pt-4 border-t border-[#DCE5E0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C6E66]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#1D7A6F] shrink-0" />
            <span className="font-semibold text-[#1D7A6F]">
              Live Auto-Sync Google Sheets Aktif
            </span>
            <span className="text-[#DCE5E0]">•</span>
            <span>Auto-refresh 3 menit &amp; saat tab aktif</span>
          </div>

          {lastRefreshed && (
            <div className="flex items-center gap-1.5 text-[#5C6E66]">
              <Clock className="w-3.5 h-3.5 text-[#C6A66B]" />
              <span>
                Pembaruan terakhir: <strong className="text-[#26332E] font-mono">{lastRefreshed} WIB</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* PINTASAN CEPAT BAGIAN WAKA III (SMART AUTO-SCROLL BAR)         */}
      {/* ============================================================== */}
      <div className="bg-[#FAF6EF]/60 rounded-xl p-3 sm:p-3.5 border border-[#DCE5E0] no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold text-[#1D7A6F]">
          <Sparkles className="w-3.5 h-3.5 text-[#C6A66B]" />
          <span>Pintasan Bagian WAKA III:</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <AcademicYearSelector variant="inline" />
          <div className="h-5 w-px bg-[#DCE5E0] shrink-0" />
          <button
            type="button"
            onClick={() => {
              setActiveSection('waka3-statistik');
              smartScrollTo('waka3-statistik');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all shrink-0 shadow-2xs cursor-pointer ${
              activeSection === 'waka3-statistik'
                ? 'bg-[#1D7A6F] text-white border-[#1D7A6F] shadow-xs'
                : 'bg-white hover:bg-[#E8F5F3] text-[#26332E] hover:text-[#1D7A6F] border-[#DCE5E0]'
            }`}
          >
            <TrendingUp className={`w-3.5 h-3.5 ${activeSection === 'waka3-statistik' ? 'text-white' : 'text-[#1D7A6F]'}`} />
            <span>Statistik Operasional</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSection('waka3-charts');
              smartScrollTo('waka3-charts');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all shrink-0 shadow-2xs cursor-pointer ${
              activeSection === 'waka3-charts'
                ? 'bg-[#1D7A6F] text-white border-[#1D7A6F] shadow-xs'
                : 'bg-white hover:bg-[#E8F5F3] text-[#26332E] hover:text-[#1D7A6F] border-[#DCE5E0]'
            }`}
          >
            <Users className={`w-3.5 h-3.5 ${activeSection === 'waka3-charts' ? 'text-white' : 'text-[#1D7A6F]'}`} />
            <span>Statistik Santri LBM</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSection('waka3-bahsu');
              smartScrollTo('waka3-bahsu');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all shrink-0 shadow-2xs cursor-pointer ${
              activeSection === 'waka3-bahsu'
                ? 'bg-[#1D7A6F] text-white border-[#1D7A6F] shadow-xs'
                : 'bg-white hover:bg-[#E8F5F3] text-[#26332E] hover:text-[#1D7A6F] border-[#DCE5E0]'
            }`}
          >
            <BookOpen className={`w-3.5 h-3.5 ${activeSection === 'waka3-bahsu' ? 'text-white' : 'text-[#1D7A6F]'}`} />
            <span>Delegasi Bahsu</span>
          </button>
        </div>
      </div>


      {/* Alert Error Jika Ada Masalah Fetch */}
      {error && (
        <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 sm:p-5 flex items-start gap-3 no-print">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#8A2F1B] mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">Gagal Mengambil Data Google Sheets</h4>
            <p className="text-xs mt-1 text-[#8A2F1B]">{error}</p>
            <button
              onClick={() => loadData(true)}
              className="mt-2 text-xs font-semibold text-[#8A2F1B] underline hover:no-underline"
            >
              Coba lagi sekarang
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. METRIK UTAMA OPERASIONAL WAKA III (SANTRI & DELEGASI BAHSU)   */}
      {/* ============================================================== */}
      <div id="waka3-statistik" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-avoid-break scroll-mt-28 sm:scroll-mt-36">
        {/* Kartu 1: Total Anggota LBM */}
        <StatCard
          index={0}
          title="Total Anggota LBM"
          value={
            <>
              <CountUp target={anggotaData?.total || 0} duration={1000} threshold={0.4} formatThousand={false} /> Santri
            </>
          }
          subvalue="Master data anggota LBM lintas periode"
          icon={Users}
          badgeText="Master LBM"
          badgeColor="bg-[#F0F4FA] text-[#0A192F] border-[#D0DDEB]"
          iconBg="bg-[#F0F4FA]"
          iconColor="text-[#0A192F]"
          isLoading={loading}
          isHighlighted={Boolean(highlightedCards.totalAnggota)}
          href={withYear('/anggota')}
          actionHint="Buka Data →"
          titleTooltip="Klik untuk membuka Halaman Data Anggota LBM"
          ariaLabel="Buka halaman Data Anggota LBM"
        />

        {/* Kartu 2: Forum Bahtsul Masail */}
        <StatCard
          index={1}
          title="Forum Bahtsul Masail"
          value={
            <>
              <CountUp target={bahsuData?.totalAgenda || 0} duration={1000} threshold={0.4} formatThousand={false} /> Forum
            </>
          }
          subvalue={`${bahsuData?.totalSudahBerangkat || 0} Sudah • ${bahsuData?.totalBelumBerangkat || 0} Belum • ${bahsuData?.totalIzin || 0} Izin`}
          icon={BookOpen}
          iconBg="bg-[#FAF3E6]"
          iconColor="text-[#8C6D23]"
          badgeText={`TA ${yearMeta.name}`}
          badgeColor="bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]"
          isLoading={loading}
          isHighlighted={Boolean(highlightedCards.totalAgenda)}
          href={withYear('/bahsu')}
          actionHint="Buka Jadwal →"
          titleTooltip="Klik untuk membuka Halaman Jadwal & Delegasi Bahtsul Masail"
          ariaLabel="Buka halaman Pemberangkatan Bahtsul Masail"
        />

        {/* Kartu 3: Delegasi Selesai Berangkat */}
        <StatCard
          index={2}
          title="Delegasi Selesai"
          value={
            <>
              <CountUp target={bahsuData?.totalSudahBerangkat || 0} duration={1000} threshold={0.4} formatThousand={false} /> Forum
            </>
          }
          subvalue="Sudah selesai diberangkatkan"
          icon={CheckCircle2}
          iconBg="bg-[#E8F5F3]"
          iconColor="text-[#1D7A6F]"
          badgeText="Terealisasi"
          badgeColor="bg-[#E8F5F3] text-[#1D7A6F] border-[#C8E3DC]"
          isLoading={loading}
          isHighlighted={Boolean(highlightedCards.totalSudahBerangkat)}
          href={withYear('/bahsu')}
          actionHint="Lihat Detail →"
          titleTooltip="Klik untuk melihat agenda yang sudah selesai diberangkatkan"
          ariaLabel="Buka detail agenda bahtsul masail yang sudah berangkat"
        />

        {/* Kartu 4: Delegasi Menunggu / Belum Berangkat */}
        <StatCard
          index={3}
          title="Delegasi Mendatang"
          value={
            <>
              <CountUp target={bahsuData?.totalBelumBerangkat || 0} duration={1000} threshold={0.4} formatThousand={false} /> Forum
            </>
          }
          subvalue="Menunggu jadwal keberangkatan"
          icon={Hourglass}
          iconBg="bg-[#FAF3E6]"
          iconColor="text-[#8C6D23]"
          badgeText="Persiapan"
          badgeColor="bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]"
          isLoading={loading}
          isHighlighted={Boolean(highlightedCards.totalBelumBerangkat)}
          href={withYear('/bahsu')}
          actionHint="Lihat Jadwal →"
          titleTooltip="Klik untuk melihat jadwal pemberangkatan forum berikutnya"
          ariaLabel="Buka detail agenda bahtsul masail mendatang"
        />
      </div>

      {/* ============================================================== */}
      {/* 4. DISTRIBUSI STATUS ANGGOTA + PIE CHART                       */}
      {/* ============================================================== */}
      <div id="waka3-charts" className="grid grid-cols-1 gap-6 print-avoid-break scroll-mt-28 sm:scroll-mt-36">
        {loading ? (
          <div className="bg-white rounded-xl p-8 border border-[#DCE5E0] animate-pulse flex flex-col md:flex-row items-center justify-around gap-6 min-h-[260px]">
            <div className="w-44 h-44 rounded-full bg-stone-200/80 animate-pulse"></div>
            <div className="space-y-3 w-full max-w-sm">
              <div className="h-4 bg-stone-200 rounded w-3/4"></div>
              <div className="h-4 bg-stone-200 rounded w-1/2"></div>
              <div className="h-4 bg-stone-200 rounded w-2/3"></div>
              <div className="h-4 bg-stone-200 rounded w-3/5"></div>
            </div>
          </div>
        ) : (
          <PieChart
            statusCounts={anggotaData?.statusCounts || {}}
            total={anggotaData?.total || 0}
          />
        )}
      </div>

      {/* ============================================================== */}
      {/* 5. JADWAL & DELEGASI BAHTSUL MASAIL (FULL WIDTH)               */}
      {/* ============================================================== */}
      <div
        id="waka3-bahsu"
        className="bg-white rounded-xl p-5 sm:p-7 border border-[#DCE5E0] shadow-xs flex flex-col justify-between print-avoid-break scroll-mt-28 sm:scroll-mt-36"
      >
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-[#DCE5E0]">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#FAF3E6] text-[#8C6D23] text-[11px] font-bold border border-[#E8D5A7] mb-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#8C6D23]" />
                Forum Musyawarah Ilmiah
              </div>
              <h3 className="font-extrabold text-xl text-[#26332E] font-serif">
                Jadwal &amp; Delegasi Bahtsul Masail
              </h3>
              <p className="text-xs sm:text-sm text-[#5C6E66] mt-0.5">
                Total {bahsuData?.totalAgenda || 0} forum musyawarah delegasi santri LBM pada {yearMeta.fullLabel}
              </p>
            </div>

            {/* Tab Filter Cepat Status Bahsu */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F7F5EF] border border-[#DCE5E0] text-xs font-semibold no-print self-start sm:self-auto">
              <button
                onClick={() => setBahsuFilter('BELUM')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  bahsuFilter === 'BELUM'
                    ? 'bg-[#FAF3E6] text-[#8C6D23] font-bold border border-[#E8D5A7] shadow-xs'
                    : 'text-[#5C6E66] hover:text-[#26332E]'
                }`}
              >
                Belum ({bahsuData?.totalBelumBerangkat || 0})
              </button>
              <button
                onClick={() => setBahsuFilter('SUDAH')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  bahsuFilter === 'SUDAH'
                    ? 'bg-[#E8F5F3] text-[#1D7A6F] font-bold border border-[#C8E3DC] shadow-xs'
                    : 'text-[#5C6E66] hover:text-[#26332E]'
                }`}
              >
                Sudah ({bahsuData?.totalSudahBerangkat || 0})
              </button>
              <button
                onClick={() => setBahsuFilter('ALL')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  bahsuFilter === 'ALL'
                    ? 'bg-[#1D7A6F] text-white font-bold shadow-xs'
                    : 'text-[#5C6E66] hover:text-[#26332E]'
                }`}
              >
                Semua ({bahsuData?.totalAgenda || 0})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayedBahsuEvents.length > 0 ? (
              displayedBahsuEvents.slice(0, 8).map((item, idx) => (
                <Link
                  key={item.id || idx}
                  href={withYear('/bahsu')}
                  className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] flex items-start justify-between gap-3 hover:bg-[#F0F4FA]/50 hover:border-[#0A192F]/40 hover:shadow-xs hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0A192F] select-none"
                  title={`Buka detail agenda forum "${item.acara}" di Halaman Bahtsul Masail`}
                  aria-label={`Buka detail agenda forum ${item.acara}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-[#0A192F] bg-[#F0F4FA] border border-[#D0DDEB] px-2 py-0.5 rounded font-mono">
                        #{item.no || idx + 1}
                      </span>
                      <span className="text-xs text-[#475569] flex items-center gap-1 font-medium font-mono">
                        <Clock className="w-3 h-3 text-[#C6A66B]" />
                        {item.tanggal}
                      </span>
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-[#0A192F] line-clamp-1 group-hover:text-[#C5A059] transition-colors duration-200">
                      {item.acara}
                    </h4>
                    {item.delegasi && item.delegasi.length > 0 && (
                      <p className="text-[11px] text-[#475569] mt-1 line-clamp-1">
                        Delegasi: {item.delegasi.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    {item.statusKeberangkatan === 'BELUM_BERANGKAT' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7] flex items-center gap-1">
                        <Hourglass className="w-3 h-3 text-[#8C6D23]" />
                        Belum
                      </span>
                    )}
                    {item.statusKeberangkatan === 'SUDAH_BERANGKAT' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-[#1D7A6F]" />
                        Sudah
                      </span>
                    )}
                    {item.statusKeberangkatan === 'IZIN' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF0ED] text-[#8A2F1B] border border-[#E8BCB0] flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5 text-[#8A2F1B]" />
                        Izin / Batal
                      </span>
                    )}
                  </div>
                </Link>
              ))
            ) : (
              <div className="col-span-full p-8 text-center text-[#5C6E66] text-xs bg-[#F7F5EF] rounded-xl border border-[#DCE5E0] space-y-2">
                <p className="font-semibold text-[#26332E]">
                  {bahsuData?.totalAgenda === 0
                    ? `Belum ada agenda Bahtsul Masail pada ${yearMeta.fullLabel}.`
                    : 'Tidak ada agenda forum dalam kategori ini.'}
                </p>
                {bahsuData?.totalAgenda === 0 && activeYearId !== DEFAULT_ACADEMIC_YEAR_ID && (
                  <button
                    type="button"
                    onClick={() => setAcademicYear(DEFAULT_ACADEMIC_YEAR_ID)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#C8E3DC] text-[#1D7A6F] font-semibold hover:bg-[#E8F5F3] transition-colors cursor-pointer"
                  >
                    Lihat Data Tahun Ajaran 2026–2027
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-[#DCE5E0] flex flex-col sm:flex-row items-center justify-between text-xs text-[#5C6E66] gap-2 no-print">
          <span>
            Menampilkan {Math.min(8, displayedBahsuEvents.length)} dari {displayedBahsuEvents.length} forum ({yearMeta.name})
          </span>
          <Link
            href={withYear('/bahsu')}
            className="font-bold text-[#1D7A6F] hover:underline flex items-center gap-1.5"
          >
            <span>Buka Seluruh Jadwal &amp; Delegasi Bahtsul Masail</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#C6A66B]" />
          </Link>
        </div>
      </div>



      </div>
    </>
  );
}
