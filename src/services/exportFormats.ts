import { Document, Packer, Paragraph, HeadingLevel, PageBreak } from 'docx';
import JSZip from 'jszip';
import type { PageTextData, PdfMetadataInfo } from '../types/pdf';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

/**
 * Exports extracted PDF pages into a genuine Microsoft Word (.docx) binary Blob.
 */
export async function exportPagesToDocxBlob(
  pageTexts: PageTextData[],
  title: string
): Promise<Blob> {
  const cleanTitle = title.replace(/\.pdf$/i, '');
  const children: Paragraph[] = [
    new Paragraph({
      text: cleanTitle,
      heading: HeadingLevel.TITLE,
    }),
  ];

  pageTexts.forEach((p, idx) => {
    if (idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    children.push(
      new Paragraph({
        text: `Page ${p.page}`,
        heading: HeadingLevel.HEADING_2,
      })
    );

    const lines = (p.text || 'No selectable text detected on this page.')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    lines.forEach((line) => {
      children.push(new Paragraph({ text: line }));
    });
  });

  const doc = new Document({
    creator: 'PDF Studio',
    title: cleanTitle,
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

/**
 * Exports extracted PDF text rows/tables into a genuine standards-compliant
 * OOXML Microsoft Excel (.xlsx) workbook Blob using JSZip (zero external vulnerable parsers).
 */
export async function exportPagesToXlsxBlob(
  pageTexts: PageTextData[],
  _title: string
): Promise<Blob> {
  const zip = new JSZip();
  const sheets = pageTexts.length > 0 ? pageTexts : [{ page: 1, text: '', wordCount: 0, isLikelyScanned: false }];

  const sheetOverrides = sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  const sheetEntries = sheets
    .map(
      (p, idx) =>
        `<sheet name="Page_${p.page}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
    )
    .join('');

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetEntries}</sheets>
</workbook>`
  );

  const workbookRels = sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('');

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels}
</Relationships>`
  );

  sheets.forEach((p, idx) => {
    const lines = (p.text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const rows: string[][] = [['Line #', 'Column 1', 'Column 2', 'Column 3', 'Column 4']];
    lines.forEach((line, rowIdx) => {
      const cells = line.split(/\s{2,}|\t|\s\|\s/).map((c) => c.trim()).filter(Boolean);
      rows.push([
        String(rowIdx + 1),
        cells[0] ?? line,
        cells[1] ?? '',
        cells[2] ?? '',
        cells.slice(3).join(' '),
      ]);
    });

    const rowsXml = rows
      .map((row, rIdx) => {
        const cellsXml = row
          .map((val, cIdx) => {
            const ref = `${colLetter(cIdx)}${rIdx + 1}`;
            return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
          })
          .join('');
        return `<row r="${rIdx + 1}">${cellsXml}</row>`;
      })
      .join('');

    zip.file(
      `xl/worksheets/sheet${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`
    );
  });

  const arrayBuffer = await zip.generateAsync({ type: 'arraybuffer' });
  return new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * Exports structured JSON representation of the document and its pages.
 */
export function exportPagesToJsonString(
  pageTexts: PageTextData[],
  name: string,
  metadata: PdfMetadataInfo
): string {
  return JSON.stringify(
    {
      document: name,
      exportedAt: new Date().toISOString(),
      metadata,
      pageCount: pageTexts.length,
      pages: pageTexts.map((p) => ({
        page: p.page,
        wordCount: p.wordCount,
        isLikelyScanned: p.isLikelyScanned,
        lines: p.text.split(/\r?\n/).filter(Boolean),
      })),
    },
    null,
    2
  );
}
