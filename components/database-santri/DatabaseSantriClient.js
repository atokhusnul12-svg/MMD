'use client';

import React, { useState, useMemo, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Users,
  GraduationCap,
  Layers,
  AlertTriangle,
  Home,
  BookOpen,
  ClipboardCheck,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  AlertCircle,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import CountUp from '@/components/motion/CountUp';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import DatabaseSantriAccessDenied from '@/components/DatabaseSantriAccessDenied';
import SantriProfileModal from './SantriProfileModal';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { getAcademicYear } from '@/lib/academicYears';
import { smartScrollTo } from '@/lib/scrollTo';

const ITEMS_PER_PAGE = 50;

const JENJANG_PILL = {
  MI: 'bg-[#E8F1EF] text-[#17514C]',
  MTs: 'bg-[#FEF4D6] text-[#7A5600]',
  MA: 'bg-[#E3F7EC] text-[#157A46]',
};

const AVATAR_TONE = {
  MI: 'bg-[#D8ECEA] text-[#17514C]',
  MTs: 'bg-[#F7ECCE] text-[#6E4D00]',
  MA: 'bg-[#DCEFE4] text-[#115E37]',
};

function getInitials(name) {
  if (!name) return 'S';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export default function DatabaseSantriClient({
  tahunAjaran,
  initialData,
  initialQuery = '',
  initialAngkatan = 'ALL',
  serverError = null,
}) {
  const router = useRouter();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const [isPending, startTransition] = useTransition();

  const isRevoked = isLoaded && !isAdmin;
  const data = isRevoked ? {} : (initialData || {});
  const summary = data.summary || {};
  const promotionInfo = data.promotionInfo || null;
  const angkatanList = useMemo(() => data.angkatanList || [], [data.angkatanList]);
  const santriList = useMemo(() => data.santriList || [], [data.santriList]);
  const domisiliList = useMemo(() => data.domisiliList || [], [data.domisiliList]);
  const isEmptyPeriod = Boolean(data.isEmptyPeriod || santriList.length === 0);

  const validInitialAngkatan =
    initialAngkatan !== 'ALL' && angkatanList.some((a) => a.id === initialAngkatan)
      ? initialAngkatan
      : 'ALL';

  const [selectedJenjang, setSelectedJenjang] = useState('ALL');
  const [selectedAngkatan, setSelectedAngkatan] = useState(validInitialAngkatan);
  const [selectedDomisili, setSelectedDomisili] = useState('ALL');
  const [selectedBadgeFilter, setSelectedBadgeFilter] = useState('ALL');
  const [search, setSearch] = useState(initialQuery);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeSantri, setActiveSantri] = useState(null);

  const activeAngkatanObj = useMemo(
    () => angkatanList.find((a) => a.id === selectedAngkatan) || null,
    [angkatanList, selectedAngkatan]
  );

  const visibleAngkatanCards = useMemo(() => {
    if (selectedJenjang === 'ALL') return angkatanList;
    return angkatanList.filter((a) => a.jenjang === selectedJenjang);
  }, [angkatanList, selectedJenjang]);

  const filteredSantri = useMemo(() => {
    const q = search.trim().toLowerCase();
    return santriList.filter((s) => {
      if (selectedJenjang !== 'ALL' && s.tingkat !== selectedJenjang) return false;
      if (selectedAngkatan !== 'ALL' && s.angkatanId !== selectedAngkatan) return false;
      if (selectedDomisili !== 'ALL' && s.domisili !== selectedDomisili) return false;

      if (selectedBadgeFilter === 'WAKA2' && !s.waka2?.terdaftar) return false;
      if (selectedBadgeFilter === 'LBM' && !s.lbm?.terdaftar) return false;
      if (selectedBadgeFilter === 'BAHTSU' && (s.bahtsuList?.length || 0) === 0) return false;
      if (selectedBadgeFilter === 'TAKZIR' && (s.waka1?.totalTakziran || 0) === 0) return false;
      if (selectedBadgeFilter === 'BEBAS' && !(s.waka1?.terdaftar && s.waka1.totalTakziran === 0)) {
        return false;
      }

      if (!q) return true;
      return (
        s.nama.toLowerCase().includes(q) ||
        (s.biodata?.namaLengkap && s.biodata.namaLengkap.toLowerCase().includes(q)) ||
        s.kelasFull.toLowerCase().includes(q) ||
        s.angkatanLabel.toLowerCase().includes(q) ||
        (s.domisili && s.domisili.toLowerCase().includes(q)) ||
        (s.biodata?.kabKota && s.biodata.kabKota.toLowerCase().includes(q)) ||
        (s.biodata?.provinsi && s.biodata.provinsi.toLowerCase().includes(q)) ||
        (s.biodata?.namaAyah && s.biodata.namaAyah.toLowerCase().includes(q)) ||
        (s.biodata?.alamatLengkap && s.biodata.alamatLengkap.toLowerCase().includes(q)) ||
        (s.lbm?.memberId && s.lbm.memberId.toLowerCase().includes(q))
      );
    });
  }, [
    santriList,
    search,
    selectedJenjang,
    selectedAngkatan,
    selectedDomisili,
    selectedBadgeFilter,
  ]);

  const filterSignature = `${search}|${selectedJenjang}|${selectedAngkatan}|${selectedDomisili}|${selectedBadgeFilter}`;
  const [prevSig, setPrevSig] = useState(filterSignature);
  if (prevSig !== filterSignature) {
    setPrevSig(filterSignature);
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredSantri.length / ITEMS_PER_PAGE));
  const paginatedSantri = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredSantri.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredSantri, currentPage]);

  const groupedPageSantri = useMemo(() => {
    const map = new Map();
    for (const s of paginatedSantri) {
      if (!map.has(s.angkatanId)) {
        map.set(s.angkatanId, {
          angkatanId: s.angkatanId,
          angkatanLabel: s.angkatanLabel,
          jenjang: s.tingkat,
          items: [],
        });
      }
      map.get(s.angkatanId).items.push(s);
    }
    return Array.from(map.values());
  }, [paginatedSantri]);

  const isFiltering =
    search.trim() !== '' ||
    selectedJenjang !== 'ALL' ||
    selectedAngkatan !== 'ALL' ||
    selectedDomisili !== 'ALL' ||
    selectedBadgeFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearch('');
    setSelectedJenjang('ALL');
    setSelectedAngkatan('ALL');
    setSelectedDomisili('ALL');
    setSelectedBadgeFilter('ALL');
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const handleSelectAngkatan = (angkatanId) => {
    setSelectedAngkatan((prev) => (prev === angkatanId ? 'ALL' : angkatanId));
    smartScrollTo('database-santri-list', { force: false });
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    setCurrentPage(nextPage);
    smartScrollTo('database-santri-list', { force: true });
  };

  const startIndex = filteredSantri.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endIndex = Math.min(currentPage * ITEMS_PER_PAGE, filteredSantri.length);

  // Segera tampilkan halaman pengunci jika sesi admin berakhir di sisi klien
  if (isRevoked) {
    return <DatabaseSantriAccessDenied tahunAjaran={activeYearId} />;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#5C6D66] mb-1">
            <Link
              href={withYear('/')}
              className="hover:text-[#0F1714] hover:underline inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#378E87]" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <span>/</span>
            <span className="text-[#0F1714] font-semibold">Database Santri</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-[26px] font-bold text-[#0F1714] tracking-tight flex flex-wrap items-center gap-2.5">
            <span>Database Santri</span>
            <span className="font-sans text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#E3F7EC] text-[#157A46]">
              {yearMeta.shortLabel}
            </span>
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5C6D66] mt-1 max-w-2xl">
            Direktori santri terkelompok berdasarkan angkatan (MI, MTs, MA). Klik nama santri untuk melihat biodata Putra, presensi Tafaqquh / Tarbiyatul Mubahitsin, status LBM, delegasi Bahtsul Masail, dan catatan takziran.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DCEBD8] bg-white text-[#0F1714] hover:bg-[#F4F8F5] text-xs sm:text-sm font-semibold transition-colors bento-shadow cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#157A46] ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isPending ? 'Menyinkronkan...' : 'Perbarui'}</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {serverError && (
        <div className="bg-[#FDECEB] text-[#C0392B] rounded-[20px] p-4 flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">{serverError}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="underline text-xs mt-1 cursor-pointer font-medium"
            >
              Coba Muat Ulang
            </button>
          </div>
        </div>
      )}

      {isEmptyPeriod && !serverError ? (
        <PeriodEmptyState
          tahunAjaran={activeYearId}
          moduleName="Database Santri Terpadu"
          isConfigured={false}
          description={`Belum ada data santri maupun riwayat kegiatan pada ${yearMeta.fullLabel}. Data periode 2026–2027 tetap tersimpan utuh dan tidak tercampur.`}
        />
      ) : (
        <>
          {/* 0. Banner Proyeksi Kenaikan Kelas (2027-2028) */}
          {promotionInfo?.active && (
            <div className="p-4 sm:p-5 rounded-[22px] obsidian-card-surface text-white bento-shadow flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-[12px] bg-[#F7ECCE] text-[#6E4D00] flex items-center justify-center shrink-0 mt-0.5">
                <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1 text-xs sm:text-[13px]">
                <p className="font-bold text-[#8BE09E]">
                  Proyeksi Kenaikan Kelas {yearMeta.label} (dari Database {promotionInfo.sourceYearId})
                </p>
                <p className="text-[#A8B8B1] leading-relaxed">
                  <strong className="text-white">{promotionInfo.graduatedCount} santri 3 MA</strong> periode sebelumnya telah lulus dan dihapus;{' '}
                  <strong className="text-white">{promotionInfo.promotedCount} santri</strong> otomatis naik satu tingkat (
                  <code className="font-mono text-[11px] bg-[#171C1B] text-[#79C2B9] px-1.5 py-0.5 rounded">5 MI &amp; MIS/SP → 6 MI</code>,{' '}
                  <code className="font-mono text-[11px] bg-[#171C1B] text-[#79C2B9] px-1.5 py-0.5 rounded">6 MI → 1 MTs</code> s.d.{' '}
                  <code className="font-mono text-[11px] bg-[#171C1B] text-[#79C2B9] px-1.5 py-0.5 rounded">2 MA → 3 MA</code>)
                  dengan biodata lengkap tetap tersimpan dan catatan takziran/presensi dimulai bersih. Angkatan{' '}
                  <strong className="text-[#D9BA7C]">{promotionInfo.emptyIntakeLabels?.join(' & ')}</strong> sengaja dikosongkan dan siap diisi tahun depan.
                </p>
              </div>
            </div>
          )}

          {/* 1. Empat Kartu KPI Finova (Interaktif sebagai filter) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setSelectedBadgeFilter('ALL')}
              className={`text-left p-[22px] rounded-[22px] bg-white border transition-all duration-200 cursor-pointer bento-shadow hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] flex flex-col justify-between gap-2.5 ${
                selectedBadgeFilter === 'ALL'
                  ? 'border-[#0D1110] ring-2 ring-[#0D1110]/12'
                  : 'border-[#DCEBD8] hover:border-[#4FA8A1]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#5C6D66]">Total Santri</span>
                <span className="w-10 h-10 rounded-[12px] bg-[#8BE09E] text-[#145A32] inline-flex items-center justify-center shrink-0">
                  <Users className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp target={summary.totalSantri || 0} duration={700} />
              </p>
              <p className="text-[11.5px] font-medium text-[#157A46]">
                {promotionInfo?.active
                  ? `${angkatanList.filter((a) => a.count > 0).length} angkatan aktif • ${angkatanList.filter((a) => a.count === 0).length} kosong`
                  : `Tersebar di ${summary.totalAngkatan || 0} angkatan aktif`}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBadgeFilter((p) => (p === 'WAKA2' ? 'ALL' : 'WAKA2'))}
              className={`text-left p-[22px] rounded-[22px] bg-white border transition-all duration-200 cursor-pointer bento-shadow hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] flex flex-col justify-between gap-2.5 ${
                selectedBadgeFilter === 'WAKA2'
                  ? 'border-[#157A46] ring-2 ring-[#157A46]/18'
                  : 'border-[#DCEBD8] hover:border-[#4FA8A1]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#5C6D66]">Tafaqquh / Mubahitsin</span>
                <span className="w-10 h-10 rounded-[12px] bg-[#D8ECEA] text-[#17514C] inline-flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp target={summary.totalTerdaftarWaka2 || 0} duration={700} />
              </p>
              <p className="text-[11.5px] font-medium text-[#5C6D66]">Santri aktif program WAKA II</p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBadgeFilter((p) => (p === 'LBM' ? 'ALL' : 'LBM'))}
              className={`text-left p-[22px] rounded-[22px] bg-white border transition-all duration-200 cursor-pointer bento-shadow hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] flex flex-col justify-between gap-2.5 ${
                selectedBadgeFilter === 'LBM'
                  ? 'border-[#855D00] ring-2 ring-[#F4C430]/35'
                  : 'border-[#DCEBD8] hover:border-[#4FA8A1]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#5C6D66]">Anggota LBM</span>
                <span className="w-10 h-10 rounded-[12px] bg-[#F7ECCE] text-[#6E4D00] inline-flex items-center justify-center shrink-0">
                  <Layers className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp target={summary.totalAnggotaLbm || 0} duration={700} />
              </p>
              <p className="text-[11.5px] font-medium text-[#5C6D66]">
                {summary.totalPernahBahtsu || 0} santri punya riwayat BM
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBadgeFilter((p) => (p === 'TAKZIR' ? 'ALL' : 'TAKZIR'))}
              className={`text-left p-[22px] rounded-[22px] bg-white border transition-all duration-200 cursor-pointer bento-shadow hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#C0392B] flex flex-col justify-between gap-2.5 ${
                selectedBadgeFilter === 'TAKZIR'
                  ? 'border-[#C0392B] ring-2 ring-[#C0392B]/20'
                  : 'border-[#DCEBD8] hover:border-[#4FA8A1]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#5C6D66]">Pernah Kena Takzir</span>
                <span className="w-10 h-10 rounded-[12px] bg-[#FDECEB] text-[#C0392B] inline-flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="text-[32px] font-extrabold leading-none tracking-[-0.75px] text-[#0F1714] tabular-nums">
                <CountUp target={summary.totalPernahTakziran || 0} duration={700} />
              </p>
              <p className="text-[11.5px] font-medium text-[#5C6D66]">
                {summary.totalBebasTakziran || 0} santri bebas takziran
              </p>
            </button>
          </div>

          {/* 2. Panel Kelompok Angkatan (9 Kartu Pill, Obsidian Active) */}
          <section className="bg-white rounded-[22px] border border-[#DCEBD8] bento-shadow p-[22px] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-[18px] font-bold text-[#0F1714] flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#157A46]" aria-hidden="true" />
                  <span>Kelompok Angkatan Santri</span>
                </h2>
                <p className="text-xs text-[#5C6D66] mt-0.5">
                  Pilih salah satu angkatan untuk menyaring daftar santri secara langsung
                </p>
              </div>

              {/* Filter Jenjang Segmented Pill dengan Pil Meluncur */}
              <div
                role="group"
                aria-label="Filter Jenjang Madrasah"
                className="inline-flex rounded-full bg-[#F4F8F5] border border-[#DCEBD8] p-1 self-start sm:self-auto"
              >
                {['ALL', 'MI', 'MTs', 'MA'].map((j) => {
                  const active = selectedJenjang === j;
                  return (
                    <button
                      key={j}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedJenjang(j);
                        setSelectedAngkatan('ALL');
                      }}
                      className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[#5C6D66] hover:text-[#0F1714]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="db-santri-jenjang-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#0D1110] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{j === 'ALL' ? 'Semua' : j}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
              {visibleAngkatanCards.map((ag) => {
                const isSelected = selectedAngkatan === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectAngkatan(ag.id)}
                    className={`p-3 rounded-[16px] border text-left transition-all duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#157A46] ${
                      isSelected
                        ? 'bg-[#0D1110] text-white border-[#0D1110] shadow-md -translate-y-0.5'
                        : ag.isEmptyIntake
                        ? 'bg-[#F4F8F5]/65 border-dashed border-[#D9B85B] hover:border-[#4FA8A1] hover:bg-white'
                        : 'bg-[#F4F8F5] border-[#DCEBD8] hover:border-[#4FA8A1]/60 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[13px] font-bold ${
                          isSelected ? 'text-white' : 'text-[#0F1714]'
                        }`}
                      >
                        {ag.label}
                      </span>
                      <span
                        className={`text-[11px] font-bold font-mono px-2 py-0.5 rounded-md tabular-nums ${
                          isSelected
                            ? 'bg-[#D9BA7C] text-[#0F1714]'
                            : ag.isEmptyIntake
                            ? 'bg-[#FEF4D6] text-[#7A5600]'
                            : 'bg-white text-[#157A46] border border-[#D8E5DC]'
                        }`}
                      >
                        {ag.count}
                      </span>
                    </div>

                    <div
                      className={`mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] ${
                        isSelected ? 'text-[#A8B8B1]' : 'text-[#5C6D66]'
                      }`}
                    >
                      {ag.isEmptyIntake ? (
                        <span className={isSelected ? 'text-[#D9BA7C] font-semibold' : 'text-[#7A5600] font-semibold'}>
                          Kosong • Siap diisi
                        </span>
                      ) : (
                        <>
                          <span>W2: {ag.waka2Count}</span>
                          {ag.lbmCount > 0 && <span>LBM: {ag.lbmCount}</span>}
                          <span>Tkz: {ag.takzirCount}</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Toolbar Pencarian & Daftar Santri */}
          <section
            id="database-santri-list"
            className="bg-white rounded-[22px] border border-[#DCEBD8] bento-shadow overflow-hidden scroll-mt-24"
          >
            <div className="p-4 sm:p-5 border-b border-[#DCEBD8] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-5 relative">
                  <Search
                    className="w-4 h-4 text-[#5C6D66] absolute left-4 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama santri, kota asal, kelas, domisili, atau ID LBM..."
                    aria-label="Cari nama santri"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-[#D8E5DC] bg-[#F4F8F5] text-sm text-[#0F1714] placeholder:text-[#5C6D66] focus:outline-hidden focus:bg-white focus:border-[#157A46] focus:ring-2 focus:ring-[#157A46]/15 transition-colors"
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    value={selectedAngkatan}
                    onChange={(e) => setSelectedAngkatan(e.target.value)}
                    aria-label="Pilih Angkatan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E5DC] bg-[#F4F8F5] text-xs sm:text-sm font-medium text-[#0F1714] focus:outline-hidden focus:bg-white focus:border-[#157A46] cursor-pointer"
                  >
                    <option value="ALL">Semua Angkatan</option>
                    {angkatanList.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        Angkatan {ag.label} ({ag.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={selectedDomisili}
                    onChange={(e) => setSelectedDomisili(e.target.value)}
                    aria-label="Filter Domisili"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E5DC] bg-[#F4F8F5] text-xs sm:text-sm font-medium text-[#0F1714] focus:outline-hidden focus:bg-white focus:border-[#157A46] cursor-pointer"
                  >
                    <option value="ALL">Semua Domisili</option>
                    {domisiliList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={selectedBadgeFilter}
                    onChange={(e) => setSelectedBadgeFilter(e.target.value)}
                    aria-label="Filter Status Riwayat"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E5DC] bg-[#F4F8F5] text-xs sm:text-sm font-medium text-[#0F1714] focus:outline-hidden focus:bg-white focus:border-[#157A46] cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="WAKA2">Anggota Tafaqquh / Mubahitsin</option>
                    <option value="LBM">Anggota LBM</option>
                    <option value="BAHTSU">Pernah Bahtsul Masail</option>
                    <option value="TAKZIR">Pernah Kena Takziran</option>
                    <option value="BEBAS">Bebas Takziran</option>
                  </select>
                </div>

                <div className="md:col-span-1 flex items-center justify-end">
                  {isFiltering && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      title="Reset semua filter"
                      className="w-full md:w-auto min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D8E5DC] bg-[#F4F8F5] text-[#5C6D66] hover:text-[#B42F22] hover:bg-[#FDECEB] transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span className="md:hidden">Reset</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6D66]">
                <span>
                  Menampilkan <strong className="text-[#0F1714]">{startIndex}–{endIndex}</strong> dari{' '}
                  <strong className="text-[#0F1714]">{filteredSantri.length}</strong> santri
                  {selectedAngkatan !== 'ALL' && (
                    <>
                      {' '}pada{' '}
                      <strong className="text-[#157A46]">
                        Angkatan {angkatanList.find((a) => a.id === selectedAngkatan)?.label}
                      </strong>
                    </>
                  )}
                </span>
                <span className="text-[#157A46] font-semibold">
                  Klik nama santri untuk membuka profil &amp; riwayat lengkap
                </span>
              </div>
            </div>

            {groupedPageSantri.length === 0 ? (
              <div className="p-12 text-center space-y-2.5 max-w-lg mx-auto">
                {activeAngkatanObj?.isEmptyIntake && !search.trim() ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-[#FEF4D6] text-[#855D00]">
                      Angkatan {activeAngkatanObj.label} • {yearMeta.label}
                    </span>
                    <p className="text-base font-bold text-[#0F1714]">
                      Data Angkatan {activeAngkatanObj.label} Belum Diisi
                    </p>
                    <p className="text-xs text-[#5C6D66] leading-relaxed">
                      Sesuai pengaturan kenaikan kelas {yearMeta.label}, angkatan 5 MI dan MIS / SP dikosongkan
                      terlebih dahulu untuk pengisian data santri baru di tahun ajaran mendatang.
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-bold text-[#0F1714]">
                    Tidak ada santri yang cocok dengan pencarian atau filter.
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0D1110] text-white hover:bg-[#1E2624] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Tampilkan semua angkatan terisi
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#DCEBD8]">
                {groupedPageSantri.map((group) => {
                  const pillCls = JENJANG_PILL[group.jenjang] || JENJANG_PILL.MA;
                  const avatarCls = AVATAR_TONE[group.jenjang] || AVATAR_TONE.MA;
                  return (
                    <div key={group.angkatanId}>
                      <div className="px-4 sm:px-5 py-2.5 bg-[#F4F8F5] border-b border-[#DCEBD8] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold px-3 py-0.5 rounded-full ${pillCls}`}>
                            Angkatan {group.angkatanLabel}
                          </span>
                          <span className="text-xs text-[#5C6D66]">
                            {group.items.length} santri di halaman ini
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-[#DCEBD8]/70">
                        {group.items.map((santri) => {
                          const hasW2 = Boolean(santri.waka2?.terdaftar);
                          const hasLbm = Boolean(santri.lbm?.terdaftar);
                          const bmCount = santri.bahtsuList?.length || 0;
                          const tkzCount = santri.waka1?.totalTakziran || 0;
                          const firstProg = santri.waka2?.programs?.[0] || null;

                          return (
                            <button
                              key={santri.id}
                              type="button"
                              onClick={() => setActiveSantri(santri)}
                              className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#F4F8F5]/75 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#157A46]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${avatarCls}`}
                                >
                                  {getInitials(santri.nama)}
                                </span>

                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-[#0F1714] group-hover:text-[#157A46] transition-colors">
                                      {santri.nama}
                                    </span>
                                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4F8F5] text-[#5C6D66] border border-[#DCEBD8]">
                                      {santri.kelasFull}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-[#5C6D66]">
                                    {santri.domisili && santri.domisili !== '-' && (
                                      <span className="inline-flex items-center gap-1 font-medium">
                                        <Home className="w-3 h-3 text-[#378E87]" aria-hidden="true" />
                                        {santri.domisili}
                                      </span>
                                    )}
                                    {santri.biodata?.kabKota && (
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-[#5C6D66]" aria-hidden="true" />
                                        {santri.biodata.kabKota}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 md:justify-end shrink-0 pl-12 md:pl-0">
                                {hasW2 && firstProg && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#E3F7EC] text-[#157A46]">
                                    <ClipboardCheck className="w-3 h-3" aria-hidden="true" />
                                    {firstProg.programName.replace('Tarbiyatul ', '')} ({firstProg.overall?.persenHadirText || '-'})
                                  </span>
                                )}

                                {hasLbm && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-md bg-[#E8F1EF] text-[#17514C]">
                                    <Layers className="w-3 h-3" aria-hidden="true" />
                                    LBM
                                  </span>
                                )}

                                {bmCount > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold font-mono px-2.5 py-1 rounded-full bg-[#FEF4D6] text-[#855D00]">
                                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                                    {bmCount} BM
                                  </span>
                                )}

                                {tkzCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FDECEB] text-[#C0392B]">
                                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                    Takzir {tkzCount} Bln
                                  </span>
                                ) : santri.waka1?.terdaftar ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#E3F7EC] text-[#157A46]">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    Tertib
                                  </span>
                                ) : santri.isPromotedCohort && santri.asalAngkatanLabel ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FEF4D6] text-[#855D00]">
                                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                    Naik dari {santri.asalAngkatanLabel}
                                  </span>
                                ) : null}

                                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#157A46] ml-1">
                                  <span className="hidden sm:inline">Riwayat</span>
                                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="px-4 sm:px-5 py-3.5 bg-[#F4F8F5] border-t border-[#DCEBD8] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5C6D66]">
                  Halaman <strong className="text-[#0F1714]">{currentPage}</strong> dari{' '}
                  <strong className="text-[#0F1714]">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#DCEBD8] bg-white text-xs font-semibold text-[#0F1714] hover:bg-[#E3F7EC] hover:text-[#157A46] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#DCEBD8] bg-white text-xs font-semibold text-[#0F1714] hover:bg-[#E3F7EC] hover:text-[#157A46] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      <SantriProfileModal
        santri={activeSantri}
        yearMeta={yearMeta}
        onClose={() => setActiveSantri(null)}
      />
    </div>
  );
}
