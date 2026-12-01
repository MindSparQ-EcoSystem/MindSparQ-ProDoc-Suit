import React from 'react';
import {
  Trash2,
  StickyNote,
  Copy,
  Bookmark,
  RotateCw,
  Upload,
  Lock,
} from 'lucide-react';
import type {
  EditorTool,
  PdfAnnotation,
  PdfDocumentTab,
  Point,
  ReadingSurface,
  SignaturePreset,
  StampPreset,
  ViewLayout,
} from '../types/pdf';
import type { PdfProxy } from '../services/pdfRenderer';

interface PdfCanvasWorkspaceProps {
  docTab: PdfDocumentTab;
  pdfProxy: PdfProxy | null;
  viewLayout: ViewLayout;
  readingSurface: ReadingSurface;
  activeTool: EditorTool;
  toolColor: string;
  toolFontSize: number;
  activeStamp: StampPreset;
  activeSignature: SignaturePreset | null;
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onAddAnnotation: (ann: PdfAnnotation) => void;
  onUpdateAnnotation: (id: string, patch: Partial<PdfAnnotation>) => void;
  onDeleteAnnotation: (id: string) => void;
  onDropPdfFiles: (files: FileList) => void;
  onCopyPageText: (pageNum: number) => void;
  onAddBookmarkAtPage: (pageNum: number) => void;
  onRotateView: () => void;
  onUnlockPassword?: (password: string) => void;
  passwordError?: string;
}

interface PageSheetProps {
  pdfProxy: PdfProxy | null;
  pageNum: number;
  zoom: number;
  rotation: number;
  readingSurface: ReadingSurface;
  annotations: PdfAnnotation[];
  activeTool: EditorTool;
  toolColor: string;
  toolFontSize: number;
  activeStamp: StampPreset;
  activeSignature: SignaturePreset | null;
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onAddAnnotation: (ann: PdfAnnotation) => void;
  onUpdateAnnotation: (id: string, patch: Partial<PdfAnnotation>) => void;
  onDeleteAnnotation: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, pageNum: number) => void;
}

const PageSheet: React.FC<PageSheetProps> = ({
  pdfProxy,
  pageNum,
  zoom,
  rotation,
  readingSurface,
  annotations,
  activeTool,
  toolColor,
  toolFontSize,
  activeStamp,
  activeSignature,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onContextMenu,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const overlayRef = React.useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = React.useState<{ width: number; height: number }>({
    width: Math.round(595 * zoom),
    height: Math.round(842 * zoom),
  });

  // Drawing / dragging draft states
  const [draftBox, setDraftBox] = React.useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);
  const [draftPoints, setDraftPoints] = React.useState<Point[] | null>(null);
  const [draggingAnn, setDraggingAnn] = React.useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [openNoteId, setOpenNoteId] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    async function render() {
      if (!pdfProxy || !canvasRef.current) return;
      try {
        const page = await pdfProxy.getPage(pageNum);
        if (cancelled) return;
        const totalRotation = (page.rotate + rotation) % 360;
        const cssViewport = page.getViewport({ scale: zoom, rotation: totalRotation });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const hiDpiViewport = page.getViewport({ scale: zoom * dpr, rotation: totalRotation });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(hiDpiViewport.width));
        canvas.height = Math.max(1, Math.floor(hiDpiViewport.height));
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        setPageSize({
          width: Math.floor(cssViewport.width),
          height: Math.floor(cssViewport.height),
        });

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvasContext: ctx, viewport: hiDpiViewport, canvas });
        await renderTask.promise;
      } catch {
        // Cancelled task when zoom/page changes rapidly
      }
    }

    render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfProxy, pageNum, zoom, rotation]);

  const getNormalizedCoords = (e: React.MouseEvent): Point => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const nowStamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const handlePointerDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-ann-control="true"]')) return;

    const pt = getNormalizedCoords(e);

    if (activeTool === 'select') {
      onSelectAnnotation(null);
      return;
    }

    if (activeTool === 'text') {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        type: 'text',
        page: pageNum,
        x: Math.min(pt.x, 0.72),
        y: Math.min(pt.y, 0.92),
        width: 0.28,
        height: 0.06,
        color: toolColor,
        opacity: 1,
        fontSize: toolFontSize,
        fontFamily: 'sans',
        text: 'Type text or नेपाली...',
        author: 'Workspace User',
        createdAt: nowStamp(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (activeTool === 'note') {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        type: 'note',
        page: pageNum,
        x: Math.min(pt.x, 0.94),
        y: Math.min(pt.y, 0.94),
        width: 0.04,
        height: 0.04,
        color: '#F59E0B',
        opacity: 1,
        text: 'Review note: verify terms before sign-off.',
        author: 'Workspace User',
        createdAt: nowStamp(),
      });
      onSelectAnnotation(id);
      setOpenNoteId(id);
      return;
    }

    if (activeTool === 'stamp') {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        type: 'stamp',
        page: pageNum,
        x: Math.max(0.02, Math.min(pt.x - 0.12, 0.72)),
        y: Math.max(0.02, Math.min(pt.y - 0.035, 0.9)),
        width: 0.25,
        height: 0.065,
        color: activeStamp.color,
        opacity: 0.88,
        stampLabel: activeStamp.label,
        author: 'Workspace User',
        createdAt: nowStamp(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (activeTool === 'signature') {
      if (!activeSignature) return;
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        type: 'signature',
        page: pageNum,
        x: Math.max(0.02, Math.min(pt.x - 0.14, 0.68)),
        y: Math.max(0.02, Math.min(pt.y - 0.045, 0.88)),
        width: 0.28,
        height: 0.09,
        color: '#0F172A',
        opacity: 1,
        imageDataUrl: activeSignature.dataUrl,
        signerDate: new Date().toISOString().slice(0, 10),
        author: activeSignature.label,
        createdAt: nowStamp(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (
      activeTool === 'form-text' ||
      activeTool === 'form-checkbox' ||
      activeTool === 'form-date'
    ) {
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isCheck = activeTool === 'form-checkbox';
      onAddAnnotation({
        id,
        type: 'form-field',
        page: pageNum,
        x: Math.min(pt.x, isCheck ? 0.94 : 0.72),
        y: Math.min(pt.y, 0.94),
        width: isCheck ? 0.035 : 0.26,
        height: isCheck ? 0.03 : 0.042,
        color: '#1D4ED8',
        opacity: 1,
        fieldType:
          activeTool === 'form-checkbox'
            ? 'checkbox'
            : activeTool === 'form-date'
              ? 'date'
              : 'text',
        fieldName: `field_${annotations.length + 1}`,
        fieldValue: activeTool === 'form-date' ? new Date().toISOString().slice(0, 10) : '',
        fieldChecked: false,
        author: 'Workspace User',
        createdAt: nowStamp(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (activeTool === 'pen') {
      setDraftPoints([pt]);
      return;
    }

    if (
      activeTool === 'highlight' ||
      activeTool === 'underline' ||
      activeTool === 'strikethrough' ||
      activeTool === 'rect' ||
      activeTool === 'ellipse' ||
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'redact' ||
      activeTool === 'whiteout'
    ) {
      setDraftBox({ startX: pt.x, startY: pt.y, currX: pt.x, currY: pt.y });
    }
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    const pt = getNormalizedCoords(e);

    if (draggingAnn) {
      const target = annotations.find((a) => a.id === draggingAnn.id);
      if (target) {
        onUpdateAnnotation(draggingAnn.id, {
          x: Math.max(0, Math.min(1 - target.width, pt.x - draggingAnn.offsetX)),
          y: Math.max(0, Math.min(1 - target.height, pt.y - draggingAnn.offsetY)),
        });
      }
      return;
    }

    if (draftPoints) {
      setDraftPoints((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }

    if (draftBox) {
      setDraftBox((prev) => (prev ? { ...prev, currX: pt.x, currY: pt.y } : null));
    }
  };

  const handlePointerUp = () => {
    if (draggingAnn) {
      setDraggingAnn(null);
      return;
    }

    if (draftPoints && draftPoints.length > 1) {
      const xs = draftPoints.map((p) => p.x);
      const ys = draftPoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);
      const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        type: 'pen',
        page: pageNum,
        x: minX,
        y: minY,
        width: Math.max(0.01, maxX - minX),
        height: Math.max(0.01, maxY - minY),
        color: toolColor,
        opacity: 1,
        strokeWidth: 2.5,
        points: draftPoints,
        author: 'Workspace User',
        createdAt: nowStamp(),
      });
      setDraftPoints(null);
      return;
    }
    setDraftPoints(null);

    if (draftBox) {
      const x = Math.min(draftBox.startX, draftBox.currX);
      const y = Math.min(draftBox.startY, draftBox.currY);
      const width = Math.abs(draftBox.currX - draftBox.startX);
      const height = Math.abs(draftBox.currY - draftBox.startY);
      if (width > 0.008 || height > 0.008) {
        const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        onAddAnnotation({
          id,
          type: activeTool as PdfAnnotation['type'],
          page: pageNum,
          x,
          y,
          width: Math.max(0.02, width),
          height: Math.max(activeTool === 'highlight' || activeTool === 'underline' || activeTool === 'strikethrough' ? 0.022 : 0.02, height),
          color:
            activeTool === 'highlight'
              ? '#FACC15'
              : activeTool === 'redact'
                ? '#000000'
                : activeTool === 'whiteout'
                  ? '#FFFFFF'
                  : toolColor,
          opacity: activeTool === 'highlight' ? 0.35 : 1,
          strokeWidth: 2,
          author: 'Workspace User',
          createdAt: nowStamp(),
        });
        onSelectAnnotation(id);
      }
      setDraftBox(null);
    }
  };

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
        ? 'cursor-text'
        : 'cursor-crosshair';

  const surfaceClass =
    readingSurface === 'sepia'
      ? 'reading-sepia'
      : readingSurface === 'night'
        ? 'reading-night'
        : '';

  return (
    <div
      data-testid={`pdf-page-${pageNum}`}
      onContextMenu={(e) => onContextMenu(e, pageNum)}
      className={`relative bg-white pdf-sheet-shadow select-none shrink-0 ${surfaceClass}`}
      style={{ width: pageSize.width, height: pageSize.height }}
    >
      <canvas ref={canvasRef} className="block" />

      {/* Interactive Overlay Layer */}
      <div
        ref={overlayRef}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        className={`absolute inset-0 ${cursorClass}`}
      >
        {/* SVG layer for pen strokes, lines, arrows, ellipses */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {annotations
            .filter((a) => a.type === 'pen' && a.points && a.points.length > 1)
            .map((a) => (
              <polyline
                key={a.id}
                fill="none"
                stroke={a.color}
                strokeWidth={(a.strokeWidth ?? 2) * 0.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={a.points!.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
              />
            ))}
          {draftPoints && draftPoints.length > 1 && (
            <polyline
              fill="none"
              stroke={toolColor}
              strokeWidth={0.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={draftPoints.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
            />
          )}
          {annotations
            .filter((a) => a.type === 'arrow' || a.type === 'line')
            .map((a) => (
              <line
                key={a.id}
                x1={a.x * 100}
                y1={a.y * 100}
                x2={(a.x + a.width) * 100}
                y2={(a.y + a.height) * 100}
                stroke={a.color}
                strokeWidth={0.45}
              />
            ))}
        </svg>

        {/* Draft box preview */}
        {draftBox && (
          <div
            className="absolute pointer-events-none border-2 border-dashed border-[#C8322B]"
            style={{
              left: `${Math.min(draftBox.startX, draftBox.currX) * 100}%`,
              top: `${Math.min(draftBox.startY, draftBox.currY) * 100}%`,
              width: `${Math.abs(draftBox.currX - draftBox.startX) * 100}%`,
              height: `${Math.abs(draftBox.currY - draftBox.startY) * 100}%`,
              backgroundColor:
                activeTool === 'highlight'
                  ? 'rgba(250, 204, 21, 0.3)'
                  : activeTool === 'redact'
                    ? 'rgba(15, 23, 42, 0.7)'
                    : activeTool === 'whiteout'
                      ? 'rgba(255, 255, 255, 0.92)'
                      : 'transparent',
            }}
          />
        )}

        {/* Placed Interactive Annotations */}
        {annotations.map((ann) => {
          const isSelected = selectedAnnotationId === ann.id;
          const commonStyle: React.CSSProperties = {
            left: `${ann.x * 100}%`,
            top: `${ann.y * 100}%`,
            width: `${ann.width * 100}%`,
            height: `${ann.height * 100}%`,
            transform: ann.rotation ? `rotate(${ann.rotation}deg)` : undefined,
          };

          const startDrag = (e: React.MouseEvent) => {
            if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') {
              return;
            }
            e.stopPropagation();
            onSelectAnnotation(ann.id);
            const pt = getNormalizedCoords(e);
            setDraggingAnn({
              id: ann.id,
              offsetX: pt.x - ann.x,
              offsetY: pt.y - ann.y,
            });
          };

          if (ann.type === 'pen') return null;

          return (
            <div
              key={ann.id}
              data-ann-control="true"
              onMouseDown={startDrag}
              style={commonStyle}
              className={`absolute group ${
                isSelected ? 'ring-2 ring-[#C8322B] ring-offset-1 z-20' : 'z-10'
              }`}
            >
              {isSelected && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAnnotation(ann.id);
                  }}
                  aria-label="Delete selected markup"
                  className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-[#C8322B] text-white flex items-center justify-center shadow-sm hover:bg-[#AD2822] z-30"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}

              {ann.type === 'text' && (
                <textarea
                  aria-label="Editable PDF text overlay"
                  value={ann.text ?? ''}
                  onChange={(e) => onUpdateAnnotation(ann.id, { text: e.target.value })}
                  onFocus={() => onSelectAnnotation(ann.id)}
                  className="w-full h-full border border-transparent hover:border-slate-300 focus:border-[#C8322B] rounded-xs px-1 py-0.5 resize-both focus:outline-none leading-snug"
                  style={{
                    color: ann.color,
                    backgroundColor: ann.backgroundColor ?? 'rgba(255,255,255,0.82)',
                    opacity: ann.opacity ?? 1,
                    fontSize: `${Math.round((ann.fontSize ?? 14) * zoom)}px`,
                    fontWeight: ann.bold ? 700 : 500,
                    fontStyle: ann.italic ? 'italic' : 'normal',
                    textAlign: ann.align ?? 'left',
                    fontFamily:
                      ann.fontFamily === 'serif'
                        ? 'Georgia, serif'
                        : ann.fontFamily === 'mono'
                          ? '"JetBrains Mono", monospace'
                          : '"DM Sans", sans-serif',
                  }}
                />
              )}

              {ann.type === 'whiteout' && (
                <div
                  className="w-full h-full bg-white border border-dashed border-slate-300 hover:border-[#C8322B] cursor-move"
                  style={{ opacity: ann.opacity ?? 1 }}
                  title="Whiteout cover area (opaque white on export)"
                />
              )}

              {ann.type === 'highlight' && (
                <div
                  className="w-full h-full rounded-xs cursor-move"
                  style={{ backgroundColor: ann.color, opacity: 0.35 }}
                />
              )}

              {ann.type === 'underline' && (
                <div
                  className="w-full h-full border-b-2 cursor-move"
                  style={{ borderColor: ann.color }}
                />
              )}

              {ann.type === 'strikethrough' && (
                <div className="w-full h-full flex items-center cursor-move">
                  <div className="w-full h-0.5" style={{ backgroundColor: ann.color }} />
                </div>
              )}

              {ann.type === 'rect' && (
                <div
                  className="w-full h-full cursor-move"
                  style={{ border: `${ann.strokeWidth ?? 2}px solid ${ann.color}` }}
                />
              )}

              {ann.type === 'ellipse' && (
                <div
                  className="w-full h-full rounded-full cursor-move"
                  style={{ border: `${ann.strokeWidth ?? 2}px solid ${ann.color}` }}
                />
              )}

              {ann.type === 'redact' && (
                <div className="w-full h-full bg-slate-950/90 border border-red-500 flex items-center justify-center cursor-move">
                  <span className="text-[10px] font-mono text-red-300 tracking-wide uppercase truncate px-1">
                    Redaction Queued
                  </span>
                </div>
              )}

              {ann.type === 'stamp' && (
                <div
                  className="w-full h-full flex items-center justify-center border-[3px] rounded-xs cursor-move font-display font-bold tracking-wider uppercase select-none"
                  style={{
                    borderColor: ann.color,
                    color: ann.color,
                    opacity: ann.opacity,
                    fontSize: `${Math.max(11, Math.round(16 * zoom))}px`,
                  }}
                >
                  {ann.stampLabel || 'APPROVED'}
                </div>
              )}

              {ann.type === 'note' && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenNoteId(openNoteId === ann.id ? null : ann.id);
                    }}
                    aria-label="Toggle sticky note"
                    className="w-7 h-7 rounded-md bg-amber-300 border border-amber-500 text-amber-950 flex items-center justify-center shadow-xs hover:bg-amber-400"
                  >
                    <StickyNote className="w-4 h-4" />
                  </button>
                  {openNoteId === ann.id && (
                    <div
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute left-8 top-0 w-56 bg-amber-50 border border-amber-300 rounded-md p-2 shadow-md z-40"
                    >
                      <div className="flex items-center justify-between text-[11px] text-amber-900 font-medium mb-1">
                        <span>Sticky Note · {ann.createdAt}</span>
                        <button
                          type="button"
                          onClick={() => setOpenNoteId(null)}
                          className="text-amber-700 hover:text-amber-950"
                        >
                          Done
                        </button>
                      </div>
                      <textarea
                        aria-label="Sticky note comment"
                        value={ann.text ?? ''}
                        onChange={(e) => onUpdateAnnotation(ann.id, { text: e.target.value })}
                        rows={3}
                        className="w-full text-xs bg-white border border-amber-200 rounded p-1.5 text-slate-900 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {(ann.type === 'image' || ann.type === 'signature' || ann.type === 'qr') &&
                ann.imageDataUrl && (
                  <div className="w-full h-full flex flex-col items-center justify-center cursor-move">
                    <img
                      src={ann.imageDataUrl}
                      alt={ann.type === 'signature' ? `Signature of ${ann.author}` : ann.type}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                    {ann.type === 'signature' && ann.signerDate && (
                      <span className="text-[10px] font-mono text-slate-600 bg-white/85 px-1 -mt-2">
                        Signed {ann.signerDate}
                      </span>
                    )}
                  </div>
                )}

              {ann.type === 'form-field' && (
                <div className="w-full h-full flex items-center">
                  {ann.fieldType === 'checkbox' ? (
                    <input
                      type="checkbox"
                      aria-label={ann.fieldName || 'Checkbox form field'}
                      checked={Boolean(ann.fieldChecked)}
                      onChange={(e) =>
                        onUpdateAnnotation(ann.id, { fieldChecked: e.target.checked })
                      }
                      className="w-5 h-5 accent-[#C8322B] cursor-pointer"
                    />
                  ) : (
                    <input
                      type={ann.fieldType === 'date' ? 'date' : 'text'}
                      aria-label={ann.fieldName || 'Text form field'}
                      value={ann.fieldValue ?? ''}
                      onChange={(e) =>
                        onUpdateAnnotation(ann.id, { fieldValue: e.target.value })
                      }
                      placeholder={ann.fieldName}
                      className="w-full h-full px-1.5 text-xs bg-blue-50/90 border border-blue-400 rounded-xs text-slate-900 focus:outline-none focus:border-[#C8322B]"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Subtle Page Number Footer Marker */}
      <div className="absolute -bottom-6 right-0 text-[11px] font-mono text-slate-400 dark:text-slate-500 tabular-nums pointer-events-none">
        Page {pageNum}
      </div>
    </div>
  );
};

export const PdfCanvasWorkspace: React.FC<PdfCanvasWorkspaceProps> = ({
  docTab,
  pdfProxy,
  viewLayout,
  readingSurface,
  activeTool,
  toolColor,
  toolFontSize,
  activeStamp,
  activeSignature,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onDropPdfFiles,
  onCopyPageText,
  onAddBookmarkAtPage,
  onRotateView,
  onUnlockPassword,
  passwordError,
}) => {
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const [contextMenu, setContextMenu] = React.useState<{
    x: number;
    y: number;
    pageNum: number;
  } | null>(null);
  const [pwdInput, setPwdInput] = React.useState('');
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  React.useEffect(() => {
    if (viewLayout !== 'continuous' || !scrollContainerRef.current) return;
    const target = scrollContainerRef.current.querySelector<HTMLElement>(
      `[data-testid="pdf-page-${docTab.currentPage}"]`
    );
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [docTab.currentPage, docTab.id, viewLayout]);

  if (docTab.passwordProtected) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#F4F5F7] dark:bg-[#0E1116]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUnlockPassword?.(pwdInput);
          }}
          className="w-full max-w-sm bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
            <Lock className="w-5 h-5 text-[#C8322B]" />
            <h2 className="font-display text-base font-semibold">Password-Protected PDF</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Enter the document password to unlock and read <strong className="font-medium">{docTab.name}</strong> locally.
          </p>
          <input
            type="password"
            value={pwdInput}
            onChange={(e) => setPwdInput(e.target.value)}
            placeholder="Document password"
            className="w-full h-9 px-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
          {passwordError && <p className="text-xs text-red-600">{passwordError}</p>}
          <button
            type="submit"
            className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-sm font-medium"
          >
            Unlock Document
          </button>
        </form>
      </div>
    );
  }

  const pagesToRender = React.useMemo(() => {
    if (viewLayout === 'single') {
      return [docTab.currentPage];
    }
    if (viewLayout === 'facing') {
      const start = docTab.currentPage % 2 === 0 ? Math.max(1, docTab.currentPage - 1) : docTab.currentPage;
      const list = [start];
      if (start + 1 <= docTab.pageCount) list.push(start + 1);
      return list;
    }
    return Array.from({ length: docTab.pageCount }, (_, i) => i + 1);
  }, [viewLayout, docTab.currentPage, docTab.pageCount]);

  return (
    <div
      ref={scrollContainerRef}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files?.length) {
          onDropPdfFiles(e.dataTransfer.files);
        }
      }}
      className="relative flex-1 overflow-auto bg-[#ECEEF2] dark:bg-[#0E1116] p-3 sm:p-6 lg:p-8"
    >
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-[#151A22] border-2 border-dashed border-[#C8322B] rounded-xl px-8 py-6 flex flex-col items-center gap-2">
            <Upload className="w-8 h-8 text-[#C8322B]" />
            <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
              Drop PDF file to open in a new tab
            </p>
          </div>
        </div>
      )}

      <div
        className={`mx-auto flex pb-12 ${
          viewLayout === 'facing'
            ? 'flex-row flex-wrap items-start justify-center gap-6'
            : 'flex-col items-center gap-10'
        }`}
      >
        {pagesToRender.map((pageNum) => (
          <PageSheet
            key={`${docTab.id}-${pageNum}-${docTab.sizeBytes}`}
            pdfProxy={pdfProxy}
            pageNum={pageNum}
            zoom={docTab.zoom}
            rotation={docTab.rotation}
            readingSurface={readingSurface}
            annotations={docTab.annotations.filter((a) => a.page === pageNum)}
            activeTool={activeTool}
            toolColor={toolColor}
            toolFontSize={toolFontSize}
            activeStamp={activeStamp}
            activeSignature={activeSignature}
            selectedAnnotationId={selectedAnnotationId}
            onSelectAnnotation={onSelectAnnotation}
            onAddAnnotation={onAddAnnotation}
            onUpdateAnnotation={onUpdateAnnotation}
            onDeleteAnnotation={onDeleteAnnotation}
            onContextMenu={(e, p) => {
              e.preventDefault();
              setContextMenu({ x: e.clientX, y: e.clientY, pageNum: p });
            }}
          />
        ))}
      </div>

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          role="menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-48 bg-white dark:bg-[#1B222D] border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 text-xs"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyPageText(contextMenu.pageNum);
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Page {contextMenu.pageNum} Text</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddBookmarkAtPage(contextMenu.pageNum);
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Bookmark Page {contextMenu.pageNum}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRotateView();
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 text-left flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate View 90°</span>
          </button>
        </div>
      )}
    </div>
  );
};
