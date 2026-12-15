'use client';

import React from 'react';
import { useAcademicYear } from '@/components/AcademicYearContext';
import { getAcademicYear } from '@/lib/academicYears';

/**
 * ==============================================================================
 * SHELL DOKUMEN CETAK RESMI MMD (F4 PORTRAIT • MARGIN NARROW • BOOK ANTIQUA)
 * ==============================================================================
 * Membungkus konten dokumen formal ke dalam struktur tabel cetak
 * (<thead> Kop resmi + <tbody> Konten + <tfoot> Footer resmi) sehingga
 * Kop Surat & Footer muncul otomatis di setiap halaman F4 tanpa menimpa isi.
 */
export function FormalPrintDocument({
  id,
  title,
  subtitle,
  tahunAjaran,
  filterInfo,
  totalInfo,
  showMetaBar = true,
  signatures = null,
  children,
}) {
  const { academicYearId } = useAcademicYear();
  const activeYearMeta = getAcademicYear(tahunAjaran || academicYearId);
  const [printTimestamp, setPrintTimestamp] = React.useState('');

  React.useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      const dateStr = now.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const timeStr = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setPrintTimestamp(`${dateStr}, ${timeStr} WIB`);
    });
  }, []);

  return (
    <div id={id} className="print-only print-doc-root">
      <table className="print-doc-shell">
        <thead>
          <tr>
            <td>
              <div className="print-kop-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/print-kop.jpg"
                  alt="Kop Resmi Majlis Musyawarah Darussalamah"
                  width={1024}
                  height={188}
                  className="print-kop-img"
                />
              </div>
            </td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              <div className="print-body-wrap">
                {/* Judul Dokumen Resmi */}
                {(title || subtitle) && (
                  <div className="print-doc-title-block">
                    {title && <p className="print-doc-title">{title}</p>}
                    {subtitle && <p className="print-doc-subtitle">{subtitle}</p>}
                    <p className="print-doc-period">{activeYearMeta.fullLabel}</p>
                  </div>
                )}

                {/* Baris Informasi Ringkas Dokumen */}
                {showMetaBar && (filterInfo || totalInfo || printTimestamp) && (
                  <div className="print-doc-meta-bar">
                    <div>
                      {filterInfo && (
                        <span>
                          <strong>Keterangan:</strong> {filterInfo}
                        </span>
                      )}
                      {filterInfo && totalInfo && <span> &nbsp;|&nbsp; </span>}
                      {totalInfo && (
                        <span>
                          <strong>Ringkasan:</strong> {totalInfo}
                        </span>
                      )}
                    </div>
                    <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {printTimestamp ? `Dicetak: ${printTimestamp}` : ''}
                    </div>
                  </div>
                )}

                {/* Konten Dokumen Formal */}
                {children}

                {/* Blok Tanda Tangan Pengesahan */}
                {signatures && (
                  <PrintSignatures
                    leftTitle={signatures.leftTitle}
                    leftRole={signatures.leftRole}
                    leftName={signatures.leftName}
                    rightRole={signatures.rightRole}
                    rightName={signatures.rightName}
                  />
                )}
              </div>
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr>
            <td>
              <div className="print-footer-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/print-footer.png"
                  alt="Footer Resmi Majlis Musyawarah Darussalamah"
                  width={1024}
                  height={118}
                  className="print-footer-img"
                />
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/**
 * Komponen Kop Surat Cetak (dipertahankan untuk kompatibilitas mundur)
 */
export function PrintHeader({
  title,
  subtitle,
  tahunAjaran,
  filterInfo,
  totalInfo,
}) {
  const { academicYearId } = useAcademicYear();
  const activeYearMeta = getAcademicYear(tahunAjaran || academicYearId);

  return (
    <div className="print-only print-doc-root mb-4">
      <div className="print-kop-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/print-kop.jpg"
          alt="Kop Resmi Majlis Musyawarah Darussalamah"
          width={1024}
          height={188}
          className="print-kop-img"
        />
      </div>
      <div className="print-doc-title-block">
        {title && <p className="print-doc-title">{title}</p>}
        {subtitle && <p className="print-doc-subtitle">{subtitle}</p>}
        <p className="print-doc-period">{activeYearMeta.fullLabel}</p>
      </div>
      {(filterInfo || totalInfo) && (
        <div className="print-doc-meta-bar">
          <span>{filterInfo}</span>
          <span>{totalInfo}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Blok Tanda Tangan Pengesahan Resmi (Book Antiqua, tanpa footer teks lama)
 */
export function PrintSignatures({
  leftTitle = 'Mengetahui,',
  leftRole = 'Kepala MMD Darussalamah',
  leftName = '( .......................................... )',
  rightRole = 'Pengurus MMD Darussalamah',
  rightName = '( .......................................... )',
}) {
  const [currentDate, setCurrentDate] = React.useState('');

  React.useEffect(() => {
    queueMicrotask(() => {
      setCurrentDate(
        new Date().toLocaleDateString('id-ID', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      );
    });
  }, []);

  return (
    <div
      className="print-avoid-break"
      style={{
        marginTop: '9mm',
        paddingTop: '2mm',
        fontSize: '9.5pt',
        color: '#000000',
      }}
    >
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          border: 'none',
        }}
      >
        <tbody>
          <tr>
            <td
              style={{
                width: '50%',
                textAlign: 'center',
                verticalAlign: 'top',
                border: 'none',
                padding: '0 8mm',
              }}
            >
              <p style={{ margin: 0 }}>{leftTitle}</p>
              <p style={{ margin: '1mm 0 0 0', fontWeight: 700 }}>{leftRole}</p>
              <div style={{ height: '18mm' }} />
              <p style={{ margin: 0, fontWeight: 700 }}>{leftName}</p>
            </td>
            <td
              style={{
                width: '50%',
                textAlign: 'center',
                verticalAlign: 'top',
                border: 'none',
                padding: '0 8mm',
              }}
            >
              <p style={{ margin: 0 }}>Kediri, {currentDate || '........................'}</p>
              <p style={{ margin: '1mm 0 0 0', fontWeight: 700 }}>{rightRole}</p>
              <div style={{ height: '18mm' }} />
              <p style={{ margin: 0, fontWeight: 700 }}>{rightName}</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
