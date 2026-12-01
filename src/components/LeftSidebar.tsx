import React from 'react';
import {
  Search,
  Bookmark,
  MessageSquare,
  Info,
  LayoutGrid,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Download,
} from 'lucide-react';
import type {
  PdfAnnotation,
  PdfBookmark,
  PdfDocumentTab,
  SearchMatch,
  SidebarTab,
} from '../types/pdf';
import type { PdfProxy } from '../services/pdfRenderer';
import { formatBytes, parsePageRange, searchDocumentText } from '../utils/pdfLogic';

interface LeftSidebarProps {
  docTab: PdfDocumentTab;
  pdfProxy: PdfProxy | null;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  onGoToPage: (page: number) => void;
  onAddBookmark: (title: string, page: number) => void;
  onDeleteBookmark: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

const ThumbnailCanvas: React.FC<{
  pdfProxy: PdfProxy | null;
  pageNum: number;
  active: boolean;
  onClick: () => void;
}> = ({ pdfProxy, pageNum, active, onClick }) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    async function draw() {
      if (!pdfProxy || !canvasRef.current) return;
      try {
        const page = await pdfProxy.getPage(pageNum);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: 0.32 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch {
        // Ignore cancelled render task
      }
    }

    draw();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfProxy, pageNum]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Go to page ${pageNum}`}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors ${
        active
          ? 'border-[#C8322B] bg-[#C8322B]/6 dark:bg-[#C8322B]/15'
          : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
      }`}
    >
      <div className="bg-white border border-slate-200 dark:border-slate-700 rounded overflow-hidden shadow-xs">
        <canvas ref={canvasRef} className="block max-w-[144px] h-auto" />
      </div>
      <span
        className={`text-xs font-mono tabular-nums ${
          active ? 'text-[#C8322B] dark:text-[#EF635B] font-semibold' : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        Page {pageNum}
      </span>
    </button>
  );
};

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  docTab,
  pdfProxy,
  activeTab,
  onChangeTab,
  onGoToPage,
  onAddBookmark,
  onDeleteBookmark,
  onDeleteAnnotation,
  searchQuery,
  onSearchQueryChange,
  searchInputRef,
}) => {
  const [caseSensitive, setCaseSensitive] = React.useState(false);
  const [wholeWord, setWholeWord] = React.useState(false);
  const [useRegex, setUseRegex] = React.useState(false);
  const [pageFilterInput, setPageFilterInput] = React.useState('');
  const [activeMatchIdx, setActiveMatchIdx] = React.useState(0);
  const [bookmarkTitle, setBookmarkTitle] = React.useState('');
  const [annotationFilter, setAnnotationFilter] = React.useState<string>('all');

  const searchResult = React.useMemo(() => {
    let pageFilter: number[] | undefined;
    if (pageFilterInput.trim()) {
      const parsed = parsePageRange(pageFilterInput, docTab.pageCount);
      if (!parsed.error) pageFilter = parsed.pages;
    }
    return searchDocumentText(docTab.pageTexts, searchQuery, {
      caseSensitive,
      wholeWord,
      useRegex,
      pageFilter,
    });
  }, [docTab.pageTexts, docTab.pageCount, searchQuery, caseSensitive, wholeWord, useRegex, pageFilterInput]);

  React.useEffect(() => {
    setActiveMatchIdx(0);
  }, [searchQuery, caseSensitive, wholeWord, useRegex, pageFilterInput]);

  const jumpToMatch = (idx: number) => {
    const matches = searchResult.matches;
    if (matches.length === 0) return;
    const bounded = ((idx % matches.length) + matches.length) % matches.length;
    setActiveMatchIdx(bounded);
    onGoToPage(matches[bounded].page);
  };

  const handleAddBookmarkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = bookmarkTitle.trim() || `Page ${docTab.currentPage} Reference`;
    onAddBookmark(label, docTab.currentPage);
    setBookmarkTitle('');
  };

  const filteredAnnotations = React.useMemo(() => {
    if (annotationFilter === 'all') return docTab.annotations;
    return docTab.annotations.filter((a) => a.type === annotationFilter);
  }, [docTab.annotations, annotationFilter]);

  const exportNotes = () => {
    const lines = docTab.annotations.map(
      (a) =>
        `[Page ${a.page}] (${a.type.toUpperCase()}) by ${a.author} at ${a.createdAt}: ${
          a.text || a.stampLabel || a.fieldName || 'Graphic markup'
        }`
    );
    const blob = new Blob([lines.join('\n') || 'No annotations yet.'], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docTab.name.replace(/\.pdf$/i, '')}_annotations.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: SidebarTab; label: string; icon: React.ReactNode }[] = [
    { id: 'pages', label: 'Pages', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'search', label: 'Search', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'bookmarks', label: 'Bookmarks', icon: <Bookmark className="w-3.5 h-3.5" /> },
    { id: 'comments', label: 'Notes', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'properties', label: 'Info', icon: <Info className="w-3.5 h-3.5" /> },
  ];

  const firstDim = docTab.pageDimensions[0];
  const scannedCount = docTab.pageTexts.filter((p) => p.isLikelyScanned).length;

  return (
    <aside
      aria-label="Document navigator"
      className="absolute inset-y-0 left-0 z-30 shadow-xl md:static md:shadow-none w-64 lg:w-68 bg-white dark:bg-[#151A22] border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Sidebar Tabs */}
      <div className="grid grid-cols-5 border-b border-slate-200 dark:border-slate-800 p-1 gap-0.5 bg-slate-50/70 dark:bg-[#11151C]">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              aria-label={t.label}
              aria-pressed={active}
              title={t.label}
              className={`h-8 rounded flex items-center justify-center transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-800 text-[#C8322B] dark:text-[#EF635B] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.icon}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'pages' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span className="font-medium text-slate-700 dark:text-slate-200">Thumbnails</span>
              <span className="font-mono tabular-nums">{docTab.pageCount} pages</span>
            </div>
            <div className="space-y-2">
              {Array.from({ length: docTab.pageCount }, (_, i) => i + 1).map((pageNum) => (
                <ThumbnailCanvas
                  key={`${docTab.id}-${pageNum}-${docTab.sizeBytes}`}
                  pdfProxy={pdfProxy}
                  pageNum={pageNum}
                  active={docTab.currentPage === pageNum}
                  onClick={() => onGoToPage(pageNum)}
                />
              ))}
            </div>
          </div>
        )}

        {activeTab === 'search' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="pdf-search-input" className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Search document text
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
                <input
                  id="pdf-search-input"
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="Find words or phrases..."
                  className="w-full h-8 pl-8 pr-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCaseSensitive((v) => !v)}
                aria-pressed={caseSensitive}
                className={`px-2 py-1 text-xs rounded border transition-colors ${
                  caseSensitive
                    ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                Aa
              </button>
              <button
                type="button"
                onClick={() => setWholeWord((v) => !v)}
                aria-pressed={wholeWord}
                className={`px-2 py-1 text-xs rounded border transition-colors ${
                  wholeWord
                    ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                Word
              </button>
              <button
                type="button"
                onClick={() => setUseRegex((v) => !v)}
                aria-pressed={useRegex}
                className={`px-2 py-1 text-xs font-mono rounded border transition-colors ${
                  useRegex
                    ? 'border-[#C8322B] bg-[#C8322B]/10 text-[#C8322B] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                .*
              </button>
            </div>

            <div>
              <label htmlFor="search-page-filter" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Filter pages (optional, e.g. 1-2, 4)
              </label>
              <input
                id="search-page-filter"
                type="text"
                value={pageFilterInput}
                onChange={(e) => setPageFilterInput(e.target.value)}
                placeholder="All pages"
                className="w-full h-7 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
              />
            </div>

            {searchResult.error && (
              <p className="text-xs text-red-600 dark:text-red-400">{searchResult.error}</p>
            )}

            {searchQuery.trim() && !searchResult.error && (
              <div className="flex items-center justify-between border-y border-slate-200 dark:border-slate-800 py-1.5 text-xs">
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {searchResult.matches.length}{' '}
                  {searchResult.matches.length === 1 ? 'match' : 'matches'}
                </span>
                {searchResult.matches.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => jumpToMatch(activeMatchIdx - 1)}
                      aria-label="Previous search match"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToMatch(activeMatchIdx + 1)}
                      aria-label="Next search match"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              {searchResult.matches.map((match: SearchMatch, idx) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => jumpToMatch(idx)}
                  className={`w-full text-left p-2 rounded-md border text-xs transition-colors ${
                    idx === activeMatchIdx
                      ? 'border-[#C8322B] bg-[#C8322B]/6 dark:bg-[#C8322B]/15'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Page {match.page}
                  </div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                    {match.snippetBefore}
                    <mark className="bg-amber-200 dark:bg-amber-500/40 text-slate-900 dark:text-white px-0.5 rounded-xs font-medium">
                      {match.matchText}
                    </mark>
                    {match.snippetAfter}
                  </p>
                </button>
              ))}
              {searchQuery.trim() && searchResult.matches.length === 0 && !searchResult.error && (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'bookmarks' && (
          <div className="space-y-3">
            <form onSubmit={handleAddBookmarkSubmit} className="space-y-2">
              <label htmlFor="new-bookmark-title" className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                Add bookmark for Page {docTab.currentPage}
              </label>
              <div className="flex gap-1.5">
                <input
                  id="new-bookmark-title"
                  type="text"
                  value={bookmarkTitle}
                  onChange={(e) => setBookmarkTitle(e.target.value)}
                  placeholder="Section name..."
                  className="flex-1 min-w-0 h-8 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
                />
                <button
                  type="submit"
                  aria-label="Add bookmark"
                  className="h-8 px-2.5 rounded-md bg-[#C8322B] text-white text-xs font-medium hover:bg-[#AD2822] flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>

            <div className="space-y-1.5 pt-1">
              {docTab.bookmarks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  No bookmarks yet. Save quick jumps to key clauses or financial tables.
                </p>
              ) : (
                docTab.bookmarks.map((bm: PdfBookmark) => (
                  <div
                    key={bm.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => onGoToPage(bm.page)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                        {bm.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Page {bm.page}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      aria-label={`Delete bookmark ${bm.title}`}
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'comments' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Filter annotations"
                value={annotationFilter}
                onChange={(e) => setAnnotationFilter(e.target.value)}
                className="h-8 flex-1 px-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="all">All markups ({docTab.annotations.length})</option>
                <option value="note">Sticky notes</option>
                <option value="text">Text overlays</option>
                <option value="highlight">Highlights</option>
                <option value="stamp">Stamps</option>
                <option value="signature">Signatures</option>
                <option value="redact">Redactions</option>
              </select>
              <button
                type="button"
                onClick={exportNotes}
                aria-label="Export annotations list"
                title="Export notes (.txt)"
                className="h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredAnnotations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No markups match this filter. Switch to Edit or Forms &amp; Sign to annotate pages.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredAnnotations.map((ann: PdfAnnotation) => (
                  <div
                    key={ann.id}
                    className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-1 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onGoToPage(ann.page)}
                        className="text-xs font-medium text-slate-800 dark:text-slate-100 capitalize hover:text-[#C8322B]"
                      >
                        {ann.type} · Page {ann.page}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAnnotation(ann.id)}
                        aria-label={`Delete ${ann.type} on page ${ann.page}`}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(ann.text || ann.stampLabel || ann.fieldName) && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
                        {ann.text || ann.stampLabel || ann.fieldName}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-400">
                      {ann.author} · {ann.createdAt}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'properties' && (
          <div className="space-y-3 text-xs">
            <h3 className="font-display font-semibold text-slate-900 dark:text-slate-100">
              Document Inspector
            </h3>
            <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">File Name</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 text-right truncate max-w-[140px]">
                  {docTab.name}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">File Size</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatBytes(docTab.sizeBytes)}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Pages</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {docTab.pageCount}
                </dd>
              </div>
              {firstDim && (
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Page Size</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {firstDim.width} × {firstDim.height} pt
                  </dd>
                </div>
              )}
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Form Fields</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {docTab.acroFields.length}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Text Layer</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {scannedCount === 0
                    ? 'Searchable'
                    : `${scannedCount} scanned ${scannedCount === 1 ? 'page' : 'pages'}`}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Title</dt>
                <dd className="text-slate-800 dark:text-slate-200 text-right truncate max-w-[140px]">
                  {docTab.metadata.title || '—'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Author</dt>
                <dd className="text-slate-800 dark:text-slate-200 text-right truncate max-w-[140px]">
                  {docTab.metadata.author || '—'}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </aside>
  );
};
