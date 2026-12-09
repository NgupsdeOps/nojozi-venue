import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';

declare const process: { env: Record<string, string | undefined> };
declare const fetch: (url: string, init?: any) => Promise<any>;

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

async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ ok: boolean; provider?: string; error?: string }> {
  const smtpUser = (process.env.SMTP_EMAIL || process.env.EMAIL_USER || '').trim();
  const smtpPass = (process.env.SMTP_APP_PASSWORD || process.env.EMAIL_PASS || '').replace(/\s+/g, '');

  // 1. Primary: Gmail SMTP via Nodemailer (delivers to any external email address)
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
      });

      return { ok: true, provider: 'smtp' };
    } catch (smtpErr: any) {
      console.error(`SMTP failed for ${params.to}:`, smtpErr?.message || smtpErr);
      // Fall through to Resend if configured
      if (!process.env.RESEND_API_KEY) {
        return { ok: false, provider: 'smtp', error: smtpErr?.message || 'SMTP send failed' };
      }
    }
  }

  // 2. Fallback: Resend API
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const fromEmail = (
        process.env.RESEND_FROM_EMAIL || 'Nojozi Venue <onboarding@resend.dev>'
      ).trim();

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

  // 1. Send notification to ALL owner/admin addresses
  const ownerHtml = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:24px;background:#faf6f0;border:1px solid #e5dccb;color:#2b2620;">
      <h2 style="margin-top:0;">New Venue Quote Request — ${booking.bookingReference}</h2>
      <p style="font-family:Arial,sans-serif;font-size:14px;">A new booking quote has been logged into your Nojozi Venue admin dashboard.</p>
      <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${summaryRows}</table>
    </div>
  `;

  for (const recipient of ownerRecipients) {
    results[recipient] = await sendSingleEmail({
      to: recipient,
      subject: `New Booking Quote (${booking.bookingReference}) — ${booking.clientName} on ${booking.eventDate}`,
      html: ownerHtml,
      replyTo: booking.clientEmail.includes('@') ? booking.clientEmail : undefined,
    });
  }

  // 2. Send confirmation copy to Client (if they entered a distinct email)
  const cleanClientEmail = booking.clientEmail.trim().toLowerCase();
  if (cleanClientEmail && cleanClientEmail.includes('@') && !ownerRecipients.includes(cleanClientEmail)) {
    const clientHtml = `
      <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;padding:24px;background:#faf6f0;border:1px solid #e5dccb;color:#2b2620;">
        <h2 style="margin-top:0;">Your Nojozi Venue Quote — ${booking.bookingReference}</h2>
        <p style="font-family:Arial,sans-serif;font-size:14px;">Hi ${booking.clientName}, thank you for requesting a quote with Nojozi Venue (18 Milner Drive, Kibler Park). Here is a summary of your estimate:</p>
        <table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${summaryRows}</table>
        <p style="font-family:Arial,sans-serif;font-size:13px;color:#6b6257;margin-top:18px;">
          To secure your date, please reply to this email or message our coordinator on WhatsApp (069 909 0089) with your reference <strong>${booking.bookingReference}</strong>.
        </p>
      </div>
    `;
    results.client = await sendSingleEmail({
      to: cleanClientEmail,
      subject: `Nojozi Venue Quote Confirmation (${booking.bookingReference}) — ${booking.eventDate}`,
      html: clientHtml,
      replyTo: 'nojozirestaurant@gmail.com',
    });
  }

  const failedEntries = Object.entries(results).filter(([, r]) => !r.ok);

  return {
    emailSent: failedEntries.length === 0,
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
      specialRequests,
    });

    return res.status(200).json({
      success: true,
      bookingReference,
      estimatedTotal,
      insertId: result?.insertId ?? null,
      emailSent: emailStatus.emailSent,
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