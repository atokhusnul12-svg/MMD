'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  UserPlus,
  ClipboardEdit,
  CalendarPlus,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
} from 'lucide-react';

const PRESET_NEW_MONTHS = [
  { id: 'jakhir', name: 'Jumadal Akhir', shortName: 'J. Akhir' },
  { id: 'rajab', name: 'Rajab', shortName: 'Rajab' },
  { id: 'syaban', name: "Sya'ban", shortName: "Sya'ban" },
  { id: 'ramadhan', name: 'Ramadhan', shortName: 'Ramadhan' },
  { id: 'syawal', name: 'Syawal', shortName: 'Syawal' },
];

export default function Waka1AdminModal({
  isOpen,
  mode = 'bulk_takziran', // 'bulk_takziran' | 'single_takziran' | 'add_student'
  targetStudent = null,
  tahunAjaran,
  students = [],
  bulanList = [],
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
  const [tingkat, setTingkat] = useState('MTs');
  const [kelas, setKelas] = useState('');
  const [nama, setNama] = useState('');
  const [domisili, setDomisili] = useState('PPDS');

  // Form Input Takziran Massal per Bulan
  const defaultMonthId = bulanList[bulanList.length - 1]?.id || 'jula';
  const [selectedMonthId, setSelectedMonthId] = useState(defaultMonthId);
  const [search, setSearch] = useState('');
  const [filterTingkat, setFilterTingkat] = useState('ALL');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [draftBulk, setDraftBulk] = useState({}); // studentKey -> { isTakzir, abstain, kehadiran, hari }

  // Form Tambah Bulan Baru inline
  const [showAddMonth, setShowAddMonth] = useState(false);
  const [newMonthName, setNewMonthName] = useState('');
  const [newMonthShort, setNewMonthShort] = useState('');
  const [addingMonth, setAddingMonth] = useState(false);

  // Form Edit 1 Santri (diinisialisasi langsung saat modal ter-mount)
  const [draftSingle, setDraftSingle] = useState(() => {
    const init = {};
    if (mode === 'single_takziran' && targetStudent) {
      for (const b of bulanList) {
        const det = targetStudent.takziranDetail?.[b.id];
        init[b.id] = {
          isTakzir: Boolean(targetStudent.takziranBulanan?.[b.id]),
          abstain: det?.abstain ?? '',
          kehadiran: det?.kehadiran ?? '',
          hari: det?.hari ?? 20,
        };
      }
    }
    return init;
  });

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    return students
      .filter((s) => {
        if (filterTingkat !== 'ALL' && s.tingkat !== filterTingkat) return false;
        if (filterKelas !== 'ALL' && s.kelas !== filterKelas) return false;
        if (q) {
          return (
            s.nama.toLowerCase().includes(q) ||
            s.kelas.toLowerCase().includes(q) ||
            s.domisili.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 120);
  }, [students, search, filterTingkat, filterKelas]);

  const bulkDirtyCount = Object.keys(draftBulk).length;

  const availablePresets = useMemo(
    () => PRESET_NEW_MONTHS.filter((p) => !bulanList.some((b) => b.id === p.id)),
    [bulanList]
  );

  if (!isOpen) return null;

  const getBulkRowState = (student) => {
    if (draftBulk[student.studentKey]) return draftBulk[student.studentKey];
    const det = student.takziranDetail?.[selectedMonthId];
    return {
      isTakzir: Boolean(student.takziranBulanan?.[selectedMonthId]),
      abstain: det?.abstain ?? '',
      kehadiran: det?.kehadiran ?? '',
      hari: det?.hari ?? 20,
    };
  };

  const setBulkRowPatch = (student, patch) => {
    const current = getBulkRowState(student);
    setDraftBulk((prev) => ({
      ...prev,
      [student.studentKey]: { ...current, ...patch },
    }));
  };

  const handleAddMonth = async (preset = null) => {
    const monthName = preset ? preset.name : newMonthName.trim();
    const shortName = preset ? preset.shortName : newMonthShort.trim() || monthName;
    const monthId = preset ? preset.id : undefined;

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
          action: 'waka1_add_month',
          tahunAjaran,
          monthId,
          monthName,
          shortName,
          sortOrder: bulanList.length + 10,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menambahkan bulan baru.');
      }
      if (json.monthId) setSelectedMonthId(json.monthId);
      setNewMonthName('');
      setNewMonthShort('');
      setShowAddMonth(false);
      setSuccessMsg(json.message);
      if (onSuccess && json.data) onSuccess(json.data);
    } catch (err) {
      setError(err?.message || 'Gagal menambah bulan.');
    } finally {
      setAddingMonth(false);
    }
  };

  const handleSaveBulkTakziran = async () => {
    if (bulkDirtyCount === 0) {
      setError('Belum ada perubahan status takziran yang dipilih.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const entries = Object.entries(draftBulk).map(([studentKey, val]) => ({
        studentKey,
        monthId: selectedMonthId,
        isTakzir: Boolean(val.isTakzir),
        abstain: val.abstain,
        kehadiran: val.kehadiran,
        hari: val.hari,
      }));

      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka1_update_takziran',
          tahunAjaran,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menyimpan data takziran.');
      }

      setDraftBulk({});
      if (onSuccess && json.data) onSuccess(json.data, json.message);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan takziran.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSingleTakziran = async (e) => {
    e.preventDefault();
    if (!targetStudent) return;

    setSubmitting(true);
    setError('');
    try {
      const entries = bulanList.map((b) => {
        const val = draftSingle[b.id] || { isTakzir: false };
        return {
          studentKey: targetStudent.studentKey,
          monthId: b.id,
          isTakzir: Boolean(val.isTakzir),
          abstain: val.abstain,
          kehadiran: val.kehadiran,
          hari: val.hari,
        };
      });

      const res = await fetch('/api/waka-mutations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          action: 'waka1_update_takziran',
          tahunAjaran,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memperbarui takziran santri.');
      }

      if (onSuccess && json.data) onSuccess(json.data, json.message);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal memperbarui takziran.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!nama.trim() || !kelas.trim()) {
      setError('Nama lengkap dan kelas santri wajib diisi.');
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
          action: 'waka1_add_student',
          tahunAjaran,
          tingkat,
          kelas: kelas.trim(),
          nama: nama.trim(),
          domisili: domisili.trim() || '-',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menambahkan santri baru.');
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
        className="relative z-10 w-full max-w-3xl bg-white rounded-2xl border border-[#DCE5E0] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="h-1 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#124B44]" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE5E0] bg-[#FAF6EF]/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center justify-center shrink-0">
              {activeMode === 'add_student' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <ClipboardEdit className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold font-serif text-[#26332E]">
                {activeMode === 'add_student'
                  ? 'Tambah Santri Baru — WAKA I'
                  : activeMode === 'single_takziran' && targetStudent
                  ? `Edit Takziran: ${targetStudent.nama}`
                  : 'Input Data Takziran Bulanan — WAKA I'}
              </h2>
              <p className="text-[11px] text-[#5C6E66]">
                Khusus Admin • Periode {tahunAjaran} • Seluruh persentase otomatis terbarui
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

        {/* Tab Switcher (kecuali saat edit 1 santri spesifik) */}
        {activeMode !== 'single_takziran' && (
          <div className="px-5 pt-3 bg-white border-b border-[#DCE5E0] flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveMode('bulk_takziran');
                setError('');
              }}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                activeMode === 'bulk_takziran'
                  ? 'border-[#1D7A6F] text-[#1D7A6F]'
                  : 'border-transparent text-[#5C6E66] hover:text-[#26332E]'
              }`}
            >
              Input Takziran Bulanan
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
        {/* BODY 1: INPUT TAKZIRAN MASSAL PER BULAN                        */}
        {/* ============================================================== */}
        {activeMode === 'bulk_takziran' && (
          <>
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              {/* Pilihan Bulan + Tambah Bulan Baru */}
              <div className="p-3.5 rounded-xl bg-[#FAF6EF] border border-[#ECD8A5] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#26332E]">
                    Pilih Bulan Takziran:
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

                <select
                  value={selectedMonthId}
                  onChange={(e) => {
                    setSelectedMonthId(e.target.value);
                    setDraftBulk({});
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-sm font-bold text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
                >
                  {bulanList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                {showAddMonth && (
                  <div className="pt-2 border-t border-[#ECD8A5] space-y-2">
                    {availablePresets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#5C6E66] font-medium">
                          Tambah cepat:
                        </span>
                        {availablePresets.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            disabled={addingMonth}
                            onClick={() => handleAddMonth(p)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#1D7A6F] hover:text-white text-[#1D7A6F] border border-[#C8E3DC] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            + {p.name}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={newMonthName}
                        onChange={(e) => setNewMonthName(e.target.value)}
                        placeholder="Nama bulan lain (mis. Jumadal Akhir)"
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs text-[#26332E]"
                      />
                      <input
                        type="text"
                        value={newMonthShort}
                        onChange={(e) => setNewMonthShort(e.target.value)}
                        placeholder="Singkatan (mis. J. Akhir)"
                        className="w-36 px-3 py-1.5 rounded-lg border border-[#DCE5E0] bg-white text-xs text-[#26332E]"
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

              {/* Filter Pencarian Santri */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-6 relative">
                  <Search className="w-3.5 h-3.5 text-[#5C6E66] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama santri..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#DCE5E0] text-xs bg-white"
                  />
                </div>
                <select
                  value={filterTingkat}
                  onChange={(e) => setFilterTingkat(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-[#DCE5E0] text-xs bg-white font-semibold cursor-pointer"
                >
                  <option value="ALL">Semua Tingkat</option>
                  <option value="MA">MA</option>
                  <option value="MTs">MTs</option>
                  <option value="MI">MI</option>
                </select>
                <select
                  value={filterKelas}
                  onChange={(e) => setFilterKelas(e.target.value)}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-[#DCE5E0] text-xs bg-white font-semibold cursor-pointer"
                >
                  <option value="ALL">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      Kelas {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Daftar Santri untuk Centang Takziran */}
              <div className="border border-[#DCE5E0] rounded-xl overflow-hidden">
                <div className="max-h-72 overflow-y-auto divide-y divide-[#DCE5E0]/70">
                  {filteredStudents.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#5C6E66]">
                      Tidak ada santri cocok. Ubah kata kunci pencarian atau tambah santri baru terlebih dahulu.
                    </div>
                  ) : (
                    filteredStudents.map((s) => {
                      const st = getBulkRowState(s);
                      const isDirty = Boolean(draftBulk[s.studentKey]);
                      return (
                        <div
                          key={s.studentKey}
                          className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                            isDirty
                              ? 'bg-[#FAF3E6]/70'
                              : st.isTakzir
                              ? 'bg-[#FAF0ED]/40'
                              : 'bg-white hover:bg-[#FAF6EF]/40'
                          }`}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={st.isTakzir}
                              onChange={(e) =>
                                setBulkRowPatch(s, { isTakzir: e.target.checked })
                              }
                              className="w-4 h-4 accent-[#8A2F1B] rounded shrink-0 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[#26332E] truncate">
                                {s.nama}
                              </div>
                              <div className="text-[11px] text-[#5C6E66]">
                                {s.tingkat} • Kelas {s.kelas} • {s.domisili}
                              </div>
                            </div>
                          </label>

                          {st.isTakzir && (
                            <div className="flex items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                              <input
                                type="number"
                                min={0}
                                max={31}
                                value={st.abstain}
                                onChange={(e) =>
                                  setBulkRowPatch(s, { abstain: e.target.value })
                                }
                                placeholder="Abstain"
                                title="Jumlah hari abstain (opsional)"
                                className="w-16 px-2 py-1 rounded-lg border border-[#E8BCB0] bg-white text-[11px] text-center"
                              />
                              <input
                                type="number"
                                min={0}
                                max={31}
                                value={st.kehadiran}
                                onChange={(e) =>
                                  setBulkRowPatch(s, { kehadiran: e.target.value })
                                }
                                placeholder="Hadir"
                                title="Jumlah hari hadir (opsional)"
                                className="w-16 px-2 py-1 rounded-lg border border-[#E8BCB0] bg-white text-[11px] text-center"
                              />
                              <input
                                type="number"
                                min={1}
                                max={31}
                                value={st.hari}
                                onChange={(e) =>
                                  setBulkRowPatch(s, { hari: e.target.value })
                                }
                                placeholder="Hari"
                                title="Total hari aktif (default 20)"
                                className="w-14 px-2 py-1 rounded-lg border border-[#E8BCB0] bg-white text-[11px] text-center"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <p className="text-[11px] text-[#5C6E66]">
                Menampilkan maksimal 120 santri per pencarian. Gunakan filter tingkat/kelas atau kolom pencarian untuk menemukan santri dengan cepat.
              </p>
            </div>

            <div className="px-5 py-3.5 border-t border-[#DCE5E0] bg-[#FAF6EF]/50 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs font-semibold text-[#1D7A6F]">
                {bulkDirtyCount > 0
                  ? `${bulkDirtyCount} perubahan siap disimpan`
                  : 'Centang/hapus centang santri yang terkena takziran'}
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
                  disabled={submitting || bulkDirtyCount === 0}
                  onClick={handleSaveBulkTakziran}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{submitting ? 'Menyimpan...' : 'Simpan Takziran'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* ============================================================== */}
        {/* BODY 2: EDIT TAKZIRAN 1 SANTRI                                 */}
        {/* ============================================================== */}
        {activeMode === 'single_takziran' && targetStudent && (
          <form onSubmit={handleSaveSingleTakziran} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              <div className="p-3 rounded-xl bg-[#F7F5EF] border border-[#DCE5E0] text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#26332E]">{targetStudent.nama}</span>
                  <span className="text-[#5C6E66] ml-2">
                    ({targetStudent.tingkat} • Kelas {targetStudent.kelas} • {targetStudent.domisili})
                  </span>
                </div>
                <span className="font-bold text-[#1D7A6F]">
                  Total terpilih:{' '}
                  {Object.values(draftSingle).filter((v) => v?.isTakzir).length} Bulan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bulanList.map((b) => {
                  const st = draftSingle[b.id] || {
                    isTakzir: false,
                    abstain: '',
                    kehadiran: '',
                    hari: 20,
                  };
                  return (
                    <div
                      key={b.id}
                      className={`p-3 rounded-xl border transition-colors ${
                        st.isTakzir
                          ? 'bg-[#FAF0ED]/70 border-[#E8BCB0]'
                          : 'bg-white border-[#DCE5E0]'
                      }`}
                    >
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#26332E]">{b.name}</span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                          <input
                            type="checkbox"
                            checked={st.isTakzir}
                            onChange={(e) =>
                              setDraftSingle((prev) => ({
                                ...prev,
                                [b.id]: { ...st, isTakzir: e.target.checked },
                              }))
                            }
                            className="w-4 h-4 accent-[#8A2F1B] cursor-pointer"
                          />
                          <span className={st.isTakzir ? 'text-[#8A2F1B]' : 'text-[#5C6E66]'}>
                            {st.isTakzir ? 'Kena Takzir' : 'Tertib'}
                          </span>
                        </span>
                      </label>

                      {st.isTakzir && (
                        <div className="mt-2 pt-2 border-t border-[#E8BCB0]/60 grid grid-cols-3 gap-1.5">
                          <div>
                            <span className="block text-[10px] text-[#5C6E66] mb-0.5">Abstain</span>
                            <input
                              type="number"
                              min={0}
                              max={31}
                              value={st.abstain}
                              onChange={(e) =>
                                setDraftSingle((prev) => ({
                                  ...prev,
                                  [b.id]: { ...st, abstain: e.target.value },
                                }))
                              }
                              className="w-full px-2 py-1 rounded border border-[#E8BCB0] bg-white text-xs text-center"
                            />
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#5C6E66] mb-0.5">Hadir</span>
                            <input
                              type="number"
                              min={0}
                              max={31}
                              value={st.kehadiran}
                              onChange={(e) =>
                                setDraftSingle((prev) => ({
                                  ...prev,
                                  [b.id]: { ...st, kehadiran: e.target.value },
                                }))
                              }
                              className="w-full px-2 py-1 rounded border border-[#E8BCB0] bg-white text-xs text-center"
                            />
                          </div>
                          <div>
                            <span className="block text-[10px] text-[#5C6E66] mb-0.5">Hari</span>
                            <input
                              type="number"
                              min={1}
                              max={31}
                              value={st.hari}
                              onChange={(e) =>
                                setDraftSingle((prev) => ({
                                  ...prev,
                                  [b.id]: { ...st, hari: e.target.value },
                                }))
                              }
                              className="w-full px-2 py-1 rounded border border-[#E8BCB0] bg-white text-xs text-center"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#DCE5E0] bg-[#FAF6EF]/50 flex items-center justify-end gap-2 shrink-0">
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
                  <Save className="w-4 h-4" />
                )}
                <span>{submitting ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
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
              <div>
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Tingkat Madrasah
                </label>
                <select
                  value={tingkat}
                  onChange={(e) => setTingkat(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm font-semibold text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                >
                  <option value="MI">MI</option>
                  <option value="MTs">MTs</option>
                  <option value="MA">MA</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Kelas
                </label>
                <input
                  type="text"
                  required
                  list="waka1-kelas-suggestions"
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  placeholder="Contoh: 1 A, 2 B, 3, 5 D, MIS/SP"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                />
                <datalist id="waka1-kelas-suggestions">
                  {classes.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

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

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#5C6E66] uppercase tracking-wider mb-1">
                  Domisili / Asrama
                </label>
                <input
                  type="text"
                  list="waka1-domisili-suggestions"
                  value={domisili}
                  onChange={(e) => setDomisili(e.target.value)}
                  placeholder="Contoh: PPDS, PPDH, PPDM, PPDQ, PPDF, IAIFA"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE5E0] bg-white text-sm text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F]"
                />
                <datalist id="waka1-domisili-suggestions">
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
