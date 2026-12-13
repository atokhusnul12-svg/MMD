/**
 * ==============================================================================
 * MASTER KONFIGURASI SISTEM MULTI TAHUN AJARAN — MMD DARUSSALAMAH
 * ==============================================================================
 * Pusat pengelolaan periode tahun ajaran terpusat.
 * Untuk menambah periode baru di masa depan (mis. 2028-2029), cukup tambahkan
 * 1 entri baru pada array ACADEMIC_YEARS dan konfigurasi sumber datanya di
 * lib/dataLinks.js / environment variables tanpa membangun ulang website.
 */

export const ACADEMIC_YEAR_PARAM = 'tahunAjaran';

/**
 * Daftar Master Tahun Ajaran
 * Status yang didukung: 'current' | 'upcoming' | 'archived'
 */
export const ACADEMIC_YEARS = [
  {
    id: '2026-2027',
    name: '2026–2027',
    shortLabel: 'TA 2026–2027',
    hijriLabel: '1447–1448 H',
    status: 'current',
    isDefault: true,
    startYear: 2026,
    endYear: 2027,
    description:
      'Periode tahun ajaran aktif saat ini. Memuat seluruh data operasional 2026–2027.',
  },
  {
    id: '2027-2028',
    name: '2027–2028',
    shortLabel: 'TA 2027–2028',
    // Keterangan tahun Hijriah hanya ditampilkan apabila sudah dikonfirmasi resmi oleh pengurus
    hijriLabel: process.env.NEXT_PUBLIC_TA_2027_2028_HIJRI?.trim() || null,
    status: 'upcoming',
    isDefault: false,
    startYear: 2027,
    endYear: 2028,
    description:
      'Periode tahun ajaran baru (upcoming). Dimulai dalam keadaan kosong dan terpisah sepenuhnya dari data 2026–2027.',
  },
];

export const ACADEMIC_YEAR_STATUS_META = {
  current: {
    label: 'Periode Aktif',
    shortBadge: 'Aktif',
    badgeClass: 'bg-[#E8F5F3] text-[#1D7A6F] border-[#C8E3DC]',
    dotClass: 'bg-[#1D7A6F]',
  },
  upcoming: {
    label: 'Periode Mendatang',
    shortBadge: 'Baru',
    badgeClass: 'bg-[#FAF3E6] text-[#8C6D23] border-[#E8D5A7]',
    dotClass: 'bg-[#C6A66B]',
  },
  archived: {
    label: 'Arsip Periode',
    shortBadge: 'Arsip',
    badgeClass: 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]',
    dotClass: 'bg-[#6B7280]',
  },
};

export const DEFAULT_ACADEMIC_YEAR =
  ACADEMIC_YEARS.find((y) => y.isDefault) || ACADEMIC_YEARS[0];

export const DEFAULT_ACADEMIC_YEAR_ID = DEFAULT_ACADEMIC_YEAR.id;

/**
 * Normalisasi format ID tahun ajaran (menerima tanda hubung biasa, en-dash, spasi, slash)
 * Contoh: "2026–2027", "2026 / 2027" -> "2026-2027"
 */
export function normalizeAcademicYearId(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .trim()
    .replace(/[–—/]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/^ta\s+/i, '');
}

/**
 * Validasi ketat ID tahun ajaran terhadap daftar master ACADEMIC_YEARS.
 * Digunakan baik di sisi server (API Route) maupun frontend.
 */
export function isValidAcademicYearId(raw) {
  const normalized = normalizeAcademicYearId(raw);
  if (!normalized) return false;
  return ACADEMIC_YEARS.some((y) => y.id === normalized);
}

/**
 * Resolve ID tahun ajaran untuk kebutuhan tampilan halaman.
 * Jika kosong atau tidak dikenali, kembali aman ke periode default (2026-2027).
 */
export function resolveAcademicYearId(raw) {
  const normalized = normalizeAcademicYearId(raw);
  if (normalized && isValidAcademicYearId(normalized)) {
    return normalized;
  }
  return DEFAULT_ACADEMIC_YEAR_ID;
}

/**
 * Ambil objek konfigurasi lengkap tahun ajaran berdasarkan ID.
 */
export function getAcademicYear(rawId) {
  const id = resolveAcademicYearId(rawId);
  const found = ACADEMIC_YEARS.find((y) => y.id === id) || DEFAULT_ACADEMIC_YEAR;
  const statusMeta = ACADEMIC_YEAR_STATUS_META[found.status] || ACADEMIC_YEAR_STATUS_META.current;
  const fullLabel = found.hijriLabel
    ? `Tahun Ajaran ${found.hijriLabel} / ${found.name} M`
    : `Tahun Ajaran ${found.name} M`;

  return {
    ...found,
    statusMeta,
    fullLabel,
    compactLabel: found.hijriLabel
      ? `${found.name} (${found.hijriLabel})`
      : found.name,
  };
}

/**
 * Daftar seluruh periode tahun ajaran ter-enrich dengan metadata tampilan.
 */
export function getAllAcademicYears() {
  return ACADEMIC_YEARS.map((y) => getAcademicYear(y.id));
}

/**
 * Ekstrak tahunAjaran dari objek searchParams Next.js (plain object atau URLSearchParams).
 */
export function extractAcademicYearFromSearchParams(searchParams) {
  if (!searchParams) return DEFAULT_ACADEMIC_YEAR_ID;
  let raw = null;
  if (typeof searchParams.get === 'function') {
    raw = searchParams.get(ACADEMIC_YEAR_PARAM);
  } else if (typeof searchParams === 'object') {
    const val = searchParams[ACADEMIC_YEAR_PARAM];
    raw = Array.isArray(val) ? val[0] : val;
  }
  return resolveAcademicYearId(raw);
}

/**
 * Tambahkan atau perbarui query parameter `tahunAjaran` pada href internal
 * sambil MEMPERTAHANKAN seluruh query parameter lain (mis. `tab=jurnal`) dan hash (#...).
 */
export function buildHrefWithAcademicYear(href, academicYearId) {
  if (!href || typeof href !== 'string') return href;
  if (/^(https?:|mailto:|tel:|#)/i.test(href)) return href;

  const yearId = resolveAcademicYearId(academicYearId);
  const [pathAndQuery, hashPart] = href.split('#');
  const [pathname, queryPart] = pathAndQuery.split('?');

  const params = new URLSearchParams(queryPart || '');
  params.set(ACADEMIC_YEAR_PARAM, yearId);

  const queryString = params.toString();
  const hashSuffix = hashPart ? `#${hashPart}` : '';
  return `${pathname}${queryString ? `?${queryString}` : ''}${hashSuffix}`;
}
