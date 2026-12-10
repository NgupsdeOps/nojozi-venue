import jsPDF from 'jspdf';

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
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('NOJOZI FOOD & SERVICES', 15, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(225, 200, 155);
  doc.text('18 Milner Drive, Kibler Park, Johannesburg South, 2091', 15, 21);
  doc.text('Tel / WhatsApp: 069 909 0089  |  Email: nojozirestaurant@gmail.com', 15, 27);

  // Invoice Title & Meta
  doc.setTextColor(26, 26, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BOOKING QUOTATION & INVOICE', 15, 45);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(fitText(doc, `Reference: ${data.bookingReference}`, 100), 15, 52);
  doc.text(fitText(doc, `Issue Date: ${data.issueDate}`, 100), 15, 58);
  doc.text(`Event Date: ${data.eventDate || 'TBD'}`, 125, 52);
  doc.text(`Guests: ${data.guestCount || 1}`, 125, 58);

  // Client Details
  doc.setDrawColor(220, 210, 195);
  doc.line(15, 63, 195, 63);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('BILL TO:', 15, 70);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(fitText(doc, `Client Name: ${data.clientName}`, 175), 15, 76);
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
      label: 'Additional Event Extras',
      amount: extrasCost,
    });
  }
  lines.push({
    label: 'Refundable Damage Deposit (Included)',
    amount: DAMAGE_DEPOSIT,
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (const item of lines) {
    doc.text(fitText(doc, item.label, 140), 18, y);
    doc.text(`R ${item.amount.toLocaleString()}`, 192, y, { align: 'right' });
    y += 6.5;
  }

  // Full Total Amount in BOLD at the bottom of all amounts
  doc.setDrawColor(154, 107, 38);
  doc.setLineWidth(0.5);
  doc.line(15, y, 195, y);
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(26, 26, 26);
  doc.text('FULL TOTAL AMOUNT (INCL. R300 DAMAGE DEPOSIT)', 18, y);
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
      `50% Non-Refundable Deposit: R ${depositDueNow.toLocaleString()}   |   Refundable Damage Deposit: R ${DAMAGE_DEPOSIT.toLocaleString()}`,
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
      `Bank: Capitec Bank   |   Acc No: 18 64 37 71 41   |   Name: Nojozi Food & Services`,
      170
    ),
    20,
    y + 29
  );
  doc.text(
    fitText(
      doc,
      `Ref: ${data.bookingReference}   |   Send Proof of Payment via WhatsApp: 069 909 0089`,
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