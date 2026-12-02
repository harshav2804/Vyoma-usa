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
  const LINKS = content.links;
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
  const totalImpact = amount * (ratio + 1);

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

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    ORG.email
  )}&su=${encodeURIComponent(`Matching Donation Receipt — ${employerName}`)}&body=${encodeURIComponent(
    `Namaste Vyoma USA Team,\n\nI have submitted a matching donation through ${employerName}.\n\nName: ${
      form.name || ''
    }\nAmount: $${amount}\n\n(Please find my confirmation screenshot attached.)\n\nThank you!`
  )}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || sending) return;
    setSending(true);
    setSendErr('');
    try {
      await cmsApi.submitJoinUs({
        name: form.name.trim(),
        email: form.email.trim(),
        location: employerName,
        pathway: `Matching Donation — ${employerName}`,
        message: `Employer: ${employerName}\nEstimated Gift: $${amount} (${ratio}:1 match)\nNotes: ${
          form.notes.trim() || 'Submitted for receipt confirmation.'
        }`,
      });
      setSent(true);
    } catch (err) {
      setSendErr(err?.message || 'Could not submit right now. Please use Open in Gmail below.');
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
            { id: 1, title: 'Check Your Company' },
            { id: 2, title: 'Copy EIN & Donate' },
            { id: 3, title: 'Confirm Receipt' },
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
          {/* TAB 1: CHECK YOUR COMPANY */}
          {step === 1 && (
            <div className="mwiz-panel">
              <div className="mwiz-panel__top">
                <div>
                  <h2>Find your employer</h2>
                  <p>Select from 22 verified U.S. companies, or continue with any company’s CSR portal.</p>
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
                    <strong>{query}</strong> isn’t listed yet—most U.S. companies still match 501(c)(3) charities using
                    EIN <strong>{ORG.ein}</strong>.
                  </p>
                  <button
                    type="button"
                    className="mwiz-btn mwiz-btn--primary"
                    onClick={() => {
                      setSelected(null);
                      setCustomCompany(query.trim());
                      setStep(2);
                    }}
                  >
                    <span>Continue with “{query}”</span>
                    <Icon name="arrow" size={15} />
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

              <div className="mwiz-foot">
                <button
                  type="button"
                  className="mwiz-link-btn"
                  onClick={() => {
                    setSelected(null);
                    setCustomCompany('');
                    setStep(2);
                  }}
                >
                  My company isn’t listed — continue anyway
                </button>
                <button
                  type="button"
                  className="mwiz-btn mwiz-btn--primary"
                  onClick={() => setStep(2)}
                >
                  <span>Continue with {employerName}</span>
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: COPY EIN & DONATE */}
          {step === 2 && (
            <div className="mwiz-panel">
              <div className="mwiz-panel__top">
                <div className="mwiz-selected-chip">
                  {selected && <LogoMark company={selected} />}
                  <div>
                    <small>Selected Employer</small>
                    <strong>{employerName}</strong>
                  </div>
                </div>
                <button type="button" className="mwiz-link-btn" onClick={() => setStep(1)}>
                  Change company
                </button>
              </div>

              <div className="mwiz-split">
                {/* Left: Copy Portal Details */}
                <div className="mwiz-box">
                  <h3>1. Copy these details for your portal</h3>
                  <p className="mwiz-box__sub">
                    Search <strong>{ORG.legalName}</strong> in Benevity, YourCause, or your HR portal. If multiple
                    entries appear, pick <strong>EIN {ORG.ein}</strong>.
                  </p>

                  <div className="mwiz-copy-stack">
                    <div className="mwiz-copy-item">
                      <div>
                        <small>Charity Name</small>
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
                        <small>Zero-Fee Zelle Number</small>
                        <strong>{ORG.zelle}</strong>
                      </div>
                      <button type="button" onClick={() => copy('zelle', ORG.zelle)}>
                        {copied === 'zelle' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: Quick Impact Preview + Donate */}
                <div className="mwiz-box mwiz-box--tint">
                  <h3>2. Make your donation</h3>
                  <div className="mwiz-amounts">
                    {[50, 100, 250, 500].map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={amount === v ? 'is-active' : ''}
                        onClick={() => setAmount(v)}
                      >
                        ${v}
                      </button>
                    ))}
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
                      Your <strong>${amount}</strong> + {employerName} <strong>+${amount * ratio}</strong>
                    </span>
                    <strong>${totalImpact.toLocaleString('en-US')} total</strong>
                  </div>

                  <a
                    href={LINKS.donate}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mwiz-btn mwiz-btn--primary mwiz-btn--full"
                  >
                    <span>Donate ${amount} via PayPal</span>
                    <Icon name="external" size={15} />
                  </a>
                  <p className="mwiz-vol-hint">
                    Volunteering instead? Many employers donate <strong>$25/hr</strong> for volunteer hours logged.
                  </p>
                </div>
              </div>

              <div className="mwiz-foot">
                <button type="button" className="mwiz-btn mwiz-btn--outline" onClick={() => setStep(1)}>
                  ← Back
                </button>
                <button type="button" className="mwiz-btn mwiz-btn--primary" onClick={() => setStep(3)}>
                  <span>I’ve Donated — Confirm Receipt</span>
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CONFIRM RECEIPT */}
          {step === 3 && (
            <div className="mwiz-panel">
              {sent ? (
                <div className="mwiz-done">
                  <span className="mwiz-done__icon">
                    <Icon name="check" size={26} />
                  </span>
                  <h2>Confirmation Logged!</h2>
                  <p>
                    Thank you, <strong>{form.name}</strong>. Your {employerName} matching gift has been received by our
                    team. We will verify and reply to <strong>{form.email}</strong>.
                  </p>
                  <div className="mwiz-done__btns">
                    <a
                      href={gmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mwiz-btn mwiz-btn--primary"
                    >
                      <span>Attach Screenshot in Gmail</span>
                      <Icon name="external" size={14} />
                    </a>
                    <button
                      type="button"
                      className="mwiz-btn mwiz-btn--outline"
                      onClick={() => {
                        setSent(false);
                        setStep(1);
                      }}
                    >
                      Start Over
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mwiz-panel__top">
                    <div>
                      <h2>Send your receipt confirmation</h2>
                      <p>
                        Submit your details below (saved directly to Vyoma USA) or attach your screenshot in Gmail to{' '}
                        <strong>{ORG.email}</strong>.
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
                        ← Back
                      </button>
                      <div className="mwiz-foot__right">
                        <a
                          href={gmailUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mwiz-btn mwiz-btn--outline"
                        >
                          <span>Open in Gmail</span>
                          <Icon name="external" size={14} />
                        </a>
                        <button type="submit" className="mwiz-btn mwiz-btn--primary" disabled={sending}>
                          <span>{sending ? 'Submitting…' : 'Submit Confirmation'}</span>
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
