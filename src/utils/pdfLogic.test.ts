import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePageRange,
  searchDocumentText,
  diffPageTexts,
  reorderArray,
  normalizeRotation,
  formatBytes,
  calculateReductionPercent,
  pushHistoryState,
  undoHistoryState,
  redoHistoryState,
  extractCsvFromPages,
  convertPagesToMarkdown,
  buildVCardQrPayload,
} from './pdfLogic';
import {
  createSampleServiceAgreementPdf,
  createSampleInvoicePdf,
  readPdfMetadata,
  mergePdfBuffers,
  extractPagesFromPdf,
  rotatePagesInPdf,
  insertBlankPageInPdf,
  deletePagesFromPdf,
  applyWatermarkToPdf,
  applyHeaderFooterAndNumbering,
  updatePdfMetadata,
  stripPdfMetadata,
  saveAcroFormValues,
  textToPdf,
  resizePagesInPdf,
  cropPagesMarginInPdf,
} from '../services/pdfEngine';
import { exportPagesToJsonString, exportPagesToXlsxBlob } from '../services/exportFormats';

test('parsePageRange supports ranges, lists, odd/even, all, and rejects invalid inputs', () => {
  assert.deepEqual(parsePageRange('all', 5).pages, [1, 2, 3, 4, 5]);
  assert.deepEqual(parsePageRange('odd', 5).pages, [1, 3, 5]);
  assert.deepEqual(parsePageRange('even', 5).pages, [2, 4]);
  assert.deepEqual(parsePageRange('1-3, 5', 6).pages, [1, 2, 3, 5]);
  assert.ok(parsePageRange('1-9', 5).error);
  assert.ok(parsePageRange('abc', 5).error);
  assert.ok(parsePageRange('4-2', 5).error);
});

test('searchDocumentText supports case-sensitive, whole-word, regex, and page filtering', () => {
  const pages = [
    { page: 1, text: 'Payment schedule for Monthly retainer payment.', wordCount: 6, isLikelyScanned: false },
    { page: 2, text: 'Invoice repayment terms and Net 15.', wordCount: 6, isLikelyScanned: false },
  ];

  const insensitive = searchDocumentText(pages, 'payment');
  assert.equal(insensitive.matches.length, 3);

  const wholeWord = searchDocumentText(pages, 'payment', { wholeWord: true });
  assert.equal(wholeWord.matches.length, 2);

  const caseSensitive = searchDocumentText(pages, 'Payment', { caseSensitive: true });
  assert.equal(caseSensitive.matches.length, 1);

  const filtered = searchDocumentText(pages, 'payment', { pageFilter: [2] });
  assert.equal(filtered.matches.length, 1);

  const regex = searchDocumentText(pages, 'Net \\d+', { useRegex: true });
  assert.equal(regex.matches.length, 1);
  assert.equal(regex.matches[0].matchText, 'Net 15');
});

test('diffPageTexts accurately identifies equal, added, and removed lines', () => {
  const diff = diffPageTexts(
    'Line A\nTotal: $2,500\nNet 15',
    'Line A\nTotal: $2,800\nNet 15\nLate fee: 1.5%'
  );
  assert.equal(diff.unchangedCount, 2);
  assert.equal(diff.removedCount, 1);
  assert.equal(diff.addedCount, 2);
});

test('history stack supports push, undo, redo, and truncates future branch on new edit', () => {
  let stack = { past: [] as number[], present: 1, future: [] as number[] };
  stack = pushHistoryState(stack, 2);
  stack = pushHistoryState(stack, 3);
  assert.equal(stack.present, 3);
  stack = undoHistoryState(stack);
  assert.equal(stack.present, 2);
  stack = redoHistoryState(stack);
  assert.equal(stack.present, 3);
  stack = undoHistoryState(stack);
  stack = pushHistoryState(stack, 4);
  assert.equal(stack.present, 4);
  assert.equal(stack.future.length, 0);
});

test('utility formatters, array reorder, CSV, Markdown, and vCard helpers work', () => {
  assert.deepEqual(reorderArray(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(calculateReductionPercent(1000, 350), 65);

  const csv = extractCsvFromPages([
    { page: 1, text: 'Bookkeeping  Monthly  $1,600', wordCount: 3, isLikelyScanned: false },
  ]);
  assert.ok(csv.includes('1,Bookkeeping,Monthly,"$1,600"'));

  const md = convertPagesToMarkdown(
    [{ page: 1, text: 'Hello World', wordCount: 2, isLikelyScanned: false }],
    'Contract.pdf'
  );
  assert.ok(md.includes('# Contract'));
  assert.ok(md.includes('## Page 1'));

  const vcard = buildVCardQrPayload('Aarav Shrestha', 'Himalayan Craft', '+977-9800000000', 'a@b.com');
  assert.ok(vcard.includes('BEGIN:VCARD'));
  assert.ok(vcard.includes('FN:Aarav Shrestha'));
});

test('pdfEngine creates, merges, splits, edits metadata, fills forms, watermarks, and numbers real PDFs', async () => {
  const msaBytes = await createSampleServiceAgreementPdf();
  const invBytes = await createSampleInvoicePdf();

  const msaInfo = await readPdfMetadata(msaBytes);
  assert.equal(msaInfo.pageCount, 4);
  assert.equal(msaInfo.metadata.title, 'Q4 2026 Small Business Master Service Agreement');
  assert.ok(msaInfo.acroFields.length >= 5);

  // Merge MSA (4) + Invoice (2) = 6 pages
  const merged = await mergePdfBuffers([msaBytes, invBytes]);
  const mergedInfo = await readPdfMetadata(merged);
  assert.equal(mergedInfo.pageCount, 6);

  // Extract pages 1 and 4 -> 2 pages
  const extracted = await extractPagesFromPdf(msaBytes, [1, 4]);
  assert.equal((await readPdfMetadata(extracted)).pageCount, 2);

  // Insert blank page & delete page
  const withBlank = await insertBlankPageInPdf(invBytes, 2, 'A4');
  assert.equal((await readPdfMetadata(withBlank)).pageCount, 3);
  const deleted = await deletePagesFromPdf(withBlank, [3]);
  assert.equal((await readPdfMetadata(deleted)).pageCount, 2);

  // Rotate, watermark, header/footer, metadata edit & strip
  const rotated = await rotatePagesInPdf(invBytes, [1], 90);
  assert.equal((await readPdfMetadata(rotated)).pageCount, 2);

  const watermarked = await applyWatermarkToPdf(invBytes, {
    text: 'CONFIDENTIAL',
    opacity: 0.2,
    fontSize: 44,
    rotation: -35,
    color: '#C8322B',
    pages: [1, 2],
  });
  assert.ok(watermarked.byteLength > invBytes.byteLength);

  const numbered = await applyHeaderFooterAndNumbering(invBytes, {
    headerText: 'Meridian Operations',
    footerText: 'Internal Copy',
    includePageNumbers: true,
    batesPrefix: 'MOA',
    startNumber: 1,
    pages: [1, 2],
  });
  assert.ok(numbered.byteLength > invBytes.byteLength);

  const updatedMeta = await updatePdfMetadata(invBytes, { title: 'Updated Title', author: 'Finance Team' });
  assert.equal((await readPdfMetadata(updatedMeta)).metadata.title, 'Updated Title');

  const stripped = await stripPdfMetadata(updatedMeta);
  assert.equal((await readPdfMetadata(stripped)).metadata.title, '');

  // Form fill persistence
  const filled = await saveAcroFormValues(msaBytes, {
    client_legal_name: 'Everest Solar Co.',
    accept_terms: false,
  });
  const filledInfo = await readPdfMetadata(filled);
  const clientField = filledInfo.acroFields.find((f) => f.name === 'client_legal_name');
  assert.equal(clientField?.value, 'Everest Solar Co.');

  // Text to PDF
  const generated = await textToPdf('# Policy Memo\nAll small business receipts must be archived.', 'Memo');
  assert.equal((await readPdfMetadata(generated)).pageCount, 1);

  // Page resize (A4 -> Letter) & margin crop
  const resized = await resizePagesInPdf(invBytes, [1], 'Letter');
  const resizedMeta = await readPdfMetadata(resized);
  assert.equal(resizedMeta.pageDimensions[0].width, 612);
  assert.equal(resizedMeta.pageDimensions[0].height, 792);

  const cropped = await cropPagesMarginInPdf(invBytes, [1, 2], 24);
  assert.equal((await readPdfMetadata(cropped)).pageCount, 2);

  // Structured JSON export
  const jsonStr = exportPagesToJsonString(
    [{ page: 1, text: 'Line 1\nLine 2', wordCount: 4, isLikelyScanned: false }],
    'Invoice.pdf',
    msaInfo.metadata
  );
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.document, 'Invoice.pdf');
  assert.equal(parsed.pages[0].lines.length, 2);

  // OOXML Excel (.xlsx) export
  const xlsxBlob = await exportPagesToXlsxBlob(
    [{ page: 1, text: 'Bookkeeping  Monthly  $1,600', wordCount: 3, isLikelyScanned: false }],
    'Invoice.pdf'
  );
  const xlsxBytes = new Uint8Array(await xlsxBlob.arrayBuffer());
  assert.ok(xlsxBytes.byteLength > 200);
  // ZIP PK header
  assert.equal(xlsxBytes[0], 0x50);
  assert.equal(xlsxBytes[1], 0x4b);
});
