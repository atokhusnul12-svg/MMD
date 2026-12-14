import { getDataLinksForYear } from './dataLinks';
import { DEFAULT_ACADEMIC_YEAR_ID, resolveAcademicYearId } from './academicYears';
import {
  getAnggotaData,
  getBahsuData,
  getKalenderData,
} from './fetchCSV';

/**
 * Mengambil seluruh data awal Dashboard WAKA III di sisi server per Tahun Ajaran.
 * - Master Anggota LBM tetap dimuat (tidak duplikat), dengan riwayat delegasi
 *   dihitung khusus untuk periode terpilih.
 * - Bahsu dan Kalender sepenuhnya terisolasi per Tahun Ajaran.
 * - Data Keuangan TIDAK dimuat di sini karena halaman Keuangan khusus Administrator.
 */
export async function getInitialServerData(options = {}) {
  const yearId = resolveAcademicYearId(options.tahunAjaran || DEFAULT_ACADEMIC_YEAR_ID);
  const revalidate = options.revalidate ?? 60;
  const links = getDataLinksForYear(yearId);

  const initial = {
    tahunAjaran: yearId,
    anggotaData: null,
    keuanganData: null,
    bahsuData: null,
    kalenderData: null,
    anggotaTotal: null,
    bahsuTotal: null,
  };

  try {
    const [resBahsu, resKalender] = await Promise.allSettled([
      getBahsuData(links.bahsu.csvUrl, {
        revalidate,
        tahunAjaran: yearId,
        usesSharedSheetFilter: links.bahsu.usesSharedSheetFilter,
      }),
      getKalenderData(links.kalender.csvUrl, {
        revalidate,
        tahunAjaran: yearId,
      }),
    ]);

    if (resBahsu.status === 'fulfilled') {
      initial.bahsuData = resBahsu.value;
      initial.bahsuTotal = resBahsu.value?.totalAgenda ?? 0;
    } else {
      console.warn('[serverFetch] Bahsu failed:', resBahsu.reason?.message);
    }

    if (resKalender.status === 'fulfilled') {
      initial.kalenderData = resKalender.value;
    } else {
      console.warn('[serverFetch] Kalender failed:', resKalender.reason?.message);
    }

    try {
      const anggotaVal = await getAnggotaData(links.anggota.csvUrl, {
        revalidate,
        tahunAjaran: yearId,
        historyCsvUrl: links.anggota.historyCsvUrl,
        periodBahsuEvents:
          yearId === DEFAULT_ACADEMIC_YEAR_ID ? null : initial.bahsuData?.events || [],
      });
      initial.anggotaData = anggotaVal;
      initial.anggotaTotal = anggotaVal?.total ?? 0;
    } catch (angErr) {
      console.warn('[serverFetch] Anggota failed:', angErr?.message);
    }
  } catch (err) {
    console.error('[serverFetch] Gagal memuat data awal server:', err);
  }

  return initial;
}
