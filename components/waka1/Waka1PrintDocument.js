'use client';

import React, { useMemo } from 'react';
import { FormalPrintDocument } from '@/components/PrintHeaderFooter';

const TINGKAT_ORDER = ['MA', 'MTs', 'MI'];

const CLASS_GROUP_PRIORITY = {
  MA: ['3 MA', '2 MA', '1 MA'],
  MTs: ['3 MTS', '2 MTS', '1 MTS'],
  MI: ['6 MI', '5 MI', 'MIS'],
};

function parseStudentClassForDoc(tingkat, rawKelas) {
  const k = String(rawKelas || '').trim();
  const tUpper = String(tingkat || '').trim().toUpperCase();

  if (k.toUpperCase().includes('MIS')) {
    return { groupLabel: 'MIS', lokal: 'A' };
  }

  const m = k.match(/^(\d+)\s*([A-Za-z]+)?$/);
  if (m) {
    const num = m[1];
    const lokal = (m[2] || '').toUpperCase();
    const suffix = tUpper === 'MTS' ? 'MTS' : tUpper === 'MA' ? 'MA' : 'MI';
    return { groupLabel: `${num} ${suffix}`, lokal };
  }

  return { groupLabel: k || tUpper, lokal: '' };
}

function groupStudentsForFormalDoc(students, tingkatFilter = 'ALL') {
  const allowedTingkat =
    tingkatFilter === 'ALL' ? TINGKAT_ORDER : TINGKAT_ORDER.filter((t) => t === tingkatFilter);

  const sections = [];

  for (const tingkat of allowedTingkat) {
    const tStudents = students.filter((s) => s.tingkat === tingkat);
    if (tStudents.length === 0) continue;

    const groupsMap = new Map();
    for (const s of tStudents) {
      const { groupLabel, lokal } = parseStudentClassForDoc(s.tingkat, s.kelas);
      if (!groupsMap.has(groupLabel)) {
        groupsMap.set(groupLabel, []);
      }
      groupsMap.get(groupLabel).push({ ...s, _lokal: lokal });
    }

    const priority = CLASS_GROUP_PRIORITY[tingkat] || [];
    const sortedGroupLabels = Array.from(groupsMap.keys()).sort((a, b) => {
      const ia = priority.indexOf(a);
      const ib = priority.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'id');
    });

    const groups = sortedGroupLabels.map((groupLabel) => {
      const rows = groupsMap.get(groupLabel).sort((a, b) => {
        if (a._lokal !== b._lokal) return a._lokal.localeCompare(b._lokal, 'id');
        return a.nama.localeCompare(b.nama, 'id');
      });
      return { groupLabel, rows };
    });

    sections.push({
      tingkat,
      tingkatDisplay: tingkat === 'MTs' ? 'MTS' : tingkat,
      total: tStudents.length,
      groups,
    });
  }

  return sections;
}

function renderMonthlyDataTables(sections, monthObj, pageBreakByTingkat) {
  const hasDetailNumbers = sections.some((sec) =>
    sec.groups.some((g) => g.rows.some((r) => Boolean(r.takziranDetail?.[monthObj.id])))
  );

  return sections.map((sec, sIdx) => (
    <div
      key={`data-${sec.tingkat}`}
      className={sIdx > 0 && pageBreakByTingkat ? 'print-page-break' : ''}
    >
      <div className="print-tingkat-heading">{sec.tingkatDisplay}</div>

      <table className="print-formal-table">
        <tbody>
          {sec.groups.map((grp) => (
            <React.Fragment key={grp.groupLabel}>
              <tr className="print-group-row">
                <td colSpan={hasDetailNumbers ? 7 : 6}>{grp.groupLabel}</td>
              </tr>
              <tr>
                <th style={{ width: '7%' }}>NO</th>
                <th style={{ width: hasDetailNumbers ? '37%' : '40%' }}>NAMA</th>
                <th style={{ width: '13%' }}>DOMISILI</th>
                <th style={{ width: '9%' }}>LOKAL</th>
                {hasDetailNumbers ? (
                  <>
                    <th style={{ width: '11%' }}>ABSTAIN</th>
                    <th style={{ width: '13%' }}>KEHADIRAN</th>
                    <th style={{ width: '10%' }}>HARI</th>
                  </>
                ) : (
                  <>
                    <th style={{ width: '13%' }}>STATUS</th>
                    <th style={{ width: '18%' }}>TOTAL BULAN</th>
                  </>
                )}
              </tr>
              {grp.rows.map((row, rIdx) => {
                const det = row.takziranDetail?.[monthObj.id];
                return (
                  <tr key={row.id || `${grp.groupLabel}-${rIdx}`}>
                    <td style={{ textAlign: 'center' }}>{rIdx + 1}</td>
                    <td>{row.nama}</td>
                    <td style={{ textAlign: 'center' }}>{row.domisili}</td>
                    <td style={{ textAlign: 'center' }}>{row._lokal || '-'}</td>
                    {hasDetailNumbers ? (
                      <>
                        <td style={{ textAlign: 'center' }}>{det ? det.abstain : '-'}</td>
                        <td style={{ textAlign: 'center' }}>{det ? det.kehadiran : '-'}</td>
                        <td style={{ textAlign: 'center' }}>{det ? det.hari : '-'}</td>
                      </>
                    ) : (
                      <>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>TAKZIR</td>
                        <td style={{ textAlign: 'center' }}>
                          {row.totalTakziran ?? row.jmlBulanTakziran ?? 1} Bulan
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  ));
}

function renderMonthlyAbsenTables(sections, pageBreakByTingkat) {
  return sections.map((sec, sIdx) => (
    <div
      key={`absen-${sec.tingkat}`}
      className={sIdx > 0 && pageBreakByTingkat ? 'print-page-break' : ''}
    >
      <div className="print-tingkat-heading">{sec.tingkatDisplay}</div>

      <table className="print-formal-table">
        <tbody>
          {sec.groups.map((grp) => (
            <React.Fragment key={grp.groupLabel}>
              <tr className="print-group-row">
                <td colSpan={6}>{grp.groupLabel}</td>
              </tr>
              <tr>
                <th style={{ width: '7%' }}>NO</th>
                <th style={{ width: '37%' }}>NAMA</th>
                <th style={{ width: '9%' }}>LOKAL</th>
                <th style={{ width: '13%' }}>DOMISILI</th>
                <th style={{ width: '15%' }}>KEHADIRAN</th>
                <th style={{ width: '19%' }}>PERNYATAAN</th>
              </tr>
              {grp.rows.map((row, rIdx) => (
                <tr key={row.id || `${grp.groupLabel}-abs-${rIdx}`}>
                  <td style={{ textAlign: 'center' }}>{rIdx + 1}</td>
                  <td>{row.nama}</td>
                  <td style={{ textAlign: 'center' }}>{row._lokal || '-'}</td>
                  <td style={{ textAlign: 'center' }}>{row.domisili}</td>
                  <td style={{ height: '18pt' }}>&nbsp;</td>
                  <td style={{ height: '18pt' }}>&nbsp;</td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  ));
}

export default function Waka1PrintDocument({
  tahunAjaran,
  students = [],
  bulanList = [],
  monthlyCounts = {},
  tingkatStats = {},
  summary = {},
  printConfig,
}) {
  const mode = printConfig?.mode || 'global'; // 'global' | 'month'
  const selectedMonthId = printConfig?.monthId || bulanList[bulanList.length - 1]?.id || '';
  const monthFormat = printConfig?.monthFormat || 'data'; // 'data' | 'absen' | 'both'
  const globalScope = printConfig?.globalScope || 'takzir_only'; // 'takzir_only' | 'khusus_only' | 'all_students'
  const tingkatFilter = printConfig?.tingkat || 'ALL';
  const pageBreakByTingkat = printConfig?.pageBreakByTingkat ?? true;

  const selectedMonthObj = useMemo(
    () => bulanList.find((b) => b.id === selectedMonthId) || bulanList[bulanList.length - 1] || null,
    [bulanList, selectedMonthId]
  );

  const filteredStudents = useMemo(() => {
    if (mode === 'month' && selectedMonthObj) {
      return students.filter((s) => Boolean(s.takziranBulanan?.[selectedMonthObj.id]));
    }
    if (globalScope === 'takzir_only') {
      return students.filter((s) => !s.isBebasTakziran);
    }
    if (globalScope === 'khusus_only') {
      return students.filter((s) => s.isPerhatianKhusus);
    }
    return students;
  }, [students, mode, selectedMonthObj, globalScope]);

  const sections = useMemo(
    () => groupStudentsForFormalDoc(filteredStudents, tingkatFilter),
    [filteredStudents, tingkatFilter]
  );

  const printedCount = useMemo(
    () => sections.reduce((acc, s) => acc + s.total, 0),
    [sections]
  );

  const tingkatText =
    tingkatFilter === 'ALL' ? 'Semua Tingkat (MA, MTs, MI)' : `Tingkat ${tingkatFilter}`;

  // =========================================================================
  // MODE PER BULAN (FORMAT PERSIS DOKUMEN .DOC RESMI WAKA I)
  // =========================================================================
  if (mode === 'month' && selectedMonthObj) {
    const monthLabelUpper = selectedMonthObj.name.toUpperCase();
    const docTitle =
      monthFormat === 'absen'
        ? 'ABSEN SISWA TIDAK AKTIF MUSYAWAROH SORE'
        : 'DATA SISWA TIDAK AKTIF MUSYAWAROH SORE';

    return (
      <FormalPrintDocument
        id="print-doc-waka1"
        title={docTitle}
        subtitle={`BULAN ${monthLabelUpper}`}
        tahunAjaran={tahunAjaran}
        filterInfo={tingkatText}
        totalInfo={`${printedCount} Santri (${sections.map((s) => `${s.tingkat}: ${s.total}`).join(', ') || '0'})`}
        signatures={{
          leftTitle: 'Mengetahui,',
          leftRole: 'Kepala MMD Darussalamah',
          rightRole: 'WAKA I Bidang Kesiswaan',
        }}
      >
        {sections.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '12mm 0', fontStyle: 'italic' }}>
            Tidak ada data santri terkena takziran pada bulan {selectedMonthObj.name}.
          </p>
        ) : (
          <>
            {(monthFormat === 'data' || monthFormat === 'both') &&
              renderMonthlyDataTables(sections, selectedMonthObj, pageBreakByTingkat)}

            {monthFormat === 'absen' &&
              renderMonthlyAbsenTables(sections, pageBreakByTingkat)}

            {monthFormat === 'both' && (
              <div className="print-page-break">
                <div className="print-doc-title-block">
                  <h2 className="print-doc-title">ABSEN SISWA TIDAK AKTIF MUSYAWAROH SORE</h2>
                  <p className="print-doc-subtitle">BULAN {monthLabelUpper}</p>
                </div>
                {renderMonthlyAbsenTables(sections, pageBreakByTingkat)}
              </div>
            )}
          </>
        )}
      </FormalPrintDocument>
    );
  }

  // =========================================================================
  // MODE GLOBAL (REKAPITULASI SEMUA BULAN + DAFTAR SANTRI FORMAL)
  // =========================================================================
  const scopeLabelMap = {
    takzir_only: 'Santri Kena Takziran (1+ Bulan)',
    khusus_only: 'Santri Perhatian Khusus (3+ Bulan)',
    all_students: 'Seluruh Santri Terdata',
  };

  return (
    <FormalPrintDocument
      id="print-doc-waka1"
      title="REKAPITULASI GLOBAL DATA SANTRI & TAKZIRAN"
      subtitle={`WAKA I BIDANG KESISWAAN (${bulanList.length} BULAN HIJRIYAH)`}
      tahunAjaran={tahunAjaran}
      filterInfo={`${scopeLabelMap[globalScope]} • ${tingkatText}`}
      totalInfo={`Menampilkan ${printedCount} dari ${summary.totalSiswa || students.length} Santri`}
      signatures={{
        leftTitle: 'Mengetahui,',
        leftRole: 'Kepala MMD Darussalamah',
        rightRole: 'WAKA I Bidang Kesiswaan',
      }}
    >
      {/* Bagian I: Rekapitulasi Tingkat & Tren Bulanan */}
      <div className="print-avoid-break">
        <h3 className="print-section-heading">I. Ringkasan Kedisiplinan per Tingkat Madrasah</h3>
        <table className="print-formal-table">
          <thead>
            <tr>
              <th style={{ width: '22%' }}>Tingkat</th>
              <th style={{ width: '19%' }}>Jumlah Santri</th>
              <th style={{ width: '20%' }}>Bebas Takziran</th>
              <th style={{ width: '19%' }}>Kena Takziran</th>
              <th style={{ width: '20%' }}>Persentase Tertib</th>
            </tr>
          </thead>
          <tbody>
            {['MA', 'MTs', 'MI'].map((t) => {
              const st = tingkatStats[t] || { total: 0, bebas: 0, takzir: 0 };
              const pct = st.total > 0 ? ((st.bebas / st.total) * 100).toFixed(1) : '0.0';
              return (
                <tr key={t}>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{t}</td>
                  <td style={{ textAlign: 'center' }}>{st.total}</td>
                  <td style={{ textAlign: 'center' }}>{st.bebas}</td>
                  <td style={{ textAlign: 'center' }}>{st.takzir}</td>
                  <td style={{ textAlign: 'center' }}>{pct}%</td>
                </tr>
              );
            })}
            <tr className="print-total-row">
              <td style={{ textAlign: 'center' }}>TOTAL KESELURUHAN</td>
              <td style={{ textAlign: 'center' }}>{summary.totalSiswa || 0}</td>
              <td style={{ textAlign: 'center' }}>{summary.totalBebasTakziran || 0}</td>
              <td style={{ textAlign: 'center' }}>{summary.totalKenaTakziran || 0}</td>
              <td style={{ textAlign: 'center' }}>{summary.persenDisiplin || '0%'}</td>
            </tr>
          </tbody>
        </table>

        <h3 className="print-section-heading">II. Rekapitulasi Jumlah Santri Takzir per Bulan</h3>
        <table className="print-formal-table">
          <thead>
            <tr>
              {bulanList.map((b) => (
                <th key={b.id}>{b.shortName || b.name}</th>
              ))}
              <th>Perhatian Khusus (3+)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {bulanList.map((b) => (
                <td key={b.id} style={{ textAlign: 'center', fontWeight: 700 }}>
                  {monthlyCounts[b.id] || 0}
                </td>
              ))}
              <td style={{ textAlign: 'center', fontWeight: 700 }}>
                {summary.totalPerhatianKhusus || 0}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bagian III: Daftar Santri Rinci */}
      <h3 className="print-section-heading">
        III. Daftar Rinci — {scopeLabelMap[globalScope]} ({printedCount} Santri)
      </h3>

      {sections.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '10mm 0', fontStyle: 'italic' }}>
          Tidak ada data santri yang cocok dengan opsi cetak yang dipilih.
        </p>
      ) : (
        sections.map((sec, sIdx) => (
          <div
            key={`global-${sec.tingkat}`}
            className={sIdx > 0 && pageBreakByTingkat ? 'print-page-break' : ''}
          >
            <div className="print-tingkat-heading">{sec.tingkatDisplay}</div>
            <table className="print-formal-table">
              <tbody>
                {sec.groups.map((grp) => (
                  <React.Fragment key={grp.groupLabel}>
                    <tr className="print-group-row">
                      <td colSpan={6}>{grp.groupLabel}</td>
                    </tr>
                    <tr>
                      <th style={{ width: '6%' }}>NO</th>
                      <th style={{ width: '33%' }}>NAMA SANTRI</th>
                      <th style={{ width: '11%' }}>DOMISILI</th>
                      <th style={{ width: '7%' }}>LOKAL</th>
                      <th style={{ width: '10%' }}>TOTAL</th>
                      <th style={{ width: '33%' }}>RINCIAN BULAN TAKZIRAN</th>
                    </tr>
                    {grp.rows.map((row, rIdx) => {
                      const totalBulan = row.totalTakziran ?? row.jmlBulanTakziran ?? 0;
                      const activeBulanNames = bulanList
                        .filter((b) => Boolean(row.takziranBulanan?.[b.id]))
                        .map((b) => b.shortName || b.name);
                      return (
                        <tr key={row.id || `${grp.groupLabel}-g-${rIdx}`}>
                          <td style={{ textAlign: 'center' }}>{rIdx + 1}</td>
                          <td>{row.nama}</td>
                          <td style={{ textAlign: 'center' }}>{row.domisili}</td>
                          <td style={{ textAlign: 'center' }}>{row._lokal || '-'}</td>
                          <td style={{ textAlign: 'center', fontWeight: totalBulan >= 3 ? 700 : 400 }}>
                            {totalBulan === 0 ? 'Bebas' : `${totalBulan} Bln`}
                          </td>
                          <td>
                            {activeBulanNames.length > 0 ? activeBulanNames.join(', ') : 'Tertib'}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ))
      )}
    </FormalPrintDocument>
  );
}
