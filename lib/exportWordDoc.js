/**
 * ==============================================================================
 * ENGINE EKSPOR DOKUMEN MICROSOFT WORD (.doc) — MMD DARUSSALAMAH
 * ==============================================================================
 * Menghasilkan file Microsoft Word (.doc / MHTML Web Archive) siap edit dengan:
 * - Ukuran kertas F4 / Folio Portrait (21.5 cm × 33.0 cm)
 * - Margin Narrow (1.27 cm)
 * - Font resmi Book Antiqua di seluruh dokumen & tabel
 * - Kop Surat (/print-kop.jpg) & Footer (/print-footer.png) tertanam offline
 *   secara asli pada Word Running Header & Running Footer di setiap halaman.
 * ==============================================================================
 */

const BASE_URI = 'file:///C:/mmd_export/';
const BOUNDARY = '----=_NextPart_MMD_DARUSSALAMAH_F4_DOC';

let cachedAssetsPromise = null;

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function wrapBase64(b64, lineLength = 76) {
  const lines = [];
  for (let i = 0; i < b64.length; i += lineLength) {
    lines.push(b64.slice(i, i + lineLength));
  }
  return lines.join('\r\n');
}

async function loadPrintAssetsBase64() {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = (async () => {
      const [kopRes, footerRes] = await Promise.all([
        fetch('/print-kop.jpg', { cache: 'force-cache' }),
        fetch('/print-footer.png', { cache: 'force-cache' }),
      ]);
      if (!kopRes.ok) throw new Error('Gagal memuat gambar Kop resmi (/print-kop.jpg).');
      if (!footerRes.ok) throw new Error('Gagal memuat gambar Footer resmi (/print-footer.png).');

      const [kopBuf, footerBuf] = await Promise.all([
        kopRes.arrayBuffer(),
        footerRes.arrayBuffer(),
      ]);

      return {
        kopBase64: wrapBase64(arrayBufferToBase64(kopBuf)),
        footerBase64: wrapBase64(arrayBufferToBase64(footerBuf)),
      };
    })().catch((err) => {
      cachedAssetsPromise = null;
      throw err;
    });
  }
  return cachedAssetsPromise;
}

/**
 * Normalisasi HTML dari `.print-body-wrap` agar 100% kompatibel dengan parser MS Word:
 * - Memperbaiki class page-break menjadi Word explicit page break
 * - Memastikan tabel tanda tangan tidak mewarisi border hitam
 */
function prepareBodyHtmlForWord(bodyContainer) {
  const clone = bodyContainer.cloneNode(true);

  // Hapus elemen yang ditandai no-print jika ada
  clone.querySelectorAll('.no-print, .print-screen-only').forEach((el) => el.remove());

  // Ganti blok dengan class print-page-break agar Word memisah halaman secara rapi
  clone.querySelectorAll('.print-page-break').forEach((el) => {
    const br = document.createElement('br');
    br.setAttribute('clear', 'all');
    br.setAttribute('style', 'page-break-before:always; mso-break-type:page-break;');
    el.parentNode?.insertBefore(br, el);
    el.classList.remove('print-page-break');
  });

  // Pastikan atribut HTML border & cellspacing rapi untuk Word
  clone.querySelectorAll('table.print-formal-table').forEach((tbl) => {
    tbl.setAttribute('border', '1');
    tbl.setAttribute('cellspacing', '0');
    tbl.setAttribute('cellpadding', '4');
    tbl.setAttribute('width', '100%');
  });

  return clone.innerHTML;
}

/**
 * Bangun isi file MHTML (.doc) yang membuka langsung di Microsoft Word
 * dengan F4 Portrait, Narrow Margin, Book Antiqua, serta Kop & Footer berulang di setiap halaman.
 */
export function buildWordMhtmlDocument({
  bodyHtml,
  documentTitle = 'Dokumen Resmi MMD Darussalamah',
  kopBase64,
  footerBase64,
}) {
  const safeTitle = String(documentTitle || 'Dokumen MMD').replace(/[<>&"]/g, '');

  // Lebar area cetak F4 Narrow = 21.5cm - (2 * 1.27cm) = 18.96cm = ~537pt (~716px @96dpi)
  // Rasio Kop 1024x188 => tinggi 18.96 * (188/1024) = 3.48cm (~99pt) -> gunakan 18.9cm x 3.47cm
  // Rasio Footer 1024x118 => tinggi 18.96 * (118/1024) = 2.18cm (~62pt) -> gunakan 18.9cm x 2.18cm
  const headerFooterHtml = `<html xmlns:v="urn:schemas-microsoft-com:vml"
xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<style>
p.MsoHeader, p.MsoFooter { margin: 0; padding: 0; font-family: "Book Antiqua", serif; }
</style>
</head>
<body>
<div style="mso-element:header" id="h1">
  <p class="MsoHeader" style="margin:0; padding-bottom:6pt; border-bottom:1.25pt solid #8C6D23;">
    <img src="${BASE_URI}kop.jpg" width="714" height="131" style="width:18.9cm; height:3.47cm; display:block;" alt="Kop Resmi MMD Darussalamah">
  </p>
</div>
<div style="mso-element:footer" id="f1">
  <p class="MsoFooter" style="margin:0; padding-top:4pt; border-top:0.75pt solid #C6A66B;">
    <img src="${BASE_URI}footer.png" width="714" height="82" style="width:18.9cm; height:2.18cm; display:block;" alt="Footer Resmi MMD Darussalamah">
  </p>
</div>
</body>
</html>`;

  const mainHtml = `<html xmlns:v="urn:schemas-microsoft-com:vml"
xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>${safeTitle}</title>
<!--[if gte mso 9]><xml>
<w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml><![endif]-->
<style>
@page WordSection1 {
  size: 21.5cm 33.0cm;
  mso-page-orientation: portrait;
  margin: 1.27cm 1.27cm 1.27cm 1.27cm;
  mso-header-margin: 0.7cm;
  mso-footer-margin: 0.7cm;
  mso-header: url("${BASE_URI}header.htm") h1;
  mso-footer: url("${BASE_URI}header.htm") f1;
  mso-paper-source: 0;
}
div.WordSection1 {
  page: WordSection1;
}
body, p, div, span, td, th, li, h1, h2, h3, h4 {
  font-family: "Book Antiqua", Palatino, Georgia, serif;
  color: #000000;
}
body {
  font-size: 10pt;
  line-height: 1.3;
  margin: 0;
  padding: 0;
}
.print-doc-title-block {
  text-align: center;
  margin-top: 6pt;
  margin-bottom: 10pt;
}
.print-doc-title {
  font-size: 13pt;
  font-weight: bold;
  text-transform: uppercase;
  margin: 0;
  padding: 0;
}
.print-doc-subtitle {
  font-size: 11pt;
  font-weight: bold;
  text-transform: uppercase;
  margin: 2pt 0 0 0;
  padding: 0;
}
.print-doc-period {
  font-size: 9.5pt;
  margin: 2pt 0 0 0;
  padding: 0;
}
.print-doc-meta-bar {
  border-top: 0.5pt solid #666666;
  border-bottom: 0.5pt solid #666666;
  padding: 3pt 4pt;
  margin-bottom: 10pt;
  font-size: 8.5pt;
}
.print-section-heading {
  font-size: 10.5pt;
  font-weight: bold;
  text-transform: uppercase;
  margin: 10pt 0 4pt 0;
  page-break-after: avoid;
}
.print-tingkat-heading {
  text-align: center;
  font-size: 11.5pt;
  font-weight: bold;
  text-transform: uppercase;
  margin: 8pt 0 4pt 0;
  page-break-after: avoid;
}
table.print-formal-table {
  width: 100%;
  border-collapse: collapse;
  mso-table-layout-alt: fixed;
  margin-bottom: 10pt;
  font-size: 9.2pt;
}
table.print-formal-table th,
table.print-formal-table td {
  border: 0.75pt solid #000000;
  padding: 3pt 4.5pt;
  vertical-align: middle;
  font-family: "Book Antiqua", Palatino, Georgia, serif;
}
table.print-formal-table th {
  background-color: #EFECE4;
  font-weight: bold;
  text-transform: uppercase;
  font-size: 8.5pt;
  text-align: center;
}
table.print-formal-table tr.print-group-row td {
  background-color: #F7F5EF;
  font-weight: bold;
  font-size: 9.5pt;
  text-align: left;
  padding: 3.5pt 5pt;
}
table.print-formal-table tr.print-total-row td {
  background-color: #EFECE4;
  font-weight: bold;
}
</style>
</head>
<body>
<div class="WordSection1">
${bodyHtml}
</div>
</body>
</html>`;

  return [
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${BOUNDARY}"`,
    '',
    `--${BOUNDARY}`,
    `Content-Location: ${BASE_URI}document.htm`,
    'Content-Transfer-Encoding: 8bit',
    'Content-Type: text/html; charset="utf-8"',
    '',
    mainHtml,
    '',
    `--${BOUNDARY}`,
    `Content-Location: ${BASE_URI}header.htm`,
    'Content-Transfer-Encoding: 8bit',
    'Content-Type: text/html; charset="utf-8"',
    '',
    headerFooterHtml,
    '',
    `--${BOUNDARY}`,
    `Content-Location: ${BASE_URI}kop.jpg`,
    'Content-Transfer-Encoding: base64',
    'Content-Type: image/jpeg',
    '',
    kopBase64,
    '',
    `--${BOUNDARY}`,
    `Content-Location: ${BASE_URI}footer.png`,
    'Content-Transfer-Encoding: base64',
    'Content-Type: image/png',
    '',
    footerBase64,
    '',
    `--${BOUNDARY}--`,
    '',
  ].join('\r\n');
}

function sanitizeFileName(name) {
  return String(name || 'Dokumen_MMD')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 120);
}

/**
 * Ekspor elemen <FormalPrintDocument> yang sedang terpasang di DOM ke file Microsoft Word (.doc).
 * @param {Object} opts
 * @param {string} [opts.documentId] - ID elemen FormalPrintDocument spesifik (opsional)
 * @param {string} [opts.fileName] - Nama file tanpa ekstensi .doc
 * @param {string} [opts.documentTitle] - Judul metadata Word
 */
export async function exportFormalDocumentToWord({
  documentId,
  fileName = 'Dokumen_MMD',
  documentTitle = 'Dokumen Resmi MMD Darussalamah',
} = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Ekspor Word hanya dapat dijalankan di browser.');
  }

  let rootEl = null;
  if (documentId) {
    rootEl = document.getElementById(documentId);
  }
  if (!rootEl) {
    const allRoots = document.querySelectorAll('.print-doc-root');
    // Ambil root terakhir agar modal aktif (mis. KeuanganDetailModal) mendapat prioritas
    rootEl = allRoots[allRoots.length - 1] || null;
  }

  if (!rootEl) {
    throw new Error('Konten dokumen cetak tidak ditemukan pada halaman ini.');
  }

  const bodyWrap = rootEl.querySelector('.print-body-wrap') || rootEl;
  const bodyHtml = prepareBodyHtmlForWord(bodyWrap);

  const { kopBase64, footerBase64 } = await loadPrintAssetsBase64();
  const mhtml = buildWordMhtmlDocument({
    bodyHtml,
    documentTitle,
    kopBase64,
    footerBase64,
  });

  const blob = new Blob([mhtml], { type: 'application/msword;charset=utf-8' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = `${sanitizeFileName(fileName)}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(downloadUrl);
  }, 5000);
}
