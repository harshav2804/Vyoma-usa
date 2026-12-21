import { useRef, useState } from 'react';
import Icon from '../common/Icon';
import { cmsApi } from '../../services/cmsApi';
import '../../styles/checkout-modal.css';

export default function ZelleReceiptForm({ defaultAmount = 100 }) {
  const fileRef = useRef(null);
  const [formRenderedAt] = useState(() => Date.now());
  const [hpWebsite, setHpWebsite] = useState('');
  const [form, setForm] = useState({
    donorName: '',
    donorEmail: '',
    donorPhone: '',
    donorAddress: '',
    amount: String(defaultAmount || 100),
    zelleDate: new Date().toISOString().slice(0, 10),
    zelleReference: '',
    zelleSender: '',
    proofUrl: '',
    proofFilename: '',
    note: '',
  });
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  const handleProofUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const res = await cmsApi.uploadMatchingProof(file);
      setForm((p) => ({ ...p, proofUrl: res.url || '', proofFilename: res.filename || file.name }));
    } catch (err) {
      setError(err?.message || 'Could not upload payment proof (max 5 MB PNG/JPG/PDF).');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (
      !form.donorName.trim() ||
      !form.donorEmail.trim() ||
      !form.donorPhone.trim() ||
      !form.donorAddress.trim() ||
      !Number(form.amount) ||
      !form.zelleDate ||
      !form.zelleReference.trim() ||
      !form.zelleSender.trim() ||
      !form.proofUrl
    ) {
      setError('All fields and your Zelle payment confirmation screenshot are compulsory to issue an official 501(c)(3) receipt.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await cmsApi.submitZelleClaim({
        donorName: form.donorName.trim(),
        donorEmail: form.donorEmail.trim(),
        donorPhone: form.donorPhone.trim(),
        donorAddress: form.donorAddress.trim(),
        amount: Number(form.amount),
        zelleDate: form.zelleDate,
        zelleReference: form.zelleReference.trim(),
        zelleSender: form.zelleSender.trim(),
        proofUrl: form.proofUrl,
        note: form.note.trim(),
        website: hpWebsite,
        formRenderedAt,
      });
      setSubmitted(res);
    } catch (err) {
      setError(err?.message || 'Could not submit Zelle receipt request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="vy-zf-done" role="status">
        <div className="vy-zf-done__head">
          <span className="vy-zf-done__icon">
            <Icon name="check" size={16} />
          </span>
          <strong>Zelle Receipt Verification Submitted!</strong>
        </div>
        <p>{submitted.message}</p>
        <div className="vy-zf-done__meta">
          <span>
            Tracking Receipt #: <code>{submitted.donation?.receiptNumber}</code>
          </span>
          <span>Status: Pending Bank Verification</span>
        </div>
        <button
          type="button"
          className="dn-cta-btn dn-cta-btn--soft"
          onClick={() => {
            setSubmitted(null);
            setForm((p) => ({ ...p, zelleReference: '', proofUrl: '', proofFilename: '', note: '' }));
          }}
        >
          Submit Another Zelle Receipt
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="vy-zf-form" noValidate>
      <input
        type="text"
        name="website"
        value={hpWebsite}
        onChange={(e) => setHpWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none', height: 0, width: 0 }}
      />

      <div className="vy-zf-head">
        <span className="vy-zf-badge">Compulsory for 501(c)(3) Receipt</span>
        <h4>Request Official Zelle Tax Receipt</h4>
        <p>
          After sending your Zelle transfer, submit your details and confirmation screenshot below. Once Vyoma USA
          matches your transfer against our bank statement, your official PDF receipt will be emailed automatically.
        </p>
      </div>

      <div className="vy-zf-grid">
        <label className="vy-zf-field">
          <span>Full Name *</span>
          <input
            type="text"
            required
            placeholder="Your full name"
            value={form.donorName}
            onChange={(e) => setForm((p) => ({ ...p, donorName: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field">
          <span>Email (Receipt Sent Here) *</span>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={form.donorEmail}
            onChange={(e) => setForm((p) => ({ ...p, donorEmail: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field">
          <span>Contact Number *</span>
          <input
            type="tel"
            required
            placeholder="+1 (513) 555-0192"
            value={form.donorPhone}
            onChange={(e) => setForm((p) => ({ ...p, donorPhone: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field">
          <span>Amount Sent (USD) *</span>
          <div className="vy-zf-amt">
            <i>$</i>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
            />
          </div>
        </label>

        <label className="vy-zf-field vy-zf-field--full">
          <span>Full Mailing Address (Street, City, State, ZIP) *</span>
          <input
            type="text"
            required
            placeholder="e.g., 1312 Trestlewood Lane, San Jose, CA 95138, USA"
            value={form.donorAddress}
            onChange={(e) => setForm((p) => ({ ...p, donorAddress: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field">
          <span>Transfer Date *</span>
          <input
            type="date"
            required
            value={form.zelleDate}
            onChange={(e) => setForm((p) => ({ ...p, zelleDate: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field">
          <span>Zelle Confirmation / Reference # *</span>
          <input
            type="text"
            required
            placeholder="e.g., ZEL-98234120"
            value={form.zelleReference}
            onChange={(e) => setForm((p) => ({ ...p, zelleReference: e.target.value }))}
          />
        </label>

        <label className="vy-zf-field vy-zf-field--full">
          <span>Sender Bank / Zelle Account Name *</span>
          <input
            type="text"
            required
            placeholder="e.g., Chase Bank — Laxmikant Joshi"
            value={form.zelleSender}
            onChange={(e) => setForm((p) => ({ ...p, zelleSender: e.target.value }))}
          />
        </label>

        <div
          className="vy-zf-field vy-zf-field--full"
          data-vy-required
          data-vy-filled={form.proofUrl ? 'true' : 'false'}
          data-vy-label="Zelle payment proof"
          data-vy-message="Please upload your Zelle payment screenshot or PDF proof."
        >
          <span>Zelle Payment Screenshot / PDF Proof * (max 5 MB)</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={handleProofUpload}
            disabled={uploading}
            hidden
          />
          <div className={`vy-zf-upload${form.proofUrl ? ' is-attached' : ''}`}>
            <button
              type="button"
              className="vy-zf-upload__btn"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              <Icon name="upload" size={15} />
              <span>{uploading ? 'Uploading Proof…' : form.proofUrl ? 'Replace Proof File' : 'Choose Screenshot / PDF'}</span>
            </button>
            <span className="vy-zf-upload__name">
              {form.proofUrl ? `✓ ${form.proofFilename}` : 'PNG, JPG, WEBP, or PDF confirmation required'}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="vy-pp-error" role="alert">
          {error}
        </div>
      )}

      <button type="submit" className="dn-cta-btn" disabled={submitting || uploading}>
        <Icon name="shield" size={16} />
        <span>{submitting ? 'Submitting for Verification…' : 'Submit Zelle Details for 501(c)(3) Receipt'}</span>
      </button>
    </form>
  );
}
