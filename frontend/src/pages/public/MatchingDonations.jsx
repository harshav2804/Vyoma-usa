import { useMemo, useState } from 'react';
import Icon from '../../components/common/Icon';
import { useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';

const SUPPORTED_COMPANIES = [
  { name: 'Google', domain: 'google.com', program: '1:1 Gift & Volunteer Match' },
  { name: 'Microsoft', domain: 'microsoft.com', program: '1:1 Gift + $25/hr Volunteer' },
  { name: 'Apple', domain: 'apple.com', program: '1:1 Gift & Volunteer Match' },
  { name: 'NVIDIA', domain: 'nvidia.com', program: 'Corporate Gift Match' },
  { name: 'Johnson & Johnson', domain: 'jnj.com', program: 'Corporate Gift Match' },
  { name: 'Cisco', domain: 'cisco.com', program: 'Gift & Volunteer Match' },
  { name: 'Oracle', domain: 'oracle.com', program: 'Corporate Gift Match' },
  { name: 'Qualcomm', domain: 'qualcomm.com', program: 'Corporate Gift Match' },
  { name: 'Intel Foundation', domain: 'intel.com', program: 'Gift & Volunteer Grants' },
  { name: 'SAP', domain: 'sap.com', program: 'Corporate Gift Match' },
  { name: 'Samsung', domain: 'samsung.com', program: 'Corporate Gift Match' },
  { name: 'Applied Materials', domain: 'appliedmaterials.com', program: 'Corporate Gift Match' },
  { name: 'Palo Alto Networks', domain: 'paloaltonetworks.com', program: 'Corporate Gift Match' },
  { name: 'Verizon', domain: 'verizon.com', program: 'Gift & Volunteer Match' },
  { name: 'Comcast', domain: 'comcast.com', program: 'Corporate Gift Match' },
  { name: 'Netflix', domain: 'netflix.com', program: 'Corporate Gift Match' },
  { name: 'U S Bank Foundation', domain: 'usbank.com', program: 'Foundation Gift Match' },
  { name: 'RBC', domain: 'rbc.com', program: 'Corporate Gift Match' },
  { name: 'HPI', domain: 'hp.com', program: 'Corporate Gift Match' },
  { name: 'CDK Global', domain: 'cdkglobal.com', program: 'Corporate Gift Match' },
  { name: 'Abbott Laboratories – EGC', domain: 'abbott.com', program: 'Employee Giving Campaign' },
  { name: 'Genentech', domain: 'gene.com', program: 'Corporate Gift Match' },
];

function LogoMark({ company }) {
  const [err, setErr] = useState(false);
  const initials = company.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  if (err) {
    return (
      <span className="mwiz-logo mwiz-logo--mono" aria-hidden="true">
        {initials}
      </span>
    );
  }
  return (
    <span className="mwiz-logo" aria-hidden="true">
      <img
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(company.domain)}&sz=128`}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setErr(true)}
      />
    </span>
  );
}

export default function MatchingDonations() {
  const { content } = useSiteContent();
  const ORG = content.org;
  const companies = useMemo(
    () =>
      Array.isArray(content.matchingCompanies) && content.matchingCompanies.length > 0
        ? content.matchingCompanies
        : SUPPORTED_COMPANIES,
    [content.matchingCompanies]
  );

  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => companies[0] || SUPPORTED_COMPANIES[0]);
  const [customCompany, setCustomCompany] = useState('');
  const [amount, setAmount] = useState(100);
  const [ratio, setRatio] = useState(1);
  const [copied, setCopied] = useState('');

  // Step 3 Receipt Form
  const [form, setForm] = useState({ name: '', email: '', notes: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendErr, setSendErr] = useState('');

  const employerName = selected ? selected.name : customCompany.trim() || 'Your Employer';
  const hasEmployer = Boolean(selected || customCompany.trim());
  const safeAmount = Math.max(1, Number(amount) || 100);
  const totalImpact = safeAmount * (ratio + 1);
  const donateWithAmountUrl = `/donate?amount=${encodeURIComponent(safeAmount)}&employer=${encodeURIComponent(
    employerName
  )}#give-now`;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.program || '').toLowerCase().includes(q)
    );
  }, [query, companies]);

  const copy = (key, text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopied(key);
    setTimeout(() => setCopied(''), 2000);
  };

  const [formRenderedAt] = useState(() => Date.now());
  const [hpWebsite, setHpWebsite] = useState('');
  const [claimExtra, setClaimExtra] = useState({
    employeePhone: '',
    employeeAddress: '',
    donationDate: new Date().toISOString().slice(0, 10),
    receiptNumber: '',
    hrName: '',
    hrEmail: '',
    proofUrl: '',
    proofFilename: '',
  });
  const [uploadingProof, setUploadingProof] = useState(false);
  const [createdClaim, setCreatedClaim] = useState(null);

  const handleProofFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setSendErr('');
    try {
      const res = await cmsApi.uploadMatchingProof(file);
      setClaimExtra((p) => ({ ...p, proofUrl: res.url || '', proofFilename: res.filename || file.name }));
    } catch (err) {
      setSendErr(err?.message || 'Could not upload proof file (max 5 MB PNG/JPG/PDF).');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !claimExtra.employeePhone.trim() ||
      !claimExtra.employeeAddress.trim() ||
      !claimExtra.donationDate ||
      !claimExtra.receiptNumber.trim() ||
      !claimExtra.hrName.trim() ||
      !claimExtra.hrEmail.trim() ||
      !claimExtra.proofUrl
    ) {
      setSendErr('Please fill in all required fields and upload your confirmation screenshot or PDF receipt.');
      return;
    }
    setSending(true);
    setSendErr('');
    try {
      const res = await cmsApi.submitMatchingClaim({
        employeeName: form.name.trim(),
        employeeEmail: form.email.trim(),
        employeePhone: claimExtra.employeePhone.trim(),
        employeeAddress: claimExtra.employeeAddress.trim(),
        employerName,
        matchingPortal: selected?.program || 'Corporate HR / Portal',
        donationAmount: amount,
        matchRatio: ratio,
        donationDate: claimExtra.donationDate,
        receiptNumber: claimExtra.receiptNumber.trim(),
        proofUrl: claimExtra.proofUrl,
        hrName: claimExtra.hrName.trim(),
        hrEmail: claimExtra.hrEmail.trim(),
        notes: form.notes.trim(),
        hpField: hpWebsite,
        formRenderedAt,
      });
      setCreatedClaim(res?.claim || null);
      setSent(true);
    } catch (err) {
      setSendErr(err?.message || 'Could not submit right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mwiz-page">
      <div className="container mwiz-wrap">
        {/* Compact, Clean Header */}
        <header className="mwiz-head">
          <nav className="mwiz-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <a href="/donate">Donate</a>
            <span aria-hidden="true">/</span>
            <span>Matching Donations</span>
          </nav>
          <h1>Employer Matching Donations</h1>
          <p>
            Double or triple your gift (1:1–3:1) or match volunteer hours ($25+/hr) for{' '}
            <strong>{ORG.legalName}</strong> · 501(c)(3) · EIN <strong>{ORG.ein}</strong>.
          </p>
        </header>

        {/* 3-Tab Stepper */}
        <div className="mwiz-stepper" role="tablist" aria-label="Matching donation steps">
          {[
            { id: 1, title: 'Employer & Amount' },
            { id: 2, title: 'Donate & Copy EIN' },
            { id: 3, title: 'Verify & Notify HR' },
          ].map((s) => {
            const isActive = step === s.id;
            const isDone = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mwiz-tab${isActive ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}
                onClick={() => setStep(s.id)}
              >
                <span className="mwiz-tab__num">
                  {isDone ? <Icon name="check" size={14} /> : s.id}
                </span>
                <span className="mwiz-tab__label">{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Focused Single Card Body */}
        <div className="mwiz-card">
          {/* TAB 1: EMPLOYER & MATCH AMOUNT */}
          {step === 1 && (
            <div className="mwiz-panel">
              <div className="mwiz-panel__top">
                <div>
                  <h2>1. Select your employer &amp; gift amount</h2>
                  <p>Pick from 22+ verified U.S. employers or type your own company name, then choose your gift amount.</p>
                </div>
                <input
                  type="search"
                  className="mwiz-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search company (Google, Microsoft, RBC…)"
                  aria-label="Search supported companies"
                />
              </div>

              {filtered.length === 0 ? (
                <div className="mwiz-custom">
                  <p>
                    <strong>{query}</strong> isn’t listed yet — most U.S. companies still match 501(c)(3) charities using
                    EIN <strong>{ORG.ein}</strong>.
                  </p>
                  <button
                    type="button"
                    className="mwiz-btn mwiz-btn--primary"
                    onClick={() => {
                      setSelected(null);
                      setCustomCompany(query.trim());
                      setQuery('');
                    }}
                  >
                    <span>Use “{query}” as My Employer</span>
                    <Icon name="check" size={15} />
                  </button>
                </div>
              ) : (
                <div className="mwiz-grid">
                  {filtered.map((co) => {
                    const active = selected?.name === co.name;
                    return (
                      <button
                        type="button"
                        key={co.name}
                        className={`mwiz-co${active ? ' is-active' : ''}`}
                        onClick={() => {
                          setSelected(co);
                          setCustomCompany('');
                        }}
                      >
                        <LogoMark company={co} />
                        <div className="mwiz-co__text">
                          <strong>{co.name}</strong>
                          <span>{co.program}</span>
                        </div>
                        {active && (
                          <span className="mwiz-co__check" aria-hidden="true">
                            <Icon name="check" size={14} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Custom company input + Amount & Ratio calculator */}
              <div className="mwiz-split" style={{ marginTop: '1.1rem' }}>
                <div className="mwiz-box">
                  <h3>Don’t see your company?</h3>
                  <p className="mwiz-box__sub">
                    Enter your employer’s name below — any U.S. company offering 501(c)(3) matching can match gifts to{' '}
                    <strong>{ORG.legalName}</strong>.
                  </p>
                  <input
                    type="text"
                    className="mwiz-search"
                    style={{
                      width: '100%',
                      maxWidth: '100%',
                      flex: '0 0 auto',
                      height: '46px',
                      boxSizing: 'border-box',
                    }}
                    value={customCompany}
                    onChange={(e) => {
                      setSelected(null);
                      setCustomCompany(e.target.value);
                    }}
                    placeholder="Enter company name (e.g., Amazon, Meta, Deloitte)"
                    aria-label="Custom employer name"
                  />
                </div>

                <div className="mwiz-box mwiz-box--tint">
                  <h3>Calculate your matched impact</h3>
                  <div className="mwiz-amounts">
                    {[50, 100, 250, 500].map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={safeAmount === v ? 'is-active' : ''}
                        onClick={() => setAmount(v)}
                      >
                        ${v}
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      max="100000"
                      value={amount}
                      onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
                      aria-label="Custom donation amount in USD"
                      style={{
                        width: 92,
                        padding: '0.45rem 0.6rem',
                        borderRadius: 10,
                        border: '1px solid rgba(7,86,166,0.22)',
                        fontWeight: 700,
                        color: '#0756A6',
                        background: '#FFFFFF',
                      }}
                    />
                  </div>
                  <div className="mwiz-ratios">
                    {[1, 2, 3].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={ratio === r ? 'is-active' : ''}
                        onClick={() => setRatio(r)}
                      >
                        {r}:1 Match
                      </button>
                    ))}
                  </div>
                  <div className="mwiz-total">
                    <span>
                      Your <strong>${safeAmount.toLocaleString('en-US')}</strong> + {employerName}{' '}
                      <strong>+${(safeAmount * ratio).toLocaleString('en-US')}</strong>
                    </span>
                    <strong>${totalImpact.toLocaleString('en-US')} total</strong>
                  </div>
                </div>
              </div>

              <div className="mwiz-foot">
                <button
                  type="button"
                  className="mwiz-link-btn"
                  onClick={() => setStep(3)}
                >
                  Already donated to Vyoma USA? Skip straight to Step 3 →
                </button>
                <button
                  type="button"
                  className="mwiz-btn mwiz-btn--primary"
                  disabled={!hasEmployer}
                  onClick={() => setStep(2)}
                >
                  <span>Continue with {employerName} (${safeAmount})</span>
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: DONATE FIRST, THEN COPY EIN FOR PORTAL */}
          {step === 2 && (
            <div className="mwiz-panel">
              <div className="mwiz-panel__top">
                <div className="mwiz-selected-chip">
                  {selected && <LogoMark company={selected} />}
                  <div>
                    <small>Selected Employer · {ratio}:1 Match</small>
                    <strong>
                      {employerName} — Your ${safeAmount.toLocaleString('en-US')} → ${totalImpact.toLocaleString('en-US')} Total Impact
                    </strong>
                  </div>
                </div>
                <button type="button" className="mwiz-link-btn" onClick={() => setStep(1)}>
                  Change company / amount
                </button>
              </div>

              <div className="mwiz-split">
                {/* Left (FIRST): Donate & Get Official 501(c)(3) Receipt */}
                <div className="mwiz-box mwiz-box--tint">
                  <h3>Part A — Make your ${safeAmount.toLocaleString('en-US')} donation first</h3>
                  <p className="mwiz-box__sub">
                    Donate on Vyoma USA’s official checkout with <strong>${safeAmount.toLocaleString('en-US')}</strong>{' '}
                    pre-filled. You’ll receive your official <strong>501(c)(3) PDF Tax Receipt &amp; Receipt #</strong>{' '}
                    immediately — needed for your employer’s matching portal.
                  </p>

                  <div className="mwiz-total">
                    <span>
                      Your <strong>${safeAmount.toLocaleString('en-US')}</strong> + {employerName}{' '}
                      <strong>+${(safeAmount * ratio).toLocaleString('en-US')}</strong>
                    </span>
                    <strong>${totalImpact.toLocaleString('en-US')} total</strong>
                  </div>

                  <a
                    href={donateWithAmountUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mwiz-btn mwiz-btn--primary mwiz-btn--full"
                  >
                    <span>Donate ${safeAmount.toLocaleString('en-US')} Now (Instant 501(c)(3) Receipt)</span>
                    <Icon name="external" size={15} />
                  </a>

                  <div className="mwiz-copy-item" style={{ marginTop: '0.75rem', background: '#FFFFFF' }}>
                    <div>
                      <small>Or Zero-Fee Zelle Transfer</small>
                      <strong>{ORG.zelle}</strong>
                    </div>
                    <button type="button" onClick={() => copy('zelle', ORG.zelle)}>
                      {copied === 'zelle' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>

                  <p className="mwiz-vol-hint">
                    Already completed your donation? Keep your receipt handy and complete Part B →
                  </p>
                </div>

                {/* Right (SECOND): Copy EIN & Submit in Company Portal */}
                <div className="mwiz-box">
                  <h3>Part B — Submit match in {employerName}’s portal</h3>
                  <p className="mwiz-box__sub">
                    Log into Benevity, YourCause, CyberGrants, or your HR portal and upload your Vyoma receipt using
                    these exact 501(c)(3) details:
                  </p>

                  <div className="mwiz-copy-stack">
                    <div className="mwiz-copy-item">
                      <div>
                        <small>Legal Charity Name</small>
                        <strong>{ORG.legalName}</strong>
                      </div>
                      <button type="button" onClick={() => copy('name', ORG.legalName)}>
                        {copied === 'name' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>

                    <div className="mwiz-copy-item mwiz-copy-item--ein">
                      <div>
                        <small>Federal Tax ID (EIN)</small>
                        <strong>{ORG.ein}</strong>
                      </div>
                      <button type="button" onClick={() => copy('ein', ORG.ein)}>
                        {copied === 'ein' ? 'Copied!' : 'Copy EIN'}
                      </button>
                    </div>

                    <div className="mwiz-copy-item">
                      <div>
                        <small>Charity Mailing Address</small>
                        <strong>{ORG.addressLines.join(' ')}</strong>
                      </div>
                      <button type="button" onClick={() => copy('addr', ORG.addressLines.join(' '))}>
                        {copied === 'addr' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mwiz-foot">
                <button type="button" className="mwiz-btn mwiz-btn--outline" onClick={() => setStep(1)}>
                  ← Back to Step 1
                </button>
                <button type="button" className="mwiz-btn mwiz-btn--primary" onClick={() => setStep(3)}>
                  <span>I’ve Donated &amp; Submitted — Verify with HR</span>
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CONFIRM RECEIPT & NOTIFY HR */}
          {step === 3 && (
            <div className="mwiz-panel">
              {sent ? (
                <div className="mwiz-done">
                  <span className="mwiz-done__icon">
                    <Icon name="check" size={26} />
                  </span>
                  <h2>Matching Claim Submitted!</h2>
                  <p>
                    Thank you, <strong>{form.name}</strong>. Your {employerName} matching gift claim and confirmation
                    proof have been saved with Vyoma USA.
                  </p>
                  {createdClaim && (
                    <div style={{ margin: '1rem auto', maxWidth: 520, padding: '0.9rem 1.05rem', borderRadius: 12, background: '#F5FAFF', border: '1px solid rgba(7,86,166,0.16)', fontSize: '0.88rem', color: '#16324f', textAlign: 'left' }}>
                      <div>
                        <strong>Claim Code:</strong> <code>{createdClaim.claimCode}</code> ·{' '}
                        <strong>Expected Match:</strong> ${Number(createdClaim.expectedMatchAmount || 0).toLocaleString('en-US')} USD
                      </div>
                      <div style={{ marginTop: '0.3rem', color: '#0756A6', fontWeight: 700 }}>
                        {createdClaim.hrEmailSent
                          ? `✓ Official 1-click 501(c)(3) verification email sent to HR (${createdClaim.hrEmail}).`
                          : createdClaim.hrEmail
                          ? `Claim logged as Pending HR Confirmation (${createdClaim.hrEmail}).`
                          : 'Claim logged and sent to Vyoma USA for verification.'}
                      </div>
                    </div>
                  )}
                  <div className="mwiz-done__btns">
                    <button
                      type="button"
                      className="mwiz-btn mwiz-btn--primary"
                      onClick={() => {
                        setSent(false);
                        setCreatedClaim(null);
                        setStep(1);
                      }}
                    >
                      Submit Another Matching Claim
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mwiz-panel__top">
                    <div>
                      <h2>3. Log your claim &amp; send HR verification</h2>
                      <p>
                        Enter your donation receipt, contact details, and HR/CSR email below. We’ll save your claim in
                        Vyoma USA and send your HR head a secure 1-click confirmation link.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="mwiz-btn mwiz-btn--outline"
                      onClick={() => copy('email', ORG.email)}
                    >
                      <Icon name={copied === 'email' ? 'check' : 'copy'} size={14} />
                      <span>{copied === 'email' ? 'Email Copied!' : ORG.email}</span>
                    </button>
                  </div>

                  <form className="mwiz-form" onSubmit={handleSubmit}>
                    <input
                      type="text"
                      name="vy_hp_trap"
                      value={hpWebsite}
                      onChange={(e) => setHpWebsite(e.target.value)}
                      tabIndex={-1}
                      autoComplete="new-password"
                      aria-hidden="true"
                      style={{ position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none', height: 0, width: 0 }}
                    />
                    <div className="mwiz-form__row">
                      <label>
                        <span>Your Full Name *</span>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Priya Sharma"
                          value={form.name}
                          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        />
                      </label>
                      <label>
                        <span>Your Email *</span>
                        <input
                          type="email"
                          required
                          placeholder="you@example.com"
                          value={form.email}
                          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        />
                      </label>
                    </div>

                    <div className="mwiz-form__row">
                      <label>
                        <span>Employer</span>
                        <input
                          type="text"
                          value={selected ? selected.name : customCompany}
                          onChange={(e) => {
                            setSelected(null);
                            setCustomCompany(e.target.value);
                          }}
                          placeholder="e.g., RBC, Google, Microsoft"
                        />
                      </label>
                      <label>
                        <span>Donation Amount</span>
                        <input
                          type="text"
                          value={`$${amount}`}
                          onChange={(e) => {
                            const n = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10);
                            if (!Number.isNaN(n)) setAmount(n);
                          }}
                        />
                      </label>
                    </div>

                    <div className="mwiz-form__row">
                      <label>
                        <span>Phone Number *</span>
                        <input
                          type="tel"
                          required
                          placeholder="e.g., +1 (513) 555-0192"
                          value={claimExtra.employeePhone}
                          onChange={(e) => setClaimExtra((p) => ({ ...p, employeePhone: e.target.value }))}
                        />
                      </label>
                      <label>
                        <span>Full Mailing Address (Street, City, State, ZIP) *</span>
                        <input
                          type="text"
                          required
                          placeholder="e.g., 479 Wilson St, Ferndale, MI 48220"
                          value={claimExtra.employeeAddress}
                          onChange={(e) => setClaimExtra((p) => ({ ...p, employeeAddress: e.target.value }))}
                        />
                      </label>
                    </div>

                    <div className="mwiz-form__row">
                      <label>
                        <span>Donation Date *</span>
                        <input
                          type="date"
                          required
                          value={claimExtra.donationDate}
                          onChange={(e) => setClaimExtra((p) => ({ ...p, donationDate: e.target.value }))}
                        />
                      </label>
                      <label>
                        <span>Vyoma Receipt / Transaction # *</span>
                        <input
                          type="text"
                          required
                          placeholder="e.g., VYOMA-2026-0001"
                          value={claimExtra.receiptNumber}
                          onChange={(e) => setClaimExtra((p) => ({ ...p, receiptNumber: e.target.value }))}
                        />
                      </label>
                    </div>

                    <div style={{ padding: '0.95rem 1.05rem', borderRadius: 14, background: '#F5FAFF', border: '1px solid rgba(7,86,166,0.16)', display: 'grid', gap: '0.65rem' }}>
                      <div style={{ fontSize: '0.84rem', color: '#0756A6' }}>
                        <strong>HR / Company Head Verification (Required) *</strong>
                        <p style={{ margin: '0.2rem 0 0', color: '#355474', fontSize: '0.8rem' }}>
                          We will automatically send your company’s HR or CSR Head a secure 1-click 501(c)(3)
                          confirmation link so they can verify and approve your corporate match.
                        </p>
                      </div>
                      <div className="mwiz-form__row">
                        <label>
                          <span>HR / CSR Contact Name *</span>
                          <input
                            type="text"
                            required
                            placeholder="e.g., Sarah Jenkins (HR)"
                            value={claimExtra.hrName}
                            onChange={(e) => setClaimExtra((p) => ({ ...p, hrName: e.target.value }))}
                          />
                        </label>
                        <label>
                          <span>HR / CSR Head Email *</span>
                          <input
                            type="email"
                            required
                            placeholder="hr-matching@company.com"
                            value={claimExtra.hrEmail}
                            onChange={(e) => setClaimExtra((p) => ({ ...p, hrEmail: e.target.value }))}
                          />
                        </label>
                      </div>
                    </div>

                    <label>
                      <span>Upload Confirmation Screenshot or PDF Receipt * (max 5 MB)</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          required={!claimExtra.proofUrl}
                          data-vy-label="Confirmation screenshot or PDF receipt"
                          data-vy-message="Please upload your confirmation screenshot or PDF receipt."
                          onChange={handleProofFile}
                          disabled={uploadingProof}
                          style={{ padding: '0.45rem', background: '#FFFFFF' }}
                        />
                        {uploadingProof && <span style={{ fontSize: '0.82rem', color: '#0756A6', fontWeight: 700 }}>Uploading…</span>}
                        {claimExtra.proofUrl && (
                          <span style={{ fontSize: '0.82rem', color: '#166534', fontWeight: 700 }}>
                            ✓ Attached: {claimExtra.proofFilename}
                          </span>
                        )}
                      </div>
                    </label>

                    <label>
                      <span>Portal Reference ID or Notes (Optional)</span>
                      <textarea
                        rows={3}
                        placeholder="Paste your Benevity / YourCause / PayPal confirmation ID or any question…"
                        value={form.notes}
                        onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </label>

                    {sendErr && <p className="mwiz-err">{sendErr}</p>}

                    <div className="mwiz-foot">
                      <button type="button" className="mwiz-btn mwiz-btn--outline" onClick={() => setStep(2)}>
                        ← Back to Step 2
                      </button>
                      <div className="mwiz-foot__right">
                        <button type="submit" className="mwiz-btn mwiz-btn--primary" disabled={sending}>
                          <span>{sending ? 'Submitting & Notifying HR…' : 'Submit Claim & Notify HR'}</span>
                          <Icon name="check" size={15} />
                        </button>
                      </div>
                    </div>
                  </form>
                </>
              )}
            </div>
          )}
        </div>

        {/* Calm Single-Line 501(c)(3) Trust Footer */}
        <p className="mwiz-trust-line">
          <Icon name="shield" size={15} />
          <span>
            {ORG.legalName} · U.S. 501(c)(3) Public Charity · EIN {ORG.ein} · {ORG.addressLines.join(' ')} ·{' '}
            {ORG.phoneDisplay}
          </span>
        </p>
      </div>
    </div>
  );
}
