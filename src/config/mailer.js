import nodemailer from 'nodemailer';
import { env } from './env.js';

let cachedTransporter = null;

function isMailConfigured() {
  const { host, user, pass } = env.mailtrap;
  if (!host || !user || !pass) return false;
  if (user === 'your_mailtrap_user' || pass === 'your_mailtrap_pass') return false;
  return true;
}

function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.mailtrap.host,
      port: env.mailtrap.port,
      auth: {
        user: env.mailtrap.user,
        pass: env.mailtrap.pass,
      },
    });
  }
  return cachedTransporter;
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendSafeMail({ to, subject, html, text }) {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, reason: 'MAILTRAP_NOT_CONFIGURED' };
  }

  try {
    await transporter.sendMail({
      from: env.mailtrap.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (error) {
    console.warn('[MAILER] Gagal mengirim email (non-fatal):', error.message);
    return { sent: false, reason: error.message };
  }
}

export async function sendWelcomeEmail({ to, name }) {
  const safeName = escapeHtml(name);
  return sendSafeMail({
    to,
    subject: 'Selamat Datang di Asset Tracker Journal!',
    text: `Halo ${name}, akun Asset Tracker Journal Anda (tier FREE, kuota ${env.freeJournalLimit} jurnal) sudah aktif.`,
    html: `
      <div style="font-family: Arial, sans-serif; background: #07090e; color: #f8fafc; padding: 24px; border-radius: 12px;">
        <h2 style="color: #d4af37; margin-top: 0;">Selamat Datang, ${safeName}!</h2>
        <p>Akun <strong>Asset Tracker Journal</strong> Anda telah berhasil dibuat dengan tier <strong>FREE</strong> (maksimal ${env.freeJournalLimit} jurnal aset).</p>
        <p style="color: #cbd5e1;">Catat transaksi Spot Buy, Long, dan Short Anda, atau tingkatkan ke Premium kapan saja untuk membuka analitik DCA dan export CSV.</p>
      </div>
    `,
  });
}

export async function sendUpgradeEmail({ to, name, orderCode, amountUsd, expiresAt }) {
  const safeName = escapeHtml(name);
  const safeOrder = escapeHtml(orderCode);
  const expiryText = expiresAt ? new Date(expiresAt).toLocaleDateString('id-ID') : '-';

  return sendSafeMail({
    to,
    subject: `Upgrade PREMIUM Berhasil (${orderCode})`,
    text: `Halo ${name}, pembayaran ${orderCode} sebesar $${amountUsd} USD telah dikonfirmasi. Akun PREMIUM aktif hingga ${expiryText}.`,
    html: `
      <div style="font-family: Arial, sans-serif; background: #07090e; color: #f8fafc; padding: 24px; border-radius: 12px;">
        <h2 style="color: #d4af37; margin-top: 0;">Selamat, ${safeName}! Akun Anda Kini PREMIUM</h2>
        <p>Pembayaran simulasi Anda telah dikonfirmasi:</p>
        <ul style="color: #cbd5e1;">
          <li>Kode Order: <strong>${safeOrder}</strong></li>
          <li>Nominal: <strong>$${escapeHtml(amountUsd)} USD</strong></li>
          <li>Berlaku Hingga: <strong>${escapeHtml(expiryText)}</strong></li>
        </ul>
        <p style="color: #10b981;">Jurnal tanpa batas, Summary Analytics DCA, dan Export CSV kini sudah aktif.</p>
      </div>
    `,
  });
}
