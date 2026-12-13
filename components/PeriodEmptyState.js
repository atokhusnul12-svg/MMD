'use client';

import React from 'react';
import { CalendarRange, ArrowLeftRight, ExternalLink, Info, FolderPlus } from 'lucide-react';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { useAuth } from '@/lib/auth';
import { DEFAULT_ACADEMIC_YEAR_ID, getAcademicYear } from '@/lib/academicYears';

/**
 * Empty state informatif untuk periode tahun ajaran baru (mis. 2027–2028)
 * yang belum memiliki data — BUKAN error dan TIDAK mencampur data periode lama.
 */
export default function PeriodEmptyState({
  tahunAjaran,
  moduleName = 'Data',
  description,
  isConfigured = false,
  editUrl = null,
  missingEnvVars = [],
  actionSlot = null,
}) {
  const { academicYearId, setAcademicYear } = useAcademicYear();
  const { isAdmin, isLoaded } = useAuth();
  const activeId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeId);
  const isDefault = activeId === DEFAULT_ACADEMIC_YEAR_ID;

  return (
    <div className="bg-white rounded-2xl border border-[#DCE5E0] shadow-xs p-6 sm:p-10 text-center space-y-4">
      <div className="w-14 h-14 rounded-2xl bg-[#FAF3E6] border border-[#ECD8A5] text-[#8C6D23] flex items-center justify-center mx-auto">
        <FolderPlus className="w-7 h-7" />
      </div>

      <div className="max-w-xl mx-auto space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FAF3E6] text-[#8C6D23] border border-[#E8D5A7]">
          <CalendarRange className="w-3.5 h-3.5" />
          <span>{yearMeta.fullLabel}</span>
        </div>

        <h3 className="text-lg sm:text-xl font-bold font-serif text-[#26332E]">
          Belum Ada {moduleName} pada Periode {yearMeta.name}
        </h3>

        <p className="text-xs sm:text-sm text-[#5C6E66] leading-relaxed">
          {description ||
            `Periode ${yearMeta.fullLabel} dimulai dalam keadaan bersih dan terpisah sepenuhnya dari data periode sebelumnya. Data Tahun Ajaran 2026–2027 tetap tersimpan aman dan dapat dilihat kapan saja.`}
        </p>
      </div>

      {/* Tombol Aksi Pengguna */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {actionSlot}

        {isLoaded && isAdmin && editUrl && (
          <a
            href={editUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1D7A6F] text-white hover:bg-[#155D54] text-xs sm:text-sm font-semibold transition-colors shadow-xs"
          >
            <span>Buka Spreadsheet {yearMeta.name}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        {!isDefault && (
          <button
            type="button"
            onClick={() => setAcademicYear(DEFAULT_ACADEMIC_YEAR_ID)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F7F5EF] hover:bg-[#E8F5F3] text-[#1D7A6F] border border-[#C8E3DC] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Lihat Data Tahun Ajaran 2026–2027</span>
          </button>
        )}
      </div>

      {/* Informasi Konfigurasi Khusus Admin */}
      {isLoaded && isAdmin && !isConfigured && missingEnvVars.length > 0 && (
        <div className="max-w-xl mx-auto mt-4 p-3.5 rounded-xl bg-[#FAF6EF] border border-[#E5D7B7] text-left text-xs text-[#5C6E66] space-y-1.5">
          <p className="font-bold text-[#8C6D23] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Panduan Pengurus: Sumber Spreadsheet {yearMeta.name} Belum Dihubungkan</span>
          </p>
          <p className="leading-relaxed">
            Untuk mulai menampilkan data {moduleName} periode {yearMeta.name}, buat tab/spreadsheet template periode baru menggunakan script migrasi lalu isi variabel lingkungan berikut pada <code className="px-1 py-0.5 rounded bg-white border border-[#DCE5E0] text-[#26332E]">.env.local</code> / Vercel:
          </p>
          <ul className="list-disc list-inside font-mono text-[11px] text-[#26332E] space-y-0.5 pt-0.5">
            {missingEnvVars.map((envName) => (
              <li key={envName}>{envName}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
