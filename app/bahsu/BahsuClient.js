'use client';

import React, { useState, useCallback, useRef, useTransition, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { getAcademicYear } from '@/lib/academicYears';
import { getBahsuData, getAnggotaData, parseStatusKeberangkatan } from '@/lib/fetchCSV';
import BahsuTable from '@/components/BahsuTable';
import AdminButton from '@/components/AdminButton';
import AcademicYearBanner from '@/components/AcademicYearBanner';
import PeriodEmptyState from '@/components/PeriodEmptyState';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useAuth } from '@/lib/auth';
import { RefreshCw, AlertCircle, ArrowLeft, Printer, Plus } from 'lucide-react';
import { useBackgroundSync } from '@/lib/useBackgroundSync';

export default function BahsuClient({
  tahunAjaran,
  initialData,
  initialAnggotaList = [],
  serverError = null,
}) {
  const router = useRouter();
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const links = useMemo(() => getDataLinksForYear(activeYearId), [activeYearId]);
  const [isPending, startTransition] = useTransition();

  const [data, setData] = useState(initialData || null);
  const [anggotaList, setAnggotaList] = useState(initialAnggotaList || []);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(serverError || null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const dataRef = useRef(data);
  const lastFetchRef = useRef(0);
  const recentlySavedRef = useRef(new Map());

  const [prevInitialData, setPrevInitialData] = useState(initialData);
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setData(initialData || null);
  }

  const [prevInitialAnggota, setPrevInitialAnggota] = useState(initialAnggotaList);
  if (initialAnggotaList !== prevInitialAnggota) {
    setPrevInitialAnggota(initialAnggotaList);
    setAnggotaList(initialAnggotaList || []);
  }

  const [prevServerError, setPrevServerError] = useState(serverError);
  if (serverError !== prevServerError) {
    setPrevServerError(serverError);
    setError(serverError || null);
  }

  // Sinkronisasi data latar belakang khusus untuk Tahun Ajaran aktif
  const fetchBahsu = useCallback(
    async (showIndicator = false) => {
      try {
        if (showIndicator) setIsRefreshing(true);
        setError(null);

        const [bahsuRes, anggotaRes] = await Promise.all([
          getBahsuData(links.bahsu.csvUrl, {
            tahunAjaran: activeYearId,
            usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
          }),
          getAnggotaData(links.anggota.csvUrl, {
            tahunAjaran: activeYearId,
            historyCsvUrl: links.anggota.historyCsvUrl,
          }).catch((err) => {
            console.warn('Gagal memuat profil anggota pendamping:', err);
            return { anggota: [] };
          }),
        ]);

        const now = Date.now();
        const updatedEvents = [...(bahsuRes.events || [])];
        let hasPreservedChanges = false;

        recentlySavedRef.current.forEach((saved, key) => {
          if (now - saved.time > 30000) {
            recentlySavedRef.current.delete(key);
            return;
          }

          const idx = updatedEvents.findIndex(
            (e) =>
              (saved.event.no && String(e.no) === String(saved.event.no)) ||
              e.acara.toLowerCase() === saved.event.acara.toLowerCase()
          );

          if (idx !== -1) {
            const fetchedEvt = updatedEvents[idx];
            const isFresh =
              fetchedEvt.statusKeberangkatan === saved.event.statusKeberangkatan &&
              fetchedEvt.keterangan.trim().toLowerCase() ===
                saved.event.keterangan.trim().toLowerCase();

            if (isFresh) {
              recentlySavedRef.current.delete(key);
            } else {
              updatedEvents[idx] = {
                ...fetchedEvt,
                ...saved.event,
                id: fetchedEvt.id,
              };
              hasPreservedChanges = true;
            }
          } else {
            updatedEvents.push({
              ...saved.event,
              id: saved.event.id || updatedEvents.length + 1,
              no: saved.event.no || String(updatedEvents.length + 1),
            });
            hasPreservedChanges = true;
          }
        });

        const finalBahsuRes = hasPreservedChanges
          ? {
              ...bahsuRes,
              events: updatedEvents,
              totalAgenda: updatedEvents.length,
              totalBelumBerangkat: updatedEvents.filter(
                (e) => e.statusKeberangkatan === 'BELUM_BERANGKAT'
              ).length,
              totalSudahBerangkat: updatedEvents.filter(
                (e) => e.statusKeberangkatan === 'SUDAH_BERANGKAT'
              ).length,
              totalIzin: updatedEvents.filter((e) => e.statusKeberangkatan === 'IZIN').length,
              isEmptyPeriod: updatedEvents.length === 0,
            }
          : bahsuRes;

        setData(finalBahsuRes);
        if (anggotaRes?.anggota) {
          setAnggotaList(anggotaRes.anggota);
        }
        lastFetchRef.current = Date.now();
      } catch (err) {
        console.error('Fetch Bahsu client error:', err);
        if (!dataRef.current || showIndicator) {
          setError(
            err?.message ||
              'Gagal menyinkronkan jadwal & delegasi Bahtsul Masail dari Google Sheets.'
          );
        }
      } finally {
        if (showIndicator) setIsRefreshing(false);
      }
    },
    [activeYearId, links]
  );

  const handleManualRefresh = useCallback(() => {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
    });
    fetchBahsu(true);
  }, [router, fetchBahsu]);

  const handleRefresh = useCallback(
    (savedEvent = null) => {
      if (savedEvent && savedEvent.acara) {
        const derivedStatus =
          savedEvent.statusKeberangkatan ||
          parseStatusKeberangkatan(
            savedEvent.keterangan,
            savedEvent.no,
            savedEvent.tanggal,
            savedEvent.acara
          );

        const formattedEvent = {
          tahunAjaran: activeYearId,
          no: savedEvent.no ? String(savedEvent.no) : '',
          acara: savedEvent.acara,
          tanggal: savedEvent.tanggal,
          delegasi: Array.isArray(savedEvent.delegasi) ? savedEvent.delegasi : [],
          keterangan: savedEvent.keterangan || 'SUDAH',
          isBelumBerangkat: derivedStatus === 'BELUM_BERANGKAT',
          statusKeberangkatan: derivedStatus,
        };

        const saveKey = String(savedEvent.no || savedEvent.acara).toLowerCase();
        recentlySavedRef.current.set(saveKey, { event: formattedEvent, time: Date.now() });

        setData((prevData) => {
          const base = prevData || { events: [] };
          const currentEvents = [...(base.events || [])];
          const existingIdx = currentEvents.findIndex(
            (e) =>
              (savedEvent.targetId !== undefined && e.id === savedEvent.targetId) ||
              (savedEvent.targetNo && String(e.no) === String(savedEvent.targetNo)) ||
              (savedEvent.no && String(e.no) === String(savedEvent.no)) ||
              (savedEvent.oldAcara &&
                e.acara.toLowerCase() === savedEvent.oldAcara.toLowerCase()) ||
              (e.acara.toLowerCase() === savedEvent.acara.toLowerCase() &&
                (!savedEvent.tanggal || e.tanggal === savedEvent.tanggal))
          );

          formattedEvent.id =
            existingIdx !== -1 ? currentEvents[existingIdx].id : currentEvents.length + 1;
          if (!formattedEvent.no) {
            formattedEvent.no = String(
              existingIdx !== -1 ? currentEvents[existingIdx].no : currentEvents.length + 1
            );
          }

          if (existingIdx !== -1) {
            currentEvents[existingIdx] = formattedEvent;
          } else {
            currentEvents.push(formattedEvent);
          }

          return {
            ...base,
            events: currentEvents,
            totalAgenda: currentEvents.length,
            totalBelumBerangkat: currentEvents.filter(
              (e) => e.statusKeberangkatan === 'BELUM_BERANGKAT'
            ).length,
            totalSudahBerangkat: currentEvents.filter(
              (e) => e.statusKeberangkatan === 'SUDAH_BERANGKAT'
            ).length,
            totalIzin: currentEvents.filter((e) => e.statusKeberangkatan === 'IZIN').length,
            isEmptyPeriod: currentEvents.length === 0,
          };
        });
      }

      startTransition(() => {
        router.refresh();
      });
      fetchBahsu(false);
    },
    [router, fetchBahsu, activeYearId]
  );

  useBackgroundSync(fetchBahsu, { lastFetchRef });

  const spinning = isRefreshing || isPending;
  const isEmptyPeriod = Boolean(!isRefreshing && data && (!data.events || data.events.length === 0));

  return (
    <div className="space-y-6">
      {/* Indikator Periode Tahun Ajaran */}
      <AcademicYearBanner
        tahunAjaran={activeYearId}
        moduleLabel="WAKA III • Delegasi Bahtsul Masail"
        extraNote="Setiap agenda dan penambahan data baru disimpan terpisah per Tahun Ajaran"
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
            <span className="text-[#1D7A6F] font-bold">Pemberangkatan Bahsu</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#26332E] tracking-tight font-serif">
            Daftar Pemberangkatan &amp; Delegasi Bahtsul Masail
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6E66] mt-1">
            Jadwal kegiatan forum Bahtsul Masail se-Jawa Madura dan utusan delegasi santri LBM ({yearMeta.fullLabel})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {isLoaded && isAdmin && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1D7A6F] text-white hover:bg-[#165E55] text-xs sm:text-sm font-bold transition-all shadow-xs hover:shadow-md cursor-pointer"
              title={`Tambah Agenda Bahtsul Masail Baru untuk ${yearMeta.name}`}
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Agenda ({yearMeta.name})</span>
            </button>
          )}
          <button
            onClick={() => {
              if (typeof window !== 'undefined') window.print();
            }}
            disabled={!data || data?.events?.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#26332E] hover:bg-[#F7F5EF] hover:text-[#1D7A6F] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 shadow-xs cursor-pointer"
            title="Cetak Laporan Bahtsul Masail atau Simpan sebagai PDF"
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
            editUrl={links.bahsu.editUrl}
            title="Edit di Sheets"
            tahunAjaran={activeYearId}
            missingEnvVars={links.bahsu.missingEnvVars || []}
          />
        </div>
      </div>

      {/* Error state alert */}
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

      {/* Empty State informatif ketika periode baru belum memiliki agenda Bahsu */}
      {isEmptyPeriod && !error && (
        <PeriodEmptyState
          tahunAjaran={activeYearId}
          moduleName="Agenda & Delegasi Bahtsul Masail"
          isConfigured={Boolean(links.bahsu.isConfigured)}
          editUrl={links.bahsu.editUrl}
          missingEnvVars={links.bahsu.missingEnvVars || []}
          description={`Belum ada jadwal forum Bahtsul Masail pada ${yearMeta.fullLabel}. Data 47 forum Tahun Ajaran 2026–2027 tetap tersimpan aman dan tidak ikut tampil di periode ini.`}
          actionSlot={
            isLoaded && isAdmin ? (
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D7A6F] text-white hover:bg-[#155D54] text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Agenda Pertama ({yearMeta.name})</span>
              </button>
            ) : null
          }
        />
      )}

      {/* Konten Utama (tetap dirender untuk modal tambah/edit & ringkasan saat ada data) */}
      <BahsuTable
        events={data?.events || []}
        isLoading={isRefreshing || !data}
        error={error}
        title={data?.title}
        editUrl={links.bahsu.editUrl}
        tahunAjaran={activeYearId}
        hideTableWhenEmpty={isEmptyPeriod && !error}
        anggotaList={anggotaList}
        isAddModalOpen={Boolean(isLoaded && isAdmin && isAddModalOpen)}
        onCloseAddModal={() => setIsAddModalOpen(false)}
        onRefresh={handleRefresh}
      />
    </div>
  );
}
