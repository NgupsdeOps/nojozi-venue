declare const process: { env: Record<string, string | undefined> };

import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { generateInvoicePdf } from './generateInvoicePdf.js';

interface VercelRequest {
  method?: string;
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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  

  const body = req.body || {};
  const {
    clientName,
    clientEmail,
    clientPhone,
    eventType,
    eventDate,
    guestCount,
    cateringTier,
    cateringNotes,
    decorTheme,
    soundPackage,
    extrasQuantities,
    specialRequests,
  } = body;

  const estimatedTotal = Number(body.estimatedTotal ?? body.totalAmount ?? 0);
  const depositDueNow = Number(body.depositDueNow ?? Math.round(estimatedTotal * 0.5));
  const balanceDue = Number(body.balanceDue ?? estimatedTotal - depositDueNow);

  if (
    !clientName ||
    !clientEmail ||
    !clientPhone ||
    !eventType ||
    !eventDate ||
    !guestCount ||
    !specialRequests
  ) {
    return res.status(400).json({
      error: 'Please complete all required booking and enquiry fields.',
    });
  }

  const bookingReference = `NJZ-${Math.floor(100000 + Math.random() * 900000)}`;
  let connection: any = null;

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

    await connection.query(
      `INSERT INTO bookings (
        booking_reference,
        client_name,
        client_email,
        client_phone,
        event_type,
        event_date,
        guest_count,
        catering_tier,
        catering_notes,
        decor_theme,
        selected_extras,
        sound_package,
        special_requests,
        estimated_total,
        payment_status,
        paystack_reference
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingReference,
        String(clientName).trim(),
        String(clientEmail).trim(),
        String(clientPhone).trim(),
        String(eventType),
        String(eventDate),
        Number(guestCount),
        String(cateringTier || 'No Catering (Venue & Extras Only)'),
        String(cateringNotes || ''),
        String(decorTheme || 'No Decor Package'),
        JSON.stringify(extrasQuantities || {}),
        String(soundPackage || 'No Sound Equipment'),
        String(specialRequests).trim(),
        Number(estimatedTotal || 0),
        'unpaid',
        null,
      ]
    );



const pdfBuffer = await generateInvoicePdf({
  bookingReference,
  issueDate: new Date().toLocaleDateString('en-ZA'),
  clientName: String(body.clientName || ''),
  clientEmail: String(body.clientEmail || ''),
  clientPhone: String(body.clientPhone || ''),
  eventPackageLabel: String(body.eventPackageLabel || body.eventType || ''),
  eventDate: String(body.eventDate || ''),
  guestCount: Number(body.guestCount || 1),
  cateringTitle: String(body.cateringTitle || body.cateringOption || 'None'),
  decorLabel: String(body.decorLabel || body.decorOption || 'None'),
  soundLabel: String(body.soundLabel || body.soundOption || 'None'),
  extrasSummary: Array.isArray(body.extrasSummary) ? body.extrasSummary : [],
  venueCost: Number(body.venueCost || 0),
  cateringCost: Number(body.cateringCost || 0),
  decorCost: Number(body.decorCost || 0),
  soundCost: Number(body.soundCost || 0),
  extrasCost: Number(body.extrasCost || 0),
  estimatedTotal,
  depositDueNow,
  damageDeposit: 300,
  totalUpfrontDue: depositDueNow + 300,
  balanceDue,
});

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_APP_PASSWORD,
      },
    });

    const extrasList = Object.entries(extrasQuantities || {})
      .filter(([, qty]) => Number(qty) > 0)
      .map(([name, qty]) => `${name} x${qty}`)
      .join(', ');

    const emailHtml = `
      <div style="font-family: Georgia, serif; color: #2b2620; max-width: 620px; margin: 0 auto; padding: 24px; border: 1px solid #e6dfd3; background: #faf7f2;">
        <h2 style="margin-top: 0;">New Venue Booking & Enquiry — ${bookingReference}</h2>
        <p><strong>Client:</strong> ${clientName} (${clientPhone} | ${clientEmail})</p>
        <p><strong>Package / Visit:</strong> ${eventType}</p>
        <p><strong>Date & Guests:</strong> ${eventDate} • ${guestCount} guests</p>
        <p><strong>Catering:</strong> ${cateringTier || 'No Catering (Venue & Extras Only)'}</p>
        <p><strong>Catering / Halaal Notes:</strong> ${cateringNotes || 'None'}</p>
        <p><strong>Decor Theme:</strong> ${decorTheme || 'No Decor Package'}</p>
        <p><strong>Sound System:</strong> ${soundPackage || 'No Sound Equipment'}</p>
        <p><strong>Extras & Furniture:</strong> ${extrasList || 'None'}</p>
        <p><strong>Estimated Total:</strong> R${Number(estimatedTotal || 0).toLocaleString()}</p>
        <p><strong>Enquiry / Notes:</strong> ${specialRequests}</p>
      </div>
    `;

    await transporter.sendMail({
      from: `"Nojozi Venue Bookings" <${process.env.SMTP_EMAIL}>`,
      to: [clientEmail, 'nojozirestaurant@gmail.com', 'madixstudio@gmail.com'].filter(Boolean),
      subject: `Invoice & Booking Confirmation (${bookingReference}) – Nojozi Venue`,
      html: emailHtml,
      attachments: [
        {
          filename: `Nojozi-Invoice-${bookingReference}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    });

    await transporter.sendMail({
      from: `"Nojozi Venue Bookings" <${process.env.SMTP_EMAIL}>`,
      to: 'nojozirestaurant@gmail.com, madixstudio@gmail.com',
      replyTo: String(clientEmail),
      subject: `[${bookingReference}] ${eventType} — ${clientName} (${eventDate})`,
      html: emailHtml,
    });

    return res.status(200).json({
      success: true,
      bookingReference,
    });
  } catch (error: any) {
    console.error('Booking submission error:', error);
    return res.status(500).json({
      error: 'Failed to process booking. Please try again or WhatsApp 069 909 0089.',
      details: error?.message || 'Server error',
    });
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

