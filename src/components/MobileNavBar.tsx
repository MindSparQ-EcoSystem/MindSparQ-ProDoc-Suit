import React from 'react';
import {
  BookOpen,
  PenLine,
  LayoutGrid,
  FileSignature,
  RefreshCw,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { StudioModule } from '../types/pdf';

interface MobileNavBarProps {
  activeModule: StudioModule;
  onSelectModule: (mod: StudioModule) => void;
}

const ITEMS: { id: StudioModule; label: string; icon: React.ReactNode }[] = [
  { id: 'read', label: 'Read', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'edit', label: 'Edit', icon: <PenLine className="w-4 h-4" /> },
  { id: 'organize', label: 'Pages', icon: <LayoutGrid className="w-4 h-4" /> },
  { id: 'forms', label: 'Sign', icon: <FileSignature className="w-4 h-4" /> },
  { id: 'convert', label: 'Export', icon: <RefreshCw className="w-4 h-4" /> },
  { id: 'protect', label: 'Protect', icon: <Shield className="w-4 h-4" /> },
  { id: 'ai', label: 'AI', icon: <Sparkles className="w-4 h-4" /> },
];

export const MobileNavBar: React.FC<MobileNavBarProps> = ({
  activeModule,
  onSelectModule,
}) => {
  return (
    <nav
      aria-label="Mobile module navigation"
      className="md:hidden h-14 bg-white dark:bg-[#151A22] border-t border-slate-200 dark:border-slate-800 grid grid-cols-7 shrink-0 z-30"
    >
      {ITEMS.map((item) => {
        const active = activeModule === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectModule(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              active
                ? 'text-[#C8322B] dark:text-[#EF635B]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {item.icon}
            <span className="whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
