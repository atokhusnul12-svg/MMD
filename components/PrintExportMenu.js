'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Printer, FileText, ChevronDown, Loader2 } from 'lucide-react';
import { exportFormalDocumentToWord } from '@/lib/exportWordDoc';

/**
 * Tombol Dropdown Cetak / Simpan Dokumen Resmi (Save as PDF atau Word .doc)
 * - F4 Portrait • Margin Narrow • Font Book Antiqua • Kop & Footer Resmi
 */
export default function PrintExportMenu({
  label = 'Cetak / Simpan',
  disabled = false,
  compact = false,
  documentId,
  fileName = 'Dokumen_MMD',
  documentTitle = 'Dokumen Resmi MMD Darussalamah',
  align = 'right',
  title = 'Cetak sebagai PDF atau Simpan sebagai Microsoft Word (.doc)',
}) {
  const [open, setOpen] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handlePrintPdf = () => {
    setOpen(false);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        window.print();
      }, 80);
    }
  };

  const handleSaveWord = async () => {
    setOpen(false);
    setIsExportingWord(true);
    try {
      await exportFormalDocumentToWord({
        documentId,
        fileName,
        documentTitle,
      });
    } catch (err) {
      console.error('Gagal ekspor Word:', err);
      if (typeof window !== 'undefined') {
        window.alert(err?.message || 'Gagal menyiapkan dokumen Word (.doc).');
      }
    } finally {
      setIsExportingWord(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative inline-block no-print">
      <button
        type="button"
        disabled={disabled || isExportingWord}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#F4F8F5] text-[#0F1714] hover:text-[#157A46] border border-[#DCEBD8] text-xs font-semibold transition-colors bento-shadow cursor-pointer disabled:opacity-50'
            : 'inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2 rounded-full border border-[#DCEBD8] bg-white text-[#0F1714] hover:bg-[#F4F8F5] hover:text-[#157A46] text-xs sm:text-sm font-semibold transition-colors bento-shadow cursor-pointer disabled:opacity-50'
        }
      >
        {isExportingWord ? (
          <Loader2 className={compact ? 'w-3.5 h-3.5 animate-spin text-[#1D7A6F]' : 'w-4 h-4 animate-spin text-[#1D7A6F]'} />
        ) : (
          <Printer className={compact ? 'w-3.5 h-3.5 text-[#1D7A6F]' : 'w-4 h-4 text-[#1D7A6F]'} />
        )}
        <span className={compact ? 'hidden sm:inline' : ''}>
          {isExportingWord ? 'Menyiapkan Word...' : label}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#5C6E66] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-50 mt-1.5 w-64 rounded-xl bg-white border border-[#DCE5E0] shadow-lg py-1.5 text-left ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="px-3 py-1.5 border-b border-[#F0EFE9] text-[10px] font-bold uppercase tracking-wider text-[#5C6E66]">
            F4 Portrait • Narrow • Book Antiqua
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={handlePrintPdf}
            className="w-full px-3 py-2.5 flex items-start gap-2.5 hover:bg-[#E8F5F3]/70 transition-colors text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] flex items-center justify-center shrink-0 mt-0.5">
              <Printer className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#26332E]">Cetak / Simpan PDF</div>
              <div className="text-[11px] text-[#5C6E66] leading-snug">
                Buka dialog cetak F4 atau simpan PDF langsung
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleSaveWord}
            className="w-full px-3 py-2.5 flex items-start gap-2.5 hover:bg-[#FAF3E6]/70 transition-colors text-left cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-[#EDF3F7] text-[#1D4E89] border border-[#BFD5E7] flex items-center justify-center shrink-0 mt-0.5">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#26332E]">Simpan sebagai Word (.doc)</div>
              <div className="text-[11px] text-[#5C6E66] leading-snug">
                File Microsoft Word siap edit + Kop &amp; Footer resmi
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
