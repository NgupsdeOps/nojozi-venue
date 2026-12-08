import mysql from 'mysql2/promise';

declare const process: { env: Record<string, string | undefined> };

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: Record<string, any>;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: Record<string, any>) => void;
  setHeader: (name: string, value: string) => void;
  end: () => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const expectedPassword = process.env.ADMIN_PASSWORD || 'NojoziAdmin2026';
  const providedKey = String(req.headers['x-admin-key'] || '');

  if (providedKey !== expectedPassword) {
    return res.status(401).json({ error: 'Invalid admin password.' });
  }

  let connection: Awaited<ReturnType<typeof mysql.createConnection>> | null = null;

    try {
      connection = await mysql.createConnection({
        host: process.env.MYSQL_HOST,
        port: Number(process.env.MYSQL_PORT || 4000),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD,
        database: process.env.MYSQL_DATABASE || 'nojozi_venue',
        ssl: {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: true,
        },
      });

    // 1. GET: Fetch all bookings for Upcoming / Past tracking
    if (req.method === 'GET') {
      const [rows] = await connection.execute(
        `SELECT * FROM bookings ORDER BY event_date DESC, id DESC`
      );
      return res.status(200).json({ bookings: Array.isArray(rows) ? rows : [] });
    }

    // 2. POST: Admin logs a manual/offline booking or blocks an unavailable date
    if (req.method === 'POST') {
      const body = req.body || {};
      const eventDate = String(body.eventDate || '').slice(0, 10);
      if (!eventDate) {
        return res.status(400).json({ error: 'Event date is required.' });
      }

      const bookingReference = `OFF-${Date.now().toString().slice(-6)}`;
      const clientName = String(body.clientName || 'Offline / Personal Contact').trim();
      const clientEmail = String(body.clientEmail || 'nojozirestaurant@gmail.com').trim();
      const clientPhone = String(body.clientPhone || '069 909 0089').trim();
      const eventPackage = String(body.eventPackage || 'Manual Date Block / Offline Booking').trim();
      const guestCount = Math.max(1, Number(body.guestCount || 1));
      const estimatedTotal = Math.max(0, Number(body.estimatedTotal || 0));
      const paymentStatus = String(body.paymentStatus || 'deposit_paid');
      const notes = String(body.notes || 'Logged manually by Admin').trim();

      await connection.execute(
        `INSERT INTO bookings (
          booking_reference,
          client_name,
          client_email,
          client_phone,
          event_package,
          event_date,
          guest_count,
          catering_tier,
          catering_notes,
          decor_theme,
          extras_json,
          sound_package,
          special_requests,
          estimated_total,
          payment_status,
          status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          bookingReference,
          clientName,
          clientEmail,
          clientPhone,
          eventPackage,
          eventDate,
          guestCount,
          'Offline / Custom',
          '',
          'Custom',
          '{}',
          'Standard',
          notes,
          estimatedTotal,
          paymentStatus,
          'confirmed',
        ]
      );

      return res.status(201).json({
        success: true,
        bookingReference,
        message: `Date ${eventDate} marked as booked (${bookingReference}).`,
      });
    }

    // 3. PATCH: Update booking status or payment status
  if (req.method === 'PATCH') {
      const body = req.body || {};
      const id = Number(body.id);
      if (!id) {
        return res.status(400).json({ error: 'Booking ID is required.' });
      }

      const updates: string[] = [];
      const params: any[] = [];

      if (typeof body.status === 'string' && body.status.trim() !== '') {
        updates.push('status = ?');
        params.push(body.status.trim());
      }

      if (typeof body.paymentStatus === 'string' && body.paymentStatus.trim() !== '') {
        updates.push('payment_status = ?');
        params.push(body.paymentStatus.trim());
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update.' });
      }

      params.push(id);
      const [result]: any = await connection.execute(
        `UPDATE bookings SET ${updates.join(', ')} WHERE id = ?`,
        params
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: `Booking #${id} not found.` });
      }

      return res.status(200).json({ success: true, id });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Admin bookings API error:', error);
    return res.status(500).json({
      error: 'Database operation failed.',
      details: error?.message || 'Server error',
    });
  } finally {
    if (connection) await connection.end();
  }
}