'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { ExternalLink, Edit3, Activity, AlertCircle } from 'lucide-react';
import DiagnosticModal from './DiagnosticModal';
import { getAcademicYear } from '@/lib/academicYears';

/**
 * Komponen tombol Admin Google Sheets + Alat Tes Koneksi (Multi Tahun Ajaran)
 * - Hanya muncul ketika Admin sedang Login.
 * - Membuka Google Sheets sesuai Tahun Ajaran aktif.
 * - Jika URL spreadsheet untuk periode baru (mis. 2027–2028) belum dikonfigurasi,
 *   TIDAK membuka spreadsheet 2026–2027 secara keliru, melainkan menampilkan status aman.
 */
export default function AdminButton({
  editUrl,
  title = 'Edit di Sheets',
  tahunAjaran,
  missingEnvVars = [],
  showDiagnosticButton = true,
}) {
  const { isAdmin, isLoaded } = useAuth();
  const { academicYearId } = useAcademicYear();
  const [showDiagnostic, setShowDiagnostic] = useState(false);

  if (!isLoaded || !isAdmin) {
    return null;
  }

  const activeYearId = tahunAjaran || academicYearId;
  const yearMeta = getAcademicYear(activeYearId);
  const hasUrl = Boolean(editUrl && String(editUrl).trim().length > 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {/* Tombol Alat Diagnostik / Tes Koneksi sesuai Tahun Ajaran */}
        {showDiagnosticButton && (
          <button
            type="button"
            onClick={() => setShowDiagnostic(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs sm:text-sm font-semibold bg-white text-[#157A46] hover:bg-[#E3F7EC] border border-[#DCEBD8] transition-colors bento-shadow cursor-pointer"
            title={`Tes status koneksi Google Sheets & Token (${yearMeta.name})`}
          >
            <Activity className="w-3.5 h-3.5 text-[#157A46]" />
            <span className="hidden sm:inline">Tes Koneksi</span>
          </button>
        )}

        {/* Tautan Lembar Kerja Google Sheets Asli sesuai Tahun Ajaran */}
        {hasUrl ? (
          <a
            href={editUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-white text-[#157A46] hover:bg-[#F4F8F5] border border-[#DCEBD8] transition-colors bento-shadow cursor-pointer"
            title={`Buka Spreadsheet Google Sheets untuk ${yearMeta.fullLabel}`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>
              {title} ({yearMeta.name})
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => setShowDiagnostic(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold bg-[#FEF4D6] text-[#855D00] hover:bg-[#FCE8B2] border border-[#F4C430]/60 transition-colors bento-shadow cursor-pointer"
            title={
              missingEnvVars.length > 0
                ? `Spreadsheet ${yearMeta.name} belum diatur (${missingEnvVars.join(', ')})`
                : `Spreadsheet ${yearMeta.name} belum dikonfigurasi. Klik untuk melihat status.`
            }
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Sheets {yearMeta.name} Belum Diatur</span>
          </button>
        )}
      </div>

      {/* Modal Diagnostik Koneksi (Year-Aware) */}
      <DiagnosticModal
        isOpen={showDiagnostic}
        onClose={() => setShowDiagnostic(false)}
        tahunAjaran={activeYearId}
      />
    </>
  );
}
