const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const { isEmailConfigured, getDefaultFrom, sendMailSafe } = require('../services/mailer');
const { isDbConnected } = require('../config/database');
const MatchingClaim = require('../models/MatchingClaim');
const MediaAsset = require('../models/MediaAsset');
const { authenticate, requireVaultAccess } = require('../middleware/authenticate');
const { readLocalStore, writeLocalStore } = require('../utils/localStore');
const { getClientIp, sanitizePlainText, evaluateSubmissionSpam } = require('../services/spamGuard');

const router = express.Router();

const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max for receipt screenshot/PDF
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(png|jpeg|jpg|webp|gif)$|^application\/pdf$/i.test(file.mimetype || '');
    if (!ok) return cb(new Error('Only PNG, JPG, WEBP images or PDF files are allowed.'));
    return cb(null, true);
  },
});

function getTransporter() {
  if (!isEmailConfigured()) return null;
  const user = (process.env.SMTP_USER || 'support@vyomausa.org').trim();
  return {
    transporter: { sendMail: (opts) => sendMailSafe(opts) },
    from: getDefaultFrom('Vyoma Sanskrit E-Learning Inc.'),
    supportEmail: (process.env.DONATION_NOTIFY_EMAIL || user || 'support@vyomausa.org').trim(),
  };
}

// Links in emails may only point at our own site: the Origin header is set by the caller, so it is
// trusted only when it matches this server, CLIENT_ORIGIN or vyomausa.org.
function isTrustedOrigin(origin, req) {
  try {
    const { host, hostname } = new URL(origin);
    if (host === req.get('host') || hostname === 'localhost') return true;
    if (hostname === 'vyomausa.org' || hostname.endsWith('.vyomausa.org')) return true;
    return String(process.env.CLIENT_ORIGIN || '')
      .split(',')
      .some((o) => o.trim().replace(/\/+$/, '') === origin.replace(/\/+$/, ''));
  } catch {
    return false;
  }
}

function getSiteOrigin(req) {
  const originHeader = String(req.headers.origin || '').trim();
  if (originHeader && isTrustedOrigin(originHeader, req)) return originHeader.replace(/\/+$/, '');
  const clientEnv = String(process.env.CLIENT_ORIGIN || '').split(',')[0].trim();
  if (clientEnv && /^https?:\/\//i.test(clientEnv)) return clientEnv.replace(/\/+$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

async function nextClaimCode() {
  const year = new Date().getFullYear();
  let seq = 1;
  if (isDbConnected()) {
    seq = (await MatchingClaim.countDocuments({ claimCode: new RegExp(`^MATCH-${year}-`) })) + 1;
  } else {
    const store = readLocalStore();
    seq = (store.matchingClaims || []).length + 1;
  }
  const suffix = String(seq).padStart(4, '0');
  const rand = String(Math.floor(10 + Math.random() * 89));
  return `MATCH-${year}-${suffix}${rand}`;
}

const MATCH_STATUS_THEMES = {
  SUBMITTED: {
    label: 'Submitted',
    badge: 'CLAIM SUBMITTED · RECEIVED',
    heading: 'Corporate Matching Claim Submitted',
    border: '#6366F1',
    headerBg: '#4338CA',
    kickerColor: '#E0E7FF',
    badgeBg: '#EEF2FF',
    badgeText: '#3730A3',
    tableBg: '#F5F7FF',
    tableBorder: '#C7D2FE',
    accentText: '#4338CA',
    btnBg: '#4338CA',
    btnLabel: 'Review & Confirm Corporate Match →',
    showConfirmBtn: true,
    intro: (c) =>
      `A corporate matching gift claim has been submitted for <strong>${c.employeeName}</strong> (${c.employerName}). Please review the details below and confirm once processed.`,
  },
  PENDING_HR: {
    label: 'Pending HR',
    badge: 'PENDING HR APPROVAL · ACTION REQUIRED',
    heading: 'Employer Matching Donation Verification',
    border: '#2389D1',
    headerBg: '#0756A6',
    kickerColor: '#87BDE9',
    badgeBg: '#E8F3FC',
    badgeText: '#0756A6',
    tableBg: '#F5FAFF',
    tableBorder: '#D7E7F7',
    accentText: '#0756A6',
    btnBg: '#0756A6',
    btnLabel: 'Review & Confirm Corporate Match →',
    showConfirmBtn: true,
    intro: (c) =>
      `Your employee <strong>${c.employeeName}</strong> (${c.employeeEmail}) has submitted a corporate matching gift request to <strong>Vyoma Sanskrit E-Learning Inc.</strong>, a U.S. IRS 501(c)(3) non-profit public charity (EIN: <strong>84-2818659</strong>).`,
  },
  PENDING_HR_REMINDER: {
    label: 'Pending HR Reminder',
    badge: 'FOLLOW-UP REMINDER · ACTION REQUIRED',
    heading: 'Reminder: Employer Matching Verification',
    border: '#F59E0B',
    headerBg: '#B45309',
    kickerColor: '#FEF3C7',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
    tableBg: '#FFFBEB',
    tableBorder: '#FDE68A',
    accentText: '#B45309',
    btnBg: '#D97706',
    btnLabel: 'Confirm Corporate Match Now →',
    showConfirmBtn: true,
    intro: (c) =>
      `This is a friendly <strong>follow-up reminder</strong> from <strong>Vyoma Sanskrit E-Learning Inc.</strong> regarding the pending corporate matching gift request submitted by <strong>${c.employeeName}</strong> (${c.employerName}).`,
  },
  HR_CONFIRMED: {
    label: 'HR Confirmed',
    badge: 'APPROVED BY HR · CONFIRMED',
    heading: 'Corporate Match Confirmed by HR',
    border: '#14B8A6',
    headerBg: '#0F766E',
    kickerColor: '#CCFBF1',
    badgeBg: '#CCFBF1',
    badgeText: '#115E59',
    tableBg: '#F0FDFA',
    tableBorder: '#99F6E4',
    accentText: '#0F766E',
    btnBg: '#0F766E',
    btnLabel: 'View Confirmation Details →',
    showConfirmBtn: true,
    intro: (c) =>
      `Great news! The corporate matching gift request for <strong>${c.employeeName}</strong> at <strong>${c.employerName}</strong> has been <strong>CONFIRMED &amp; APPROVED by HR</strong>${c.hrConfirmedBy ? ` (${c.hrConfirmedBy})` : ''}. Vyoma USA is now awaiting matching fund disbursement.`,
  },
  HR_DECLINED: {
    label: 'HR Declined',
    badge: 'DECLINED BY HR · NOT APPROVED',
    heading: 'Corporate Matching Request Declined',
    border: '#EF4444',
    headerBg: '#B91C1C',
    kickerColor: '#FEE2E2',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    tableBg: '#FEF2F2',
    tableBorder: '#FECACA',
    accentText: '#B91C1C',
    btnBg: '#B91C1C',
    btnLabel: 'View Claim Status →',
    showConfirmBtn: false,
    intro: (c) =>
      `This is an update regarding the corporate matching gift request for <strong>${c.employeeName}</strong> at <strong>${c.employerName}</strong>. The request was marked as <strong>DECLINED by HR</strong>${c.hrNote ? ` (Note: ${c.hrNote})` : ''}. Please reply to Vyoma USA support if you believe this was in error.`,
  },
  VYOMA_VERIFIED: {
    label: 'Vyoma Verified',
    badge: 'VERIFIED BY VYOMA USA',
    heading: 'Matching Claim Verified by Vyoma USA',
    border: '#8B5CF6',
    headerBg: '#6D28D9',
    kickerColor: '#EDE9FE',
    badgeBg: '#EDE9FE',
    badgeText: '#5B21B6',
    tableBg: '#F5F3FF',
    tableBorder: '#DDD6FE',
    accentText: '#6D28D9',
    btnBg: '#6D28D9',
    btnLabel: 'View Claim Details →',
    showConfirmBtn: false,
    intro: (c) =>
      `<strong>Vyoma Sanskrit E-Learning Inc.</strong> has verified the original donation receipt and corporate matching details for <strong>${c.employeeName}</strong> (${c.employerName}). We are tracking the matching payout from ${c.employerName}.`,
  },
  FUNDS_RECEIVED: {
    label: 'Funds Received',
    badge: 'MATCHING FUNDS RECEIVED · COMPLETED',
    heading: 'Thank You! Matching Funds Received',
    border: '#22C55E',
    headerBg: '#15803D',
    kickerColor: '#DCFCE7',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
    tableBg: '#F0FDF4',
    tableBorder: '#BBF7D0',
    accentText: '#15803D',
    btnBg: '#15803D',
    btnLabel: 'Visit Vyoma USA →',
    showConfirmBtn: false,
    intro: (c) =>
      `Thank you! <strong>Vyoma Sanskrit E-Learning Inc.</strong> has officially <strong>RECEIVED the corporate matching funds</strong> from <strong>${c.employerName}</strong> for <strong>${c.employeeName}</strong>'s gift. Your combined generosity sustains free Sanskrit education worldwide!`,
  },
};

// HR and the employee get separate emails: only HR's copy carries the private approve / decline link.
async function sendMatchingStatusEmail(claim, origin, { isResend = false, recipients = 'hr' } = {}) {
  if (!isEmailConfigured()) return false;
  const jobs = [];
  if (claim.hrEmail) jobs.push(sendMatchingEmailTo('hr', claim, origin, isResend));
  if (claim.employeeEmail && (recipients === 'all' || !claim.hrEmail)) {
    jobs.push(sendMatchingEmailTo('employee', claim, origin, isResend));
  }
  if (jobs.length === 0) return false;
  const results = await Promise.allSettled(jobs);
  results
    .filter((x) => x.status === 'rejected')
    .forEach((x) => console.warn('[Matching] Email failed:', x.reason?.message));
  if (results[0].status === 'rejected') throw results[0].reason;
  return Boolean(results[0].value);
}

async function sendMatchingEmailTo(audience, claim, origin, isResend) {
  const mail = getTransporter();
  if (!mail) return false;
  const isHr = audience === 'hr';

  const statusKey = String(claim.status || 'PENDING_HR').toUpperCase();
  const themeKey =
    isResend && (statusKey === 'PENDING_HR' || statusKey === 'SUBMITTED')
      ? 'PENDING_HR_REMINDER'
      : MATCH_STATUS_THEMES[statusKey]
        ? statusKey
        : 'PENDING_HR';
  const theme = MATCH_STATUS_THEMES[themeKey];

  const confirmUrl = `${origin}/matching-confirm?token=${encodeURIComponent(claim.confirmToken || '')}`;
  const amtStr = `$${Number(claim.donationAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const matchStr = `$${Number(claim.expectedMatchAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const sentAtStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/New_York',
  });

  const showConfirm = isHr && theme.showConfirmBtn && Boolean(claim.confirmToken);
  const awaitingHr = statusKey === 'PENDING_HR' || statusKey === 'SUBMITTED';
  const heading = !isHr && awaitingHr ? 'We Have Received Your Matching Gift Request' : theme.heading;
  const badge = !isHr && awaitingHr ? 'AWAITING HR APPROVAL' : theme.badge;
  const introHtml =
    !isHr && awaitingHr
      ? `Thank you for your gift and for requesting a match. We have written to <strong>${claim.hrName || 'your HR team'}</strong> at <strong>${claim.employerName}</strong> to confirm it, and we will email you as soon as they respond. You do not need to do anything now.`
      : theme.intro(claim);
  const greeting = isHr ? claim.hrName || `${claim.employerName} HR / CSR Team` : claim.employeeName;

  const subjectPrefix = isResend ? `[${theme.label.toUpperCase()} · RESENT]` : `[${theme.label.toUpperCase()}]`;
  const subject = `${subjectPrefix} Corporate Match — ${claim.employeeName} (${claim.employerName}) [${claim.claimCode}]`;

  const plainText = [
    `Vyoma Sanskrit E-Learning Inc. (501(c)(3) EIN: 84-2818659)`,
    `${heading} — Status: ${theme.label}`,
    `Updated: ${sentAtStr} ET`,
    ``,
    `Dear ${greeting},`,
    ``,
    introHtml.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'),
    ``,
    `Claim Reference: ${claim.claimCode}`,
    `Current Status: ${theme.label}`,
    `Employee: ${claim.employeeName} (${claim.employeeEmail})`,
    claim.employeePhone ? `Phone: ${claim.employeePhone}` : '',
    claim.employeeAddress ? `Address: ${claim.employeeAddress}` : '',
    `Employer: ${claim.employerName}`,
    `Employee Gift: ${amtStr} USD${claim.donationDate ? ` on ${claim.donationDate}` : ''}`,
    `Expected Match (${claim.matchRatio}:1): ${matchStr} USD`,
    claim.receiptNumber ? `Vyoma Receipt #: ${claim.receiptNumber}` : '',
    claim.hrConfirmedBy ? `Reviewed By: ${claim.hrConfirmedBy}${claim.hrTitle ? ` (${claim.hrTitle})` : ''}` : '',
    claim.hrNote ? `HR Note: ${claim.hrNote}` : '',
    claim.adminNote ? `Vyoma Note: ${claim.adminNote}` : '',
    ``,
    showConfirm ? `Review & Confirm Link: ${confirmUrl}` : `Website: ${origin}`,
    ``,
    `Questions? Reply directly to ${mail.supportEmail}.`,
  ]
    .filter((line, i, all) => line || (i > 0 && all[i - 1]))
    .join('\n');

  await mail.transporter.sendMail({
    from: mail.from,
    to: isHr ? claim.hrEmail : claim.employeeEmail,
    bcc: isHr || !claim.hrEmail ? mail.supportEmail : undefined,
    replyTo: mail.supportEmail,
    subject,
    text: plainText,
    html: `
      <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; border: 2px solid ${theme.border}; border-radius: 14px; overflow: hidden; background: #FFFFFF;">
        <div style="background: ${theme.headerBg}; color: #FFFFFF; padding: 24px 26px;">
          <p style="margin: 0 0 6px; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: ${theme.kickerColor};">
            Vyoma Sanskrit E-Learning Inc. · 501(c)(3) EIN 84-2818659
          </p>
          <h2 style="margin: 0; font-size: 21px; color: #FFFFFF;">${heading}</h2>
        </div>
        <div style="padding: 24px 26px; background: #FFFFFF; color: #16324f; line-height: 1.6;">
          <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: ${theme.badgeBg}; color: ${theme.badgeText}; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 14px;">
            ${badge} · ${sentAtStr} ET
          </div>
          <p style="margin-top: 0;">Dear ${greeting},</p>
          <p>${introHtml}</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; background: ${theme.tableBg}; border: 1px solid ${theme.tableBorder}; border-radius: 10px;">
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Status</td><td style="padding: 8px 12px; font-weight: 700; color: ${theme.accentText};">${theme.label}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Claim Reference</td><td style="padding: 8px 12px; font-weight: 700;">${claim.claimCode}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employee</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeeName} (${claim.employeeEmail})</td></tr>
            ${claim.employeePhone ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Phone</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeePhone}</td></tr>` : ''}
            ${claim.employeeAddress ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Address</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeeAddress}</td></tr>` : ''}
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employer</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employerName}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employee Gift</td><td style="padding: 8px 12px; font-weight: 700;">${amtStr} USD${claim.donationDate ? ` on ${claim.donationDate}` : ''}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Estimated Match (${claim.matchRatio}:1)</td><td style="padding: 8px 12px; font-weight: 700; color: ${theme.accentText};">${matchStr} USD</td></tr>
            ${claim.receiptNumber ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Vyoma Receipt #</td><td style="padding: 8px 12px; font-weight: 700;">${claim.receiptNumber}</td></tr>` : ''}
            ${claim.hrConfirmedBy ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Reviewed By</td><td style="padding: 8px 12px; font-weight: 700;">${claim.hrConfirmedBy}${claim.hrTitle ? ` (${claim.hrTitle})` : ''}</td></tr>` : ''}
            ${claim.hrNote ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">HR Note</td><td style="padding: 8px 12px; font-weight: 700;">${claim.hrNote}</td></tr>` : ''}
            ${claim.adminNote ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Vyoma Note</td><td style="padding: 8px 12px; font-weight: 700;">${claim.adminNote}</td></tr>` : ''}
          </table>
          ${
            showConfirm
              ? `<p>Please click the secure button below to review or confirm this corporate matching gift (no login required):</p>
                 <div style="text-align: center; margin: 22px 0;">
                   <a href="${confirmUrl}" style="display: inline-block; padding: 13px 26px; border-radius: 999px; background: ${theme.btnBg}; color: #FFFFFF; font-weight: 700; text-decoration: none;">
                     ${theme.btnLabel}
                   </a>
                 </div>
                 <p style="font-size: 12px; color: #547290; word-break: break-all;">
                   Or copy and open this link: <a href="${confirmUrl}" style="color: ${theme.accentText};">${confirmUrl}</a>
                 </p>`
              : ''
          }
          <p style="font-size: 12px; color: #547290; margin-bottom: 0;">
            Questions? Reply directly to <strong>${mail.supportEmail}</strong>. Thank you for sustaining Sanskrit education!
          </p>
        </div>
      </div>
    `,
  });
  return true;
}

async function sendHrVerificationEmail(claim, origin, opts = {}) {
  return sendMatchingStatusEmail(claim, origin, { ...opts, recipients: opts.recipients || 'hr' });
}

// 1. Public: Upload Matching Confirmation Screenshot / PDF Proof
const proofHits = new Map(); // ip -> timestamps; stops one visitor from filling the database with files
function limitProofUploads(req, res, next) {
  const ip = getClientIp(req);
  const now = Date.now();
  if (proofHits.size > 5000) proofHits.clear();
  const recent = (proofHits.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (recent.length >= 12) {
    return res.status(429).json({ ok: false, message: 'Too many file uploads. Please wait a few minutes and try again.' });
  }
  recent.push(now);
  proofHits.set(ip, recent);
  return next();
}

router.post('/matching-claims/proof', limitProofUploads, proofUpload.single('proof'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, message: 'No proof file uploaded.' });
    }
    if (!isDbConnected()) {
      return res.status(503).json({ ok: false, message: 'Database unavailable for file upload.' });
    }
    const created = await MediaAsset.create({
      filename: req.file.originalname || `match-proof-${Date.now()}`,
      mimeType: req.file.mimetype || 'image/png',
      data: req.file.buffer,
      size: req.file.size || req.file.buffer.length,
    });
    const base = `${req.protocol}://${req.get('host')}`;
    return res.status(201).json({
      ok: true,
      url: `${base}/api/media/${created._id}`,
      filename: created.filename,
    });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'Proof upload failed.' });
  }
});

// 2. Public: Submit Corporate Matching Donation Claim (+ Optional Automated HR Confirmation Email)
router.post('/matching-claims', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const userAgent = req.headers['user-agent'] || '';
    const spamCheck = await evaluateSubmissionSpam({
      ip,
      body: {
        name: req.body?.employeeName,
        email: req.body?.employeeEmail,
        message: req.body?.notes,
        website: req.body?.website,
        hpField: req.body?.hpField,
        formRenderedAt: req.body?.formRenderedAt,
      },
      path: '/api/matching-claims',
      userAgent,
    });
    if (spamCheck.blocked) {
      return res.status(spamCheck.status || 400).json({ ok: false, message: spamCheck.reason });
    }

    const employeeName = sanitizePlainText(req.body?.employeeName, 140);
    const employeeEmail = sanitizePlainText(req.body?.employeeEmail, 160).toLowerCase();
    const employeePhone = sanitizePlainText(req.body?.employeePhone, 40);
    const employeeAddress = sanitizePlainText(req.body?.employeeAddress, 320);
    const employerName = sanitizePlainText(req.body?.employerName, 140);
    const matchingPortal = sanitizePlainText(req.body?.matchingPortal || 'Corporate Portal / HR', 120);
    const donationAmount = Number(req.body?.donationAmount);
    const matchRatio = Math.min(5, Math.max(0.5, Number(req.body?.matchRatio) || 1));
    const expectedMatchAmount = Math.round(donationAmount * matchRatio * 100) / 100;
    const donationDate = sanitizePlainText(req.body?.donationDate, 40);
    const receiptNumber = sanitizePlainText(req.body?.receiptNumber, 60);
    const proofUrl = sanitizePlainText(req.body?.proofUrl, 400);
    const hrEmail = sanitizePlainText(req.body?.hrEmail, 160).toLowerCase();
    const hrName = sanitizePlainText(req.body?.hrName, 120);
    const notes = sanitizePlainText(req.body?.notes, 1000);

    if (
      !employeeName ||
      !employeeEmail ||
      !employeePhone ||
      !employeeAddress ||
      !employerName ||
      !Number.isFinite(donationAmount) ||
      donationAmount < 1 ||
      !donationDate ||
      !receiptNumber ||
      !hrName ||
      !hrEmail ||
      !proofUrl
    ) {
      return res.status(400).json({
        ok: false,
        message:
          'All fields are required: Full Name, Email, Phone, Mailing Address, Employer, Donation Amount, Donation Date, Vyoma Receipt #, HR Contact Name & Email, and Confirmation Proof file.',
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hrEmail)) {
      return res.status(400).json({ ok: false, message: 'Please enter a valid HR / CSR email address.' });
    }

    const claimCode = await nextClaimCode();
    const confirmToken = crypto.randomBytes(24).toString('hex');
    const docData = {
      claimCode,
      employeeName,
      employeeEmail,
      employeePhone,
      employeeAddress,
      employerName,
      matchingPortal,
      donationAmount,
      matchRatio,
      expectedMatchAmount,
      donationDate,
      receiptNumber,
      proofUrl,
      hrEmail,
      hrName,
      confirmToken,
      status: 'PENDING_HR',
      hrEmailSent: false,
      notes,
    };

    let saved;
    if (isDbConnected()) {
      saved = await MatchingClaim.create(docData);
    } else {
      const store = readLocalStore();
      saved = { _id: `mc-${Date.now()}`, ...docData, createdAt: new Date().toISOString() };
      store.matchingClaims = [saved, ...(store.matchingClaims || [])];
      writeLocalStore(store);
    }

    const origin = getSiteOrigin(req);
    let hrEmailSent = false;
    if (hrEmail) {
      try {
        const sending = sendHrVerificationEmail(saved, origin, { recipients: 'all' }).then(async (sent) => {
          if (sent && isDbConnected() && typeof saved.save === 'function') {
            saved.hrEmailSent = true;
            await saved.save();
          }
          return sent;
        });
        sending.catch((e) => console.warn('[Matching] HR email failed:', e.message));
        // Answer within 8 seconds even if the mail server is slow; the email keeps sending in the background
        hrEmailSent = await Promise.race([sending, new Promise((resolve) => setTimeout(() => resolve(false), 8000))]);
      } catch (e) {
        console.warn('[Matching] HR email failed:', e.message);
      }
    } else {
      // Notify support inbox even when submitted without direct HR email (e.g. Benevity portal claim)
      const mail = getTransporter();
      if (mail) {
        mail.transporter
          .sendMail({
            from: mail.from,
            to: mail.supportEmail,
            replyTo: employeeEmail,
            subject: `[Vyoma USA] Matching Gift Claim ${claimCode} — ${employerName} ($${expectedMatchAmount})`,
            text: `New Matching Gift Claim (${claimCode})\n\nEmployee: ${employeeName} (${employeeEmail})\nPhone: ${employeePhone || 'N/A'}\nAddress: ${employeeAddress || 'N/A'}\nEmployer: ${employerName} (${matchingPortal})\nDonation: $${donationAmount} (${matchRatio}:1 -> $${expectedMatchAmount} expected match)\nDate: ${donationDate || 'N/A'}\nReceipt #: ${receiptNumber || 'N/A'}\nProof: ${proofUrl || 'None attached'}\nNotes: ${notes || 'None'}`,
          })
          .catch(() => {});
      }
    }

    return res.status(201).json({
      ok: true,
      claim: {
        claimCode: saved.claimCode,
        status: saved.status,
        hrEmail: saved.hrEmail,
        hrEmailSent,
        expectedMatchAmount: saved.expectedMatchAmount,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to submit matching claim.' });
  }
});

// 3. Public (Token-Protected): HR / CSR Head Views Claim Details
router.get('/matching-claims/confirm/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!token) return res.status(400).json({ ok: false, message: 'Invalid confirmation token.' });

    let claim = null;
    if (isDbConnected()) {
      claim = await MatchingClaim.findOne({ confirmToken: token }).lean();
    } else {
      const store = readLocalStore();
      claim = (store.matchingClaims || []).find((c) => c.confirmToken === token) || null;
    }

    if (!claim) {
      return res.status(404).json({ ok: false, message: 'This matching confirmation link is invalid or expired.' });
    }

    return res.json({
      ok: true,
      claim: {
        claimCode: claim.claimCode,
        employeeName: claim.employeeName,
        employeeEmail: claim.employeeEmail,
        employeePhone: claim.employeePhone,
        employeeAddress: claim.employeeAddress,
        employerName: claim.employerName,
        matchingPortal: claim.matchingPortal,
        donationAmount: claim.donationAmount,
        matchRatio: claim.matchRatio,
        expectedMatchAmount: claim.expectedMatchAmount,
        donationDate: claim.donationDate,
        receiptNumber: claim.receiptNumber,
        proofUrl: claim.proofUrl,
        status: claim.status,
        hrConfirmedBy: claim.hrConfirmedBy,
        hrTitle: claim.hrTitle,
        hrNote: claim.hrNote,
        hrConfirmedAt: claim.hrConfirmedAt,
        createdAt: claim.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load claim.' });
  }
});

// 4. Public (Token-Protected): HR / CSR Head Confirms or Declines Corporate Match
router.post('/matching-claims/confirm/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const decision = String(req.body?.decision || 'APPROVE').toUpperCase(); // APPROVE | DECLINE
    const hrConfirmedBy = sanitizePlainText(req.body?.hrConfirmedBy, 140);
    const hrTitle = sanitizePlainText(req.body?.hrTitle, 140);
    const hrNote = sanitizePlainText(req.body?.hrNote, 500);

    if (!hrConfirmedBy) {
      return res.status(400).json({ ok: false, message: 'Please enter your full name to confirm.' });
    }

    const nextStatus = decision === 'DECLINE' ? 'HR_DECLINED' : 'HR_CONFIRMED';
    const now = new Date();
    let updated = null;

    if (isDbConnected()) {
      updated = await MatchingClaim.findOneAndUpdate(
        { confirmToken: token, status: { $in: ['SUBMITTED', 'PENDING_HR'] } },
        {
          $set: {
            status: nextStatus,
            hrConfirmedBy,
            hrTitle,
            hrNote,
            hrConfirmedAt: now,
          },
        },
        { new: true }
      ).lean();
    } else {
      const store = readLocalStore();
      const list = store.matchingClaims || [];
      const idx = list.findIndex(
        (c) => c.confirmToken === token && ['SUBMITTED', 'PENDING_HR'].includes(c.status)
      );
      if (idx >= 0) {
        list[idx] = { ...list[idx], status: nextStatus, hrConfirmedBy, hrTitle, hrNote, hrConfirmedAt: now.toISOString() };
        store.matchingClaims = list;
        writeLocalStore(store);
        updated = list[idx];
      }
    }

    if (!updated) {
      const known = isDbConnected()
        ? await MatchingClaim.findOne({ confirmToken: token }).lean()
        : (readLocalStore().matchingClaims || []).find((c) => c.confirmToken === token);
      if (known) {
        return res.status(409).json({
          ok: false,
          message: 'This request has already been reviewed. To change it, please reply to the email or write to support@vyomausa.org.',
        });
      }
      return res.status(404).json({ ok: false, message: 'Confirmation link not found.' });
    }

    // Notify both Vyoma USA support, HR, and the employee with rich colour-coded status email
    sendMatchingStatusEmail(updated, getSiteOrigin(req), { recipients: 'all' }).catch(() => {});

    return res.json({
      ok: true,
      status: updated.status,
      claimCode: updated.claimCode,
      hrConfirmedBy: updated.hrConfirmedBy,
      hrConfirmedAt: updated.hrConfirmedAt,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to record HR confirmation.' });
  }
});

// 5. Admin Protected: List All Matching Claims + Pipeline Totals
router.get('/admin/matching-claims', authenticate, requireVaultAccess, async (_req, res) => {
  try {
    let items = [];
    if (isDbConnected()) {
      items = await MatchingClaim.find().sort({ createdAt: -1 }).lean();
    } else {
      const store = readLocalStore();
      items = store.matchingClaims || [];
    }
    const summary = {
      totalCount: items.length,
      pendingHrCount: items.filter((c) => c.status === 'PENDING_HR').length,
      hrConfirmedCount: items.filter((c) => c.status === 'HR_CONFIRMED' || c.status === 'VYOMA_VERIFIED').length,
      fundsReceivedCount: items.filter((c) => c.status === 'FUNDS_RECEIVED').length,
      totalExpectedMatch: items
        .filter((c) => c.status !== 'HR_DECLINED')
        .reduce((s, c) => s + (Number(c.expectedMatchAmount) || 0), 0),
      totalReceivedMatch: items
        .filter((c) => c.status === 'FUNDS_RECEIVED')
        .reduce((s, c) => s + (Number(c.expectedMatchAmount) || 0), 0),
    };
    return res.json({ ok: true, items, summary });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to load matching claims.' });
  }
});

// 6. Admin Protected: Update Matching Claim Status / Admin Note
router.patch('/admin/matching-claims/:id', authenticate, requireVaultAccess, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    const allowedStatuses = ['SUBMITTED', 'PENDING_HR', 'HR_CONFIRMED', 'HR_DECLINED', 'VYOMA_VERIFIED', 'FUNDS_RECEIVED'];
    if (allowedStatuses.includes(String(req.body?.status || '').toUpperCase())) {
      updates.status = String(req.body.status).toUpperCase();
    }
    if (typeof req.body?.adminNote === 'string') {
      updates.adminNote = sanitizePlainText(req.body.adminNote, 400);
    }

    let updatedItem = null;
    if (isDbConnected()) {
      updatedItem = await MatchingClaim.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      if (!updatedItem) return res.status(404).json({ ok: false, message: 'Claim not found.' });
    } else {
      const store = readLocalStore();
      const list = store.matchingClaims || [];
      const idx = list.findIndex((c) => String(c._id) === String(id));
      if (idx < 0) return res.status(404).json({ ok: false, message: 'Claim not found.' });
      list[idx] = { ...list[idx], ...updates };
      store.matchingClaims = list;
      writeLocalStore(store);
      updatedItem = list[idx];
    }

    // Automatically email colour-coded status update when admin changes claim status
    let emailSent = false;
    if (updates.status) {
      try {
        emailSent = await sendMatchingStatusEmail(updatedItem, getSiteOrigin(req), { recipients: 'all' });
      } catch (e) {
        console.warn('[Matching] Status update email failed:', e.message);
      }
    }

    return res.json({ ok: true, item: updatedItem, emailSent });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to update claim.' });
  }
});

// 7. Admin Protected: Resend HR Verification Email
router.post('/admin/matching-claims/:id/resend-hr', authenticate, requireVaultAccess, async (req, res) => {
  try {
    let claim = null;
    if (isDbConnected()) {
      claim = await MatchingClaim.findById(req.params.id);
    } else {
      const store = readLocalStore();
      claim = (store.matchingClaims || []).find((c) => String(c._id) === String(req.params.id));
    }
    if (!claim) return res.status(404).json({ ok: false, message: 'Claim not found.' });
    if (!claim.hrEmail) return res.status(400).json({ ok: false, message: 'No HR email is attached to this claim.' });

    const sent = await sendMatchingStatusEmail(claim, getSiteOrigin(req), {
      isResend: true,
      recipients: claim.status === 'PENDING_HR' || claim.status === 'SUBMITTED' ? 'hr' : 'all',
    });
    if (sent && isDbConnected() && typeof claim.save === 'function') {
      claim.hrEmailSent = true;
      await claim.save();
    }
    const label = (MATCH_STATUS_THEMES[String(claim.status || 'PENDING_HR').toUpperCase()] || MATCH_STATUS_THEMES.PENDING_HR).label;
    return res.json({
      ok: true,
      sent,
      message: sent ? `${label} email sent to ${claim.hrEmail}.` : 'SMTP not configured.',
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to resend HR email.' });
  }
});

// 8. Admin Protected: Delete Claim
router.delete('/admin/matching-claims/:id', authenticate, requireVaultAccess, async (req, res) => {
  try {
    if (isDbConnected()) {
      await MatchingClaim.findByIdAndDelete(req.params.id);
      return res.json({ ok: true });
    }
    const store = readLocalStore();
    store.matchingClaims = (store.matchingClaims || []).filter((c) => String(c._id) !== String(req.params.id));
    writeLocalStore(store);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message || 'Failed to delete claim.' });
  }
});

module.exports = router;

