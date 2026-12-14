'use client';

import React, { useState, useCallback, useRef, useEffect, useTransition, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getDataLinksForYear } from '@/lib/dataLinks';
import { getAnggotaData, getBahsuData } from '@/lib/fetchCSV';
import { DEFAULT_ACADEMIC_YEAR_ID, getAcademicYear } from '@/lib/academicYears';
import AnggotaTable from '@/components/AnggotaTable';
import AnggotaAdminModal from '@/components/AnggotaAdminModal';
import AdminButton from '@/components/AdminButton';
import PrintExportMenu from '@/components/PrintExportMenu';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useAuth } from '@/lib/auth';
import {
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  Info,
  UserPlus,
  CheckCircle2,
  X,
} from 'lucide-react';

const SYNC_INTERVAL_MS = 180_000;
const REFOCUS_COOLDOWN_MS = 60_000;

export default function AnggotaClient({
  tahunAjaran,
  initialData,
  serverError = null,
}) {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { academicYearId, withYear } = useAcademicYear();
  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const links = useMemo(() => getDataLinksForYear(activeYearId), [activeYearId]);
  const [isPending, startTransition] = useTransition();

  const [data, setData] = useState(initialData || null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(serverError || null);
  const [adminModal, setAdminModal] = useState({ open: false, mode: 'create', member: null });
  const [deletingKey, setDeletingKey] = useState('');
  const [toast, setToast] = useState(null);
  const lastFetchRef = useRef(0);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 6000);
  }, []);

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

  const handleMutationSuccess = useCallback(
    (updatedData, message) => {
      if (updatedData) {
        setData(updatedData);
        lastFetchRef.current = Date.now();
      }
      if (message) showToast('success', message);
      startTransition(() => {
        router.refresh();
      });
    },
    [router, showToast]
  );

  const handleOpenAdd = useCallback(() => {
    setAdminModal({ open: true, mode: 'create', member: null });
  }, []);

  const handleOpenEdit = useCallback((member) => {
    setAdminModal({ open: true, mode: 'edit', member });
  }, []);

  const handleDeleteMember = useCallback(
    async (member) => {
      if (!isAdmin || !member) return;
      const confirmed = window.confirm(
        `Hapus santri "${member.nama}" (${member.kelas || '-'} • ${member.domisili || '-'}) dari daftar Anggota LBM?\n\nJumlah total & grafik distribusi status perkembangan akan diperbarui otomatis.`
      );
      if (!confirmed) return;

      const key = member.memberKey || member.id || member.nama;
      setDeletingKey(key);
      try {
        const res = await fetch('/api/waka-mutations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            action: 'anggota_lbm_delete',
            tahunAjaran: activeYearId,
            memberKey: member.memberKey || member.id,
            memberId: member.id,
            nama: member.nama,
            kelas: member.kelas,
            domisili: member.domisili,
            perkembangan: member.perkembangan,
            ttl: member.ttl,
            alamat: member.alamat,
            ayahIbu: member.ayahIbu,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.success) {
          showToast('error', json?.error || 'Gagal menghapus santri Anggota LBM.');
          return;
        }
        handleMutationSuccess(json.data, json.message);
      } catch (err) {
        showToast('error', err?.message || 'Terjadi gangguan saat menghapus santri.');
      } finally {
        setDeletingKey('');
      }
    },
    [isAdmin, activeYearId, showToast, handleMutationSuccess]
  );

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
            Master biodata santri Lajnah Bahtsul Masail (LBM) dengan riwayat delegasi periode {yearMeta.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 no-print">
          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1D7A6F] hover:bg-[#155D54] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Santri</span>
            </button>
          )}
          <PrintExportMenu
            label="Cetak / Simpan"
            disabled={!data || data?.anggota?.length === 0}
            documentId="print-doc-anggota"
            fileName={`Data_Anggota_LBM_${activeYearId}`}
            documentTitle={`Data Anggota LBM (${activeYearId})`}
          />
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

      {/* Notifikasi Toast Hasil Simpan / Hapus */}
      {toast && (
        <div
          className={`rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm border shadow-xs no-print ${
            toast.type === 'error'
              ? 'bg-[#FAF0ED] border-[#E8BCB0] text-[#8A2F1B]'
              : 'bg-[#E8F5F3] border-[#C8E3DC] text-[#155D54]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1D7A6F]" />
            )}
            <span className="font-medium">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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
      <div data-gsap="reveal">
        <AnggotaTable
          anggota={data?.anggota || []}
          editUrl={links.anggota.editUrl}
          tahunAjaran={activeYearId}
          onRefresh={() => fetchAnggota(false)}
          onEditMember={handleOpenEdit}
          onDeleteMember={handleDeleteMember}
          deletingKey={deletingKey}
        />
      </div>

      {/* Modal Tambah / Edit Santri Anggota LBM (Khusus Admin) */}
      {isAdmin && adminModal.open && (
        <AnggotaAdminModal
          key={`${adminModal.mode}-${adminModal.member?.memberKey || adminModal.member?.id || 'new'}`}
          mode={adminModal.mode}
          targetMember={adminModal.member}
          tahunAjaran={activeYearId}
          existingMembers={data?.anggota || []}
          onClose={() => setAdminModal({ open: false, mode: 'create', member: null })}
          onSuccess={handleMutationSuccess}
        />
      )}
    </div>
  );
}
