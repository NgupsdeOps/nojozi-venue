import mysql from 'mysql2/promise';

declare const process: { env: Record<string, string | undefined> };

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

function isAuthorized(req: VercelRequest): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return true; // Set ADMIN_PASSWORD in Vercel env vars to enforce auth
  const headerVal = req.headers?.['x-admin-password'];
  const provided = Array.isArray(headerVal) ? headerVal[0] : headerVal;
  return Boolean(provided && provided === expected);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (res.setHeader) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-password');
  }

  if (req.method === 'OPTIONS') {
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'GET') {
    const conn = await getDbConnection();
    try {
      const [rows]: any = await conn.query(
        `SELECT id, active, title, message, promo_code, cta_label, cta_link, updated_at
         FROM announcements WHERE id = 1 LIMIT 1`
      );
      const row = Array.isArray(rows) && rows[0] ? rows[0] : null;
      return res.status(200).json({
        announcement: row
          ? {
              active: Boolean(row.active),
              title: row.title || '',
              message: row.message || '',
              promoCode: row.promo_code || '',
              ctaLabel: row.cta_label || 'Build Your Quote',
              ctaLink: row.cta_link || '/quote',
              updatedAt: row.updated_at,
            }
          : {
              active: false,
              title: '',
              message: '',
              promoCode: '',
              ctaLabel: 'Build Your Quote',
              ctaLink: '/quote',
            },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load announcement' });
    } finally {
      await conn.end();
    }
  }

  if (req.method === 'PUT') {
    if (!isAuthorized(req)) {
      return res.status(401).json({ error: 'Unauthorized admin passcode' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const active = body.active ? 1 : 0;
    const title = String(body.title || 'Specials & Notices').trim().slice(0, 160);
    const message = String(body.message || '').trim().slice(0, 1000);
    const promoCode = String(body.promoCode || '').trim().slice(0, 60);
    const ctaLabel = String(body.ctaLabel || 'Build Your Quote').trim().slice(0, 60);
    const ctaLink = String(body.ctaLink || '/quote').trim().slice(0, 120) || '/quote';

    const conn = await getDbConnection();
    try {
      await conn.query(
        `INSERT INTO announcements (id, active, title, message, promo_code, cta_label, cta_link)
         VALUES (1, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           active = VALUES(active),
           title = VALUES(title),
           message = VALUES(message),
           promo_code = VALUES(promo_code),
           cta_label = VALUES(cta_label),
           cta_link = VALUES(cta_link)`,
        [active, title, message, promoCode, ctaLabel, ctaLink]
      );

      return res.status(200).json({
        success: true,
        announcement: {
          active: Boolean(active),
          title,
          message,
          promoCode,
          ctaLabel,
          ctaLink,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to save announcement' });
    } finally {
      await conn.end();
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}