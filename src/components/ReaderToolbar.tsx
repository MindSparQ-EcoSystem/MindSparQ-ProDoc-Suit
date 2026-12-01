import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Printer,
  Maximize2,
  PanelLeft,
  Undo2,
  Redo2,
  MousePointer2,
  Type,
  Highlighter,
  Underline,
  Strikethrough,
  Pen,
  Square,
  Circle,
  ArrowUpRight,
  StickyNote,
  Stamp,
  ImagePlus,
  QrCode,
  Columns2,
  File,
  ScrollText,
  CheckSquare,
  Calendar,
  PenTool,
  ShieldAlert,
  Eraser,
  Presentation,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  CopyPlus,
  Replace,
  Trash2,
} from 'lucide-react';
import type {
  EditorTool,
  PdfAnnotation,
  ReadingSurface,
  StampPreset,
  StudioModule,
  ViewLayout,
} from '../types/pdf';

interface ReaderToolbarProps {
  activeModule: StudioModule;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  currentPage: number;
  pageCount: number;
  onGoToPage: (page: number) => void;
  zoom: number;
  onChangeZoom: (zoom: number) => void;
  onFitWidth: () => void;
  onFitPage: () => void;
  viewLayout: ViewLayout;
  onChangeViewLayout: (layout: ViewLayout) => void;
  readingSurface: ReadingSurface;
  onChangeReadingSurface: (surface: ReadingSurface) => void;
  onRotateView: () => void;
  onPrint: () => void;
  onToggleFullscreen: () => void;
  // Edit tools
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  toolColor: string;
  onChangeToolColor: (color: string) => void;
  toolFontSize: number;
  onChangeToolFontSize: (size: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  stampPresets: StampPreset[];
  activeStampId: string;
  onSelectStampId: (id: string) => void;
  onOpenCustomStamp: () => void;
  onInsertImageClick: () => void;
  onOpenQrModal: () => void;
  onStartPresentation: () => void;
  selectedAnnotation: PdfAnnotation | null;
  onUpdateSelectedAnnotation: (patch: Partial<PdfAnnotation>) => void;
  onDuplicateSelectedAnnotation: () => void;
  onDeleteSelectedAnnotation: () => void;
  onFindReplaceTextAnnotations: (findText: string, replaceText: string) => number;
}

const TOOL_COLORS = ['#0F172A', '#C8322B', '#1D4ED8', '#15803D', '#D97706', '#FACC15'];

export const ReaderToolbar: React.FC<ReaderToolbarProps> = ({
  activeModule,
  sidebarOpen,
  onToggleSidebar,
  currentPage,
  pageCount,
  onGoToPage,
  zoom,
  onChangeZoom,
  onFitWidth,
  onFitPage,
  viewLayout,
  onChangeViewLayout,
  readingSurface,
  onChangeReadingSurface,
  onRotateView,
  onPrint,
  onToggleFullscreen,
  activeTool,
  onSelectTool,
  toolColor,
  onChangeToolColor,
  toolFontSize,
  onChangeToolFontSize,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  stampPresets,
  activeStampId,
  onSelectStampId,
  onOpenCustomStamp,
  onInsertImageClick,
  onOpenQrModal,
  onStartPresentation,
  selectedAnnotation,
  onUpdateSelectedAnnotation,
  onDuplicateSelectedAnnotation,
  onDeleteSelectedAnnotation,
  onFindReplaceTextAnnotations,
}) => {
  const [pageInput, setPageInput] = React.useState(String(currentPage));
  const [replaceOpen, setReplaceOpen] = React.useState(false);
  const [findVal, setFindVal] = React.useState('');
  const [replaceVal, setReplaceVal] = React.useState('');

  React.useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= pageCount) {
      onGoToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const iconBtn = (active = false) =>
    `h-8 px-2 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8322B] ${
      active
        ? 'bg-[#C8322B] text-white'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
    }`;

  return (
    <div className="bg-white dark:bg-[#151A22] border-b border-slate-200 dark:border-slate-800 shrink-0 z-20">
      <div className="h-11 px-3 flex items-center justify-between gap-2.5 overflow-x-auto flex-nowrap">
      {/* Left: Sidebar toggle + Page Navigation */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          aria-pressed={sidebarOpen}
          title="Toggle Sidebar"
          className={iconBtn(sidebarOpen)}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onGoToPage(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <form onSubmit={handlePageSubmit} className="flex items-center gap-1 text-xs tabular-nums">
          <input
            type="text"
            aria-label="Current page number"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={handlePageSubmit}
            className="w-10 h-7 text-center font-mono text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
          />
          <span className="text-slate-500 dark:text-slate-400 font-mono">/ {pageCount}</span>
        </form>

        <button
          type="button"
          onClick={() => onGoToPage(Math.min(pageCount, currentPage + 1))}
          disabled={currentPage >= pageCount}
          aria-label="Next page"
          className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Center: Context-sensitive Tools */}
      {activeModule === 'read' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-md">
            <button
              type="button"
              onClick={() => onChangeViewLayout('single')}
              aria-label="Single page view"
              aria-pressed={viewLayout === 'single'}
              className={`h-7 px-2 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewLayout === 'single'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <File className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Single</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewLayout('continuous')}
              aria-label="Continuous scroll view"
              aria-pressed={viewLayout === 'continuous'}
              className={`h-7 px-2 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewLayout === 'continuous'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Scroll</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewLayout('facing')}
              aria-label="Facing pages view"
              aria-pressed={viewLayout === 'facing'}
              className={`h-7 px-2 rounded text-xs font-medium flex items-center gap-1 transition-colors ${
                viewLayout === 'facing'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Facing</span>
            </button>
          </div>

          <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-md">
            {(['normal', 'sepia', 'night'] as ReadingSurface[]).map((surf) => (
              <button
                key={surf}
                type="button"
                onClick={() => onChangeReadingSurface(surf)}
                aria-pressed={readingSurface === surf}
                className={`h-7 px-2.5 rounded text-xs font-medium capitalize transition-colors ${
                  readingSurface === surf
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {surf === 'normal' ? 'Paper' : surf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRotateView}
            aria-label="Rotate view 90 degrees"
            title="Rotate view 90°"
            className={iconBtn(false)}
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPrint}
            aria-label="Print PDF"
            title="Print (Ctrl+P)"
            className={iconBtn(false)}
          >
            <Printer className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStartPresentation}
            aria-label="Start presentation slideshow"
            title="Presentation Slideshow Mode"
            className={iconBtn(false)}
          >
            <Presentation className="w-4 h-4" />
            <span className="hidden xl:inline">Present</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toggle presentation fullscreen"
            title="Fullscreen (F11)"
            className={iconBtn(false)}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeModule === 'edit' && (
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo edit"
            title="Undo (Ctrl+Z)"
            className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo edit"
            title="Redo (Ctrl+Y)"
            className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

          <button type="button" onClick={() => onSelectTool('select')} aria-label="Select tool" title="Select / Move (Esc)" className={iconBtn(activeTool === 'select')}>
            <MousePointer2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Select</span>
          </button>
          <button type="button" onClick={() => onSelectTool('text')} aria-label="Add text tool" title="Add Text (T) — supports English & Nepali Unicode" className={iconBtn(activeTool === 'text')}>
            <Type className="w-3.5 h-3.5" />
            <span>Text</span>
          </button>
          <button type="button" onClick={() => onSelectTool('highlight')} aria-label="Highlight tool" title="Highlight (H)" className={iconBtn(activeTool === 'highlight')}>
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('underline')} aria-label="Underline tool" title="Underline (U)" className={iconBtn(activeTool === 'underline')}>
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('strikethrough')} aria-label="Strikethrough tool" title="Strikethrough (S)" className={iconBtn(activeTool === 'strikethrough')}>
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('pen')} aria-label="Freehand draw tool" title="Freehand Pen (D)" className={iconBtn(activeTool === 'pen')}>
            <Pen className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('rect')} aria-label="Rectangle shape tool" title="Rectangle (R)" className={iconBtn(activeTool === 'rect')}>
            <Square className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('ellipse')} aria-label="Ellipse shape tool" title="Ellipse" className={iconBtn(activeTool === 'ellipse')}>
            <Circle className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('arrow')} aria-label="Arrow tool" title="Arrow / Line (L)" className={iconBtn(activeTool === 'arrow')}>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('note')} aria-label="Sticky note tool" title="Sticky Note (N)" className={iconBtn(activeTool === 'note')}>
            <StickyNote className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onSelectTool('stamp')} aria-label="Stamp tool" title="Business Stamp" className={iconBtn(activeTool === 'stamp')}>
            <Stamp className="w-3.5 h-3.5" />
            <span>Stamp</span>
          </button>
          <button type="button" onClick={() => onSelectTool('whiteout')} aria-label="Whiteout cover text tool" title="Whiteout / Cover Existing Text" className={iconBtn(activeTool === 'whiteout')}>
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Whiteout</span>
          </button>
          <button type="button" onClick={onInsertImageClick} aria-label="Insert image" title="Insert Image (PNG/JPG/WebP)" className={iconBtn(activeTool === 'image')}>
            <ImagePlus className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onOpenQrModal} aria-label="Insert QR code" title="Insert QR Code" className={iconBtn(activeTool === 'qr')}>
            <QrCode className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setReplaceOpen((v) => !v)}
            aria-label="Find and replace text markups"
            title="Find & Replace across text annotations"
            className={iconBtn(replaceOpen)}
          >
            <Replace className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

          {/* Contextual style bar */}
          {activeTool === 'stamp' ? (
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select business stamp"
                value={activeStampId}
                onChange={(e) => onSelectStampId(e.target.value)}
                className="h-8 px-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {stampPresets.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onOpenCustomStamp}
                className="h-8 px-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                + Custom
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1" role="group" aria-label="Tool color">
                {TOOL_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeToolColor(hex)}
                    aria-label={`Set color ${hex}`}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      toolColor.toLowerCase() === hex.toLowerCase()
                        ? 'scale-110 ring-2 ring-offset-1 ring-[#C8322B] dark:ring-offset-[#151A22] border-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {activeTool === 'text' && (
                <select
                  aria-label="Font size"
                  value={toolFontSize}
                  onChange={(e) => onChangeToolFontSize(Number(e.target.value))}
                  className="h-8 px-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {[10, 12, 14, 16, 18, 22, 28].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}pt
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      )}

      {activeModule === 'forms' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" onClick={onUndo} disabled={!canUndo} aria-label="Undo" className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35">
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={onRedo} disabled={!canRedo} aria-label="Redo" className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35">
            <Redo2 className="w-4 h-4" />
          </button>
          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" aria-hidden="true" />
          <button type="button" onClick={() => onSelectTool('select')} className={iconBtn(activeTool === 'select')}>
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Select / Fill</span>
          </button>
          <button type="button" onClick={() => onSelectTool('form-text')} className={iconBtn(activeTool === 'form-text')}>
            <Type className="w-3.5 h-3.5" />
            <span>Add Text Field</span>
          </button>
          <button type="button" onClick={() => onSelectTool('form-checkbox')} className={iconBtn(activeTool === 'form-checkbox')}>
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Add Checkbox</span>
          </button>
          <button type="button" onClick={() => onSelectTool('form-date')} className={iconBtn(activeTool === 'form-date')}>
            <Calendar className="w-3.5 h-3.5" />
            <span>Add Date</span>
          </button>
          <button type="button" onClick={() => onSelectTool('signature')} className={iconBtn(activeTool === 'signature')}>
            <PenTool className="w-3.5 h-3.5" />
            <span>Place Signature</span>
          </button>
        </div>
      )}

      {activeModule === 'protect' && (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onSelectTool('redact')} className={iconBtn(activeTool === 'redact')}>
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Mark Redaction Area</span>
          </button>
          <button type="button" onClick={() => onSelectTool('select')} className={iconBtn(activeTool === 'select')}>
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Select</span>
          </button>
        </div>
      )}

      {/* Right: Zoom Controls */}
      <div className="flex items-center gap-1 shrink-0 tabular-nums">
        <button
          type="button"
          onClick={() => onChangeZoom(Math.max(0.25, Math.round((zoom - 0.15) * 100) / 100))}
          aria-label="Zoom out"
          className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <span className="font-mono text-xs w-12 text-center text-slate-700 dark:text-slate-200">
          {Math.round(zoom * 100)}%
        </span>

        <button
          type="button"
          onClick={() => onChangeZoom(Math.min(3.0, Math.round((zoom + 0.15) * 100) / 100))}
          aria-label="Zoom in"
          className="h-8 w-8 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onFitWidth}
          className="hidden sm:inline-flex h-8 px-2 rounded-md items-center text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          Fit Width
        </button>
        <button
          type="button"
          onClick={onFitPage}
          className="hidden sm:inline-flex h-8 px-2 rounded-md items-center text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          Fit Page
        </button>
      </div>
      </div>

      {/* Find & Replace Bar for Text Overlays */}
      {activeModule === 'edit' && replaceOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!findVal.trim()) return;
            onFindReplaceTextAnnotations(findVal, replaceVal);
          }}
          className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11151C] flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="font-medium text-slate-700 dark:text-slate-200">Find &amp; Replace Markups:</span>
          <input
            type="text"
            value={findVal}
            onChange={(e) => setFindVal(e.target.value)}
            placeholder="Find text..."
            aria-label="Find text in annotations"
            className="h-7 w-40 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <input
            type="text"
            value={replaceVal}
            onChange={(e) => setReplaceVal(e.target.value)}
            placeholder="Replace with..."
            aria-label="Replacement text"
            className="h-7 w-40 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!findVal.trim()}
            className="h-7 px-3 rounded bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 text-white font-medium"
          >
            Replace All
          </button>
          <button
            type="button"
            onClick={() => setReplaceOpen(false)}
            className="h-7 px-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Close
          </button>
        </form>
      )}

      {/* Selected Markup Style Inspector Bar */}
      {activeModule === 'edit' && selectedAnnotation && (
        <div className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#11151C] flex items-center gap-2 overflow-x-auto flex-nowrap text-xs">
          <span className="font-mono uppercase text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
            Selected {selectedAnnotation.type}:
          </span>

          {selectedAnnotation.type === 'text' && (
            <>
              <select
                aria-label="Selected text font family"
                value={selectedAnnotation.fontFamily ?? 'sans'}
                onChange={(e) =>
                  onUpdateSelectedAnnotation({
                    fontFamily: e.target.value as 'sans' | 'serif' | 'mono',
                  })
                }
                className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
              >
                <option value="sans">Sans</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>

              <select
                aria-label="Selected text size"
                value={selectedAnnotation.fontSize ?? 14}
                onChange={(e) =>
                  onUpdateSelectedAnnotation({ fontSize: Number(e.target.value) })
                }
                className="h-7 px-1.5 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
              >
                {[10, 12, 14, 16, 18, 22, 28, 36].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}pt
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-label="Toggle bold"
                aria-pressed={Boolean(selectedAnnotation.bold)}
                onClick={() => onUpdateSelectedAnnotation({ bold: !selectedAnnotation.bold })}
                className={`h-7 w-7 rounded flex items-center justify-center border ${
                  selectedAnnotation.bold
                    ? 'bg-[#C8322B] text-white border-[#C8322B]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label="Toggle italic"
                aria-pressed={Boolean(selectedAnnotation.italic)}
                onClick={() => onUpdateSelectedAnnotation({ italic: !selectedAnnotation.italic })}
                className={`h-7 w-7 rounded flex items-center justify-center border ${
                  selectedAnnotation.italic
                    ? 'bg-[#C8322B] text-white border-[#C8322B]'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                {(
                  [
                    { id: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
                    { id: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
                    { id: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-label={`Align ${a.id}`}
                    onClick={() => onUpdateSelectedAnnotation({ align: a.id })}
                    className={`h-7 w-7 flex items-center justify-center ${
                      (selectedAnnotation.align ?? 'left') === a.id
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {a.icon}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateSelectedAnnotation({
                    backgroundColor: selectedAnnotation.backgroundColor ? undefined : '#FFFFFF',
                  })
                }
                className={`h-7 px-2 rounded border whitespace-nowrap ${
                  selectedAnnotation.backgroundColor
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                White Fill
              </button>
            </>
          )}

          <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
            <span>Opacity</span>
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.05"
              value={selectedAnnotation.opacity ?? 1}
              onChange={(e) => onUpdateSelectedAnnotation({ opacity: Number(e.target.value) })}
              className="w-20 accent-[#C8322B]"
            />
          </label>

          <button
            type="button"
            onClick={() =>
              onUpdateSelectedAnnotation({
                rotation: ((selectedAnnotation.rotation ?? 0) + 15) % 360,
              })
            }
            className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3 h-3" />
            <span>Rotate</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateSelectedAnnotation}
            className="h-7 px-2 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <CopyPlus className="w-3 h-3" />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelectedAnnotation}
            className="h-7 px-2 rounded border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );
};
