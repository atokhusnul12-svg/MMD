import React, { Suspense } from 'react';
import {
  Users,
  FileText,
  Sparkles,
  Layers,
  BookOpen,
} from 'lucide-react';
import ProgramCards from '@/components/waka2/ProgramCards';
import AcademicYearBanner from '@/components/AcademicYearBanner';
import AdminButton from '@/components/AdminButton';
import PageLoading from '@/components/ui/PageLoading';
import { getAllProgramSlugs, getWaka2ProgramsForYear } from '@/lib/waka2Config';
import { getWaka2Absensi } from '@/lib/fetchWaka2';
import { getDataLinksForYear } from '@/lib/dataLinks';
import {
  extractAcademicYearFromSearchParams,
  getAcademicYear,
} from '@/lib/academicYears';

export const metadata = {
  title: 'WAKA II MMD • Pusat Informasi & Pemantauan Akademik',
  description:
    'Pusat pemantauan kegiatan akademik santri, absensi kehadiran, dan jurnal pembahasan kajian fiqih MMD Darussalamah.',
};

async function Waka2Content({ searchParamsPromise }) {
  const sp = await searchParamsPromise;
  const tahunAjaran = extractAcademicYearFromSearchParams(sp);
  const yearMeta = getAcademicYear(tahunAjaran);
  const slugs = getAllProgramSlugs();
  const programsConfig = getWaka2ProgramsForYear(tahunAjaran);
  const waka2Links = getDataLinksForYear(tahunAjaran).waka2 || {};
  const programStats = {};

  await Promise.all(
    slugs.map(async (slug) => {
      try {
        const res = await getWaka2Absensi(slug, { revalidate: 60, tahunAjaran });
        if (res && res.summary) {
          programStats[slug] = {
            ...res.summary,
            isConfigured: Boolean(res.isConfigured),
            isEmptyPeriod: Boolean(res.isEmptyPeriod),
            isJurnalConfigured: Boolean(res.jurnalDocUrl),
          };
        }
      } catch (err) {
        console.warn(`Gagal memuat ringkasan awal program ${slug} (${tahunAjaran}):`, err.message);
      }
    })
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Indikator Periode Tahun Ajaran Aktif */}
      <AcademicYearBanner
        tahunAjaran={tahunAjaran}
        moduleLabel="WAKA II • Program Akademik & Jurnal Kajian"
        extraNote="Absensi dan dokumen Jurnal Pembahasan dipisahkan per tahun ajaran"
      />

      {/* Header Halaman Dashboard WAKA II MMD */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1D7A6F] to-[#124B44] text-white p-6 sm:p-8 lg:p-10 shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-xs font-semibold text-[#ECD8A5] border border-white/15">
                <Sparkles className="w-3.5 h-3.5 text-[#C6A66B]" />
                <span>Pusat Informasi &amp; Pemantauan Akademik</span>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold text-white border border-white/20">
                {yearMeta.fullLabel}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black font-serif tracking-tight leading-tight">
              WAKA II MMD
            </h1>

            <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-2xl">
              Sistem pemantauan presensi santri dan jurnal kajian fiqih Madrasah Islamiyah Darussalamah untuk {yearMeta.fullLabel}.
              Kelola dan pantau aktivitas 3 program akademik terpadu yang tersinkron langsung dengan Google Sheets dan Google Docs.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-white/80">
              <span className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#C6A66B]" /> 3 Program Utama
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#C6A66B]" /> Absensi Presensi Digital
              </span>
              <span className="flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#C6A66B]" /> Jurnal Kajian Terpisah per Periode
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <AdminButton
              editUrl={waka2Links.editUrl}
              title="Edit Sheets WAKA II"
              tahunAjaran={tahunAjaran}
              missingEnvVars={waka2Links.missingEnvVars || []}
              showDiagnosticButton={false}
            />
          </div>
        </div>

        {/* Pola dekorasi background */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-white/5 blur-2xl pointer-events-none" />
      </div>

      {/* Grid 3 Kartu Program */}
      <section id="program-cards" className="space-y-4 scroll-mt-28 sm:scroll-mt-36">
        <div>
          <h2 className="text-xl font-black text-[#26332E] font-serif">
            Program Kegiatan Akademik ({yearMeta.name})
          </h2>
          <p className="text-xs text-[#5C6E66] mt-0.5">
            Pilih salah satu program untuk melihat tabel absensi anggota atau membuka jurnal pembahasan kajian periode {yearMeta.name}
          </p>
        </div>

        <ProgramCards
          programStats={programStats}
          programsConfig={programsConfig}
          tahunAjaran={tahunAjaran}
        />
      </section>

      {/* Panel Informasi & Panduan Integrasi */}
      <section className="p-5 sm:p-6 bg-white rounded-2xl border border-[#DCE5E0] shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 space-y-3">
        <h3 className="text-sm font-bold text-[#26332E] font-serif flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#1D7A6F]" />
          <span>Tentang Sumber Data &amp; Integrasi WAKA II MMD ({yearMeta.name})</span>
        </h3>
        <p className="text-xs text-[#5C6E66] leading-relaxed">
          Seluruh data presensi dan rekapitulasi kehadiran santri diambil secara otomatis dari Google Sheets sesuai Tahun Ajaran yang dipilih, sementara notulensi materi dan ibarot musyawarah terhubung ke dokumen Google Docs resmi per periode tanpa menimpa arsip periode sebelumnya.
        </p>
      </section>
    </div>
  );
}

export default function Waka2DashboardPage({ searchParams }) {
  return (
    <Suspense fallback={<PageLoading message="Memuat Dashboard WAKA II..." minHeight="min-h-[380px]" />}>
      <Waka2Content searchParamsPromise={searchParams} />
    </Suspense>
  );
}
