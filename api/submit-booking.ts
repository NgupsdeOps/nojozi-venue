import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

declare const process: { env: Record<string, string | undefined> };
declare const fetch: (url: string, init?: any) => Promise<any>;

interface NodeBuffer extends Uint8Array {
  toString(encoding?: string): string;
}
declare const Buffer: {
  from(data: Uint8Array): NodeBuffer;
};

interface VercelRequest {
  method?: string;
  body?: Record<string, any> | string;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, any>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

const DAMAGE_DEPOSIT = 300;

function parseBody(body: VercelRequest['body']): Record<string, any> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

async function openTidbConnection(): Promise<mysql.Connection> {
  const host =
    process.env.MYSQL_HOST || process.env.DB_HOST || process.env.TIDB_HOST || '';
  const port = Number(
    process.env.MYSQL_PORT || process.env.DB_PORT || process.env.TIDB_PORT || 4000
  );
  const user =
    process.env.MYSQL_USER || process.env.DB_USER || process.env.TIDB_USER || '';
  const password =
    process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || process.env.TIDB_PASSWORD || '';
  const database =
    process.env.MYSQL_DATABASE ||
    process.env.DB_NAME ||
    process.env.TIDB_DATABASE ||
    'nojozi_venue';

  if (!host || !user || !password) {
    throw new Error('Database credentials are missing in Vercel environment variables.');
  }

  const attempts: mysql.ConnectionOptions[] = [
    { host, port, user, password, database, connectTimeout: 10000, ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } },
    { host, port, user, password, database, connectTimeout: 10000, ssl: { rejectUnauthorized: false } },
    { host, port, user, password, database, connectTimeout: 10000 },
  ];

  let lastError: any;
  for (const opts of attempts) {
    try {
      return await mysql.createConnection(opts);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

async function generateInvoicePdfBuffer(booking: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventDate: string;
  eventType: string;
  guestCount: number;
  subtotal: number;
  estimatedTotal: number;
  depositAmount: number;
  balanceAmount: number;
  specialRequests: string;
}): Promise<NodeBuffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const dark = rgb(0.17, 0.15, 0.13);
  const muted = rgb(0.42, 0.38, 0.34);
  const gold = rgb(0.72, 0.53, 0.18);
  const cream = rgb(0.98, 0.96, 0.94);
  const line = rgb(0.88, 0.84, 0.78);

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 115,
    width,
    height: 115,
    color: cream,
  });

  page.drawText('NOJOZI VENUE', {
    x: 48,
    y: height - 52,
    size: 24,
    font: serifBold,
    color: dark,
  });

  page.drawText('18 Milner Drive, Kibler Park, Johannesburg South', {
    x: 48,
    y: height - 72,
    size: 10,
    font: sans,
    color: muted,
  });

  page.drawText('Tel / WhatsApp: 069 909 0089  |  Email: nojozirestaurant@gmail.com', {
    x: 48,
    y: height - 88,
    size: 10,
    font: sans,
    color: muted,
  });

  page.drawText('QUOTE & INVOICE', {
    x: width - 195,
    y: height - 52,
    size: 15,
    font: sansBold,
    color: gold,
  });

  page.drawText(`Ref: ${booking.bookingReference}`, {
    x: width - 195,
    y: height - 72,
    size: 10,
    font: sansBold,
    color: dark,
  });

  const issuedDate = new Date().toISOString().slice(0, 10);
  page.drawText(`Issued: ${issuedDate}`, {
    x: width - 195,
    y: height - 88,
    size: 10,
    font: sans,
    color: muted,
  });

  let y = height - 150;

  // Client & Event Details
  page.drawText('BILLED TO', { x: 48, y, size: 9, font: sansBold, color: gold });
  page.drawText('EVENT DETAILS', { x: 315, y, size: 9, font: sansBold, color: gold });
  y -= 18;

  page.drawText(booking.clientName, { x: 48, y, size: 11, font: sansBold, color: dark });
  page.drawText(`Event Date: ${booking.eventDate}`, { x: 315, y, size: 11, font: sansBold, color: dark });
  y -= 16;

  page.drawText(`Phone: ${booking.clientPhone || 'Not provided'}`, { x: 48, y, size: 10, font: sans, color: muted });
  page.drawText(`Guests: ${booking.guestCount} guests`, { x: 315, y, size: 10, font: sans, color: muted });
  y -= 16;

  page.drawText(`Email: ${booking.clientEmail || 'Not provided'}`, { x: 48, y, size: 10, font: sans, color: muted });
  page.drawText('Status: Pending Deposit Confirmation', { x: 315, y, size: 10, font: sans, color: muted });

  y -= 34;

  // Table Header
  page.drawRectangle({
    x: 48,
    y: y - 6,
    width: width - 96,
    height: 24,
    color: cream,
  });
  page.drawText('DESCRIPTION', { x: 56, y: y + 2, size: 9, font: sansBold, color: dark });
  page.drawText('AMOUNT (ZAR)', { x: width - 140, y: y + 2, size: 9, font: sansBold, color: dark });

  y -= 28;

  // Row 1: Venue Package & Services
  const packageLabel = booking.eventType.slice(0, 62);
  page.drawText(packageLabel, { x: 56, y, size: 10.5, font: sans, color: dark });
  page.drawText(`R ${booking.subtotal.toLocaleString()}`, {
    x: width - 140,
    y,
    size: 10.5,
    font: sans,
    color: dark,
  });

  y -= 14;
  page.drawLine({
    start: { x: 48, y },
    end: { x: width - 48, y },
    thickness: 0.7,
    color: line,
  });

  y -= 20;

  // Row 2: Refundable Damage Deposit
  page.drawText('Refundable Damage Deposit (Mandatory Venue Security)', {
    x: 56,
    y,
    size: 10.5,
    font: sans,
    color: dark,
  });
  page.drawText(`R ${DAMAGE_DEPOSIT.toLocaleString()}`, {
    x: width - 140,
    y,
    size: 10.5,
    font: sans,
    color: dark,
  });

  y -= 14;
  page.drawLine({
    start: { x: 48, y },
    end: { x: width - 48, y },
    thickness: 1,
    color: dark,
  });

  y -= 26;

  // Totals Section
  page.drawText('FULL TOTAL AMOUNT (INCL. R300 DAMAGE DEPOSIT):', {
    x: 165,
    y,
    size: 10.5,
    font: sansBold,
    color: dark,
  });
  page.drawText(`R ${booking.estimatedTotal.toLocaleString()}`, {
    x: width - 140,
    y,
    size: 12,
    font: sansBold,
    color: dark,
  });

  y -= 22;
  page.drawText('50% Deposit Required to Secure Date:', {
    x: 230,
    y,
    size: 10,
    font: sansBold,
    color: gold,
  });
  page.drawText(`R ${booking.depositAmount.toLocaleString()}`, {
    x: width - 140,
    y,
    size: 10.5,
    font: sansBold,
    color: gold,
  });

  y -= 20;
  page.drawText('Remaining 50% Balance (Due Prior to Event):', {
    x: 205,
    y,
    size: 10,
    font: sans,
    color: muted,
  });
  page.drawText(`R ${booking.balanceAmount.toLocaleString()}`, {
    x: width - 140,
    y,
    size: 10,
    font: sans,
    color: muted,
  });

  if (booking.specialRequests) {
    y -= 36;
    page.drawText('CLIENT NOTES & SPECIAL REQUESTS', {
      x: 48,
      y,
      size: 9,
      font: sansBold,
      color: gold,
    });
    y -= 16;
    page.drawText(booking.specialRequests.slice(0, 95), {
      x: 48,
      y,
      size: 10,
      font: sans,
      color: dark,
    });
  }

  // Footer Terms
  page.drawLine({
    start: { x: 48, y: 95 },
    end: { x: width - 48, y: 95 },
    thickness: 0.7,
    color: line,
  });
  page.drawText(
    'Please quote your booking reference on all payments and WhatsApp correspondence.',
    { x: 48, y: 78, size: 9, font: sans, color: muted }
  );
  page.drawText(
    'The R300 damage deposit is refunded after post-event inspection confirms no venue damage.',
    { x: 48, y: 64, size: 9, font: sans, color: muted }
  );

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  attachmentFilename?: string;
  attachmentBuffer?: ReturnType<typeof Buffer.from>;
}): Promise<{ ok: boolean; provider?: string; error?: string }> {
  const smtpUser = (process.env.SMTP_EMAIL || process.env.EMAIL_USER || '').trim();
  const smtpPass = (process.env.SMTP_APP_PASSWORD || process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  const attachments =
    params.attachmentFilename && params.attachmentBuffer
      ? [
          {
            filename: params.attachmentFilename,
            content: params.attachmentBuffer,
            contentType: 'application/pdf',
          },
        ]
      : undefined;

  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"Nojozi Venue" <${smtpUser}>`,
        to: params.to,
        replyTo: params.replyTo || smtpUser,
        subject: params.subject,
        html: params.html,
        attachments,
      });

      return { ok: true, provider: 'smtp' };
    } catch (smtpErr: any) {
      console.error(`SMTP failed for ${params.to}:`, smtpErr?.message || smtpErr);
      if (!process.env.RESEND_API_KEY) {
        return { ok: false, provider: 'smtp', error: smtpErr?.message || 'SMTP send failed' };
      }
    }
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const fromEmail = (
        process.env.RESEND_FROM_EMAIL || 'Nojozi Venue <onboarding@resend.dev>'
      ).trim();

      const resendAttachments =
        params.attachmentFilename && params.attachmentBuffer
          ? [
              {
                filename: params.attachmentFilename,
                content: params.attachmentBuffer.toString('base64'),
              },
            ]
          : undefined;

      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          reply_to: params.replyTo || undefined,
          subject: params.subject,
          html: params.html,
          attachments: resendAttachments,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        return { ok: false, provider: 'resend', error: errText };
      }

      return { ok: true, provider: 'resend' };
    } catch (resendErr: any) {
      return {
        ok: false,
        provider: 'resend',
        error: resendErr?.message || 'Resend request failed',
      };
    }
  }

  return { ok: false, error: 'Neither SMTP_EMAIL/SMTP_APP_PASSWORD nor RESEND_API_KEY is configured.' };
}

async function dispatchBookingNotifications(booking: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventDate: string;
  eventType: string;
  guestCount: number;
  subtotal: number;
  estimatedTotal: number;
  depositAmount: number;
  balanceAmount: number;
  specialRequests: string;
}) {
  const configuredOwners = (process.env.BOOKING_NOTIFY_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));

  const ownerRecipients = Array.from(
    new Set([
      ...configuredOwners,
      'madixstudio@gmail.com',
      'nojozirestaurant@gmail.com',
    ])
  );

  let pdfBuffer: ReturnType<typeof Buffer.from> | undefined;
  const pdfFilename = `Nojozi-Venue-Invoice-${booking.bookingReference}.pdf`;

  try {
    pdfBuffer = await generateInvoicePdfBuffer(booking);
  } catch (pdfErr: any) {
    console.error('Invoice PDF generation error:', pdfErr?.message || pdfErr);
  }

  const summaryRows = `
    <tr><td style="padding:6px 0;color:#6b6257;">Reference:</td><td style="padding:6px 0;font-weight:bold;">${booking.bookingReference}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Client Name:</td><td style="padding:6px 0;">${booking.clientName}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Phone / WhatsApp:</td><td style="padding:6px 0;">${booking.clientPhone || 'Not provided'}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Client Email:</td><td style="padding:6px 0;">${booking.clientEmail || 'Not provided'}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Event Date:</td><td style="padding:6px 0;">${booking.eventDate}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Package / Event:</td><td style="padding:6px 0;">${booking.eventType}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Guests:</td><td style="padding:6px 0;">${booking.guestCount}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Services Subtotal:</td><td style="padding:6px 0;">R ${booking.subtotal.toLocaleString()}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Refundable Damage Deposit:</td><td style="padding:6px 0;">R ${DAMAGE_DEPOSIT.toLocaleString()}</td></tr>
    <tr><td style="padding:8px 0;border-top:1px solid #e5dccb;font-weight:bold;">Full Total Amount:</td><td style="padding:8px 0;border-top:1px solid #e5dccb;font-weight:bold;font-size:16px;">R ${booking.estimatedTotal.toLocaleString()}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">50% Deposit Required:</td><td style="padding:6px 0;">R ${booking.depositAmount.toLocaleString()}</td></tr>
    <tr><td style="padding:6px 0;color:#6b6257;">Notes / Requests:</td><td style="padding:6px 0;">${booking.specialRequests || 'None'}</td></tr>
  `;

  const results: Record<string, any> = {};

  const ownerHtml = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:24px;background:#faf6f0;border:1px solid #e5dccb;color:#2b2620;">
      <h2 style="margin-top:0;">New Venue Quote Request — ${booking.bookingReference}</h2>
      <p style="font-family:Arial,sans-serif;font-size:14px;">A new booking quote has been logged into your Nojozi Venue admin dashboard. The official PDF quote/invoice is attached.</p>
      <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${summaryRows}</table>
    </div>
  `;

  for (const recipient of ownerRecipients) {
    results[recipient] = await sendSingleEmail({
      to: recipient,
      subject: `New Booking Quote (${booking.bookingReference}) — ${booking.clientName} on ${booking.eventDate}`,
      html: ownerHtml,
      replyTo: booking.clientEmail.includes('@') ? booking.clientEmail : undefined,
      attachmentFilename: pdfBuffer ? pdfFilename : undefined,
      attachmentBuffer: pdfBuffer,
    });
  }

  const cleanClientEmail = booking.clientEmail.trim().toLowerCase();
  if (cleanClientEmail && cleanClientEmail.includes('@') && !ownerRecipients.includes(cleanClientEmail)) {
    const clientHtml = `
      <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:24px;background:#faf6f0;border:1px solid #e5dccb;color:#2b2620;">
        <h2 style="margin-top:0;">Your Nojozi Venue Quote — ${booking.bookingReference}</h2>
        <p style="font-family:Arial,sans-serif;font-size:14px;">Hi ${booking.clientName}, thank you for requesting a quote with Nojozi Venue (18 Milner Drive, Kibler Park). Please find your official quote/invoice PDF attached, along with a summary below:</p>
        <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${summaryRows}</table>
        <p style="font-family:Arial,sans-serif;font-size:13px;color:#6b6257;margin-top:18px;">
          To secure your date, please reply to this email or message our coordinator on WhatsApp (069 909 0089) with your reference <strong>${booking.bookingReference}</strong>.
        </p>
      </div>
    `;
    results.client = await sendSingleEmail({
      to: cleanClientEmail,
      subject: `Nojozi Venue Quote & Invoice (${booking.bookingReference}) — ${booking.eventDate}`,
      html: clientHtml,
      replyTo: 'nojozirestaurant@gmail.com',
      attachmentFilename: pdfBuffer ? pdfFilename : undefined,
      attachmentBuffer: pdfBuffer,
    });
  }

  const failedEntries = Object.entries(results).filter(([, r]) => !r.ok);

  return {
    emailSent: failedEntries.length === 0,
    pdfAttached: Boolean(pdfBuffer),
    details: results,
    emailError:
      failedEntries
        .map(([target, r]) => `${target} (${r.provider}): ${r.error}`)
        .join(' | ') || null,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let connection: mysql.Connection | null = null;

  try {
    const payload = parseBody(req.body);

    const clientName = String(payload.clientName ?? payload.client_name ?? '').trim();
    const clientEmail = String(payload.clientEmail ?? payload.client_email ?? '').trim();
    const clientPhone = String(payload.clientPhone ?? payload.client_phone ?? '').trim();
    const eventDate = String(payload.eventDate ?? payload.event_date ?? '').trim();
    const eventType = String(
      payload.eventType ?? payload.event_type ?? payload.eventPackageLabel ?? 'Event Booking'
    ).trim();
    const guestCount = Math.max(1, Number(payload.guestCount ?? payload.guest_count ?? 1) || 1);
    const specialRequests = String(
      payload.specialRequests ?? payload.special_requests ?? ''
    ).trim();
    const cateringNotes = String(
      payload.cateringNotes ?? payload.catering_notes ?? ''
    ).trim();

    const rawEstimated = Number(payload.estimatedTotal ?? payload.estimated_total ?? 0) || 0;
    const estimatedTotal =
      rawEstimated >= DAMAGE_DEPOSIT ? rawEstimated : rawEstimated + DAMAGE_DEPOSIT;
    const subtotal = Math.max(0, estimatedTotal - DAMAGE_DEPOSIT);
    const depositAmount = Math.round(estimatedTotal * 0.5);
    const balanceAmount = estimatedTotal - depositAmount;

    const selectedExtras =
      typeof payload.selectedExtras === 'string'
        ? payload.selectedExtras
        : JSON.stringify(payload.selectedExtras ?? payload.selected_extras ?? []);

    const bookingReference = String(
      payload.bookingReference ??
        payload.booking_reference ??
        `NJZ-${Date.now().toString().slice(-6)}`
    ).trim();

    if (!clientName || !eventDate) {
      return res.status(400).json({ error: 'Please enter your name and event date.' });
    }

    connection = await openTidbConnection();

    const [columnRows] = await (connection as any).execute('SHOW COLUMNS FROM bookings');
    const colList = Array.isArray(columnRows) ? columnRows : [];
    const existingCols = new Set<string>(
      colList.map((row: any) => String(row.Field || row.field || ''))
    );

    const candidateValues: Record<string, any> = {
      booking_reference: bookingReference,
      client_name: clientName,
      client_email: clientEmail,
      client_phone: clientPhone,
      event_date: eventDate,
      event_type: eventType,
      event_package: eventType,
      guest_count: guestCount,
      estimated_total: estimatedTotal,
      total_amount: estimatedTotal,
      selected_extras: selectedExtras,
      special_requests: specialRequests,
      catering_notes: cateringNotes,
      status: 'pending',
      payment_status: 'unpaid',
    };

    for (const row of colList) {
      const field = String(row.Field || row.field || '');
      const isNull = String(row.Null || row.null || '').toUpperCase() === 'YES';
      const hasDefault = row.Default !== null && row.Default !== undefined;
      const extra = String(row.Extra || row.extra || '').toLowerCase();
      if (!field || isNull || hasDefault || extra.includes('auto_increment')) continue;
      if (!(field in candidateValues) || candidateValues[field] === undefined || candidateValues[field] === null) {
        const colType = String(row.Type || row.type || '').toLowerCase();
        candidateValues[field] =
          colType.includes('int') || colType.includes('decimal') || colType.includes('float') || colType.includes('double')
            ? 0
            : '';
      }
    }

    const insertCols: string[] = [];
    const placeholders: string[] = [];
    const params: any[] = [];

    for (const [col, val] of Object.entries(candidateValues)) {
      if (existingCols.has(col)) {
        insertCols.push(col);
        placeholders.push('?');
        params.push(val);
      }
    }

    const sql = `INSERT INTO bookings (${insertCols.join(', ')}) VALUES (${placeholders.join(', ')})`;
    const [result] = await (connection as any).execute(sql, params);

    const emailStatus = await dispatchBookingNotifications({
      bookingReference,
      clientName,
      clientEmail,
      clientPhone,
      eventDate,
      eventType,
      guestCount,
      subtotal,
      estimatedTotal,
      depositAmount,
      balanceAmount,
      specialRequests,
    });

    return res.status(200).json({
      success: true,
      bookingReference,
      estimatedTotal,
      insertId: result?.insertId ?? null,
      emailSent: emailStatus.emailSent,
      pdfAttached: emailStatus.pdfAttached,
      emailError: emailStatus.emailError,
      emailDetails: emailStatus.details,
    });
  } catch (error: any) {
    console.error('submit-booking error:', error);
    return res.status(500).json({
      error: error?.sqlMessage || error?.message || 'Failed to submit booking.',
      code: error?.code || null,
    });
  } finally {
    if (connection) {
      try {
        await connection.end();
      } catch {
        // ignore close errors
      }
    }
  }
}