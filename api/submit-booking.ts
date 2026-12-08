import mysql from 'mysql2/promise';

declare const process: { env: Record<string, string | undefined> };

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
        error: 'Missing required booking fields (clientName and eventDate are required).',
      });
    }

    const host =
      process.env.MYSQL_HOST || process.env.DB_HOST || process.env.TIDB_HOST;
    const port = Number(
      process.env.MYSQL_PORT || process.env.DB_PORT || process.env.TIDB_PORT || 4000
    );
    const user =
      process.env.MYSQL_USER || process.env.DB_USER || process.env.TIDB_USER;
    const password =
      process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD || process.env.TIDB_PASSWORD;
    const database =
      process.env.MYSQL_DATABASE ||
      process.env.DB_NAME ||
      process.env.TIDB_DATABASE ||
      'nojozi_venue';

    if (!host || !user || !password) {
      return res.status(500).json({
        error: 'Database environment variables are not configured on the server.',
        missing: {
          host: !host,
          user: !user,
          password: !password,
          database: !database,
        },
      });
    }

    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true,
      },
    });

    const [columnRows] = await (connection as any).execute('SHOW COLUMNS FROM bookings');
    const existingCols = new Set<string>(
      Array.isArray(columnRows)
        ? columnRows.map((row: any) => String(row.Field || row.field || ''))
        : []
    );

    const candidateValues: Record<string, any> = {
      booking_reference: bookingReference,
      client_name: clientName,
      client_email: clientEmail,
      client_phone: clientPhone,
      event_date: eventDate,
      event_type: eventType,
      guest_count: guestCount,
      estimated_total: estimatedTotal,
      selected_extras: selectedExtras,
      status: 'pending',
      payment_status: 'unpaid',
    };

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
        error: 'No matching columns found in bookings table.',
        columnsFound: Array.from(existingCols),
      });
    }

    const sql = `INSERT INTO bookings (${insertCols.join(', ')}) VALUES (${placeholders.join(', ')})`;
    const [result] = await (connection as any).execute(sql, params);

    return res.status(200).json({
      success: true,
      bookingReference,
      estimatedTotal,
      insertId: result?.insertId ?? null,
    });
  } catch (error: any) {
    console.error('submit-booking error:', error);
    return res.status(500).json({
      error: 'Failed to submit booking.',
      details: error?.sqlMessage || error?.message || 'Unknown server error',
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