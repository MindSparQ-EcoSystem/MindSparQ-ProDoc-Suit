import React from 'react';
import QRCode from 'qrcode';
import { X, QrCode, Stamp, FilePlus, Upload, Clock } from 'lucide-react';
import type { RecentFileRecord, StampPreset } from '../types/pdf';
import { buildVCardQrPayload, formatBytes } from '../utils/pdfLogic';

interface QrModalProps {
  open: boolean;
  onClose: () => void;
  onInsertQr: (dataUrl: string, label: string) => void;
}

export const QrCodeModal: React.FC<QrModalProps> = ({ open, onClose, onInsertQr }) => {
  const [mode, setMode] = React.useState<'url' | 'text' | 'contact'>('url');
  const [urlOrText, setUrlOrText] = React.useState('https://meridianops.example/verify');
  const [fullName, setFullName] = React.useState('Aarav Shrestha');
  const [org, setOrg] = React.useState('Himalayan Craft Roasters');
  const [phone, setPhone] = React.useState('+977-9800000000');
  const [email, setEmail] = React.useState('finance@himalayancraft.example');
  const [qrColor, setQrColor] = React.useState('#0F172A');
  const [previewUrl, setPreviewUrl] = React.useState<string>('');

  const payload = React.useMemo(() => {
    if (mode === 'contact') {
      return buildVCardQrPayload(fullName, org, phone, email);
    }
    return urlOrText.trim() || 'https://example.com';
  }, [mode, urlOrText, fullName, org, phone, email]);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: qrColor, light: '#FFFFFF' },
    })
      .then((dataUrl) => {
        if (active) setPreviewUrl(dataUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, payload, qrColor]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert QR Code"
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            <QrCode className="w-4 h-4 text-[#C8322B]" />
            <span>Insert QR Code</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close QR modal" className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
            {(
              [
                { id: 'url', label: 'URL' },
                { id: 'text', label: 'Text' },
                { id: 'contact', label: 'Contact Card' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`h-7 rounded font-medium ${
                  mode === m.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode !== 'contact' ? (
            <div className="space-y-1">
              <label htmlFor="qr-payload" className="block font-medium text-slate-700 dark:text-slate-300">
                {mode === 'url' ? 'Destination URL' : 'Text Content'}
              </label>
              <input
                id="qr-payload"
                type="text"
                value={urlOrText}
                onChange={(e) => setUrlOrText(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" aria-label="Full Name" className="h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="text" value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Company" aria-label="Company" className="h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" aria-label="Phone" className="h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className="h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="qr-color" className="text-slate-600 dark:text-slate-300">QR Color</label>
              <input id="qr-color" type="color" value={qrColor} onChange={(e) => setQrColor(e.target.value)} className="w-8 h-8 rounded border border-slate-300 p-0.5 bg-white" />
            </div>
            {previewUrl && (
              <img src={previewUrl} alt="QR Code Preview" className="w-28 h-28 rounded border border-slate-200 p-1 bg-white" />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200">
              Cancel
            </button>
            <button
              type="button"
              disabled={!previewUrl}
              onClick={() => {
                onInsertQr(previewUrl, mode === 'contact' ? `vCard: ${fullName}` : payload);
                onClose();
              }}
              className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white font-medium"
            >
              Place QR on Current Page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CustomStampModalProps {
  open: boolean;
  onClose: () => void;
  onCreateStamp: (stamp: StampPreset) => void;
}

export const CustomStampModal: React.FC<CustomStampModalProps> = ({
  open,
  onClose,
  onCreateStamp,
}) => {
  const [label, setLabel] = React.useState('VERIFIED COPY');
  const [color, setColor] = React.useState('#15803D');

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create Custom Stamp"
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!label.trim()) return;
          onCreateStamp({
            id: `stamp-${Date.now()}`,
            label: label.trim().toUpperCase(),
            color,
            custom: true,
          });
          onClose();
        }}
        className="w-full max-w-sm bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Stamp className="w-4 h-4 text-[#C8322B]" />
            <span>Create Custom Stamp</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close stamp modal" className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label htmlFor="custom-stamp-label" className="block font-medium text-slate-700 dark:text-slate-300">
              Stamp Text
            </label>
            <input
              id="custom-stamp-label"
              type="text"
              maxLength={24}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 uppercase"
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="custom-stamp-color" className="font-medium text-slate-700 dark:text-slate-300">
              Stamp Ink
            </label>
            <input id="custom-stamp-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded border border-slate-300 p-0.5 bg-white" />
          </div>

          <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
            <div
              className="px-5 py-1.5 border-[3px] rounded-xs font-display font-bold tracking-wider uppercase text-sm"
              style={{ borderColor: color, color }}
            >
              {label || 'PREVIEW'}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-9 px-3 rounded-md border border-slate-300 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white font-medium">
              Save Stamp Preset
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface LibraryModalProps {
  open: boolean;
  onClose: () => void;
  recentFiles: RecentFileRecord[];
  onUploadPdf: () => void;
  onCreateBlankPdf: () => void;
  onOpenSample: (kind: 'msa' | 'invoice') => void;
}

export const LibraryModal: React.FC<LibraryModalProps> = ({
  open,
  onClose,
  recentFiles,
  onUploadPdf,
  onCreateBlankPdf,
  onOpenSample,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Document Library and Recent Files"
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Document Library &amp; Recent Workspace
          </h2>
          <button type="button" onClick={onClose} aria-label="Close library modal" className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onUploadPdf();
              }}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#C8322B] text-left space-y-1.5 transition-colors"
            >
              <Upload className="w-4 h-4 text-[#C8322B]" />
              <div className="font-semibold text-slate-900 dark:text-slate-100">Open PDF from Device</div>
              <div className="text-slate-500">Opens locally with zero server upload</div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateBlankPdf();
              }}
              className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#C8322B] text-left space-y-1.5 transition-colors"
            >
              <FilePlus className="w-4 h-4 text-[#C8322B]" />
              <div className="font-semibold text-slate-900 dark:text-slate-100">New Blank A4 PDF</div>
              <div className="text-slate-500">Start a fresh editable document</div>
            </button>
          </div>

          <div className="space-y-2">
            <div className="font-medium text-slate-700 dark:text-slate-300">Small Business Templates</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpenSample('msa');
                  onClose();
                }}
                className="px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left"
              >
                <div className="font-medium text-slate-900 dark:text-slate-100">Master Service Agreement</div>
                <div className="text-[11px] text-slate-500">4 pages · Interactive AcroForm</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSample('invoice');
                  onClose();
                }}
                className="px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left"
              >
                <div className="font-medium text-slate-900 dark:text-slate-100">Client Retainer Invoice</div>
                <div className="text-[11px] text-slate-500">2 pages · Billing &amp; Wire Info</div>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <Clock className="w-3.5 h-3.5" />
              <span>Recent Documents</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md max-h-40 overflow-y-auto">
              {recentFiles.length === 0 ? (
                <div className="p-3 text-slate-500 text-center">No recent documents recorded yet.</div>
              ) : (
                recentFiles.map((rf) => (
                  <div key={rf.id} className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">{rf.name}</span>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                      {rf.pageCount}p · {formatBytes(rf.sizeBytes)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  const groups = [
    {
      title: 'General & Navigation',
      items: [
        ['Ctrl + O', 'Open local PDF file'],
        ['Ctrl + F', 'Search document text'],
        ['Ctrl + P', 'Print active document'],
        ['Ctrl + Z / Ctrl + Y', 'Undo / Redo edit'],
        ['← / → or PgUp / PgDn', 'Previous / Next page'],
        ['+ / -', 'Zoom in / Zoom out'],
        ['Esc', 'Return to Select cursor'],
      ],
    },
    {
      title: 'Editing Tools (in Edit mode)',
      items: [
        ['T', 'Add text overlay'],
        ['H / U / S', 'Highlight / Underline / Strikethrough'],
        ['D', 'Freehand pen drawing'],
        ['R / L', 'Rectangle / Arrow shape'],
        ['N', 'Add sticky note'],
        ['Delete', 'Delete selected annotation'],
      ],
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Keyboard Shortcuts
          </h2>
          <button type="button" onClick={onClose} aria-label="Close shortcuts modal" className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-5 text-xs">
          {groups.map((g) => (
            <div key={g.title} className="space-y-2">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">{g.title}</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {g.items.map(([key, desc]) => (
                  <div key={key} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                    <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
