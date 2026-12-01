import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  PageSizes,
} from 'pdf-lib';
import type {
  AcroFormFieldInfo,
  PdfAnnotation,
  PdfMetadataInfo,
} from '../types/pdf';
import { hexToRgbNormalized, normalizeRotation } from '../utils/pdfLogic';

export type StandardPageSizeKey = 'A4' | 'Letter' | 'Legal' | 'A3';

const PAGE_SIZES: Record<StandardPageSizeKey, [number, number]> = {
  A4: PageSizes.A4,
  Letter: PageSizes.Letter,
  Legal: PageSizes.Legal,
  A3: PageSizes.A3,
};

function sanitizeWinAnsi(text: string): string {
  // Replace non-WinAnsi characters safely when embedding with StandardFonts
  return text.replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?');
}

function hasNonWinAnsi(text: string): boolean {
  return /[^\x20-\x7E\xA0-\xFF\n]/.test(text);
}

/**
 * Generates a realistic 4-page small-business Master Service Agreement PDF
 * with real AcroForm interactive fields for immediate testing and workflow use.
 */
export async function createSampleServiceAgreementPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Q4 2026 Small Business Master Service Agreement');
  doc.setAuthor('Meridian Operations Advisory');
  doc.setSubject('Commercial Services & Payment Schedule');
  doc.setKeywords(['contract', 'service agreement', 'small business', 'invoice']);
  doc.setCreator('PDF Studio');
  doc.setProducer('PDF Studio Local Engine');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);
  const form = doc.getForm();

  const crimson = rgb(0.78, 0.2, 0.17);
  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate600 = rgb(0.35, 0.4, 0.48);
  const borderGray = rgb(0.84, 0.87, 0.91);
  const softFill = rgb(0.96, 0.97, 0.98);

  // Page 1 — Cover & Client Intake Form Fields
  const p1 = doc.addPage(PageSizes.A4);
  const { width, height } = p1.getSize();

  p1.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: crimson });
  p1.drawText('MERIDIAN OPERATIONS ADVISORY', {
    x: 52,
    y: height - 56,
    size: 10,
    font: fontBold,
    color: crimson,
  });
  p1.drawText('Document Ref: MSA-2026-Q4', {
    x: width - 190,
    y: height - 56,
    size: 9,
    font: fontMono,
    color: slate600,
  });

  p1.drawText('Master Service Agreement', {
    x: 52,
    y: height - 102,
    size: 24,
    font: fontBold,
    color: slate900,
  });
  p1.drawText('Prepared for Small Business & Entrepreneurial Retainer Engagements', {
    x: 52,
    y: height - 126,
    size: 11,
    font: fontRegular,
    color: slate600,
  });

  p1.drawLine({
    start: { x: 52, y: height - 144 },
    end: { x: width - 52, y: height - 144 },
    thickness: 1,
    color: borderGray,
  });

  p1.drawText('1. Contracting Parties & Engagement Details', {
    x: 52,
    y: height - 178,
    size: 13,
    font: fontBold,
    color: slate900,
  });
  p1.drawText(
    'This Master Service Agreement ("Agreement") governs advisory, bookkeeping automation, and',
    { x: 52, y: height - 200, size: 10.5, font: fontRegular, color: slate900 }
  );
  p1.drawText(
    'operational compliance services rendered to the Client identified below. Complete the interactive',
    { x: 52, y: height - 216, size: 10.5, font: fontRegular, color: slate900 }
  );
  p1.drawText(
    'fields prior to signing on Page 4.',
    { x: 52, y: height - 232, size: 10.5, font: fontRegular, color: slate900 }
  );

  // Interactive AcroForm Box
  p1.drawRectangle({
    x: 52,
    y: height - 472,
    width: width - 104,
    height: 215,
    color: softFill,
    borderColor: borderGray,
    borderWidth: 1,
  });

  p1.drawText('Client Legal Name', { x: 68, y: height - 282, size: 9.5, font: fontBold, color: slate600 });
  const clientNameField = form.createTextField('client_legal_name');
  clientNameField.setText('Himalayan Craft Roasters Pvt. Ltd.');
  clientNameField.addToPage(p1, { x: 68, y: height - 314, width: 220, height: 24 });

  p1.drawText('Authorized Representative', { x: 308, y: height - 282, size: 9.5, font: fontBold, color: slate600 });
  const repField = form.createTextField('authorized_representative');
  repField.setText('Aarav Shrestha');
  repField.addToPage(p1, { x: 308, y: height - 314, width: 218, height: 24 });

  p1.drawText('Billing Email Address', { x: 68, y: height - 342, size: 9.5, font: fontBold, color: slate600 });
  const emailField = form.createTextField('billing_email');
  emailField.setText('finance@himalayancraft.example');
  emailField.addToPage(p1, { x: 68, y: height - 374, width: 220, height: 24 });

  p1.drawText('Service Tier', { x: 308, y: height - 342, size: 9.5, font: fontBold, color: slate600 });
  const tierDropdown = form.createDropdown('service_tier');
  tierDropdown.addOptions(['Starter Advisory ($1,200/mo)', 'Growth Operations ($2,800/mo)', 'Executive Retainer ($4,500/mo)']);
  tierDropdown.select('Growth Operations ($2,800/mo)');
  tierDropdown.addToPage(p1, { x: 308, y: height - 374, width: 218, height: 24 });

  p1.drawText('Effective Date', { x: 68, y: height - 402, size: 9.5, font: fontBold, color: slate600 });
  const dateField = form.createTextField('effective_date');
  dateField.setText('2026-12-01');
  dateField.addToPage(p1, { x: 68, y: height - 434, width: 150, height: 24 });

  const agreeCheckbox = form.createCheckBox('accept_terms');
  agreeCheckbox.check();
  agreeCheckbox.addToPage(p1, { x: 248, y: height - 430, width: 16, height: 16 });
  p1.drawText('Client confirms authority to execute this Agreement', {
    x: 272,
    y: height - 426,
    size: 9.5,
    font: fontRegular,
    color: slate900,
  });

  p1.drawText('2. Scope of Deliverables', {
    x: 52,
    y: height - 518,
    size: 13,
    font: fontBold,
    color: slate900,
  });
  const deliverables = [
    '- Monthly financial close reconciliation and cash-flow forecast report.',
    '- Vendor contract compliance audit and quarterly tax preparation package.',
    '- Offline document archiving workflow with versioned PDF audit trail.',
    '- Dedicated 48-hour SLA on payroll and procurement policy inquiries.',
  ];
  deliverables.forEach((line, idx) => {
    p1.drawText(line, {
      x: 62,
      y: height - 544 - idx * 20,
      size: 10.5,
      font: fontRegular,
      color: slate900,
    });
  });

  p1.drawText('Page 1 of 4  |  Meridian Operations Advisory', {
    x: 52,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });

  // Page 2 — Payment Schedule & Fee Table
  const p2 = doc.addPage(PageSizes.A4);
  p2.drawText('3. Payment Schedule & Commercial Terms', {
    x: 52,
    y: height - 64,
    size: 15,
    font: fontBold,
    color: slate900,
  });
  p2.drawText(
    'Invoices are issued on the 1st business day of each month with Net 15 payment terms.',
    { x: 52, y: height - 88, size: 10.5, font: fontRegular, color: slate600 }
  );

  // Table header
  const tableTop = height - 132;
  p2.drawRectangle({ x: 52, y: tableTop - 26, width: width - 104, height: 26, color: slate900 });
  p2.drawText('Line Item', { x: 64, y: tableTop - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p2.drawText('Cadence', { x: 280, y: tableTop - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p2.drawText('Hours', { x: 375, y: tableTop - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p2.drawText('Amount (USD)', { x: 455, y: tableTop - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });

  const feeRows = [
    ['Core Bookkeeping & Close', 'Monthly', '16 hrs', '$1,600.00'],
    ['Vendor Contract Review', 'Monthly', '6 hrs', '$720.00'],
    ['Quarterly Tax Filing Support', 'Quarterly', '4 hrs', '$480.00'],
    ['Document Vault & Archiving', 'Included', 'Unlimited', '$0.00'],
  ];

  feeRows.forEach((row, idx) => {
    const y = tableTop - 26 - (idx + 1) * 30;
    if (idx % 2 === 1) {
      p2.drawRectangle({ x: 52, y, width: width - 104, height: 30, color: softFill });
    }
    p2.drawLine({ start: { x: 52, y }, end: { x: width - 52, y }, thickness: 0.5, color: borderGray });
    p2.drawText(row[0], { x: 64, y: y + 10, size: 10, font: fontRegular, color: slate900 });
    p2.drawText(row[1], { x: 280, y: y + 10, size: 10, font: fontRegular, color: slate600 });
    p2.drawText(row[2], { x: 375, y: y + 10, size: 10, font: fontMono, color: slate600 });
    p2.drawText(row[3], { x: 455, y: y + 10, size: 10, font: fontMono, color: slate900 });
  });

  const totalY = tableTop - 26 - feeRows.length * 30 - 34;
  p2.drawRectangle({ x: 52, y: totalY, width: width - 104, height: 32, color: rgb(0.98, 0.94, 0.94) });
  p2.drawText('Total Monthly Retainer', { x: 64, y: totalY + 11, size: 10.5, font: fontBold, color: slate900 });
  p2.drawText('$2,800.00', { x: 455, y: totalY + 11, size: 11, font: fontBold, color: crimson });

  p2.drawText('4. Payment Methods & Late Fees', {
    x: 52,
    y: totalY - 46,
    size: 13,
    font: fontBold,
    color: slate900,
  });
  const paymentNotes = [
    'All payments shall be remitted via ACH transfer, domestic wire, or approved business card.',
    'Balances overdue beyond thirty (30) calendar days accrue a 1.5% monthly administrative charge.',
    'Disputed line items must be communicated in writing within ten (10) business days of receipt.',
    'Annual pricing reviews occur sixty (60) days prior to renewal with mutual written consent.',
  ];
  paymentNotes.forEach((line, idx) => {
    p2.drawText(line, { x: 52, y: totalY - 72 - idx * 20, size: 10.5, font: fontRegular, color: slate900 });
  });

  p2.drawText('Page 2 of 4  |  Meridian Operations Advisory', {
    x: 52,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });

  // Page 3 — Confidentiality, Security & Data Privacy
  const p3 = doc.addPage(PageSizes.A4);
  p3.drawText('5. Confidentiality & Local Data Handling', {
    x: 52,
    y: height - 64,
    size: 15,
    font: fontBold,
    color: slate900,
  });
  const privacyParagraphs = [
    'Both parties agree to protect all financial records, tax identification numbers, payroll ledgers,',
    'and client contracts disclosed during the engagement using strict local-first storage controls.',
    '',
    'Sensitive records prepared for external auditors must have personal banking credentials',
    'permanently redacted prior to transmission. Visual black overlays without underlying text',
    'removal do not satisfy the redaction requirements of this Agreement.',
    '',
    '6. Term & Termination',
    'This Agreement remains effective for twelve (12) months from the Effective Date and renews',
    'automatically on a quarterly basis unless either party provides thirty (30) days written notice.',
    '',
    'Upon termination, Meridian Operations Advisory will export all client working papers in open',
    'PDF, CSV, and Markdown formats within five (5) business days at zero additional exit fee.',
  ];
  privacyParagraphs.forEach((line, idx) => {
    const isHeading = line.startsWith('6.');
    p3.drawText(line, {
      x: 52,
      y: height - 102 - idx * 20,
      size: isHeading ? 13 : 10.5,
      font: isHeading ? fontBold : fontRegular,
      color: slate900,
    });
  });

  p3.drawText('Page 3 of 4  |  Meridian Operations Advisory', {
    x: 52,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });

  // Page 4 — Execution & Signature Block
  const p4 = doc.addPage(PageSizes.A4);
  p4.drawText('7. Execution & Authorized Signatures', {
    x: 52,
    y: height - 64,
    size: 15,
    font: fontBold,
    color: slate900,
  });
  p4.drawText(
    'IN WITNESS WHEREOF, the parties have executed this Master Service Agreement by their duly',
    { x: 52, y: height - 92, size: 10.5, font: fontRegular, color: slate900 }
  );
  p4.drawText(
    'authorized officers as of the Effective Date listed on Page 1.',
    { x: 52, y: height - 108, size: 10.5, font: fontRegular, color: slate900 }
  );

  // Two signature boxes
  p4.drawRectangle({
    x: 52,
    y: height - 300,
    width: 230,
    height: 140,
    borderColor: borderGray,
    borderWidth: 1,
    color: softFill,
  });
  p4.drawText('FOR CLIENT', { x: 66, y: height - 182, size: 9, font: fontBold, color: slate600 });
  p4.drawLine({ start: { x: 66, y: height - 256 }, end: { x: 266, y: height - 256 }, thickness: 1, color: slate600 });
  p4.drawText('Place Authorized Signature Above', { x: 66, y: height - 274, size: 8.5, font: fontRegular, color: slate600 });

  p4.drawRectangle({
    x: 312,
    y: height - 300,
    width: 230,
    height: 140,
    borderColor: borderGray,
    borderWidth: 1,
    color: softFill,
  });
  p4.drawText('FOR MERIDIAN OPERATIONS', { x: 326, y: height - 182, size: 9, font: fontBold, color: slate600 });
  p4.drawText('S. K. Adhikari', { x: 332, y: height - 238, size: 16, font: fontBold, color: slate900 });
  p4.drawLine({ start: { x: 326, y: height - 256 }, end: { x: 526, y: height - 256 }, thickness: 1, color: slate600 });
  p4.drawText('Managing Partner  |  2026-11-30', { x: 326, y: height - 274, size: 8.5, font: fontRegular, color: slate600 });

  p4.drawText('Page 4 of 4  |  Meridian Operations Advisory', {
    x: 52,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });

  return doc.save();
}

/**
 * Generates a realistic 2-page small business Invoice PDF for multi-tab workflows and comparison.
 */
export async function createSampleInvoicePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Invoice INV-2048 — Himalayan Craft Roasters');
  doc.setAuthor('Meridian Operations Advisory');
  doc.setSubject('Monthly Retainer Invoice');
  doc.setKeywords(['invoice', 'billing', 'retainer', 'payment']);
  doc.setCreator('PDF Studio');
  doc.setProducer('PDF Studio Local Engine');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  const crimson = rgb(0.78, 0.2, 0.17);
  const slate900 = rgb(0.06, 0.09, 0.16);
  const slate600 = rgb(0.35, 0.4, 0.48);
  const borderGray = rgb(0.84, 0.87, 0.91);
  const softFill = rgb(0.96, 0.97, 0.98);

  const p1 = doc.addPage(PageSizes.A4);
  const { width, height } = p1.getSize();

  p1.drawText('INVOICE', { x: 52, y: height - 74, size: 26, font: fontBold, color: slate900 });
  p1.drawText('#INV-2048', { x: 52, y: height - 98, size: 12, font: fontMono, color: crimson });

  p1.drawText('Meridian Operations Advisory', { x: width - 230, y: height - 64, size: 11, font: fontBold, color: slate900 });
  p1.drawText('420 Market Street, Suite 800', { x: width - 230, y: height - 80, size: 9.5, font: fontRegular, color: slate600 });
  p1.drawText('billing@meridianops.example', { x: width - 230, y: height - 95, size: 9.5, font: fontRegular, color: slate600 });

  p1.drawLine({ start: { x: 52, y: height - 122 }, end: { x: width - 52, y: height - 122 }, thickness: 1, color: borderGray });

  p1.drawText('Bill To:', { x: 52, y: height - 150, size: 9.5, font: fontBold, color: slate600 });
  p1.drawText('Himalayan Craft Roasters Pvt. Ltd.', { x: 52, y: height - 168, size: 11, font: fontBold, color: slate900 });
  p1.drawText('Attn: Aarav Shrestha, Finance Desk', { x: 52, y: height - 184, size: 10, font: fontRegular, color: slate600 });

  p1.drawText('Issue Date: 2026-12-01', { x: width - 230, y: height - 150, size: 10, font: fontMono, color: slate900 });
  p1.drawText('Due Date:   2026-12-16', { x: width - 230, y: height - 168, size: 10, font: fontMono, color: crimson });
  p1.drawText('Terms:      Net 15', { x: width - 230, y: height - 186, size: 10, font: fontMono, color: slate600 });

  const tableY = height - 235;
  p1.drawRectangle({ x: 52, y: tableY - 26, width: width - 104, height: 26, color: slate900 });
  p1.drawText('Description', { x: 64, y: tableY - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p1.drawText('Qty', { x: 335, y: tableY - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p1.drawText('Rate', { x: 390, y: tableY - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });
  p1.drawText('Line Total', { x: 465, y: tableY - 17, size: 9.5, font: fontBold, color: rgb(1, 1, 1) });

  const items = [
    ['Core Bookkeeping & Monthly Close (Nov 2026)', '16', '$100.00', '$1,600.00'],
    ['Vendor Contract Compliance Review', '6', '$120.00', '$720.00'],
    ['Quarterly Tax Filing Prep (Q4 Allocation)', '4', '$120.00', '$480.00'],
    ['Express Payroll Policy Audit', '2', '$140.00', '$280.00'],
  ];

  items.forEach((row, idx) => {
    const y = tableY - 26 - (idx + 1) * 32;
    if (idx % 2 === 1) {
      p1.drawRectangle({ x: 52, y, width: width - 104, height: 32, color: softFill });
    }
    p1.drawLine({ start: { x: 52, y }, end: { x: width - 52, y }, thickness: 0.5, color: borderGray });
    p1.drawText(row[0], { x: 64, y: y + 11, size: 9.5, font: fontRegular, color: slate900 });
    p1.drawText(row[1], { x: 335, y: y + 11, size: 9.5, font: fontMono, color: slate600 });
    p1.drawText(row[2], { x: 390, y: y + 11, size: 9.5, font: fontMono, color: slate600 });
    p1.drawText(row[3], { x: 465, y: y + 11, size: 9.5, font: fontMono, color: slate900 });
  });

  const sumY = tableY - 26 - items.length * 32 - 58;
  p1.drawText('Subtotal:', { x: 380, y: sumY + 34, size: 10, font: fontRegular, color: slate600 });
  p1.drawText('$3,080.00', { x: 465, y: sumY + 34, size: 10, font: fontMono, color: slate900 });
  p1.drawText('Retainer Credit:', { x: 380, y: sumY + 16, size: 10, font: fontRegular, color: slate600 });
  p1.drawText('-$280.00', { x: 465, y: sumY + 16, size: 10, font: fontMono, color: slate600 });
  p1.drawLine({ start: { x: 375, y: sumY + 8 }, end: { x: width - 52, y: sumY + 8 }, thickness: 1, color: borderGray });
  p1.drawText('Balance Due:', { x: 380, y: sumY - 12, size: 11, font: fontBold, color: slate900 });
  p1.drawText('$2,800.00', { x: 465, y: sumY - 12, size: 11, font: fontBold, color: crimson });

  // Page 2 — Remittance Instructions
  const p2 = doc.addPage(PageSizes.A4);
  p2.drawText('Remittance & Payment Instructions', {
    x: 52,
    y: height - 72,
    size: 16,
    font: fontBold,
    color: slate900,
  });
  const bankLines = [
    'Please reference Invoice #INV-2048 on all electronic bank transfers.',
    '',
    'Beneficiary: Meridian Operations Advisory LLC',
    'Bank Name:   First Commercial Business Bank',
    'Routing No:  021000021',
    'Account No:  8840-2910-4412 (Redact before public sharing)',
    '',
    'For billing adjustments or W-9 requests, contact billing@meridianops.example.',
  ];
  bankLines.forEach((line, idx) => {
    p2.drawText(line, {
      x: 52,
      y: height - 110 - idx * 22,
      size: 10.5,
      font: line.includes(':') ? fontMono : fontRegular,
      color: slate900,
    });
  });

  return doc.save();
}

export async function createBlankPdf(sizeKey: StandardPageSizeKey = 'A4'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Untitled Document');
  doc.setCreator('PDF Studio');
  doc.addPage(PAGE_SIZES[sizeKey]);
  return doc.save();
}

export async function readPdfMetadata(bytes: Uint8Array): Promise<{
  metadata: PdfMetadataInfo;
  pageCount: number;
  pageDimensions: { width: number; height: number }[];
  acroFields: AcroFormFieldInfo[];
}> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  const pageDimensions = pages.map((p) => {
    const { width, height } = p.getSize();
    return { width: Math.round(width), height: Math.round(height) };
  });

  const metadata: PdfMetadataInfo = {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    creationDate: doc.getCreationDate()?.toISOString().slice(0, 10) ?? '',
    modificationDate: doc.getModificationDate()?.toISOString().slice(0, 10) ?? '',
  };

  const acroFields: AcroFormFieldInfo[] = [];
  try {
    const form = doc.getForm();
    const fields = form.getFields();
    for (const f of fields) {
      const name = f.getName();
      if (f instanceof PDFTextField) {
        acroFields.push({
          name,
          type: 'text',
          value: f.getText() ?? '',
        });
      } else if (f instanceof PDFCheckBox) {
        acroFields.push({
          name,
          type: 'checkbox',
          value: f.isChecked() ? 'Yes' : 'No',
          checked: f.isChecked(),
        });
      } else if (f instanceof PDFDropdown) {
        acroFields.push({
          name,
          type: 'dropdown',
          value: f.getSelected()[0] ?? '',
          options: f.getOptions(),
        });
      } else if (f instanceof PDFRadioGroup) {
        acroFields.push({
          name,
          type: 'radio',
          value: f.getSelected() ?? '',
          options: f.getOptions(),
        });
      }
    }
  } catch {
    // Document may not contain an AcroForm dictionary
  }

  return {
    metadata,
    pageCount: pages.length,
    pageDimensions,
    acroFields,
  };
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  metadata: Partial<PdfMetadataInfo>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (metadata.title !== undefined) doc.setTitle(metadata.title);
  if (metadata.author !== undefined) doc.setAuthor(metadata.author);
  if (metadata.subject !== undefined) doc.setSubject(metadata.subject);
  if (metadata.keywords !== undefined) {
    const kw = metadata.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    doc.setKeywords(kw);
  }
  if (metadata.creator !== undefined) doc.setCreator(metadata.creator);
  if (metadata.producer !== undefined) doc.setProducer(metadata.producer);
  doc.setModificationDate(new Date());
  return doc.save();
}

export async function stripPdfMetadata(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
  return doc.save();
}

export async function mergePdfBuffers(buffers: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setCreator('PDF Studio');

  for (const buf of buffers) {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    copied.forEach((p) => merged.addPage(p));
  }

  return merged.save();
}

export async function extractPagesFromPdf(
  bytes: Uint8Array,
  oneBasedPages: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  out.setCreator('PDF Studio');
  const zeroBased = oneBasedPages
    .map((p) => p - 1)
    .filter((idx) => idx >= 0 && idx < src.getPageCount());
  const copied = await out.copyPages(src, zeroBased);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function rotatePagesInPdf(
  bytes: Uint8Array,
  oneBasedPages: number[],
  deltaDegrees: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageSet = new Set(oneBasedPages);
  doc.getPages().forEach((page, idx) => {
    if (pageSet.has(idx + 1)) {
      const current = page.getRotation().angle;
      page.setRotation(degrees(normalizeRotation(current + deltaDegrees)));
    }
  });
  return doc.save();
}

export async function deletePagesFromPdf(
  bytes: Uint8Array,
  oneBasedPages: number[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  const deleteSet = new Set(oneBasedPages);
  const keepIndices = Array.from({ length: total }, (_, i) => i).filter(
    (idx) => !deleteSet.has(idx + 1)
  );
  if (keepIndices.length === 0) {
    throw new Error('Cannot delete all pages from a document.');
  }
  const out = await PDFDocument.create();
  const copied = await out.copyPages(doc, keepIndices);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function duplicatePageInPdf(
  bytes: Uint8Array,
  oneBasedPage: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const idx = oneBasedPage - 1;
  if (idx < 0 || idx >= doc.getPageCount()) return bytes;
  const [copy] = await doc.copyPages(doc, [idx]);
  doc.insertPage(idx + 1, copy);
  return doc.save();
}

export async function insertBlankPageInPdf(
  bytes: Uint8Array,
  insertAfterOneBased: number,
  sizeKey: StandardPageSizeKey = 'A4'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const index = Math.max(0, Math.min(doc.getPageCount(), insertAfterOneBased));
  doc.insertPage(index, PAGE_SIZES[sizeKey]);
  return doc.save();
}

export async function reorderPagesInPdf(
  bytes: Uint8Array,
  newZeroBasedOrder: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, newZeroBasedOrder);
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function resizePagesInPdf(
  bytes: Uint8Array,
  oneBasedPages: number[],
  sizeKey: StandardPageSizeKey
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const [targetW, targetH] = PAGE_SIZES[sizeKey];
  const pageSet = new Set(oneBasedPages);
  doc.getPages().forEach((page, idx) => {
    if (!pageSet.has(idx + 1)) return;
    const { width, height } = page.getSize();
    const scaleX = targetW / width;
    const scaleY = targetH / height;
    const scale = Math.min(scaleX, scaleY);
    page.setSize(targetW, targetH);
    page.scaleContent(scale, scale);
  });
  return doc.save();
}

export async function cropPagesMarginInPdf(
  bytes: Uint8Array,
  oneBasedPages: number[],
  marginPt: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageSet = new Set(oneBasedPages);
  const safeMargin = Math.max(0, Math.min(180, marginPt));
  doc.getPages().forEach((page, idx) => {
    if (!pageSet.has(idx + 1)) return;
    const { width, height } = page.getSize();
    const newW = Math.max(120, width - safeMargin * 2);
    const newH = Math.max(120, height - safeMargin * 2);
    page.setCropBox(safeMargin, safeMargin, newW, newH);
  });
  return doc.save();
}

export interface WatermarkOptions {
  text: string;
  opacity: number; // 0.05 .. 0.8
  fontSize: number;
  rotation: number;
  color: string;
  pages: number[]; // 1-indexed
}

export async function applyWatermarkToPdf(
  bytes: Uint8Array,
  options: WatermarkOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const { r, g, b } = hexToRgbNormalized(options.color);
  const pageSet = new Set(options.pages);
  const safeText = sanitizeWinAnsi(options.text.trim() || 'CONFIDENTIAL');

  doc.getPages().forEach((page, idx) => {
    if (!pageSet.has(idx + 1)) return;
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(safeText, options.fontSize);
    page.drawText(safeText, {
      x: Math.max(24, width / 2 - textWidth / 2.2),
      y: height / 2 - options.fontSize / 2,
      size: options.fontSize,
      font,
      color: rgb(r, g, b),
      opacity: options.opacity,
      rotate: degrees(options.rotation),
    });
  });

  return doc.save();
}

export interface HeaderFooterOptions {
  headerText?: string;
  footerText?: string;
  includePageNumbers?: boolean;
  batesPrefix?: string;
  startNumber?: number;
  pages: number[];
}

export async function applyHeaderFooterAndNumbering(
  bytes: Uint8Array,
  options: HeaderFooterOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontMono = await doc.embedFont(StandardFonts.Courier);
  const pageSet = new Set(options.pages);
  const total = doc.getPageCount();
  const start = options.startNumber ?? 1;

  doc.getPages().forEach((page, idx) => {
    const pageNum = idx + 1;
    if (!pageSet.has(pageNum)) return;
    const { width, height } = page.getSize();
    const color = rgb(0.32, 0.36, 0.42);

    if (options.headerText?.trim()) {
      page.drawText(sanitizeWinAnsi(options.headerText.trim()), {
        x: 42,
        y: height - 24,
        size: 8.5,
        font,
        color,
      });
    }

    if (options.footerText?.trim()) {
      page.drawText(sanitizeWinAnsi(options.footerText.trim()), {
        x: 42,
        y: 18,
        size: 8.5,
        font,
        color,
      });
    }

    if (options.batesPrefix?.trim()) {
      const batesNum = String(start + idx).padStart(6, '0');
      const label = `${sanitizeWinAnsi(options.batesPrefix.trim())}-${batesNum}`;
      const w = fontMono.widthOfTextAtSize(label, 8.5);
      page.drawText(label, {
        x: width - w - 42,
        y: height - 24,
        size: 8.5,
        font: fontMono,
        color: rgb(0.75, 0.2, 0.17),
      });
    }

    if (options.includePageNumbers) {
      const label = `Page ${start + idx} of ${total + start - 1}`;
      const w = font.widthOfTextAtSize(label, 8.5);
      page.drawText(label, {
        x: width - w - 42,
        y: 18,
        size: 8.5,
        font,
        color,
      });
    }
  });

  return doc.save();
}

export async function saveAcroFormValues(
  bytes: Uint8Array,
  values: Record<string, string | boolean>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  try {
    const form = doc.getForm();
    for (const [name, val] of Object.entries(values)) {
      try {
        const field = form.getField(name);
        if (field instanceof PDFTextField && typeof val === 'string') {
          field.setText(sanitizeWinAnsi(val));
        } else if (field instanceof PDFCheckBox && typeof val === 'boolean') {
          if (val) field.check();
          else field.uncheck();
        } else if (field instanceof PDFDropdown && typeof val === 'string' && val) {
          field.select(val);
        } else if (field instanceof PDFRadioGroup && typeof val === 'string' && val) {
          field.select(val);
        }
      } catch {
        // Ignore missing field name
      }
    }
  } catch {
    // Document has no AcroForm
  }
  return doc.save();
}

export async function imagesToPdf(
  images: { dataUrl: string; name: string }[],
  options: {
    pageSize: StandardPageSizeKey | 'Fit';
    orientation: 'portrait' | 'landscape';
    marginPt: number;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setCreator('PDF Studio');
  doc.setTitle(images[0]?.name ? `${images[0].name} (Converted)` : 'Images to PDF');

  for (const img of images) {
    const base64 = img.dataUrl.split(',')[1];
    if (!base64) continue;
    const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const isPng = img.dataUrl.startsWith('data:image/png');
    const embedded = isPng ? await doc.embedPng(raw) : await doc.embedJpg(raw);

    let pageW: number;
    let pageH: number;
    if (options.pageSize === 'Fit') {
      pageW = embedded.width + options.marginPt * 2;
      pageH = embedded.height + options.marginPt * 2;
    } else {
      const [baseW, baseH] = PAGE_SIZES[options.pageSize];
      pageW = options.orientation === 'landscape' ? baseH : baseW;
      pageH = options.orientation === 'landscape' ? baseW : baseH;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(20, pageW - options.marginPt * 2);
    const availH = Math.max(20, pageH - options.marginPt * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return doc.save();
}

export async function textToPdf(
  content: string,
  title: string,
  pageSize: StandardPageSizeKey = 'A4'
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title || 'Document');
  doc.setCreator('PDF Studio');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [pageW, pageH] = PAGE_SIZES[pageSize];
  const margin = 52;
  const maxWidth = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let cursorY = pageH - margin;

  if (title.trim()) {
    page.drawText(sanitizeWinAnsi(title.trim()), {
      x: margin,
      y: cursorY,
      size: 18,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });
    cursorY -= 32;
  }

  const paragraphs = content.split(/\r?\n/);
  for (const para of paragraphs) {
    const clean = sanitizeWinAnsi(para);
    const isHeading = clean.startsWith('# ');
    const text = isHeading ? clean.slice(2) : clean;
    const font = isHeading ? fontBold : fontRegular;
    const size = isHeading ? 13.5 : 10.5;
    const lineHeight = isHeading ? 22 : 16;

    if (!text.trim()) {
      cursorY -= 10;
      continue;
    }

    const words = text.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        if (cursorY < margin + 20) {
          page = doc.addPage([pageW, pageH]);
          cursorY = pageH - margin;
        }
        page.drawText(line, { x: margin, y: cursorY, size, font, color: rgb(0.1, 0.13, 0.2) });
        cursorY -= lineHeight;
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) {
      if (cursorY < margin + 20) {
        page = doc.addPage([pageW, pageH]);
        cursorY = pageH - margin;
      }
      page.drawText(line, { x: margin, y: cursorY, size, font, color: rgb(0.1, 0.13, 0.2) });
      cursorY -= lineHeight;
    }
  }

  return doc.save();
}

/**
 * Renders Unicode (including Nepali Devanagari) text to PNG data URL in browser
 * so exported PDFs faithfully preserve multilingual scripts.
 */
function renderUnicodeTextToPng(
  text: string,
  fontSize: number,
  color: string,
  bold?: boolean,
  italic?: boolean
): { dataUrl: string; widthPx: number; heightPx: number } | null {
  if (typeof document === 'undefined') return null;
  const scale = 2;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fontSpec = `${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}${fontSize * scale}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
  ctx.font = fontSpec;
  const lines = text.split('\n');
  const maxW = Math.max(40, ...lines.map((l) => ctx.measureText(l).width));
  const lineH = fontSize * 1.35 * scale;
  canvas.width = Math.ceil(maxW + 16);
  canvas.height = Math.ceil(lines.length * lineH + 16);

  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 8, 8 + idx * lineH);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthPx: canvas.width / scale,
    heightPx: canvas.height / scale,
  };
}

/**
 * Bakes all annotations, stamps, signatures, images, QR codes, shapes,
 * drawings, and filled AcroForm values into genuine downloadable PDF bytes.
 */
export async function bakeDocumentForExport(
  bytes: Uint8Array,
  annotations: PdfAnnotation[],
  formValues: Record<string, string | boolean>
): Promise<Uint8Array> {
  const withFormBytes = await saveAcroFormValues(bytes, formValues);
  const doc = await PDFDocument.load(withFormBytes, { ignoreEncryption: true });
  const fontSans = await doc.embedFont(StandardFonts.Helvetica);
  const fontSansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontSansItalic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const fontSansBoldItalic = await doc.embedFont(StandardFonts.HelveticaBoldOblique);
  const fontSerif = await doc.embedFont(StandardFonts.TimesRoman);
  const fontSerifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const fontMono = await doc.embedFont(StandardFonts.Courier);
  const fontMonoBold = await doc.embedFont(StandardFonts.CourierBold);
  const form = doc.getForm();
  const pages = doc.getPages();

  for (const ann of annotations) {
    const page = pages[ann.page - 1];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = ann.x * width;
    const w = ann.width * width;
    const h = ann.height * height;
    // PDF origin is bottom-left; normalized y is top-down
    const yBottom = height - (ann.y + ann.height) * height;
    const { r, g, b } = hexToRgbNormalized(ann.color || '#0F172A');

    if (ann.type === 'text' && ann.text) {
      const size = ann.fontSize ?? 14;
      if (ann.backgroundColor) {
        const bg = hexToRgbNormalized(ann.backgroundColor);
        page.drawRectangle({
          x,
          y: yBottom,
          width: Math.max(w, 60),
          height: Math.max(h, size + 10),
          color: rgb(bg.r, bg.g, bg.b),
          opacity: ann.opacity,
        });
      }

      if (hasNonWinAnsi(ann.text)) {
        const rendered = renderUnicodeTextToPng(ann.text, size, ann.color, ann.bold, ann.italic);
        if (rendered) {
          const raw = Uint8Array.from(atob(rendered.dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
          const png = await doc.embedPng(raw);
          page.drawImage(png, {
            x,
            y: height - ann.y * height - rendered.heightPx,
            width: rendered.widthPx,
            height: rendered.heightPx,
            opacity: ann.opacity,
          });
          continue;
        }
      }

      const font =
        ann.fontFamily === 'serif'
          ? ann.bold
            ? fontSerifBold
            : ann.italic
              ? fontSerifItalic
              : fontSerif
          : ann.fontFamily === 'mono'
            ? ann.bold
              ? fontMonoBold
              : fontMono
            : ann.bold && ann.italic
              ? fontSansBoldItalic
              : ann.bold
                ? fontSansBold
                : ann.italic
                  ? fontSansItalic
                  : fontSans;

      const lines = sanitizeWinAnsi(ann.text).split('\n');
      const boxW = Math.max(w, 60);
      lines.forEach((line, idx) => {
        const lineW = font.widthOfTextAtSize(line, size);
        const alignedX =
          ann.align === 'center'
            ? x + Math.max(4, (boxW - lineW) / 2)
            : ann.align === 'right'
              ? x + Math.max(4, boxW - lineW - 4)
              : x + 4;
        page.drawText(line, {
          x: alignedX,
          y: height - ann.y * height - size - idx * (size * 1.3) - 2,
          size,
          font,
          color: rgb(r, g, b),
          opacity: ann.opacity,
          rotate: ann.rotation ? degrees(ann.rotation) : undefined,
        });
      });
    } else if (ann.type === 'whiteout') {
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        color: rgb(1, 1, 1),
        opacity: ann.opacity ?? 1,
      });
    } else if (ann.type === 'highlight') {
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        color: rgb(r, g, b),
        opacity: Math.min(ann.opacity, 0.35),
      });
    } else if (ann.type === 'underline') {
      page.drawLine({
        start: { x, y: yBottom + 2 },
        end: { x: x + w, y: yBottom + 2 },
        thickness: 2,
        color: rgb(r, g, b),
        opacity: ann.opacity,
      });
    } else if (ann.type === 'strikethrough') {
      page.drawLine({
        start: { x, y: yBottom + h / 2 },
        end: { x: x + w, y: yBottom + h / 2 },
        thickness: 2,
        color: rgb(r, g, b),
        opacity: ann.opacity,
      });
    } else if (ann.type === 'rect') {
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        borderColor: rgb(r, g, b),
        borderWidth: ann.strokeWidth ?? 2,
        opacity: ann.opacity,
      });
    } else if (ann.type === 'ellipse') {
      page.drawEllipse({
        x: x + w / 2,
        y: yBottom + h / 2,
        xScale: Math.max(4, w / 2),
        yScale: Math.max(4, h / 2),
        borderColor: rgb(r, g, b),
        borderWidth: ann.strokeWidth ?? 2,
        opacity: ann.opacity,
      });
    } else if (ann.type === 'line' || ann.type === 'arrow') {
      const startX = x;
      const startY = height - ann.y * height;
      const endX = x + w;
      const endY = yBottom;
      page.drawLine({
        start: { x: startX, y: startY },
        end: { x: endX, y: endY },
        thickness: ann.strokeWidth ?? 2,
        color: rgb(r, g, b),
        opacity: ann.opacity,
      });
    } else if (ann.type === 'pen' && ann.points && ann.points.length > 1) {
      for (let i = 1; i < ann.points.length; i++) {
        const prev = ann.points[i - 1];
        const curr = ann.points[i];
        page.drawLine({
          start: { x: prev.x * width, y: height - prev.y * height },
          end: { x: curr.x * width, y: height - curr.y * height },
          thickness: ann.strokeWidth ?? 2,
          color: rgb(r, g, b),
          opacity: ann.opacity,
        });
      }
    } else if (ann.type === 'stamp') {
      const label = sanitizeWinAnsi(ann.stampLabel || ann.text || 'APPROVED');
      page.drawRectangle({
        x,
        y: yBottom,
        width: w,
        height: h,
        borderColor: rgb(r, g, b),
        borderWidth: 2.5,
        opacity: ann.opacity,
      });
      const fontSize = Math.max(10, Math.min(20, h * 0.45));
      const tw = fontSansBold.widthOfTextAtSize(label, fontSize);
      page.drawText(label, {
        x: x + Math.max(6, (w - tw) / 2),
        y: yBottom + (h - fontSize) / 2 + 2,
        size: fontSize,
        font: fontSansBold,
        color: rgb(r, g, b),
        opacity: ann.opacity,
      });
    } else if (ann.type === 'note') {
      page.drawRectangle({
        x,
        y: yBottom,
        width: 22,
        height: 22,
        color: rgb(0.98, 0.85, 0.35),
        borderColor: rgb(0.75, 0.55, 0.08),
        borderWidth: 1,
      });
    } else if (
      (ann.type === 'image' || ann.type === 'signature' || ann.type === 'qr') &&
      ann.imageDataUrl
    ) {
      try {
        const base64 = ann.imageDataUrl.split(',')[1];
        if (base64) {
          const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          const embedded = ann.imageDataUrl.startsWith('data:image/png')
            ? await doc.embedPng(raw)
            : await doc.embedJpg(raw);
          page.drawImage(embedded, {
            x,
            y: yBottom,
            width: w,
            height: h,
            opacity: ann.opacity,
          });
        }
      } catch {
        // Skip invalid image data URL
      }
    } else if (ann.type === 'form-field' && ann.fieldName) {
      try {
        if (ann.fieldType === 'checkbox') {
          const cb = form.createCheckBox(`${ann.fieldName}_${ann.id.slice(-4)}`);
          if (ann.fieldChecked) cb.check();
          cb.addToPage(page, { x, y: yBottom, width: Math.min(w, 22), height: Math.min(h, 22) });
        } else {
          const tf = form.createTextField(`${ann.fieldName}_${ann.id.slice(-4)}`);
          if (ann.fieldValue) tf.setText(sanitizeWinAnsi(ann.fieldValue));
          tf.addToPage(page, { x, y: yBottom, width: Math.max(w, 80), height: Math.max(h, 20) });
        }
      } catch {
        // Fallback if field name collision
      }
    }
  }

  return doc.save();
}
