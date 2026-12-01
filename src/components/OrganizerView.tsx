import React from 'react';
import {
  RotateCw,
  Copy,
  Trash2,
  FilePlus2,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Scissors,
  Layers,
  Droplets,
  Hash,
  Crop,
} from 'lucide-react';
import type { PdfDocumentTab } from '../types/pdf';
import type { PdfProxy } from '../services/pdfRenderer';
import { parsePageRange, reorderArray } from '../utils/pdfLogic';
import {
  applyHeaderFooterAndNumbering,
  applyWatermarkToPdf,
  cropPagesMarginInPdf,
  deletePagesFromPdf,
  duplicatePageInPdf,
  extractPagesFromPdf,
  insertBlankPageInPdf,
  mergePdfBuffers,
  reorderPagesInPdf,
  resizePagesInPdf,
  rotatePagesInPdf,
  type StandardPageSizeKey,
} from '../services/pdfEngine';

interface OrganizerViewProps {
  docTab: PdfDocumentTab;
  allTabs: PdfDocumentTab[];
  pdfProxy: PdfProxy | null;
  onReplaceDocumentBytes: (bytes: Uint8Array, message: string) => Promise<void>;
  onOpenExtractedPdf: (bytes: Uint8Array, name: string) => Promise<void>;
  onJumpToPageInReader: (pageNum: number) => void;
}

const PageGridThumb: React.FC<{
  pdfProxy: PdfProxy | null;
  pageNum: number;
  selected: boolean;
  onToggleSelect: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenPage: () => void;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  canDelete: boolean;
}> = ({
  pdfProxy,
  pageNum,
  selected,
  onToggleSelect,
  onMoveLeft,
  onMoveRight,
  onRotate,
  onDuplicate,
  onDelete,
  onOpenPage,
  canMoveLeft,
  canMoveRight,
  canDelete,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    async function draw() {
      if (!pdfProxy || !canvasRef.current) return;
      try {
        const page = await pdfProxy.getPage(pageNum);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 0.42 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        task = page.render({ canvasContext: ctx, viewport, canvas });
        await task.promise;
      } catch {
        // Ignore cancelled task
      }
    }
    draw();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdfProxy, pageNum]);

  return (
    <div
      className={`group rounded-lg border bg-white dark:bg-[#151A22] p-3 flex flex-col gap-2.5 transition-colors ${
        selected
          ? 'border-[#C8322B] ring-1 ring-[#C8322B]'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-2 cursor-pointer font-mono tabular-nums text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={`Select page ${pageNum}`}
            className="w-4 h-4 accent-[#C8322B] rounded"
          />
          <span>Page {pageNum}</span>
        </label>
        <button
          type="button"
          onClick={onOpenPage}
          className="text-[11px] font-medium text-[#C8322B] hover:underline"
        >
          View
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleSelect}
        className="w-full aspect-[3/4] bg-slate-100 dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden p-2"
      >
        <canvas ref={canvasRef} className="max-w-full max-h-full object-contain shadow-xs" />
      </button>

      <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onMoveLeft}
            disabled={!canMoveLeft}
            aria-label={`Move page ${pageNum} left`}
            title="Move left"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveRight}
            disabled={!canMoveRight}
            aria-label={`Move page ${pageNum} right`}
            title="Move right"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onRotate}
            aria-label={`Rotate page ${pageNum} 90 degrees`}
            title="Rotate 90°"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            aria-label={`Duplicate page ${pageNum}`}
            title="Duplicate page"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={!canDelete}
            aria-label={`Delete page ${pageNum}`}
            title="Delete page"
            className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-30"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const OrganizerView: React.FC<OrganizerViewProps> = ({
  docTab,
  allTabs,
  pdfProxy,
  onReplaceDocumentBytes,
  onOpenExtractedPdf,
  onJumpToPageInReader,
}) => {
  const [selectedPages, setSelectedPages] = React.useState<number[]>([1]);
  const [rangeInput, setRangeInput] = React.useState('all');
  const [rangeError, setRangeError] = React.useState<string | null>(null);
  const [blankSize, setBlankSize] = React.useState<StandardPageSizeKey>('A4');
  const [activeToolPanel, setActiveToolPanel] = React.useState<
    'none' | 'watermark' | 'headers' | 'merge' | 'crop'
  >('none');
  const [busy, setBusy] = React.useState(false);

  // Resize & Crop form
  const [resizeTarget, setResizeTarget] = React.useState<StandardPageSizeKey>('A4');
  const [cropMarginPt, setCropMarginPt] = React.useState(24);

  // Watermark form
  const [wmText, setWmText] = React.useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = React.useState(0.18);
  const [wmColor, setWmColor] = React.useState('#C8322B');

  // Header/Footer/Bates form
  const [headerText, setHeaderText] = React.useState('');
  const [footerText, setFooterText] = React.useState('Prepared with PDF Studio');
  const [batesPrefix, setBatesPrefix] = React.useState('');
  const [includePageNums, setIncludePageNums] = React.useState(true);
  const [startNum, setStartNum] = React.useState(1);

  // Merge target
  const [mergeTabId, setMergeTabId] = React.useState<string>('');
  const mergeFileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setSelectedPages((prev) => prev.filter((p) => p <= docTab.pageCount));
  }, [docTab.pageCount, docTab.id]);

  const applyRangeSelection = (expr: string) => {
    setRangeInput(expr);
    const parsed = parsePageRange(expr, docTab.pageCount);
    if (parsed.error) {
      setRangeError(parsed.error);
    } else {
      setRangeError(null);
      setSelectedPages(parsed.pages);
    }
  };

  const togglePage = (p: number) => {
    setSelectedPages((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p].sort((a, b) => a - b)
    );
  };

  const runMutation = async (fn: () => Promise<Uint8Array>, message: string) => {
    setBusy(true);
    try {
      const nextBytes = await fn();
      await onReplaceDocumentBytes(nextBytes, message);
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (fromIdx: number, toIdx: number) => {
    const order = Array.from({ length: docTab.pageCount }, (_, i) => i);
    const reordered = reorderArray(order, fromIdx, toIdx);
    await runMutation(
      () => reorderPagesInPdf(docTab.bytes, reordered),
      `Moved page ${fromIdx + 1} to position ${toIdx + 1}.`
    );
  };

  const handleReverseAll = async () => {
    const reversed = Array.from({ length: docTab.pageCount }, (_, i) => docTab.pageCount - 1 - i);
    await runMutation(() => reorderPagesInPdf(docTab.bytes, reversed), 'Reversed page order.');
  };

  const handleExtractSelected = async () => {
    if (selectedPages.length === 0) return;
    setBusy(true);
    try {
      const out = await extractPagesFromPdf(docTab.bytes, selectedPages);
      const base = docTab.name.replace(/\.pdf$/i, '');
      await onOpenExtractedPdf(out, `${base}_pages_${selectedPages[0]}-${selectedPages[selectedPages.length - 1]}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const handleMergeFromTab = async () => {
    const other = allTabs.find((t) => t.id === mergeTabId);
    if (!other) return;
    await runMutation(
      () => mergePdfBuffers([docTab.bytes, other.bytes]),
      `Merged ${other.name} (${other.pageCount} pages) into ${docTab.name}.`
    );
    setActiveToolPanel('none');
  };

  const handleMergeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const buffers: Uint8Array[] = [docTab.bytes];
    for (let i = 0; i < files.length; i++) {
      const ab = await files[i].arrayBuffer();
      buffers.push(new Uint8Array(ab));
    }
    await runMutation(
      () => mergePdfBuffers(buffers),
      `Merged ${files.length} external PDF ${files.length === 1 ? 'file' : 'files'}.`
    );
    e.target.value = '';
    setActiveToolPanel('none');
  };

  const otherTabs = allTabs.filter((t) => t.id !== docTab.id);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F4F5F7] dark:bg-[#0E1116]">
      {/* Organizer Action Ribbon */}
      <div className="bg-white dark:bg-[#151A22] border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              runMutation(
                () => insertBlankPageInPdf(docTab.bytes, docTab.pageCount, blankSize),
                `Inserted blank ${blankSize} page.`
              )
            }
            className="h-8 px-3 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Insert Blank Page</span>
          </button>

          <select
            aria-label="Blank page size"
            value={blankSize}
            onChange={(e) => setBlankSize(e.target.value as StandardPageSizeKey)}
            className="h-8 px-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
          >
            <option value="A4">A4</option>
            <option value="Letter">Letter</option>
            <option value="Legal">Legal</option>
            <option value="A3">A3</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() => setActiveToolPanel(activeToolPanel === 'merge' ? 'none' : 'merge')}
            className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              activeToolPanel === 'merge'
                ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B]'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Merge PDF</span>
          </button>

          <button
            type="button"
            disabled={busy || selectedPages.length === 0}
            onClick={handleExtractSelected}
            className="h-8 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split / Extract ({selectedPages.length})</span>
          </button>

          <button
            type="button"
            disabled={busy || selectedPages.length === 0}
            onClick={() =>
              runMutation(
                () => rotatePagesInPdf(docTab.bytes, selectedPages, 90),
                `Rotated ${selectedPages.length} selected pages.`
              )
            }
            className="h-8 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate Selected</span>
          </button>

          <button
            type="button"
            disabled={busy || docTab.pageCount < 2}
            onClick={handleReverseAll}
            className="h-8 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Reverse Order</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToolPanel(activeToolPanel === 'watermark' ? 'none' : 'watermark')}
            className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              activeToolPanel === 'watermark'
                ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B]'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span>Watermark</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToolPanel(activeToolPanel === 'headers' ? 'none' : 'headers')}
            className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              activeToolPanel === 'headers'
                ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B]'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span>Header, Footer &amp; Bates</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveToolPanel(activeToolPanel === 'crop' ? 'none' : 'crop')}
            className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
              activeToolPanel === 'crop'
                ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B]'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>Resize &amp; Crop</span>
          </button>
        </div>

        {/* Flexible Page Range Input */}
        <div className="flex items-center gap-2">
          <label htmlFor="organizer-range" className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Select range:
          </label>
          <input
            id="organizer-range"
            type="text"
            value={rangeInput}
            onChange={(e) => applyRangeSelection(e.target.value)}
            placeholder="1-3, 5, odd, even"
            className="w-36 h-8 px-2.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => applyRangeSelection('odd')}
            className="text-xs text-slate-600 dark:text-slate-300 hover:text-[#C8322B]"
          >
            Odd
          </button>
          <button
            type="button"
            onClick={() => applyRangeSelection('even')}
            className="text-xs text-slate-600 dark:text-slate-300 hover:text-[#C8322B]"
          >
            Even
          </button>
          <button
            type="button"
            onClick={() => applyRangeSelection('all')}
            className="text-xs text-slate-600 dark:text-slate-300 hover:text-[#C8322B]"
          >
            All
          </button>
        </div>
      </div>

      {rangeError && (
        <div className="px-6 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {rangeError}
        </div>
      )}

      {/* Contextual Batch Tool Drawer */}
      {activeToolPanel !== 'none' && (
        <div className="bg-slate-50 dark:bg-[#11151C] border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          {activeToolPanel === 'merge' && (
            <div className="max-w-3xl flex flex-wrap items-end gap-4">
              {otherTabs.length > 0 && (
                <div className="space-y-1">
                  <label htmlFor="merge-tab-select" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                    Append another open document
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="merge-tab-select"
                      value={mergeTabId}
                      onChange={(e) => setMergeTabId(e.target.value)}
                      className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Choose open tab...</option>
                      {otherTabs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.pageCount} pages)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!mergeTabId || busy}
                      onClick={handleMergeFromTab}
                      className="h-9 px-3.5 rounded-md bg-[#C8322B] text-white text-xs font-medium hover:bg-[#AD2822] disabled:opacity-40"
                    >
                      Merge Tab
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Or merge PDF files from device
                </span>
                <input
                  ref={mergeFileRef}
                  type="file"
                  accept="application/pdf"
                  multiple
                  onChange={handleMergeFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mergeFileRef.current?.click()}
                  className="h-9 px-3.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Choose PDF Files to Append
                </button>
              </div>
            </div>
          )}

          {activeToolPanel === 'watermark' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targets = selectedPages.length ? selectedPages : Array.from({ length: docTab.pageCount }, (_, i) => i + 1);
                runMutation(
                  () =>
                    applyWatermarkToPdf(docTab.bytes, {
                      text: wmText,
                      opacity: wmOpacity,
                      fontSize: 48,
                      rotation: -35,
                      color: wmColor,
                      pages: targets,
                    }),
                  `Applied "${wmText}" watermark to ${targets.length} pages.`
                );
                setActiveToolPanel('none');
              }}
              className="max-w-4xl flex flex-wrap items-end gap-4"
            >
              <div>
                <label htmlFor="wm-text" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Watermark Text
                </label>
                <input
                  id="wm-text"
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  className="h-9 w-52 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="wm-opacity" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Opacity ({Math.round(wmOpacity * 100)}%)
                </label>
                <input
                  id="wm-opacity"
                  type="range"
                  min="0.08"
                  max="0.55"
                  step="0.02"
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="w-32 accent-[#C8322B]"
                />
              </div>
              <div>
                <label htmlFor="wm-color" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Color
                </label>
                <input
                  id="wm-color"
                  type="color"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700 bg-white p-1"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium"
              >
                Apply Watermark
              </button>
            </form>
          )}

          {activeToolPanel === 'headers' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const targets = selectedPages.length ? selectedPages : Array.from({ length: docTab.pageCount }, (_, i) => i + 1);
                runMutation(
                  () =>
                    applyHeaderFooterAndNumbering(docTab.bytes, {
                      headerText,
                      footerText,
                      includePageNumbers: includePageNums,
                      batesPrefix,
                      startNumber: startNum,
                      pages: targets,
                    }),
                  `Applied header/footer and numbering to ${targets.length} pages.`
                );
                setActiveToolPanel('none');
              }}
              className="max-w-5xl flex flex-wrap items-end gap-4"
            >
              <div>
                <label htmlFor="hf-header" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Header Text
                </label>
                <input
                  id="hf-header"
                  type="text"
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder="Company / Contract Ref"
                  className="h-9 w-44 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="hf-footer" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Footer Text
                </label>
                <input
                  id="hf-footer"
                  type="text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="h-9 w-44 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="hf-bates" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Bates Prefix (optional)
                </label>
                <input
                  id="hf-bates"
                  type="text"
                  value={batesPrefix}
                  onChange={(e) => setBatesPrefix(e.target.value)}
                  placeholder="e.g. EXH"
                  className="h-9 w-28 px-3 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="hf-start" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Start #
                </label>
                <input
                  id="hf-start"
                  type="number"
                  min={1}
                  value={startNum}
                  onChange={(e) => setStartNum(Math.max(1, Number(e.target.value)))}
                  className="h-9 w-20 px-2.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <label className="flex items-center gap-2 h-9 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePageNums}
                  onChange={(e) => setIncludePageNums(e.target.checked)}
                  className="accent-[#C8322B]"
                />
                <span>Page Numbers</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium"
              >
                Apply to Selected
              </button>
            </form>
          )}

          {activeToolPanel === 'crop' && (
            <div className="max-w-4xl flex flex-wrap items-end gap-6">
              <div className="flex items-end gap-2">
                <div>
                  <label htmlFor="resize-page-size" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Standardize Page Size
                  </label>
                  <select
                    id="resize-page-size"
                    value={resizeTarget}
                    onChange={(e) => setResizeTarget(e.target.value as StandardPageSizeKey)}
                    className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="Letter">US Letter (8.5 × 11 in)</option>
                    <option value="Legal">US Legal (8.5 × 14 in)</option>
                    <option value="A3">A3 (297 × 420 mm)</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const targets = selectedPages.length
                      ? selectedPages
                      : Array.from({ length: docTab.pageCount }, (_, i) => i + 1);
                    runMutation(
                      () => resizePagesInPdf(docTab.bytes, targets, resizeTarget),
                      `Resized ${targets.length} page(s) to ${resizeTarget}.`
                    );
                    setActiveToolPanel('none');
                  }}
                  className="h-9 px-3.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
                >
                  Resize Selected
                </button>
              </div>

              <div className="flex items-end gap-2">
                <div>
                  <label htmlFor="crop-margin-pt" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Trim Margin (pt)
                  </label>
                  <input
                    id="crop-margin-pt"
                    type="number"
                    min={4}
                    max={140}
                    value={cropMarginPt}
                    onChange={(e) => setCropMarginPt(Math.max(0, Number(e.target.value)))}
                    className="h-9 w-24 px-2.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const targets = selectedPages.length
                      ? selectedPages
                      : Array.from({ length: docTab.pageCount }, (_, i) => i + 1);
                    runMutation(
                      () => cropPagesMarginInPdf(docTab.bytes, targets, cropMarginPt),
                      `Trimmed ${cropMarginPt}pt margin on ${targets.length} page(s).`
                    );
                    setActiveToolPanel('none');
                  }}
                  className="h-9 px-3.5 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium"
                >
                  Crop Margins
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Visual Page Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-4 text-xs text-slate-500 dark:text-slate-400">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Page Organizer — {docTab.name}
            </h2>
            <span className="font-mono tabular-nums">
              {selectedPages.length} of {docTab.pageCount} selected
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: docTab.pageCount }, (_, i) => i + 1).map((pageNum) => (
              <PageGridThumb
                key={`${docTab.id}-${pageNum}-${docTab.sizeBytes}`}
                pdfProxy={pdfProxy}
                pageNum={pageNum}
                selected={selectedPages.includes(pageNum)}
                onToggleSelect={() => togglePage(pageNum)}
                onMoveLeft={() => handleMove(pageNum - 1, pageNum - 2)}
                onMoveRight={() => handleMove(pageNum - 1, pageNum)}
                onRotate={() =>
                  runMutation(
                    () => rotatePagesInPdf(docTab.bytes, [pageNum], 90),
                    `Rotated page ${pageNum} by 90°.`
                  )
                }
                onDuplicate={() =>
                  runMutation(
                    () => duplicatePageInPdf(docTab.bytes, pageNum),
                    `Duplicated page ${pageNum}.`
                  )
                }
                onDelete={() =>
                  runMutation(
                    () => deletePagesFromPdf(docTab.bytes, [pageNum]),
                    `Deleted page ${pageNum}.`
                  )
                }
                onOpenPage={() => onJumpToPageInReader(pageNum)}
                canMoveLeft={pageNum > 1 && !busy}
                canMoveRight={pageNum < docTab.pageCount && !busy}
                canDelete={docTab.pageCount > 1 && !busy}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
