'use client';

import React, { useState, useCallback, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { getAcademicYear } from '@/lib/academicYears';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { getKalenderData } from '@/lib/fetchCSV';
import KalenderView from '@/components/KalenderView';
import KalenderPrintDocument from '@/components/KalenderPrintDocument';
import AdminButton from '@/components/AdminButton';
import { RefreshCw, AlertCircle, ArrowLeft, Printer } from 'lucide-react';
import Link from 'next/link';
import { useBackgroundSync } from '@/lib/useBackgroundSync';

export default function KalenderClient({ tahunAjaran, initialData, serverError = null }) {
  const router = useRouter();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const links = getDataLinksForYear(activeYearId);
  const [isPending, startTransition] = useTransition();

  const [data, setData] = useState(initialData || null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(serverError || null);
  const lastFetchRef = useRef(0);

  // Sinkronisasi data latar belakang (Client-Side)
  const fetchKalender = useCallback(async (showIndicator = false) => {
    try {
      if (showIndicator) setIsRefreshing(true);
      setError(null);
      const res = await getKalenderData(links.kalender.csvUrl, { tahunAjaran: activeYearId });
      setData(res);
      lastFetchRef.current = Date.now();
    } catch (err) {
      console.error('Fetch Kalender client error:', err);
      if (!data) {
        setError(err?.message || 'Gagal memuat Kalender Kerja dari Google Sheets.');
      }
    } finally {
      if (showIndicator) setIsRefreshing(false);
    }
  }, [data, activeYearId, links.kalender.csvUrl]);

  // Handler tombol "Perbarui" manual
  const handleManualRefresh = useCallback(() => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
    });
    fetchKalender(true);
  }, [router, fetchKalender]);

  useBackgroundSync(fetchKalender, { lastFetchRef });

  const spinning = isRefreshing || isPending;

  return (
    <>
      {data?.allActivities?.length > 0 && (
        <KalenderPrintDocument
          tahunAjaran={activeYearId}
          bulanList={data?.bulanList || []}
          allActivities={data?.allActivities || []}
          totalKegiatan={data?.totalKegiatan || 0}
        />
      )}

      <div className="space-y-6 print-screen-only">
        {/* Header Halaman */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#5C6E66] mb-1">
              <Link href={withYear('/')} className="hover:text-[#1D7A6F] flex items-center gap-1 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5 text-[#C6A66B]" /> HOME
              </Link>
              <span>/</span>
              <span className="text-[#1D7A6F] font-bold">Kalender Kerja</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26332E] tracking-tight font-serif">
              Kalender Kerja MMD Darussalamah
            </h1>
            <p className="text-xs sm:text-sm text-[#5C6E66] mt-1">
              Jadwal kegiatan madrasah, musyawarah, takror, ujian, serta rutinitas LBM {yearMeta.fullLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.print();
              }}
              disabled={!data?.allActivities?.length}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#26332E] hover:bg-[#F7F5EF] hover:text-[#1D7A6F] text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
              title="Cetak Jadwal Kalender Kerja (F4)"
            >
              <Printer className="w-4 h-4 text-[#1D7A6F]" />
              <span>Cetak Kalender</span>
            </button>
            <button
              onClick={handleManualRefresh}
              disabled={spinning}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#1D7A6F] hover:bg-[#F7F5EF] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-xs cursor-pointer"
              title="Segarkan data langsung dari Google Sheets"
            >
              <RefreshCw className={`w-4 h-4 text-[#1D7A6F] ${spinning ? 'animate-spin' : ''}`} />
              <span>{spinning ? 'Menyinkronkan...' : 'Perbarui'}</span>
            </button>
            <AdminButton editUrl={links.kalender.editUrl} title="Edit di Sheets" tahunAjaran={activeYearId} showDiagnosticButton={false} />
          </div>
        </div>

        {/* Error state */}
        {error && (
          <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 text-[#8A2F1B] mt-0.5" />
            <div>
              <p className="font-semibold">{error}</p>
              <button
                onClick={handleManualRefresh}
                className="underline text-xs mt-1 cursor-pointer font-medium hover:text-[#5C1F12]"
              >
                Coba Muat Ulang
              </button>
            </div>
          </div>
        )}

        {/* Konten Utama */}
        <KalenderView
          bulanList={data?.bulanList || []}
          allActivities={data?.allActivities || []}
          totalKegiatan={data?.totalKegiatan || 0}
          totalWaka3={data?.totalWaka3 || 0}
          kordinatorList={data?.kordinatorList || []}
          editUrl={links.kalender.editUrl}
        />
      </div>
    </>
  );
}
