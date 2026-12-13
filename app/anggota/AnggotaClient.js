'use client';

import React, { useState, useCallback, useRef, useEffect, useTransition, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { getAnggotaData, getBahsuData } from '@/lib/fetchCSV';
import { DEFAULT_ACADEMIC_YEAR_ID, getAcademicYear } from '@/lib/academicYears';
import AnggotaTable from '@/components/AnggotaTable';
import AdminButton from '@/components/AdminButton';
import AcademicYearBanner from '@/components/AcademicYearBanner';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { RefreshCw, AlertCircle, ArrowLeft, Printer, Info } from 'lucide-react';

const SYNC_INTERVAL_MS = 180_000;
const REFOCUS_COOLDOWN_MS = 60_000;

export default function AnggotaClient({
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

  useEffect(() => {
    lastFetchRef.current = Date.now();
  }, []);

  // Sinkronisasi data latar belakang sesuai Tahun Ajaran aktif
  const fetchAnggota = useCallback(
    async (showIndicator = false) => {
      try {
        if (showIndicator) setIsRefreshing(true);
        setError(null);

        let periodBahsuEvents = null;
        if (activeYearId !== DEFAULT_ACADEMIC_YEAR_ID) {
          try {
            const bahsuForYear = await getBahsuData(links.bahsu.csvUrl, {
              tahunAjaran: activeYearId,
              usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
            });
            periodBahsuEvents = bahsuForYear?.events || [];
          } catch {
            periodBahsuEvents = [];
          }
        }

        const res = await getAnggotaData(links.anggota.csvUrl, {
          tahunAjaran: activeYearId,
          historyCsvUrl: links.anggota.historyCsvUrl,
          periodBahsuEvents,
        });
        setData(res);
        lastFetchRef.current = Date.now();
      } catch (err) {
        console.error('Fetch Anggota client error:', err);
        if (!data) {
          setError(err?.message || 'Gagal memuat data anggota dari Google Sheets.');
        }
      } finally {
        if (showIndicator) setIsRefreshing(false);
      }
    },
    [data, activeYearId, links]
  );

  const handleManualRefresh = useCallback(() => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
    });
    fetchAnggota(true);
  }, [router, fetchAnggota]);

  useEffect(() => {
    const timer = setInterval(() => fetchAnggota(false), SYNC_INTERVAL_MS);

    const throttledRefetch = () => {
      if (Date.now() - lastFetchRef.current >= REFOCUS_COOLDOWN_MS) fetchAnggota(false);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') throttledRefetch();
    };

    window.addEventListener('focus', throttledRefetch);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', throttledRefetch);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchAnggota]);

  const spinning = isRefreshing || isPending;
  const isDefaultPeriod = activeYearId === DEFAULT_ACADEMIC_YEAR_ID;

  return (
    <div className="space-y-6">
      {/* Indikator Periode Tahun Ajaran */}
      <AcademicYearBanner
        tahunAjaran={activeYearId}
        moduleLabel="WAKA III • Master Biodata Anggota LBM"
        extraNote={
          isDefaultPeriod
            ? 'Biodata anggota merupakan master data bersama lintas tahun ajaran'
            : `Riwayat delegasi forum dihitung khusus untuk ${yearMeta.name} (terpisah dari 2026–2027)`
        }
      />

      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#5C6E66] mb-1">
            <Link href={withYear('/')} className="hover:text-[#1D7A6F] flex items-center gap-1 transition-colors">
              <ArrowLeft className="w-3.5 h-3.5 text-[#C6A66B]" /> HOME
            </Link>
            <span>/</span>
            <Link href={withYear('/waka-iii')} className="hover:text-[#1D7A6F] transition-colors">
              WAKA III
            </Link>
            <span>/</span>
            <span className="text-[#1D7A6F] font-bold">Anggota LBM</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26332E] tracking-tight font-serif">
            Data Anggota LBM
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6E66] mt-1">
            Master biodata santri Lembaga Bahtsul Masail (LBM) dengan riwayat delegasi periode {yearMeta.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 no-print">
          <button
            onClick={() => {
              if (typeof window !== 'undefined') window.print();
            }}
            disabled={!data || data?.anggota?.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#26332E] hover:bg-[#F7F5EF] hover:text-[#1D7A6F] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-xs cursor-pointer"
            title="Cetak Laporan Data Anggota atau Simpan sebagai PDF"
          >
            <Printer className="w-4 h-4 text-[#1D7A6F]" />
            <span>Cetak Laporan</span>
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
          <AdminButton
            editUrl={links.anggota.editUrl}
            title={isDefaultPeriod ? 'Edit di Sheets' : 'Edit Riwayat Anggota'}
            tahunAjaran={activeYearId}
            missingEnvVars={links.anggota.missingEnvVars || []}
          />
        </div>
      </div>

      {/* Informasi Master Data saat di Periode Baru */}
      {!isDefaultPeriod && (
        <div className="bg-[#E8F5F3]/70 border border-[#C8E3DC] text-[#155D54] rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs no-print">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1D7A6F]" />
          <p className="leading-relaxed">
            <strong>Master Biodata Bersama (Tanpa Duplikasi):</strong> Daftar identitas {data?.total || 0} santri LBM di bawah adalah Master Data bersama.
            Catatan jumlah forum Bahtsul Masail (<code className="px-1 rounded bg-white">BM</code>) telah diisolasi dan dihitung <strong>khusus untuk Tahun Ajaran {yearMeta.name}</strong> agar tidak tercampur dengan riwayat 2026–2027.
            {!data?.hasPeriodHistory && ' Jika perubahan kelas/jabatan tahunan 2027–2028 sudah dicatat di tab RIWAYAT_ANGGOTA_LBM, hubungkan via NEXT_PUBLIC_ANGGOTA_RIWAYAT_2027_2028_CSV_URL.'}
          </p>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] rounded-xl p-4 flex items-start gap-3 text-sm no-print">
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
      <AnggotaTable
        anggota={data?.anggota || []}
        editUrl={links.anggota.editUrl}
        tahunAjaran={activeYearId}
        onRefresh={() => fetchAnggota(false)}
      />
    </div>
  );
}
