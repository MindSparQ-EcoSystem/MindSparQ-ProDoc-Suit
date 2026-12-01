import React from 'react';
import {
  Plus,
  X,
  Pin,
  FolderOpen,
  Keyboard,
} from 'lucide-react';
import type { PdfDocumentTab } from '../types/pdf';
import { formatBytes } from '../utils/pdfLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface DocumentTabBarProps {
  tabs: PdfDocumentTab[];
  activeTabId: string | null;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onTogglePinTab: (id: string) => void;
  onOpenLibrary: () => void;
  onUploadFileClick: () => void;
  onOpenShortcuts: () => void;
}

export const DocumentTabBar: React.FC<DocumentTabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onTogglePinTab,
  onOpenLibrary,
  onUploadFileClick,
  onOpenShortcuts,
}) => {
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;

  return (
    <div className="h-10 bg-slate-50 dark:bg-[#10141B] border-b border-slate-200 dark:border-slate-800 px-3 lg:px-4 flex items-center justify-between gap-3 shrink-0 overflow-hidden">
      {/* Multi-tab strip */}
      <div
        role="tablist"
        aria-label="Open PDF documents"
        className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1 py-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              className={`group flex items-center gap-1.5 h-8 pl-2.5 pr-1.5 rounded-md border text-xs transition-colors shrink-0 max-w-[230px] ${
                isActive
                  ? 'bg-white dark:bg-[#1B222D] border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium'
                  : 'bg-transparent border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className="flex items-center gap-1.5 truncate text-left focus-visible:outline-none"
                title={tab.name}
              >
                {tab.pinned && (
                  <Pin className="w-3 h-3 text-[#C8322B] shrink-0" aria-label="Pinned" />
                )}
                <span className="truncate">{tab.name}</span>
                {tab.dirty && (
                  <span className="text-[#C8322B] font-bold shrink-0" title="Unsaved edits">
                    *
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinTab(tab.id);
                }}
                aria-label={tab.pinned ? `Unpin ${tab.name}` : `Pin ${tab.name}`}
                title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
                className={`p-0.5 rounded transition-colors ${
                  tab.pinned
                    ? 'text-[#C8322B]'
                    : 'text-slate-400/60 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <Pin className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                aria-label={`Close ${tab.name}`}
                className="p-0.5 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onUploadFileClick}
          aria-label="Open PDF from device"
          title="Open PDF from device (Ctrl+O)"
          className="h-8 px-2.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Open</span>
        </button>

        <button
          type="button"
          onClick={onOpenLibrary}
          aria-label="Recent files and templates"
          title="Recent files & blank document"
          className="h-8 px-2.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Library</span>
        </button>
      </div>

      {/* Right inline unboxed document metadata & Android/PWA Install */}
      <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
        {activeTab && (
          <div className="hidden lg:flex items-center gap-2 whitespace-nowrap">
            <span>{activeTab.pageCount} {activeTab.pageCount === 1 ? 'page' : 'pages'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{formatBytes(activeTab.sizeBytes)}</span>
            {activeTab.annotations.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeTab.annotations.length} {activeTab.annotations.length === 1 ? 'markup' : 'markups'}</span>
              </>
            )}
          </div>
        )}
        <PWAInstallButton />
        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts"
          className="hidden sm:inline-flex p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
