'use client';

import React, { createContext, useContext, useCallback, useMemo, Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ACADEMIC_YEAR_PARAM,
  DEFAULT_ACADEMIC_YEAR_ID,
  buildHrefWithAcademicYear,
  getAcademicYear,
  getAllAcademicYears,
  resolveAcademicYearId,
} from '@/lib/academicYears';

const AcademicYearContext = createContext({
  academicYearId: DEFAULT_ACADEMIC_YEAR_ID,
  academicYear: getAcademicYear(DEFAULT_ACADEMIC_YEAR_ID),
  allYears: getAllAcademicYears(),
  isDefaultYear: true,
  setAcademicYear: () => {},
  withYear: (href) => href,
});

function AcademicYearProviderInner({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawParam = searchParams.get(ACADEMIC_YEAR_PARAM);
  const academicYearId = resolveAcademicYearId(rawParam);
  const academicYear = useMemo(() => getAcademicYear(academicYearId), [academicYearId]);
  const allYears = useMemo(() => getAllAcademicYears(), []);

  /**
   * Ubah Tahun Ajaran aktif dengan mempertahankan seluruh query param lain
   * (misal `tab=jurnal` di WAKA II) agar pengalaman pengguna konsisten dan URL dapat dibagikan.
   */
  const setAcademicYear = useCallback(
    (nextYearId) => {
      const resolved = resolveAcademicYearId(nextYearId);
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set(ACADEMIC_YEAR_PARAM, resolved);
      const qs = nextParams.toString();
      const targetUrl = qs ? `${pathname}?${qs}` : pathname;
      router.push(targetUrl);
    },
    [pathname, router, searchParams]
  );

  const withYear = useCallback(
    (href) => buildHrefWithAcademicYear(href, academicYearId),
    [academicYearId]
  );

  const value = useMemo(
    () => ({
      academicYearId,
      academicYear,
      allYears,
      isDefaultYear: academicYearId === DEFAULT_ACADEMIC_YEAR_ID,
      setAcademicYear,
      withYear,
    }),
    [academicYearId, academicYear, allYears, setAcademicYear, withYear]
  );

  return (
    <AcademicYearContext.Provider value={value}>
      {children}
    </AcademicYearContext.Provider>
  );
}

/**
 * Provider dibungkus Suspense agar 100% kompatibel dengan Next.js 16 `cacheComponents: true`
 * saat static shell / prerender tanpa memblokir route.
 */
export function AcademicYearProvider({ children }) {
  return (
    <Suspense
      fallback={
        <AcademicYearContext.Provider
          value={{
            academicYearId: DEFAULT_ACADEMIC_YEAR_ID,
            academicYear: getAcademicYear(DEFAULT_ACADEMIC_YEAR_ID),
            allYears: getAllAcademicYears(),
            isDefaultYear: true,
            setAcademicYear: () => {},
            withYear: (href) => href,
          }}
        >
          {children}
        </AcademicYearContext.Provider>
      }
    >
      <AcademicYearProviderInner>{children}</AcademicYearProviderInner>
    </Suspense>
  );
}

export function useAcademicYear() {
  return useContext(AcademicYearContext);
}
