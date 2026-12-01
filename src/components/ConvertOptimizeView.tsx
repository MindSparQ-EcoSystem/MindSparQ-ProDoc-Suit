import React from 'react';
import JSZip from 'jszip';
import {
  FileImage,
  FileCode,
  FileSpreadsheet,
  FileText,
  Download,
  Copy,
  Minimize2,
  Upload,
  ArrowUp,
  ArrowDown,
  Trash2,
  ScanText,
  Check,
} from 'lucide-react';
import type { CompressionPreset, PdfDocumentTab } from '../types/pdf';
import {
  compressPdfBytes,
  renderPageToDataUrl,
  type PdfProxy,
} from '../services/pdfRenderer';
import {
  imagesToPdf,
  textToPdf,
  type StandardPageSizeKey,
} from '../services/pdfEngine';
import {
  calculateReductionPercent,
  convertPagesToHtml,
  convertPagesToMarkdown,
  extractCsvFromPages,
  formatBytes,
} from '../utils/pdfLogic';
import {
  exportPagesToDocxBlob,
  exportPagesToJsonString,
  exportPagesToXlsxBlob,
} from '../services/exportFormats';

interface ConvertOptimizeViewProps {
  docTab: PdfDocumentTab;
  pdfProxy: PdfProxy | null;
  onReplaceDocumentBytes: (bytes: Uint8Array, message: string) => Promise<void>;
  onOpenNewPdfTab: (bytes: Uint8Array, name: string) => Promise<void>;
}

export const ConvertOptimizeView: React.FC<ConvertOptimizeViewProps> = ({
  docTab,
  pdfProxy,
  onReplaceDocumentBytes,
  onOpenNewPdfTab,
}) => {
  const [section, setSection] = React.useState<'export' | 'create' | 'compress'>('export');

  // Export state
  const [exportFormat, setExportFormat] = React.useState<
    'docx' | 'xlsx' | 'markdown' | 'html' | 'txt' | 'csv' | 'json'
  >('markdown');
  const [exportingOffice, setExportingOffice] = React.useState(false);
  const [copiedText, setCopiedText] = React.useState(false);
  const [exportingImgs, setExportingImgs] = React.useState(false);
  const [imgFormat, setImgFormat] = React.useState<'image/png' | 'image/jpeg'>('image/png');

  // Image to PDF state
  const [queuedImages, setQueuedImages] = React.useState<{ id: string; name: string; dataUrl: string }[]>([]);
  const [imgPageSize, setImgPageSize] = React.useState<StandardPageSizeKey | 'Fit'>('A4');
  const [imgOrientation, setImgOrientation] = React.useState<'portrait' | 'landscape'>('portrait');
  const [imgMargin, setImgMargin] = React.useState(24);
  const [creatingPdf, setCreatingPdf] = React.useState(false);

  // Text/Markdown to PDF
  const [docTitleInput, setDocTitleInput] = React.useState('Small Business Policy Memo');
  const [docBodyInput, setDocBodyInput] = React.useState(
    '# Quarterly Vendor Checklist\n\n1. Verify W-9 and tax registration certificate.\n2. Confirm Net 15 or Net 30 invoice terms.\n3. Archive signed Master Service Agreement in offline vault.'
  );

  // Compression state
  const [preset, setPreset] = React.useState<CompressionPreset>('balanced');
  const [compressing, setCompressing] = React.useState(false);
  const [compressProgress, setCompressProgress] = React.useState(0);
  const [compressedResult, setCompressedResult] = React.useState<{
    bytes: Uint8Array;
    preset: CompressionPreset;
  } | null>(null);

  const exportPreview = React.useMemo(() => {
    if (exportFormat === 'markdown') {
      return convertPagesToMarkdown(docTab.pageTexts, docTab.name);
    }
    if (exportFormat === 'html') {
      return convertPagesToHtml(docTab.pageTexts, docTab.name);
    }
    if (exportFormat === 'csv') {
      return extractCsvFromPages(docTab.pageTexts);
    }
    if (exportFormat === 'json') {
      return exportPagesToJsonString(docTab.pageTexts, docTab.name, docTab.metadata);
    }
    if (exportFormat === 'docx') {
      return (
        `Microsoft Word (.docx) Export Outline — ${docTab.name}\n` +
        `====================================================\n\n` +
        docTab.pageTexts
          .map((p) => `[Heading: Page ${p.page}]\n${p.text || '(No selectable text)'}`)
          .join('\n\n--- Page Break ---\n\n')
      );
    }
    if (exportFormat === 'xlsx') {
      return (
        `Microsoft Excel (.xlsx) Workbook Preview — ${docTab.pageCount} sheet(s)\n` +
        `====================================================\n\n` +
        extractCsvFromPages(docTab.pageTexts)
      );
    }
    return docTab.pageTexts
      .map((p) => `--- Page ${p.page} ---\n${p.text || '(No selectable text)'}`)
      .join('\n\n');
  }, [docTab.pageTexts, docTab.name, docTab.metadata, docTab.pageCount, exportFormat]);

  const downloadExportFile = async () => {
    const baseName = docTab.name.replace(/\.pdf$/i, '');
    if (exportFormat === 'docx') {
      setExportingOffice(true);
      try {
        const blob = await exportPagesToDocxBlob(docTab.pageTexts, docTab.name);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${baseName}.docx`;
        a.click();
        URL.revokeObjectURL(url);
      } finally {
        setExportingOffice(false);
      }
      return;
    }

    if (exportFormat === 'xlsx') {
      setExportingOffice(true);
      try {
        const blob = await exportPagesToXlsxBlob(docTab.pageTexts, docTab.name);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${baseName}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      } finally {
        setExportingOffice(false);
      }
      return;
    }

    const extMap = {
      markdown: 'md',
      txt: 'txt',
      html: 'html',
      csv: 'csv',
      json: 'json',
    } as const;
    const mimeMap = {
      markdown: 'text/markdown',
      txt: 'text/plain',
      html: 'text/html',
      csv: 'text/csv',
      json: 'application/json',
    } as const;
    const blob = new Blob([exportPreview], { type: `${mimeMap[exportFormat]};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.${extMap[exportFormat]}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyExport = async () => {
    await navigator.clipboard.writeText(exportPreview);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 1800);
  };

  const handleExportImagesZip = async () => {
    if (!pdfProxy) return;
    setExportingImgs(true);
    try {
      const zip = new JSZip();
      const ext = imgFormat === 'image/png' ? 'png' : 'jpg';
      for (let p = 1; p <= pdfProxy.numPages; p++) {
        const res = await renderPageToDataUrl(pdfProxy, p, 1.8, imgFormat, 0.92);
        const base64 = res.dataUrl.split(',')[1];
        zip.file(`page_${String(p).padStart(3, '0')}.${ext}`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docTab.name.replace(/\.pdf$/i, '')}_pages.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingImgs(false);
    }
  };

  const handleQueueImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setQueuedImages((prev) => [
            ...prev,
            { id: `img-${Date.now()}-${Math.random()}`, name: file.name, dataUrl: reader.result as string },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= queuedImages.length) return;
    const copy = queuedImages.slice();
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    setQueuedImages(copy);
  };

  const handleBuildImagesPdf = async () => {
    if (queuedImages.length === 0) return;
    setCreatingPdf(true);
    try {
      const bytes = await imagesToPdf(queuedImages, {
        pageSize: imgPageSize,
        orientation: imgOrientation,
        marginPt: imgMargin,
      });
      await onOpenNewPdfTab(bytes, `Images_Bundle_${queuedImages.length}p.pdf`);
      setQueuedImages([]);
    } finally {
      setCreatingPdf(false);
    }
  };

  const handleBuildTextPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docBodyInput.trim()) return;
    setCreatingPdf(true);
    try {
      const bytes = await textToPdf(docBodyInput, docTitleInput, 'A4');
      const slug = (docTitleInput.trim() || 'Document').replace(/\s+/g, '_');
      await onOpenNewPdfTab(bytes, `${slug}.pdf`);
    } finally {
      setCreatingPdf(false);
    }
  };

  const handleRunCompression = async () => {
    setCompressing(true);
    setCompressProgress(5);
    try {
      const out = await compressPdfBytes(docTab.bytes, preset, setCompressProgress);
      setCompressedResult({ bytes: out, preset });
    } finally {
      setCompressing(false);
    }
  };

  const downloadCompressed = () => {
    if (!compressedResult) return;
    const blob = new Blob([new Uint8Array(compressedResult.bytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docTab.name.replace(/\.pdf$/i, '')}_${compressedResult.preset}_optimized.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scannedPages = docTab.pageTexts.filter((p) => p.isLikelyScanned);

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F7] dark:bg-[#0E1116] p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Convert, Optimize &amp; Extract
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              All conversions run 100% locally in your workspace with zero cloud uploads.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'export', label: 'Export from PDF' },
                { id: 'create', label: 'Create PDF' },
                { id: 'compress', label: 'Compress & OCR Check' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  section === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* SECTION 1: EXPORT FROM PDF */}
        {section === 'export' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Document, Office &amp; Data Export
                </h2>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'docx', label: 'Word Document (.docx)', icon: <FileText className="w-4 h-4" /> },
                      { id: 'xlsx', label: 'Excel Workbook (.xlsx)', icon: <FileSpreadsheet className="w-4 h-4" /> },
                      { id: 'markdown', label: 'Markdown (.md)', icon: <FileText className="w-4 h-4" /> },
                      { id: 'html', label: 'Web HTML (.html)', icon: <FileCode className="w-4 h-4" /> },
                      { id: 'txt', label: 'Plain Text (.txt)', icon: <FileText className="w-4 h-4" /> },
                      { id: 'csv', label: 'Table CSV (.csv)', icon: <FileSpreadsheet className="w-4 h-4" /> },
                      { id: 'json', label: 'Structured JSON (.json)', icon: <FileCode className="w-4 h-4" /> },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExportFormat(opt.id)}
                      className={`w-full px-3 py-2 rounded-md border text-xs font-medium flex items-center gap-2.5 transition-colors ${
                        exportFormat === opt.id
                          ? 'border-[#C8322B] bg-[#C8322B]/8 text-[#C8322B]'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Extraction preserves reading order and whitespace columns; complex multi-column magazine layouts may require manual review after export.
                </p>
              </div>

              <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                  <FileImage className="w-4 h-4 text-[#C8322B]" />
                  <h2 className="font-display text-sm font-semibold">PDF to High-Res Images</h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Render all {docTab.pageCount} pages of <strong>{docTab.name}</strong> into a bundled ZIP archive.
                </p>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Image export format"
                    value={imgFormat}
                    onChange={(e) => setImgFormat(e.target.value as 'image/png' | 'image/jpeg')}
                    className="h-9 flex-1 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="image/png">PNG (Lossless)</option>
                    <option value="image/jpeg">JPEG (Compact)</option>
                  </select>
                  <button
                    type="button"
                    disabled={exportingImgs || !pdfProxy}
                    onClick={handleExportImagesZip}
                    className="h-9 px-3.5 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportingImgs ? 'Rendering...' : 'Export ZIP'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Live Extracted Preview ({exportFormat.toUpperCase()})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedText ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingOffice}
                    onClick={downloadExportFile}
                    className="h-8 px-3 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {exportingOffice
                        ? 'Building...'
                        : `Download .${exportFormat === 'markdown' ? 'md' : exportFormat}`}
                    </span>
                  </button>
                </div>
              </div>
              <pre className="flex-1 p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-auto max-h-[460px] whitespace-pre-wrap leading-relaxed">
                {exportPreview}
              </pre>
            </div>
          </div>
        )}

        {/* SECTION 2: CREATE PDF */}
        {section === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Images to PDF */}
            <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Images to PDF Builder
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Combine receipts, scans, or product photos (JPG/PNG) into a single clean PDF document.
                </p>
              </div>

              <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#C8322B] cursor-pointer text-xs text-slate-600 dark:text-slate-300 transition-colors">
                <Upload className="w-5 h-5 text-[#C8322B]" />
                <span>Select JPG or PNG images to add</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  multiple
                  onChange={handleQueueImages}
                  className="hidden"
                />
              </label>

              {queuedImages.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {queuedImages.map((img, idx) => (
                    <div
                      key={img.id}
                      className="flex items-center justify-between gap-2 p-2 rounded border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={img.dataUrl} alt={img.name} className="w-8 h-8 object-cover rounded shrink-0" />
                        <span className="truncate text-slate-800 dark:text-slate-100">{img.name}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button type="button" onClick={() => moveImage(idx, -1)} aria-label="Move up" className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => moveImage(idx, 1)} aria-label="Move down" className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQueuedImages((prev) => prev.filter((x) => x.id !== img.id))}
                          aria-label="Remove image"
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label htmlFor="img-pagesize" className="block text-slate-500 mb-1">Page Size</label>
                  <select
                    id="img-pagesize"
                    value={imgPageSize}
                    onChange={(e) => setImgPageSize(e.target.value as StandardPageSizeKey | 'Fit')}
                    className="w-full h-8 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="Legal">Legal</option>
                    <option value="Fit">Fit to Image</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="img-orient" className="block text-slate-500 mb-1">Orientation</label>
                  <select
                    id="img-orient"
                    value={imgOrientation}
                    onChange={(e) => setImgOrientation(e.target.value as 'portrait' | 'landscape')}
                    className="w-full h-8 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="img-margin" className="block text-slate-500 mb-1">Margin (pt)</label>
                  <input
                    id="img-margin"
                    type="number"
                    min={0}
                    max={72}
                    value={imgMargin}
                    onChange={(e) => setImgMargin(Number(e.target.value))}
                    className="w-full h-8 px-2 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={queuedImages.length === 0 || creatingPdf}
                onClick={handleBuildImagesPdf}
                className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-40 text-white text-xs font-medium"
              >
                {creatingPdf ? 'Building PDF...' : `Create PDF from ${queuedImages.length} ${queuedImages.length === 1 ? 'Image' : 'Images'}`}
              </button>
            </div>

            {/* Markdown / Text to PDF */}
            <form
              onSubmit={handleBuildTextPdf}
              className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 flex flex-col"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Markdown / Text to PDF
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Draft business memos, policies, or quotes and compile directly into a clean A4 PDF tab.
                </p>
              </div>
              <div>
                <label htmlFor="md-pdf-title" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Document Title
                </label>
                <input
                  id="md-pdf-title"
                  type="text"
                  value={docTitleInput}
                  onChange={(e) => setDocTitleInput(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex-1 flex flex-col">
                <label htmlFor="md-pdf-body" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Content (# for headings)
                </label>
                <textarea
                  id="md-pdf-body"
                  rows={8}
                  value={docBodyInput}
                  onChange={(e) => setDocBodyInput(e.target.value)}
                  className="w-full flex-1 p-3 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={creatingPdf || !docBodyInput.trim()}
                className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-40 text-white text-xs font-medium"
              >
                Generate &amp; Open PDF
              </button>
            </form>
          </div>
        )}

        {/* SECTION 3: COMPRESS & OCR TEXT LAYER */}
        {section === 'compress' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Minimize2 className="w-4 h-4 text-[#C8322B]" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  PDF Compression &amp; Optimization
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Re-encodes heavy page graphics at calibrated resolution and JPEG quality. Measure actual before and after file size before saving.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'low', label: 'Low', desc: 'High fidelity · 1.5x' },
                    { id: 'balanced', label: 'Balanced', desc: 'Recommended · 1.2x' },
                    { id: 'high', label: 'High', desc: 'Email friendly · 0.95x' },
                    { id: 'maximum', label: 'Maximum', desc: 'Smallest file · 0.72x' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`p-3 rounded-md border text-left transition-colors ${
                      preset === p.id
                        ? 'border-[#C8322B] bg-[#C8322B]/8'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{p.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={compressing}
                onClick={handleRunCompression}
                className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white text-xs font-medium"
              >
                {compressing ? `Optimizing... ${compressProgress}%` : `Run ${preset} Compression`}
              </button>

              {compressedResult && (
                <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <div className="text-slate-500">Original</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {formatBytes(docTab.sizeBytes)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Optimized</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {formatBytes(compressedResult.bytes.byteLength)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Change</div>
                      <div className="font-mono font-semibold text-[#C8322B]">
                        {calculateReductionPercent(docTab.sizeBytes, compressedResult.bytes.byteLength) >= 0
                          ? `-${calculateReductionPercent(docTab.sizeBytes, compressedResult.bytes.byteLength)}%`
                          : `+${Math.abs(calculateReductionPercent(docTab.sizeBytes, compressedResult.bytes.byteLength))}%`}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onReplaceDocumentBytes(
                          compressedResult.bytes,
                          `Applied ${compressedResult.preset} compression.`
                        )
                      }
                      className="flex-1 h-8 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
                    >
                      Apply to Current Tab
                    </button>
                    <button
                      type="button"
                      onClick={downloadCompressed}
                      className="h-8 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      Download
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Text Layer & Scanned Page Audit */}
            <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2">
                <ScanText className="w-4 h-4 text-[#C8322B]" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Text Layer &amp; Scanned Page Audit
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspects every page of <strong>{docTab.name}</strong> to detect whether searchable text is present or if a page is image-only (scanned).
              </p>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 max-h-64 overflow-y-auto text-xs">
                {docTab.pageTexts.map((p) => (
                  <div key={p.page} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-700 dark:text-slate-200">Page {p.page}</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {p.wordCount} words
                    </span>
                    <span
                      className={
                        p.isLikelyScanned
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : 'text-emerald-700 dark:text-emerald-400 font-medium'
                      }
                    >
                      {p.isLikelyScanned ? 'Image / Scanned' : 'Searchable Text'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-400">
                {scannedPages.length === 0
                  ? 'All pages contain an embedded searchable text layer ready for instant search, copy, and Markdown/CSV export.'
                  : `${scannedPages.length} page(s) have minimal or no embedded text. Use Edit → Text to add searchable English or Nepali Unicode text annotations.`}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
