'use client';

import React, { useEffect, useMemo } from 'react';
import { X, Printer, FileText, Calendar, Layers, FileDown, Loader2 } from 'lucide-react';

export default function Waka1PrintModal({
  isOpen,
  onClose,
  onConfirmPrint,
  onConfirmWord,
  isExportingWord = false,
  printConfig,
  onChangeConfig,
  bulanList = [],
  students = [],
  monthlyCounts = {},
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const previewCount = useMemo(() => {
    let list = students;
    if (printConfig.tingkat !== 'ALL') {
      list = list.filter((s) => s.tingkat === printConfig.tingkat);
    }
    if (printConfig.mode === 'month') {
      return list.filter((s) => Boolean(s.takziranBulanan?.[printConfig.monthId])).length;
    }
    if (printConfig.globalScope === 'takzir_only') {
      return list.filter((s) => !s.isBebasTakziran).length;
    }
    if (printConfig.globalScope === 'khusus_only') {
      return list.filter((s) => s.isPerhatianKhusus).length;
    }
    return list.length;
  }, [students, printConfig]);

  if (!isOpen) return null;

  const update = (patch) => onChangeConfig({ ...printConfig, ...patch });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="waka1-print-modal-title"
        className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-[#DCE5E0] shadow-xl overflow-hidden"
      >
        <div className="h-1 bg-gradient-to-r from-[#1D7A6F] via-[#C6A66B] to-[#124B44]" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE5E0] bg-[#FAF6EF]/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="waka1-print-modal-title"
                className="text-base font-bold font-serif text-[#26332E]"
              >
                Opsi Cetak Dokumen Resmi WAKA I
              </h2>
              <p className="text-[11px] text-[#5C6E66]">
                F4 Portrait • Margin Narrow • Font Book Antiqua • Kop &amp; Footer Resmi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog cetak"
            className="p-1.5 rounded-lg text-[#5C6E66] hover:text-[#26332E] hover:bg-white border border-transparent hover:border-[#DCE5E0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
          {/* 1. Pilih Mode: Global atau Per Bulan */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66]">
              1. Pilih Jenis Laporan
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => update({ mode: 'global' })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  printConfig.mode === 'global'
                    ? 'bg-[#E8F5F3] border-[#1D7A6F] ring-1 ring-[#1D7A6F]'
                    : 'bg-white border-[#DCE5E0] hover:bg-[#FAF6EF]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-[#26332E]">
                  <Layers className="w-3.5 h-3.5 text-[#1D7A6F]" />
                  <span>Global (Semua Bulan)</span>
                </div>
                <p className="text-[11px] text-[#5C6E66] mt-1 leading-snug">
                  Rekap keseluruhan {bulanList.length} bulan + daftar santri
                </p>
              </button>

              <button
                type="button"
                onClick={() => update({ mode: 'month' })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  printConfig.mode === 'month'
                    ? 'bg-[#E8F5F3] border-[#1D7A6F] ring-1 ring-[#1D7A6F]'
                    : 'bg-white border-[#DCE5E0] hover:bg-[#FAF6EF]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs text-[#26332E]">
                  <Calendar className="w-3.5 h-3.5 text-[#8C6D23]" />
                  <span>Pilih Salah Satu Bulan</span>
                </div>
                <p className="text-[11px] text-[#5C6E66] mt-1 leading-snug">
                  Format resmi dokumen per bulan (Data / Absen)
                </p>
              </button>
            </div>
          </div>

          {/* 2A. Opsi Global */}
          {printConfig.mode === 'global' ? (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66]">
                2. Cakupan Santri (Mode Global)
              </label>
              <div className="space-y-1.5">
                {[
                  {
                    id: 'takzir_only',
                    label: 'Hanya Santri Kena Takziran (1+ Bulan)',
                    desc: 'Ringkas, fokus pada santri dengan catatan takziran',
                  },
                  {
                    id: 'khusus_only',
                    label: 'Santri Perhatian Khusus (3+ Bulan)',
                    desc: 'Khusus santri dengan 3 bulan takziran atau lebih',
                  },
                  {
                    id: 'all_students',
                    label: 'Seluruh Santri MIDA (Termasuk Bebas Takziran)',
                    desc: 'Mencetak seluruh daftar santri MI, MTs, dan MA',
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      printConfig.globalScope === opt.id
                        ? 'bg-[#FAF6EF] border-[#C6A66B]'
                        : 'bg-white border-[#DCE5E0] hover:bg-[#FAF6EF]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="waka1-global-scope"
                      checked={printConfig.globalScope === opt.id}
                      onChange={() => update({ globalScope: opt.id })}
                      className="mt-0.5 accent-[#1D7A6F]"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#26332E]">{opt.label}</div>
                      <div className="text-[11px] text-[#5C6E66]">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            /* 2B. Opsi Per Bulan */
            <>
              <div className="space-y-2">
                <label
                  htmlFor="waka1-print-month"
                  className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66]"
                >
                  2. Pilih Bulan Hijriyah
                </label>
                <select
                  id="waka1-print-month"
                  value={printConfig.monthId}
                  onChange={(e) => update({ monthId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-sm font-semibold text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] focus:ring-2 focus:ring-[#1D7A6F]/15 cursor-pointer"
                >
                  {bulanList.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({monthlyCounts[b.id] || 0} santri)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66]">
                  3. Format Dokumen Bulanan
                </label>
                <div className="space-y-1.5">
                  {[
                    {
                      id: 'data',
                      label: 'Data Siswa Tidak Aktif Musyawaroh Sore',
                      desc: 'Tabel formal per MA, MTs, MI lengkap dengan kolom domisili, lokal, abstain & kehadiran',
                    },
                    {
                      id: 'absen',
                      label: 'Lembar Absen & Pernyataan Takziran',
                      desc: 'Format tabel kosong (Kehadiran & Pernyataan) siap cetak untuk tanda tangan',
                    },
                    {
                      id: 'both',
                      label: 'Keduanya (Data + Lembar Absen & Pernyataan)',
                      desc: 'Satu bundel lengkap persis format dokumen Word resmi',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        printConfig.monthFormat === opt.id
                          ? 'bg-[#FAF6EF] border-[#C6A66B]'
                          : 'bg-white border-[#DCE5E0] hover:bg-[#FAF6EF]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="waka1-month-format"
                        checked={printConfig.monthFormat === opt.id}
                        onChange={() => update({ monthFormat: opt.id })}
                        className="mt-0.5 accent-[#1D7A6F]"
                      />
                      <div>
                        <div className="text-xs font-bold text-[#26332E]">{opt.label}</div>
                        <div className="text-[11px] text-[#5C6E66]">{opt.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 3/4. Filter Tingkat & Pemisah Halaman */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="waka1-print-tingkat"
                className="block text-xs font-bold uppercase tracking-wider text-[#5C6E66]"
              >
                Filter Tingkat
              </label>
              <select
                id="waka1-print-tingkat"
                value={printConfig.tingkat}
                onChange={(e) => update({ tingkat: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE5E0] bg-white text-xs font-semibold text-[#26332E] focus:outline-hidden focus:border-[#1D7A6F] cursor-pointer"
              >
                <option value="ALL">Semua Tingkat (MA, MTs, MI)</option>
                <option value="MA">Khusus MA</option>
                <option value="MTs">Khusus MTs</option>
                <option value="MI">Khusus MI</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="w-full flex items-center gap-2 px-3 py-2 rounded-xl border border-[#DCE5E0] bg-[#FAF6EF]/50 cursor-pointer text-xs font-medium text-[#26332E]">
                <input
                  type="checkbox"
                  checked={printConfig.pageBreakByTingkat}
                  onChange={(e) => update({ pageBreakByTingkat: e.target.checked })}
                  className="accent-[#1D7A6F]"
                />
                <span>Pisah halaman per tingkat</span>
              </label>
            </div>
          </div>

          {/* Ringkasan Siap Cetak */}
          <div className="p-3 rounded-xl bg-[#E8F5F3]/70 border border-[#C8E3DC] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#155D54] font-semibold">
              <FileText className="w-4 h-4 text-[#1D7A6F] shrink-0" />
              <span>Jumlah data yang akan dicetak:</span>
            </div>
            <span className="font-bold text-[#1D7A6F] bg-white px-2.5 py-0.5 rounded-full border border-[#C8E3DC]">
              {previewCount} Santri
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#DCE5E0] bg-[#FAF6EF]/40 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-[#DCE5E0] bg-white text-xs font-semibold text-[#5C6E66] hover:bg-[#F7F5EF] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirmWord}
            disabled={previewCount === 0 || isExportingWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D4E89] hover:bg-[#163B68] disabled:opacity-50 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            {isExportingWord ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>{isExportingWord ? 'Menyiapkan Word...' : 'Simpan Word (.doc)'}</span>
          </button>
          <button
            type="button"
            onClick={onConfirmPrint}
            disabled={previewCount === 0 || isExportingWord}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D7A6F] hover:bg-[#155D54] disabled:opacity-50 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
