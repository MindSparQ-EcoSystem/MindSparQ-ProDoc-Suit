import React from 'react';
import {
  Download,
  Moon,
  Sun,
  FileText,
} from 'lucide-react';
import type { StudioModule } from '../types/pdf';

interface TopBarProps {
  activeModule: StudioModule;
  onSelectModule: (mod: StudioModule) => void;
  onExportPdf: () => void;
  isExporting: boolean;
  hasActiveDoc: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const MODULES: { id: StudioModule; label: string }[] = [
  { id: 'read', label: 'Read' },
  { id: 'edit', label: 'Edit' },
  { id: 'organize', label: 'Organize' },
  { id: 'forms', label: 'Forms & Sign' },
  { id: 'convert', label: 'Convert' },
  { id: 'protect', label: 'Protect' },
  { id: 'ai', label: 'AI Assistant' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onSelectModule,
  onExportPdf,
  isExporting,
  hasActiveDoc,
  darkMode,
  onToggleDarkMode,
}) => {
  return (
    <header className="h-14 px-4 lg:px-6 bg-white dark:bg-[#151A22] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-6 shrink-0 z-30">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectModule('read')}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8322B] rounded-md"
        aria-label="PDF Studio Home"
      >
        <span className="w-7 h-7 rounded-md bg-[#C8322B] text-white flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" strokeWidth={2.2} />
        </span>
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
          PDF Studio
        </span>
      </button>

      {/* Zone 2: Clean Single-Line Module Navigation (Desktop) */}
      <nav
        aria-label="Workspace modules"
        className="hidden md:flex items-center gap-1 lg:gap-2 overflow-x-auto"
      >
        {MODULES.map((mod) => {
          const active = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onSelectModule(mod.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8322B] ${
                active
                  ? 'text-[#C8322B] dark:text-[#EF635B] bg-[#C8322B]/8 dark:bg-[#C8322B]/15'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              {mod.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Primary Action + Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="w-9 h-9 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8322B]"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={!hasActiveDoc || isExporting}
          className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#C8322B] hover:bg-[#AD2822] disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8322B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#151A22]"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{isExporting ? 'Saving...' : 'Export PDF'}</span>
        </button>
      </div>
    </header>
  );
};
