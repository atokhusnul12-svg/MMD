'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  UserPlus,
  ClipboardCheck,
  CalendarPlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
} from 'lucide-react';

const STATUS_OPTIONS = [
  { code: '', label: '—', activeClass: 'bg-stone-100 text-[#5C6E66] border-stone-300' },
  { code: 'H', label: 'H', activeClass: 'bg-[#1D7A6F] text-white border-[#1D7A6F]' },
  { code: 'S', label: 'S', activeClass: 'bg-[#2D6A9F] text-white border-[#2D6A9F]' },
  { code: 'I', label: 'I', activeClass: 'bg-[#8C6D23] text-white border-[#8C6D23]' },
  { code: 'A', label: 'A', activeClass: 'bg-[#8A2F1B] text-white border-[#8A2F1B]' },
];

const PRESET_WAKA2_MONTHS = [
  'Jumadal Ula',
  'Jumadal Akhir',
  'Rajab',
  "Sya'ban",
  'Ramadhan',
  'Syawal',
];

function calcRowPercent(row, pertemuan = 4) {
  const codes = [row.u1, row.u2, row.u3, row.u4];
  const h = codes.filter((c) => c === 'H').length;
  const recorded = codes.filter((c) => ['H', 'S', 'I', 'A'].includes(c)).length;
  if (recorded === 0) return '—';
  const denom = Math.max(Number(pertemuan) || 4, recorded);
  return `${Math.round((h / denom) * 1000) / 10}%`;
}

export default function Waka2AdminModal({
  isOpen,
  mode = 'bulk_presensi', // 'bulk_presensi' | 'single_presensi' | 'add_student'
  targetMember = null,
  tahunAjaran,
  program,
  members = [],
  availableMonths = [],
  classes = [],
  domisiliList = [],
  onClose,
  onSuccess,
}) {
  const [activeMode, setActiveMode] = useState(mode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form Tambah Santri
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [domisili, setDomisili] = useState('PPDS');

  // Pilihan Bulan untuk Presensi
  const defaultMonthId =
    availableMonths[availableMonths.length - 1]?.id || '';
  const [selectedMonthId, setSelectedMonthId] = useState(defaultMonthId);
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [draftBulk, setDraftBulk] = useState({}); // studentKey -> { u1, u2, u3, u4, pertemuanCount }

  // Tambah Bulan Baru inline
  const [showAddMonth, setShowAddMonth] = useState(false);
  const [newMonthName, setNewMonthName] = useState('');
  const [newMonthPertemuan, setNewMonthPertemuan] = useState(4);
  const [addingMonth, setAddingMonth] = useState(false);

  // Edit 1 Santri (diinisialisasi langsung saat modal ter-mount)
  const [singleDraft, setSingleDraft] = useState(() => {
    if (mode === 'single_presensi' && targetMember && defaultMonthId) {
      const rec = targetMember.monthlyRecords?.[defaultMonthId];
      const u = rec?.usbu || [];
      return {
        u1: u[0]?.status || '',
        u2: u[1]?.status || '',
        u3: u[2]?.status || '',
        u4: u[3]?.status || '',
        pertemuanCount: rec?.pertemuanCount || 4,
      };
    }
    return { u1: '', u2: '', u3: '', u4: '', pertemuanCount: 4 };
  });

  const selectedMonthObj = useMemo(
    () => availableMonths.find((m) => m.id === selectedMonthId) || availableMonths[0] || null,
    [availableMonths, selectedMonthId]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  const handleSelectSingleMonth = (monthId) => {
    setSelectedMonthId(monthId);
    if (targetMember) {
      const rec = targetMember.monthlyRecords?.[monthId];
      const u = rec?.usbu || [];
      setSingleDraft({
        u1: u[0]?.status || '',
        u2: u[1]?.status || '',
        u3: u[2]?.status || '',
        u4: u[3]?.status || '',
        pertemuanCount: rec?.pertemuanCount || 4,
      });
    }
  };

  const filteredMembers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return members.filter((m) => {
      if (filterKelas !== 'ALL' && m.kelas !== filterKelas) return false;
      if (q) {
        return (
          m.nama.toLowerCase().includes(q) ||
          m.kelas.toLowerCase().includes(q) ||
          m.domisili.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [members, search, filterKelas]);

  const bulkDirtyCount = Object.keys(draftBulk).length;

  const availablePresets = useMemo(
    () =>
      PRESET_WAKA2_MONTHS.filter(
        (name) =>
          !availableMonths.some(
            (m) => m.name.toLowerCase().includes(name.toLowerCase())
          )
      ),
    [availableMonths]
  );

  if (!isOpen) return null;

  const getBulkRow = (member) => {
    if (draftBulk[member.studentKey]) return draftBulk[member.studentKey];
    const rec = member.monthlyRecords?.[selectedMonthId];
    const u = rec?.usbu || [];
    return {
      u1: u[0]?.status || '',
      u2: u[1]?.status || '',
      u3: u[2]?.status || '',
      u4: u[3]?.status || '',
      pertemuanCount: rec?.pertemuanCount || selectedMonthObj?.pertemuanCount || 4,
    };
  };

  const updateBulkRow = (member, patch) => {
    const cur = getBulkRow(member);
    setDraftBulk((prev) => ({
      ...prev,
      [member.studentKey]: { ...cur, ...patch },
    }));
  };

  const handleMarkAllUsbuHadir = (usbuField) => {
    setDraftBulk((prev) => {
      const next = { ...prev };
      for (const m of filteredMembers) {
        const cur = next[m.studentKey] || getBulkRow(m);
        next[m.studentKey] = { ...cur, [usbuField]: 'H' };
      }
      return next;
    });
  };

  const handleAddMonth = async (presetName = null) => {
    const monthName = (presetName || newMonthName).trim();
    if (!monthName) {
      setError('Nama bulan baru wajib diisi.');
      return;
    }

    setAddingMonth(true);
    setError('');
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka2_add_month',
          tahunAjaran,
          programId: program.id,
          monthName,
          pertemuanCount: Number(newMonthPertemuan) || 4,
          sortOrder: availableMonths.length + 10,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menambah bulan.');
      }
      if (json.monthId) setSelectedMonthId(json.monthId);
      setNewMonthName('');
      setShowAddMonth(false);
      setSuccessMsg(json.message);
      if (onSuccess && json.data) onSuccess(json.data);
    } catch (err) {
      setError(err?.message || 'Gagal menambahkan bulan baru.');
    } finally {
      setAddingMonth(false);
    }
  };

  const handleSaveBulkPresensi = async () => {
    if (!selectedMonthObj) {
      setError('Pilih atau tambahkan bulan terlebih dahulu sebelum menyimpan presensi.');
      return;
    }
    if (bulkDirtyCount === 0) {
      setError('Belum ada perubahan presensi untuk disimpan.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const entries = Object.entries(draftBulk).map(([studentKey, val]) => ({
        studentKey,
        monthId: selectedMonthObj.id,
        monthName: selectedMonthObj.name,
        u1: val.u1 || '',
        u2: val.u2 || '',
        u3: val.u3 || '',
        u4: val.u4 || '',
        pertemuanCount: Number(val.pertemuanCount) || 4,
      }));

      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka2_update_presensi',
          tahunAjaran,
          programId: program.id,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menyimpan presensi.');
      }

      setDraftBulk({});
      if (onSuccess && json.data) onSuccess(json.data, json.message);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan presensi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSinglePresensi = async (e) => {
    e.preventDefault();
    if (!targetMember || !selectedMonthObj) {
      setError('Pilih atau tambahkan bulan terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka2_update_presensi',
          tahunAjaran,
          programId: program.id,
          entries: [
            {
              studentKey: targetMember.studentKey,
              monthId: selectedMonthObj.id,
              monthName: selectedMonthObj.name,
              u1: singleDraft.u1 || '',
              u2: singleDraft.u2 || '',
              u3: singleDraft.u3 || '',
              u4: singleDraft.u4 || '',
              pertemuanCount: Number(singleDraft.pertemuanCount) || 4,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menyimpan presensi santri.');
      }

      if (onSuccess && json.data) onSuccess(json.data, json.message);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan presensi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!nama.trim()) {
      setError('Nama lengkap santri wajib diisi.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka2_add_student',
          tahunAjaran,
          programId: program.id,
          nama: nama.trim(),
          kelas: kelas.trim() || '-',
          domisili: domisili.trim() || '-',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menambah santri baru.');
      }

      setNama('');
      setKelas('');
      if (onSuccess && json.data) onSuccess(json.data, json.message);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menambah santri.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 no-print">
      <div
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-4xl bg-white rounded-2xl border border-[#DCE5E0] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="h-1 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#124B44]" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE5E0] bg-[#FAF6EF]/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center justify-center shrink-0">
              {activeMode === 'add_student' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <ClipboardCheck className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold font-serif text-[#26332E]">
                {activeMode === 'add_student'
                  ? `Tambah Santri — ${program.name}`
                  : activeMode === 'single_presensi' && targetMember
                  ? `Edit Presensi: ${targetMember.nama}`
                  : `Input Presensi — ${program.name}`}
              </h2>
              <p className="text-[11px] text-[#5C6E66]">
                Khusus Admin • Periode {tahunAjaran} • Persentase kehadiran otomatis terbarui
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="p-1.5 rounded-lg text-[#5C6E66] hover:text-[#26332E] hover:bg-white border border-transparent hover:border-[#DCE5E0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        {activeMode !== 'single_presensi' && (
          <div className="px-5 pt-3 bg-white border-b border-[#DCE5E0] flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveMode('bulk_presensi');
                setError('');
              }}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeMode === 'bulk_presensi'
                  ? 'border-[#1D7A6F] text-[#1D7A6F]'
                  : 'border-transparent text-[#5C6E66] hover:text-[#26332E]'
              }`}
            >
              Input Presensi Bulanan (Usbu&apos; 1–4)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('add_student');
                setError('');
              }}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeMode === 'add_student'
                  ? 'border-[#1D7A6F] text-[#1D7A6F]'
                  : 'border-transparent text-[#5C6E66] hover:text-[#26332E]'
              }`}
            >
              + Tambah Santri Baru
            </button>
          </div>
        )}

        {/* Alert */}
        {(error || successMsg) && (
          <div className="px-5 pt-3 shrink-0">
            {error && (
              <div className="p-3 rounded-xl bg-[#FAF0ED] border border-[#E8BCB0] text-[#8A2F1B] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && !error && (
              <div className="p-3 rounded-xl bg-[#E8F5F3] border border-[#C8E3DC] text-[#1D7A6F] text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* BODY 1: INPUT PRESENSI MASSAL BULANAN                          */}
        {/* ============================================================== */}
        {activeMode === 'bulk_presensi' && (
          <>
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              {/* Pilihan Bulan + Tambah Bulan */}
              <div className="p-3.5 rounded-xl bg-[#FAF6EF] border border-[#ECD8A5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#26332E]">
                    Pilih Bulan Presensi:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddMonth((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1D7A6F] hover:underline cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>{showAddMonth ? 'Tutup Form Bulan' : '+ Tambah Bulan Baru'}</span>
                  </button>
                </div>

                {availableMonths.length > 0 ? (
                  <select
                    value={selectedMonthId}
                    onChange={(e) => {
                      setSelectedMonthId(e.target.value);
                      setDraftBulk({});
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-sm font-bold text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
                  >
                    {availableMonths.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.pertemuanCount || 4} pertemuan)
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-xs text-[#8C6D23] font-medium">
                    Belum ada bulan presensi untuk periode ini. Klik <strong>+ Tambah Bulan Baru</strong> di kanan atas untuk memulai.
                  </div>
                )}

                {showAddMonth && (
                  <div className="pt-2 border-t border-[#ECD8A5] space-y-2">
                    {availablePresets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#5C6E66] font-medium">
                          Tambah cepat:
                        </span>
                        {availablePresets.map((name) => (
                          <button
                            key={name}
                            type="button"
                            disabled={addingMonth}
                            onClick={() => handleAddMonth(name)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#1D7A6F] hover:text-white text-[#1D7A6F] border border-[#C8E3DC] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            + {name}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={newMonthName}
                        onChange={(e) => setNewMonthName(e.target.value)}
                        placeholder="Nama bulan (mis. Jumadal Ula)"
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs text-[#26332E]"
                      />
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={newMonthPertemuan}
                        onChange={(e) => setNewMonthPertemuan(e.target.value)}
                        title="Jumlah pertemuan dalam sebulan"
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs text-center"
                      />
                      <button
                        type="button"
                        disabled={addingMonth || !newMonthName.trim()}
                        onClick={() => handleAddMonth(null)}
                        className="px-3 py-1.5 rounded-lg bg-[#1D7A6F] text-white text-xs font-bold hover:bg-[#155D54] disabled:opacity-50 cursor-pointer"
                      >
                        {addingMonth ? 'Menyimpan...' : 'Tambah'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Filter & Tombol Cepat Tandai Hadir */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-[#5C6E66] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari santri..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#DCE5E0] text-xs bg-white"
                    />
                  </div>
                  {classes.length > 0 && (
                    <select
                      value={filterKelas}
                      onChange={(e) => setFilterKelas(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-[#DCE5E0] text-xs bg-white font-semibold cursor-pointer"
                    >
                      <option value="ALL">Semua Kelas</option>
                      {classes.map((c) => (
                        <option key={c} value={c}>
                          Kelas {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedMonthObj && filteredMembers.length > 0 && (
                  <div className="flex items-center gap-1 text-[11px]">
                    <span className="text-[#5C6E66] font-medium">Set Hadir semua:</span>
                    {['u1', 'u2', 'u3', 'u4'].map((uKey, idx) => (
                      <button
                        key={uKey}
                        type="button"
                        onClick={() => handleMarkAllUsbuHadir(uKey)}
                        className="px-2 py-1 rounded-lg bg-[#E8F5F3] hover:bg-[#1D7A6F] text-[#1D7A6F] hover:text-white border border-[#C8E3DC] font-bold transition-colors cursor-pointer"
                        title={`Tandai semua santri terfilter Hadir pada Usbu' ${idx + 1}`}
                      >
                        U-{idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tabel Input Presensi */}
              <div className="border border-[#DCE5E0] rounded-xl overflow-hidden">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#F7F5EF] border-b border-[#DCE5E0] text-[10px] font-bold uppercase text-[#5C6E66]">
                      <tr>
                        <th className="py-2.5 px-3">Nama Santri</th>
                        <th className="py-2.5 px-2 text-center w-20">U-1</th>
                        <th className="py-2.5 px-2 text-center w-20">U-2</th>
                        <th className="py-2.5 px-2 text-center w-20">U-3</th>
                        <th className="py-2.5 px-2 text-center w-20">U-4</th>
                        <th className="py-2.5 px-2 text-center w-16">%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE5E0]/70">
                      {filteredMembers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#5C6E66]">
                            Belum ada santri. Gunakan tab <strong>+ Tambah Santri Baru</strong>.
                          </td>
                        </tr>
                      ) : (
                        filteredMembers.map((m) => {
                          const row = getBulkRow(m);
                          const isDirty = Boolean(draftBulk[m.studentKey]);
                          return (
                            <tr
                              key={m.studentKey}
                              className={isDirty ? 'bg-[#FAF3E6]/60' : 'bg-white hover:bg-[#FAF6EF]/40'}
                            >
                              <td className="py-2 px-3">
                                <div className="font-bold text-[#26332E]">{m.nama}</div>
                                <div className="text-[10px] text-[#5C6E66]">
                                  {m.kelas} • {m.domisili}
                                </div>
                              </td>
                              {['u1', 'u2', 'u3', 'u4'].map((uKey) => (
                                <td key={uKey} className="py-2 px-1.5 text-center">
                                  <select
                                    value={row[uKey]}
                                    disabled={!selectedMonthObj}
                                    onChange={(e) =>
                                      updateBulkRow(m, { [uKey]: e.target.value })
                                    }
                                    className={`w-14 px-1.5 py-1 rounded-lg border text-xs font-bold text-center cursor-pointer ${
                                      row[uKey] === 'H'
                                        ? 'bg-[#E8F5F3] text-[#1D7A6F] border-[#C8E3DC]'
                                        : row[uKey] === 'S'
                                        ? 'bg-[#EFF5F9] text-[#2D6A9F] border-[#BFD5E7]'
                                        : row[uKey] === 'I'
                                        ? 'bg-[#FAF3E6] text-[#8C6D23] border-[#ECD8A5]'
                                        : row[uKey] === 'A'
                                        ? 'bg-[#FAF0ED] text-[#8A2F1B] border-[#E8BCB0]'
                                        : 'bg-white text-[#5C6E66] border-[#DCE5E0]'
                                    }`}
                                  >
                                    <option value="">—</option>
                                    <option value="H">H</option>
                                    <option value="S">S</option>
                                    <option value="I">I</option>
                                    <option value="A">A</option>
                                  </select>
                                </td>
                              ))}
                              <td className="py-2 px-2 text-center font-mono font-bold text-[#1D7A6F]">
                                {calcRowPercent(row, row.pertemuanCount)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#DCE5E0] bg-[#FAF6EF]/50 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs font-semibold text-[#1D7A6F]">
                {bulkDirtyCount > 0
                  ? `${bulkDirtyCount} santri diubah siap disimpan`
                  : 'H = Hadir, S = Sakit, I = Izin, A = Alpa'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl border border-[#DCE5E0] bg-white text-xs font-semibold text-[#5C6E66] hover:bg-[#F7F5EF] cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={submitting || bulkDirtyCount === 0 || !selectedMonthObj}
                  onClick={handleSaveBulkPresensi}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{submitting ? 'Menyimpan...' : 'Simpan Presensi'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ============================================================== */}
        {/* BODY 2: EDIT PRESENSI 1 SANTRI                                 */}
        {/* ============================================================== */}
        {activeMode === 'single_presensi' && targetMember && (
          <form onSubmit={handleSaveSinglePresensi} className="p-5 space-y-4 overflow-y-auto">
            <div className="p-3 rounded-xl bg-[#F7F5EF] border border-[#DCE5E0] text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[#26332E]">{targetMember.nama}</span>
                <span className="text-[#5C6E66] ml-2">
                  (Kelas {targetMember.kelas} • {targetMember.domisili})
                </span>
              </div>
              <span className="font-bold text-[#1D7A6F] font-mono">
                Hadir Bulan Ini: {calcRowPercent(singleDraft, singleDraft.pertemuanCount)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66] mb-1">
                  Pilih Bulan
                </label>
                <select
                  value={selectedMonthId}
                  onChange={(e) => handleSelectSingleMonth(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-sm font-semibold text-[#26332E]"
                >
                  {availableMonths.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66] mb-1">
                  Jml Pertemuan
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={singleDraft.pertemuanCount}
                  onChange={(e) =>
                    setSingleDraft((prev) => ({
                      ...prev,
                      pertemuanCount: Number(e.target.value) || 4,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-sm font-semibold text-center"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['u1', 'u2', 'u3', 'u4'].map((uKey, idx) => (
                <div
                  key={uKey}
                  className="p-3 rounded-xl border border-[#DCE5E0] bg-white space-y-2"
                >
                  <div className="text-xs font-bold text-[#26332E]">
                    Usbu&apos; {idx + 1}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {STATUS_OPTIONS.map((opt) => {
                      const active = singleDraft[uKey] === opt.code;
                      return (
                        <button
                          key={opt.code || 'empty'}
                          type="button"
                          onClick={() =>
                            setSingleDraft((prev) => ({ ...prev, [uKey]: opt.code }))
                          }
                          className={`py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? opt.activeClass
                              : 'bg-white text-[#5C6E66] border-[#DCE5E0] hover:bg-[#FAF6EF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#DCE5E0] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-xl border border-[#DCE5E0] bg-white text-xs font-semibold text-[#5C6E66] hover:bg-[#F7F5EF] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedMonthObj}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Presensi'}</span>
              </button>
            </div>
          </form>
        )}

        {/* ============================================================== */}
        {/* BODY 3: TAMBAH SANTRI BARU                                     */}
        {/* ============================================================== */}
        {activeMode === 'add_student' && (
          <form onSubmit={handleAddStudent} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Nama Lengkap Santri
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Masukkan nama lengkap santri"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Kelas
                </label>
                <input
                  type="text"
                  list="waka2-kelas-suggestions"
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  placeholder="Contoh: 1 A, 2 MA, 3 MTs, 6 MI"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                />
                <datalist id="waka2-kelas-suggestions">
                  {classes.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Domisili / Asrama
                </label>
                <input
                  type="text"
                  list="waka2-domisili-suggestions"
                  value={domisili}
                  onChange={(e) => setDomisili(e.target.value)}
                  placeholder="Contoh: PPDS, PPDH, PPDM, PPDQ, IAIFA"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                />
                <datalist id="waka2-domisili-suggestions">
                  {domisiliList.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCE5E0] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-xl border border-[#DCE5E0] bg-white text-xs font-semibold text-[#5C6E66] hover:bg-[#F7F5EF] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Santri Baru'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
