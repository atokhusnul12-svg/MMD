import { getDataLinksForYear } from './dataLinks';
import {
  DEFAULT_ACADEMIC_YEAR_ID,
  getAcademicYear,
  resolveAcademicYearId,
} from './academicYears';
import {
  getAnggotaData,
  getKeuanganData,
  getBahsuData,
  getKalenderData,
} from './fetchCSV';

/**
 * PUSAT PENGAMBILAN DATA SERVER (MULTI TAHUN AJARAN)
 * ==================================================
 * Mengambil data Google Sheets di sisi server sesuai parameter `tahunAjaran`
 * dengan isolasi data penuh antar periode.
 */

const DEFAULT_REVALIDATE = 60;

/**
 * Pengambilan data Bahtsul Masail & Master Anggota LBM di server per Tahun Ajaran
 */
export async function getBahsuServerData(options = {}) {
  const revalidate = options.revalidate ?? DEFAULT_REVALIDATE;
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const yearMeta = getAcademicYear(yearId);
  const links = getDataLinksForYear(yearId);

  try {
    const [bahsuRes, anggotaRes] = await Promise.allSettled([
      getBahsuData(links.bahsu.csvUrl, {
        revalidate,
        tahunAjaran: yearId,
        usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
      }),
      getAnggotaData(links.anggota.csvUrl, {
        revalidate,
        tahunAjaran: yearId,
        historyCsvUrl: links.anggota.historyCsvUrl,
      }),
    ]);

    const data =
      bahsuRes.status === 'fulfilled'
        ? bahsuRes.value
        : {
            tahunAjaran: yearId,
            title: `JADWAL & DELEGASI BAHTSUL MASAIL (LBM) ${yearMeta.name}`,
            events: [],
            totalAgenda: 0,
            totalBelumBerangkat: 0,
            totalSudahBerangkat: 0,
            totalIzin: 0,
            isConfigured: Boolean(links.bahsu.csvUrl),
            isEmptyPeriod: true,
          };

    const anggotaList =
      anggotaRes.status === 'fulfilled' && anggotaRes.value?.anggota
        ? anggotaRes.value.anggota
        : [];

    const error =
      bahsuRes.status === 'rejected'
        ? bahsuRes.reason?.message || 'Gagal memuat jadwal & delegasi Bahtsul Masail dari Google Sheets.'
        : null;

    if (error) {
      console.warn('[sheets] Bahsu server fetch warning:', error);
    }

    return {
      tahunAjaran: yearId,
      data,
      anggotaList,
      error,
    };
  } catch (err) {
    console.error('[sheets] Error getBahsuServerData:', err);
    return {
      tahunAjaran: yearId,
      data: {
        tahunAjaran: yearId,
        title: `JADWAL & DELEGASI BAHTSUL MASAIL (LBM) ${yearMeta.name}`,
        events: [],
        totalAgenda: 0,
        totalBelumBerangkat: 0,
        totalSudahBerangkat: 0,
        totalIzin: 0,
        isConfigured: Boolean(links.bahsu.csvUrl),
        isEmptyPeriod: true,
      },
      anggotaList: [],
      error: err?.message || 'Gagal terhubung ke Google Sheets.',
    };
  }
}

/**
 * Pengambilan data Anggota LBM di server (Master Biodata + Riwayat delegasi khusus periode aktif)
 */
export async function getAnggotaServerData(options = {}) {
  const revalidate = options.revalidate ?? DEFAULT_REVALIDATE;
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const links = getDataLinksForYear(yearId);

  try {
    // Untuk periode non-default, ambil daftar event Bahsu periode tersebut
    // agar riwayat forum yang ditampilkan di profil anggota strictly milik periode terpilih.
    let periodBahsuEvents = null;
    if (yearId !== DEFAULT_ACADEMIC_YEAR_ID) {
      try {
        const bahsuForYear = await getBahsuData(links.bahsu.csvUrl, {
          revalidate,
          tahunAjaran: yearId,
          usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
        });
        periodBahsuEvents = bahsuForYear?.events || [];
      } catch {
        periodBahsuEvents = [];
      }
    }

    const data = await getAnggotaData(links.anggota.csvUrl, {
      revalidate,
      tahunAjaran: yearId,
      historyCsvUrl: links.anggota.historyCsvUrl,
      periodBahsuEvents,
    });

    return {
      tahunAjaran: yearId,
      data,
      error: null,
    };
  } catch (err) {
    console.error('[sheets] Error getAnggotaServerData:', err);
    return {
      tahunAjaran: yearId,
      data: {
        tahunAjaran: yearId,
        anggota: [],
        total: 0,
        statusCounts: {},
        isConfigured: false,
        isEmptyPeriod: true,
        isMasterShared: true,
        hasPeriodHistory: false,
      },
      error: err?.message || 'Gagal memuat data anggota dari Google Sheets.',
    };
  }
}

/**
 * Pengambilan data Kalender Kerja di server per Tahun Ajaran
 */
export async function getKalenderServerData(options = {}) {
  const revalidate = options.revalidate ?? DEFAULT_REVALIDATE;
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const links = getDataLinksForYear(yearId);

  try {
    const data = await getKalenderData(links.kalender.csvUrl, {
      revalidate,
      tahunAjaran: yearId,
    });
    return {
      tahunAjaran: yearId,
      data,
      error: null,
    };
  } catch (err) {
    console.error('[sheets] Error getKalenderServerData:', err);
    return {
      tahunAjaran: yearId,
      data: {
        tahunAjaran: yearId,
        bulanList: [],
        allActivities: [],
        totalKegiatan: 0,
        totalWaka3: 0,
        kordinatorList: [],
        isConfigured: Boolean(links.kalender.csvUrl),
        isEmptyPeriod: true,
      },
      error: err?.message || 'Gagal memuat Kalender Kerja dari Google Sheets.',
    };
  }
}

/**
 * Pengambilan data Keuangan (RAB & LPJ) di server per Tahun Ajaran
 */
export async function getKeuanganServerData(options = {}) {
  const revalidate = options.revalidate ?? DEFAULT_REVALIDATE;
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const yearMeta = getAcademicYear(yearId);
  const links = getDataLinksForYear(yearId);

  try {
    const data = await getKeuanganData(links.keuangan.csvUrl, {
      revalidate,
      tahunAjaran: yearId,
    });
    return {
      tahunAjaran: yearId,
      data,
      error: null,
    };
  } catch (err) {
    console.error('[sheets] Error getKeuanganServerData:', err);
    return {
      tahunAjaran: yearId,
      data: {
        tahunAjaran: yearId,
        rekapitulasi: [],
        total: {
          bulan: 'TOTAL',
          subsidi: 0,
          pengeluaran: 0,
          saldo: 0,
          keterangan: `Belum ada data anggaran ${yearMeta.name}`,
        },
        catatanBerikutnya: [],
        strukturFile: [],
        title: `Ringkasan RAB & LPJ MMD (${yearMeta.name})`,
        isConfigured: Boolean(links.keuangan.csvUrl),
        isEmptyPeriod: true,
      },
      error: err?.message || 'Gagal memuat rekapitulasi keuangan dari Google Sheets.',
    };
  }
}
