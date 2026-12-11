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

function createSmtpTransporter(portOverride) {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(portOverride || process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();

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
  getDefaultFrom,
  sendMailSafe,
};

