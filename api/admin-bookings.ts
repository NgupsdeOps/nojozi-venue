import mysql from 'mysql2/promise';

declare const process: { env: Record<string, string | undefined> };

interface VercelRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: Record<string, any> | string;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, any>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-admin-password');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let connection: mysql.Connection | null = null;

  try {
    connection = await openTidbConnection();
    const [columnRows] = await (connection as any).execute('SHOW COLUMNS FROM bookings');
    const colList = Array.isArray(columnRows) ? columnRows : [];
    const existingCols = new Set<string>(
      colList.map((row: any) => String(row.Field || row.field || ''))
    );

    if (req.method === 'GET') {
      const [rows] = await (connection as any).execute('SELECT * FROM bookings ORDER BY id DESC');
      const bookings = Array.isArray(rows)
        ? rows.map((r: any, index: number) => {
            const rawDate = r.event_date;
            const formattedDate =
              rawDate instanceof Date
                ? rawDate.toISOString().slice(0, 10)
                : String(rawDate || '').slice(0, 10);
            const total = Number(r.estimated_total ?? r.total_amount ?? 0) || 0;

            return {
              ...r,
              id: r.id ?? index + 1,
              bookingReference: r.booking_reference || `NJZ-${r.id ?? index + 1}`,
              booking_reference: r.booking_reference || `NJZ-${r.id ?? index + 1}`,
              clientName: r.client_name || '',
              client_name: r.client_name || '',
              clientEmail: r.client_email || '',
              client_email: r.client_email || '',
              clientPhone: r.client_phone || '',
              client_phone: r.client_phone || '',
              eventDate: formattedDate,
              event_date: formattedDate,
              eventType: r.event_type || r.event_package || 'Event Booking',
              event_type: r.event_type || r.event_package || 'Event Booking',
              guestCount: Number(r.guest_count ?? 1) || 1,
              guest_count: Number(r.guest_count ?? 1) || 1,
              estimatedTotal: total,
              estimated_total: total,
              status: r.status || 'pending',
              paymentStatus: r.payment_status || 'unpaid',
              payment_status: r.payment_status || 'unpaid',
              specialRequests: r.special_requests || '',
              special_requests: r.special_requests || '',
            };
          })
        : [];

      return res.status(200).json({ bookings, data: bookings });
    }

    if (req.method === 'POST') {
      const payload = parseBody(req.body);
      const clientName = String(payload.clientName ?? payload.client_name ?? 'Offline Contact').trim() || 'Offline Contact';
      const clientEmail = String(payload.clientEmail ?? payload.client_email ?? '').trim();
      const clientPhone = String(payload.clientPhone ?? payload.client_phone ?? '').trim();
      const eventDate = String(payload.eventDate ?? payload.event_date ?? '').trim();
      const eventType = String(
        payload.eventType ?? payload.event_type ?? 'Private Function [Offline Contact]'
      ).trim();
      const guestCount = Math.max(1, Number(payload.guestCount ?? payload.guest_count ?? 30) || 30);
      const estimatedTotal = Math.max(0, Number(payload.estimatedTotal ?? payload.estimated_total ?? payload.agreedAmount ?? 0) || 0);
      const status = String(payload.status ?? 'confirmed').trim() || 'confirmed';
      const paymentStatus = String(
        payload.paymentStatus ?? payload.payment_status ?? 'deposit_paid'
      ).trim() || 'deposit_paid';
      const specialRequests = String(
        payload.specialRequests ?? payload.special_requests ?? payload.internalNotes ?? 'Logged offline'
      ).trim();
      const bookingReference = String(
        payload.bookingReference ??
          payload.booking_reference ??
          `NJZ-OFF-${Date.now().toString().slice(-5)}`
      ).trim();

      if (!eventDate) {
        return res.status(400).json({ error: 'Event date is required.' });
      }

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
        selected_extras: '[]',
        special_requests: specialRequests,
        catering_notes: specialRequests,
        status,
        payment_status: paymentStatus,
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

      return res.status(200).json({
        success: true,
        id: result?.insertId ?? null,
        bookingReference,
      });
    }

    if (req.method === 'PATCH' || req.method === 'PUT') {
      const payload = parseBody(req.body);
      const id = payload.id;
      const bookingReference = String(
        payload.bookingReference ?? payload.booking_reference ?? ''
      ).trim();

      if (!id && !bookingReference) {
        return res.status(400).json({ error: 'Booking id or bookingReference is required.' });
      }

      const updates: string[] = [];
      const params: any[] = [];

      if (payload.status !== undefined && existingCols.has('status')) {
        updates.push('status = ?');
        params.push(String(payload.status).trim());
      }

      const nextPayment = payload.paymentStatus ?? payload.payment_status;
      if (nextPayment !== undefined && existingCols.has('payment_status')) {
        updates.push('payment_status = ?');
        params.push(String(nextPayment).trim());
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No status or payment_status provided.' });
      }

      const whereClause = id ? 'id = ?' : 'booking_reference = ?';
      params.push(id ? id : bookingReference);

      const sql = `UPDATE bookings SET ${updates.join(', ')} WHERE ${whereClause}`;
      await (connection as any).execute(sql, params);

      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('admin-bookings error:', error);
    return res.status(500).json({
      error: error?.sqlMessage || error?.message || 'Admin bookings operation failed.',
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