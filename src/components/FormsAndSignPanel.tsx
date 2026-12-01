import React from 'react';
import {
  PenTool,
  Trash2,
  RotateCcw,
  Save,
  Upload,
  ShieldCheck,
  Check,
} from 'lucide-react';
import type { PdfDocumentTab, SignaturePreset } from '../types/pdf';

interface FormsAndSignPanelProps {
  docTab: PdfDocumentTab;
  onUpdateFormValue: (fieldName: string, value: string | boolean) => void;
  onResetFormValues: () => void;
  onCommitFormValuesToPdf: () => Promise<void>;
  signatures: SignaturePreset[];
  activeSignatureId: string | null;
  onSelectSignature: (id: string) => void;
  onSaveSignaturePreset: (preset: SignaturePreset) => void;
  onDeleteSignaturePreset: (id: string) => void;
  onActivatePlaceSignature: (id: string) => void;
}

export const FormsAndSignPanel: React.FC<FormsAndSignPanelProps> = ({
  docTab,
  onUpdateFormValue,
  onResetFormValues,
  onCommitFormValuesToPdf,
  signatures,
  activeSignatureId,
  onSelectSignature,
  onSaveSignaturePreset,
  onDeleteSignaturePreset,
  onActivatePlaceSignature,
}) => {
  const [subTab, setSubTab] = React.useState<'forms' | 'signatures'>('forms');
  const [sigMode, setSigMode] = React.useState<'draw' | 'type' | 'upload'>('type');
  const [typedName, setTypedName] = React.useState('Aarav Shrestha');
  const [typedFont, setTypedFont] = React.useState<'script' | 'serif' | 'sans'>('script');
  const [inkColor, setInkColor] = React.useState('#0F172A');
  const [isInitials, setIsInitials] = React.useState(false);
  const [savingForm, setSavingForm] = React.useState(false);

  // Drawing signature pad state
  const padRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawingRef = React.useRef(false);
  const [hasDrawn, setHasDrawn] = React.useState(false);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo((e.clientX - rect.left) * (canvas.width / rect.width), (e.clientY - rect.top) * (canvas.height / rect.height));
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !padRef.current) return;
    const canvas = padRef.current;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo((e.clientX - rect.left) * (canvas.width / rect.width), (e.clientY - rect.top) * (canvas.height / rect.height));
    ctx.stroke();
    setHasDrawn(true);
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearPad = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const saveDrawnSignature = () => {
    const canvas = padRef.current;
    if (!canvas || !hasDrawn) return;
    const dataUrl = canvas.toDataURL('image/png');
    const id = `sig-${Date.now()}`;
    onSaveSignaturePreset({
      id,
      label: isInitials ? 'Drawn Initials' : 'Drawn Signature',
      dataUrl,
      kind: 'drawn',
      isInitials,
      createdAt: new Date().toISOString().slice(0, 10),
    });
    onActivatePlaceSignature(id);
    clearPad();
  };

  const saveTypedSignature = (e: React.FormEvent) => {
    e.preventDefault();
    const text = typedName.trim();
    if (!text) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 140;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = inkColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const fontCss =
      typedFont === 'script'
        ? '600 58px "Caveat", cursive'
        : typedFont === 'serif'
          ? 'italic 600 42px "Playfair Display", Georgia, serif'
          : '600 38px "Plus Jakarta Sans", sans-serif';
    ctx.font = fontCss;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const id = `sig-${Date.now()}`;
    onSaveSignaturePreset({
      id,
      label: text,
      dataUrl: canvas.toDataURL('image/png'),
      kind: 'typed',
      isInitials,
      createdAt: new Date().toISOString().slice(0, 10),
    });
    onActivatePlaceSignature(id);
  };

  const handleUploadSig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const id = `sig-${Date.now()}`;
        onSaveSignaturePreset({
          id,
          label: file.name.replace(/\.[^.]+$/, ''),
          dataUrl: reader.result,
          kind: 'uploaded',
          createdAt: new Date().toISOString().slice(0, 10),
        });
        onActivatePlaceSignature(id);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommitForm = async () => {
    setSavingForm(true);
    try {
      await onCommitFormValuesToPdf();
    } finally {
      setSavingForm(false);
    }
  };

  const formatFieldLabel = (raw: string) =>
    raw
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <aside
      aria-label="Forms and Signatures Studio"
      className="absolute inset-y-0 right-0 z-30 shadow-xl md:static md:shadow-none w-80 lg:w-88 max-w-[92vw] bg-white dark:bg-[#151A22] border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Segmented header */}
      <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#11151C] grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => setSubTab('forms')}
          className={`h-8 rounded-md text-xs font-medium transition-colors ${
            subTab === 'forms'
              ? 'bg-white dark:bg-slate-800 text-[#C8322B] dark:text-[#EF635B] shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Form Fields ({docTab.acroFields.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('signatures')}
          className={`h-8 rounded-md text-xs font-medium transition-colors ${
            subTab === 'signatures'
              ? 'bg-white dark:bg-slate-800 text-[#C8322B] dark:text-[#EF635B] shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Signatures ({signatures.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {subTab === 'forms' && (
          <>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Interactive PDF Form Filler
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fill detected AcroForm fields below, or use the top toolbar to place new text, checkbox, or date fields directly on any page.
              </p>
            </div>

            {docTab.acroFields.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center space-y-2">
                <p>No embedded AcroForm fields detected in this PDF.</p>
                <p>Use <strong>Add Text Field</strong>, <strong>Add Checkbox</strong>, or <strong>Add Date</strong> in the toolbar to build a fillable form.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {docTab.acroFields.map((field) => {
                  const val = docTab.formValues[field.name];
                  if (field.type === 'checkbox') {
                    return (
                      <label
                        key={field.name}
                        className="flex items-start gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={typeof val === 'boolean' ? val : Boolean(field.checked)}
                          onChange={(e) => onUpdateFormValue(field.name, e.target.checked)}
                          className="mt-0.5 accent-[#C8322B]"
                        />
                        <span>{formatFieldLabel(field.name)}</span>
                      </label>
                    );
                  }

                  if (field.type === 'dropdown' && field.options) {
                    return (
                      <div key={field.name} className="space-y-1">
                        <label
                          htmlFor={`acro-${field.name}`}
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          {formatFieldLabel(field.name)}
                        </label>
                        <select
                          id={`acro-${field.name}`}
                          value={typeof val === 'string' ? val : field.value}
                          onChange={(e) => onUpdateFormValue(field.name, e.target.value)}
                          className="w-full h-8 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  return (
                    <div key={field.name} className="space-y-1">
                      <label
                        htmlFor={`acro-${field.name}`}
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        {formatFieldLabel(field.name)}
                      </label>
                      <input
                        id={`acro-${field.name}`}
                        type={field.name.includes('date') ? 'date' : 'text'}
                        value={typeof val === 'string' ? val : field.value}
                        onChange={(e) => onUpdateFormValue(field.name, e.target.value)}
                        className="w-full h-8 px-2.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C8322B]"
                      />
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={savingForm}
                    onClick={handleCommitForm}
                    className="flex-1 h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingForm ? 'Updating...' : 'Apply to PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetFormValues}
                    aria-label="Reset form values"
                    className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {subTab === 'signatures' && (
          <>
            <div className="space-y-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Create Reusable Signature
              </h3>

              <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs">
                {(['type', 'draw', 'upload'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSigMode(m)}
                    className={`h-7 rounded capitalize font-medium ${
                      sigMode === m
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Ink color & Initials toggle */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {['#0F172A', '#1E3A8A', '#C8322B'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setInkColor(c)}
                      aria-label={`Signature ink ${c}`}
                      className={`w-5 h-5 rounded-full border ${
                        inkColor === c ? 'ring-2 ring-[#C8322B] ring-offset-1 border-white' : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInitials}
                    onChange={(e) => setIsInitials(e.target.checked)}
                    className="accent-[#C8322B]"
                  />
                  <span>Initials</span>
                </label>
              </div>
            </div>

            {sigMode === 'type' && (
              <form onSubmit={saveTypedSignature} className="space-y-3">
                <input
                  type="text"
                  aria-label="Signature text"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder={isInitials ? 'e.g. A.S.' : 'Full legal name'}
                  className="w-full h-9 px-3 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'script', label: 'Script' },
                      { id: 'serif', label: 'Formal' },
                      { id: 'sans', label: 'Modern' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTypedFont(st.id)}
                      className={`h-8 rounded border text-xs ${
                        typedFont === st.id
                          ? 'border-[#C8322B] bg-[#C8322B]/8 text-[#C8322B] font-medium'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="h-20 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-white flex items-center justify-center px-3 overflow-hidden">
                  <span
                    style={{ color: inkColor }}
                    className={`truncate ${
                      typedFont === 'script'
                        ? 'font-script text-3xl'
                        : typedFont === 'serif'
                          ? 'font-serif-sig italic text-2xl'
                          : 'font-display font-semibold text-xl'
                    }`}
                  >
                    {typedName || 'Preview'}
                  </span>
                </div>
                <button
                  type="submit"
                  className="w-full h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Save &amp; Place Signature</span>
                </button>
              </form>
            )}

            {sigMode === 'draw' && (
              <div className="space-y-2.5">
                <canvas
                  ref={padRef}
                  width={440}
                  height={160}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="w-full h-28 bg-white border border-slate-300 rounded-md touch-none cursor-crosshair"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!hasDrawn}
                    onClick={saveDrawnSignature}
                    className="flex-1 h-9 rounded-md bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-40 text-white text-xs font-medium"
                  >
                    Save &amp; Place
                  </button>
                  <button
                    type="button"
                    onClick={clearPad}
                    className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {sigMode === 'upload' && (
              <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-md border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-[#C8322B]">
                <Upload className="w-5 h-5 text-slate-400" />
                <span>Upload PNG or JPG signature scan</span>
                <input type="file" accept="image/png,image/jpeg" onChange={handleUploadSig} className="hidden" />
              </label>
            )}

            {/* Saved Presets */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Saved Signature Presets
              </div>
              {signatures.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Save a signature above, then click anywhere on the PDF page to stamp it with today&apos;s date.
                </p>
              ) : (
                <div className="space-y-2">
                  {signatures.map((sig) => {
                    const active = sig.id === activeSignatureId;
                    return (
                      <div
                        key={sig.id}
                        className={`p-2 rounded-md border flex items-center justify-between gap-2 ${
                          active
                            ? 'border-[#C8322B] bg-[#C8322B]/5'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSignature(sig.id);
                            onActivatePlaceSignature(sig.id);
                          }}
                          className="flex-1 flex items-center gap-2 min-w-0 text-left"
                        >
                          <img
                            src={sig.dataUrl}
                            alt={sig.label}
                            className="h-9 w-24 object-contain bg-white rounded border border-slate-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                              {sig.label}
                            </div>
                            <div className="text-[11px] text-slate-500 capitalize">
                              {sig.kind} · Click page to place
                            </div>
                          </div>
                        </button>
                        {active && <Check className="w-4 h-4 text-[#C8322B] shrink-0" />}
                        <button
                          type="button"
                          onClick={() => onDeleteSignaturePreset(sig.id)}
                          aria-label={`Delete signature ${sig.label}`}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Honest cryptographic vs visual signature distinction */}
            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>Signature Verification Notice</span>
              </div>
              <p>
                Drawn, typed, and uploaded signatures are visual electronic signatures embedded into the PDF page with a date stamp. They are distinct from X.509 cryptographic PKI digital certificates.
              </p>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
