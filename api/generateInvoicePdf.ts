import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface InvoicePayload {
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
  extrasSummary: { name: string; qty: number; unitPrice: number; total: number }[];
  venueCost: number;
  cateringCost: number;
  decorCost: number;
  soundCost: number;
  extrasCost: number;
  estimatedTotal: number;
  depositDueNow: number;
  damageDeposit: number;
  totalUpfrontDue: number;
  balanceDue: number;
}

const fmtZAR = (amount: number) =>
  `R ${Number(amount || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export async function generateInvoicePdf(data: InvoicePayload): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const gold = rgb(0.604, 0.42, 0.149); // #9A6B26
  const dark = rgb(0.102, 0.102, 0.102); // #1A1A1A
  const muted = rgb(0.36, 0.32, 0.28);
  const lightBg = rgb(0.98, 0.965, 0.94);
  const border = rgb(0.88, 0.84, 0.78);

  let y = height - 48;

  // Header Banner
  page.drawRectangle({ x: 40, y: y - 55, width: width - 80, height: 68, color: dark });
  page.drawText('NOJOZI FOOD & SERVICES', {
    x: 56,
    y: y - 16,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('18 Milner Drive, Kibler Park, Johannesburg South, 2091 | Tel/WhatsApp: 069 909 0089', {
    x: 56,
    y: y - 34,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.85, 0.82, 0.77),
  });
  page.drawText('nojozirestaurant@gmail.com | www.nojozivenue.com', {
    x: 56,
    y: y - 46,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.85, 0.82, 0.77),
  });

  page.drawText('PROFORMA INVOICE', {
    x: width - 195,
    y: y - 22,
    size: 13,
    font: fontBold,
    color: gold,
  });
  page.drawText(`Ref: ${data.bookingReference}`, {
    x: width - 195,
    y: y - 38,
    size: 9,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(`Issued: ${data.issueDate}`, {
    x: width - 195,
    y: y - 50,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.85, 0.82, 0.77),
  });

  y -= 82;

  // Bill To & Event Details Box
  page.drawRectangle({
    x: 40,
    y: y - 68,
    width: width - 80,
    height: 68,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText('BILLED TO:', { x: 52, y: y - 16, size: 8.5, font: fontBold, color: gold });
  page.drawText(data.clientName, { x: 52, y: y - 30, size: 10, font: fontBold, color: dark });
  page.drawText(`${data.clientEmail} | ${data.clientPhone}`, {
    x: 52,
    y: y - 44,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  page.drawText('EVENT DETAILS:', { x: 320, y: y - 16, size: 8.5, font: fontBold, color: gold });
  page.drawText(`Event Date: ${data.eventDate}`, {
    x: 320,
    y: y - 30,
    size: 9.5,
    font: fontBold,
    color: dark,
  });
  page.drawText(`Guests: ${data.guestCount} (Max capacity: 80)`, {
    x: 320,
    y: y - 44,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  y -= 92;

  // Table Header
  page.drawRectangle({ x: 40, y: y - 22, width: width - 80, height: 22, color: dark });
  page.drawText('DESCRIPTION', { x: 52, y: y - 15, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText('AMOUNT (ZAR)', {
    x: width - 135,
    y: y - 15,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  y -= 24;

  // Line Items
  const lineItems: { label: string; amount: number }[] = [
    { label: `Venue Package: ${data.eventPackageLabel} (${data.guestCount} guests)`, amount: data.venueCost },
    { label: `Catering: ${data.cateringTitle}`, amount: data.cateringCost },
    { label: `Decor Styling: ${data.decorLabel}`, amount: data.decorCost },
    { label: `Sound & AV: ${data.soundLabel}`, amount: data.soundCost },
    ...data.extrasSummary.map((ex) => ({
      label: `Extra: ${ex.name} (x${ex.qty} @ ${fmtZAR(ex.unitPrice)})`,
      amount: ex.total,
    })),
  ];

  for (const item of lineItems) {
    y -= 22;
    page.drawLine({
      start: { x: 40, y: y - 6 },
      end: { x: width - 40, y: y - 6 },
      thickness: 0.5,
      color: border,
    });
    const safeLabel = item.label.length > 68 ? `${item.label.slice(0, 65)}...` : item.label;
    page.drawText(safeLabel, { x: 52, y, size: 9.5, font: fontRegular, color: dark });
    page.drawText(fmtZAR(item.amount), {
      x: width - 135,
      y,
      size: 9.5,
      font: fontBold,
      color: dark,
    });
  }

  y -= 32;

  // Totals & 50/50 Deposit Breakdown Box
  page.drawRectangle({
    x: 40,
    y: y - 108,
    width: width - 80,
    height: 112,
    color: lightBg,
    borderColor: gold,
    borderWidth: 1,
  });

  const summaryRows = [
    { label: 'TOTAL AMOUNT (Estimated Event Total):', value: fmtZAR(data.estimatedTotal), bold: true },
    { label: 'Estimated Event Subtotal:', value: fmtZAR(data.estimatedTotal), bold: true },
    { label: '50% Non-Refundable Deposit (Required to Secure Date):', value: fmtZAR(data.depositDueNow), bold: false },
    { label: 'Refundable Damage Deposit (Returned Post-Event):', value: fmtZAR(data.damageDeposit), bold: false },
    { label: 'TOTAL UPFRONT DUE NOW (50% Deposit + R300 Damage Deposit):', value: fmtZAR(data.totalUpfrontDue), bold: true },
    { label: '50% Balance Due (On or Before Event Date):', value: fmtZAR(data.balanceDue), bold: false },
  ];

  summaryRows.forEach((row, idx) => {
    const rowY = y - 18 - idx * 20;
    page.drawText(row.label, {
      x: 52,
      y: rowY,
      size: row.bold ? 9.5 : 9,
      font: row.bold ? fontBold : fontRegular,
      color: row.bold ? gold : dark,
    });
    page.drawText(row.value, {
      x: width - 135,
      y: rowY,
      size: row.bold ? 10 : 9,
      font: fontBold,
      color: row.bold ? gold : dark,
    });
  });

  y -= 132;

  // Capitec EFT Banking Details & Contract Notes
  page.drawText('EFT PAYMENT & BANKING DETAILS', {
    x: 40,
    y,
    size: 10,
    font: fontBold,
    color: gold,
  });
  y -= 16;

  const bankLines = [
    'Bank: Capitec Bank | Account Holder: Nojozi Food & Services | Account Number: 17 36 39 78 32',
    `Payment Reference: ${data.bookingReference} (Please send Proof of Payment via WhatsApp to 069 909 0089)`,
    'Terms: 50% booking deposit is strictly non-refundable. R300 damage deposit is refundable after inspection.',
    'Venue cleaning is included. Maximum venue capacity is 80 guests.',
  ];

  for (const line of bankLines) {
    page.drawText(line, { x: 40, y, size: 8.5, font: fontRegular, color: muted });
    y -= 14;
  }

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}