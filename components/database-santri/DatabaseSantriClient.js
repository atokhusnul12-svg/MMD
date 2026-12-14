'use client';

import React, { useState, useMemo, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Database,
  AlertCircle,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import CountUp from '@/components/motion/CountUp';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import SantriProfileModal from './SantriProfileModal';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { getAcademicYear } from '@/lib/academicYears';
import { smartScrollTo } from '@/lib/scrollTo';

const ITEMS_PER_PAGE = 50;

const JENJANG_STYLE = {
  MI: {
    pill: 'bg-[#EFF5F9] text-[#224A63] border-[#BFD5E7]',
    active: 'bg-[#224A63] text-white border-[#224A63]',
    accent: 'text-[#224A63]',
  },
  MTs: {
    pill: 'bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]',
    active: 'bg-[#8C6D23] text-white border-[#8C6D23]',
    accent: 'text-[#8C6D23]',
  },
  MA: {
    pill: 'bg-[#E8F5F3] text-[#155D54] border-[#C8E3DC]',
    active: 'bg-[#1D7A6F] text-white border-[#1D7A6F]',
    accent: 'text-[#1D7A6F]',
  },
};

export default function DatabaseSantriClient({
  tahunAjaran,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const [isPending, startTransition] = useTransition();

  const [selectedJenjang, setSelectedJenjang] = useState('ALL');
  const [selectedAngkatan, setSelectedAngkatan] = useState('ALL');
  const [selectedDomisili, setSelectedDomisili] = useState('ALL');
  const [selectedBadgeFilter, setSelectedBadgeFilter] = useState('ALL'); // ALL | WAKA2 | LBM | BAHTSU | TAKZIR | BEBAS
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeSantri, setActiveSantri] = useState(null);

  const data = initialData || {};
  const summary = data.summary || {};
  const promotionInfo = data.promotionInfo || null;
  const angkatanList = useMemo(() => data.angkatanList || [], [data.angkatanList]);
  const santriList = useMemo(() => data.santriList || [], [data.santriList]);
  const domisiliList = useMemo(() => data.domisiliList || [], [data.domisiliList]);
  const isEmptyPeriod = Boolean(data.isEmptyPeriod || santriList.length === 0);
  const activeAngkatanObj = useMemo(
    () => angkatanList.find((a) => a.id === selectedAngkatan) || null,
    [angkatanList, selectedAngkatan]
  );

  // Filter kartu angkatan sesuai tab jenjang
  const visibleAngkatanCards = useMemo(() => {
    if (selectedJenjang === 'ALL') return angkatanList;
    return angkatanList.filter((a) => a.jenjang === selectedJenjang);
  }, [angkatanList, selectedJenjang]);

  // Filter daftar santri sesuai pencarian, jenjang, angkatan, domisili, dan status riwayat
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

  // Reset pagination cleanly saat filter berubah (React 19 render-time pattern)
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

  // Kelompokkan santri yang sedang tampil per Angkatan agar tetap jelas struktur angkatannya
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

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#5C6E66] mb-1">
            <Link
              href={withYear('/')}
              className="hover:text-[#1D7A6F] flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C6A66B]" aria-hidden="true" /> HOME
            </Link>
            <span>/</span>
            <span className="text-[#1D7A6F] font-bold">Database Santri</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26332E] tracking-tight font-serif flex flex-wrap items-center gap-2">
            <Database className="w-6 h-6 text-[#1D7A6F] shrink-0" aria-hidden="true" />
            <span>Database Santri</span>
            <span className="text-xs font-sans font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC]">
              {yearMeta.shortLabel}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6E66] mt-1 max-w-2xl">
            Direktori santri terkelompok berdasarkan angkatan (MI, MTs, MA). Klik nama santri untuk melihat riwayat presensi Tafaqquh / Tarbiyatul Mubahitsin, status LBM, delegasi Bahtsul Masail, dan catatan takziran musyawaroh.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isPending}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#1D7A6F] hover:bg-[#F7F5EF] text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isPending ? 'Menyinkronkan...' : 'Perbarui'}</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {serverError && (
        <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 flex items-start gap-3 text-sm">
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

      {/* Empty Period State (2027-2028) */}
      {isEmptyPeriod && !serverError ? (
        <PeriodEmptyState
          tahunAjaran={activeYearId}
          moduleName="Database Santri Terpadu"
          isConfigured={false}
          description={`Belum ada data santri maupun riwayat kegiatan pada ${yearMeta.fullLabel}. Data periode 2026–2027 tetap tersimpan utuh dan tidak tercampur.`}
        />
      ) : (
        <>
          {/* 0. Banner Informasi Kenaikan Kelas Otomatis (khusus periode proyeksi seperti 2027-2028) */}
          {promotionInfo?.active && (
            <div className="p-4 rounded-2xl bg-[#FAF3E6]/75 border border-[#E8D5A7] flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#1D7A6F] text-white flex items-center justify-center shrink-0 mt-0.5">
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1 text-xs sm:text-sm text-[#26332E]">
                <p className="font-bold text-[#155D54]">
                  Proyeksi Kenaikan Kelas {yearMeta.label} (dari Database {promotionInfo.sourceYearId})
                </p>
                <p className="text-[#5C6E66] leading-relaxed">
                  <strong>{promotionInfo.graduatedCount} santri 3 MA</strong> periode sebelumnya telah lulus dan dihapus;{' '}
                  <strong>{promotionInfo.promotedCount} santri</strong> otomatis naik satu tingkat (
                  <code>5 MI &amp; MIS/SP → 6 MI</code>, <code>6 MI → 1 MTs</code> s.d. <code>2 MA → 3 MA</code>)
                  dengan biodata lengkap tetap tersimpan dan catatan takziran/presensi dimulai bersih. Angkatan{' '}
                  <strong>{promotionInfo.emptyIntakeLabels?.join(' & ')}</strong> sengaja dikosongkan dan siap diisi tahun depan.
                </p>
              </div>
            </div>
          )}

          {/* 1. Empat Kartu Ringkasan Cepat (Bisa diklik sebagai filter) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSelectedBadgeFilter('ALL')}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                selectedBadgeFilter === 'ALL'
                  ? 'bg-[#E8F5F3]/80 border-[#1D7A6F]'
                  : 'bg-white border-[#DCE5E0] hover:border-[#1D7A6F]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C6E66]">
                  Total Santri
                </span>
                <Users className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#26332E] font-serif mt-1">
                <CountUp target={summary.totalSantri || 0} duration={750} />
              </p>
              <p className="text-[11px] text-[#5C6E66] mt-0.5">
                {promotionInfo?.active
                  ? `${angkatanList.filter((a) => a.count > 0).length} angkatan aktif • ${angkatanList.filter((a) => a.count === 0).length} kosong`
                  : `Tersebar di ${summary.totalAngkatan || 0} angkatan`}
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedBadgeFilter((p) => (p === 'WAKA2' ? 'ALL' : 'WAKA2'))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                selectedBadgeFilter === 'WAKA2'
                  ? 'bg-[#E8F5F3]/80 border-[#1D7A6F]'
                  : 'bg-white border-[#DCE5E0] hover:border-[#1D7A6F]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C6E66]">
                  Tafaqquh / Mubahitsin
                </span>
                <ClipboardCheck className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#1D7A6F] font-serif mt-1">
                <CountUp target={summary.totalTerdaftarWaka2 || 0} duration={750} />
              </p>
              <p className="text-[11px] text-[#5C6E66] mt-0.5">
                Santri aktif program WAKA II
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedBadgeFilter((p) => (p === 'LBM' ? 'ALL' : 'LBM'))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#224A63] ${
                selectedBadgeFilter === 'LBM'
                  ? 'bg-[#EFF5F9] border-[#224A63]'
                  : 'bg-white border-[#DCE5E0] hover:border-[#224A63]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C6E66]">
                  Anggota LBM
                </span>
                <Layers className="w-4 h-4 text-[#224A63]" aria-hidden="true" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#224A63] font-serif mt-1">
                <CountUp target={summary.totalAnggotaLbm || 0} duration={750} />
              </p>
              <p className="text-[11px] text-[#5C6E66] mt-0.5">
                {summary.totalPernahBahtsu || 0} santri punya riwayat BM
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setSelectedBadgeFilter((p) => (p === 'TAKZIR' ? 'ALL' : 'TAKZIR'))
              }
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#8A2F1B] ${
                selectedBadgeFilter === 'TAKZIR'
                  ? 'bg-[#FAF0ED] border-[#8A2F1B]'
                  : 'bg-white border-[#DCE5E0] hover:border-[#8A2F1B]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C6E66]">
                  Pernah Kena Takzir
                </span>
                <AlertTriangle className="w-4 h-4 text-[#8A2F1B]" aria-hidden="true" />
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#8A2F1B] font-serif mt-1">
                <CountUp target={summary.totalPernahTakziran || 0} duration={750} />
              </p>
              <p className="text-[11px] text-[#5C6E66] mt-0.5">
                {summary.totalBebasTakziran || 0} santri bebas takziran
              </p>
            </button>
          </div>

          {/* 2. Panel Kelompok Angkatan (1 MTs, 2 MTs, 3 MTs, 1 MA, 2 MA, 3 MA, 5 MI, 6 MI, MIS/SP) */}
          <section className="bg-white rounded-2xl border border-[#DCE5E0] shadow-xs p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#26332E] font-serif flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#1D7A6F]" aria-hidden="true" />
                  <span>Kelompok Angkatan Santri</span>
                </h2>
                <p className="text-xs text-[#5C6E66]">
                  Pilih salah satu angkatan untuk menyaring daftar santri secara langsung
                </p>
              </div>

              {/* Filter Jenjang */}
              <div
                role="group"
                aria-label="Filter Jenjang Madrasah"
                className="inline-flex rounded-lg border border-[#DCE5E0] bg-[#F7F5EF] p-0.5 self-start sm:self-auto"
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
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D7A6F] text-white shadow-2xs'
                          : 'text-[#5C6E66] hover:text-[#26332E]'
                      }`}
                    >
                      {j === 'ALL' ? 'Semua Jenjang' : j}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grid Kartu Angkatan */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
              {visibleAngkatanCards.map((ag) => {
                const isSelected = selectedAngkatan === ag.id;
                const jStyle = JENJANG_STYLE[ag.jenjang] || JENJANG_STYLE.MA;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectAngkatan(ag.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F] ${
                      isSelected
                        ? `${jStyle.active} shadow-sm`
                        : ag.isEmptyIntake
                        ? 'bg-[#FAF6EF]/55 border-dashed border-[#C6A66B]/70 hover:border-[#1D7A6F]/50 hover:bg-white'
                        : 'bg-[#F7F5EF]/60 border-[#DCE5E0] hover:border-[#1D7A6F]/50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-sm font-black font-serif ${
                          isSelected ? 'text-white' : 'text-[#26332E]'
                        }`}
                      >
                        {ag.label}
                      </span>
                      <span
                        className={`text-[10px] font-bold font-mono px-1.5 py-0.5 rounded ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : ag.isEmptyIntake
                            ? 'bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]'
                            : 'bg-white text-[#1D7A6F] border border-[#DCE5E0]'
                        }`}
                      >
                        {ag.count}
                      </span>
                    </div>

                    <div
                      className={`mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] ${
                        isSelected ? 'text-white/85' : 'text-[#5C6E66]'
                      }`}
                    >
                      {ag.isEmptyIntake ? (
                        <span className={isSelected ? 'text-white/90 font-semibold' : 'text-[#8C6D23] font-semibold'}>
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

          {/* 3. Toolbar Pencarian & Daftar Santri Terkelompok Angkatan */}
          <section
            id="database-santri-list"
            className="bg-white rounded-2xl border border-[#DCE5E0] shadow-xs overflow-hidden scroll-mt-24"
          >
            {/* Baris Pencarian & Filter */}
            <div className="p-4 sm:p-5 bg-[#FAF6EF]/50 border-b border-[#DCE5E0] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                {/* Input Pencarian Nama Santri */}
                <div className="md:col-span-5 relative">
                  <Search
                    className="w-4 h-4 text-[#5C6E66] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama santri, kota asal, kelas, domisili, atau ID LBM..."
                    aria-label="Cari nama santri"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] placeholder-[#5C6E66]/65 focus:outline-hidden focus:border-[#1D7A6F] focus:ring-2 focus:ring-[#1D7A6F]/15"
                  />
                </div>

                {/* Dropdown Angkatan */}
                <div className="md:col-span-2">
                  <select
                    value={selectedAngkatan}
                    onChange={(e) => setSelectedAngkatan(e.target.value)}
                    aria-label="Pilih Angkatan"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-xs sm:text-sm font-medium text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
                  >
                    <option value="ALL">Semua Angkatan</option>
                    {angkatanList.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        Angkatan {ag.label} ({ag.count})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dropdown Domisili */}
                <div className="md:col-span-2">
                  <select
                    value={selectedDomisili}
                    onChange={(e) => setSelectedDomisili(e.target.value)}
                    aria-label="Filter Domisili"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-xs sm:text-sm font-medium text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
                  >
                    <option value="ALL">Semua Domisili</option>
                    {domisiliList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dropdown Filter Status Keanggotaan / Riwayat */}
                <div className="md:col-span-2">
                  <select
                    value={selectedBadgeFilter}
                    onChange={(e) => setSelectedBadgeFilter(e.target.value)}
                    aria-label="Filter Status Riwayat"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-xs sm:text-sm font-medium text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
                  >
                    <option value="ALL">Semua Status</option>
                    <option value="WAKA2">Anggota Tafaqquh / Mubahitsin</option>
                    <option value="LBM">Anggota LBM</option>
                    <option value="BAHTSU">Pernah Bahtsul Masail</option>
                    <option value="TAKZIR">Pernah Kena Takziran</option>
                    <option value="BEBAS">Bebas Takziran</option>
                  </select>
                </div>

                {/* Tombol Reset */}
                <div className="md:col-span-1 flex items-center justify-end">
                  {isFiltering && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      title="Reset semua filter"
                      className="w-full md:w-auto px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-[#5C6E66] hover:text-[#8A2F1B] hover:bg-[#FAF0ED] transition-colors flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span className="md:hidden">Reset</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6E66]">
                <span>
                  Menampilkan <strong>{startIndex}–{endIndex}</strong> dari{' '}
                  <strong>{filteredSantri.length}</strong> santri
                  {selectedAngkatan !== 'ALL' && (
                    <>
                      {' '}pada{' '}
                      <strong className="text-[#1D7A6F]">
                        Angkatan {angkatanList.find((a) => a.id === selectedAngkatan)?.label}
                      </strong>
                    </>
                  )}
                </span>
                <span className="text-[#1D7A6F] font-medium">
                  Klik nama santri untuk membuka riwayat lengkap
                </span>
              </div>
            </div>

            {/* Konten Daftar Santri (Terkelompok per Angkatan) */}
            {groupedPageSantri.length === 0 ? (
              <div className="p-12 text-center space-y-2.5 max-w-lg mx-auto">
                {activeAngkatanObj?.isEmptyIntake && !search.trim() ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
                      Angkatan {activeAngkatanObj.label} • {yearMeta.label}
                    </span>
                    <p className="text-sm font-bold text-[#26332E]">
                      Data Angkatan {activeAngkatanObj.label} Belum Diisi
                    </p>
                    <p className="text-xs text-[#5C6E66] leading-relaxed">
                      Sesuai pengaturan kenaikan kelas {yearMeta.label}, angkatan 5 MI dan MIS / SP dikosongkan
                      terlebih dahulu untuk pengisian data santri baru di tahun ajaran mendatang.
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-bold text-[#26332E]">
                    Tidak ada santri yang cocok dengan pencarian atau filter.
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-[#1D7A6F] underline cursor-pointer"
                >
                  Tampilkan semua angkatan terisi
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#DCE5E0]">
                {groupedPageSantri.map((group) => {
                  const jStyle = JENJANG_STYLE[group.jenjang] || JENJANG_STYLE.MA;
                  return (
                    <div key={group.angkatanId}>
                      {/* Header Kelompok Angkatan */}
                      <div className="px-4 sm:px-5 py-2.5 bg-[#F7F5EF] border-b border-[#DCE5E0]/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-black px-2.5 py-0.5 rounded-md border ${jStyle.pill}`}
                          >
                            Angkatan {group.angkatanLabel}
                          </span>
                          <span className="text-xs text-[#5C6E66]">
                            {group.items.length} santri di halaman ini
                          </span>
                        </div>
                      </div>

                      {/* Daftar Baris Santri */}
                      <div className="divide-y divide-[#DCE5E0]/55">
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
                              className="w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#F7F5EF]/75 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-2.5 cursor-pointer group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1D7A6F]"
                            >
                              {/* Kiri: Nama, Kelas, Domisili */}
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm text-[#26332E] group-hover:text-[#1D7A6F] group-hover:underline underline-offset-2 transition-colors">
                                    {santri.nama}
                                  </span>
                                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0]">
                                    {santri.kelasFull}
                                  </span>
                                  {santri.domisili && santri.domisili !== '-' && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C6E66]">
                                      <Home className="w-3 h-3 text-[#C6A66B]" aria-hidden="true" />
                                      {santri.domisili}
                                    </span>
                                  )}
                                  {santri.biodata?.kabKota && (
                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#5C6E66]">
                                      <MapPin className="w-3 h-3 text-[#1D7A6F]/70" aria-hidden="true" />
                                      {santri.biodata.kabKota}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Kanan: Lencana Ringkas Riwayat + Tombol Detail */}
                              <div className="flex flex-wrap items-center gap-1.5 md:justify-end shrink-0">
                                {hasW2 && firstProg && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC]">
                                    <ClipboardCheck className="w-3 h-3" aria-hidden="true" />
                                    {firstProg.programName.replace('Tarbiyatul ', '')} ({firstProg.overall?.persenHadirText || '—'})
                                  </span>
                                )}

                                {hasLbm && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#EFF5F9] text-[#224A63] border border-[#BFD5E7]">
                                    <Layers className="w-3 h-3" aria-hidden="true" />
                                    LBM
                                  </span>
                                )}

                                {bmCount > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold font-mono px-2 py-0.5 rounded-md bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
                                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                                    {bmCount} BM
                                  </span>
                                )}

                                {tkzCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#FAF0ED] text-[#8A2F1B] border border-[#E8BCB0]">
                                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                    Takzir {tkzCount} Bln
                                  </span>
                                ) : santri.waka1?.terdaftar ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F7F5EF] text-[#1D7A6F] border border-[#DCE5E0]">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    Tertib
                                  </span>
                                ) : santri.isPromotedCohort && santri.asalAngkatanLabel ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
                                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                    Naik dari {santri.asalAngkatanLabel}
                                  </span>
                                ) : null}

                                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#1D7A6F] ml-1">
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

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-4 sm:px-5 py-3.5 bg-[#F7F5EF]/60 border-t border-[#DCE5E0] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5C6E66]">
                  Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs font-semibold text-[#26332E] hover:bg-[#E8F5F3] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs font-semibold text-[#26332E] hover:bg-[#E8F5F3] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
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

      {/* Modal Profil & Riwayat Lengkap Santri */}
      <SantriProfileModal
        santri={activeSantri}
        yearMeta={yearMeta}
        onClose={() => setActiveSantri(null)}
      />
    </div>
  );
}
