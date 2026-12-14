'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  RefreshCw,
  Printer,
  AlertCircle,
  UserPlus,
  ClipboardEdit,
  CheckCircle2,
} from 'lucide-react';
import Waka1SummaryCards from './Waka1SummaryCards';
import Waka1TakziranCharts from './Waka1TakziranCharts';
import Waka1Table from './Waka1Table';
import Waka1Aggregations from './Waka1Aggregations';
import Waka1PrintModal from './Waka1PrintModal';
import Waka1PrintDocument from './Waka1PrintDocument';
import Waka1AdminModal from './Waka1AdminModal';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import AdminButton from '@/components/AdminButton';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useAuth } from '@/lib/auth';
import { getAcademicYear } from '@/lib/academicYears';
import { exportFormalDocumentToWord } from '@/lib/exportWordDoc';
import { smartScrollTo } from '@/lib/scrollTo';

export default function Waka1Client({
  tahunAjaran,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);

  const [isPending, startTransition] = useTransition();
  const [data, setData] = useState(initialData);
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setData(initialData);
  }
  const error = serverError;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tableFilterRequest, setTableFilterRequest] = useState(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [adminModalState, setAdminModalState] = useState({
    open: false,
    mode: 'bulk_takziran',
    targetStudent: null,
  });
  const [toastMsg, setToastMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const defaultMonthId =
    data?.bulanList?.[data.bulanList.length - 1]?.id || 'jula';
  const [printConfig, setPrintConfig] = useState({
    mode: 'month',
    monthId: defaultMonthId,
    monthFormat: 'data',
    globalScope: 'takzir_only',
    tingkat: 'ALL',
    pageBreakByTingkat: true,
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

  const handleDeleteStudent = async (student) => {
    if (!isLoaded || !isAdmin || !student) return;
    const confirmed = window.confirm(
      `Hapus santri "${student.nama}" (${student.tingkat} Kelas ${student.kelas}) dari WAKA I periode ${yearMeta.name}?\n\nSemua persentase kedisiplinan akan otomatis dihitung ulang.`
    );
    if (!confirmed) return;

    setActionError('');
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka1_delete_student',
          tahunAjaran: activeYearId,
          studentKey: student.studentKey,
          tingkat: student.tingkat,
          kelas: student.kelas,
          nama: student.nama,
          domisili: student.domisili,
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

  const handleRefresh = () => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setIsRefreshing(false);
    });
  };

  const handleChartFilterByKelas = ({ tingkat, kelas, bulanId }) => {
    setStatusFilter('TAKZIR');
    setTableFilterRequest({
      nonce: Date.now(),
      tingkat: tingkat || 'ALL',
      kelas: kelas || 'ALL',
      domisili: 'ALL',
      bulanId: bulanId || 'ALL',
    });
    smartScrollTo('waka1-table-top', { force: true });
  };

  const handleChartFilterByDomisili = ({ domisili, tingkat, bulanId }) => {
    setStatusFilter('TAKZIR');
    setTableFilterRequest({
      nonce: Date.now(),
      tingkat: tingkat || 'ALL',
      kelas: 'ALL',
      domisili: domisili || 'ALL',
      bulanId: bulanId || 'ALL',
    });
    smartScrollTo('waka1-table-top', { force: true });
  };

  const handleOpenPrintModal = () => {
    setIsPrintModalOpen(true);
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
      const monthObj = (data?.bulanList || []).find((b) => b.id === printConfig.monthId);
      const tingkatPart = printConfig.tingkat !== 'ALL' ? `_${printConfig.tingkat}` : '';
      let fileName = `WAKA_I_Global_${activeYearId}`;
      let documentTitle = `Rekapitulasi Global WAKA I (${activeYearId})`;
      if (printConfig.mode === 'month' && monthObj) {
        const fmtTag =
          printConfig.monthFormat === 'absen'
            ? 'Absen'
            : printConfig.monthFormat === 'both'
            ? 'Data_dan_Absen'
            : 'Data_Takziran';
        fileName = `WAKA_I_${fmtTag}_${monthObj.name}${tingkatPart}_${activeYearId}`;
        documentTitle = `WAKA I ${fmtTag.replace(/_/g, ' ')} Bulan ${monthObj.name} (${activeYearId})`;
      } else {
        const scopeTag =
          printConfig.globalScope === 'khusus_only'
            ? 'Perhatian_Khusus'
            : printConfig.globalScope === 'all_students'
            ? 'Seluruh_Santri'
            : 'Kena_Takziran';
        fileName = `WAKA_I_Global_${scopeTag}${tingkatPart}_${activeYearId}`;
      }

      await exportFormalDocumentToWord({
        documentId: 'print-doc-waka1',
        fileName,
        documentTitle,
      });
      setIsPrintModalOpen(false);
    } catch (err) {
      console.error('Ekspor Word WAKA I gagal:', err);
      if (typeof window !== 'undefined') {
        window.alert(err?.message || 'Gagal menyiapkan dokumen Word (.doc).');
      }
    } finally {
      setIsExportingWord(false);
    }
  };

  const spinning = isRefreshing || isPending;
  const summary = data?.summary || {};
  const tingkatStats = data?.tingkatStats || {};
  const monthlyCounts = data?.monthlyCounts || {};
  const bulanList = data?.bulanList || [];
  const isEmptyPeriod = Boolean(data?.isEmptyPeriod || (data?.students && data.students.length === 0));

  return (
    <>
      {/* Dokumen Cetak Formal F4 Portrait • Margin Narrow • Book Antiqua (Print-Only) */}
      {!isEmptyPeriod && (
        <Waka1PrintDocument
          tahunAjaran={activeYearId}
          students={data?.students || []}
          bulanList={bulanList}
          monthlyCounts={monthlyCounts}
          tingkatStats={tingkatStats}
          summary={summary}
          printConfig={printConfig}
        />
      )}

      {/* Tampilan Web Interaktif (Disembunyikan saat cetak) */}
      <div className="space-y-6 print-screen-only">
        {/* Header Halaman WAKA I */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#5C6E66] mb-1">
              <Link href={withYear('/')} className="hover:text-[#1D7A6F] flex items-center gap-1 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5 text-[#C6A66B]" /> HOME
              </Link>
              <span>/</span>
              <span className="text-[#1D7A6F] font-bold">WAKA I MMD</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26332E] tracking-tight font-serif flex flex-wrap items-center gap-2">
              <span>Data Santri dan Takziran</span>
              <span className="text-xs font-sans font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] hidden sm:inline-flex">
                MI • MTs • MA
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6E66] mt-1 max-w-2xl">
              Pusat informasi data santri, evaluasi kedisiplinan, dan rekapitulasi takziran bulanan santri Madrasah Islamiyah Darussalamah ({yearMeta.fullLabel}).
            </p>
          </div>

          {/* Tombol Aksi Kanan */}
          <div className="flex flex-wrap items-center gap-2 no-print">
            {isLoaded && isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setAdminModalState({
                      open: true,
                      mode: 'bulk_takziran',
                      targetStudent: null,
                    })
                  }
                  disabled={isEmptyPeriod}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8C6D23] hover:bg-[#705619] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
                >
                  <ClipboardEdit className="w-4 h-4" />
                  <span>Input Takziran</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminModalState({
                      open: true,
                      mode: 'add_student',
                      targetStudent: null,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D7A6F] hover:bg-[#155D54] text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Santri</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleOpenPrintModal}
              disabled={isEmptyPeriod}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#26332E] hover:bg-[#F7F5EF] hover:text-[#1D7A6F] text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-[#1D7A6F]" />
              <span>Cetak Data</span>
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={spinning}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#1D7A6F] hover:bg-[#F7F5EF] text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
              title="Segarkan data dari Google Sheets"
            >
              <RefreshCw className={`w-4 h-4 text-[#1D7A6F] ${spinning ? 'animate-spin' : ''}`} />
              <span>{spinning ? 'Menyinkronkan...' : 'Perbarui'}</span>
            </button>

            <AdminButton
              editUrl={data?.editUrl}
              title="Edit di Sheets"
              tahunAjaran={activeYearId}
              missingEnvVars={data?.missingEnvVars || []}
              showDiagnosticButton={false}
            />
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

        {/* Error State Banner */}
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

        {/* Empty State Periode Baru vs Data Aktif */}
        {isEmptyPeriod && !error ? (
          <PeriodEmptyState
            tahunAjaran={activeYearId}
            moduleName="Data Santri & Takziran WAKA I"
            isConfigured={Boolean(data?.isConfigured)}
            editUrl={data?.editUrl}
            missingEnvVars={data?.missingEnvVars || []}
            description={`Belum ada catatan kelas maupun rekap takziran bulanan pada ${yearMeta.fullLabel}. Periode ini dimulai kosong agar data kedisiplinan Tahun Ajaran 2026–2027 tetap utuh dan tidak tercampur.`}
            actionSlot={
              isLoaded && isAdmin ? (
                <button
                  type="button"
                  onClick={() =>
                    setAdminModalState({
                      open: true,
                      mode: 'add_student',
                      targetStudent: null,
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
          <>
            {/* 4 Kartu Ringkasan Kedisiplinan Siswa */}
            <Waka1SummaryCards
              summary={summary}
              statusFilter={statusFilter}
              onSelectStatusFilter={setStatusFilter}
            />

            {/* Diagram Interaktif: Persentase Takziran per Kelas & Domisili */}
            <div data-gsap="reveal">
              <Waka1TakziranCharts
                students={data?.students || []}
                bulanList={bulanList}
                onFilterByKelas={handleChartFilterByKelas}
                onFilterByDomisili={handleChartFilterByDomisili}
              />
            </div>

            {/* Tabel Data Utama Siswa & Pelanggaran */}
            <div data-gsap="reveal">
              <Waka1Table
                students={data?.students || []}
                bulanList={bulanList}
                classes={data?.classes || []}
                domisiliList={data?.domisiliList || []}
                sourceUrl={data?.sourceUrl}
                statusFilter={statusFilter}
                onSelectStatusFilter={setStatusFilter}
                externalFilterRequest={tableFilterRequest}
                isAdmin={Boolean(isLoaded && isAdmin)}
                onEditTakziran={(student) =>
                  setAdminModalState({
                    open: true,
                    mode: 'single_takziran',
                    targetStudent: student,
                  })
                }
                onDeleteStudent={handleDeleteStudent}
              />
            </div>

            {/* Panel Agregasi: Distribusi Tingkat & Tren Bulanan */}
            <div data-gsap="reveal">
              <Waka1Aggregations
                tingkatStats={tingkatStats}
                monthlyCounts={monthlyCounts}
                bulanList={bulanList}
              />
            </div>
          </>
        )}
      </div>

      {/* Modal Opsi Cetak Resmi WAKA I (Global / Pilih Bulan • Word / PDF) */}
      <Waka1PrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onConfirmPrint={handleConfirmPrint}
        onConfirmWord={handleConfirmWord}
        isExportingWord={isExportingWord}
        printConfig={printConfig}
        onChangeConfig={setPrintConfig}
        bulanList={bulanList}
        students={data?.students || []}
        monthlyCounts={monthlyCounts}
      />
      {/* Modal Input Takziran & Tambah Santri (Khusus Admin) */}
      {isLoaded && isAdmin && adminModalState.open && (
        <Waka1AdminModal
          key={`${adminModalState.mode}-${adminModalState.targetStudent?.studentKey || 'all'}`}
          isOpen={adminModalState.open}
          mode={adminModalState.mode}
          targetStudent={adminModalState.targetStudent}
          tahunAjaran={activeYearId}
          students={data?.students || []}
          bulanList={bulanList}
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
