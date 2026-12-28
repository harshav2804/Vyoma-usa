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

function getSiteOrigin(req) {
  const originHeader = String(req.headers.origin || '').trim();
  if (originHeader && /^https?:\/\//i.test(originHeader)) return originHeader.replace(/\/+$/, '');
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

async function sendHrVerificationEmail(claim, origin, { isResend = false } = {}) {
  const mail = getTransporter();
  if (!mail || !claim.hrEmail) return false;
  const confirmUrl = `${origin}/matching-confirm?token=${encodeURIComponent(claim.confirmToken)}`;
  const amtStr = `$${Number(claim.donationAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const matchStr = `$${Number(claim.expectedMatchAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const sentAtStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/New_York',
  });

  // Distinct colour theme for Resent Reminders (Warm Amber & Deep Teal) vs Initial Request (Royal Blue)
  const theme = isResend
    ? {
        border: '#F59E0B',
        headerBg: '#B45309',
        kickerColor: '#FEF3C7',
        badgeBg: '#FEF3C7',
        badgeText: '#92400E',
        badgeLabel: 'FOLLOW-UP REMINDER · ACTION REQUIRED',
        heading: 'Reminder: Employer Matching Verification',
        tableBg: '#FFFBEB',
        tableBorder: '#FDE68A',
        accentText: '#B45309',
        btnBg: '#D97706',
        btnLabel: 'Confirm Corporate Match Now →',
        subject: `[REMINDER] Corporate Matching Verification — ${claim.employeeName} (${claim.employerName}) [${claim.claimCode}]`,
      }
    : {
        border: '#D7E7F7',
        headerBg: '#0756A6',
        kickerColor: '#87BDE9',
        badgeBg: '#E8F3FC',
        badgeText: '#0756A6',
        badgeLabel: 'NEW CORPORATE MATCHING REQUEST',
        heading: 'Employer Matching Donation Verification',
        tableBg: '#F5FAFF',
        tableBorder: '#D7E7F7',
        accentText: '#0756A6',
        btnBg: '#0756A6',
        btnLabel: 'Review & Confirm Corporate Match →',
        subject: `Corporate Matching Gift Verification — ${claim.employeeName} (${claim.employerName}) [${claim.claimCode}]`,
      };

  const plainText = [
    `${isResend ? 'REMINDER: ' : ''}Vyoma Sanskrit E-Learning Inc. (501(c)(3) EIN: 84-2818659)`,
    `${theme.heading}`,
    `Sent: ${sentAtStr} ET`,
    ``,
    `Dear ${claim.hrName || `${claim.employerName} HR / CSR Team`},`,
    ``,
    isResend
      ? `This is a friendly follow-up reminder from Vyoma USA regarding your employee ${claim.employeeName}'s pending corporate matching gift request.`
      : `Your employee ${claim.employeeName} (${claim.employeeEmail}) has submitted a corporate matching gift request to Vyoma Sanskrit E-Learning Inc. (EIN: 84-2818659).`,
    ``,
    `Claim Reference: ${claim.claimCode}`,
    `Employee: ${claim.employeeName} (${claim.employeeEmail})`,
    claim.employeePhone ? `Phone: ${claim.employeePhone}` : '',
    claim.employeeAddress ? `Address: ${claim.employeeAddress}` : '',
    `Employer: ${claim.employerName}`,
    `Employee Gift: ${amtStr} USD${claim.donationDate ? ` on ${claim.donationDate}` : ''}`,
    `Estimated Match (${claim.matchRatio}:1): ${matchStr} USD`,
    claim.receiptNumber ? `Vyoma Receipt #: ${claim.receiptNumber}` : '',
    ``,
    `Confirm or review this corporate match directly (no login required):`,
    confirmUrl,
    ``,
    `Questions? Reply to ${mail.supportEmail}.`,
  ]
    .filter(Boolean)
    .join('\n');

  await mail.transporter.sendMail({
    from: mail.from,
    to: claim.hrEmail,
    bcc: mail.supportEmail,
    replyTo: mail.supportEmail,
    subject: theme.subject,
    text: plainText,
    html: `
      <div style="font-family: Georgia, serif; max-width: 580px; margin: 0 auto; border: 2px solid ${theme.border}; border-radius: 14px; overflow: hidden; background: #FFFFFF;">
        <div style="background: ${theme.headerBg}; color: #FFFFFF; padding: 24px 26px;">
          <p style="margin: 0 0 6px; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: ${theme.kickerColor};">
            Vyoma Sanskrit E-Learning Inc. · 501(c)(3) EIN 84-2818659
          </p>
          <h2 style="margin: 0; font-size: 21px; color: #FFFFFF;">${theme.heading}</h2>
        </div>
        <div style="padding: 24px 26px; background: #FFFFFF; color: #16324f; line-height: 1.6;">
          <div style="display: inline-block; padding: 5px 12px; border-radius: 999px; background: ${theme.badgeBg}; color: ${theme.badgeText}; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; margin-bottom: 14px;">
            ${theme.badgeLabel} · ${sentAtStr} ET
          </div>
          <p style="margin-top: 0;">Dear ${claim.hrName || `${claim.employerName} HR / CSR Team`},</p>
          <p>
            ${
              isResend
                ? `This is a <strong>follow-up reminder</strong> from <strong>Vyoma Sanskrit E-Learning Inc.</strong> regarding the pending corporate matching gift request submitted by your employee <strong>${claim.employeeName}</strong> (${claim.employeeEmail}).`
                : `Your employee <strong>${claim.employeeName}</strong> (${claim.employeeEmail}) has submitted a corporate matching gift request to <strong>Vyoma Sanskrit E-Learning Inc.</strong>, a U.S. IRS 501(c)(3) non-profit public charity (EIN: <strong>84-2818659</strong>, 479 Wilson St, Ferndale, MI 48220).`
            }
          </p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; background: ${theme.tableBg}; border: 1px solid ${theme.tableBorder}; border-radius: 10px;">
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Claim Reference</td><td style="padding: 8px 12px; font-weight: 700;">${claim.claimCode}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employee</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeeName} (${claim.employeeEmail})</td></tr>
            ${claim.employeePhone ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Phone</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeePhone}</td></tr>` : ''}
            ${claim.employeeAddress ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Address</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employeeAddress}</td></tr>` : ''}
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employer</td><td style="padding: 8px 12px; font-weight: 700;">${claim.employerName}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Employee Gift</td><td style="padding: 8px 12px; font-weight: 700;">${amtStr} USD${claim.donationDate ? ` on ${claim.donationDate}` : ''}</td></tr>
            <tr><td style="padding: 8px 12px; color: #4f6f92;">Estimated Match (${claim.matchRatio}:1)</td><td style="padding: 8px 12px; font-weight: 700; color: ${theme.accentText};">${matchStr} USD</td></tr>
            ${claim.receiptNumber ? `<tr><td style="padding: 8px 12px; color: #4f6f92;">Vyoma Receipt #</td><td style="padding: 8px 12px; font-weight: 700;">${claim.receiptNumber}</td></tr>` : ''}
          </table>
          <p>Please click the secure button below to review and confirm this corporate matching gift (no login required):</p>
          <div style="text-align: center; margin: 22px 0;">
            <a href="${confirmUrl}" style="display: inline-block; padding: 13px 26px; border-radius: 999px; background: ${theme.btnBg}; color: #FFFFFF; font-weight: 700; text-decoration: none;">
              ${theme.btnLabel}
            </a>
          </div>
          <p style="font-size: 12px; color: #547290; word-break: break-all;">
            Or copy and open this link: <a href="${confirmUrl}" style="color: ${theme.accentText};">${confirmUrl}</a>
          </p>
          <p style="font-size: 12px; color: #547290; margin-bottom: 0;">
            Questions? Reply directly to <strong>${mail.supportEmail}</strong>. Thank you for multiplying the impact of Sanskrit education!
          </p>
        </div>
      </div>
    `,
  });
  return true;
}

// 1. Public: Upload Matching Confirmation Screenshot / PDF Proof
router.post('/matching-claims/proof', proofUpload.single('proof'), async (req, res) => {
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
        hrEmailSent = await sendHrVerificationEmail(saved, origin);
        if (hrEmailSent && isDbConnected() && typeof saved.save === 'function') {
          saved.hrEmailSent = true;
          await saved.save();
        }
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
        { confirmToken: token },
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
      const idx = list.findIndex((c) => c.confirmToken === token);
      if (idx >= 0) {
        list[idx] = { ...list[idx], status: nextStatus, hrConfirmedBy, hrTitle, hrNote, hrConfirmedAt: now.toISOString() };
        store.matchingClaims = list;
        writeLocalStore(store);
        updated = list[idx];
      }
    }

    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Confirmation link not found.' });
    }

    // Notify both Vyoma USA support and the employee
    const mail = getTransporter();
    if (mail) {
      const statusLabel = nextStatus === 'HR_CONFIRMED' ? 'CONFIRMED & APPROVED' : 'DECLINED';
      mail.transporter
        .sendMail({
          from: mail.from,
          to: [mail.supportEmail, updated.employeeEmail].filter(Boolean).join(', '),
          subject: `[Vyoma USA] Corporate Match ${statusLabel} — ${updated.claimCode} (${updated.employerName})`,
          text: `Corporate Matching Gift ${statusLabel}\n\nClaim Code: ${updated.claimCode}\nEmployer: ${updated.employerName}\nEmployee: ${updated.employeeName}\nEmployee Gift: $${updated.donationAmount} USD\nExpected Match: $${updated.expectedMatchAmount} USD\nReviewed By: ${hrConfirmedBy}${hrTitle ? ` (${hrTitle})` : ''}\nNote: ${hrNote || 'None'}\nTimestamp: ${now.toISOString()}`,
        })
        .catch(() => {});
    }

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

    if (isDbConnected()) {
      const updated = await MatchingClaim.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
      if (!updated) return res.status(404).json({ ok: false, message: 'Claim not found.' });
      return res.json({ ok: true, item: updated });
    }
    const store = readLocalStore();
    const list = store.matchingClaims || [];
    const idx = list.findIndex((c) => String(c._id) === String(id));
    if (idx < 0) return res.status(404).json({ ok: false, message: 'Claim not found.' });
    list[idx] = { ...list[idx], ...updates };
    store.matchingClaims = list;
    writeLocalStore(store);
    return res.json({ ok: true, item: list[idx] });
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

    const sent = await sendHrVerificationEmail(claim, getSiteOrigin(req), { isResend: true });
    if (sent && isDbConnected() && typeof claim.save === 'function') {
      claim.hrEmailSent = true;
      await claim.save();
    }
    return res.json({ ok: true, sent, message: sent ? `Verification email resent to ${claim.hrEmail}.` : 'SMTP not configured.' });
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

