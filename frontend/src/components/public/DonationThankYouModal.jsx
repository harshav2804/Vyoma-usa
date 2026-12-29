import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../common/Icon';
import { cmsApi } from '../../services/cmsApi';
import '../../styles/thank-you.css';

const PETALS = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 5) % 100}%`,
  delay: `${((i * 13) % 22) / 10}s`,
  duration: `${4.2 + ((i * 7) % 24) / 10}s`,
  size: 8 + ((i * 5) % 9),
}));

/* Amber award seal with ribbons: decorative, so it carries no text */
export function AwardSeal() {
  return (
    <svg className="vy-cert__seal" viewBox="0 0 120 138" aria-hidden="true">
      <path d="M38 84 26 134l20-9 12 13 10-44zM82 84l12 50-20-9-12 13-10-44z" fill="#093B6B" />
      <g fill="#C9922A">
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={i} cx={60 + 44 * Math.cos((i * Math.PI) / 8)} cy={56 + 44 * Math.sin((i * Math.PI) / 8)} r="11" />
        ))}
        <circle cx="60" cy="56" r="46" />
      </g>
      <circle cx="60" cy="56" r="37" fill="#FFFFFF" />
      <circle cx="60" cy="56" r="33" fill="none" stroke="#C9922A" strokeWidth="1.5" strokeDasharray="3 3" />
      <path
        d="M60 77s-20-12.3-20-27.200A11.5 11.5 0 0 1 60 43a11.5 11.5 0 0 1 20 6.800C80 64.700 60 77 60 77z"
        fill="#0F62B3"
      />
    </svg>
  );
}

function giftDate(value) {
  const d = value ? new Date(value) : new Date();
  return (Number.isNaN(d.getTime()) ? new Date() : d).toLocaleDateString('en-US', {
    timeZone: 'America/Detroit',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function DonationThankYouModal({ donation, org, onClose, onMakeAnother }) {
  const [referrerName, setReferrerName] = useState(donation?.donorName || '');
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    document.documentElement.classList.add('no-scroll');
    document.body.classList.add('no-scroll');
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('no-scroll');
      document.body.classList.remove('no-scroll');
    };
  }, []);

  const handleDownloadPdf = async () => {
    if (!donation?.receiptNumber || downloadingPdf) return;
    const url = cmsApi.getReceiptPdfUrl(donation.receiptNumber);
    setDownloadingPdf(true);
    setPdfError('');
    try {
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Could not download receipt (${res.status}).`);
      }
      const blobUrl = window.URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `Vyoma-USA-Receipt-${donation.receiptNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      setPdfError(`${err?.message || 'Could not download the receipt.'} Please try again in a moment.`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const cleanRef = referrerName.trim();
  const referralUrl = `${window.location.origin}/donate${cleanRef ? `?ref=${encodeURIComponent(cleanRef)}` : ''}`;
  const shareText = `I just supported Vyoma Sanskrit E-Learning Inc., a 501(c)(3) non-profit that keeps Sanskrit learning open to everyone. Join me: ${referralUrl}`;

  const copyRefLink = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard blocked: the link stays visible and selectable in the box
    }
  };

  const amountFormatted = Number(donation?.amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const reference = donation?.paypalCaptureId || donation?.paypalOrderId || '';
  const emailNote = donation?.emailSent
    ? `Your tax receipt has been emailed to ${donation.donorEmail}.`
    : donation?.emailQueued
      ? `Your tax receipt is on its way to ${donation.donorEmail}. You can also download it here now.`
      : 'Your tax receipt is ready. Please download it below for your records.';

  return createPortal(
    <div className="vy-cert-backdrop" onClick={onClose}>
      <div className="vy-cert-petals" aria-hidden="true">
        {PETALS.map((p, i) => (
          <i
            key={i}
            style={{ left: p.left, width: p.size, height: p.size, animationDelay: p.delay, animationDuration: p.duration }}
          />
        ))}
      </div>

      <div
        className="vy-cert"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vy-cert-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="vy-cert__close" onClick={onClose} aria-label="Close thank-you certificate">
          <Icon name="close" size={20} />
        </button>

        <div className="vy-cert__scroll">
          <div className="vy-cert__frame">
            <AwardSeal />
            <p className="vy-cert__sa" lang="sa">धन्यवादः</p>
            <h2 id="vy-cert-title" className="vy-cert__title">Certificate of Gratitude</h2>
            <p className="vy-cert__lead">Presented with heartfelt thanks to</p>
            <p className="vy-cert__name">{donation?.donorName || 'Our Valued Supporter'}</p>
            <p className="vy-cert__amount">
              <span>Your gift</span>
              <strong>${amountFormatted}</strong>
              <span>{donation?.currency || 'USD'} · {giftDate(donation?.createdAt)}</span>
            </p>
            <p className="vy-cert__msg">
              Your generosity helps learners everywhere take their first steps in Sanskrit. You are now part of the
              family that keeps this living heritage alive.
            </p>
            <p className="vy-cert__org">{org?.legalName || 'Vyoma Sanskrit E-Learning Inc.'}</p>
          </div>

          <p className="vy-cert__status" role="status">
            <Icon name="mail" size={18} />
            <span>{emailNote}</span>
          </p>

          <dl className="vy-cert__facts">
            <div>
              <dt>Receipt number</dt>
              <dd>{donation?.receiptNumber || 'Confirmed'}</dd>
            </div>
            {reference && (
              <div>
                <dt>Transaction reference</dt>
                <dd>{reference}</dd>
              </div>
            )}
            <div>
              <dt>501(c)(3) EIN</dt>
              <dd>{org?.ein || '84-2818659'}</dd>
            </div>
          </dl>

          <div className="vy-cert__actions">
            {donation?.receiptNumber && (
              <button type="button" onClick={handleDownloadPdf} disabled={downloadingPdf} className="vy-cert__btn">
                <Icon name="award" size={18} />
                <span>{downloadingPdf ? 'Preparing your receipt…' : 'Download Tax Receipt (PDF)'}</span>
              </button>
            )}
            {pdfError && (
              <p className="vy-cert__err" role="alert">
                {pdfError}
              </p>
            )}
            <button type="button" className="vy-cert__btn vy-cert__btn--line" onClick={onMakeAnother}>
              Make Another Gift
            </button>
          </div>

          <div className="vy-cert__share">
            <h3>Proud of your gift? Invite others to join you.</h3>
            <div className="vy-cert__share-row">
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent('Join me in supporting Sanskrit education — Vyoma USA')}&body=${encodeURIComponent(shareText)}`}
              >
                Email
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(referralUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                X
              </a>
            </div>
            <label className="vy-cert__field">
              <span>Name shown on your invitation link (optional)</span>
              <input type="text" maxLength={80} value={referrerName} onChange={(e) => setReferrerName(e.target.value)} />
            </label>
            <div className="vy-cert__link">
              <input type="text" readOnly value={referralUrl} aria-label="Your invitation link" onFocus={(e) => e.target.select()} />
              <button type="button" onClick={copyRefLink}>
                {copied ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
