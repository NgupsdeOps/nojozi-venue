import jsPDF from 'jspdf';
import { VENUE_DETAILS } from './bookingContract';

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
  cateringNotes?: string;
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

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

export function buildInvoicePdfDoc(data: InvoicePdfData): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const damageDeposit =
    typeof data.damageDeposit === 'number' && data.damageDeposit >= 0
      ? data.damageDeposit
      : VENUE_DETAILS.damageDeposit;

  const venueCost = Math.max(0, Number(data.venueCost || 0));
  const cateringCost = Math.max(0, Number(data.cateringCost || 0));
  const decorCost = Math.max(0, Number(data.decorCost || 0));
  const soundCost = Math.max(0, Number(data.soundCost || 0));
  const extrasCost = Math.max(0, Number(data.extrasCost || 0));

  const itemizedSubtotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;

  // Event & services subtotal (without double-counting damage deposit)
  const eventPortion =
    itemizedSubtotal > 0
      ? itemizedSubtotal
      : Math.max(0, Number(data.estimatedTotal || 0));

  const fullTotalAmount = eventPortion + damageDeposit;

  const depositDueNow =
    typeof data.depositDueNow === 'number' && data.depositDueNow >= 0
      ? Math.round(data.depositDueNow)
      : Math.round(eventPortion * 0.5);

  const balanceDue =
    typeof data.balanceDue === 'number' && data.balanceDue >= 0
      ? Math.round(data.balanceDue)
      : Math.max(0, eventPortion - depositDueNow);

  const totalUpfrontDue =
    typeof data.totalUpfrontDue === 'number' && data.totalUpfrontDue >= 0
      ? Math.round(data.totalUpfrontDue)
      : depositDueNow + damageDeposit;

  const safeGuests = Math.max(
    1,
    Math.min(VENUE_DETAILS.maxGuests, Math.floor(Number(data.guestCount) || 1))
  );

  // Header Banner
  doc.setFillColor(26, 26, 26);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('NOJOZI FOOD & SERVICES', 15, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(225, 200, 155);
  doc.text('18 Milner Drive, Kibler Park, Johannesburg South, 2091', 15, 21);
  doc.text(
    `Tel / WhatsApp: ${VENUE_DETAILS.phoneDisplay}  |  Email: ${VENUE_DETAILS.email}`,
    15,
    27
  );

  // Invoice Title & Meta
  doc.setTextColor(26, 26, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BOOKING QUOTATION & INVOICE', 15, 45);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(fitText(doc, `Reference: ${data.bookingReference || 'DRAFT'}`, 100), 15, 52);
  doc.text(fitText(doc, `Issue Date: ${data.issueDate}`, 100), 15, 58);
  doc.text(`Event Date: ${data.eventDate || 'TBD'}`, 125, 52);
  doc.text(`Guests: ${safeGuests} (Max ${VENUE_DETAILS.maxGuests})`, 125, 58);

  // Client Details
  doc.setDrawColor(220, 210, 195);
  doc.line(15, 63, 195, 63);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('BILL TO:', 15, 70);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(fitText(doc, `Client Name: ${data.clientName || '-'}`, 175), 15, 76);
  doc.text(fitText(doc, `Phone: ${data.clientPhone || '-'}`, 175), 15, 82);
  doc.text(fitText(doc, `Email: ${data.clientEmail || '-'}`, 175), 15, 88);

  // Line Items Table Header
  let y = 98;
  doc.setFillColor(250, 246, 240);
  doc.rect(15, y - 4.5, 180, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(26, 26, 26);
  doc.text('DESCRIPTION', 18, y);
  doc.text('AMOUNT (ZAR)', 192, y, { align: 'right' });
  y += 7.5;

  const lines: { label: string; amount: number }[] = [];
  if (venueCost > 0 || itemizedSubtotal === 0) {
    lines.push({
      label: `Package: ${data.eventPackageLabel || 'Event Booking'}`,
      amount: venueCost > 0 ? venueCost : eventPortion,
    });
  }
  if (cateringCost > 0) {
    lines.push({
      label: `Catering: ${data.cateringTitle || 'Selected Menu'}`,
      amount: cateringCost,
    });
  }
  if (decorCost > 0) {
    lines.push({
      label: `Decor: ${data.decorLabel || 'Selected Theme'}`,
      amount: decorCost,
    });
  }
  if (soundCost > 0) {
    lines.push({
      label: `Sound / AV: ${data.soundLabel || 'Selected Package'}`,
      amount: soundCost,
    });
  }
  if (extrasCost > 0) {
    lines.push({
      label: 'Additional Event Extras & Furniture',
      amount: extrasCost,
    });
  }
  lines.push({
    label: 'Refundable Damage Deposit',
    amount: damageDeposit,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const item of lines) {
    doc.text(fitText(doc, item.label, 140), 18, y);
    doc.text(`R ${item.amount.toLocaleString()}`, 192, y, { align: 'right' });
    y += 6.5;
  }

  if (data.cateringNotes && data.cateringNotes.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(110, 98, 84);
    doc.text(fitText(doc, `Meal / Catering Notes: ${data.cateringNotes.trim()}`, 174), 18, y);
    y += 6.5;
    doc.setTextColor(26, 26, 26);
  }

  // Full Total Amount in BOLD at the bottom of all amounts
  doc.setDrawColor(154, 107, 38);
  doc.setLineWidth(0.5);
  doc.line(15, y, 195, y);
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(26, 26, 26);
  doc.text(`FULL TOTAL AMOUNT (INCL. R${damageDeposit} DAMAGE DEPOSIT)`, 18, y);
  doc.text(`R ${fullTotalAmount.toLocaleString()}`, 192, y, { align: 'right' });
  y += 9;

  // Payment Schedule & Banking Details
  doc.setFillColor(250, 246, 240);
  doc.rect(15, y, 180, 44, 'F');
  doc.setDrawColor(231, 223, 211);
  doc.rect(15, y, 180, 44, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(154, 107, 38);
  doc.text('PAYMENT SCHEDULE & BANKING DETAILS', 20, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(40, 40, 40);
  doc.text(
    fitText(
      doc,
      `50% Non-Refundable Deposit: R ${depositDueNow.toLocaleString()}   |   Refundable Damage Deposit: R ${damageDeposit.toLocaleString()}`,
      170
    ),
    20,
    y + 14
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    fitText(
      doc,
      `Total Due Upfront: R ${totalUpfrontDue.toLocaleString()}   |   Remaining Balance (on/before event): R ${balanceDue.toLocaleString()}`,
      170
    ),
    20,
    y + 21
  );
  doc.setFont('helvetica', 'normal');
  doc.text(
    fitText(
      doc,
      `Bank: ${VENUE_DETAILS.bank.bankName}   |   Acc No: ${VENUE_DETAILS.bank.accountNumber}   |   Name: ${VENUE_DETAILS.bank.accountHolder}`,
      170
    ),
    20,
    y + 29
  );
  doc.text(
    fitText(
      doc,
      `Ref: ${data.bookingReference || 'DRAFT'}   |   Send Proof of Payment via WhatsApp: ${VENUE_DETAILS.phoneDisplay}`,
      170
    ),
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