const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const { isEmailConfigured, getDefaultFrom, sendMailSafe } = require('./mailer');

const ORG_INFO = {
  legalName: 'Vyoma Sanskrit E-Learning Inc.',
  ein: '84-2818659',
  status: '501(c)(3) Non-Profit Public Charity',
  address: '479, Wilson St, Ferndale, MI – 48220, USA',
  phone: '+1 (513)-334-7274',
  email: 'support@vyomausa.org',
  website: 'www.vyomausa.org',
  websiteUrl: 'https://vyomausa.org',
  signatory: 'Mahesh Nagesh',
};

const LOGO_CANDIDATES = [
  path.join(__dirname, '..', 'assets', 'vyoma-logo-transparent.png'),
  path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'assets', 'images', 'vyoma-logo-640-transparent.png'),
  path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'assets', 'images', 'vyoma-logo-320-transparent.png'),
  path.join(__dirname, '..', '..', '..', 'frontend', 'public', 'assets', 'images', 'vyoma-logo-640.png'),
  path.join(__dirname, '..', '..', '..', 'frontend', 'build', 'assets', 'images', 'vyoma-logo-640-transparent.png'),
  path.join(__dirname, '..', '..', '..', 'frontend', 'build', 'assets', 'images', 'vyoma-logo-640.png'),
];

const SIGNATURE_CANDIDATES = [
  path.join(__dirname, '..', 'assets', 'mahesh-signature.png'),
];

function resolveLogoPath() {
  for (const p of LOGO_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function resolveSignaturePath() {
  for (const p of SIGNATURE_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Converts a USD number (e.g. 150 or 150.25) into formal receipt words:
 * 150 -> "One Hundred and Fifty Only"
 * 1250.5 -> "One Thousand Two Hundred and Fifty and Fifty Cents Only"
 */
function numberToUsdWords(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return 'Zero Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const underThousand = (n) => {
    let out = '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h > 0) {
      out += `${ones[h]} Hundred`;
      if (rem > 0) out += ' and ';
    }
    if (rem >= 20) {
      out += tens[Math.floor(rem / 10)];
      if (rem % 10 > 0) out += ` ${ones[rem % 10]}`;
    } else if (rem > 0) {
      out += ones[rem];
    }
    return out;
  };

  const whole = Math.floor(num);
  const cents = Math.round((num - whole) * 100);

  const parts = [];
  const millions = Math.floor(whole / 1_000_000);
  const thousands = Math.floor((whole % 1_000_000) / 1000);
  const rest = whole % 1000;

  if (millions > 0) parts.push(`${underThousand(millions)} Million`);
  if (thousands > 0) parts.push(`${underThousand(thousands)} Thousand`);
  if (rest > 0) parts.push(underThousand(rest));

  const wholeWords = parts.join(' ').trim() || 'Zero';
  if (cents > 0) {
    return `${wholeWords} and ${underThousand(cents)} Cents Only`;
  }
  return `${wholeWords} Only`;
}

function formatReceiptDate(input) {
  const d = new Date(input || Date.now());
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = months[d.getMonth()];
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mmm}-${yy}`;
}

/**
 * Generates an official, single-page, luxury Royal Blue 501(c)(3) Donation Receipt PDF.
 */
function generateDonationReceiptPdf(donation) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'LETTER', // 612 x 792 pt
        margin: 0,
        autoFirstPage: true,
        bufferPages: true,
      });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const W = doc.page.width; // 612
      const H = doc.page.height; // 792
      const NAVY = '#0756A6';
      const ROYAL = '#2389D1';
      const SKY = '#87BDE9';
      const ICE = '#E8F3FC';
      const TINT = '#F5FAFF';
      const INK = '#0B2540';
      const MUTED = '#4A6684';

      const amtNum = Number(donation.amount || 0);
      const amountShort = `$${amtNum.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      const amountWords = numberToUsdWords(amtNum);
      const dateStr = formatReceiptDate(donation.createdAt);
      const provider = String(donation.provider || 'paypal').toLowerCase();
      const txRef = donation.paypalCaptureId || donation.paypalOrderId || '';
      const donorName = String(donation.donorName || 'Valued Supporter').trim();
      const donorEmail = String(donation.donorEmail || '—').trim();
      const donorPhone = String(donation.donorPhone || '—').trim();
      const donorAddress = String(donation.donorAddress || '—').trim();
      const receiptNo = String(donation.receiptNumber || '—').trim();

      // 1. Page Background + Luxury Double Frame Border
      doc.rect(0, 0, W, H).fill('#FFFFFF');
      doc.roundedRect(22, 22, W - 44, H - 44, 14).lineWidth(1.6).strokeColor(NAVY).stroke();
      doc.roundedRect(27, 27, W - 54, H - 54, 11).lineWidth(0.6).strokeColor(SKY).stroke();

      // 2. Executive Royal Blue & Crisp White Letterhead Header (Exact Logo — Zero Sticker/Box)
      doc.save();
      doc.roundedRect(28, 28, W - 56, 126, 10).clip();
      // Pure white letterhead background with whisper-soft ice-blue diagonal sheen on far right
      doc.rect(28, 28, W - 56, 126).fill('#FFFFFF');
      doc.circle(W - 32, 36, 115).fillOpacity(0.45).fill(ICE);
      doc.circle(W - 115, 148, 72).fillOpacity(0.32).fill(TINT);
      doc.fillOpacity(1);
      // Luxury Royal Navy + Azure top crown ribbon
      doc.rect(28, 28, W - 56, 10).fill(NAVY);
      doc.rect(28, 38, W - 56, 2.5).fill(ROYAL);
      doc.restore();
      doc.fillOpacity(1);

      // Exact Vyoma Official Logo directly on clean white letterhead (no sticker, no pill, no border)
      const logoPath = resolveLogoPath();
      if (logoPath) {
        try {
          doc.image(logoPath, 44, 52, { fit: [122, 82], align: 'center', valign: 'center' });
        } catch {
          doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(20).text('VYOMA', 56, 82);
        }
      } else {
        doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(18).text('VYOMA USA', 50, 82);
      }

      // Crisp vertical sky-blue divider between exact logo and organization credentials
      doc.moveTo(178, 56).lineTo(178, 134).lineWidth(1).strokeColor(SKY).stroke();

      // Organization Title & 501(c)(3) Credentials
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(18.5)
        .text(ORG_INFO.legalName, 194, 55, { width: 374, lineBreak: false });

      doc
        .fillColor(ROYAL)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`EIN: ${ORG_INFO.ein}   |   ${ORG_INFO.status}`, 194, 80, { width: 374, lineBreak: false });

      doc
        .fillColor(INK)
        .font('Helvetica')
        .fontSize(9)
        .text(`Address: ${ORG_INFO.address}`, 194, 98, { width: 374, lineBreak: false });
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(8.8)
        .text(`${ORG_INFO.phone}   |   ${ORG_INFO.email}   |   ${ORG_INFO.website}`, 194, 113, {
          width: 374,
          lineBreak: false,
        });

      // Executive Royal Navy divider bar closing the letterhead
      doc.rect(28, 150, W - 56, 4).fill(NAVY);

      // 3. Receipt Banner + Amount Highlight Box
      const metaY = 168;
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(14.5)
        .text('OFFICIAL DONATION RECEIPT', 44, metaY, { lineBreak: false });

      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(9.5)
        .text(`Receipt No.: ${receiptNo}     |     Date: ${dateStr}`, 44, metaY + 20, { lineBreak: false });

      // Prominent Royal Blue Amount Pill on Right
      doc.roundedRect(W - 196, metaY - 4, 152, 42, 10).fillAndStroke(TINT, ROYAL);
      doc
        .fillColor(MUTED)
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .text('CONTRIBUTION AMOUNT', W - 186, metaY + 2, { width: 132, align: 'center', lineBreak: false });
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(16.5)
        .text(amountShort, W - 186, metaY + 14, { width: 132, align: 'center', lineBreak: false });

      // Divider
      doc.moveTo(44, 222).lineTo(W - 44, 222).lineWidth(0.8).strokeColor(SKY).stroke();

      // 4. Donor Acknowledgment Card ("Received with heartful thanks from")
      const cardY = 234;
      const cardH = 200;
      doc.roundedRect(44, cardY, W - 88, cardH, 10).fillAndStroke(TINT, SKY);

      doc
        .fillColor(ROYAL)
        .font('Helvetica-BoldOblique')
        .fontSize(11)
        .text('Received with heartful thanks from', 60, cardY + 14, { lineBreak: false });

      const drawFieldRow = (label, value, yPos, maxLines = 1) => {
        doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(9.5).text(label, 60, yPos, { width: 132, lineBreak: false });
        doc
          .fillColor(INK)
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text(value, 194, yPos - 1, { width: W - 254, height: maxLines * 15, ellipsis: true });
        const lineY = yPos + (maxLines > 1 ? 26 : 14);
        doc
          .moveTo(194, lineY)
          .lineTo(W - 60, lineY)
          .lineWidth(0.5)
          .dash(2, { space: 2 })
          .strokeColor('#A7CBE8')
          .stroke()
          .undash();
      };

      drawFieldRow('Name', donorName, cardY + 38, 1);
      drawFieldRow('A sum of Dollars', amountWords, cardY + 66, 2);
      drawFieldRow('Address', donorAddress, cardY + 106, 2);
      drawFieldRow('Email ID:', donorEmail, cardY + 146, 1);
      drawFieldRow('Contact Number:', donorPhone, cardY + 172, 1);

      // 5. Payment Mode Checklist Card (Cash / Cheque / Wire Transfer / PayPal)
      const payY = 448;
      const payH = 128;
      doc.roundedRect(44, payY, W - 88, payH, 10).fillAndStroke('#FFFFFF', '#C6DFF4');

      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('MODE OF PAYMENT', 60, payY + 12, { lineBreak: false });

      const drawCheckRow = (checked, label, detail, yPos) => {
        // Checkbox square
        if (checked) {
          doc.roundedRect(60, yPos, 13, 13, 3).fill(NAVY);
          doc
            .moveTo(63, yPos + 6.5)
            .lineTo(65.8, yPos + 9.5)
            .lineTo(70.5, yPos + 3.5)
            .lineWidth(1.6)
            .strokeColor('#FFFFFF')
            .stroke();
        } else {
          doc.roundedRect(60, yPos, 13, 13, 3).lineWidth(1).strokeColor(SKY).stroke();
        }
        doc
          .fillColor(checked ? NAVY : INK)
          .font(checked ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(9.5)
          .text(label, 80, yPos + 1.5, { continued: Boolean(detail), width: W - 140 });
        if (detail) {
          doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(`   ${detail}`);
        }
      };

      const isZelle = provider === 'zelle';
      const isCheque = provider === 'cheque' || provider === 'check';
      const isWire = provider === 'wire' || provider === 'bank';
      const isPaypal = !isZelle && !isCheque && !isWire;
      const zelleRef = donation.zelleReference || txRef || '';

      drawCheckRow(
        isZelle,
        'Zelle',
        isZelle
          ? `${amountShort} USD  ${zelleRef ? `|  Ref: ${zelleRef}` : '|  Verified'}`
          : '....................................................................................',
        payY + 34
      );
      drawCheckRow(
        isCheque,
        'Cheque (Cheque No. ............................................) (Subject to Realisation)',
        '',
        payY + 56
      );
      drawCheckRow(
        isWire,
        'Wire Transfer',
        isWire ? txRef || 'Confirmed Transfer' : '..........................................................................',
        payY + 78
      );
      drawCheckRow(
        isPaypal,
        'PayPal',
        isPaypal
          ? `${amountShort} USD  ${txRef ? `|  Ref: ${txRef}` : '|  Completed'}`
          : '................................................................................',
        payY + 100
      );

      // 6. Official IRS 501(c)(3) Tax-Deductibility Box
      const irsY = 588;
      doc.roundedRect(44, irsY, W - 88, 62, 9).fillAndStroke(ICE, ROYAL);
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(9.8)
        .text(
          'We hereby state that the Organisation did not provide any goods or services for donation.',
          58,
          irsY + 12,
          { width: W - 116 }
        );
      doc
        .fillColor('#233C57')
        .font('Helvetica')
        .fontSize(8.6)
        .text(
          `${ORG_INFO.legalName} is an IRS-recognized U.S. 501(c)(3) non-profit public charity (EIN: ${ORG_INFO.ein}). Your contribution is tax-deductible to the fullest extent permitted by law. Please retain this receipt for your tax records.`,
          58,
          irsY + 29,
          { width: W - 116, lineGap: 2 }
        );

      // 7. Signatory & Contact Footer (Single-Page Bottom Block)
      const footY = 662;
      // Left: Official Contact Details
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(ORG_INFO.legalName, 48, footY + 6, { lineBreak: false });
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(8.6)
        .text(`EIN: ${ORG_INFO.ein}`, 48, footY + 20, { lineBreak: false })
        .text(`${ORG_INFO.phone}  |  ${ORG_INFO.email}`, 48, footY + 33, { lineBreak: false })
        .text(ORG_INFO.website, 48, footY + 46, { lineBreak: false });

      // Center-Right Official Circular 501(c)(3) Seal Sticker beside Signature
      const sealCx = W - 266;
      const sealCy = footY + 38;
      doc.save();
      doc.circle(sealCx, sealCy, 29).fillOpacity(0.08).fill(ROYAL);
      doc.fillOpacity(1);
      doc.circle(sealCx, sealCy, 29).lineWidth(1.2).strokeOpacity(0.55).strokeColor(NAVY).stroke();
      doc.circle(sealCx, sealCy, 25).lineWidth(0.6).dash(2, { space: 2 }).strokeOpacity(0.5).strokeColor(ROYAL).stroke().undash();
      doc.strokeOpacity(1);
      doc
        .fillColor(NAVY)
        .fillOpacity(0.72)
        .font('Helvetica-Bold')
        .fontSize(6.4)
        .text('VYOMA USA', sealCx - 24, sealCy - 14, { width: 48, align: 'center', lineBreak: false })
        .fontSize(7.6)
        .text('501(c)(3)', sealCx - 24, sealCy - 4, { width: 48, align: 'center', lineBreak: false })
        .font('Helvetica')
        .fontSize(5.6)
        .text('VERIFIED', sealCx - 24, sealCy + 7, { width: 48, align: 'center', lineBreak: false });
      doc.restore();
      doc.fillOpacity(1);

      // Right: Authorized Signatory with Mahesh Nagesh's Official Signature
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(9)
        .text(`For ${ORG_INFO.legalName}`, W - 260, footY, { width: 212, align: 'right', lineBreak: false });

      const sigPath = resolveSignaturePath();
      if (sigPath) {
        try {
          doc.image(sigPath, W - 178, footY + 12, {
            fit: [130, 34],
            align: 'right',
            valign: 'bottom',
          });
        } catch {
          // fallback cleanly if signature image cannot be decoded
        }
      }

      doc
        .moveTo(W - 220, footY + 48)
        .lineTo(W - 48, footY + 48)
        .lineWidth(0.8)
        .strokeColor(NAVY)
        .stroke();

      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(ORG_INFO.signatory, W - 260, footY + 53, { width: 212, align: 'right', lineBreak: false });
      doc
        .fillColor(MUTED)
        .font('Helvetica')
        .fontSize(8)
        .text('Authorized Signatory', W - 260, footY + 67, { width: 212, align: 'right', lineBreak: false });

      // Bottom Royal Bar
      doc.rect(28, H - 36, W - 56, 8).fill(NAVY);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Sends a branded Thank-You email with the official 501(c)(3) PDF receipt attached.
 * Gracefully skips if email is not yet configured.
 */
async function sendThankYouEmail(donation, pdfBuffer) {
  if (!isEmailConfigured() || !donation.donorEmail) {
    return { sent: false, reason: 'Email not configured yet (add SMTP_* or RESEND_API_KEY)' };
  }

  const from = getDefaultFrom(ORG_INFO.legalName);
  const amountStr = `$${Number(donation.amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${donation.currency || 'USD'}`;

  const html = `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; border: 1px solid #d7e7f7; border-radius: 14px; overflow: hidden;">
      <div style="background: #0756A6; color: #FFFFFF; padding: 26px 28px;">
        <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #87BDE9;">Vyoma Sanskrit E-Learning Inc. · 501(c)(3)</p>
        <h1 style="margin: 0; font-size: 24px;">Namaste ${donation.donorName || 'Friend'}, Thank You!</h1>
      </div>
      <div style="padding: 26px 28px; color: #16324f; line-height: 1.65; background: #FFFFFF;">
        <p>Received with heartful thanks — we are deeply grateful for your generous contribution of <strong style="color: #0756A6;">${amountStr}</strong> (Dollars ${numberToUsdWords(donation.amount)}) toward teaching Sanskrit to learners of all ages worldwide.</p>
        <div style="background: #F5FAFF; border: 1px solid #87BDE9; border-radius: 10px; padding: 16px 18px; margin: 18px 0;">
          <p style="margin: 0 0 6px;"><strong>Receipt Number:</strong> ${donation.receiptNumber}</p>
          <p style="margin: 0 0 6px;"><strong>Amount:</strong> ${amountStr}</p>
          <p style="margin: 0 0 6px;"><strong>Transaction Reference:</strong> ${donation.paypalCaptureId || donation.paypalOrderId || '—'}</p>
          <p style="margin: 0;"><strong>Tax Status:</strong> 501(c)(3) Public Charity · EIN ${ORG_INFO.ein}</p>
        </div>
        <p>Your official <strong>single-page PDF tax-deductible donation receipt</strong> is attached to this email for your records. We hereby state that the Organisation did not provide any goods or services for donation.</p>
        <p style="margin-top: 22px;">With warmest gratitude,<br/><strong>${ORG_INFO.signatory}</strong><br/>For ${ORG_INFO.legalName}<br/><a href="${ORG_INFO.websiteUrl}" style="color: #2389D1;">${ORG_INFO.website}</a> · ${ORG_INFO.phone}</p>
      </div>
    </div>
  `;

  await sendMailSafe({
    from,
    to: donation.donorEmail,
    bcc: (process.env.DONATION_NOTIFY_EMAIL || '').trim() || undefined,
    subject: `Thank You for Your Gift to Vyoma USA — Receipt #${donation.receiptNumber}`,
    html,
    attachments: [
      {
        filename: `Vyoma-USA-Receipt-${donation.receiptNumber}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return { sent: true };
}

module.exports = {
  generateDonationReceiptPdf,
  sendThankYouEmail,
  numberToUsdWords,
};
