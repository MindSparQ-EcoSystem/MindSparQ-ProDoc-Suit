export type StudioModule = 'read' | 'edit' | 'organize' | 'forms' | 'convert' | 'protect' | 'ai';

export type SidebarTab = 'pages' | 'search' | 'bookmarks' | 'comments' | 'properties';

export type ViewLayout = 'single' | 'continuous' | 'facing';

export type ReadingSurface = 'normal' | 'sepia' | 'night';

export type EditorTool =
  | 'select'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'pen'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'note'
  | 'stamp'
  | 'image'
  | 'signature'
  | 'qr'
  | 'redact'
  | 'whiteout'
  | 'form-text'
  | 'form-checkbox'
  | 'form-date';

export type StampPresetName =
  | 'APPROVED'
  | 'PAID'
  | 'DRAFT'
  | 'CONFIDENTIAL'
  | 'REVIEWED'
  | 'REJECTED'
  | 'FINAL'
  | 'COPY';

export interface StampPreset {
  id: string;
  label: string;
  color: string;
  custom?: boolean;
}

export interface Point {
  x: number; // normalized 0..1 relative to page width
  y: number; // normalized 0..1 relative to page height
}

export interface PdfAnnotation {
  id: string;
  type:
    | 'text'
    | 'highlight'
    | 'underline'
    | 'strikethrough'
    | 'pen'
    | 'rect'
    | 'ellipse'
    | 'line'
    | 'arrow'
    | 'note'
    | 'stamp'
    | 'image'
    | 'signature'
    | 'qr'
    | 'redact'
    | 'whiteout'
    | 'form-field';
  page: number; // 1-indexed
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  color: string;
  opacity: number;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  fontFamily?: 'sans' | 'serif' | 'mono';
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  points?: Point[]; // for pen drawings
  imageDataUrl?: string; // for image, signature, qr
  rotation?: number;
  author: string;
  createdAt: string;
  // Form field properties
  fieldType?: 'text' | 'checkbox' | 'date';
  fieldName?: string;
  fieldValue?: string;
  fieldChecked?: boolean;
  fieldRequired?: boolean;
  // Stamp specific
  stampLabel?: string;
  // Signature specific
  signerDate?: string;
}

export interface PdfBookmark {
  id: string;
  title: string;
  page: number;
  createdAt: string;
}

export interface AcroFormFieldInfo {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'unknown';
  value: string;
  checked?: boolean;
  options?: string[];
  required?: boolean;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
}

export interface PageTextData {
  page: number;
  text: string;
  wordCount: number;
  isLikelyScanned: boolean;
}

export interface SearchMatch {
  id: string;
  page: number;
  indexInPage: number;
  matchText: string;
  snippetBefore: string;
  snippetAfter: string;
}

export interface SignaturePreset {
  id: string;
  label: string;
  dataUrl: string;
  kind: 'drawn' | 'typed' | 'uploaded';
  isInitials?: boolean;
  createdAt: string;
}

export interface RecentFileRecord {
  id: string;
  name: string;
  pageCount: number;
  sizeBytes: number;
  lastOpenedAt: string;
  pinned: boolean;
}

export interface DocumentSnapshot {
  bytes: Uint8Array;
  annotations: PdfAnnotation[];
  formValues: Record<string, string | boolean>;
}

export interface PdfDocumentTab {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  sizeBytes: number;
  currentPage: number;
  rotation: number; // global view rotation in degrees
  zoom: number; // 0.25 .. 3.0
  pinned: boolean;
  dirty: boolean;
  annotations: PdfAnnotation[];
  bookmarks: PdfBookmark[];
  metadata: PdfMetadataInfo;
  acroFields: AcroFormFieldInfo[];
  formValues: Record<string, string | boolean>;
  pageTexts: PageTextData[];
  pageDimensions: { width: number; height: number }[];
  historyPast: DocumentSnapshot[];
  historyFuture: DocumentSnapshot[];
  passwordProtected?: boolean;
  error?: string;
}

export type CompressionPreset = 'low' | 'balanced' | 'high' | 'maximum';

export interface DiffLine {
  type: 'equal' | 'added' | 'removed';
  text: string;
  lineNumberA?: number;
  lineNumberB?: number;
}
