import type { DiffLine, PageTextData, SearchMatch } from '../types/pdf';

export interface PageRangeResult {
  pages: number[]; // 1-indexed sorted unique page numbers
  error?: string;
}

/**
 * Parses flexible page-range input:
 * "1-5", "1,3,5", "1-3, 5, 7-9", "odd", "even", "all"
 */
export function parsePageRange(input: string, totalPages: number): PageRangeResult {
  if (totalPages < 1) {
    return { pages: [], error: 'Document has no pages.' };
  }

  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') {
    return {
      pages: Array.from({ length: totalPages }, (_, i) => i + 1),
    };
  }

  if (trimmed === 'odd') {
    const pages: number[] = [];
    for (let i = 1; i <= totalPages; i += 2) pages.push(i);
    return { pages };
  }

  if (trimmed === 'even') {
    const pages: number[] = [];
    for (let i = 2; i <= totalPages; i += 2) pages.push(i);
    return { pages };
  }

  const resultSet = new Set<number>();
  const tokens = trimmed.split(',').map((t) => t.trim()).filter(Boolean);

  if (tokens.length === 0) {
    return { pages: [], error: 'Enter a valid page range (e.g. 1-3, 5).' };
  }

  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      const page = Number.parseInt(token, 10);
      if (page < 1 || page > totalPages) {
        return {
          pages: [],
          error: `Page ${page} is out of bounds (1–${totalPages}).`,
        };
      }
      resultSet.add(page);
    } else if (/^\d+\s*-\s*\d+$/.test(token)) {
      const [startStr, endStr] = token.split('-').map((s) => s.trim());
      const start = Number.parseInt(startStr, 10);
      const end = Number.parseInt(endStr, 10);
      if (start < 1 || end > totalPages || start > end) {
        return {
          pages: [],
          error: `Invalid range "${token}" for a ${totalPages}-page document.`,
        };
      }
      for (let p = start; p <= end; p++) {
        resultSet.add(p);
      }
    } else {
      return {
        pages: [],
        error: `Unrecognized token "${token}". Use formats like 1-4, 6, odd, even, or all.`,
      };
    }
  }

  return {
    pages: Array.from(resultSet).sort((a, b) => a - b),
  };
}

export interface SearchOptions {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  useRegex?: boolean;
  pageFilter?: number[];
}

export function searchDocumentText(
  pageTexts: PageTextData[],
  query: string,
  options: SearchOptions = {}
): { matches: SearchMatch[]; error?: string } {
  const trimmed = query.trim();
  if (!trimmed) {
    return { matches: [] };
  }

  const flags = options.caseSensitive ? 'g' : 'gi';
  let regex: RegExp;

  try {
    let pattern = options.useRegex
      ? trimmed
      : trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (options.wholeWord) {
      pattern = `\\b${pattern}\\b`;
    }
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return {
      matches: [],
      error: err instanceof Error ? err.message : 'Invalid regular expression',
    };
  }

  const allowedPages = options.pageFilter ? new Set(options.pageFilter) : null;
  const matches: SearchMatch[] = [];

  for (const pageData of pageTexts) {
    if (allowedPages && !allowedPages.has(pageData.page)) {
      continue;
    }

    const text = pageData.text || '';
    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    let guard = 0;

    while ((m = regex.exec(text)) !== null && guard < 500) {
      guard++;
      if (m[0].length === 0) {
        regex.lastIndex++;
        continue;
      }

      const start = m.index;
      const end = start + m[0].length;
      const snippetBefore = text.slice(Math.max(0, start - 32), start).replace(/\s+/g, ' ');
      const snippetAfter = text.slice(end, Math.min(text.length, end + 40)).replace(/\s+/g, ' ');

      matches.push({
        id: `p${pageData.page}-${start}-${guard}`,
        page: pageData.page,
        indexInPage: start,
        matchText: m[0],
        snippetBefore,
        snippetAfter,
      });
    }
  }

  return { matches };
}

/**
 * Simple LCS line diff for PDF page-by-page comparison
 */
export function diffPageTexts(textA: string, textB: string): {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
} {
  const linesA = textA
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const linesB = textB
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const m = linesA.length;
  const n = linesB.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (linesA[i] === linesB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  while (i < m && j < n) {
    if (linesA[i] === linesB[j]) {
      lines.push({
        type: 'equal',
        text: linesA[i],
        lineNumberA: i + 1,
        lineNumberB: j + 1,
      });
      unchangedCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: 'removed',
        text: linesA[i],
        lineNumberA: i + 1,
      });
      removedCount++;
      i++;
    } else {
      lines.push({
        type: 'added',
        text: linesB[j],
        lineNumberB: j + 1,
      });
      addedCount++;
      j++;
    }
  }

  while (i < m) {
    lines.push({ type: 'removed', text: linesA[i], lineNumberA: i + 1 });
    removedCount++;
    i++;
  }

  while (j < n) {
    lines.push({ type: 'added', text: linesB[j], lineNumberB: j + 1 });
    addedCount++;
    j++;
  }

  return { lines, addedCount, removedCount, unchangedCount };
}

export function reorderArray<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items.slice();
  }
  const copy = items.slice();
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function normalizeRotation(degrees: number): number {
  const mod = degrees % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function calculateReductionPercent(originalBytes: number, optimizedBytes: number): number {
  if (originalBytes <= 0) return 0;
  const pct = ((originalBytes - optimizedBytes) / originalBytes) * 100;
  return Math.round(pct * 10) / 10;
}

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function pushHistoryState<T>(
  stack: HistoryStack<T>,
  next: T,
  maxLength = 30
): HistoryStack<T> {
  const past = [...stack.past, stack.present];
  if (past.length > maxLength) {
    past.shift();
  }
  return {
    past,
    present: next,
    future: [],
  };
}

export function undoHistoryState<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

export function redoHistoryState<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: stack.future.slice(1),
  };
}

/**
 * Extracts tabular CSV rows from extracted PDF page text lines
 */
export function extractCsvFromPages(pageTexts: PageTextData[]): string {
  const rows: string[] = ['Page,Column 1,Column 2,Column 3,Column 4'];

  const escapeCsv = (val: string) => {
    if (/[",\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  for (const p of pageTexts) {
    const lines = p.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of lines) {
      const cells = line.split(/\s{2,}|\t|\s\|\s/).map((c) => c.trim()).filter(Boolean);
      const cols = [
        String(p.page),
        cells[0] ?? '',
        cells[1] ?? '',
        cells[2] ?? '',
        cells.slice(3).join(' '),
      ];
      rows.push(cols.map(escapeCsv).join(','));
    }
  }

  return rows.join('\n');
}

export function convertPagesToMarkdown(pageTexts: PageTextData[], docTitle: string): string {
  const parts: string[] = [`# ${docTitle.replace(/\.pdf$/i, '')}`, ''];
  for (const p of pageTexts) {
    parts.push(`## Page ${p.page}`, '');
    parts.push(p.text.trim() || '_No selectable text found on this page (possibly scanned image)._');
    parts.push('');
  }
  return parts.join('\n');
}

export function convertPagesToHtml(pageTexts: PageTextData[], docTitle: string): string {
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const sections = pageTexts
    .map(
      (p) =>
        `  <section data-page="${p.page}">\n    <h2>Page ${p.page}</h2>\n    <p>${escapeHtml(
          p.text.trim() || 'No selectable text on this page.'
        ).replace(/\n/g, '<br/>')}</p>\n  </section>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;line-height:1.6;color:#0f172a;padding:0 1rem;}section{margin-bottom:2rem;border-bottom:1px solid #e2e8f0;padding-bottom:1.5rem;}</style>
</head>
<body>
  <h1>${escapeHtml(docTitle.replace(/\.pdf$/i, ''))}</h1>
${sections}
</body>
</html>`;
}

export function buildVCardQrPayload(
  fullName: string,
  organization: string,
  phone: string,
  email: string
): string {
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${fullName.trim()}`,
    organization.trim() ? `ORG:${organization.trim()}` : '',
    phone.trim() ? `TEL:${phone.trim()}` : '',
    email.trim() ? `EMAIL:${email.trim()}` : '',
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\n');
}

export function hexToRgbNormalized(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}
