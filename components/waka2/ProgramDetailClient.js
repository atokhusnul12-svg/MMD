'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Users,
  FileText,
  RefreshCw,
  Printer,
  AlertCircle,
  ClipboardCheck,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import AbsensiTable from './AbsensiTable';
import JurnalViewer from './JurnalViewer';
import Waka2PrintModal from './Waka2PrintModal';
import Waka2PrintDocument from './Waka2PrintDocument';
import Waka2AdminModal from './Waka2AdminModal';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import AdminButton from '@/components/AdminButton';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useAuth } from '@/lib/auth';
import { getAcademicYear } from '@/lib/academicYears';
import { smartScrollTo } from '@/lib/scrollTo';
import { exportFormalDocumentToWord } from '@/lib/exportWordDoc';

export default function ProgramDetailClient({
  tahunAjaran,
  program,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const [isPending, startTransition] = useTransition();

  const tabFromQuery = searchParams.get('tab');
  const [tabOverride, setTabOverride] = useState(null);
  const activeTab = tabOverride ?? (tabFromQuery === 'jurnal' ? 'jurnal' : 'absensi');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const error = serverError;
  const [data, setData] = useState(initialData);
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setData(initialData);
  }
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [adminModalState, setAdminModalState] = useState({
    open: false,
    mode: 'bulk_presensi',
    targetMember: null,
  });
  const [toastMsg, setToastMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const defaultMonthId =
    data?.availableMonths?.[data.availableMonths.length - 1]?.id || '';
  const [printConfig, setPrintConfig] = useState({
    mode: 'global',
    monthId: defaultMonthId,
    monthFormat: 'presensi',
    kelas: 'ALL',
  });

  const handleMutationSuccess = (updatedData, message = '') => {
    if (updatedData) setData(updatedData);
    setActionError('');
    if (message) {
      setToastMsg(message);
      window.setTimeout(() => setToastMsg(''), 4500);
    }
    startTransition(() => {
      router.refresh();
    });
  };

  const handleDeleteMember = async (member) => {
    if (!isLoaded || !isAdmin || !member) return;
    const confirmed = window.confirm(
      `Hapus santri "${member.nama}" dari ${program.name} periode ${yearMeta.name}?\n\nSemua persentase kehadiran akan otomatis dihitung ulang.`
    );
    if (!confirmed) return;

    setActionError('');
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka2_delete_student',
          tahunAjaran: activeYearId,
          programId: program.id,
          studentKey: member.studentKey,
          nama: member.nama,
          kelas: member.kelas,
          domisili: member.domisili,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menghapus santri.');
      }
      handleMutationSuccess(json.data, json.message);
    } catch (err) {
      setActionError(err?.message || 'Gagal menghapus santri.');
    }
  };

  const handleTabChange = (tab) => {
    setTabOverride(tab);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    url.searchParams.set('tahunAjaran', activeYearId);
    window.history.replaceState({}, '', url.toString());
    smartScrollTo('program-tab-content');
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setIsRefreshing(false);
    });
  };

  const handleConfirmPrint = () => {
    setIsPrintModalOpen(false);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        window.print();
      }, 120);
    }
  };

  const handleConfirmWord = async () => {
    setIsExportingWord(true);
    try {
      const monthObj = (data?.availableMonths || []).find((m) => m.id === printConfig.monthId);
      const kelasPart = printConfig.kelas !== 'ALL' ? `_Kelas_${printConfig.kelas}` : '';
      let fileName = `WAKA_II_${program.name}_Global${kelasPart}_${activeYearId}`;
      let documentTitle = `Rekapitulasi Presensi ${program.name} (${activeYearId})`;
      if (printConfig.mode === 'month' && monthObj) {
        const fmtTag = printConfig.monthFormat === 'blanko' ? 'Blanko_Absensi' : 'Presensi';
        fileName = `WAKA_II_${program.name}_${fmtTag}_${monthObj.name}${kelasPart}_${activeYearId}`;
        documentTitle = `${fmtTag.replace(/_/g, ' ')} ${program.name} Bulan ${monthObj.name} (${activeYearId})`;
      }
      await exportFormalDocumentToWord({
        documentId: 'print-doc-waka2',
        fileName,
        documentTitle,
      });
      setIsPrintModalOpen(false);
    } catch (err) {
      console.error('Ekspor Word WAKA II gagal:', err);
      if (typeof window !== 'undefined') {
        window.alert(err?.message || 'Gagal menyiapkan dokumen Word (.doc).');
      }
    } finally {
      setIsExportingWord(false);
    }
  };

  const spinning = isRefreshing || isPending;
  const isAbsensiEmpty = Boolean(
    !data || data.isEmptyPeriod || !data.members || data.members.length === 0
  );

  return (
    <>
      {/* Dokumen Cetak Formal F4 Portrait • Margin Narrow • Book Antiqua (Print-Only) */}
      {!isAbsensiEmpty && activeTab === 'absensi' && (
        <Waka2PrintDocument
          tahunAjaran={activeYearId}
          program={program}
          members={data?.members || []}
          availableMonths={data?.availableMonths || []}
          monthlyAggregates={data?.monthlyAggregates || []}
          summary={data?.summary || {}}
          printConfig={printConfig}
        />
      )}

      {/* Tampilan Web Interaktif (Disembunyikan saat cetak) */}
      <div className="space-y-6 print-screen-only">
        {/* Header Halaman Detail Program */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#5C6D66] mb-1">
              <Link href={withYear('/')} className="hover:text-[#0F1714] hover:underline flex items-center gap-1 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5 text-[#378E87]" /> Beranda
              </Link>
              <span>/</span>
              <Link href={withYear('/waka-ii')} className="hover:text-[#0F1714] hover:underline transition-colors">
                WAKA II
              </Link>
              <span>/</span>
              <span className="text-[#0F1714] font-semibold">{program.name}</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-[26px] font-bold text-[#0F1714] tracking-tight flex flex-wrap items-center gap-2.5">
              <span>{program.name}</span>
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#E3F7EC] text-[#157A46] hidden sm:inline-flex">
                {program.tingkat} • {yearMeta.shortLabel}
              </span>
            </h1>
            <p className="text-xs sm:text-[13px] text-[#5C6D66] mt-1 max-w-2xl">
              {program.description} ({yearMeta.fullLabel})
            </p>
          </div>

          {/* Tombol Aksi Kanan */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            {activeTab === 'absensi' && isLoaded && isAdmin && (
              <>
                <button
                  type="button"
                  disabled={isAbsensiEmpty}
                  onClick={() =>
                    setAdminModalState({
                      open: true,
                      mode: 'bulk_presensi',
                      targetMember: null,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D1110] hover:bg-[#1E2624] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors bento-shadow cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#8BE09E]" />
                  <span>Input Presensi</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminModalState({
                      open: true,
                      mode: 'add_student',
                      targetMember: null,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full finova-capsule-bg hover:opacity-95 text-white text-xs sm:text-sm font-bold transition-opacity bento-shadow cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Santri</span>
                </button>
              </>
            )}

            {activeTab === 'absensi' && (
              <button
                type="button"
                disabled={isAbsensiEmpty}
                onClick={() => setIsPrintModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DCEBD8] bg-white text-[#0F1714] hover:bg-[#F4F8F5] hover:text-[#157A46] text-xs sm:text-sm font-semibold transition-colors bento-shadow cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-4 h-4 text-[#157A46]" />
                <span>Cetak Presensi</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              disabled={spinning}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DCEBD8] bg-white text-[#0F1714] hover:bg-[#F4F8F5] text-xs sm:text-sm font-semibold transition-colors bento-shadow cursor-pointer disabled:opacity-50"
              title="Muat ulang data terkini dari server"
            >
              <RefreshCw className={`w-4 h-4 text-[#157A46] ${spinning ? 'animate-spin' : ''}`} />
              <span>{spinning ? 'Menyinkronkan...' : 'Perbarui'}</span>
            </button>

            <AdminButton
              editUrl={program.editUrl}
              title="Edit di Sheets"
              tahunAjaran={activeYearId}
              missingEnvVars={[
                `NEXT_PUBLIC_WAKA2_${activeYearId.replace(/-/g, '_')}_CSV_URL`,
                `NEXT_PUBLIC_WAKA2_${activeYearId.replace(/-/g, '_')}_EDIT_URL`,
              ]}
              showDiagnosticButton={false}
            />
          </div>
        </div>

        {/* Baris Switcher Program Cepat + 2 Tab Utama dengan Pil Meluncur */}
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="inline-flex items-center gap-1 bg-white border border-[#DCEBD8] p-1 rounded-full bento-shadow">
            <button
              type="button"
              onClick={() => handleTabChange('absensi')}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'absensi' ? 'text-white' : 'text-[#5C6D66] hover:text-[#0F1714]'
              }`}
            >
              {activeTab === 'absensi' && (
                <motion.span
                  layoutId="waka2-detail-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#0D1110] shadow-xs"
                />
              )}
              <Users className="relative z-10 w-4 h-4" />
              <span className="relative z-10">Absensi Anggota</span>
              <span
                className={`relative z-10 text-[11px] font-mono px-2 py-0.5 rounded-full ${
                  activeTab === 'absensi' ? 'bg-white/15 text-[#8BE09E]' : 'bg-[#F4F8F5] text-[#0F1714]'
                }`}
              >
                {data?.summary?.totalSantri ?? 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('jurnal')}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'jurnal' ? 'text-white' : 'text-[#5C6D66] hover:text-[#0F1714]'
              }`}
            >
              {activeTab === 'jurnal' && (
                <motion.span
                  layoutId="waka2-detail-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#0D1110] shadow-xs"
                />
              )}
              <FileText className="relative z-10 w-4 h-4" />
              <span className="relative z-10">Jurnal Pembahasan</span>
              <span
                className={`relative z-10 text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                  activeTab === 'jurnal' ? 'bg-white/15 text-[#D9BA7C]' : 'bg-[#FEF4D6] text-[#7A5600]'
                }`}
              >
                Docs
              </span>
            </button>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-[#DCEBD8] p-1 rounded-full bento-shadow">
            {[
              { slug: 'aliyah', label: 'Aliyah' },
              { slug: 'tsanawiyah', label: 'Tsanawiyah' },
              { slug: 'mubahitsin', label: 'Mubahitsin' },
            ].map((p) => {
              const current = program.slug === p.slug || program.id === p.slug;
              return (
                <Link
                  key={p.slug}
                  href={withYear(`/waka-ii/${p.slug}?tab=${activeTab}`)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                    current
                      ? 'finova-capsule-bg text-white shadow-2xs'
                      : 'text-[#5C6D66] hover:text-[#0F1714] hover:bg-[#F4F8F5]'
                  }`}
                >
                  {p.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Notifikasi Sukses / Error Mutasi Admin */}
        {toastMsg && (
          <div className="bg-[#E8F5F3] border border-[#C8E3DC] text-[#155D54] rounded-xl p-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-semibold no-print">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1D7A6F]" />
            <span>{toastMsg}</span>
          </div>
        )}
        {actionError && (
          <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-3.5 flex items-center gap-2.5 text-xs sm:text-sm font-semibold no-print">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#8A2F1B]" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Banner Error jika ada */}
        {error && (
          <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 flex items-start gap-3 text-sm no-print">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#8A2F1B] mt-0.5" />
            <div>
              <p className="font-semibold">{error}</p>
              <button
                onClick={handleRefresh}
                className="underline text-xs mt-1 cursor-pointer font-medium hover:text-[#5C1F12]"
              >
                Coba Muat Ulang
              </button>
            </div>
          </div>
        )}

        {/* Konten Tab Aktif */}
        <div id="program-tab-content" className="scroll-mt-28 sm:scroll-mt-36">
          {activeTab === 'absensi' ? (
            isAbsensiEmpty && !error ? (
              <PeriodEmptyState
                tahunAjaran={activeYearId}
                moduleName={`Absensi ${program.name}`}
                isConfigured={Boolean(data?.isConfigured)}
                editUrl={program.editUrl}
                missingEnvVars={[
                  `NEXT_PUBLIC_WAKA2_${activeYearId.replace(/-/g, '_')}_CSV_URL`,
                  `NEXT_PUBLIC_WAKA2_${activeYearId.replace(/-/g, '_')}_${program.id.toUpperCase()}_CSV_URL`,
                ]}
                description={`Belum ada catatan presensi ${program.name} pada ${yearMeta.fullLabel}. Data absensi Tahun Ajaran 2026–2027 tetap tersimpan utuh pada periode sebelumnya.`}
                actionSlot={
                  isLoaded && isAdmin ? (
                    <button
                      type="button"
                      onClick={() =>
                        setAdminModalState({
                          open: true,
                          mode: 'add_student',
                          targetMember: null,
                        })
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Tambah Santri Pertama ({yearMeta.name})</span>
                    </button>
                  ) : null
                }
              />
            ) : (
              <AbsensiTable
                members={data?.members || []}
                availableMonths={data?.availableMonths || []}
                monthlyAggregates={data?.monthlyAggregates || []}
                summary={data?.summary || {}}
                sourceUrl={program.csvUrl}
                classes={data?.classes || []}
                domisiliList={data?.domisiliList || []}
                isAdmin={Boolean(isLoaded && isAdmin)}
                onEditPresensi={(member) =>
                  setAdminModalState({
                    open: true,
                    mode: 'single_presensi',
                    targetMember: member,
                  })
                }
                onDeleteMember={handleDeleteMember}
              />
            )
          ) : (
            <JurnalViewer
              jurnalUrl={program.jurnalDocUrl}
              programName={program.name}
              programId={program.id}
              tingkat={program.tingkat}
              tahunAjaran={activeYearId}
            />
          )}
        </div>
      </div>

      {/* Modal Opsi Cetak Resmi WAKA II (Global / Per Bulan / Blanko • Word / PDF) */}
      <Waka2PrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onConfirmPrint={handleConfirmPrint}
        onConfirmWord={handleConfirmWord}
        isExportingWord={isExportingWord}
        printConfig={printConfig}
        onChangeConfig={setPrintConfig}
        programName={program.name}
        availableMonths={data?.availableMonths || []}
        members={data?.members || []}
        classes={data?.classes || []}
      />
      {/* Modal Input Presensi & Tambah Santri (Khusus Admin) */}
      {isLoaded && isAdmin && adminModalState.open && (
        <Waka2AdminModal
          key={`${adminModalState.mode}-${adminModalState.targetMember?.studentKey || 'all'}`}
          isOpen={adminModalState.open}
          mode={adminModalState.mode}
          targetMember={adminModalState.targetMember}
          tahunAjaran={activeYearId}
          program={program}
          members={data?.members || []}
          availableMonths={data?.availableMonths || []}
          classes={data?.classes || []}
          domisiliList={data?.domisiliList || []}
          onClose={() =>
            setAdminModalState((prev) => ({ ...prev, open: false }))
          }
          onSuccess={handleMutationSuccess}
        />
      )}
    </>
  );
}
