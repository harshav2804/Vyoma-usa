import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../common/Icon';
import { StarBorderCard } from '../common/MotionBits';
import { cmsApi } from '../../services/cmsApi';

export default function DonationThankYouModal({ donation, org, onClose, onMakeAnother }) {
  const [referrerName, setReferrerName] = useState(donation?.donorName || '');
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    document.documentElement.classList.add('no-scroll');
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('no-scroll');
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);

  const handleDownloadPdf = async () => {
    if (!donation?.receiptNumber || downloadingPdf) return;
    const url = cmsApi.getReceiptPdfUrl(donation.receiptNumber);
    const filename = `Vyoma-USA-Receipt-${donation.receiptNumber}.pdf`;
    setDownloadingPdf(true);
    setPdfError('');
    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Could not download receipt (${res.status}).`);
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      setPdfError(err?.message || 'Opening receipt in a new tab…');
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://vyomausa.org';
  const cleanRef = referrerName.trim();
  const referralUrl = cleanRef
    ? `${origin}/donate?ref=${encodeURIComponent(cleanRef)}`
    : `${origin}/donate`;

  const shareText = cleanRef
    ? `I just supported Vyoma Sanskrit E-Learning Inc. (501(c)(3)) in preserving 3,500+ years of Sanskrit education worldwide. Join me in making a tax-deductible contribution: ${referralUrl}`
    : `Support Vyoma Sanskrit E-Learning Inc. (501(c)(3)) in keeping 500+ online Sanskrit courses accessible to learners worldwide: ${referralUrl}`;

  const copyRefLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(referralUrl).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(
    'Join Me in Supporting Sanskrit Education — Vyoma USA'
  )}&body=${encodeURIComponent(shareText)}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralUrl)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  const amountFormatted = Number(donation?.amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
  });

  const modalNode = (
    <div className="dn-ty-backdrop" role="dialog" aria-modal="true" aria-labelledby="dn-ty-title" onClick={onClose}>
      <div className="dn-ty-wrap" onClick={(e) => e.stopPropagation()}>
        <StarBorderCard className="dn-ty-star">
          <div className="dn-ty-modal">
            <button type="button" className="dn-ty-close" onClick={onClose} aria-label="Close thank you popup">
              ×
            </button>

            {/* Ceremonial Luxury Header */}
            <div className="dn-ty-hero">
              <div className="dn-ty-crest" aria-hidden="true">
                <Icon name="award" size={26} />
              </div>
              <span className="dn-ty-sanskrit" lang="sa">॥ धन्यवादः · विद्या दानं परमं दानम् ॥</span>
              <h2 id="dn-ty-title">
                Thank You{donation?.donorName ? `, ${donation.donorName}` : ''}!
              </h2>
              <p className="dn-ty-sub">
                Your generous tax-deductible contribution of{' '}
                <strong>
                  ${amountFormatted} {donation?.currency || 'USD'}
                </strong>{' '}
                empowers {org?.legalName || 'Vyoma Sanskrit E-Learning Inc.'} to carry authentic Sanskrit learning to
                thousands of students worldwide.
              </p>
            </div>

            {/* Verified Official 501(c)(3) Receipt Strip */}
            <div className="dn-ty-body">
              <div className="dn-ty-receipt-grid">
                <div className="dn-ty-receipt-cell">
                  <span>Receipt Number</span>
                  <strong>{donation?.receiptNumber || 'Confirmed'}</strong>
                </div>
                <div className="dn-ty-receipt-cell">
                  <span>Transaction Reference</span>
                  <strong>{donation?.paypalCaptureId || donation?.paypalOrderId || 'PayPal Verified'}</strong>
                </div>
                <div className="dn-ty-receipt-cell">
                  <span>501(c)(3) Federal EIN</span>
                  <strong>{org?.ein || '84-2818659'}</strong>
                </div>
              </div>

              <p className="dn-ty-status">
                <Icon name="check" size={15} />
                <span>
                  {donation?.emailSent
                    ? `Official PDF tax receipt has been emailed to ${donation.donorEmail}.`
                    : 'Your official 501(c)(3) tax receipt is ready for instant PDF download below.'}
                </span>
              </p>

              <div className="dn-ty-primary-actions">
                {donation?.receiptNumber && (
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={downloadingPdf}
                    className="dn-cta-btn"
                  >
                    <Icon name="award" size={16} />
                    <span>
                      {downloadingPdf
                        ? 'Downloading Official PDF Receipt…'
                        : 'Download Official 501(c)(3) PDF Receipt'}
                    </span>
                  </button>
                )}
                {pdfError && (
                  <p className="dn-ty-pdf-err" role="alert">
                    {pdfError}
                  </p>
                )}
                <button type="button" className="dn-ty-secondary-btn" onClick={onMakeAnother}>
                  Make Another Contribution
                </button>
              </div>

              {/* Luxury Referral & Multiply Impact Card */}
              <div className="dn-ty-refer">
                <div className="dn-ty-refer__head">
                  <div>
                    <span className="dn-ty-refer__kicker">Multiply Your Impact</span>
                    <h3>Refer Friends &amp; Family to Donate</h3>
                    <p>
                      Share your personal Vyoma USA donation link — every referral helps sustain free Sanskrit courses
                      and youth camps across America.
                    </p>
                  </div>
                </div>

                <div className="dn-ty-refer__input-row">
                  <input
                    type="text"
                    className="dn-ty-refer__name"
                    value={referrerName}
                    onChange={(e) => setReferrerName(e.target.value)}
                    placeholder="Your name for referral greeting (optional)"
                    aria-label="Your name for referral link"
                  />
                  <div className="dn-ty-refer__link-box">
                    <input type="text" readOnly value={referralUrl} aria-label="Personal donation referral link" />
                    <button type="button" onClick={copyRefLink}>
                      <Icon name={copied ? 'check' : 'copy'} size={14} />
                      <span>{copied ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                <div className="dn-ty-share-row">
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="dn-share-btn">
                    <Icon name="phone" size={14} />
                    <span>WhatsApp</span>
                  </a>
                  <a href={emailUrl} className="dn-share-btn">
                    <Icon name="mail" size={14} />
                    <span>Email</span>
                  </a>
                  <a href={linkedinUrl} target="_blank" rel="noopener noreferrer" className="dn-share-btn">
                    <Icon name="globe" size={14} />
                    <span>LinkedIn</span>
                  </a>
                  <a href={xUrl} target="_blank" rel="noopener noreferrer" className="dn-share-btn">
                    <Icon name="external" size={14} />
                    <span>Share on X</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </StarBorderCard>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

