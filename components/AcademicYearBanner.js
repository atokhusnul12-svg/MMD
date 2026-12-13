'use client';

import React from 'react';
import { CalendarRange, ArrowLeftRight, Sparkles } from 'lucide-react';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { DEFAULT_ACADEMIC_YEAR_ID, getAcademicYear } from '@/lib/academicYears';

/**
 * Badge / Strip indikator Tahun Ajaran aktif pada bagian atas halaman.
 * Saat berada pada periode baru (upcoming, mis. 2027–2028), menampilkan penanda visual
 * yang jelas beserta tombol cepat kembali ke Tahun Ajaran 2026–2027.
 */
export default function AcademicYearBanner({
  tahunAjaran,
  moduleLabel,
  extraNote = null,
  compact = false,
}) {
  const { academicYearId, setAcademicYear } = useAcademicYear();
  const activeId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeId);
  const isDefault = activeId === DEFAULT_ACADEMIC_YEAR_ID;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${yearMeta.statusMeta.badgeClass}`}
      >
        <CalendarRange className="w-3 h-3" />
        <span>{yearMeta.shortLabel}</span>
      </span>
    );
  }

  return (
    <div
      className={`rounded-xl px-4 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs no-print ${
        isDefault
          ? 'bg-white border-[#DCE5E0] text-[#26332E]'
          : 'bg-[#FAF3E6]/85 border-[#E5C989] text-[#6B5016]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold border ${yearMeta.statusMeta.badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${yearMeta.statusMeta.dotClass}`} />
          <span>{yearMeta.fullLabel}</span>
        </span>
        {moduleLabel && (
          <span className="font-medium opacity-90">
            • {moduleLabel}
          </span>
        )}
        {extraNote && (
          <span className="text-[11px] opacity-80 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 shrink-0" />
            {extraNote}
          </span>
        )}
      </div>

      {!isDefault && (
        <button
          type="button"
          onClick={() => setAcademicYear(DEFAULT_ACADEMIC_YEAR_ID)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white text-[#1D7A6F] border border-[#C8E3DC] hover:bg-[#E8F5F3] font-semibold transition-colors cursor-pointer self-start sm:self-auto shrink-0"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Kembali ke 2026–2027</span>
        </button>
      )}
    </div>
  );
}
