import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/common/Icon';
import Logo from '../../components/common/Logo';
import { cmsApi } from '../../services/cmsApi';
import { validateFields } from '../../utils/formValidation';

export default function MatchingConfirm() {
  const token = (() => {
    try {
      return new URLSearchParams(window.location.search).get('token') || '';
    } catch {
      return '';
    }
  })();

  const [loading, setLoading] = useState(true);
  const [claim, setClaim] = useState(null);
  const [error, setError] = useState('');
  const [hrName, setHrName] = useState('');
  const [hrTitle, setHrTitle] = useState('');
  const [hrNote, setHrNote] = useState('');
  const [submitting, setSubmitting] = useState('');
  const [doneResult, setDoneResult] = useState(null);

  useEffect(() => {
    if (!token) {
      setError('Missing verification token. Please use the exact link from your Vyoma USA verification email.');
      setLoading(false);
      return;
    }
    cmsApi
      .getMatchingClaimByToken(token)
      .then((res) => {
        if (res?.claim) setClaim(res.claim);
        else setError('Matching claim not found.');
      })
      .catch((err) => setError(err?.message || 'This confirmation link is invalid or expired.'))
      .finally(() => setLoading(false));
  }, [token]);

  const fieldsRef = useRef(null);

  const handleDecision = async (decision) => {
    if (!validateFields(fieldsRef.current)) return;
    if (!hrName.trim()) {
      setError('Please enter your full name before confirming.');
      return;
    }
    setSubmitting(decision);
    setError('');
    try {
      const res = await cmsApi.confirmMatchingClaimByToken(token, {
        decision,
        hrConfirmedBy: hrName.trim(),
        hrTitle: hrTitle.trim(),
        hrNote: hrNote.trim(),
      });
      setDoneResult(res);
      setClaim((c) => (c ? { ...c, status: res.status, hrConfirmedBy: res.hrConfirmedBy, hrConfirmedAt: res.hrConfirmedAt } : c));
    } catch (err) {
      setError(err?.message || 'Could not record confirmation right now.');
    } finally {
      setSubmitting('');
    }
  };

  const alreadyReviewed = claim && (claim.status === 'HR_CONFIRMED' || claim.status === 'HR_DECLINED' || claim.status === 'VYOMA_VERIFIED' || claim.status === 'FUNDS_RECEIVED');

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #E8F3FC 0%, #FFFFFF 100%)', padding: 'clamp(5.8rem, 8vw, 7rem) 1rem 3.5rem' }}>
      <div style={{ maxWidth: 680, margin: '0 auto', background: '#FFFFFF', borderRadius: 22, border: '1px solid rgba(7,86,166,0.16)', boxShadow: '0 24px 60px -28px rgba(7,86,166,0.35)', overflow: 'hidden' }}>
        <div style={{ padding: '1.65rem 1.85rem', background: 'linear-gradient(135deg, #0756A6 0%, #2389D1 100%)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#E8F3FC' }}>
              Employer Matching Verification · 501(c)(3) EIN 84-2818659
            </span>
            <h1 style={{ margin: '0.25rem 0 0', fontSize: '1.45rem', color: '#FFFFFF' }}>
              Corporate Match Confirmation
            </h1>
          </div>
          <div style={{ padding: '0.4rem 0.7rem', borderRadius: 10, background: '#FFFFFF' }}>
            <Logo width={104} transparent />
          </div>
        </div>

        <div style={{ padding: '1.75rem 1.85rem', display: 'grid', gap: '1.15rem' }}>
          {loading ? (
            <p style={{ color: '#355474', textAlign: 'center', margin: '1.5rem 0' }}>Loading corporate matching claim…</p>
          ) : error && !claim ? (
            <div style={{ padding: '1rem 1.15rem', borderRadius: 12, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontWeight: 700 }}>
              {error}
            </div>
          ) : claim ? (
            <>
              <div style={{ padding: '1rem 1.15rem', borderRadius: 14, background: '#F5FAFF', border: '1px solid rgba(7,86,166,0.14)', display: 'grid', gap: '0.55rem', fontSize: '0.92rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ color: '#4f6f92' }}>Claim Reference</span>
                  <strong style={{ color: '#0756A6' }}>{claim.claimCode}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ color: '#4f6f92' }}>Employer / Company</span>
                  <strong style={{ color: '#0756A6' }}>{claim.employerName}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ color: '#4f6f92' }}>Employee</span>
                  <strong>{claim.employeeName} ({claim.employeeEmail})</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ color: '#4f6f92' }}>Employee Donation</span>
                  <strong>${Number(claim.donationAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD {claim.donationDate ? `on ${claim.donationDate}` : ''}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ color: '#4f6f92' }}>Estimated Corporate Match ({claim.matchRatio}:1)</span>
                  <strong style={{ color: '#0756A6', fontSize: '1.05rem' }}>${Number(claim.expectedMatchAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} USD</strong>
                </div>
                {claim.receiptNumber && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                    <span style={{ color: '#4f6f92' }}>Vyoma 501(c)(3) Receipt #</span>
                    <strong>{claim.receiptNumber}</strong>
                  </div>
                )}
                {claim.proofUrl && (
                  <div style={{ paddingTop: '0.35rem', borderTop: '1px solid #E8F3FC' }}>
                    <a href={claim.proofUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#0756A6', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span>View Employee Donation Proof / Screenshot</span>
                      <Icon name="external" size={14} />
                    </a>
                  </div>
                )}
              </div>

              <div style={{ fontSize: '0.84rem', color: '#355474', lineHeight: 1.55 }}>
                <strong>Recipient Charity:</strong> Vyoma Sanskrit E-Learning Inc. · U.S. IRS 501(c)(3) Non-Profit Public
                Charity · Federal EIN <strong>84-2818659</strong> · 479, Wilson St, Ferndale, MI 48220, USA.
              </div>

              {error && (
                <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.88rem', fontWeight: 700 }}>
                  {error}
                </div>
              )}

              {doneResult || alreadyReviewed ? (
                <div style={{ padding: '1.15rem 1.25rem', borderRadius: 14, background: claim.status === 'HR_DECLINED' ? '#fef2f2' : '#dcfce7', border: `1px solid ${claim.status === 'HR_DECLINED' ? '#fecaca' : '#86efac'}`, color: claim.status === 'HR_DECLINED' ? '#991b1b' : '#166534' }}>
                  <strong style={{ display: 'block', fontSize: '1.02rem', marginBottom: '0.25rem' }}>
                    {claim.status === 'HR_DECLINED' ? 'Corporate Match Declined' : 'Corporate Match Confirmed & Approved'}
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    Recorded by <strong>{claim.hrConfirmedBy || hrName}</strong>
                    {claim.hrConfirmedAt ? ` on ${new Date(claim.hrConfirmedAt).toLocaleString()}` : ''}. Both Vyoma USA
                    and {claim.employeeName} have been notified automatically.
                  </p>
                </div>
              ) : (
                <div ref={fieldsRef} style={{ display: 'grid', gap: '0.85rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                    <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.84rem', fontWeight: 700, color: '#0756A6' }}>
                      <span>Approver Full Name (HR / CSR Head) *</span>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Sarah Jenkins"
                        value={hrName}
                        onChange={(e) => setHrName(e.target.value)}
                        style={{ padding: '0.68rem 0.85rem', borderRadius: 10, border: '1px solid rgba(7,86,166,0.25)', fontSize: '0.92rem' }}
                      />
                    </label>
                    <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.84rem', fontWeight: 700, color: '#0756A6' }}>
                      <span>Title / Department (Optional)</span>
                      <input
                        type="text"
                        placeholder="e.g., HR Manager / CSR Lead"
                        value={hrTitle}
                        onChange={(e) => setHrTitle(e.target.value)}
                        style={{ padding: '0.68rem 0.85rem', borderRadius: 10, border: '1px solid rgba(7,86,166,0.25)', fontSize: '0.92rem' }}
                      />
                    </label>
                  </div>
                  <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.84rem', fontWeight: 700, color: '#0756A6' }}>
                    <span>Corporate Match Reference / Note (Optional)</span>
                    <input
                      type="text"
                      placeholder="e.g., Approved for Q2 disbursement via ACH/Check"
                      value={hrNote}
                      onChange={(e) => setHrNote(e.target.value)}
                      style={{ padding: '0.68rem 0.85rem', borderRadius: 10, border: '1px solid rgba(7,86,166,0.25)', fontSize: '0.92rem' }}
                    />
                  </label>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem', marginTop: '0.25rem' }}>
                    <button
                      type="button"
                      disabled={Boolean(submitting)}
                      onClick={() => handleDecision('APPROVE')}
                      style={{ flex: 1, minWidth: 220, padding: '0.8rem 1.25rem', borderRadius: 999, border: 'none', background: 'linear-gradient(135deg, #0756A6, #2389D1)', color: '#FFFFFF', fontWeight: 700, fontSize: '0.94rem', cursor: 'pointer' }}
                    >
                      {submitting === 'APPROVE' ? 'Confirming…' : 'Confirm & Approve Corporate Match'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(submitting)}
                      onClick={() => handleDecision('DECLINE')}
                      style={{ padding: '0.8rem 1.25rem', borderRadius: 999, border: '1px solid #fecaca', background: '#FFFFFF', color: '#b91c1c', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}
                    >
                      {submitting === 'DECLINE' ? 'Declining…' : 'Decline'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

