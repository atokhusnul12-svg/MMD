'use client';

import React, { useState, useCallback, useRef, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { getAcademicYear } from '@/lib/academicYears';
import { getKalenderData } from '@/lib/fetchCSV';
import KalenderView from '@/components/KalenderView';
import KalenderPrintDocument from '@/components/KalenderPrintDocument';
import AdminButton from '@/components/AdminButton';
import PrintExportMenu from '@/components/PrintExportMenu';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import { useAcademicYear } from '@/components/AcademicYearContext';
import {
  CalendarDays,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { useBackgroundSync } from '@/lib/useBackgroundSync';

export default function KalenderMmdClient({
  tahunAjaran,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const links = useMemo(() => getDataLinksForYear(activeYearId), [activeYearId]);
  const [isPending, startTransition] = useTransition();

  const [data, setData] = useState(initialData || null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(serverError || null);
  const lastFetchRef = useRef(0);

  // Sinkronisasi data latar belakang sesuai Tahun Ajaran aktif
  const fetchKalender = useCallback(async (showIndicator = false) => {
    try {
      if (showIndicator) setIsRefreshing(true);
      setError(null);
      const res = await getKalenderData(links.kalender.csvUrl, {
        tahunAjaran: activeYearId,
      });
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
  }, [data, activeYearId, links]);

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

  // Filter daftar agenda Kalender Kerja yang terdekat dengan hari ini / besok (Sorotan Kalender)
  const upcomingActivities = useMemo(() => {
    if (!data?.allActivities?.length) return [];

    const MONTH_MAP = {
      januari: 0,
      februari: 1,
      maret: 2,
      april: 3,
      mei: 4,
      juni: 5,
      juli: 6,
      agustus: 7,
      september: 8,
      oktober: 9,
      november: 10,
      desember: 11,
    };

    const parseDate = (act) => {
      if (!act.tanggalLengkap) return null;
      const gregPart = act.tanggalLengkap.split('/')[0].trim();
      const tokens = gregPart.split(' ');
      if (tokens.length >= 3) {
        const day = parseInt(tokens[0]);
        const month = MONTH_MAP[tokens[1]?.toLowerCase()];
        const year = parseInt(tokens[2]);
        if (!isNaN(day) && month !== undefined && !isNaN(year)) {
          return new Date(year, month, day);
        }
      }
      return null;
    };

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const withDates = data.allActivities.map((a) => {
      const d = parseDate(a);
      let diffDays = null;
      let statusLabel = '';
      let statusBadge = '';

      if (d) {
        diffDays = Math.round((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays === 0) {
          statusLabel = 'Hari Ini';
          statusBadge = 'bg-[#1D7A6F] text-white';
        } else if (diffDays === 1) {
          statusLabel = 'Besok';
          statusBadge = 'bg-[#FAF3E6] text-[#8C6D23] border border-[#E5D7B7]';
        } else if (diffDays === 2) {
          statusLabel = 'Lusa';
          statusBadge = 'bg-[#EDF3F7] text-[#224A63] border border-[#CCDCE8]';
        } else if (diffDays > 2) {
          statusLabel = `${diffDays} hari lagi`;
          statusBadge = 'bg-[#E8F5F3] text-[#1D7A6F] border border-[#1D7A6F]/20';
        } else {
          statusLabel = `${Math.abs(diffDays)} hari lalu`;
          statusBadge = 'bg-[#F7F5EF] text-[#5C6D66] border border-[#DCE5E0]';
        }
      }

      return {
        ...a,
        parsedDate: d,
        diffDays,
        statusLabel,
        statusBadge,
      };
    });

    let future = withDates
      .filter((a) => a.parsedDate && a.parsedDate >= now)
      .sort((a, b) => a.parsedDate.getTime() - b.parsedDate.getTime());

    if (future.length === 0) {
      future = withDates
        .filter((a) => a.parsedDate)
        .sort(
          (a, b) =>
            Math.abs(a.parsedDate.getTime() - now.getTime()) -
            Math.abs(b.parsedDate.getTime() - now.getTime())
        );
    }

    return future.slice(0, 4);
  }, [data]);

  const isEmptyPeriod = Boolean(
    !data || data.isEmptyPeriod || !data.allActivities || data.allActivities.length === 0
  );

  return (
    <>
      {/* DOKUMEN CETAK RESMI F4 PORTRAIT • BOOK ANTIQUA (PRINT-ONLY) */}
      {!isEmptyPeriod && (
        <KalenderPrintDocument
          tahunAjaran={activeYearId}
          bulanList={data?.bulanList || []}
          allActivities={data?.allActivities || []}
          totalKegiatan={data?.totalKegiatan || 0}
        />
      )}

      {/* TAMPILAN WEB INTERAKTIF (DISEMBUNYIKAN SAAT CETAK) */}
      <div className="space-y-6 print-screen-only">

      {/* Header Halaman Kalender MMD */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#5C6D66] mb-1">
            <Link href={withYear('/')} className="hover:text-[#0F1714] hover:underline flex items-center gap-1 transition-colors">
              <ArrowLeft className="w-3.5 h-3.5 text-[#378E87]" /> Beranda
            </Link>
            <span>/</span>
            <span className="text-[#0F1714] font-semibold">Kalender</span>
          </div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#0F1714] tracking-tight flex flex-wrap items-center gap-2.5">
            <span>Kalender Kerja MMD</span>
            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#E3F7EC] text-[#157A46] hidden sm:inline-flex">
              {yearMeta.fullLabel}
            </span>
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5C6D66] mt-1">
            Jadwal kegiatan madrasah, musyawarah santri, takror, ujian, serta rutinitas LBM Majlis Musyawaroh Darussalam ({yearMeta.name}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrintExportMenu
            label="Cetak / Simpan"
            disabled={isEmptyPeriod}
            documentId="print-doc-kalender"
            fileName={`Kalender_Kerja_MMD_${activeYearId}`}
            documentTitle={`Kalender Kerja MMD (${activeYearId})`}
          />

          <button
            onClick={handleManualRefresh}
            disabled={spinning}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DCEBD8] bg-white text-[#0F1714] hover:bg-[#F4F8F5] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 bento-shadow cursor-pointer"
            title="Segarkan data langsung dari Google Sheets"
          >
            <RefreshCw className={`w-4 h-4 text-[#157A46] ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'Menyinkronkan...' : 'Perbarui'}</span>
          </button>
          <AdminButton
            editUrl={links.kalender.editUrl}
            title="Edit di Sheets"
            tahunAjaran={activeYearId}
            missingEnvVars={links.kalender.missingEnvVars || []}
            showDiagnosticButton={false}
          />
        </div>
      </div>

      {/* Banner Error jika ada */}
      {error && (
        <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 flex items-start gap-3 text-sm no-print">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#8A2F1B] mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">Gagal Mengambil Data Kalender</h4>
            <p className="text-xs mt-1 text-[#8A2F1B]">{error}</p>
            <button
              onClick={handleManualRefresh}
              className="mt-2 text-xs font-semibold text-[#8A2F1B] underline hover:no-underline cursor-pointer"
            >
              Coba lagi sekarang
            </button>
          </div>
        </div>
      )}

      {isEmptyPeriod && !error ? (
        <PeriodEmptyState
          tahunAjaran={activeYearId}
          moduleName="Agenda Kalender Kerja MMD"
          isConfigured={Boolean(links.kalender.isConfigured)}
          editUrl={links.kalender.editUrl}
          missingEnvVars={links.kalender.missingEnvVars || []}
          description={`Kalender Kerja MMD untuk ${yearMeta.fullLabel} dimulai tanpa agenda lama. Seluruh 427 agenda Tahun Ajaran 2026–2027 tetap tersimpan utuh pada periode sebelumnya.`}
        />
      ) : (
        <>

      {/* ============================================================== */}
      {/* 1. SOROTAN AGENDA KALENDER KERJA MMD (AGENDA TERDEKAT)         */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl p-5 sm:p-7 border border-[#DCE5E0] shadow-xs print-avoid-break">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#DCE5E0]">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#1D7A6F] text-[11px] font-bold border border-[#C8E3DC] mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C6A66B]" />
              <span>Agenda Terdekat Madrasah</span>
            </div>
            <h2 className="font-extrabold text-xl text-[#26332E] font-serif">
              Sorotan Agenda Kalender Kerja MMD
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6E66] mt-0.5">
              Kegiatan terdekat dari tanggal sekarang &amp; hari mendatang ({data?.totalKegiatan || 0} agenda terdata)
            </p>
          </div>
        </div>

        {upcomingActivities.length === 0 ? (
          <div className="p-8 text-center text-[#5C6E66] text-xs bg-[#F7F5EF] rounded-xl border border-[#DCE5E0]">
            Belum ada agenda terdekat yang terdata di kalender.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {upcomingActivities.map((act, index) => {
              const isHero = index === 0;
              return (
                <div
                  key={index}
                  className={`p-5 rounded-[20px] flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 ${
                    isHero
                      ? 'obsidian-card-surface text-white bento-shadow'
                      : 'bg-[#F4F8F5] border border-[#DCEBD8] hover:bg-white hover:border-[#4FA8A1]/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2.5 gap-2">
                      {isHero ? (
                        <span className="text-[11px] font-bold text-[#8BE09E]">
                          {act.statusLabel || 'Agenda Terdekat'}
                        </span>
                      ) : act.statusLabel ? (
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${act.statusBadge}`}>
                          {act.statusLabel}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-[#157A46] bg-[#E3F7EC] px-2.5 py-0.5 rounded-full">
                          {act.hari}
                        </span>
                      )}

                      {act.waktu && act.waktu !== '-' && (
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono font-semibold ${
                            isHero
                              ? 'bg-[#171C1B] border border-[#252D2B] text-[#7FD1D4]'
                              : 'bg-white border border-[#DCEBD8] text-[#0F1714]'
                          }`}
                        >
                          {act.waktu}
                        </span>
                      )}
                    </div>

                    <div
                      className={`text-[11px] font-semibold mb-1 line-clamp-1 ${
                        isHero ? 'text-[#A8B8B1]' : 'text-[#157A46]'
                      }`}
                      title={act.tanggalLengkap}
                    >
                      {act.tanggalLengkap || `${act.hari}, ${act.tglM} M / ${act.tglH} H`}
                    </div>

                    <h3
                      className={`font-bold text-sm line-clamp-2 leading-snug ${
                        isHero ? 'text-white' : 'text-[#0F1714]'
                      }`}
                    >
                      {act.kegiatan}
                    </h3>
                  </div>

                  <div
                    className={`mt-4 pt-3 border-t flex items-center justify-between text-[11px] ${
                      isHero ? 'border-[#252D2B]' : 'border-[#DCEBD8]'
                    }`}
                  >
                    <span className={isHero ? 'text-[#A8B8B1]' : 'text-[#5C6D66]'}>Koordinator:</span>
                    <span
                      className={`font-semibold px-2.5 py-0.5 rounded-full ${
                        isHero
                          ? 'finova-capsule-bg text-white'
                          : 'bg-white text-[#157A46] border border-[#DCEBD8]'
                      }`}
                    >
                      {act.kordinator}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 2. JADWAL KALENDER KERJA LENGKAP DENGAN TAB BULAN & PENCARIAN   */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl border border-[#DCE5E0] shadow-xs overflow-hidden">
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
      )}
      </div>
    </>
  );
}
