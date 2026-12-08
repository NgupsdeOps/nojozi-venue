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
      return res.status(200).json({ bookedDates: [] });
    }

    connection = await openTidbConnection({
      host,
      port,
      user,
      password,
      database,
    });

    const [rows] = await (connection as any).execute(
      `SELECT event_date, event_type, status
       FROM bookings
       WHERE event_date IS NOT NULL
         AND LOWER(COALESCE(status, '')) NOT IN ('cancelled', 'canceled', 'rejected')
       ORDER BY event_date ASC`
    );

    const bookedDates = Array.isArray(rows)
      ? rows
          .map((r: any) => {
            const rawDate = r.event_date;
            const formattedDate =
              rawDate instanceof Date
                ? rawDate.toISOString().slice(0, 10)
                : String(rawDate).slice(0, 10);
            return {
              date: formattedDate,
              packageLabel: r.event_type || 'Reserved Event',
              status: r.status || 'confirmed',
            };
          })
          .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
      : [];

    return res.status(200).json({ bookedDates });
  } catch (error: any) {
    console.error('availability error:', error);
    return res.status(500).json({
      error: error?.sqlMessage || error?.message || 'Failed to load availability.',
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