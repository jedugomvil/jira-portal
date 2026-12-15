import * as fs from 'fs';
import PizZip = require('pizzip');
import { ReleasePreview } from './release.service';

interface TemplateAssets {
  portadaBg: string;
  epidataBar: string;
  galenoLogo: string;
  headerLogo: string;
  ubuntuRegular: string;
  ubuntuBold: string;
  ubuntuLight: string;
  ubuntuMedium: string;
  ubuntuLightBytes: Buffer | null;
}

let cachedAssets: TemplateAssets | null = null;

function readZipBase64(zip: PizZip, entryPath: string, mime: string): string {
  const file = zip.file(entryPath);
  if (!file) return '';
  return `data:${mime};base64,${file.asNodeBuffer().toString('base64')}`;
}

export function loadTemplateAssets(templateDocxPath: string): TemplateAssets {
  if (cachedAssets) return cachedAssets;
  const zip = new PizZip(fs.readFileSync(templateDocxPath, 'binary'));
  const ubuntuLightFile = zip.file('word/fonts/UbuntuLight-regular.ttf');
  cachedAssets = {
    portadaBg: readZipBase64(zip, 'word/media/image6.png', 'image/png'),
    epidataBar: readZipBase64(zip, 'word/media/image3.png', 'image/png'),
    galenoLogo: readZipBase64(zip, 'word/media/image1.png', 'image/png'),
    headerLogo: readZipBase64(zip, 'word/media/image5.png', 'image/png'),
    ubuntuRegular: readZipBase64(zip, 'word/fonts/Ubuntu-regular.ttf', 'font/ttf'),
    ubuntuBold: readZipBase64(zip, 'word/fonts/Ubuntu-bold.ttf', 'font/ttf'),
    ubuntuLight: readZipBase64(zip, 'word/fonts/UbuntuLight-regular.ttf', 'font/ttf'),
    ubuntuMedium: readZipBase64(zip, 'word/fonts/UbuntuMedium-regular.ttf', 'font/ttf'),
    ubuntuLightBytes: ubuntuLightFile ? ubuntuLightFile.asNodeBuffer() : null,
  };
  return cachedAssets;
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReleasePdfDocument(
  preview: ReleasePreview,
  jiraHost: string,
  templateDocxPath: string,
): {
  coverHtml: string;
  contentHtml: string;
  headerTemplate: string;
  footerTemplate: string;
  ubuntuLightBytes: Buffer | null;
} {
  const assets = loadTemplateAssets(templateDocxPath);
  const cleanHost = jiraHost.replace(/\/+$/, '');

  const summaryRows =
    preview.summaryRows.length > 0
      ? preview.summaryRows
      : [{ issueType: 'Sin incidencias', count: 0, status: '-' }];

  const participants =
    preview.participants.length > 0
      ? preview.participants
      : [{ displayName: 'Sin participantes asignados', emailAddress: '-' }];

  const summaryHtml = summaryRows
    .map(
      (row) => `
      <tr>
        <td class="cell-light center">${escapeHtml(row.issueType)}</td>
        <td class="cell-light center">${escapeHtml(String(row.count))}</td>
        <td class="cell-light">${escapeHtml(row.status)}</td>
      </tr>`,
    )
    .join('');

  const typeGroupsHtml =
    preview.typeGroups.length > 0
      ? preview.typeGroups
          .map(
            (group) => `
      <table class="doc-table group-table">
        <colgroup>
          <col style="width: 20.5%;" />
          <col style="width: 29.1%;" />
          <col style="width: 50.4%;" />
        </colgroup>
        <thead>
          <tr>
            <th class="th-blue center">Tipo</th>
            <th class="th-blue left" colspan="2">${escapeHtml(group.issueType)}</th>
          </tr>
          <tr>
            <th class="th-blue center">Ticket</th>
            <th class="th-blue center">Prioridad</th>
            <th class="th-blue left">Resumen</th>
          </tr>
        </thead>
        <tbody>
          ${group.issues
            .map((issue) => {
              const issueUrl = `${cleanHost}/browse/${encodeURIComponent(issue.key)}`;
              return `
          <tr>
            <td class="center"><a class="jira-link" href="${escapeHtml(issueUrl)}">${escapeHtml(issue.key)}</a></td>
            <td class="cell-light">${escapeHtml(issue.priority)}</td>
            <td class="cell-light">${escapeHtml(issue.summary)}</td>
          </tr>`;
            })
            .join('')}
        </tbody>
      </table>`,
          )
          .join('')
      : `<p class="body-text">No se encontraron incidencias asociadas a esta release.</p>`;

  const participantsHtml = participants
    .map(
      (p) => `
      <tr>
        <td class="cell-light">${escapeHtml(p.displayName)}</td>
        <td class="cell-light">${escapeHtml(p.emailAddress)}</td>
      </tr>`,
    )
    .join('');

  const fontFaces = `
    ${assets.ubuntuLight ? `@font-face { font-family: 'Ubuntu'; src: url('${assets.ubuntuLight}') format('truetype'); font-weight: 300; font-style: normal; }` : ''}
    ${assets.ubuntuRegular ? `@font-face { font-family: 'Ubuntu'; src: url('${assets.ubuntuRegular}') format('truetype'); font-weight: 400; font-style: normal; }` : ''}
    ${assets.ubuntuMedium ? `@font-face { font-family: 'Ubuntu'; src: url('${assets.ubuntuMedium}') format('truetype'); font-weight: 500; font-style: normal; }` : ''}
    ${assets.ubuntuBold ? `@font-face { font-family: 'Ubuntu'; src: url('${assets.ubuntuBold}') format('truetype'); font-weight: 700; font-style: normal; }` : ''}
  `;

  // Página 1 del .docx: solo la portada gráfica azul de Epidata (Sección 1).
  const coverHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      width: 210mm;
      height: 297mm;
      overflow: hidden;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .cover-bg {
      display: block;
      width: 210mm;
      height: 297mm;
      object-fit: cover;
    }
  </style>
</head>
<body>
  ${assets.portadaBg ? `<img class="cover-bg" src="${assets.portadaBg}" alt="" />` : ''}
</body>
</html>`;

  // Páginas 2+ del .docx: Página 2 = Carátula interior; Página 3+ = Secciones de Release.
  const contentHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    ${fontFaces}

    @page {
      size: A4 portrait;
      margin: 28mm 20mm 25mm 20mm;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Ubuntu', Arial, Helvetica, sans-serif;
      color: #222222;
      font-size: 10pt;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* Página 2 del .docx: Carátula interior */
    .title-page {
      padding-top: 22mm;
      page-break-after: always;
      break-after: page;
    }

    .title-main {
      font-size: 30pt;
      font-weight: 400;
      color: #000000;
      margin: 0 0 4mm 0;
      line-height: 1.15;
    }

    .title-app {
      font-size: 22pt;
      font-weight: 400;
      color: #0084AA;
      margin: 0 0 3mm 0;
      line-height: 1.2;
    }

    .title-bar {
      display: block;
      width: 100%;
      height: 4.5mm;
      object-fit: fill;
      margin: 0 0 28mm 0;
    }

    .title-illustration-wrap {
      display: flex;
      justify-content: center;
      align-items: center;
    }

    .title-illustration {
      display: block;
      width: 94mm;
      height: auto;
    }

    /* Página 3+ del .docx: Contenido de la release */
    .content-root {
      width: 100%;
    }

    .section-title {
      font-size: 14pt;
      font-weight: 700;
      color: #0084AA;
      margin: 18pt 0 8pt 0;
      page-break-after: avoid;
      break-after: avoid;
    }

    .section-title.first-section {
      margin-top: 0;
    }

    .body-text {
      font-size: 10pt;
      font-weight: 400;
      color: #222222;
      margin: 0 0 8pt 0;
    }

    .doc-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 12pt;
      font-size: 9.5pt;
    }

    .group-table {
      margin-bottom: 14pt;
    }

    .doc-table th,
    .doc-table td {
      border: 0.75pt solid #808080;
      padding: 5pt 7pt;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }

    .doc-table tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .doc-table thead {
      display: table-header-group;
    }

    .th-blue {
      background-color: #3d85c6;
      color: #ffffff;
      font-weight: 500;
    }

    .cell-light {
      font-weight: 300;
      color: #222222;
    }

    .center {
      text-align: center;
    }

    .left {
      text-align: left;
    }

    .jira-link {
      color: #0563C1;
      text-decoration: underline;
      font-weight: 400;
    }
  </style>
</head>
<body>
  <section class="title-page">
    <div class="title-main">Galeno - Sanatorial</div>
    <div class="title-app">${escapeHtml(preview.aplicacion)}</div>
    ${assets.epidataBar ? `<img class="title-bar" src="${assets.epidataBar}" alt="" />` : ''}
    ${
      assets.galenoLogo
        ? `<div class="title-illustration-wrap"><img class="title-illustration" src="${assets.galenoLogo}" alt="" /></div>`
        : ''
    }
  </section>

  <main class="content-root">
    <h2 class="section-title first-section">Información General de la Release</h2>
    <table class="doc-table">
      <colgroup>
        <col style="width: 28%;" />
        <col style="width: 72%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="th-blue center">Aplicación</td>
          <td class="cell-light">${escapeHtml(preview.aplicacion)}</td>
        </tr>
        <tr>
          <td class="th-blue center">Versión</td>
          <td class="cell-light">${escapeHtml(preview.version)}</td>
        </tr>
        <tr>
          <td class="th-blue center">Fecha de liberación</td>
          <td class="cell-light">${escapeHtml(preview.fecha_liberacion)}</td>
        </tr>
        <tr>
          <td class="th-blue center">Fecha de generación</td>
          <td class="cell-light">${escapeHtml(preview.fecha_generacion)}</td>
        </tr>
        <tr>
          <td class="th-blue center">Release JIRA</td>
          <td class="cell-light">${escapeHtml(preview.release_jira)}</td>
        </tr>
      </tbody>
    </table>

    <h2 class="section-title">Resumen Ejecutivo</h2>
    <p class="body-text">
      El release contiene un total ${escapeHtml(String(preview.total_issues))} incidencias cerradas, distribuidos de la siguiente forma.
    </p>
    <table class="doc-table">
      <colgroup>
        <col style="width: 29.5%;" />
        <col style="width: 28.6%;" />
        <col style="width: 41.9%;" />
      </colgroup>
      <thead>
        <tr>
          <th class="th-blue center">Tipo</th>
          <th class="th-blue center">Cantidad</th>
          <th class="th-blue center">Status</th>
        </tr>
      </thead>
      <tbody>
        ${summaryHtml}
      </tbody>
    </table>

    <h2 class="section-title">Registro de Cambios e Issues por Tipo</h2>
    ${typeGroupsHtml}

    <h2 class="section-title">Participantes</h2>
    <table class="doc-table">
      <colgroup>
        <col style="width: 36.8%;" />
        <col style="width: 63.2%;" />
      </colgroup>
      <thead>
        <tr>
          <th class="th-blue center">Nombre y Apellido</th>
          <th class="th-blue center">Email</th>
        </tr>
      </thead>
      <tbody>
        ${participantsHtml}
      </tbody>
    </table>
  </main>
</body>
</html>`;

  const headerTemplate = `
    <div style="width:100%; padding: 6mm 20mm 0 20mm; display:flex; justify-content:space-between; align-items:flex-start; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact;">
      <div style="color:#1e83b3; font-size:9.5pt; line-height:1.25;">
        <div style="font-weight:700;">Galeno - Sanatorial</div>
        <div style="font-weight:600;">Release</div>
      </div>
      ${assets.headerLogo ? `<img src="${assets.headerLogo}" style="height:11.5mm; width:auto;" />` : ''}
    </div>`;

  // El pie de página completo se estampa con pdf-lib para evitar solapamientos y numerar 2..N igual que el .docx.
  const footerTemplate = `<span></span>`;

  return {
    coverHtml,
    contentHtml,
    headerTemplate,
    footerTemplate,
    ubuntuLightBytes: assets.ubuntuLightBytes,
  };
}
