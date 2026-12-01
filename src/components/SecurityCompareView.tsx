import React from 'react';
import {
  ShieldAlert,
  Trash2,
  FileDiff,
  FileCog,
  Eraser,
  CheckCircle2,
  Upload,
} from 'lucide-react';
import type { PdfAnnotation, PdfDocumentTab, PdfMetadataInfo } from '../types/pdf';
import {
  applyPermanentRedactions,
  disposePdfProxy,
  extractAllPageTexts,
  loadPdfProxy,
} from '../services/pdfRenderer';
import { stripPdfMetadata, updatePdfMetadata } from '../services/pdfEngine';
import { diffPageTexts } from '../utils/pdfLogic';

interface SecurityComparePanelProps {
  subView: 'redact' | 'metadata' | 'compare';
  onChangeSubView: (v: 'redact' | 'metadata' | 'compare') => void;
  docTab: PdfDocumentTab;
  allTabs: PdfDocumentTab[];
  onActivateRedactTool: () => void;
  onDeleteAnnotation: (id: string) => void;
  onReplaceDocumentBytes: (
    bytes: Uint8Array,
    message: string,
    clearRedactions?: boolean
  ) => Promise<void>;
}

export const SecurityComparePanel: React.FC<SecurityComparePanelProps> = ({
  subView,
  onChangeSubView,
  docTab,
  allTabs,
  onActivateRedactTool,
  onDeleteAnnotation,
  onReplaceDocumentBytes,
}) => {
  const [busy, setBusy] = React.useState(false);

  // Metadata state
  const [metaForm, setMetaForm] = React.useState<PdfMetadataInfo>(docTab.metadata);
  React.useEffect(() => {
    setMetaForm(docTab.metadata);
  }, [docTab.id, docTab.metadata]);

  // Compare state
  const otherTabs = allTabs.filter((t) => t.id !== docTab.id);
  const [compareTabId, setCompareTabId] = React.useState<string>(otherTabs[0]?.id ?? '');
  const [externalCompare, setExternalCompare] = React.useState<{
    name: string;
    pageTexts: { page: number; text: string }[];
  } | null>(null);
  const [comparePage, setComparePage] = React.useState(1);

  React.useEffect(() => {
    if (!compareTabId && otherTabs[0]) {
      setCompareTabId(otherTabs[0].id);
    }
  }, [otherTabs, compareTabId]);

  const queuedRedactions = docTab.annotations.filter((a) => a.type === 'redact');

  const handleApplyPermanentRedaction = async () => {
    if (queuedRedactions.length === 0) return;
    setBusy(true);
    try {
      const sanitized = await applyPermanentRedactions(docTab.bytes, queuedRedactions);
      await onReplaceDocumentBytes(
        sanitized,
        `Permanently redacted ${queuedRedactions.length} region(s) and stripped metadata.`,
        true
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const next = await updatePdfMetadata(docTab.bytes, metaForm);
      await onReplaceDocumentBytes(next, 'Saved document metadata.');
    } finally {
      setBusy(false);
    }
  };

  const handleStripMetadata = async () => {
    setBusy(true);
    try {
      const next = await stripPdfMetadata(docTab.bytes);
      await onReplaceDocumentBytes(next, 'Stripped all identifying document metadata.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadComparePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ab = await file.arrayBuffer();
    const proxy = await loadPdfProxy(new Uint8Array(ab));
    const texts = await extractAllPageTexts(proxy);
    disposePdfProxy(proxy);
    setExternalCompare({ name: file.name, pageTexts: texts });
    setCompareTabId('__external__');
    setComparePage(1);
    e.target.value = '';
  };

  const compareTarget = React.useMemo(() => {
    if (compareTabId === '__external__' && externalCompare) {
      return externalCompare;
    }
    const found = allTabs.find((t) => t.id === compareTabId);
    if (!found) return null;
    return { name: found.name, pageTexts: found.pageTexts };
  }, [compareTabId, externalCompare, allTabs]);

  const maxComparePages = Math.max(
    docTab.pageCount,
    compareTarget?.pageTexts.length ?? 1
  );

  const pageDiff = React.useMemo(() => {
    if (!compareTarget) return null;
    const textA = docTab.pageTexts[comparePage - 1]?.text ?? '';
    const textB = compareTarget.pageTexts[comparePage - 1]?.text ?? '';
    return diffPageTexts(textA, textB);
  }, [docTab.pageTexts, compareTarget, comparePage]);

  // When in Redact mode, render as a sleek right-hand studio panel alongside the live PDF canvas
  if (subView === 'redact') {
    return (
      <aside
        aria-label="Permanent Redaction Controls"
        className="absolute inset-y-0 right-0 z-30 shadow-xl md:static md:shadow-none w-80 lg:w-88 max-w-[92vw] bg-white dark:bg-[#151A22] border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 overflow-hidden"
      >
        <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11151C] grid grid-cols-3 gap-1">
          {(
            [
              { id: 'redact', label: 'Redact' },
              { id: 'metadata', label: 'Metadata' },
              { id: 'compare', label: 'Compare' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSubView(t.id)}
              className={`h-8 rounded-md text-xs font-medium transition-colors ${
                subView === t.id
                  ? 'bg-white dark:bg-slate-800 text-[#C8322B] dark:text-[#EF635B] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <ShieldAlert className="w-4 h-4 text-[#C8322B]" />
              <h3 className="font-display text-sm font-semibold">True Permanent Redaction</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Draw boxes over sensitive account numbers, emails, or clauses on the canvas. Applying redaction burns opaque masks into rasterized page pixels and strips metadata so underlying text cannot be copied or recovered.
            </p>
          </div>

          <button
            type="button"
            onClick={onActivateRedactTool}
            className="w-full h-9 rounded-md border border-[#C8322B] text-[#C8322B] hover:bg-[#C8322B]/8 text-xs font-medium"
          >
            Draw Redaction Box on Page
          </button>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Queued Redactions ({queuedRedactions.length})
            </div>
            {queuedRedactions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
                Drag across any area on the PDF page to mark content for permanent removal.
              </p>
            ) : (
              <div className="space-y-1.5">
                {queuedRedactions.map((r: PdfAnnotation, idx) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    <span className="font-mono text-slate-700 dark:text-slate-200">
                      Region #{idx + 1} · Page {r.page}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteAnnotation(r.id)}
                      aria-label={`Remove redaction region ${idx + 1}`}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={queuedRedactions.length === 0 || busy}
            onClick={handleApplyPermanentRedaction}
            className="w-full h-10 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{busy ? 'Sanitizing PDF...' : 'Apply Permanent Redaction'}</span>
          </button>
        </div>
      </aside>
    );
  }

  // Full workspace views for Metadata Sanitizer & PDF Comparison
  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F7] dark:bg-[#0E1116] p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Security, Sanitization &amp; Comparison
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Permanently redact sensitive areas, scrub hidden metadata, or audit changes between document versions.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'redact', label: 'Permanent Redaction' },
                { id: 'metadata', label: 'Metadata & Sanitize' },
                { id: 'compare', label: 'Compare PDFs' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubView(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  subView === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {subView === 'metadata' && (
          <form
            onSubmit={handleSaveMetadata}
            className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5 max-w-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCog className="w-4 h-4 text-[#C8322B]" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Document Metadata — {docTab.name}
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleStripMetadata}
                className="h-8 px-3 rounded-md border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-medium flex items-center gap-1.5"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Strip All Metadata</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {(
                [
                  { key: 'title', label: 'Document Title' },
                  { key: 'author', label: 'Author / Organization' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'keywords', label: 'Keywords (comma-separated)' },
                  { key: 'creator', label: 'Creator Application' },
                  { key: 'producer', label: 'PDF Producer' },
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1">
                  <label
                    htmlFor={`meta-${field.key}`}
                    className="block font-medium text-slate-700 dark:text-slate-300"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`meta-${field.key}`}
                    type="text"
                    value={metaForm[field.key]}
                    onChange={(e) =>
                      setMetaForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium"
            >
              {busy ? 'Saving...' : 'Save Metadata to PDF'}
            </button>
          </form>
        )}

        {subView === 'compare' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Baseline Document (A)
                  </div>
                  <div className="h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 flex items-center">
                    {docTab.name} ({docTab.pageCount} pages)
                  </div>
                </div>

                <div>
                  <label htmlFor="compare-target" className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Compare Against (B)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      id="compare-target"
                      value={compareTabId}
                      onChange={(e) => {
                        setCompareTabId(e.target.value);
                        setComparePage(1);
                      }}
                      className="h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      {otherTabs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.pageCount} pages)
                        </option>
                      ))}
                      {externalCompare && (
                        <option value="__external__">{externalCompare.name} (Uploaded)</option>
                      )}
                      {otherTabs.length === 0 && !externalCompare && (
                        <option value="">Upload a second PDF to compare</option>
                      )}
                    </select>

                    <label className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload PDF</span>
                      <input type="file" accept="application/pdf" onChange={handleUploadComparePdf} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              {compareTarget && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="compare-page" className="text-slate-500">Page:</label>
                  <select
                    id="compare-page"
                    value={comparePage}
                    onChange={(e) => setComparePage(Number(e.target.value))}
                    className="h-9 px-2.5 font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {Array.from({ length: maxComparePages }, (_, i) => i + 1).map((p) => (
                      <option key={p} value={p}>
                        Page {p}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {pageDiff && compareTarget ? (
              <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                    <FileDiff className="w-4 h-4 text-[#C8322B]" />
                    <span>
                      Page {comparePage} Text Differences ({docTab.name} vs {compareTarget.name})
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-emerald-700 dark:text-emerald-400">+{pageDiff.addedCount} added</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-red-700 dark:text-red-400">-{pageDiff.removedCount} removed</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500">{pageDiff.unchangedCount} unchanged</span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono text-xs max-h-[460px] overflow-y-auto">
                  {pageDiff.lines.length === 0 ? (
                    <p className="p-6 text-center text-slate-500">No extractable text on Page {comparePage}.</p>
                  ) : (
                    pageDiff.lines.map((line, idx) => (
                      <div
                        key={idx}
                        className={`px-4 py-1.5 flex items-start gap-3 ${
                          line.type === 'added'
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                            : line.type === 'removed'
                              ? 'bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="w-4 shrink-0 font-bold select-none">
                          {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
                        </span>
                        <span className="break-words flex-1">{line.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Open a second PDF tab or upload a comparison file above to inspect page-by-page differences.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
