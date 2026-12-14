'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserPlus,
  UserPen,
  Home,
  GraduationCap,
  Calendar,
  Users,
  MapPin,
  Activity,
  Loader2,
  Save,
  AlertCircle,
  Hash,
} from 'lucide-react';
import { STATUS_COLORS } from './PieChart';

const DEFAULT_KELAS_OPTIONS = [
  '3 ALIYAH',
  '2 Aliyah',
  '1 ALIYAH',
  '3 Tsanawiyah',
  '2 Tsanawiyah',
  '1 Tsanawiyah',
];

const DEFAULT_DOMISILI_OPTIONS = ['PPDS', 'PPDQ', 'PPDH', 'PPMHS', 'PPDR'];

const DEFAULT_STATUS_OPTIONS = [
  'SENIOR - SANGAT BAIK',
  'JUNIOR - SANGAT BAIK',
  'ADAPTASI TOTAL',
  'SENIOR - KURANG BAIK',
  'DALAM MASA REPARASI',
  'TERANCAM KELUAR',
];

function cleanInitialField(val) {
  if (!val || val === '-') return '';
  return String(val);
}

export default function AnggotaAdminModal({
  mode = 'create', // 'create' | 'edit'
  targetMember = null,
  tahunAjaran,
  existingMembers = [],
  onClose,
  onSuccess,
}) {
  const isEdit = mode === 'edit' && Boolean(targetMember);

  const [nama, setNama] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.nama) : ''
  );
  const [memberId, setMemberId] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.id) : ''
  );
  const [kelas, setKelas] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.kelas) : '1 ALIYAH'
  );
  const [domisili, setDomisili] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.domisili) : 'PPDS'
  );
  const [perkembangan, setPerkembangan] = useState(() =>
    isEdit
      ? cleanInitialField(targetMember?.perkembangan) || 'ADAPTASI TOTAL'
      : 'ADAPTASI TOTAL'
  );
  const [ttl, setTtl] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.ttl) : ''
  );
  const [ayahIbu, setAyahIbu] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.ayahIbu) : ''
  );
  const [alamat, setAlamat] = useState(() =>
    isEdit ? cleanInitialField(targetMember?.alamat) : ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Saran ID otomatis saat tambah baru
  const suggestedNextId = useMemo(() => {
    let maxNum = 0;
    for (const m of existingMembers) {
      const match = String(m?.id || '').match(/(\d+)/);
      const n = match ? parseInt(match[1], 10) : Number(m?.noOriginal) || 0;
      if (n > maxNum) maxNum = n;
    }
    return `LBM-${String(maxNum + 1).padStart(3, '0')}`;
  }, [existingMembers]);

  // Daftar opsi kelas & domisili (gabungan default + nilai unik dari data)
  const kelasSuggestions = useMemo(() => {
    const set = new Set(DEFAULT_KELAS_OPTIONS);
    existingMembers.forEach((m) => {
      if (m?.kelas && m.kelas !== '-') set.add(m.kelas);
    });
    return Array.from(set);
  }, [existingMembers]);

  const domisiliSuggestions = useMemo(() => {
    const set = new Set(DEFAULT_DOMISILI_OPTIONS);
    existingMembers.forEach((m) => {
      if (m?.domisili && m.domisili !== '-') set.add(m.domisili);
    });
    return Array.from(set);
  }, [existingMembers]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [submitting, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedNama = nama.trim();
    if (!trimmedNama) {
      setError('Nama lengkap santri wajib diisi.');
      return;
    }
    if (!domisili.trim()) {
      setError('Domisili santri di pesantren wajib diisi (mis. PPDS, PPDQ, dll.).');
      return;
    }
    if (!perkembangan.trim()) {
      setError('Status perkembangan santri wajib dipilih.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'anggota_lbm_upsert',
          mode: isEdit ? 'edit' : 'create',
          tahunAjaran,
          memberKey: isEdit ? targetMember?.memberKey || targetMember?.id : undefined,
          memberId: memberId.trim() || undefined,
          nama: trimmedNama,
          kelas: kelas.trim() || '-',
          domisili: domisili.trim(),
          perkembangan: perkembangan.trim(),
          ttl: ttl.trim() || '-',
          ayahIbu: ayahIbu.trim() || '-',
          alamat: alamat.trim() || '-',
        }),
      });

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Gagal menyimpan data santri Anggota LBM.');
        return;
      }

      if (onSuccess) {
        onSuccess(json.data, json.message);
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Terjadi gangguan jaringan saat menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto no-print">
      <div
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="anggota-admin-modal-title"
        className="relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#DCE5E0] overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        <div className="h-1 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#1D7A6F] shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 bg-[#F7F5EF] border-b border-[#DCE5E0] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1D7A6F] text-white flex items-center justify-center shrink-0 shadow-xs">
              {isEdit ? <UserPen className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2
                id="anggota-admin-modal-title"
                className="text-base sm:text-lg font-bold text-[#26332E] font-serif truncate"
              >
                {isEdit ? 'Edit Data Santri Anggota LBM' : 'Tambah Santri Anggota LBM'}
              </h2>
              <p className="text-xs text-[#5C6E66] truncate">
                {isEdit
                  ? `Memperbarui profil & status perkembangan ${targetMember?.nama}`
                  : 'Lengkapi biodata, domisili pesantren, dan status perkembangan santri'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !submitting && onClose()}
            disabled={submitting}
            className="p-2 rounded-lg bg-white hover:bg-stone-100 text-[#5C6E66] hover:text-[#26332E] border border-[#DCE5E0] transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Tutup form"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 space-y-5 overflow-y-auto flex-1">
            {error && (
              <div className="p-3 rounded-xl bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] text-xs sm:text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Seksi 1: Identitas & Kelas */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#1D7A6F] flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#C6A66B]" />
                Identitas Santri &amp; Pendidikan
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Nama Lengkap Santri <span className="text-[#A8382B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzi Al-Mubarok"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    ID Anggota
                  </label>
                  <div className="relative">
                    <Hash className="w-3.5 h-3.5 text-[#5C6E66] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberId}
                      onChange={(e) => setMemberId(e.target.value.toUpperCase())}
                      readOnly={isEdit}
                      placeholder={suggestedNextId}
                      className={`w-full pl-8 pr-3 py-2 rounded-lg border border-[#DCE5E0] text-sm font-mono text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] ${
                        isEdit ? 'bg-[#F7F5EF] text-[#5C6E66] cursor-not-allowed' : 'bg-white'
                      }`}
                    />
                  </div>
                  {!isEdit && (
                    <p className="text-[10px] text-[#5C6E66] mt-0.5">
                      Kosongkan untuk otomatis: <span className="font-mono font-semibold">{suggestedNextId}</span>
                    </p>
                  )}
                </div>

                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Kelas Madrasah <span className="text-[#A8382B]">*</span>
                  </label>
                  <input
                    type="text"
                    list="anggota-lbm-kelas-options"
                    required
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder="Pilih atau ketik kelas (mis. 2 Aliyah)"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20"
                  />
                  <datalist id="anggota-lbm-kelas-options">
                    {kelasSuggestions.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-6">
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Domisili di Pesantren <span className="text-[#A8382B]">*</span>
                  </label>
                  <div className="relative">
                    <Home className="w-4 h-4 text-[#1D7A6F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      list="anggota-lbm-domisili-options"
                      required
                      value={domisili}
                      onChange={(e) => setDomisili(e.target.value)}
                      placeholder="Contoh: PPDS, PPDQ, PPDH..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20"
                    />
                    <datalist id="anggota-lbm-domisili-options">
                      {domisiliSuggestions.map((d) => (
                        <option key={d} value={d} />
                      ))}
                    </datalist>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {domisiliSuggestions.slice(0, 6).map((d) => {
                      const active = domisili.trim().toUpperCase() === d.toUpperCase();
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDomisili(d)}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1D7A6F] text-white border-[#1D7A6F]'
                              : 'bg-[#F7F5EF] text-[#5C6E66] border-[#DCE5E0] hover:border-[#1D7A6F] hover:text-[#1D7A6F]'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Seksi 2: Status Perkembangan */}
            <div className="space-y-2.5 pt-2 border-t border-[#DCE5E0]/70">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#1D7A6F] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#C6A66B]" />
                Status Perkembangan Evaluasi <span className="text-[#A8382B]">*</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEFAULT_STATUS_OPTIONS.map((statusOpt) => {
                  const styling = STATUS_COLORS[statusOpt] || {
                    color: '#6E7C77',
                    bgBadge: 'bg-[#F7F5EF]',
                    textBadge: 'text-[#26332E]',
                    border: 'border-[#DCE5E0]',
                  };
                  const isSelected = perkembangan === statusOpt;
                  return (
                    <button
                      key={statusOpt}
                      type="button"
                      onClick={() => setPerkembangan(statusOpt)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? `${styling.bgBadge} ${styling.textBadge} ${styling.border} ring-2 ring-[#1D7A6F]/30 font-bold shadow-xs`
                          : 'bg-white border-[#DCE5E0] text-[#26332E] hover:bg-[#F7F5EF]/60 font-medium'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: styling.color }}
                      />
                      <span className="text-xs leading-tight">{statusOpt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seksi 3: Data Pribadi Santri */}
            <div className="space-y-3 pt-2 border-t border-[#DCE5E0]/70">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#1D7A6F] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#C6A66B]" />
                Data Biodata Santri
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Tempat, Tanggal Lahir (TTL)
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#5C6E66] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ttl}
                      onChange={(e) => setTtl(e.target.value)}
                      placeholder="Contoh: Kediri, 03 Maret 2006"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Nama Orang Tua (Ayah / Ibu)
                  </label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-[#5C6E66] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ayahIbu}
                      onChange={(e) => setAyahIbu(e.target.value)}
                      placeholder="Contoh: Nur Rofiq, Muwassi'ah"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#26332E] mb-1">
                    Alamat Asal Lengkap
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#5C6E66] absolute left-3 top-2.5" />
                    <textarea
                      rows={2}
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Contoh: Dsn. Sumbersari, Ds. Kencong, Kec. Kepung, Kab. Kediri"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCE5E0] text-sm text-[#26332E] bg-white focus:outline-hidden focus:border-[#1D7A6F] focus:ring-1 focus:ring-[#1D7A6F]/20 resize-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-5 py-3.5 bg-[#F7F5EF] border-t border-[#DCE5E0] flex items-center justify-between gap-3 shrink-0">
            <p className="text-[11px] text-[#5C6E66] hidden sm:block">
              Distribusi grafik &amp; total santri LBM akan terbarui otomatis setelah disimpan.
            </p>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => !submitting && onClose()}
                disabled={submitting}
                className="px-4 py-2 rounded-lg border border-[#DCE5E0] bg-white text-[#5C6E66] hover:bg-stone-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D7A6F] hover:bg-[#155D54] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>{isEdit ? 'Simpan Perubahan' : 'Simpan Santri Baru'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
