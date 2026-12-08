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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let connection: mysql.Connection | null = null;
  try {
    connection = await mysql.createConnection({
      host: process.env.MYSQL_HOST || process.env.DB_HOST,
      port: Number(process.env.MYSQL_PORT || process.env.DB_PORT || 4000),
      user: process.env.MYSQL_USER || process.env.DB_USER,
      password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD,
      database: process.env.MYSQL_DATABASE || process.env.DB_NAME || 'nojozi_venue',
      ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true,
      },
    });

    const [rows] = await (connection as any).execute(
      `SELECT event_date, event_type, status
       FROM bookings
       WHERE event_date IS NOT NULL
         AND LOWER(COALESCE(status, '')) != 'cancelled'
       ORDER BY event_date ASC`
    );

    const bookedDates = Array.isArray(rows)
      ? rows.map((r: any) => ({
          date: String(r.event_date).slice(0, 10),
          packageLabel: r.event_type || 'Reserved Event',
          status: r.status || 'confirmed',
        }))
      : [];

    return res.status(200).json({ bookedDates });
  } catch (error: any) {
    console.error('Availability lookup error:', error);
    return res.status(500).json({
      error: 'Could not load venue availability.',
      details: error?.message || 'Database error',
    });
  } finally {
    if (connection) await connection.end();
  }
}