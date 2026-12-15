import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

declare const process: { env: Record<string, string | undefined> };
declare const fetch: (url: string, init?: any) => Promise<any>;

interface NodeBuffer extends Uint8Array {
  toString(encoding?: string): string;
}
declare const Buffer: {
  from(data: Uint8Array | string, encoding?: string): NodeBuffer;
};

interface VercelRequest {
  method?: string;
  body?: any;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (payload: any) => void;
  setHeader?: (key: string, value: string) => void;
}

const MAX_GUESTS = 100;
const DAMAGE_DEPOSIT = 300;

const PACKAGE_RATES: Record<
  string,
  { model: 'day_visit' | 'self_build' | 'fixed_package' | 'per_person'; rate: number }
> = {
  'Day Visit (Chill, Braai & Swim)': { model: 'day_visit', rate: 75 },
  'Graduation Celebration': { model: 'self_build', rate: 0 },
  'Weddings & Engagements': { model: 'self_build', rate: 0 },
  'Corporate Conference & Team Building (30 Guests)': { model: 'fixed_package', rate: 4500 },
  'Private Function (Includes Basic Catering)': { model: 'per_person', rate: 150 },
};

const CATERING_RATES: Record<string, number> = {
  'No Separate Catering Tier (Use Included Meal or Self-Cater)': 0,
  'Tier 1: Essential Package': 150,
  'Tier 2: Classic Event Package': 300,
  'Tier 3: Executive Feast': 500,
  'Tier 4: VIP Signature Banquet': 750,
};

const DECOR_RATES: Record<string, number> = {
  'No Decor Package': 0,
  'Classic Pure (All White & Silver)': 400,
  'Earthy Warmth (Terracotta & Cream)': 600,
  'Botanical Harmony (Sage & White)': 650,
  'Royal Elegance (Navy & Gold)': 750,
  'Midnight Glamour (Black & Gold)': 900,
};

const SOUND_RATES: Record<string, number> = {
  'No Sound Equipment': 0,
  'Full Standard Sound System': 4000,
};

const EXTRA_RATES: Record<string, number> = {
  'standard-chair': 15,
  'tiffany-chair': 25,
  'round-table': 65,
  'trestle-table': 50,
  'cocktail-table': 55,
  'lounge-set': 250,
  'accent-couch': 120,
  'jumping-castle': 450,
};

function computeServerTotals(payload: any) {
  const guests = Math.max(
    1,
    Math.min(MAX_GUESTS, Math.floor(Number(payload.guestCount) || 1))
  );

  const pkg = PACKAGE_RATES[payload.eventType] || PACKAGE_RATES['Day Visit (Chill, Braai & Swim)'];
  let venueCost = 0;
  if (pkg.model === 'fixed_package') {
    venueCost = pkg.rate;
  } else if (pkg.model === 'per_person' || pkg.model === 'day_visit') {
    venueCost = pkg.rate * guests;
  }

  const tierRate = CATERING_RATES[payload.cateringTier] ?? 0;
  const cateringCost = tierRate > 0 ? tierRate * guests : 0;
  const decorCost = DECOR_RATES[payload.decorTheme] ?? 0;
  const soundCost = SOUND_RATES[payload.soundPackage] ?? 0;

  const extrasMap = payload.extrasQuantities && typeof payload.extrasQuantities === 'object'
    ? payload.extrasQuantities
    : {};
  const extrasCost = Object.entries(extrasMap).reduce((acc, [id, qty]) => {
    const unitPrice = EXTRA_RATES[id] ?? 0;
    const count = Math.max(0, Math.floor(Number(qty) || 0));
    return acc + unitPrice * count;
  }, 0);

  const estimatedTotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;
  const depositDueNow = Math.round(estimatedTotal * 0.5);
  const balanceDue = Math.max(0, estimatedTotal - depositDueNow);
  const totalUpfrontDue = depositDueNow + DAMAGE_DEPOSIT;
  const fullTotalAmount = estimatedTotal + DAMAGE_DEPOSIT;

  return {
    guests,
    venueCost,
    cateringCost,
    decorCost,
    soundCost,
    extrasCost,
    estimatedTotal,
    damageDeposit: DAMAGE_DEPOSIT,
    fullTotalAmount,
    depositDueNow,
    balanceDue,
    totalUpfrontDue,
  };
}

async function generateInvoicePdf(params: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventType: string;
  eventDate: string;
  guests: number;
  cateringTier: string;
  cateringNotes: string;
  decorTheme: string;
  soundPackage: string;
  venueCost: number;
  cateringCost: number;
  decorCost: number;
  soundCost: number;
  extrasCost: number;
  estimatedTotal: number;
  damageDeposit: number;
  fullTotalAmount: number;
  depositDueNow: number;
  totalUpfrontDue: number;
  balanceDue: number;
}): Promise<NodeBuffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = 790;
  const drawLine = (label: string, value: string, isBold = false) => {
    page.drawText(label, { x: 50, y, size: 10.5, font: isBold ? bold : font, color: rgb(0.2, 0.17, 0.14) });
    page.drawText(value, { x: 380, y, size: 10.5, font: isBold ? bold : font, color: rgb(0.2, 0.17, 0.14) });
    y -= 20;
  };

  page.drawText('NOJOZI VENUE — OFFICIAL QUOTE & INVOICE', {
    x: 50,
    y,
    size: 16,
    font: bold,
    color: rgb(0.55, 0.38, 0.12),
  });
  y -= 26;
  page.drawText(`Reference: ${params.bookingReference}   |   Date: ${new Date().toLocaleDateString('en-ZA')}`, {
    x: 50,
    y,
    size: 10,
    font,
    color: rgb(0.4, 0.36, 0.32),
  });
  y -= 28;

  page.drawText(`Client: ${params.clientName} (${params.clientPhone} | ${params.clientEmail})`, { x: 50, y, size: 10, font });
  y -= 18;
  page.drawText(`Event: ${params.eventType} on ${params.eventDate} (${params.guests} guests)`, { x: 50, y, size: 10, font });
  y -= 18;
  page.drawText(`Catering: ${params.cateringTier}`, { x: 50, y, size: 10, font });
  y -= 18;
  if (params.cateringNotes) {
    page.drawText(`Meal / Catering Notes: ${params.cateringNotes.slice(0, 95)}`, { x: 50, y, size: 9.5, font });
    y -= 20;
  } else {
    y -= 8;
  }

  drawLine('Venue / Package Cost', `R ${params.venueCost.toLocaleString()}`);
  drawLine('Catering Tier Cost', `R ${params.cateringCost.toLocaleString()}`);
  drawLine(`Decor (${params.decorTheme})`, `R ${params.decorCost.toLocaleString()}`);
  drawLine(`Sound (${params.soundPackage})`, `R ${params.soundCost.toLocaleString()}`);
  drawLine('Furniture & Extras', `R ${params.extrasCost.toLocaleString()}`);
  drawLine('Event & Services Subtotal', `R ${params.estimatedTotal.toLocaleString()}`, true);
  drawLine('Refundable Damage Deposit', `R ${params.damageDeposit.toLocaleString()}`);
  drawLine('Full Total Amount', `R ${params.fullTotalAmount.toLocaleString()}`, true);
  y -= 8;
  drawLine('50% Non-Refundable Deposit', `R ${params.depositDueNow.toLocaleString()}`, true);
  drawLine('Total Due Upfront (incl. Deposit)', `R ${params.totalUpfrontDue.toLocaleString()}`, true);
  drawLine('Balance Due on/before Event', `R ${params.balanceDue.toLocaleString()}`);

y -= 14;
  page.drawText('BANKING & PAYMENT DETAILS', {
    x: 50,
    y,
    size: 11,
    font: bold,
    color: rgb(0.55, 0.38, 0.12),
  });
  y -= 18;
  page.drawText('Bank: Capitec Bank  |  Account Holder: NOJOZI BOOKINGS', {
    x: 50,
    y,
    size: 9.5,
    font,
    color: rgb(0.2, 0.17, 0.14),
  });
  y -= 16;
  page.drawText('Account No: 18 64 37 71 41  |  Branch Code: 470010', {
    x: 50,
    y,
    size: 9.5,
    font: bold,
    color: rgb(0.2, 0.17, 0.14),
  });
  y -= 16;
  page.drawText(
    `Payment Reference: ${params.bookingReference}  |  WhatsApp POP: 069 909 0089`,
    {
      x: 50,
      y,
      size: 9.5,
      font,
      color: rgb(0.2, 0.17, 0.14),
    }
  );

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

async function getDbConnection(): Promise<any> {
  const host = process.env.TIDB_HOST || process.env.MYSQL_HOST || process.env.DB_HOST;
  const user = process.env.TIDB_USER || process.env.MYSQL_USER || process.env.DB_USER;
  const password = process.env.TIDB_PASSWORD || process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD;
  const database = process.env.TIDB_DATABASE || process.env.MYSQL_DATABASE || 'nojozi_venue';
  const port = Number(process.env.TIDB_PORT || process.env.MYSQL_PORT || 4000);

  return mysql.createConnection({
    host,
    user,
    password,
    database,
    port,
    ssl: { rejectUnauthorized: true },
  });
}

async function sendBookingEmails(params: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventType: string;
  eventDate: string;
  guests: number;
  cateringTier: string;
  cateringNotes: string;
  decorTheme: string;
  soundPackage: string;
  specialRequests: string;
  totals: ReturnType<typeof computeServerTotals>;
  pdfBuffer: NodeBuffer;
}) {
  const filename = `Nojozi-Venue-Invoice-${params.bookingReference}.pdf`;
  const ownerNotify = process.env.BOOKING_NOTIFY_EMAIL || 'nojozirestaurant@gmail.com';
  const recipients = Array.from(
    new Set([ownerNotify, 'madixstudio@gmail.com'].filter(Boolean))
  );

  const htmlSummary = `
    <h2>Nojozi Venue Booking — ${params.bookingReference}</h2>
    <p><strong>Client:</strong> ${params.clientName} (${params.clientPhone}, ${params.clientEmail})</p>
    <p><strong>Event Type:</strong> ${params.eventType}</p>
    <p><strong>Event Date:</strong> ${params.eventDate} | <strong>Guests:</strong> ${params.guests}</p>
    <p><strong>Catering Tier:</strong> ${params.cateringTier}</p>
    ${params.cateringNotes ? `<p><strong>Meal / Catering Notes:</strong> ${params.cateringNotes}</p>` : ''}
    <p><strong>Decor:</strong> ${params.decorTheme} | <strong>Sound:</strong> ${params.soundPackage}</p>
    <p><strong>Event &amp; Services Subtotal:</strong> R${params.totals.estimatedTotal.toLocaleString()}</p>
    <p><strong>Refundable Damage Deposit:</strong> R${params.totals.damageDeposit.toLocaleString()}</p>
    <p><strong>Full Total Amount:</strong> R${params.totals.fullTotalAmount.toLocaleString()}</p>
    <p><strong>50% Deposit Due Now:</strong> R${params.totals.depositDueNow.toLocaleString()} (<strong>Total Upfront w/ Damage Deposit:</strong> R${params.totals.totalUpfrontDue.toLocaleString()})</p>
    <p><strong>Balance Due:</strong> R${params.totals.balanceDue.toLocaleString()}</p>
    <p><strong>Notes:</strong> ${params.specialRequests}</p>
    <hr style="border:none;border-top:1px solid #e5dccb;margin:16px 0;" />
    <h3>Banking &amp; Payment Details</h3>
    <p><strong>Bank:</strong> Capitec Bank</p>
    <p><strong>Account Holder:</strong> NOJOZI BOOKINGS</p>
    <p><strong>Account Number:</strong> 18 64 37 71 41</p>
    <p><strong>Branch Code:</strong> 470010</p>
    <p><strong>Payment Reference:</strong> ${params.bookingReference}</p>
    <p><strong>Proof of Payment (WhatsApp):</strong> 069 909 0089</p>
  `;

  const smtpEmail = process.env.SMTP_EMAIL;
  const smtpPassword = process.env.SMTP_APP_PASSWORD;

  if (smtpEmail && smtpPassword) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: smtpEmail, pass: smtpPassword },
    });

    await transporter.sendMail({
      from: `"Nojozi Venue" <${smtpEmail}>`,
      to: recipients.join(', '),
      subject: `New Booking ${params.bookingReference} — ${params.clientName} (${params.eventDate})`,
      html: htmlSummary,
      attachments: [{ filename, content: params.pdfBuffer, contentType: 'application/pdf' }],
    });

    if (params.clientEmail) {
      await transporter.sendMail({
        from: `"Nojozi Venue" <${smtpEmail}>`,
        to: params.clientEmail,
        subject: `Your Nojozi Venue Quote & Invoice (${params.bookingReference})`,
        html: htmlSummary,
        attachments: [{ filename, content: params.pdfBuffer, contentType: 'application/pdf' }],
      });
    }
    return;
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const fromAddr = process.env.RESEND_FROM || 'bookings@nojozivenue.com';
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [...recipients, ...(params.clientEmail ? [params.clientEmail] : [])],
        subject: `Nojozi Venue Booking & Invoice — ${params.bookingReference}`,
        html: htmlSummary,
        attachments: [
          {
            filename,
            content: params.pdfBuffer.toString('base64'),
          },
        ],
      }),
    });
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (typeof res.setHeader === 'function') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const {
      clientName,
      clientEmail,
      clientPhone,
      eventType,
      eventDate,
      guestCount,
      cateringTier,
      cateringNotes = '',
      decorTheme,
      soundPackage,
      specialRequests,
    } = body;

    if (!clientName || !clientEmail || !clientPhone || !eventType || !eventDate) {
      return res.status(400).json({ error: 'Missing required booking fields.' });
    }

    if (Number(guestCount) > MAX_GUESTS) {
      return res.status(400).json({ error: `Maximum venue capacity is ${MAX_GUESTS} guests.` });
    }

    const totals = computeServerTotals(body);
    const bookingReference = `NJZ-${Date.now().toString().slice(-6)}`;

    const conn = await getDbConnection();
    try {
      await conn.query(
        `INSERT INTO bookings (
          booking_reference, client_name, client_email, client_phone,
          event_type, event_date, guest_count, catering_tier, catering_notes,
          decor_theme, sound_package, special_requests,
          estimated_total, deposit_due_now, balance_due, status, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid')`,
        [
          bookingReference,
          String(clientName).trim(),
          String(clientEmail).trim(),
          String(clientPhone).trim(),
          String(eventType).trim(),
          String(eventDate).slice(0, 10),
          totals.guests,
          String(cateringTier || 'No Separate Catering Tier (Use Included Meal or Self-Cater)'),
          String(cateringNotes || ''),
          String(decorTheme || 'No Decor Package'),
          String(soundPackage || 'No Sound Equipment'),
          String(specialRequests || ''),
          totals.estimatedTotal,
          totals.depositDueNow,
          totals.balanceDue,
        ]
      );
    } finally {
      await conn.end();
    }

    const pdfBuffer = await generateInvoicePdf({
      bookingReference,
      clientName: String(clientName).trim(),
      clientEmail: String(clientEmail).trim(),
      clientPhone: String(clientPhone).trim(),
      eventType: String(eventType).trim(),
      eventDate: String(eventDate).slice(0, 10),
      guests: totals.guests,
      cateringTier: String(cateringTier || 'No Separate Catering Tier (Use Included Meal or Self-Cater)'),
      cateringNotes: String(cateringNotes || ''),
      decorTheme: String(decorTheme || 'No Decor Package'),
      soundPackage: String(soundPackage || 'No Sound Equipment'),
      venueCost: totals.venueCost,
      cateringCost: totals.cateringCost,
      decorCost: totals.decorCost,
      soundCost: totals.soundCost,
      extrasCost: totals.extrasCost,
      estimatedTotal: totals.estimatedTotal,
      damageDeposit: totals.damageDeposit,
      fullTotalAmount: totals.fullTotalAmount,
      depositDueNow: totals.depositDueNow,
      totalUpfrontDue: totals.totalUpfrontDue,
      balanceDue: totals.balanceDue,
    });

    await sendBookingEmails({
      bookingReference,
      clientName: String(clientName).trim(),
      clientEmail: String(clientEmail).trim(),
      clientPhone: String(clientPhone).trim(),
      eventType: String(eventType).trim(),
      eventDate: String(eventDate).slice(0, 10),
      guests: totals.guests,
      cateringTier: String(cateringTier || 'No Separate Catering Tier (Use Included Meal or Self-Cater)'),
      cateringNotes: String(cateringNotes || ''),
      decorTheme: String(decorTheme || 'No Decor Package'),
      soundPackage: String(soundPackage || 'No Sound Equipment'),
      specialRequests: String(specialRequests || ''),
      totals,
      pdfBuffer,
    });

    return res.status(200).json({
      success: true,
      bookingReference,
      totals,
    });
  } catch (err: any) {
    console.error('submit-booking error:', err);
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
}