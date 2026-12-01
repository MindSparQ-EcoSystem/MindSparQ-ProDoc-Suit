import React from 'react';
import QRCode from 'qrcode';
import { Smartphone, Download, X, WifiOff, Check, Copy } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = React.useState(false);
  const [qrUrl, setQrUrl] = React.useState('');
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  React.useEffect(() => {
    if (!guideOpen || !currentUrl) return;
    QRCode.toDataURL(currentUrl, { width: 220, margin: 2 })
      .then(setQrUrl)
      .catch(() => {});
  }, [guideOpen, currentUrl]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setGuideOpen(true);
    } else {
      setGuideOpen(true);
    }
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    await navigator.clipboard.writeText(currentUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install PDF Studio on Android or Desktop"
        title="Install PDF Studio App"
        className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        {isInstallable ? <Download className="w-3.5 h-3.5 text-[#C8322B]" /> : <Smartphone className="w-3.5 h-3.5 text-[#C8322B]" />}
        <span>{isInstallable ? 'Install App' : 'Android App'}</span>
      </button>

      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install PDF Studio on Android and Mobile"
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Smartphone className="w-4 h-4 text-[#C8322B]" />
                <span>Install PDF Studio on Android / Mobile</span>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install guide"
                className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-600 dark:text-slate-300">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await install();
                    if (accepted) setGuideOpen(false);
                  }}
                  className="w-full h-10 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Now (One-Tap)</span>
                </button>
              )}

              {!isAndroid && !isIOS && qrUrl && (
                <div className="flex flex-col items-center gap-2.5 p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <img
                    src={qrUrl}
                    alt="QR code to open PDF Studio on Android phone"
                    className="w-40 h-40 rounded bg-white p-1.5 border border-slate-200"
                  />
                  <p className="text-center text-slate-700 dark:text-slate-200 font-medium">
                    Scan with your Android camera to open &amp; install
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="h-7 px-2.5 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium flex items-center gap-1.5 hover:bg-white dark:hover:bg-slate-800"
                  >
                    {copiedUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUrl ? 'App link copied' : 'Copy App URL'}</span>
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'Steps on iPhone / iPad (Safari)' : 'Steps on Android (Chrome / Edge)'}
                </h3>
                {isIOS ? (
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>Open this URL in <strong>Safari</strong> on your iPhone or iPad.</li>
                    <li>Tap the <strong>Share</strong> icon in the bottom toolbar.</li>
                    <li>Select <strong>Add to Home Screen</strong> and tap <strong>Add</strong>.</li>
                  </ol>
                ) : (
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>Open this app URL in <strong>Chrome</strong> on your Android phone.</li>
                    <li>Tap the <strong>Install App</strong> banner or Chrome menu (<strong>⋮</strong>) → <strong>Install app / Add to Home screen</strong>.</li>
                    <li>PDF Studio installs as a standalone offline-capable app icon on your Android home screen.</li>
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Local PDF tools remain fully active</span>
    </div>
  );
};
