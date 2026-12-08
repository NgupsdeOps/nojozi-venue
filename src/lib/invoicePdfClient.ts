// Keep PDF generation self-contained so this client utility does not require
// an external PDF package at runtime.
class jsPDF {
  private readonly commands: string[] = [];
  private fillColor = '0 0 0';

  constructor(_options?: { unit?: string; format?: string }) {}
  private drawColor = '0 0 0';
  private fontStyle = 'normal';
  private fontSize = 12;
  private lineWidth = 0.2;

  private toPoints(mm: number): number {
    return (mm * 72) / 25.4;
  }

  setFillColor(r: number, g: number, b: number): void {
    this.fillColor = `${r / 255} ${g / 255} ${b / 255}`;
  }

  setDrawColor(r: number, g: number, b: number): void {
    this.drawColor = `${r / 255} ${g / 255} ${b / 255}`;
  }

  setTextColor(r: number, g: number, b: number): void {
    this.fillColor = `${r / 255} ${g / 255} ${b / 255}`;
  }

  setFont(_family: string, style = 'normal'): void {
    this.fontStyle = style;
  }

  setFontSize(size: number): void {
    this.fontSize = size;
  }

  setLineWidth(width: number): void {
    this.lineWidth = this.toPoints(width);
  }

  rect(x: number, y: number, width: number, height: number, style: 'F' | 'S'): void {
    const px = this.toPoints(x);
    const py = this.toPoints(297 - y - height);
    const pw = this.toPoints(width);
    const ph = this.toPoints(height);
    const color = style === 'F' ? this.fillColor : this.drawColor;
    this.commands.push(`${color} ${style === 'F' ? 'rg' : 'RG'} ${px} ${py} ${pw} ${ph} re ${style === 'F' ? 'f' : 'S'}`);
  }

  line(x1: number, y1: number, x2: number, y2: number): void {
    this.commands.push(
      `${this.drawColor} RG ${this.lineWidth} w ${this.toPoints(x1)} ${this.toPoints(297 - y1)} m ${this.toPoints(x2)} ${this.toPoints(297 - y2)} l S`
    );
  }

  text(value: string, x: number, y: number, options?: { align?: 'left' | 'right' | 'center' }): void {
    const safeText = value
      .replace(/[—–]/g, '-')
      .replace(/[^\x20-\x7E]/g, '?')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
    const size = this.toPoints(this.fontSize);
    const approximateWidth = safeText.length * size * 0.52;
    let px = this.toPoints(x);
    if (options?.align === 'right') px -= approximateWidth;
    if (options?.align === 'center') px -= approximateWidth / 2;
    const font = this.fontStyle === 'bold' ? 'F2' : 'F1';
    this.commands.push(
      `BT /${font} ${size} Tf ${this.fillColor} rg 1 0 0 1 ${px} ${this.toPoints(297 - y)} Tm (${safeText}) Tj ET`
    );
  }

  output(_type: 'datauristring'): string {
    const stream = this.commands.join('\n');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return `data:application/pdf;base64,${btoa(pdf)}`;
  }

  save(filename: string): void {
    const data = this.output('datauristring');
    const binary = atob(data.slice(data.indexOf(',') + 1));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}

export interface InvoicePdfData {
  bookingReference: string;
  issueDate: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventPackageLabel: string;
  eventDate: string;
  guestCount: number;
  cateringTitle: string;
  decorLabel: string;
  soundLabel: string;
  venueCost: number;
  cateringCost: number;
  decorCost: number;
  soundCost: number;
  extrasCost: number;
  estimatedTotal: number;
  depositDueNow?: number;
  damageDeposit?: number;
  totalUpfrontDue?: number;
  balanceDue?: number;
}

const DAMAGE_DEPOSIT = 300;

export function buildInvoicePdfDoc(data: InvoicePdfData): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const venueCost = Number(data.venueCost || 0);
  const cateringCost = Number(data.cateringCost || 0);
  const decorCost = Number(data.decorCost || 0);
  const soundCost = Number(data.soundCost || 0);
  const extrasCost = Number(data.extrasCost || 0);

  const itemizedSubtotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;

  // Always include R300 refundable damage deposit in Full Total Amount
  const fullTotalAmount =
    itemizedSubtotal > 0
      ? itemizedSubtotal + DAMAGE_DEPOSIT
      : Math.max(DAMAGE_DEPOSIT, Number(data.estimatedTotal || 0));

  const eventPortion = Math.max(0, fullTotalAmount - DAMAGE_DEPOSIT);
  const depositDueNow = Math.round(eventPortion * 0.5);
  const totalUpfrontDue = depositDueNow + DAMAGE_DEPOSIT;
  const balanceDue = eventPortion - depositDueNow;

  // Header Banner
  doc.setFillColor(26, 26, 26);
  doc.rect(0, 0, 210, 36, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('NOJOZI FOOD & SERVICES', 15, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(225, 200, 155);
  doc.text('18 Milner Drive, Kibler Park, Johannesburg South, 2091', 15, 23);
  doc.text('Tel / WhatsApp: 069 909 0089  |  Email: nojozirestaurant@gmail.com', 15, 29);

  // Invoice Meta
  doc.setTextColor(26, 26, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('BOOKING QUOTATION & INVOICE', 15, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Reference: ${data.bookingReference}`, 15, 55);
  doc.text(`Issue Date: ${data.issueDate}`, 15, 61);
  doc.text(`Event Date: ${data.eventDate || 'TBD'}`, 125, 55);
  doc.text(`Guests: ${data.guestCount || 1}`, 125, 61);

  // Client Details
  doc.setDrawColor(220, 210, 195);
  doc.line(15, 66, 195, 66);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('BILL TO:', 15, 73);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Client Name: ${data.clientName}`, 15, 79);
  doc.text(`Phone: ${data.clientPhone || '-'}`, 15, 85);
  doc.text(`Email: ${data.clientEmail || '-'}`, 15, 91);

  // Line Items Table Header
  let y = 102;
  doc.setFillColor(250, 246, 240);
  doc.rect(15, y - 5, 180, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(26, 26, 26);
  doc.text('DESCRIPTION', 18, y);
  doc.text('AMOUNT (ZAR)', 192, y, { align: 'right' });
  y += 8;

  const lines: { label: string; amount: number }[] = [];
  if (venueCost > 0 || itemizedSubtotal === 0) {
    lines.push({
      label: `Venue / Event Package — ${data.eventPackageLabel || 'Event Booking'}`,
      amount: venueCost > 0 ? venueCost : eventPortion,
    });
  }
  if (cateringCost > 0) {
    lines.push({
      label: `Catering — ${data.cateringTitle || 'Selected Menu'}`,
      amount: cateringCost,
    });
  }
  if (decorCost > 0) {
    lines.push({
      label: `Decor & Styling — ${data.decorLabel || 'Selected Theme'}`,
      amount: decorCost,
    });
  }
  if (soundCost > 0) {
    lines.push({
      label: `Sound / AV — ${data.soundLabel || 'Selected Package'}`,
      amount: soundCost,
    });
  }
  if (extrasCost > 0) {
    lines.push({
      label: 'Additional Event Extras',
      amount: extrasCost,
    });
  }
  // Always include Refundable Damage Deposit in the breakdown
  lines.push({
    label: 'Refundable Damage Deposit (Always Included)',
    amount: DAMAGE_DEPOSIT,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const item of lines) {
    doc.text(item.label, 18, y);
    doc.text(`R ${item.amount.toLocaleString()}`, 192, y, { align: 'right' });
    y += 7;
  }

  // Full Total Amount in BOLD at the bottom of all amounts
  doc.setDrawColor(154, 107, 38);
  doc.setLineWidth(0.5);
  doc.line(15, y, 195, y);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(26, 26, 26);
  doc.text('FULL TOTAL AMOUNT (INCL. R300 DAMAGE DEPOSIT)', 18, y);
  doc.text(`R ${fullTotalAmount.toLocaleString()}`, 192, y, { align: 'right' });
  y += 10;

  // Payment Schedule & Banking Details
  doc.setFillColor(250, 246, 240);
  doc.rect(15, y, 180, 44, 'F');
  doc.setDrawColor(231, 223, 211);
  doc.rect(15, y, 180, 44, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(154, 107, 38);
  doc.text('PAYMENT SCHEDULE & BANKING DETAILS', 20, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);
  doc.text(
    `50% Non-Refundable Deposit: R ${depositDueNow.toLocaleString()}   |   Refundable Damage Deposit: R ${DAMAGE_DEPOSIT.toLocaleString()}`,
    20,
    y + 14
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Total Due Upfront to Secure Date: R ${totalUpfrontDue.toLocaleString()}   |   Remaining Balance (on/before event): R ${balanceDue.toLocaleString()}`,
    20,
    y + 21
  );
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Bank: Capitec Bank   |   Account Number: 17 36 39 78 32   |   Account Name: Nojozi Food & Services`,
    20,
    y + 29
  );
  doc.text(
    `Use Reference: ${data.bookingReference}   |   Send Proof of Payment via WhatsApp: 069 909 0089`,
    20,
    y + 36
  );

  return doc;
}

export function downloadInvoicePdf(data: InvoicePdfData): void {
  const doc = buildInvoicePdfDoc(data);
  const safeRef = (data.bookingReference || 'Nojozi-Invoice').replace(/[^a-zA-Z0-9-_]/g, '');
  doc.save(`${safeRef}.pdf`);
}

export function getInvoicePdfBase64(data: InvoicePdfData): string {
  const doc = buildInvoicePdfDoc(data);
  const dataUri = doc.output('datauristring');
  const commaIdx = dataUri.indexOf(',');
  return commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : '';
}