import mysql from 'mysql2/promise';
import { createInvoicePdfBuffer } from './generateInvoicePdf.js';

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

async function openTidbConnection(config: {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}): Promise<mysql.Connection> {
  const attempts: mysql.ConnectionOptions[] = [
    {
      ...config,
      connectTimeout: 10000,
      ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    },
    {
      ...config,
      connectTimeout: 10000,
      ssl: { rejectUnauthorized: false },
    },
    {
      ...config,
      connectTimeout: 10000,
    },
  ];

  let lastError: any;
  for (const options of attempts) {
    try {
      return await mysql.createConnection(options);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

async function sendBookingEmailIfConfigured(params: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventDate: string;
  eventType: string;
  guestCount: number;
  estimatedTotal: number;
  specialRequests: string;
  rawPayload: Record<string, any>;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  const adminEmail =
    process.env.BOOKING_NOTIFY_EMAIL ||
    process.env.ADMIN_EMAIL ||
    'nojozirestaurant@gmail.com';
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || 'Nojozi Venue <onboarding@resend.dev>';

  const recipients = Array.from(
    new Set([adminEmail, params.clientEmail].filter((e) => e && e.includes('@')))
  );
  if (recipients.length === 0) return;

  let attachments: any[] = [];
  try {
    const pdfBuffer = createInvoicePdfBuffer({
      ...params.rawPayload,
      bookingReference: params.bookingReference,
      clientName: params.clientName,
      clientEmail: params.clientEmail,
      clientPhone: params.clientPhone,
      eventDate: params.eventDate,
      eventPackageLabel: params.eventType,
      guestCount: params.guestCount,
      estimatedTotal: params.estimatedTotal,
    });
    attachments = [
      {
        filename: `${params.bookingReference}.pdf`,
        content: pdfBuffer.toString('base64'),
      },
    ];
  } catch (pdfErr) {
    console.warn('Email PDF attachment skipped:', pdfErr);
  }

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #222;">
      <h2>New Booking Request — ${params.bookingReference}</h2>
      <p><strong>Client:</strong> ${params.clientName} (${params.clientPhone || '-'} | ${params.clientEmail || '-'})</p>
      <p><strong>Package / Event:</strong> ${params.eventType}</p>
      <p><strong>Event Date:</strong> ${params.eventDate}</p>
      <p><strong>Guests:</strong> ${params.guestCount}</p>
      <p><strong>Full Total (Incl. R300 Damage Deposit):</strong> R ${params.estimatedTotal.toLocaleString()}</p>
      <p><strong>Special Requests:</strong> ${params.specialRequests || 'None'}</p>
    </div>
  `;

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: recipients,
      subject: `Booking Quotation & Invoice — ${params.bookingReference} (${params.eventDate})`,
      html,
      attachments,
    }),
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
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
      return res.status(400).json({
        error: 'Please enter your name and event date.',
      });
    }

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
      return res.status(500).json({
        error: 'Database credentials are missing in Vercel environment variables.',
      });
    }

    connection = await openTidbConnection({
      host,
      port,
      user,
      password,
      database,
    });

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

    // Ensure any required NOT NULL column without a default gets a safe fallback value
    for (const row of colList) {
      const field = String(row.Field || row.field || '');
      const isNull = String(row.Null || row.null || '').toUpperCase() === 'YES';
      const hasDefault = row.Default !== null && row.Default !== undefined;
      const extra = String(row.Extra || row.extra || '').toLowerCase();
      if (!field || isNull || hasDefault || extra.includes('auto_increment')) continue;
      if (!(field in candidateValues) || candidateValues[field] === undefined || candidateValues[field] === null) {
        const colType = String(row.Type || row.type || '').toLowerCase();
        if (colType.includes('int') || colType.includes('decimal') || colType.includes('float') || colType.includes('double')) {
          candidateValues[field] = 0;
        } else {
          candidateValues[field] = '';
        }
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

    if (insertCols.length === 0) {
      return res.status(500).json({
        error: 'Bookings table has no matching columns.',
      });
    }

    const sql = `INSERT INTO bookings (${insertCols.join(', ')}) VALUES (${placeholders.join(', ')})`;
    const [result] = await (connection as any).execute(sql, params);

    try {
      await sendBookingEmailIfConfigured({
        bookingReference,
        clientName,
        clientEmail,
        clientPhone,
        eventDate,
        eventType,
        guestCount,
        estimatedTotal,
        specialRequests,
        rawPayload: payload,
      });
    } catch (emailErr) {
      console.error('Booking email error:', emailErr);
    }

    return res.status(200).json({
      success: true,
      bookingReference,
      estimatedTotal,
      insertId: result?.insertId ?? null,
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