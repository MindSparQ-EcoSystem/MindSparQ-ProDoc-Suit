/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FilePlus, Upload, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type {
  EditorTool,
  PdfAnnotation,
  PdfDocumentTab,
  ReadingSurface,
  RecentFileRecord,
  SidebarTab,
  SignaturePreset,
  StampPreset,
  StudioModule,
  ViewLayout,
} from './types/pdf';
import {
  bakeDocumentForExport,
  createBlankPdf,
  createSampleInvoicePdf,
  createSampleServiceAgreementPdf,
  readPdfMetadata,
  saveAcroFormValues,
} from './services/pdfEngine';
import {
  disposePdfProxy,
  extractAllPageTexts,
  loadPdfProxy,
  type PdfProxy,
} from './services/pdfRenderer';
import { TopBar } from './components/TopBar';
import { DocumentTabBar } from './components/DocumentTabBar';
import { ReaderToolbar } from './components/ReaderToolbar';
import { LeftSidebar } from './components/LeftSidebar';
import { PdfCanvasWorkspace } from './components/PdfCanvasWorkspace';
import { OrganizerView } from './components/OrganizerView';
import { FormsAndSignPanel } from './components/FormsAndSignPanel';
import { ConvertOptimizeView } from './components/ConvertOptimizeView';
import { SecurityComparePanel } from './components/SecurityCompareView';
import {
  CustomStampModal,
  LibraryModal,
  QrCodeModal,
  ShortcutsModal,
} from './components/ModalDialogs';
import { MobileNavBar } from './components/MobileNavBar';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { OfflineIndicator } from './components/PWAInstallButton';

const DEFAULT_STAMPS: StampPreset[] = [
  { id: 'st-approved', label: 'APPROVED', color: '#15803D' },
  { id: 'st-paid', label: 'PAID', color: '#047857' },
  { id: 'st-draft', label: 'DRAFT', color: '#D97706' },
  { id: 'st-confidential', label: 'CONFIDENTIAL', color: '#C8322B' },
  { id: 'st-reviewed', label: 'REVIEWED', color: '#1D4ED8' },
  { id: 'st-rejected', label: 'REJECTED', color: '#B91C1C' },
];

const LS_SIGNATURES_KEY = 'pdf_studio_signatures_v1';
const LS_STAMPS_KEY = 'pdf_studio_custom_stamps_v1';
const LS_RECENTS_KEY = 'pdf_studio_recents_v1';
const LS_THEME_KEY = 'pdf_studio_dark_theme_v1';

async function buildTabFromBytes(
  bytes: Uint8Array,
  name: string,
  password?: string
): Promise<{ tab: PdfDocumentTab; proxy: PdfProxy | null }> {
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let proxy: PdfProxy | null = null;
  try {
    proxy = await loadPdfProxy(bytes, password);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      return {
        proxy: null,
        tab: {
          id,
          name,
          bytes,
          pageCount: 1,
          sizeBytes: bytes.byteLength,
          currentPage: 1,
          rotation: 0,
          zoom: 1.0,
          pinned: false,
          dirty: false,
          annotations: [],
          bookmarks: [],
          metadata: {
            title: '',
            author: '',
            subject: '',
            keywords: '',
            creator: '',
            producer: '',
            creationDate: '',
            modificationDate: '',
          },
          acroFields: [],
          formValues: {},
          pageTexts: [],
          pageDimensions: [],
          historyPast: [],
          historyFuture: [],
          passwordProtected: true,
        },
      };
    }
    throw err;
  }

  const [metaResult, pageTexts] = await Promise.all([
    readPdfMetadata(bytes),
    extractAllPageTexts(proxy),
  ]);

  const initialFormValues: Record<string, string | boolean> = {};
  metaResult.acroFields.forEach((f) => {
    initialFormValues[f.name] = f.type === 'checkbox' ? Boolean(f.checked) : f.value;
  });

  return {
    proxy,
    tab: {
      id,
      name,
      bytes,
      pageCount: metaResult.pageCount,
      sizeBytes: bytes.byteLength,
      currentPage: 1,
      rotation: 0,
      zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 0.58 : 1.05,
      pinned: false,
      dirty: false,
      annotations: [],
      bookmarks:
        metaResult.pageCount >= 4
          ? [
              { id: `bm-${id}-1`, title: 'Contract Parties & Intake Form', page: 1, createdAt: 'Initial' },
              { id: `bm-${id}-2`, title: 'Payment Schedule & Fee Table', page: 2, createdAt: 'Initial' },
              { id: `bm-${id}-4`, title: 'Execution & Signatures', page: 4, createdAt: 'Initial' },
            ]
          : [],
      metadata: metaResult.metadata,
      acroFields: metaResult.acroFields,
      formValues: initialFormValues,
      pageTexts,
      pageDimensions: metaResult.pageDimensions,
      historyPast: [],
      historyFuture: [],
    },
  };
}

export default function App() {
  const [darkMode, setDarkMode] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(LS_THEME_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [tabs, setTabs] = React.useState<PdfDocumentTab[]>([]);
  const [activeTabId, setActiveTabId] = React.useState<string | null>(null);
  const proxiesRef = React.useRef<Map<string, PdfProxy>>(new Map());
  const [proxyVersion, setProxyVersion] = React.useState(0);
  const [initializing, setInitializing] = React.useState(true);

  const [activeModule, setActiveModule] = React.useState<StudioModule>('read');
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [sidebarTab, setSidebarTab] = React.useState<SidebarTab>('pages');
  const [viewLayout, setViewLayout] = React.useState<ViewLayout>('continuous');
  const [readingSurface, setReadingSurface] = React.useState<ReadingSurface>('normal');
  const [protectSubView, setProtectSubView] = React.useState<'redact' | 'metadata' | 'compare'>('redact');

  // Editor state
  const [activeTool, setActiveTool] = React.useState<EditorTool>('select');
  const [toolColor, setToolColor] = React.useState('#C8322B');
  const [toolFontSize, setToolFontSize] = React.useState(14);
  const [selectedAnnotationId, setSelectedAnnotationId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');

  // Reusable Presets
  const [stampPresets, setStampPresets] = React.useState<StampPreset[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_STAMPS_KEY) || '[]');
      return Array.isArray(saved) ? [...DEFAULT_STAMPS, ...saved] : DEFAULT_STAMPS;
    } catch {
      return DEFAULT_STAMPS;
    }
  });
  const [activeStampId, setActiveStampId] = React.useState<string>(DEFAULT_STAMPS[0].id);

  const [signatures, setSignatures] = React.useState<SignaturePreset[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_SIGNATURES_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [activeSignatureId, setActiveSignatureId] = React.useState<string | null>(null);

  const [recentFiles, setRecentFiles] = React.useState<RecentFileRecord[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_RECENTS_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // Modals & UI feedback
  const [qrModalOpen, setQrModalOpen] = React.useState(false);
  const [customStampOpen, setCustomStampOpen] = React.useState(false);
  const [libraryOpen, setLibraryOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [presentationOpen, setPresentationOpen] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [passwordError, setPasswordError] = React.useState<string | undefined>(undefined);
  const [toast, setToast] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const imageInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const notify = React.useCallback((msg: string) => {
    setToast(msg);
  }, []);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply dark mode class cleanly to <html>
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(LS_THEME_KEY, String(darkMode));
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Auto-adapt sidebar & zoom when viewport transitions to narrow mobile width
  React.useEffect(() => {
    const syncResponsive = () => {
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
        setTabs((prev) =>
          prev.map((t) => (t.zoom > 0.65 ? { ...t, zoom: 0.6 } : t))
        );
      }
    };
    syncResponsive();
    window.addEventListener('resize', syncResponsive);
    return () => window.removeEventListener('resize', syncResponsive);
  }, []);

  const recordRecentFile = React.useCallback((tab: PdfDocumentTab) => {
    setRecentFiles((prev) => {
      const next: RecentFileRecord[] = [
        {
          id: tab.id,
          name: tab.name,
          pageCount: tab.pageCount,
          sizeBytes: tab.sizeBytes,
          lastOpenedAt: new Date().toISOString(),
          pinned: tab.pinned,
        },
        ...prev.filter((r) => r.name !== tab.name),
      ].slice(0, 12);
      try {
        localStorage.setItem(LS_RECENTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  // Load two deterministic, production-quality small-business PDFs on startup
  React.useEffect(() => {
    let mounted = true;
    async function boot() {
      try {
        const [msaBytes, invBytes] = await Promise.all([
          createSampleServiceAgreementPdf(),
          createSampleInvoicePdf(),
        ]);
        const [msaBuilt, invBuilt] = await Promise.all([
          buildTabFromBytes(msaBytes, 'Q4_Service_Agreement_2026.pdf'),
          buildTabFromBytes(invBytes, 'Acme_Invoice_INV-2048.pdf'),
        ]);
        if (!mounted) return;
        if (msaBuilt.proxy) proxiesRef.current.set(msaBuilt.tab.id, msaBuilt.proxy);
        if (invBuilt.proxy) proxiesRef.current.set(invBuilt.tab.id, invBuilt.proxy);
        setTabs([msaBuilt.tab, invBuilt.tab]);
        setActiveTabId(msaBuilt.tab.id);
        setProxyVersion((v) => v + 1);
        recordRecentFile(invBuilt.tab);
        recordRecentFile(msaBuilt.tab);
      } catch (err) {
        console.error('Failed to bootstrap sample PDFs:', err);
      } finally {
        if (mounted) setInitializing(false);
      }
    }
    boot();
    return () => {
      mounted = false;
    };
  }, [recordRecentFile]);

  const activeTab = React.useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const activeProxy = React.useMemo(() => {
    void proxyVersion;
    return activeTabId ? proxiesRef.current.get(activeTabId) ?? null : null;
  }, [activeTabId, proxyVersion]);

  const activeStamp = React.useMemo(
    () => stampPresets.find((s) => s.id === activeStampId) ?? stampPresets[0],
    [stampPresets, activeStampId]
  );

  const activeSignature = React.useMemo(
    () => signatures.find((s) => s.id === activeSignatureId) ?? signatures[0] ?? null,
    [signatures, activeSignatureId]
  );

  const selectedAnnotation = React.useMemo(
    () => activeTab?.annotations.find((a) => a.id === selectedAnnotationId) ?? null,
    [activeTab, selectedAnnotationId]
  );

  const updateActiveTab = React.useCallback(
    (updater: (tab: PdfDocumentTab) => PdfDocumentTab) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTabId ? updater(t) : t))
      );
    },
    [activeTabId]
  );

  const pushSnapshotAndMutate = React.useCallback(
    (updater: (tab: PdfDocumentTab) => Partial<PdfDocumentTab>) => {
      updateActiveTab((tab) => {
        const snapshot = {
          bytes: tab.bytes,
          annotations: tab.annotations,
          formValues: { ...tab.formValues },
        };
        const past = [...tab.historyPast, snapshot].slice(-25);
        return {
          ...tab,
          ...updater(tab),
          dirty: true,
          historyPast: past,
          historyFuture: [],
        };
      });
    },
    [updateActiveTab]
  );

  const reloadProxyForTab = React.useCallback(async (tabId: string, bytes: Uint8Array) => {
    const oldProxy = proxiesRef.current.get(tabId);
    const nextProxy = await loadPdfProxy(bytes);
    const [metaRes, texts] = await Promise.all([
      readPdfMetadata(bytes),
      extractAllPageTexts(nextProxy),
    ]);
    disposePdfProxy(oldProxy);
    proxiesRef.current.set(tabId, nextProxy);
    setProxyVersion((v) => v + 1);
    return { metaRes, texts };
  }, []);

  const handleReplaceActiveBytes = React.useCallback(
    async (nextBytes: Uint8Array, message: string, clearRedactions = false) => {
      if (!activeTab) return;
      const { metaRes, texts } = await reloadProxyForTab(activeTab.id, nextBytes);
      pushSnapshotAndMutate((tab) => ({
        bytes: nextBytes,
        pageCount: metaRes.pageCount,
        sizeBytes: nextBytes.byteLength,
        currentPage: Math.min(tab.currentPage, metaRes.pageCount),
        metadata: metaRes.metadata,
        acroFields: metaRes.acroFields,
        pageTexts: texts,
        pageDimensions: metaRes.pageDimensions,
        annotations: clearRedactions
          ? tab.annotations.filter((a) => a.type !== 'redact')
          : tab.annotations.filter((a) => a.page <= metaRes.pageCount),
      }));
      notify(message);
    },
    [activeTab, reloadProxyForTab, pushSnapshotAndMutate, notify]
  );

  const handleUndo = React.useCallback(async () => {
    if (!activeTab || activeTab.historyPast.length === 0) return;
    const previous = activeTab.historyPast[activeTab.historyPast.length - 1];
    const currentSnapshot = {
      bytes: activeTab.bytes,
      annotations: activeTab.annotations,
      formValues: { ...activeTab.formValues },
    };

    let refreshedMeta: Awaited<ReturnType<typeof reloadProxyForTab>> | null = null;
    if (previous.bytes !== activeTab.bytes) {
      refreshedMeta = await reloadProxyForTab(activeTab.id, previous.bytes);
    }

    updateActiveTab((tab) => ({
      ...tab,
      bytes: previous.bytes,
      annotations: previous.annotations,
      formValues: previous.formValues,
      pageCount: refreshedMeta ? refreshedMeta.metaRes.pageCount : tab.pageCount,
      sizeBytes: previous.bytes.byteLength,
      metadata: refreshedMeta ? refreshedMeta.metaRes.metadata : tab.metadata,
      pageTexts: refreshedMeta ? refreshedMeta.texts : tab.pageTexts,
      pageDimensions: refreshedMeta ? refreshedMeta.metaRes.pageDimensions : tab.pageDimensions,
      historyPast: tab.historyPast.slice(0, -1),
      historyFuture: [currentSnapshot, ...tab.historyFuture],
    }));
    notify('Undid last change.');
  }, [activeTab, reloadProxyForTab, updateActiveTab, notify]);

  const handleRedo = React.useCallback(async () => {
    if (!activeTab || activeTab.historyFuture.length === 0) return;
    const next = activeTab.historyFuture[0];
    const currentSnapshot = {
      bytes: activeTab.bytes,
      annotations: activeTab.annotations,
      formValues: { ...activeTab.formValues },
    };

    let refreshedMeta: Awaited<ReturnType<typeof reloadProxyForTab>> | null = null;
    if (next.bytes !== activeTab.bytes) {
      refreshedMeta = await reloadProxyForTab(activeTab.id, next.bytes);
    }

    updateActiveTab((tab) => ({
      ...tab,
      bytes: next.bytes,
      annotations: next.annotations,
      formValues: next.formValues,
      pageCount: refreshedMeta ? refreshedMeta.metaRes.pageCount : tab.pageCount,
      sizeBytes: next.bytes.byteLength,
      metadata: refreshedMeta ? refreshedMeta.metaRes.metadata : tab.metadata,
      pageTexts: refreshedMeta ? refreshedMeta.texts : tab.pageTexts,
      pageDimensions: refreshedMeta ? refreshedMeta.metaRes.pageDimensions : tab.pageDimensions,
      historyPast: [...tab.historyPast, currentSnapshot],
      historyFuture: tab.historyFuture.slice(1),
    }));
    notify('Redid change.');
  }, [activeTab, reloadProxyForTab, updateActiveTab, notify]);

  const handleOpenNewPdfTab = React.useCallback(
    async (bytes: Uint8Array, name: string) => {
      try {
        const built = await buildTabFromBytes(bytes, name);
        if (built.proxy) proxiesRef.current.set(built.tab.id, built.proxy);
        setTabs((prev) => [...prev, built.tab]);
        setActiveTabId(built.tab.id);
        setProxyVersion((v) => v + 1);
        recordRecentFile(built.tab);
        notify(`Opened ${name}`);
      } catch (err) {
        notify(
          `Could not open "${name}": ${err instanceof Error ? err.message : 'Corrupted or unsupported PDF.'}`
        );
      }
    },
    [recordRecentFile, notify]
  );

  const handleOpenLocalFiles = async (fileList: FileList) => {
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf') {
        notify(`Skipped "${f.name}" — only PDF files can be opened directly.`);
        continue;
      }
      const ab = await f.arrayBuffer();
      await handleOpenNewPdfTab(new Uint8Array(ab), f.name);
    }
  };

  const handleCloseTab = (id: string) => {
    const proxy = proxiesRef.current.get(id);
    disposePdfProxy(proxy);
    proxiesRef.current.delete(id);
    setTabs((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      if (activeTabId === id) {
        setActiveTabId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const handleExportPdf = async () => {
    if (!activeTab) return;
    setIsExporting(true);
    try {
      const finalBytes = await bakeDocumentForExport(
        activeTab.bytes,
        activeTab.annotations,
        activeTab.formValues
      );
      const blob = new Blob([new Uint8Array(finalBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeTab.name.endsWith('.pdf') ? activeTab.name : `${activeTab.name}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      updateActiveTab((t) => ({ ...t, dirty: false }));
      notify(`Exported ${activeTab.name}`);
    } catch (err) {
      notify(`Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    if (!activeTab) return;
    const finalBytes = await bakeDocumentForExport(
      activeTab.bytes,
      activeTab.annotations,
      activeTab.formValues
    );
    const blob = new Blob([new Uint8Array(finalBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
        URL.revokeObjectURL(url);
      }, 2000);
    };
  };

  const handleInsertImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeTab) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const id = `ann-${Date.now()}`;
      pushSnapshotAndMutate((t) => ({
        annotations: [
          ...t.annotations,
          {
            id,
            type: 'image',
            page: t.currentPage,
            x: 0.15,
            y: 0.2,
            width: 0.32,
            height: 0.22,
            color: '#0F172A',
            opacity: 1,
            imageDataUrl: reader.result as string,
            author: 'Workspace User',
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      }));
      setSelectedAnnotationId(id);
      setActiveTool('select');
      notify(`Inserted image "${file.name}" on Page ${activeTab.currentPage}.`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Global Keyboard Shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab('search');
        setTimeout(() => searchInputRef.current?.focus(), 60);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isInput) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isInput) return;

      if (e.key === 'Escape') {
        if (presentationOpen) {
          setPresentationOpen(false);
          return;
        }
        setActiveTool('select');
        setSelectedAnnotationId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnotationId) {
        e.preventDefault();
        pushSnapshotAndMutate((t) => ({
          annotations: t.annotations.filter((a) => a.id !== selectedAnnotationId),
        }));
        setSelectedAnnotationId(null);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (activeTab && activeTab.currentPage < activeTab.pageCount) {
          updateActiveTab((t) => ({ ...t, currentPage: t.currentPage + 1 }));
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (activeTab && activeTab.currentPage > 1) {
          updateActiveTab((t) => ({ ...t, currentPage: t.currentPage - 1 }));
        }
      } else if (e.key === '+' || e.key === '=') {
        if (activeTab) {
          updateActiveTab((t) => ({ ...t, zoom: Math.min(3.0, Math.round((t.zoom + 0.15) * 100) / 100) }));
        }
      } else if (e.key === '-') {
        if (activeTab) {
          updateActiveTab((t) => ({ ...t, zoom: Math.max(0.25, Math.round((t.zoom - 0.15) * 100) / 100) }));
        }
      } else if (activeModule === 'edit') {
        const k = e.key.toLowerCase();
        if (k === 't') setActiveTool('text');
        else if (k === 'w') setActiveTool('whiteout');
        else if (k === 'h') setActiveTool('highlight');
        else if (k === 'u') setActiveTool('underline');
        else if (k === 's') setActiveTool('strikethrough');
        else if (k === 'd') setActiveTool('pen');
        else if (k === 'r') setActiveTool('rect');
        else if (k === 'l') setActiveTool('arrow');
        else if (k === 'n') setActiveTool('note');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    activeModule,
    selectedAnnotationId,
    presentationOpen,
    handleUndo,
    handleRedo,
    pushSnapshotAndMutate,
    updateActiveTab,
  ]);

  const handleSelectModule = (mod: StudioModule) => {
    setActiveModule(mod);
    if (mod === 'read' || mod === 'ai') setActiveTool('select');
    if (mod === 'protect' && protectSubView === 'redact') setActiveTool('redact');
    if (mod === 'forms') setActiveTool('select');
  };

  const showCanvasWorkspace =
    activeModule === 'read' ||
    activeModule === 'edit' ||
    activeModule === 'forms' ||
    activeModule === 'ai' ||
    (activeModule === 'protect' && protectSubView === 'redact');

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F4F5F7] dark:bg-[#0E1116] text-slate-900 dark:text-slate-100">
      {/* Hidden device file pickers */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) handleOpenLocalFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleInsertImageFile}
        className="hidden"
      />

      {/* Zone 1: Clean 3-Zone Top Bar */}
      <TopBar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        onExportPdf={handleExportPdf}
        isExporting={isExporting}
        hasActiveDoc={Boolean(activeTab)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      {/* Multi-Tab Document Bar */}
      <DocumentTabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={(id) => {
          setActiveTabId(id);
          setSelectedAnnotationId(null);
        }}
        onCloseTab={handleCloseTab}
        onTogglePinTab={(id) =>
          setTabs((prev) =>
            prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t))
          )
        }
        onOpenLibrary={() => setLibraryOpen(true)}
        onUploadFileClick={() => fileInputRef.current?.click()}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Context Toolbar (when viewing canvas) */}
      {activeTab && showCanvasWorkspace && (
        <ReaderToolbar
          activeModule={activeModule}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          currentPage={activeTab.currentPage}
          pageCount={activeTab.pageCount}
          onGoToPage={(p) => updateActiveTab((t) => ({ ...t, currentPage: p }))}
          zoom={activeTab.zoom}
          onChangeZoom={(z) => updateActiveTab((t) => ({ ...t, zoom: z }))}
          onFitWidth={() => updateActiveTab((t) => ({ ...t, zoom: 1.25 }))}
          onFitPage={() => updateActiveTab((t) => ({ ...t, zoom: 0.9 }))}
          viewLayout={viewLayout}
          onChangeViewLayout={setViewLayout}
          readingSurface={readingSurface}
          onChangeReadingSurface={setReadingSurface}
          onRotateView={() =>
            updateActiveTab((t) => ({ ...t, rotation: (t.rotation + 90) % 360 }))
          }
          onPrint={handlePrint}
          onToggleFullscreen={() => {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen?.().catch(() => {});
            } else {
              document.exitFullscreen?.().catch(() => {});
            }
          }}
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          toolColor={toolColor}
          onChangeToolColor={setToolColor}
          toolFontSize={toolFontSize}
          onChangeToolFontSize={setToolFontSize}
          canUndo={activeTab.historyPast.length > 0}
          canRedo={activeTab.historyFuture.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          stampPresets={stampPresets}
          activeStampId={activeStampId}
          onSelectStampId={setActiveStampId}
          onOpenCustomStamp={() => setCustomStampOpen(true)}
          onInsertImageClick={() => imageInputRef.current?.click()}
          onOpenQrModal={() => setQrModalOpen(true)}
          onStartPresentation={() => setPresentationOpen(true)}
          selectedAnnotation={selectedAnnotation}
          onUpdateSelectedAnnotation={(patch) => {
            if (!selectedAnnotationId) return;
            updateActiveTab((t) => ({
              ...t,
              dirty: true,
              annotations: t.annotations.map((a) =>
                a.id === selectedAnnotationId ? { ...a, ...patch } : a
              ),
            }));
          }}
          onDuplicateSelectedAnnotation={() => {
            if (!selectedAnnotation) return;
            const copyId = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const copy: PdfAnnotation = {
              ...selectedAnnotation,
              id: copyId,
              x: Math.min(0.88, selectedAnnotation.x + 0.03),
              y: Math.min(0.9, selectedAnnotation.y + 0.03),
              createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            pushSnapshotAndMutate((t) => ({
              annotations: [...t.annotations, copy],
            }));
            setSelectedAnnotationId(copyId);
            notify('Duplicated selected markup.');
          }}
          onDeleteSelectedAnnotation={() => {
            if (!selectedAnnotationId) return;
            pushSnapshotAndMutate((t) => ({
              annotations: t.annotations.filter((a) => a.id !== selectedAnnotationId),
            }));
            setSelectedAnnotationId(null);
            notify('Deleted selected markup.');
          }}
          onFindReplaceTextAnnotations={(findText, replaceText) => {
            if (!activeTab || !findText) return 0;
            let count = 0;
            const updated = activeTab.annotations.map((a) => {
              if ((a.type === 'text' || a.type === 'note') && a.text && a.text.includes(findText)) {
                const nextText = a.text.split(findText).join(replaceText);
                count += 1;
                return { ...a, text: nextText };
              }
              return a;
            });
            if (count > 0) {
              pushSnapshotAndMutate(() => ({ annotations: updated }));
              notify(`Replaced "${findText}" in ${count} markup${count === 1 ? '' : 's'}.`);
            } else {
              notify(`No text markups matched "${findText}".`);
            }
            return count;
          }}
        />
      )}

      {/* Main Workspace Area */}
      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        {initializing ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="w-8 h-8 border-2 border-[#C8322B] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Initializing local PDF engine...
              </p>
            </div>
          </div>
        ) : !activeTab ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white dark:bg-[#151A22] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  No Document Open
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Open a PDF from your device, create a fresh A4 sheet, or load a small-business template.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-4 rounded-md bg-[#C8322B] hover:bg-[#AD2822] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>Open PDF</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const bytes = await createBlankPdf('A4');
                    await handleOpenNewPdfTab(bytes, 'Untitled_Document.pdf');
                  }}
                  className="h-9 px-4 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>New Blank PDF</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Left Navigator Sidebar (Read / Edit / Forms / Protect-Redact) */}
            {showCanvasWorkspace && sidebarOpen && (
              <LeftSidebar
                docTab={activeTab}
                pdfProxy={activeProxy}
                activeTab={sidebarTab}
                onChangeTab={setSidebarTab}
                onGoToPage={(p) => updateActiveTab((t) => ({ ...t, currentPage: p }))}
                onAddBookmark={(title, page) => {
                  updateActiveTab((t) => ({
                    ...t,
                    bookmarks: [
                      ...t.bookmarks,
                      {
                        id: `bm-${Date.now()}`,
                        title,
                        page,
                        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    ],
                  }));
                  notify(`Bookmarked Page ${page}.`);
                }}
                onDeleteBookmark={(id) =>
                  updateActiveTab((t) => ({
                    ...t,
                    bookmarks: t.bookmarks.filter((b) => b.id !== id),
                  }))
                }
                onDeleteAnnotation={(id) =>
                  pushSnapshotAndMutate((t) => ({
                    annotations: t.annotations.filter((a) => a.id !== id),
                  }))
                }
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                searchInputRef={searchInputRef}
              />
            )}

            {/* Primary Canvas View */}
            {showCanvasWorkspace && (
              <PdfCanvasWorkspace
                docTab={activeTab}
                pdfProxy={activeProxy}
                viewLayout={viewLayout}
                readingSurface={readingSurface}
                activeTool={activeTool}
                toolColor={toolColor}
                toolFontSize={toolFontSize}
                activeStamp={activeStamp}
                activeSignature={activeSignature}
                selectedAnnotationId={selectedAnnotationId}
                onSelectAnnotation={setSelectedAnnotationId}
                onAddAnnotation={(ann: PdfAnnotation) => {
                  pushSnapshotAndMutate((t) => ({
                    annotations: [...t.annotations, ann],
                  }));
                  if (ann.type === 'text' || ann.type === 'signature' || ann.type === 'stamp') {
                    setActiveTool('select');
                  }
                }}
                onUpdateAnnotation={(id, patch) => {
                  updateActiveTab((t) => ({
                    ...t,
                    dirty: true,
                    annotations: t.annotations.map((a) =>
                      a.id === id ? { ...a, ...patch } : a
                    ),
                  }));
                }}
                onDeleteAnnotation={(id) => {
                  pushSnapshotAndMutate((t) => ({
                    annotations: t.annotations.filter((a) => a.id !== id),
                  }));
                  setSelectedAnnotationId(null);
                }}
                onDropPdfFiles={handleOpenLocalFiles}
                onCopyPageText={async (pageNum) => {
                  const text = activeTab.pageTexts[pageNum - 1]?.text ?? '';
                  await navigator.clipboard.writeText(text);
                  notify(`Copied text from Page ${pageNum}.`);
                }}
                onAddBookmarkAtPage={(pageNum) => {
                  updateActiveTab((t) => ({
                    ...t,
                    bookmarks: [
                      ...t.bookmarks,
                      {
                        id: `bm-${Date.now()}`,
                        title: `Page ${pageNum} Bookmark`,
                        page: pageNum,
                        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    ],
                  }));
                  notify(`Bookmarked Page ${pageNum}.`);
                }}
                onRotateView={() =>
                  updateActiveTab((t) => ({ ...t, rotation: (t.rotation + 90) % 360 }))
                }
                onUnlockPassword={async (pwd) => {
                  try {
                    setPasswordError(undefined);
                    const built = await buildTabFromBytes(activeTab.bytes, activeTab.name, pwd);
                    if (built.proxy) proxiesRef.current.set(activeTab.id, built.proxy);
                    setProxyVersion((v) => v + 1);
                    updateActiveTab((t) => ({
                      ...built.tab,
                      id: t.id,
                      passwordProtected: false,
                    }));
                    notify('Document unlocked.');
                  } catch {
                    setPasswordError('Incorrect password. Please try again.');
                  }
                }}
                passwordError={passwordError}
              />
            )}

            {/* Right Panel: Forms & Signatures */}
            {activeModule === 'forms' && (
              <FormsAndSignPanel
                docTab={activeTab}
                onUpdateFormValue={(fieldName, val) => {
                  updateActiveTab((t) => ({
                    ...t,
                    dirty: true,
                    formValues: { ...t.formValues, [fieldName]: val },
                  }));
                }}
                onResetFormValues={() => {
                  const reset: Record<string, string | boolean> = {};
                  activeTab.acroFields.forEach((f) => {
                    reset[f.name] = f.type === 'checkbox' ? false : '';
                  });
                  updateActiveTab((t) => ({ ...t, formValues: reset, dirty: true }));
                  notify('Cleared form fields.');
                }}
                onCommitFormValuesToPdf={async () => {
                  const updated = await saveAcroFormValues(activeTab.bytes, activeTab.formValues);
                  await handleReplaceActiveBytes(updated, 'Saved filled form fields into PDF.');
                }}
                signatures={signatures}
                activeSignatureId={activeSignatureId}
                onSelectSignature={setActiveSignatureId}
                onSaveSignaturePreset={(preset) => {
                  setSignatures((prev) => {
                    const next = [preset, ...prev];
                    try {
                      localStorage.setItem(LS_SIGNATURES_KEY, JSON.stringify(next));
                    } catch {
                      // Ignore quota error
                    }
                    return next;
                  });
                  setActiveSignatureId(preset.id);
                  notify(`Saved signature "${preset.label}". Click any page to place it.`);
                }}
                onDeleteSignaturePreset={(id) => {
                  setSignatures((prev) => {
                    const next = prev.filter((s) => s.id !== id);
                    try {
                      localStorage.setItem(LS_SIGNATURES_KEY, JSON.stringify(next));
                    } catch {
                      // Ignore quota error
                    }
                    return next;
                  });
                  if (activeSignatureId === id) setActiveSignatureId(null);
                }}
                onActivatePlaceSignature={(id) => {
                  setActiveSignatureId(id);
                  setActiveTool('signature');
                }}
              />
            )}

            {/* Module: Organizer */}
            {activeModule === 'organize' && (
              <OrganizerView
                docTab={activeTab}
                allTabs={tabs}
                pdfProxy={activeProxy}
                onReplaceDocumentBytes={handleReplaceActiveBytes}
                onOpenExtractedPdf={handleOpenNewPdfTab}
                onJumpToPageInReader={(pageNum) => {
                  updateActiveTab((t) => ({ ...t, currentPage: pageNum }));
                  setActiveModule('read');
                }}
              />
            )}

            {/* Module: Convert & Optimize */}
            {activeModule === 'convert' && (
              <ConvertOptimizeView
                docTab={activeTab}
                pdfProxy={activeProxy}
                onReplaceDocumentBytes={handleReplaceActiveBytes}
                onOpenNewPdfTab={handleOpenNewPdfTab}
              />
            )}

            {/* Module: Protect (Redact side panel OR Metadata / Compare full view) */}
            {activeModule === 'protect' && (
              <SecurityComparePanel
                subView={protectSubView}
                onChangeSubView={(v) => {
                  setProtectSubView(v);
                  if (v === 'redact') setActiveTool('redact');
                }}
                docTab={activeTab}
                allTabs={tabs}
                onActivateRedactTool={() => setActiveTool('redact')}
                onDeleteAnnotation={(id) =>
                  pushSnapshotAndMutate((t) => ({
                    annotations: t.annotations.filter((a) => a.id !== id),
                  }))
                }
                onReplaceDocumentBytes={handleReplaceActiveBytes}
              />
            )}

            {/* Module: AI Assistant Side Panel (alongside live PDF canvas) */}
            {activeModule === 'ai' && <AiAssistantPanel docTab={activeTab} />}
          </>
        )}

        {/* Presentation / Slideshow Mode Overlay */}
        {presentationOpen && activeTab && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Presentation slideshow mode"
            className="fixed inset-0 z-50 bg-slate-950 flex flex-col"
          >
            <div className="h-12 px-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-slate-200 text-xs shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-display font-semibold truncate">{activeTab.name}</span>
                <span className="font-mono text-slate-400">
                  Slide {activeTab.currentPage} / {activeTab.pageCount}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeTab.currentPage <= 1}
                  onClick={() =>
                    updateActiveTab((t) => ({ ...t, currentPage: Math.max(1, t.currentPage - 1) }))
                  }
                  className="h-8 px-2.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={activeTab.currentPage >= activeTab.pageCount}
                  onClick={() =>
                    updateActiveTab((t) => ({
                      ...t,
                      currentPage: Math.min(t.pageCount, t.currentPage + 1),
                    }))
                  }
                  className="h-8 px-2.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPresentationOpen(false)}
                  className="h-8 px-3 rounded bg-[#C8322B] hover:bg-[#AD2822] text-white font-medium flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit (Esc)</span>
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 flex">
              <PdfCanvasWorkspace
                docTab={{ ...activeTab, zoom: Math.max(1.15, activeTab.zoom) }}
                pdfProxy={activeProxy}
                viewLayout="single"
                readingSurface="normal"
                activeTool="select"
                toolColor={toolColor}
                toolFontSize={toolFontSize}
                activeStamp={activeStamp}
                activeSignature={activeSignature}
                selectedAnnotationId={null}
                onSelectAnnotation={() => {}}
                onAddAnnotation={() => {}}
                onUpdateAnnotation={() => {}}
                onDeleteAnnotation={() => {}}
                onDropPdfFiles={handleOpenLocalFiles}
                onCopyPageText={() => {}}
                onAddBookmarkAtPage={() => {}}
                onRotateView={() => {}}
              />
            </div>
          </div>
        )}

        <OfflineIndicator />

        {/* Transient feedback toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-16 md:bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
          >
            {toast}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNavBar activeModule={activeModule} onSelectModule={handleSelectModule} />

      {/* Modals */}
      <QrCodeModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onInsertQr={(dataUrl, label) => {
          if (!activeTab) return;
          const id = `ann-${Date.now()}`;
          pushSnapshotAndMutate((t) => ({
            annotations: [
              ...t.annotations,
              {
                id,
                type: 'qr',
                page: t.currentPage,
                x: 0.74,
                y: 0.76,
                width: 0.18,
                height: 0.13,
                color: '#0F172A',
                opacity: 1,
                imageDataUrl: dataUrl,
                text: label,
                author: 'Workspace User',
                createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ],
          }));
          setSelectedAnnotationId(id);
          setActiveTool('select');
          notify(`Placed QR code on Page ${activeTab.currentPage}.`);
        }}
      />

      <CustomStampModal
        open={customStampOpen}
        onClose={() => setCustomStampOpen(false)}
        onCreateStamp={(stamp) => {
          setStampPresets((prev) => {
            const next = [...prev, stamp];
            try {
              const customOnly = next.filter((s) => s.custom);
              localStorage.setItem(LS_STAMPS_KEY, JSON.stringify(customOnly));
            } catch {
              // Ignore quota error
            }
            return next;
          });
          setActiveStampId(stamp.id);
          setActiveTool('stamp');
          notify(`Created stamp "${stamp.label}". Click any page to place.`);
        }}
      />

      <LibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        recentFiles={recentFiles}
        onUploadPdf={() => fileInputRef.current?.click()}
        onCreateBlankPdf={async () => {
          const bytes = await createBlankPdf('A4');
          await handleOpenNewPdfTab(bytes, `Untitled_${tabs.length + 1}.pdf`);
        }}
        onOpenSample={async (kind) => {
          if (kind === 'msa') {
            const bytes = await createSampleServiceAgreementPdf();
            await handleOpenNewPdfTab(bytes, 'Q4_Service_Agreement_2026.pdf');
          } else {
            const bytes = await createSampleInvoicePdf();
            await handleOpenNewPdfTab(bytes, 'Acme_Invoice_INV-2048.pdf');
          }
        }}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
