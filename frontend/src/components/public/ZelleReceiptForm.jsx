import { useState } from 'react';
import Icon from '../common/Icon';
import { cmsApi } from '../../services/cmsApi';

export default function ZelleReceiptForm({ defaultAmount = 100 }) {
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
      <div
        role="status"
        style={{
          marginTop: '1rem',
          padding: '1rem 1.1rem',
          borderRadius: 14,
          background: '#F5FAFF',
          border: '1px solid rgba(7,86,166,0.22)',
          textAlign: 'left',
          display: 'grid',
          gap: '0.45rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#0756A6', fontWeight: 700 }}>
          <Icon name="check" size={16} />
          <span>Zelle Receipt Verification Submitted!</span>
        </div>
        <p style={{ margin: 0, fontSize: '0.86rem', color: '#16324f', lineHeight: 1.5 }}>
          {submitted.message}
        </p>
        <div style={{ fontSize: '0.8rem', color: '#4a6b8a' }}>
          <strong>Tracking Receipt #:</strong> <code>{submitted.donation?.receiptNumber}</code> ·{' '}
          <strong>Status:</strong> Pending Bank Match Verification
        </div>
        <button
          type="button"
          className="dn-cta-btn dn-cta-btn--soft"
          style={{ marginTop: '0.35rem' }}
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
    <form
      onSubmit={handleSubmit}
      className="vy-pp-box"
      style={{
        marginTop: '1.1rem',
        paddingTop: '1rem',
        borderTop: '1px solid rgba(7,86,166,0.14)',
        textAlign: 'left',
      }}
      noValidate
    >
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

      <div style={{ marginBottom: '0.7rem' }}>
        <strong style={{ display: 'block', fontSize: '0.95rem', color: '#0756A6' }}>
          Compulsory: Request Official 501(c)(3) Zelle Tax Receipt
        </strong>
        <span style={{ display: 'block', fontSize: '0.79rem', color: '#4a6b8a', marginTop: '0.15rem' }}>
          After sending your Zelle transfer, fill in all details below and attach your confirmation screenshot. Once
          Vyoma USA matches your transfer in our bank statement, your official PDF receipt will be emailed automatically.
        </span>
      </div>

      <div className="vy-pp-grid">
        <label className="vy-pp-field">
          <span>Full Name *</span>
          <input
            type="text"
            required
            placeholder="Your full name"
            value={form.donorName}
            onChange={(e) => setForm((p) => ({ ...p, donorName: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field">
          <span>Email (PDF Receipt Sent Here) *</span>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={form.donorEmail}
            onChange={(e) => setForm((p) => ({ ...p, donorEmail: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field">
          <span>Contact Number *</span>
          <input
            type="tel"
            required
            placeholder="+1 (513) 555-0192"
            value={form.donorPhone}
            onChange={(e) => setForm((p) => ({ ...p, donorPhone: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field">
          <span>Amount Sent (USD) *</span>
          <div className="vy-pp-amt-wrap">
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

        <label className="vy-pp-field vy-pp-field--full">
          <span>Full Mailing Address (Street, City, State, ZIP) *</span>
          <input
            type="text"
            required
            placeholder="e.g., 1312 Trestlewood Lane, San Jose, CA 95138, USA"
            value={form.donorAddress}
            onChange={(e) => setForm((p) => ({ ...p, donorAddress: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field">
          <span>Transfer Date *</span>
          <input
            type="date"
            required
            value={form.zelleDate}
            onChange={(e) => setForm((p) => ({ ...p, zelleDate: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field">
          <span>Zelle Confirmation / Reference # *</span>
          <input
            type="text"
            required
            placeholder="e.g., ZEL-98234120"
            value={form.zelleReference}
            onChange={(e) => setForm((p) => ({ ...p, zelleReference: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field vy-pp-field--full">
          <span>Sender Bank / Zelle Account Name *</span>
          <input
            type="text"
            required
            placeholder="e.g., Chase Bank — Laxmikant Joshi"
            value={form.zelleSender}
            onChange={(e) => setForm((p) => ({ ...p, zelleSender: e.target.value }))}
          />
        </label>

        <label className="vy-pp-field vy-pp-field--full">
          <span>Upload Zelle Payment Screenshot / PDF Proof * (max 5 MB)</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={handleProofUpload}
              disabled={uploading}
              style={{ padding: '0.4rem', background: '#FFFFFF' }}
            />
            {uploading && <span style={{ fontSize: '0.8rem', color: '#0756A6', fontWeight: 700 }}>Uploading…</span>}
            {form.proofUrl && (
              <span style={{ fontSize: '0.8rem', color: '#166534', fontWeight: 700 }}>
                ✓ Attached: {form.proofFilename}
              </span>
            )}
          </div>
        </label>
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

