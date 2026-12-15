import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as puppeteer from 'puppeteer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import PizZip = require('pizzip');
import Docxtemplater = require('docxtemplater');
import { JiraService } from './jira.service';
import { ReleaseRequestDto } from './dto/release-request.dto';
import { buildReleasePdfDocument } from './release-pdf.template';

export interface ReleaseSummaryRow {
  issueType: string;
  count: number;
  status: string;
}

export interface ReleaseIssueItem {
  key: string;
  summary: string;
  status: string;
  priority: string;
  issueType: string;
  assigneeName: string;
  assigneeEmail: string;
}

export interface ReleaseTypeGroup {
  issueType: string;
  issues: ReleaseIssueItem[];
}

export interface ReleaseParticipant {
  displayName: string;
  emailAddress: string;
}

export interface ReleasePreview {
  releaseKey: string;
  releaseSummary: string;
  projectKey: string;
  aplicacion: string;
  version: string;
  fecha_liberacion: string;
  fecha_generacion: string;
  release_jira: string;
  total_issues: number;
  summaryRows: ReleaseSummaryRow[];
  typeGroups: ReleaseTypeGroup[];
  participants: ReleaseParticipant[];
  issues: ReleaseIssueItem[];
  availableVersions: Array<{ id: string; name: string; releaseDate?: string; released?: boolean }>;
}

const RELEASE_ISSUE_FIELDS = [
  'summary',
  'status',
  'issuetype',
  'assignee',
  'labels',
  'priority',
  'created',
];

@Injectable()
export class ReleaseService {
  private readonly logger = new Logger(ReleaseService.name);

  constructor(private readonly jiraService: JiraService) {}

  private formatDate(raw?: string): string {
    if (!raw || !raw.trim()) return '';
    const trimmed = raw.trim();
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
    return trimmed;
  }

  private getTodayFormatted(): string {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  private resolveTemplatePath(): string {
    const candidates = [
      path.resolve(process.cwd(), 'templates', 'release-template.docx'),
      path.resolve(__dirname, '..', '..', 'templates', 'release-template.docx'),
      path.resolve(__dirname, '..', '..', '..', 'templates', 'release-template.docx'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    throw new HttpException(
      'No se encontró la plantilla Word (templates/release-template.docx) en el servidor.',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }

  private mapIssue(issue: any): ReleaseIssueItem {
    const f = issue.fields || {};

    return {
      key: issue.key,
      summary: f.summary || 'Sin resumen',
      status: f.status?.name || 'Sin estado',
      priority: f.priority?.name || 'Sin prioridad',
      issueType: f.issuetype?.name || 'Sin tipo',
      assigneeName: f.assignee?.displayName || 'Sin asignar',
      assigneeEmail: f.assignee?.emailAddress || 'No disponible',
    };
  }

  private async fetchIssuesByKeys(keys: string[], reqHeaders?: any): Promise<any[]> {
    if (keys.length === 0) return [];
    const results: any[] = [];
    const chunkSize = 50;
    for (let i = 0; i < keys.length; i += chunkSize) {
      const chunk = keys.slice(i, i + chunkSize);
      const jql = `key in (${chunk.map((k) => `"${k}"`).join(', ')}) ORDER BY created ASC`;
      const batch = await this.jiraService.searchIssuesByJql(jql, RELEASE_ISSUE_FIELDS, reqHeaders);
      results.push(...batch);
    }
    return results;
  }

  async buildReleasePreview(dto: ReleaseRequestDto, reqHeaders?: any): Promise<ReleasePreview> {
    const releaseKey = (dto.releaseKey || '').trim().toUpperCase();
    if (!releaseKey) {
      throw new HttpException('Debes indicar la clave del Jira de Release (ej. GAL-100).', HttpStatus.BAD_REQUEST);
    }

    const releaseIssue = await this.jiraService.getIssueByKey(releaseKey, reqHeaders);
    const rFields = releaseIssue.fields || {};
    const projectKey = rFields.project?.key || (releaseKey.includes('-') ? releaseKey.split('-')[0] : 'GAL');

    const [project, versions] = await Promise.all([
      this.jiraService.getProjectByKey(projectKey, reqHeaders).catch(() => null),
      this.jiraService.getProjectVersions(projectKey, reqHeaders).catch(() => []),
    ]);

    const aplicacion = project?.name || rFields.project?.name || projectKey;
    const availableVersions = (Array.isArray(versions) ? versions : []).map((v: any) => ({
      id: String(v.id),
      name: v.name,
      releaseDate: v.releaseDate,
      released: v.released,
    }));

    const fixVer = Array.isArray(rFields.fixVersions) && rFields.fixVersions.length > 0 ? rFields.fixVersions[0] : null;
    const matchedVer = fixVer
      ? availableVersions.find((v) => v.id === String(fixVer.id) || v.name === fixVer.name)
      : undefined;

    const version =
      (dto.version && dto.version.trim()) ||
      fixVer?.name ||
      rFields.summary ||
      'Sin versión';

    const rawReleaseDate =
      (dto.releaseDate && dto.releaseDate.trim()) ||
      matchedVer?.releaseDate ||
      fixVer?.releaseDate ||
      rFields.duedate ||
      rFields.resolutiondate ||
      '';

    const fecha_liberacion = this.formatDate(rawReleaseDate) || 'Por definir';
    const fecha_generacion = this.getTodayFormatted();

    // Collect related issue keys from links, subtasks, and parent hierarchy
    const linkedKeysSet = new Set<string>();

    if (Array.isArray(rFields.issuelinks)) {
      for (const link of rFields.issuelinks) {
        if (link?.outwardIssue?.key) linkedKeysSet.add(link.outwardIssue.key.toUpperCase());
        if (link?.inwardIssue?.key) linkedKeysSet.add(link.inwardIssue.key.toUpperCase());
      }
    }

    if (Array.isArray(rFields.subtasks)) {
      for (const sub of rFields.subtasks) {
        if (sub?.key) linkedKeysSet.add(sub.key.toUpperCase());
      }
    }

    // Check child issues (e.g. if Release Jira is an Epic or Parent)
    try {
      const childIssues = await this.jiraService.searchIssuesByJql(
        `parent = "${releaseKey}"`,
        RELEASE_ISSUE_FIELDS,
        reqHeaders,
      );
      for (const child of childIssues) {
        if (child?.key) linkedKeysSet.add(child.key.toUpperCase());
      }
    } catch {
      this.logger.debug(`Parent query skipped or unsupported for ${releaseKey}`);
    }

    linkedKeysSet.delete(releaseKey);

    let rawIssues: any[] = [];
    if (linkedKeysSet.size > 0) {
      rawIssues = await this.fetchIssuesByKeys(Array.from(linkedKeysSet), reqHeaders);
    } else if (fixVer?.name) {
      // Fallback: if no direct links exist, search by fixVersion in the project
      rawIssues = await this.jiraService.searchIssuesByJql(
        `project = "${projectKey}" AND fixVersion = "${fixVer.name}" AND key != "${releaseKey}" ORDER BY created ASC`,
        RELEASE_ISSUE_FIELDS,
        reqHeaders,
      );
    }

    // Merge optional extra JQL issues
    if (dto.extraJql && dto.extraJql.trim()) {
      const extraIssues = await this.jiraService.searchIssuesByJql(
        dto.extraJql.trim(),
        RELEASE_ISSUE_FIELDS,
        reqHeaders,
      );
      const existingKeys = new Set(rawIssues.map((i) => i.key.toUpperCase()));
      for (const ex of extraIssues) {
        if (ex?.key && ex.key.toUpperCase() !== releaseKey && !existingKeys.has(ex.key.toUpperCase())) {
          rawIssues.push(ex);
          existingKeys.add(ex.key.toUpperCase());
        }
      }
    }

    let issues = rawIssues.map((i) => this.mapIssue(i));

    if (Array.isArray(dto.includedIssueKeys)) {
      const allowed = new Set(dto.includedIssueKeys.map((k) => k.trim().toUpperCase()));
      issues = issues.filter((i) => allowed.has(i.key.toUpperCase()));
    }

    // Section 2: Summary grouped by (issueType, status)
    const summaryMap = new Map<string, ReleaseSummaryRow>();
    for (const issue of issues) {
      const mapKey = `${issue.issueType}|||${issue.status}`;
      const existing = summaryMap.get(mapKey);
      if (existing) {
        existing.count += 1;
      } else {
        summaryMap.set(mapKey, {
          issueType: issue.issueType,
          count: 1,
          status: issue.status,
        });
      }
    }
    const summaryRows = Array.from(summaryMap.values()).sort((a, b) =>
      a.issueType.localeCompare(b.issueType) || a.status.localeCompare(b.status),
    );

    // Sections 3 & 4: Grouped by issueType
    const typeMap = new Map<string, ReleaseIssueItem[]>();
    for (const issue of issues) {
      const list = typeMap.get(issue.issueType) || [];
      list.push(issue);
      typeMap.set(issue.issueType, list);
    }
    const typeGroups: ReleaseTypeGroup[] = Array.from(typeMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([issueType, groupIssues]) => ({ issueType, issues: groupIssues }));

    // Section 5: Unique participants (assignee)
    const partMap = new Map<string, ReleaseParticipant>();
    for (const raw of rawIssues) {
      const keyUpper = (raw.key || '').toUpperCase();
      if (!issues.some((i) => i.key.toUpperCase() === keyUpper)) continue;
      const assignee = raw.fields?.assignee;
      if (!assignee?.displayName) continue;
      const dedupKey = assignee.accountId || assignee.emailAddress || assignee.displayName;
      if (!partMap.has(dedupKey)) {
        partMap.set(dedupKey, {
          displayName: assignee.displayName,
          emailAddress: assignee.emailAddress || 'No disponible',
        });
      }
    }
    const participants = Array.from(partMap.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName),
    );

    return {
      releaseKey,
      releaseSummary: rFields.summary || '',
      projectKey,
      aplicacion,
      version,
      fecha_liberacion,
      fecha_generacion,
      release_jira: releaseKey,
      total_issues: issues.length,
      summaryRows,
      typeGroups,
      participants,
      issues,
      availableVersions,
    };
  }

  private buildReleaseFilename(releaseKey: string, version: string, ext: 'docx' | 'pdf'): string {
    const safeVersion = version.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 40) || 'release';
    return `Release-${releaseKey}-${safeVersion}.${ext}`;
  }

  async generateReleasePdf(
    dto: ReleaseRequestDto,
    reqHeaders?: any,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const preview = await this.buildReleasePreview(dto, reqHeaders);
    const tplPath = this.resolveTemplatePath();
    const jiraHost = this.jiraService.getHost(reqHeaders);
    const { portadaBgBytes, contentHtml, headerTemplate, footerTemplate } = buildReleasePdfDocument(
      preview,
      jiraHost,
      tplPath,
    );

    let browser: puppeteer.Browser | undefined;
    try {
      browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });
      const page = await browser.newPage();

      await page.setContent(contentHtml, { waitUntil: 'load' });
      const contentBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate,
        footerTemplate,
        preferCSSPageSize: true,
      });

      const mergedDoc = await PDFDocument.create();
      const contentDoc = await PDFDocument.load(contentBytes);
      const firstContentSize = contentDoc.getPageCount() > 0
        ? contentDoc.getPage(0).getSize()
        : { width: 595.28, height: 841.89 };

      // Página 1 del .docx: portada a sangre completa sin márgenes.
      const coverPage = mergedDoc.addPage([firstContentSize.width, firstContentSize.height]);
      if (portadaBgBytes) {
        const coverImg = await mergedDoc.embedPng(portadaBgBytes);
        coverPage.drawImage(coverImg, {
          x: 0,
          y: 0,
          width: firstContentSize.width,
          height: firstContentSize.height,
        });
      }

      const contentPages = await mergedDoc.copyPages(contentDoc, contentDoc.getPageIndices());
      contentPages.forEach((p) => mergedDoc.addPage(p));

      // Estampar pie de página desde la página 2 (igual que sectPr 1 del .docx).
      const font = await mergedDoc.embedFont(StandardFonts.Helvetica);
      const allPages = mergedDoc.getPages();
      const totalPages = allPages.length;
      const footerColor = rgb(0x71 / 255, 0x71 / 255, 0x71 / 255);
      for (let i = 1; i < totalPages; i++) {
        const pdfPage = allPages[i];
        const footerLines = [
          { text: `Página ${i + 1} de ${totalPages}`, y: 48 },
          { text: 'Oficina Comercial Administrativa Maipú 521 Piso 7 I Buenos Aires, Argentina', y: 36 },
          { text: 'Tel: +5411. 5031.0060/61  |  info@epidataconsulting.com  |  www.epidataconsulting.com', y: 24 },
        ];
        for (const line of footerLines) {
          const textWidth = font.widthOfTextAtSize(line.text, 8);
          pdfPage.drawText(line.text, {
            x: (pdfPage.getWidth() - textWidth) / 2,
            y: line.y,
            size: 8,
            font,
            color: footerColor,
          });
        }
      }

      const pdfBytes = await mergedDoc.save();

      return {
        buffer: Buffer.from(pdfBytes),
        filename: this.buildReleaseFilename(preview.releaseKey, preview.version, 'pdf'),
      };
    } catch (error: any) {
      this.logger.error(`Failed to convert release to PDF: ${error.message}`);
      throw new HttpException(
        {
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          message: `No se pudo generar el PDF con Puppeteer: ${error.message}`,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    } finally {
      await browser?.close().catch(() => undefined);
    }
  }

  async generateReleaseDocx(
    dto: ReleaseRequestDto,
    reqHeaders?: any,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const preview = await this.buildReleasePreview(dto, reqHeaders);
    const tplPath = this.resolveTemplatePath();
    const content = fs.readFileSync(tplPath, 'binary');

    const zip = new PizZip(content);

    // La clave del ticket pasa a ser un hipervínculo (campo HYPERLINK) hacia Jira.
    const docPath = 'word/document.xml';
    const docXml = zip.file(docPath)?.asText() || '';
    if (docXml.includes('{#issues}{key}</w:t></w:r>')) {
      zip.file(docPath, docXml.replace('{#issues}{key}</w:t></w:r>', '{#issues}</w:t></w:r><w:r><w:t>{@keyXml}</w:t></w:r>'));
    }
    const jiraHost = this.jiraService.getHost(reqHeaders);
    const escapeXml = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const buildKeyXml = (key: string) => {
      const url = escapeXml(`${jiraHost}/browse/${key}`);
      const fonts = '<w:rFonts w:ascii="Ubuntu" w:cs="Ubuntu" w:eastAsia="Ubuntu" w:hAnsi="Ubuntu"/>';
      return (
        '<w:p><w:pPr><w:widowControl w:val="0"/><w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>' +
        `<w:r><w:rPr>${fonts}</w:rPr><w:fldChar w:fldCharType="begin"/></w:r>` +
        `<w:r><w:rPr>${fonts}</w:rPr><w:instrText xml:space="preserve"> HYPERLINK "${url}" </w:instrText></w:r>` +
        `<w:r><w:rPr>${fonts}</w:rPr><w:fldChar w:fldCharType="separate"/></w:r>` +
        `<w:r><w:rPr>${fonts}<w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr><w:t>${escapeXml(key)}</w:t></w:r>` +
        `<w:r><w:rPr>${fonts}</w:rPr><w:fldChar w:fldCharType="end"/></w:r>` +
        '</w:p>'
      );
    };

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => '',
    });

    doc.render({
      APLICACION: preview.aplicacion,
      aplicacion: preview.aplicacion,
      version: preview.version,
      fecha_liberacion: preview.fecha_liberacion,
      fecha_generacion: preview.fecha_generacion,
      release_jira: preview.release_jira,
      total_issues: preview.total_issues,
      summaryRows:
        preview.summaryRows.length > 0
          ? preview.summaryRows
          : [{ issueType: 'Sin incidencias', count: 0, status: '-' }],
      typeGroups: preview.typeGroups.map((g) => ({
        ...g,
        issues: g.issues.map((i) => ({ ...i, keyXml: buildKeyXml(i.key) })),
      })),
      participants:
        preview.participants.length > 0
          ? preview.participants
          : [{ displayName: 'Sin participantes asignados', emailAddress: '-' }],
    });

    const buffer = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE',
    });

    const filename = this.buildReleaseFilename(preview.releaseKey, preview.version, 'docx');

    return { buffer, filename };
  }
}
