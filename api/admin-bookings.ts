import mysql from 'mysql2/promise';

declare const process: { env: Record<string, string | undefined> };

interface VercelRequest {
  method?: string;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, any>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let connection: mysql.Connection | null = null;

  try {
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

    const [rows] = await (connection as any).execute(
      `SELECT *
       FROM bookings
       ORDER BY id DESC`
    );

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
            clientEmail: r.client_email || '',
            clientPhone: r.client_phone || '',
            eventDate: formattedDate,
            event_date: formattedDate,
            eventType: r.event_type || r.event_package || 'Event Booking',
            guestCount: Number(r.guest_count ?? 1) || 1,
            estimatedTotal: total,
            estimated_total: total,
            status: r.status || 'pending',
            paymentStatus: r.payment_status || 'unpaid',
            specialRequests: r.special_requests || '',
          };
        })
      : [];

    return res.status(200).json({ bookings, data: bookings });
  } catch (error: any) {
    console.error('admin-bookings error:', error);
    return res.status(500).json({
      error: error?.sqlMessage || error?.message || 'Failed to load admin bookings.',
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