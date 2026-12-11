const PDFDocument = require('pdfkit');
const nodemailer = require('nodemailer');

const ORG_INFO = {
  legalName: 'Vyoma Sanskrit E-Learning Inc.',
  ein: '84-2818659',
  status: '501(c)(3) Non-Profit Public Charity',
  address: '479, Wilson St, Ferndale, MI – 48220, USA',
  email: 'support@vyomausa.org',
  website: 'https://vyomausa.org',
};

/**
 * Generates an official IRS-compliant 501(c)(3) Tax-Deductible Donation Receipt PDF as a Buffer.
 */
function generateDonationReceiptPdf(donation) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'LETTER', margin: 50 });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const amountStr = `$${Number(donation.amount || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} ${donation.currency || 'USD'}`;

      const dateStr = new Date(donation.createdAt || Date.now()).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      // Top Vyoma Blue Header Band
      doc.rect(0, 0, doc.page.width, 118).fill('#0756A6');

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text(ORG_INFO.legalName, 50, 34);

      doc
        .fillColor('#E8F3FC')
        .font('Helvetica')
        .fontSize(10.5)
        .text(`${ORG_INFO.status}  |  EIN: ${ORG_INFO.ein}`, 50, 64)
        .text(`${ORG_INFO.address}  |  ${ORG_INFO.email}`, 50, 80);

      // Receipt Title Banner
      doc
        .fillColor('#0756A6')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text('OFFICIAL DONATION RECEIPT & TAX INVOICE', 50, 144);

      doc
        .fillColor('#4a6684')
        .font('Helvetica')
        .fontSize(10)
        .text('Thank you for advancing free and accessible Sanskrit education worldwide.', 50, 168);

      // Receipt Meta Box
      const boxY = 198;
      doc
        .roundedRect(50, boxY, doc.page.width - 100, 185, 8)
        .fillAndStroke('#F5FAFF', '#87BDE9');

      const leftX = 68;
      const rightX = 250;
      let y = boxY + 20;

      const rows = [
        ['Receipt / Invoice Number:', donation.receiptNumber || '—'],
        ['Date of Contribution:', dateStr],
        ['Donor Name:', donation.donorName || 'Valued Supporter'],
        ['Donor Email:', donation.donorEmail || '—'],
        ['Contribution Amount:', amountStr],
        ['Payment Method:', `PayPal (${donation.status || 'COMPLETED'})`],
        ['Transaction Reference:', donation.paypalCaptureId || donation.paypalOrderId || '—'],
      ];

      rows.forEach(([label, val], idx) => {
        doc
          .fillColor('#4a6684')
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text(label, leftX, y);

        doc
          .fillColor(idx === 4 ? '#0756A6' : '#0b2540')
          .font(idx === 4 ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(idx === 4 ? 12 : 10.5)
          .text(String(val), rightX, y, { width: 290 });

        y += 23;
      });

      // Donor Note if provided
      let nextY = boxY + 205;
      if (donation.note) {
        doc
          .fillColor('#0756A6')
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text('Dedication / Note:', 50, nextY);
        doc
          .fillColor('#233c57')
          .font('Helvetica')
          .fontSize(10)
          .text(donation.note, 50, nextY + 16, { width: doc.page.width - 100 });
        nextY += 50;
      }

      // Official IRS 501(c)(3) Disclosure Box
      doc
        .roundedRect(50, nextY, doc.page.width - 100, 96, 8)
        .fillAndStroke('#E8F3FC', '#2389D1');

      doc
        .fillColor('#0756A6')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('IRS 501(c)(3) Tax-Deductibility Statement', 68, nextY + 15);

      doc
        .fillColor('#16324f')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `${ORG_INFO.legalName} is a registered U.S. 501(c)(3) non-profit, non-religious, and non-political public charity (Federal EIN: ${ORG_INFO.ein}). No goods or services were provided in exchange for this charitable contribution. Please retain this receipt for your federal income tax records.`,
          68,
          nextY + 34,
          { width: doc.page.width - 136, lineGap: 3 }
        );

      // Warm Gratitude Sign-off
      const signY = nextY + 122;
      doc
        .fillColor('#0756A6')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text('Dhanyavada! With Deep Gratitude,', 50, signY);

      doc
        .fillColor('#233c57')
        .font('Helvetica')
        .fontSize(10.5)
        .text(`Board & Team — ${ORG_INFO.legalName}`, 50, signY + 18)
        .text(`${ORG_INFO.website}  |  ${ORG_INFO.email}`, 50, signY + 34);

      // Footer
      doc
        .moveTo(50, doc.page.height - 62)
        .lineTo(doc.page.width - 50, doc.page.height - 62)
        .strokeColor('#87BDE9')
        .stroke();

      doc
        .fillColor('#547290')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `Generated automatically by ${ORG_INFO.legalName} · EIN ${ORG_INFO.ein} · Non-profit, non-religious, non-political.`,
          50,
          doc.page.height - 50,
          { align: 'center', width: doc.page.width - 100 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function getSmtpTransporter() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();

  if (!host || !user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

/**
 * Sends a branded Thank-You email with the official 501(c)(3) PDF receipt attached.
 * Gracefully skips if SMTP env vars are not yet configured.
 */
async function sendThankYouEmail(donation, pdfBuffer) {
  const transporter = getSmtpTransporter();
  if (!transporter || !donation.donorEmail) {
    return { sent: false, reason: 'SMTP not configured yet (add SMTP_HOST, SMTP_USER, SMTP_PASS to backend/.env)' };
  }

  const from = (process.env.SMTP_FROM || `"${ORG_INFO.legalName}" <${process.env.SMTP_USER}>`).trim();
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
        <p>We are deeply grateful for your generous contribution of <strong style="color: #0756A6;">${amountStr}</strong> toward teaching Sanskrit to learners of all ages worldwide.</p>
        <div style="background: #F5FAFF; border: 1px solid #87BDE9; border-radius: 10px; padding: 16px 18px; margin: 18px 0;">
          <p style="margin: 0 0 6px;"><strong>Receipt Number:</strong> ${donation.receiptNumber}</p>
          <p style="margin: 0 0 6px;"><strong>Amount:</strong> ${amountStr}</p>
          <p style="margin: 0 0 6px;"><strong>Transaction ID:</strong> ${donation.paypalCaptureId || donation.paypalOrderId || '—'}</p>
          <p style="margin: 0;"><strong>Tax Status:</strong> 501(c)(3) Public Charity · EIN ${ORG_INFO.ein}</p>
        </div>
        <p>Your official <strong>PDF tax-deductible donation receipt</strong> is attached to this email for your records. No goods or services were provided in exchange for this gift.</p>
        <p style="margin-top: 22px;">With warmest gratitude,<br/><strong>${ORG_INFO.legalName}</strong><br/><a href="${ORG_INFO.website}" style="color: #2389D1;">${ORG_INFO.website}</a></p>
      </div>
    </div>
  `;

  await transporter.sendMail({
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
};

