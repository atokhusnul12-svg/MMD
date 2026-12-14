'use client';

import React from 'react';
import { FormalPrintDocument } from '@/components/PrintHeaderFooter';

export default function KalenderPrintDocument({
  tahunAjaran,
  bulanList = [],
  allActivities = [],
  totalKegiatan = 0,
}) {
  const validMonths = (bulanList || []).filter(
    (b) => Array.isArray(b.kegiatan) && b.kegiatan.length > 0
  );

  return (
    <FormalPrintDocument
      id="print-doc-kalender"
      title="KALENDER KERJA MAJLIS MUSYAWAROH DARUSSALAM (MMD)"
      subtitle="MADRASAH ISLAMIYAH DARUSSALAMAH"
      tahunAjaran={tahunAjaran}
      filterInfo={`${validMonths.length} Bulan Terjadwal`}
      totalInfo={`${totalKegiatan || allActivities.length} Agenda Kegiatan`}
      signatures={{
        leftTitle: 'Mengetahui,',
        leftRole: 'Kepala MMD Darussalamah',
        rightRole: 'Sekretaris MMD Darussalamah',
      }}
    >
      {validMonths.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '12mm 0', fontStyle: 'italic' }}>
          Belum ada agenda kalender kerja tercatat pada periode ini.
        </p>
      ) : (
        <table className="print-formal-table">
          <tbody>
            {validMonths.map((b, bIdx) => (
              <React.Fragment key={b.nama || bIdx}>
                <tr className="print-group-row">
                  <td colSpan={5}>
                    {String(b.nama || `BULAN ${bIdx + 1}`).toUpperCase()} ({b.kegiatan.length} Agenda)
                  </td>
                </tr>
                <tr>
                  <th style={{ width: '6%' }}>NO</th>
                  <th style={{ width: '24%' }}>HARI &amp; TANGGAL</th>
                  <th style={{ width: '11%' }}>WAKTU</th>
                  <th style={{ width: '43%' }}>AGENDA KEGIATAN</th>
                  <th style={{ width: '16%' }}>KOORDINATOR</th>
                </tr>
                {b.kegiatan.map((act, idx) => {
                  const dateText =
                    act.tanggalLengkap ||
                    [act.hari, act.tglM && `${act.tglM} M`, act.tglH && `${act.tglH} H`]
                      .filter(Boolean)
                      .join(', ');
                  return (
                    <tr key={`${bIdx}-${idx}`}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>
                        {act.hari && !dateText.toLowerCase().startsWith(act.hari.toLowerCase())
                          ? `${act.hari}, ${dateText}`
                          : dateText || '-'}
                      </td>
                      <td style={{ textAlign: 'center' }}>{act.waktu || '-'}</td>
                      <td>{act.kegiatan || '-'}</td>
                      <td style={{ textAlign: 'center' }}>{act.kordinator || '-'}</td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      )}
    </FormalPrintDocument>
  );
}
