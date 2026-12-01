import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';
import type { CompressionPreset, PageTextData, PdfAnnotation } from '../types/pdf';

// Bundle worker locally via Vite — 100% offline-first, zero CDN dependency
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfProxy = pdfjsLib.PDFDocumentProxy;

export function disposePdfProxy(proxy: PdfProxy | null | undefined): void {
  if (!proxy) return;
  try {
    proxy.cleanup();
    const maybeDestroy = (proxy as unknown as { destroy?: () => Promise<void> | void }).destroy;
    if (typeof maybeDestroy === 'function') {
      void maybeDestroy.call(proxy);
    }
  } catch {
    // Ignore cleanup errors on disposed document
  }
}

export async function loadPdfProxy(
  bytes: Uint8Array,
  password?: string
): Promise<PdfProxy> {
  // Always pass a copy so PDF.js worker transfer doesn't detach the caller's Uint8Array
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    password: password || undefined,
  });
  return loadingTask.promise;
}

export async function extractAllPageTexts(pdf: PdfProxy): Promise<PageTextData[]> {
  const results: PageTextData[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str && !currentLine.endsWith(' ') ? ' ' : '') + item.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    const fullText = lines.join('\n').trim();
    const wordCount = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
    results.push({
      page: pageNum,
      text: fullText,
      wordCount,
      isLikelyScanned: wordCount < 5,
    });
  }
  return results;
}

export async function renderPageToDataUrl(
  pdf: PdfProxy,
  pageNum: number,
  scale = 1.5,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  return {
    dataUrl: canvas.toDataURL(format, quality),
    width: viewport.width,
    height: viewport.height,
  };
}

/**
 * True compression & optimization by re-rasterizing pages at calibrated DPI & JPEG quality.
 * Produces genuinely smaller PDF files with verifiable before/after byte sizes.
 */
export async function compressPdfBytes(
  bytes: Uint8Array,
  preset: CompressionPreset,
  onProgress?: (percent: number) => void
): Promise<Uint8Array> {
  const settings: Record<CompressionPreset, { scale: number; quality: number }> = {
    low: { scale: 1.5, quality: 0.85 },
    balanced: { scale: 1.2, quality: 0.68 },
    high: { scale: 0.95, quality: 0.5 },
    maximum: { scale: 0.72, quality: 0.34 },
  };

  const { scale, quality } = settings[preset];
  const pdf = await loadPdfProxy(bytes);
  const outDoc = await PDFDocument.create();
  outDoc.setCreator('PDF Studio');

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const origViewport = page.getViewport({ scale: 1 });
    const rendered = await renderPageToDataUrl(pdf, p, scale, 'image/jpeg', quality);
    const raw = Uint8Array.from(atob(rendered.dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const jpg = await outDoc.embedJpg(raw);
    const outPage = outDoc.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(jpg, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
    onProgress?.(Math.round((p / pdf.numPages) * 100));
  }

  disposePdfProxy(pdf);
  return outDoc.save({ useObjectStreams: true });
}

/**
 * True permanent redaction: renders affected pages to high-DPI bitmap,
 * burns solid black redaction rectangles directly into pixel data (irreversibly
 * destroying underlying selectable text), and strips document metadata.
 */
export async function applyPermanentRedactions(
  bytes: Uint8Array,
  redactions: PdfAnnotation[]
): Promise<Uint8Array> {
  const byPage = new Map<number, PdfAnnotation[]>();
  for (const r of redactions) {
    if (r.type !== 'redact') continue;
    const list = byPage.get(r.page) ?? [];
    list.push(r);
    byPage.set(r.page, list);
  }

  if (byPage.size === 0) return bytes;

  const pdfProxy = await loadPdfProxy(bytes);
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  for (let p = 1; p <= pdfProxy.numPages; p++) {
    const pageRedactions = byPage.get(p);
    if (!pageRedactions || pageRedactions.length === 0) {
      const [copied] = await outDoc.copyPages(srcDoc, [p - 1]);
      outDoc.addPage(copied);
      continue;
    }

    const page = await pdfProxy.getPage(p);
    const origViewport = page.getViewport({ scale: 1 });
    const renderScale = 2.0;
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to initialize redaction canvas.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    // Burn opaque black redaction bars into raster pixels — underlying text is permanently gone
    ctx.fillStyle = '#000000';
    for (const red of pageRedactions) {
      ctx.fillRect(
        red.x * canvas.width,
        red.y * canvas.height,
        red.width * canvas.width,
        red.height * canvas.height
      );
    }

    const dataUrl = canvas.toDataURL('image/png');
    const raw = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const png = await outDoc.embedPng(raw);
    const sanitizedPage = outDoc.addPage([origViewport.width, origViewport.height]);
    sanitizedPage.drawImage(png, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  // Strip identifying metadata as part of sanitization
  outDoc.setTitle('');
  outDoc.setAuthor('');
  outDoc.setSubject('');
  outDoc.setKeywords([]);
  outDoc.setCreator('');
  outDoc.setProducer('PDF Studio Sanitized Export');

  disposePdfProxy(pdfProxy);
  return outDoc.save();
}
