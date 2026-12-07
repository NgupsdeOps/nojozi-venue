import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface ClientInvoiceData {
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

export async function downloadInvoicePdf(data: ClientInvoiceData): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const gold = rgb(0.604, 0.42, 0.149);
  const dark = rgb(0.102, 0.102, 0.102);
  const muted = rgb(0.36, 0.32, 0.28);
  const lightBg = rgb(0.98, 0.965, 0.94);
  const border = rgb(0.88, 0.84, 0.78);

  let y = height - 48;

  // Header
  page.drawRectangle({ x: 40, y: y - 55, width: width - 80, height: 68, color: dark });
  page.drawText('NOJOZI FOOD & SERVICES', {
    x: 56,
    y: y - 16,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('18 Milner Drive, Kibler Park, Johannesburg South, 2091 | 069 909 0089', {
    x: 56,
    y: y - 34,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.85, 0.82, 0.77),
  });
  page.drawText(`Ref: ${data.bookingReference} | Date: ${data.issueDate}`, {
    x: width - 215,
    y: y - 26,
    size: 9,
    font: fontBold,
    color: gold,
  });

  y -= 82;

  // Client & Event Info
  page.drawRectangle({
    x: 40,
    y: y - 64,
    width: width - 80,
    height: 64,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText(`Client: ${data.clientName} (${data.clientPhone})`, {
    x: 52,
    y: y - 20,
    size: 9.5,
    font: fontBold,
    color: dark,
  });
  page.drawText(`Email: ${data.clientEmail}`, {
    x: 52,
    y: y - 36,
    size: 9,
    font: fontRegular,
    color: muted,
  });
  page.drawText(`Event: ${data.eventPackageLabel} | Date: ${data.eventDate} | Guests: ${data.guestCount}`, {
    x: 52,
    y: y - 52,
    size: 9,
    font: fontRegular,
    color: muted,
  });

  y -= 86;

  // Line Items
  const rows: { label: string; amount: number }[] = [
    { label: `Venue Package (${data.eventPackageLabel})`, amount: data.venueCost },
    { label: `Catering (${data.cateringTitle})`, amount: data.cateringCost },
    { label: `Decor (${data.decorLabel})`, amount: data.decorCost },
    { label: `Sound (${data.soundLabel})`, amount: data.soundCost },
    { label: 'Extras & Equipment', amount: data.extrasCost },
  ];

  for (const row of rows) {
    y -= 22;
    page.drawText(row.label, { x: 52, y, size: 9.5, font: fontRegular, color: dark });
    page.drawText(fmtZAR(row.amount), { x: width - 135, y, size: 9.5, font: fontBold, color: dark });
  }

  y -= 34;

  // Totals Box with Prominent TOTAL AMOUNT
  page.drawRectangle({
    x: 40,
    y: y - 108,
    width: width - 80,
    height: 112,
    color: lightBg,
    borderColor: gold,
    borderWidth: 1,
  });

  const totals = [
    { label: 'TOTAL AMOUNT:', value: fmtZAR(data.estimatedTotal), bold: true },
    { label: '50% Non-Refundable Deposit Due Now:', value: fmtZAR(data.depositDueNow), bold: false },
    { label: 'Refundable Damage Deposit:', value: fmtZAR(data.damageDeposit), bold: false },
    { label: 'TOTAL DUE UPFRONT (50% Deposit + R300 Damage):', value: fmtZAR(data.totalUpfrontDue), bold: true },
    { label: '50% Balance (Due on or before event date):', value: fmtZAR(data.balanceDue), bold: false },
  ];

  totals.forEach((item, idx) => {
    const rowY = y - 18 - idx * 20;
    page.drawText(item.label, {
      x: 52,
      y: rowY,
      size: item.bold ? 9.5 : 9,
      font: item.bold ? fontBold : fontRegular,
      color: item.bold ? gold : dark,
    });
    page.drawText(item.value, {
      x: width - 135,
      y: rowY,
      size: item.bold ? 10 : 9,
      font: fontBold,
      color: item.bold ? gold : dark,
    });
  });

  y -= 130;

  page.drawText('Capitec Bank | Account Holder: Nojozi Food & Services | Acc: 17 36 39 78 32', {
    x: 40,
    y,
    size: 8.5,
    font: fontBold,
    color: muted,
  });
  page.drawText(`Use Reference: ${data.bookingReference} | Cleaning included | Max capacity: 80 guests`, {
    x: 40,
    y: y - 14,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });

  const bytes = await pdfDoc.save();
  const blobBytes = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(blobBytes).set(bytes);
  const blob = new Blob([blobBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `Nojozi-Invoice-${data.bookingReference}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}