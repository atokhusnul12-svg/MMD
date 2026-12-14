'use client';

import React, { useEffect } from 'react';
import {
  X,
  GraduationCap,
  Home,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  BookOpen,
  Users,
  Calendar,
  MapPin,
  Award,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  Layers,
  User,
} from 'lucide-react';
import { STATUS_COLORS } from '@/components/PieChart';

const USBU_BADGE_STYLE = {
  H: 'bg-[#E8F5F3] text-[#155D54] border-[#C8E3DC]',
  S: 'bg-[#EFF5F9] text-[#224A63] border-[#BFD5E7]',
  I: 'bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]',
  A: 'bg-[#FAF0ED] text-[#8A2F1B] border-[#E8BCB0]',
};

const USBU_LABEL = {
  H: 'Hadir',
  S: 'Sakit',
  I: 'Izin',
  A: 'Alpa',
};

export default function SantriProfileModal({ santri, yearMeta, onClose }) {
  useEffect(() => {
    if (!santri) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [santri, onClose]);

  if (!santri) return null;

  const initials = santri.nama
    ? santri.nama
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'S';

  const hasBio = Boolean(santri.biodata?.terdaftar);
  const bio = santri.biodata || {};
  const showOfficialFullName =
    Boolean(bio.namaLengkap) &&
    bio.namaLengkap.toLowerCase().replace(/[^a-z]/g, '') !==
      String(santri.nama || '').toLowerCase().replace(/[^a-z]/g, '') &&
    bio.namaLengkap.length > String(santri.nama || '').length;

  const hasWaka2 = Boolean(santri.waka2?.terdaftar && santri.waka2.programs?.length > 0);
  const hasLbm = Boolean(santri.lbm?.terdaftar);
  const bahtsuCount = santri.bahtsuList?.length || 0;
  const takzirCount = santri.waka1?.totalTakziran || 0;
  const lbmStatusStyle =
    (santri.lbm?.perkembangan && STATUS_COLORS[santri.lbm.perkembangan]) || {
      color: '#6E7C77',
      bgBadge: 'bg-[#F7F5EF]',
      textBadge: 'text-[#26332E]',
      border: 'border-[#DCE5E0]',
    };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto no-print">
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs cursor-pointer"
      />

      {/* Dialog Window */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="santri-profile-title"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-[#DCE5E0] overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        <div className="h-1.5 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#124B44] shrink-0" />

        {/* Header Profil Santri */}
        <div className="relative px-4 sm:px-6 py-5 bg-[#F7F5EF] border-b border-[#DCE5E0] shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil santri"
            title="Tutup (Esc)"
            className="absolute top-4 right-4 p-2 rounded-lg bg-white hover:bg-stone-100 text-[#5C6E66] hover:text-[#26332E] border border-[#DCE5E0] transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-start gap-3.5 sm:gap-4 pr-10">
            <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-xl bg-[#1D7A6F] text-[#C6A66B] flex items-center justify-center font-black text-lg sm:text-2xl font-serif border border-[#C6A66B]/40 shrink-0 shadow-xs">
              {initials}
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded bg-[#1D7A6F] text-white">
                  Angkatan {santri.angkatanLabel}
                </span>
                <span className="px-2 py-0.5 rounded bg-white text-[#26332E] border border-[#DCE5E0]">
                  {santri.kelasFull}
                </span>
                {santri.domisili && santri.domisili !== '-' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
                    <Home className="w-3 h-3" aria-hidden="true" />
                    {santri.domisili}
                  </span>
                )}
                {bio.kabKota && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF5F9] text-[#224A63] border border-[#BFD5E7]">
                    <MapPin className="w-3 h-3" aria-hidden="true" />
                    {bio.kabKota}
                  </span>
                )}
                {santri.isPromotedCohort && santri.asalAngkatanLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC]">
                    Naik dari {santri.asalAngkatanLabel} ({santri.asalPeriode})
                  </span>
                )}
              </div>

              <h2
                id="santri-profile-title"
                className="text-lg sm:text-2xl font-extrabold text-[#26332E] font-serif leading-tight break-words"
              >
                {santri.nama}
              </h2>

              {showOfficialFullName && (
                <p className="text-xs font-semibold text-[#155D54]">
                  Nama Lengkap (Sensus): <span className="font-bold">{bio.namaLengkap}</span>
                </p>
              )}

              <p className="text-xs text-[#5C6E66]">
                Biodata &amp; Riwayat Akademik Terpadu ({yearMeta?.fullLabel || santri.tahunAjaran})
              </p>
            </div>
          </div>

          {/* 4 Ringkasan Status Keanggotaan & Kedisiplinan */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
            <div
              className={`p-2.5 rounded-xl border text-xs ${
                hasWaka2
                  ? 'bg-[#E8F5F3]/80 border-[#C8E3DC] text-[#155D54]'
                  : 'bg-white border-[#DCE5E0] text-[#5C6E66]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                Tafaqquh / Mubahitsin
              </span>
              <span className="font-bold mt-0.5 block truncate">
                {hasWaka2 ? santri.waka2.programs.map((p) => p.programName).join(', ') : 'Tidak Terdaftar'}
              </span>
            </div>

            <div
              className={`p-2.5 rounded-xl border text-xs ${
                hasLbm
                  ? 'bg-[#EFF5F9] border-[#BFD5E7] text-[#224A63]'
                  : 'bg-white border-[#DCE5E0] text-[#5C6E66]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                Anggota LBM
              </span>
              <span className="font-bold mt-0.5 block truncate">
                {hasLbm ? `Terdaftar (${santri.lbm.memberId || 'LBM'})` : 'Tidak Terdaftar'}
              </span>
            </div>

            <div
              className={`p-2.5 rounded-xl border text-xs ${
                bahtsuCount > 0
                  ? 'bg-[#FAF3E6] border-[#E8D5A7] text-[#8C6D23]'
                  : 'bg-white border-[#DCE5E0] text-[#5C6E66]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                Bahtsul Masail
              </span>
              <span className="font-bold mt-0.5 block">
                {bahtsuCount > 0 ? `${bahtsuCount} Forum Didatangi` : 'Belum Tercatat'}
              </span>
            </div>

            <div
              className={`p-2.5 rounded-xl border text-xs ${
                takzirCount >= 3
                  ? 'bg-[#FAF0ED] border-[#E8BCB0] text-[#8A2F1B]'
                  : takzirCount > 0
                  ? 'bg-[#FDF4EB] border-[#F0D0B4] text-[#9A5212]'
                  : santri.waka1?.terdaftar
                  ? 'bg-[#E8F5F3]/80 border-[#C8E3DC] text-[#155D54]'
                  : 'bg-white border-[#DCE5E0] text-[#5C6E66]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                Takziran Musyawaroh
              </span>
              <span className="font-bold mt-0.5 block">
                {takzirCount > 0
                  ? `Pernah (${takzirCount} Bulan)`
                  : santri.waka1?.terdaftar
                  ? 'Bebas Takziran'
                  : 'Belum Ada Data'}
              </span>
            </div>
          </div>
        </div>

        {/* Isi Konten Scrollable */}
        <div
          data-lenis-prevent
          className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 bg-white"
        >
          {/* ============================================================== */}
          {/* 0. BIODATA LENGKAP SANTRI (EMIS / SENSUS PUTRA)                */}
          {/* ============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE5E0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26332E] flex items-center gap-2">
                <User className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
                <span>Biodata Santri</span>
              </h3>
              {hasBio ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC]">
                  {bio.sumber === 'lbm' ? 'Data LBM' : 'Data Sensus Putra'}
                </span>
              ) : (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0]">
                  Belum Lengkap
                </span>
              )}
            </div>

            {!hasBio ? (
              <p className="text-xs text-[#5C6E66] bg-[#F7F5EF]/60 border border-dashed border-[#DCE5E0] rounded-xl p-3.5">
                Biodata lengkap (TTL, Nama Orang Tua, dan Alamat) belum tercatat pada data EMIS/Sensus untuk santri ini.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F7F5EF]/70 border border-[#DCE5E0] flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#1D7A6F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                      Tempat, Tanggal Lahir
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#26332E] mt-0.5">
                      {bio.ttl || 'Belum tercatat'}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#F7F5EF]/70 border border-[#DCE5E0] flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-[#1D7A6F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                      Nama Orang Tua
                    </p>
                    {bio.namaAyah || bio.namaIbu ? (
                      <div className="text-xs sm:text-sm font-semibold text-[#26332E] space-y-0.5">
                        {bio.namaAyah && (
                          <p>
                            <span className="text-[11px] font-normal text-[#5C6E66]">Ayah: </span>
                            {bio.namaAyah}
                          </p>
                        )}
                        {bio.namaIbu && (
                          <p>
                            <span className="text-[11px] font-normal text-[#5C6E66]">Ibu: </span>
                            {bio.namaIbu}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm font-semibold text-[#26332E]">
                        {bio.orangTua || 'Belum tercatat'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#F7F5EF]/70 border border-[#DCE5E0] flex items-start gap-2.5 sm:col-span-2">
                  <MapPin className="w-4 h-4 text-[#1D7A6F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                      Alamat Asal Lengkap
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#26332E] mt-0.5 leading-relaxed">
                      {bio.alamatLengkap || 'Belum tercatat'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ============================================================== */}
          {/* 1. RIWAYAT MUSYAWAROH & TAKZIRAN (WAKA I)                      */}
          {/* ============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE5E0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26332E] flex items-center gap-2">
                {takzirCount > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[#8A2F1B]" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
                )}
                <span>Riwayat Musyawaroh &amp; Takziran (WAKA I)</span>
              </h3>

              {santri.waka1?.terdaftar ? (
                takzirCount >= 3 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF0ED] text-[#8A2F1B] border border-[#E8BCB0]">
                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                    Perhatian Khusus ({takzirCount} Bulan)
                  </span>
                ) : takzirCount > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FDF4EB] text-[#9A5212] border border-[#F0D0B4]">
                    Pernah Kena Takziran ({takzirCount} Bulan)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC]">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Bebas Takziran (Tertib)
                  </span>
                )
              ) : (
                <span className="text-[11px] text-[#5C6E66] italic">
                  Tidak ada catatan WAKA I
                </span>
              )}
            </div>

            {!santri.waka1?.terdaftar ? (
              <p className="text-xs text-[#5C6E66] bg-[#F7F5EF]/60 border border-dashed border-[#DCE5E0] rounded-xl p-3.5">
                {santri.isPromotedCohort
                  ? `Santri ini naik tingkat dari ${santri.asalKelasFull || santri.asalAngkatanLabel} (${santri.asalPeriode}). Catatan takziran musyawaroh periode ${yearMeta?.label || ''} dimulai bersih dan akan terisi otomatis ketika data WAKA I periode baru mulai diinput.`
                  : 'Santri ini tercatat pada data WAKA II / LBM namun tidak ditemukan pada daftar induk WAKA I periode ini.'}
              </p>
            ) : takzirCount === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#E8F5F3]/55 border border-[#C8E3DC] flex items-center gap-3 text-xs sm:text-sm text-[#155D54]">
                <CheckCircle2 className="w-5 h-5 text-[#1D7A6F] shrink-0" aria-hidden="true" />
                <span>
                  Santri ini <strong>tidak pernah terkena takziran musyawaroh</strong> pada seluruh bulan yang terdata.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {santri.waka1.riwayatTakziran.map((item) => (
                  <div
                    key={item.monthId}
                    className="p-3 rounded-xl bg-[#FAF0ED]/65 border border-[#E8BCB0] flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#8A2F1B]">
                        Bulan {item.monthName}
                      </p>
                      {item.detail ? (
                        <p className="text-[11px] text-[#5C6E66] mt-0.5">
                          Abstain: <strong className="text-[#8A2F1B]">{item.detail.abstain ?? '-'}</strong>
                          {' • '}Hadir: <strong>{item.detail.kehadiran ?? '-'}</strong>
                          {item.detail.hari ? ` / ${item.detail.hari} hari` : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#5C6E66] mt-0.5">
                          Tercatat terkena takziran musyawaroh
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#8A2F1B] text-white shrink-0">
                      Takzir
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ============================================================== */}
          {/* 2. PRESENSI TAFAQQUH / TARBIYATUL MUBAHITSIN (WAKA II)         */}
          {/* ============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE5E0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26332E] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
                <span>Keanggotaan &amp; Presensi Tafaqquh / Tarbiyatul Mubahitsin (WAKA II)</span>
              </h3>
              {hasWaka2 ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC]">
                  Terdaftar
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0]">
                  <XCircle className="w-3 h-3" aria-hidden="true" />
                  Belum Terdaftar
                </span>
              )}
            </div>

            {!hasWaka2 ? (
              <p className="text-xs text-[#5C6E66] bg-[#F7F5EF]/60 border border-dashed border-[#DCE5E0] rounded-xl p-3.5">
                Santri ini tidak terdaftar sebagai peserta program Tafaqquh Aliyah, Tafaqquh Tsanawiyah, maupun Tarbiyatul Mubahitsin pada periode ini.
              </p>
            ) : (
              <div className="space-y-4">
                {santri.waka2.programs.map((prog) => (
                  <div
                    key={prog.programId}
                    className="rounded-xl border border-[#DCE5E0] overflow-hidden bg-[#F7F5EF]/35"
                  >
                    {/* Header Program + Statistik Keseluruhan */}
                    <div className="p-3.5 bg-[#F7F5EF] border-b border-[#DCE5E0] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#26332E] font-serif flex items-center gap-1.5">
                          <GraduationCap className="w-4 h-4 text-[#1D7A6F]" aria-hidden="true" />
                          <span>{prog.programName}</span>
                        </p>
                        <p className="text-[11px] text-[#5C6E66]">
                          Kelas Program: <strong>{prog.kelasProgram}</strong> • Total Pertemuan: <strong>{prog.overall?.totalPertemuanValid || 0}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                        <span className="px-2.5 py-1 rounded-lg bg-[#1D7A6F] text-white font-bold">
                          Hadir {prog.overall?.persenHadirText || '0%'}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#E8F5F3] text-[#155D54] border border-[#C8E3DC] font-semibold">
                          H:{prog.overall?.totalHadir || 0}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#EFF5F9] text-[#224A63] border border-[#BFD5E7] font-semibold">
                          S:{prog.overall?.totalSakit || 0}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7] font-semibold">
                          I:{prog.overall?.totalIzin || 0}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#FAF0ED] text-[#8A2F1B] border border-[#E8BCB0] font-semibold">
                          A:{prog.overall?.totalAlpa || 0}
                        </span>
                      </div>
                    </div>

                    {/* Rincian Presensi per Bulan & Usbu' 1-4 */}
                    {prog.monthly.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-white border-b border-[#DCE5E0] text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                              <th className="py-2 px-3">Bulan</th>
                              <th className="py-2 px-2 text-center">U-1</th>
                              <th className="py-2 px-2 text-center">U-2</th>
                              <th className="py-2 px-2 text-center">U-3</th>
                              <th className="py-2 px-2 text-center">U-4</th>
                              <th className="py-2 px-3 text-right">% Hadir</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#DCE5E0]/60 bg-white">
                            {prog.monthly.map((mo) => (
                              <tr key={mo.monthId} className="hover:bg-[#F7F5EF]/50">
                                <td className="py-2 px-3 font-semibold text-[#26332E]">
                                  {mo.monthName}
                                </td>
                                {[0, 1, 2, 3].map((uIdx) => {
                                  const code = mo.usbuCodes?.[uIdx] || '';
                                  const cls =
                                    USBU_BADGE_STYLE[code] ||
                                    'bg-stone-50 text-[#5C6E66] border-stone-200';
                                  return (
                                    <td key={uIdx} className="py-2 px-1.5 text-center">
                                      <span
                                        title={USBU_LABEL[code] || 'Belum diisi'}
                                        className={`inline-flex items-center justify-center w-6 h-6 rounded font-mono font-bold text-[11px] border ${cls}`}
                                      >
                                        {code || '–'}
                                      </span>
                                    </td>
                                  );
                                })}
                                <td className="py-2 px-3 text-right font-mono font-bold text-[#1D7A6F]">
                                  {mo.persenHadirText}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="p-3 text-xs text-[#5C6E66] italic">
                        Belum ada rincian presensi bulanan tercatat.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ============================================================== */}
          {/* 3. ANGGOTA LAJNAH BAHTSUL MASAIL (LBM) & BIODATA (WAKA III)    */}
          {/* ============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE5E0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26332E] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#224A63]" aria-hidden="true" />
                <span>Status Anggota Lajnah Bahtsul Masail (LBM)</span>
              </h3>
              {hasLbm ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${lbmStatusStyle.bgBadge} ${lbmStatusStyle.textBadge} ${lbmStatusStyle.border}`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: lbmStatusStyle.color }}
                  />
                  {santri.lbm.perkembangan}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F7F5EF] text-[#5C6E66] border border-[#DCE5E0]">
                  <XCircle className="w-3 h-3" aria-hidden="true" />
                  Bukan Anggota LBM
                </span>
              )}
            </div>

            {!hasLbm ? (
              <p className="text-xs text-[#5C6E66] bg-[#F7F5EF]/60 border border-dashed border-[#DCE5E0] rounded-xl p-3.5">
                Santri ini belum terdaftar sebagai anggota resmi Lajnah Bahtsul Masail (LBM) WAKA III.
              </p>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#EFF5F9]/60 border border-[#BFD5E7] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
                    Keanggotaan Resmi LBM WAKA III
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#224A63]">
                    Terdaftar sebagai Anggota Lajnah Bahtsul Masail
                    {santri.lbm.memberId ? ` (${santri.lbm.memberId})` : ''}
                  </p>
                </div>
                <div className="text-xs text-[#5C6E66]">
                  Status Evaluasi:{' '}
                  <strong className="text-[#26332E]">{santri.lbm.perkembangan}</strong>
                </div>
              </div>
            )}
          </section>

          {/* ============================================================== */}
          {/* 4. DAFTAR BAHTSUL MASAIL YANG PERNAH DIDATANGI                 */}
          {/* ============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DCE5E0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#26332E] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#8C6D23]" aria-hidden="true" />
                <span>Bahtsul Masail yang Pernah Didatangi</span>
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-full bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
                <Award className="w-3 h-3 text-[#C6A66B]" aria-hidden="true" />
                {bahtsuCount} Forum
              </span>
            </div>

            {bahtsuCount === 0 ? (
              <p className="text-xs text-[#5C6E66] bg-[#F7F5EF]/60 border border-dashed border-[#DCE5E0] rounded-xl p-3.5">
                Belum ada catatan delegasi forum Bahtsul Masail yang pernah diikuti oleh santri ini pada periode aktif.
              </p>
            ) : (
              <div className="space-y-2">
                {santri.bahtsuList.map((bm, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white border border-[#DCE5E0] flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-md bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7] font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-[#26332E] leading-relaxed">
                        {bm.title}
                      </p>
                      {bm.tanggal && (
                        <p className="text-[11px] text-[#5C6E66] mt-0.5">
                          Tanggal: {bm.tanggal}
                        </p>
                      )}
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-[#1D7A6F] shrink-0 mt-0.5" aria-hidden="true" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer Modal */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F7F5EF] border-t border-[#DCE5E0] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#5C6E66] truncate">
            Data terpadu dari WAKA I, WAKA II &amp; WAKA III (LBM)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#1D7A6F] hover:bg-[#155D54] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#1D7A6F]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
