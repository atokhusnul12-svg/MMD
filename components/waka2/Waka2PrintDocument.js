'use client';

import React, { useMemo } from 'react';
import { FormalPrintDocument } from '@/components/PrintHeaderFooter';

function groupMembersByClass(members) {
  const map = new Map();
  for (const m of members) {
    const kelas = m.kelas && m.kelas !== '-' ? m.kelas : 'Umum / Lainnya';
    if (!map.has(kelas)) map.set(kelas, []);
    map.get(kelas).push(m);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'id', { numeric: true }))
    .map(([kelasLabel, rows]) => ({
      kelasLabel,
      rows: rows.sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    }));
}

export default function Waka2PrintDocument({
  tahunAjaran,
  program,
  members = [],
  availableMonths = [],
  monthlyAggregates = [],
  summary = {},
  printConfig,
}) {
  const mode = printConfig?.mode || 'global'; // 'global' | 'month'
  const selectedMonthId =
    printConfig?.monthId || availableMonths[availableMonths.length - 1]?.id || '';
  const monthFormat = printConfig?.monthFormat || 'presensi'; // 'presensi' | 'blanko'
  const kelasFilter = printConfig?.kelas || 'ALL';

  const selectedMonthObj = useMemo(
    () =>
      availableMonths.find((m) => m.id === selectedMonthId) ||
      availableMonths[availableMonths.length - 1] ||
      null,
    [availableMonths, selectedMonthId]
  );

  const filteredMembers = useMemo(() => {
    let list = members;
    if (kelasFilter !== 'ALL') {
      list = list.filter((m) => m.kelas === kelasFilter);
    }
    if (mode === 'month' && selectedMonthObj && monthFormat === 'presensi') {
      list = list.filter((m) => Boolean(m.monthlyRecords?.[selectedMonthObj.id]));
    }
    return list;
  }, [members, kelasFilter, mode, selectedMonthObj, monthFormat]);

  const grouped = useMemo(() => groupMembersByClass(filteredMembers), [filteredMembers]);

  const kelasText = kelasFilter === 'ALL' ? 'Semua Kelas' : `Kelas ${kelasFilter}`;

  // =========================================================================
  // MODE PER BULAN (PRESENSI USBU' 1-4 ATAU BLANKO ABSENSI KOSONG)
  // =========================================================================
  if (mode === 'month' && selectedMonthObj) {
    const isBlanko = monthFormat === 'blanko';
    const docTitle = isBlanko
      ? `DAFTAR HADIR / BLANKO ABSENSI ${program.name.toUpperCase()}`
      : `DATA PRESENSI ${program.name.toUpperCase()}`;

    const monthAgg = monthlyAggregates.find((a) => a.monthId === selectedMonthObj.id);

    return (
      <FormalPrintDocument
        id="print-doc-waka2"
        title={docTitle}
        subtitle={`BULAN ${selectedMonthObj.name.toUpperCase()}`}
        tahunAjaran={tahunAjaran}
        filterInfo={`${program.tingkat} • ${kelasText}`}
        totalInfo={
          isBlanko
            ? `${filteredMembers.length} Santri`
            : `${filteredMembers.length} Santri | Kehadiran: ${
                monthAgg?.rasioKehadiranTotal !== undefined ? `${monthAgg.rasioKehadiranTotal}%` : '—'
              }`
        }
        signatures={{
          leftTitle: 'Mengetahui,',
          leftRole: 'Kepala MMD Darussalamah',
          rightRole: 'WAKA II Bidang Pengembangan',
        }}
      >
        {grouped.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '12mm 0', fontStyle: 'italic' }}>
            Tidak ada data anggota untuk bulan {selectedMonthObj.name}.
          </p>
        ) : (
          <table className="print-formal-table">
            <tbody>
              {grouped.map((grp) => (
                <React.Fragment key={grp.kelasLabel}>
                  <tr className="print-group-row">
                    <td colSpan={isBlanko ? 8 : 12}>KELAS {grp.kelasLabel.toUpperCase()}</td>
                  </tr>
                  {isBlanko ? (
                    <tr>
                      <th style={{ width: '6%' }}>NO</th>
                      <th style={{ width: '35%' }}>NAMA SANTRI</th>
                      <th style={{ width: '13%' }}>DOMISILI</th>
                      <th style={{ width: '7%' }}>U-1</th>
                      <th style={{ width: '7%' }}>U-2</th>
                      <th style={{ width: '7%' }}>U-3</th>
                      <th style={{ width: '7%' }}>U-4</th>
                      <th style={{ width: '18%' }}>KETERANGAN</th>
                    </tr>
                  ) : (
                    <tr>
                      <th style={{ width: '5%' }}>NO</th>
                      <th style={{ width: '33%' }}>NAMA SANTRI</th>
                      <th style={{ width: '12%' }}>DOMISILI</th>
                      <th style={{ width: '5.5%' }}>U-1</th>
                      <th style={{ width: '5.5%' }}>U-2</th>
                      <th style={{ width: '5.5%' }}>U-3</th>
                      <th style={{ width: '5.5%' }}>U-4</th>
                      <th style={{ width: '5%' }}>H</th>
                      <th style={{ width: '5%' }}>S</th>
                      <th style={{ width: '5%' }}>I</th>
                      <th style={{ width: '5%' }}>A</th>
                      <th style={{ width: '8%' }}>%</th>
                    </tr>
                  )}
                  {grp.rows.map((m, idx) => {
                    const rec = m.monthlyRecords?.[selectedMonthObj.id];
                    const usbu = rec?.usbu || [];
                    if (isBlanko) {
                      return (
                        <tr key={m.id || `${grp.kelasLabel}-${idx}`}>
                          <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                          <td>{m.nama}</td>
                          <td style={{ textAlign: 'center' }}>{m.domisili}</td>
                          <td style={{ height: '18pt' }}>&nbsp;</td>
                          <td style={{ height: '18pt' }}>&nbsp;</td>
                          <td style={{ height: '18pt' }}>&nbsp;</td>
                          <td style={{ height: '18pt' }}>&nbsp;</td>
                          <td style={{ height: '18pt' }}>&nbsp;</td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={m.id || `${grp.kelasLabel}-${idx}`}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td>{m.nama}</td>
                        <td style={{ textAlign: 'center' }}>{m.domisili}</td>
                        {[0, 1, 2, 3].map((uIdx) => (
                          <td key={uIdx} style={{ textAlign: 'center' }}>
                            {usbu[uIdx]?.status || '-'}
                          </td>
                        ))}
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{rec?.hadir ?? 0}</td>
                        <td style={{ textAlign: 'center' }}>{rec?.sakit ?? 0}</td>
                        <td style={{ textAlign: 'center' }}>{rec?.izin ?? 0}</td>
                        <td style={{ textAlign: 'center' }}>{rec?.alpa ?? 0}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>
                          {rec?.persenHadirText || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}

        {!isBlanko && (
          <p style={{ fontSize: '8.2pt', marginTop: '2mm', fontStyle: 'italic' }}>
            Keterangan kode presensi: H = Hadir, S = Sakit, I = Izin, A = Alpa / Ghaib, U-1 s.d. U-4 = Pertemuan Usbu&apos; 1 hingga 4.
          </p>
        )}
      </FormalPrintDocument>
    );
  }

  // =========================================================================
  // MODE GLOBAL (REKAPITULASI SEMUA BULAN + DAFTAR PRESENSI PER KELAS)
  // =========================================================================
  return (
    <FormalPrintDocument
      id="print-doc-waka2"
      title={`REKAPITULASI PRESENSI ${program.name.toUpperCase()}`}
      subtitle={`WAKA II BIDANG PENGEMBANGAN (${availableMonths.length} BULAN TERDATA)`}
      tahunAjaran={tahunAjaran}
      filterInfo={`${program.tingkat} • ${kelasText}`}
      totalInfo={`${filteredMembers.length} Santri | Kehadiran Keseluruhan: ${summary.persenKehadiranKeseluruhan || '0%'}`}
      signatures={{
        leftTitle: 'Mengetahui,',
        leftRole: 'Kepala MMD Darussalamah',
        rightRole: 'WAKA II Bidang Pengembangan',
      }}
    >
      {/* Bagian I: Rekapitulasi Bulanan */}
      {monthlyAggregates.length > 0 && (
        <div className="print-avoid-break">
          <h3 className="print-section-heading">I. Rekapitulasi Kehadiran per Bulan</h3>
          <table className="print-formal-table">
            <thead>
              <tr>
                <th style={{ width: '26%' }}>Bulan</th>
                <th style={{ width: '12%' }}>Santri</th>
                <th style={{ width: '12%' }}>Hadir (H)</th>
                <th style={{ width: '12%' }}>Sakit (S)</th>
                <th style={{ width: '12%' }}>Izin (I)</th>
                <th style={{ width: '12%' }}>Alpa (A)</th>
                <th style={{ width: '14%' }}>% Hadir</th>
              </tr>
            </thead>
            <tbody>
              {monthlyAggregates.map((agg) => (
                <tr key={agg.monthId}>
                  <td>{agg.monthName}</td>
                  <td style={{ textAlign: 'center' }}>{agg.totalSantriValid}</td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{agg.totalHadirSemua}</td>
                  <td style={{ textAlign: 'center' }}>{agg.totalSakitSemua}</td>
                  <td style={{ textAlign: 'center' }}>{agg.totalIzinSemua}</td>
                  <td style={{ textAlign: 'center' }}>{agg.totalAlpaSemua}</td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{agg.rasioKehadiranTotal}%</td>
                </tr>
              ))}
              <tr className="print-total-row">
                <td>TOTAL KESELURUHAN</td>
                <td style={{ textAlign: 'center' }}>{summary.totalSantri || 0}</td>
                <td style={{ textAlign: 'center' }}>{summary.totalHadirSemua || 0}</td>
                <td style={{ textAlign: 'center' }}>{summary.totalSakitSemua || 0}</td>
                <td style={{ textAlign: 'center' }}>{summary.totalIzinSemua || 0}</td>
                <td style={{ textAlign: 'center' }}>{summary.totalAlpaSemua || 0}</td>
                <td style={{ textAlign: 'center' }}>{summary.persenKehadiranKeseluruhan || '0%'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian II: Daftar Presensi Rinci Per Kelas */}
      <h3 className="print-section-heading">
        II. Daftar Rekapitulasi Presensi Anggota ({filteredMembers.length} Santri)
      </h3>

      {grouped.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '10mm 0', fontStyle: 'italic' }}>
          Tidak ada data anggota untuk kriteria yang dipilih.
        </p>
      ) : (
        <table className="print-formal-table">
          <tbody>
            {grouped.map((grp) => (
              <React.Fragment key={grp.kelasLabel}>
                <tr className="print-group-row">
                  <td colSpan={9}>KELAS {grp.kelasLabel.toUpperCase()}</td>
                </tr>
                <tr>
                  <th style={{ width: '6%' }}>NO</th>
                  <th style={{ width: '36%' }}>NAMA SANTRI</th>
                  <th style={{ width: '13%' }}>DOMISILI</th>
                  <th style={{ width: '7%' }}>H</th>
                  <th style={{ width: '7%' }}>S</th>
                  <th style={{ width: '7%' }}>I</th>
                  <th style={{ width: '7%' }}>A</th>
                  <th style={{ width: '8%' }}>TOTAL</th>
                  <th style={{ width: '9%' }}>% HADIR</th>
                </tr>
                {grp.rows.map((m, idx) => (
                  <tr key={m.id || `${grp.kelasLabel}-g-${idx}`}>
                    <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td>{m.nama}</td>
                    <td style={{ textAlign: 'center' }}>{m.domisili}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{m.overall?.totalHadir ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>{m.overall?.totalSakit ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>{m.overall?.totalIzin ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>{m.overall?.totalAlpa ?? 0}</td>
                    <td style={{ textAlign: 'center' }}>{m.overall?.totalPertemuanValid ?? 0}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>
                      {m.overall?.persenHadirText || '—'}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      )}
    </FormalPrintDocument>
  );
}
