const nodemailer = require('nodemailer');

/**
 * Shared production-safe email sender:
 * 1. Uses Resend HTTPS API (port 443, never blocked by cloud firewalls) if RESEND_API_KEY is set.
 * 2. Otherwise uses SMTP with strict IPv4 (family: 4) + fast timeouts (8s connect / 12s socket)
 *    and automatic fallback between configured port (587) and SSL port (465).
 */
function isEmailConfigured() {
  if ((process.env.RESEND_API_KEY || '').trim()) return true;
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return Boolean(host && user && pass);
}

function getDefaultFrom(fallbackLabel = 'Vyoma Sanskrit E-Learning Inc.') {
  const user = (process.env.SMTP_USER || 'support@vyomausa.org').trim();
  return (process.env.SMTP_FROM || `"${fallbackLabel}" <${user}>`).trim();
}

function createSmtpTransporter(portOverride, creds = null) {
  const host = ((creds && creds.host) || process.env.SMTP_HOST || '').trim();
  const port = Number(portOverride || (creds && creds.port) || process.env.SMTP_PORT || 587);
  const user = ((creds && creds.user) || process.env.SMTP_USER || '').trim();
  const pass = ((creds && creds.pass) || process.env.SMTP_PASS || '').trim();

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    family: 4, // Force IPv4 — prevents 2+ min IPv6 hangs on Render/cloud containers
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });
}

function getAdminOtpSmtpAccounts() {
  const host = (process.env.ADMIN_OTP_SMTP_HOST || process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.ADMIN_OTP_SMTP_PORT || process.env.SMTP_PORT || 587);
  const accounts = [];
  const u1 = (process.env.ADMIN_OTP_SMTP_USER || '').trim();
  const p1 = (process.env.ADMIN_OTP_SMTP_PASS || '').replace(/\s+/g, '').trim();
  if (host && u1 && p1) accounts.push({ host, port, user: u1, pass: p1 });
  const u2 = (process.env.ADMIN_OTP_FALLBACK_SMTP_USER || '').trim();
  const p2 = (process.env.ADMIN_OTP_FALLBACK_SMTP_PASS || '').replace(/\s+/g, '').trim();
  if (host && u2 && p2) accounts.push({ host, port, user: u2, pass: p2 });
  return accounts;
}

function isAdminOtpEmailConfigured() {
  return getAdminOtpSmtpAccounts().length > 0 || isEmailConfigured();
}

function getAdminOtpFrom(fallbackLabel = 'Vyoma USA Admin') {
  const custom = (process.env.ADMIN_OTP_SMTP_FROM || '').trim();
  if (custom) return custom;
  const accounts = getAdminOtpSmtpAccounts();
  if (accounts.length > 0) return `"${fallbackLabel}" <${accounts[0].user}>`;
  return getDefaultFrom(fallbackLabel);
}

async function sendAdminOtpMailSafe(mailOptions) {
  const accounts = getAdminOtpSmtpAccounts();
  if (accounts.length === 0) {
    return sendMailSafe(mailOptions);
  }
  let lastErr = null;
  for (const acct of accounts) {
    const primaryPort = acct.port || 587;
    const fallbackPort = primaryPort === 465 ? 587 : 465;
    const opts = {
      ...mailOptions,
      from: mailOptions.from && mailOptions.from.includes(acct.user)
        ? mailOptions.from
        : `"Vyoma USA Admin" <${acct.user}>`,
    };
    for (const port of [primaryPort, fallbackPort]) {
      try {
        const t = createSmtpTransporter(port, acct);
        await t.sendMail(opts);
        return { sent: true, via: `admin-smtp:${acct.user}:${port}` };
      } catch (err) {
        lastErr = err;
        console.warn(`[Mailer] Admin OTP SMTP (${acct.user}:${port}) failed: ${err.message}`);
      }
    }
  }
  throw new Error(lastErr?.message || 'Admin OTP SMTP delivery failed');
}

async function sendViaResend({ from, to, bcc, replyTo, subject, html, text, attachments }) {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const toList = Array.isArray(to) ? to : [to].filter(Boolean);
  const bccList = Array.isArray(bcc) ? bcc : bcc ? [bcc] : undefined;
  const body = {
    from: (process.env.RESEND_FROM || from || 'Vyoma USA <onboarding@resend.dev>').trim(),
    to: toList,
    subject,
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
    ...(bccList && bccList.length ? { bcc: bccList } : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(Array.isArray(attachments) && attachments.length
      ? {
          attachments: attachments.map((a) => ({
            filename: a.filename,
            content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : a.content,
          })),
        }
      : {}),
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Email API failed (HTTP ${res.status})`);
    }
    return { sent: true, via: 'resend', id: data.id };
  } finally {
    clearTimeout(timer);
  }
}

async function sendMailSafe(mailOptions) {
  if ((process.env.RESEND_API_KEY || '').trim()) {
    return sendViaResend(mailOptions);
  }

  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (!host || !user || !pass) {
    return { sent: false, devMode: true, reason: 'SMTP not configured' };
  }

  const primaryPort = Number(process.env.SMTP_PORT || 587);
  const fallbackPort = primaryPort === 465 ? 587 : 465;

  try {
    const t1 = createSmtpTransporter(primaryPort);
    await t1.sendMail(mailOptions);
    return { sent: true, via: `smtp:${primaryPort}` };
  } catch (err1) {
    console.warn(`[Mailer] SMTP port ${primaryPort} failed (${err1.message}) — trying port ${fallbackPort} over IPv4…`);
    try {
      const t2 = createSmtpTransporter(fallbackPort);
      await t2.sendMail(mailOptions);
      return { sent: true, via: `smtp:${fallbackPort}` };
    } catch (err2) {
      const msg =
        err2.code === 'ETIMEDOUT' || err1.code === 'ETIMEDOUT'
          ? 'Outbound SMTP (ports 587 & 465) timed out on hosting server. Use Email + Password login or set RESEND_API_KEY (free HTTPS email API) in Render Environment.'
          : err2.message || err1.message || 'SMTP delivery failed';
      throw new Error(msg);
    }
  }
}

module.exports = {
  isEmailConfigured,
  isAdminOtpEmailConfigured,
  getDefaultFrom,
  getAdminOtpFrom,
  sendMailSafe,
  sendAdminOtpMailSafe,
};

