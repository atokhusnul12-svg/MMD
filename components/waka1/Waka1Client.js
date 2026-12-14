'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  RefreshCw,
  Printer,
  AlertCircle,
} from 'lucide-react';
import Waka1SummaryCards from './Waka1SummaryCards';
import Waka1Table from './Waka1Table';
import Waka1Aggregations from './Waka1Aggregations';
import Waka1PrintModal from './Waka1PrintModal';
import Waka1PrintDocument from './Waka1PrintDocument';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import AdminButton from '@/components/AdminButton';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { getAcademicYear } from '@/lib/academicYears';
import { exportFormalDocumentToWord } from '@/lib/exportWordDoc';

export default function Waka1Client({
  tahunAjaran,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);

  const [isPending, startTransition] = useTransition();
  const data = initialData;
  const error = serverError;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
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

  const handleRefresh = () => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setIsRefreshing(false);
    });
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
          />
        ) : (
          <>
            {/* 4 Kartu Ringkasan Kedisiplinan Siswa */}
            <Waka1SummaryCards
              summary={summary}
              statusFilter={statusFilter}
              onSelectStatusFilter={setStatusFilter}
            />

            {/* Tabel Data Utama Siswa & Pelanggaran */}
            <Waka1Table
              students={data?.students || []}
              bulanList={bulanList}
              classes={data?.classes || []}
              domisiliList={data?.domisiliList || []}
              sourceUrl={data?.sourceUrl}
              statusFilter={statusFilter}
              onSelectStatusFilter={setStatusFilter}
            />

            {/* Panel Agregasi: Distribusi Tingkat & Tren Bulanan */}
            <Waka1Aggregations
              tingkatStats={tingkatStats}
              monthlyCounts={monthlyCounts}
              bulanList={bulanList}
            />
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
    </>
  );
}
