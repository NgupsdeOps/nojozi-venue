declare const require: (id: string) => any;
declare const jsPDF: any;
const { jsPDF: jsPDFConstructor } = require('jspdf') as { jsPDF: any };

declare const Buffer: {
  from: (str: string, encoding: string) => { toString: (enc: string) => string };
};

interface VercelRequest {
  method?: string;
  body?: Record<string, any>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, any>) => void;
  setHeader: (name: string, value: string) => void;
  send: (body: any) => void;
  end: () => void;
}

const DAMAGE_DEPOSIT = 300;

export function createInvoicePdfBuffer(data: Record<string, any>): any {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const venueCost = Number(data.venueCost ?? data.venue_cost ?? 0);
  const cateringCost = Number(data.cateringCost ?? data.catering_cost ?? 0);
  const decorCost = Number(data.decorCost ?? data.decor_cost ?? 0);
  const soundCost = Number(data.soundCost ?? data.sound_cost ?? 0);
  const extrasCost = Number(data.extrasCost ?? data.extras_cost ?? 0);
  const rawEstimated = Number(data.estimatedTotal ?? data.estimated_total ?? 0);

  const itemizedSubtotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;

  const fullTotalAmount =
    itemizedSubtotal > 0
      ? itemizedSubtotal + DAMAGE_DEPOSIT
      : Math.max(DAMAGE_DEPOSIT, rawEstimated);

  const eventPortion = Math.max(0, fullTotalAmount - DAMAGE_DEPOSIT);
  const depositDueNow = Math.round(eventPortion * 0.5);
  const totalUpfrontDue = depositDueNow + DAMAGE_DEPOSIT;
  const balanceDue = eventPortion - depositDueNow;

  const bookingReference = String(data.bookingReference ?? data.booking_reference ?? 'NJZ-INVOICE');
  const issueDate = String(data.issueDate ?? new Date().toLocaleDateString('en-ZA'));
  const clientName = String(data.clientName ?? data.client_name ?? 'Client');
  const clientEmail = String(data.clientEmail ?? data.client_email ?? '');
  const clientPhone = String(data.clientPhone ?? data.client_phone ?? '');
  const eventPackageLabel = String(
    data.eventPackageLabel ?? data.event_package ?? data.event_type ?? 'Event Booking'
  );
  const eventDate = String(data.eventDate ?? data.event_date ?? 'TBD');
  const guestCount = Number(data.guestCount ?? data.guest_count ?? 1);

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

  // Invoice Details
  doc.setTextColor(26, 26, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('BOOKING QUOTATION & INVOICE', 15, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Reference: ${bookingReference}`, 15, 55);
  doc.text(`Issue Date: ${issueDate}`, 15, 61);
  doc.text(`Event Date: ${eventDate}`, 125, 55);
  doc.text(`Guests: ${guestCount}`, 125, 61);

  doc.setDrawColor(220, 210, 195);
  doc.line(15, 66, 195, 66);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('BILL TO:', 15, 73);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Client Name: ${clientName}`, 15, 79);
  doc.text(`Phone: ${clientPhone || '-'}`, 15, 85);
  doc.text(`Email: ${clientEmail || '-'}`, 15, 91);

  // Line Items
  let y = 102;
  doc.setFillColor(250, 246, 240);
  doc.rect(15, y - 5, 180, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('DESCRIPTION', 18, y);
  doc.text('AMOUNT (ZAR)', 192, y, { align: 'right' });
  y += 8;

  const lines: { label: string; amount: number }[] = [];
  if (venueCost > 0 || itemizedSubtotal === 0) {
    lines.push({
      label: `Venue / Event Package — ${eventPackageLabel}`,
      amount: venueCost > 0 ? venueCost : eventPortion,
    });
  }
  if (cateringCost > 0) lines.push({ label: 'Catering', amount: cateringCost });
  if (decorCost > 0) lines.push({ label: 'Decor & Styling', amount: decorCost });
  if (soundCost > 0) lines.push({ label: 'Sound / AV', amount: soundCost });
  if (extrasCost > 0) lines.push({ label: 'Additional Event Extras', amount: extrasCost });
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

  // Bold Full Total Amount at bottom of all amounts
  doc.setDrawColor(154, 107, 38);
  doc.setLineWidth(0.5);
  doc.line(15, y, 195, y);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('FULL TOTAL AMOUNT (INCL. R300 DAMAGE DEPOSIT)', 18, y);
  doc.text(`R ${fullTotalAmount.toLocaleString()}`, 192, y, { align: 'right' });
  y += 10;

  // Payment Summary Box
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
    `Bank: Capitec Bank   |   Account Number: 18 64 37 71 41   |   Account Name: Nojozi Food & Services`,
    20,
    y + 29
  );
  doc.text(
    `Use Reference: ${bookingReference}   |   Send Proof of Payment via WhatsApp: 069 909 0089`,
    20,
    y + 36
  );

  const arrayBuffer = doc.output('arraybuffer');
  return Buffer.from(new Uint8Array(arrayBuffer) as any, 'binary');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const buffer = createInvoicePdfBuffer(req.body || {});
    const base64Pdf = buffer.toString('base64');
    return res.status(200).json({
      success: true,
      filename: `${String(req.body?.bookingReference || 'Nojozi-Invoice')}.pdf`,
      base64Pdf,
    });
  } catch (error: any) {
    console.error('PDF generation error:', error);
    return res.status(500).json({ error: 'Failed to generate invoice PDF.' });
  }
}