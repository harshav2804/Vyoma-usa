import { useEffect, useState } from 'react';
import Icon from '../../components/common/Icon';
import { CountUpNumber, ScrollProgressBar } from '../../components/common/MotionBits';
import PayPalDonateBox, { PENDING_DONATION_KEY } from '../../components/public/PayPalDonateBox';
import ZelleReceiptForm from '../../components/public/ZelleReceiptForm';
import DonationThankYouModal from '../../components/public/DonationThankYouModal';
import { useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';
import '../../styles/donate.css';

const PAYPAL_QR_URL = 'https://www.paypal.com/donate/?hosted_button_id=L2TQMDR49QGXU&source=qr';
const PAYPAL_QR_IMG = '/assets/images/vyoma-paypal-qr.png';

const METHODS = [
  { id: 'paypal', label: 'One-Time', sub: 'Instant PDF' },
  { id: 'annual', label: 'Monthly / Yearly', sub: 'Recurring' },
  { id: 'zelle', label: 'Zelle', sub: 'Zero Fee' },
  { id: 'match', label: 'Match', sub: '2×–3× Gift' },
];

const FALLBACK_TIERS = [
  { amount: '$25', note: 'Supports digital Sanskrit learning materials and audio resources for students.' },
  { amount: '$50', note: 'Helps sustain free online courses and live teacher-led webinars worldwide.' },
  { amount: '$100', note: 'Helps fund children’s Sanskrit workshops and family learning camps across the U.S.' },
  { amount: '$250', note: 'Supports university lectures, leadership talks, and community outreach events.' },
  { amount: '$500', note: 'Advances board-approved Sanskrit research projects and new e-learning tools.' },
];

export default function Donate() {
  const { content, liveStats } = useSiteContent();
  const ORG = content.org;
  const LINKS = content.links;

  const tiers =
    Array.isArray(content.donationTiers) && content.donationTiers.length > 0
      ? content.donationTiers.map((t) => ({ amount: t.amount, note: t.impact || t.note || '' }))
      : FALLBACK_TIERS;

  const faqs =
    Array.isArray(content.donationFaqs) && content.donationFaqs.length > 0
      ? content.donationFaqs
      : [
          {
            q: 'Is my donation tax-deductible in the United States?',
            a: `Yes. ${ORG.legalName} is a 501(c)(3) non-profit, non-religious, and non-political public charity. Your contributions are tax-deductible to the extent allowed by U.S. law (EIN: ${ORG.ein}).`,
          },
          {
            q: 'Will I receive an official tax receipt immediately?',
            a: 'Yes! After completing a PayPal or Card donation on this page, an official 501(c)(3) PDF tax receipt is generated immediately for download and emailed to you automatically.',
          },
          {
            q: 'Which donation method has zero processing fees?',
            a: `Zelle Digital Payment (${ORG.zelle}) has zero processing fees, meaning 100% of your gift goes directly toward Vyoma USA’s Sanskrit education mission.`,
          },
          {
            q: 'How do I submit an Employer Matching Donation?',
            a: `Look up "${ORG.legalName}" or EIN "${ORG.ein}" in your employer’s giving portal (Benevity, CyberGrants, YourCause, etc.), or visit our Employer Matching guide for 22+ supported companies.`,
          },
        ];

  const [method, setMethod] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const tab = (p.get('tab') || p.get('method') || '').trim().toLowerCase();
      if (['paypal', 'annual', 'zelle', 'match'].includes(tab)) return tab;
    } catch {
      // ignore
    }
    return 'paypal';
  });
  const [urlPreFill] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const rawAmt = Number(p.get('amount') || '');
      const emp = (p.get('employer') || '').trim().slice(0, 80);
      return {
        amount: Number.isFinite(rawAmt) && rawAmt >= 1 && rawAmt <= 100000 ? Math.round(rawAmt) : null,
        employer: emp,
      };
    } catch {
      return { amount: null, employer: '' };
    }
  });
  const [selectedIdx, setSelectedIdx] = useState(() => {
    if (!urlPreFill.amount) return 2;
    const match = tiers.findIndex(
      (t) => Number(String(t.amount || '').replace(/[^\d.]/g, '')) === urlPreFill.amount
    );
    return match >= 0 ? match : -1;
  });
  const [customUrlAmount, setCustomUrlAmount] = useState(() => urlPreFill.amount);
  const safeIdx = selectedIdx >= 0 ? Math.min(selectedIdx, Math.max(0, tiers.length - 1)) : -1;
  const [completedDonation, setCompletedDonation] = useState(null);
  const [showThankYouModal, setShowThankYouModal] = useState(false);
  const [referredBy] = useState(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get('ref') || '';
      return ref.trim().slice(0, 80);
    } catch {
      return '';
    }
  });
  const [referName, setReferName] = useState('');
  const [capturingReturn, setCapturingReturn] = useState(false);
  const [returnMessage, setReturnMessage] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  // Automatically finalize & capture PayPal payment when donor returns from PayPal full-screen checkout
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isReturn = params.get('paypal_return') === '1';
    const isCancel = params.get('paypal_cancel') === '1';
    const orderToken = params.get('token') || '';

    if (isCancel) {
      setReturnMessage('Your PayPal checkout was cancelled. No amount was charged — you can try again anytime.');
      window.history.replaceState({}, document.title, '/donate');
      return;
    }

    if (!isReturn || !orderToken) return;

    let active = true;
    setCapturingReturn(true);
    setReturnMessage('');

    let pending = {};
    try {
      pending = JSON.parse(window.sessionStorage.getItem(PENDING_DONATION_KEY) || '{}') || {};
    } catch {
      pending = {};
    }

    cmsApi
      .capturePayPalOrder({
        orderId: orderToken,
        donorName: pending.donorName || '',
        donorEmail: pending.donorEmail || '',
        donorPhone: pending.donorPhone || '',
        donorAddress: pending.donorAddress || '',
        note: pending.note || '',
        amount: pending.amount || undefined,
      })
      .then((res) => {
        if (!active) return;
        if (res?.donation) {
          setCompletedDonation(res.donation);
          setShowThankYouModal(true);
          try {
            window.sessionStorage.removeItem(PENDING_DONATION_KEY);
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setReturnMessage(err?.message || 'We could not confirm your PayPal receipt automatically. Please contact support@vyomausa.org.');
      })
      .finally(() => {
        if (active) setCapturingReturn(false);
        window.history.replaceState({}, document.title, '/donate');
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedAmountNumber =
    safeIdx >= 0
      ? Number(String(tiers[safeIdx]?.amount || '100').replace(/[^\d.]/g, '')) || 100
      : customUrlAmount || 100;

  const paypalRecurringUrl = `${PAYPAL_QR_URL}&amount=${encodeURIComponent(selectedAmountNumber)}&currency_code=USD`;

  const copyText = (key, text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2400);
  };

  const IMPACT_PILLARS = [
    {
      num: '01',
      icon: 'book',
      title: 'Free Online Courses',
      text: `Sustains ${liveStats.coursesText} structured Sanskrit courses, live webinars, and self-paced study paths open to learners everywhere.`,
    },
    {
      num: '02',
      icon: 'users',
      title: 'Youth & Family Camps',
      text: 'Funds children’s Sanskrit summer camps, chanting workshops, and interactive family programs across the United States.',
    },
    {
      num: '03',
      icon: 'phone',
      title: 'Mobile Apps & Study Tools',
      text: 'Keeps the Sanskritfromhome iOS & Android apps and open digital repositories free and modern for daily learners.',
    },
    {
      num: '04',
      icon: 'globe',
      title: 'University & IKS Outreach',
      text: 'Supports campus discourses at MIT, UT Austin, and corporate venues alongside board-approved academic research.',
    },
  ];

  const STEPS = [
    {
      num: '1',
      title: 'Choose How to Give',
      text: 'Give once via PayPal or Card, join the Annual Scheme, send zero-fee Zelle, or match through your employer.',
    },
    {
      num: '2',
      title: 'Checkout Securely',
      text: 'All payments are processed directly through official PayPal or your bank’s Zelle — we never store card numbers.',
    },
    {
      num: '3',
      title: 'Instant 501(c)(3) Receipt',
      text: `Download your official tax-deductible PDF invoice immediately (EIN ${ORG.ein}) and receive a copy by email.`,
    },
  ];

  return (
    <div className="dn-page">
      <ScrollProgressBar />

      {/* 1. Executive Split Giving Hero */}
      <section className="dn-hero" aria-labelledby="donate-title">
        <div className="container dn-hero__grid">
          {/* Left: Mission, Live Impact & Trust */}
          <div className="dn-hero__left">
            <nav className="dn-crumb" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <span aria-hidden="true">/</span>
              <span>Donate</span>
            </nav>

            {referredBy && (
              <div className="dn-ref-banner" role="status">
                <Icon name="heart" size={15} />
                <span>
                  Invited by <strong>{referredBy}</strong> to support Vyoma USA’s Sanskrit Education Mission.
                </span>
              </div>
            )}

            <div className="dn-trust-pill">
              <Icon name="shield" size={15} />
              <span>501(c)(3) Non-Profit · EIN {ORG.ein}</span>
              <button type="button" onClick={() => copyText('ein', ORG.ein)}>
                {copiedKey === 'ein' ? 'Copied ✓' : 'Copy EIN'}
              </button>
            </div>

            <h1 id="donate-title" className="dn-hero__title">
              Sustain 3,500+ Years of Living Sanskrit.
            </h1>

            <p className="dn-hero__lead">
              Your tax-deductible contribution empowers {ORG.legalName} — a non-profit, non-religious, and
              non-political educational organization — to keep structured Sanskrit education accessible to every learner.
            </p>

            <div className="dn-stats-bar" aria-label="Live Vyoma ecosystem impact">
              <div className="dn-stat">
                <strong>
                  <CountUpNumber target={liveStats.courses} suffix="+" />
                </strong>
                <span>Unique Courses</span>
              </div>
              <div className="dn-stat">
                <strong>
                  <CountUpNumber target={liveStats.users} suffix="+" />
                </strong>
                <span>Global Learners</span>
              </div>
              <div className="dn-stat">
                <strong>
                  <CountUpNumber target={liveStats.teachers} suffix="+" />
                </strong>
                <span>Dedicated Teachers</span>
              </div>
            </div>

            <div className="dn-guarantees">
              <div className="dn-guarantees__item">
                <Icon name="check" size={16} />
                <span>
                  <strong>100% Tax-Deductible</strong> in the U.S. under IRS Section 501(c)(3) (EIN {ORG.ein}).
                </span>
              </div>
              <div className="dn-guarantees__item">
                <Icon name="check" size={16} />
                <span>
                  <strong>Instant PDF Tax Receipt</strong> generated automatically upon PayPal or Card checkout.
                </span>
              </div>
              <div className="dn-guarantees__item">
                <Icon name="check" size={16} />
                <span>
                  <strong>Zero-Fee Option Available</strong> via Zelle ({ORG.zelle}) or 2×–3× Employer Matching.
                </span>
              </div>
            </div>

            {/* Balanced Left-Column Philanthropy & Trust Card */}
            <div className="dn-steward-card">
              <div className="dn-steward-card__verse">
                <span lang="sa">विद्या दानं परमं दानम्</span>
                <p>“The gift of learning is the highest of all gifts.”</p>
              </div>
              <div className="dn-steward-card__rows">
                <div>
                  <strong>$25 – $50</strong>
                  <span>Sustains free online Sanskrit lessons, stotra audio, and weekly webinars.</span>
                </div>
                <div>
                  <strong>$100 – $250</strong>
                  <span>Supports youth Sanskrit summer camps, mobile apps, and teacher training.</span>
                </div>
                <div>
                  <strong>$500+</strong>
                  <span>Co-sponsors university lectures (MIT, UT Austin) and Sanskrit research.</span>
                </div>
              </div>
              <div className="dn-steward-card__foot">
                <Icon name="shield" size={14} />
                <span>
                  Registered U.S. 501(c)(3) · 479, Wilson St, Ferndale, MI 48220 · 100% Volunteer-Driven
                </span>
              </div>
            </div>
          </div>

          {/* Right: Featured Monthly/Yearly QR Card Stacked Directly Above Giving Console */}
          <div className="dn-right-stack">
            <div className="dn-qr-card">
              <a
                href={paypalRecurringUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dn-qr-card__code"
                aria-label="Scan or click to set up Monthly or Yearly recurring donation via PayPal"
              >
                <img src={PAYPAL_QR_IMG} alt="Vyoma USA Monthly & Yearly PayPal Donate QR Code" width={104} height={104} />
              </a>
              <div className="dn-qr-card__copy">
                <span className="dn-qr-card__tag">Featured · Monthly &amp; Yearly Recurring Giving</span>
                <strong>Become a Monthly or Annual Patron</strong>
                <p>
                  Scan or click to set up <strong>Monthly</strong>, <strong>Yearly</strong>, or{' '}
                  <strong>One-Time</strong> giving via PayPal or Card (with optional fee coverage).
                </p>
                <a href={paypalRecurringUrl} target="_blank" rel="noopener noreferrer" className="dn-qr-card__btn">
                  <span>Set Up Monthly / Yearly Gift</span>
                  <Icon name="external" size={14} />
                </a>
              </div>
            </div>

            <div className="dn-console" id="give-now">
            <div className="dn-console__top">
              <strong>Make a Contribution</strong>
              <span className="dn-console__secure">
                <Icon name="shield" size={13} /> Encrypted Checkout
              </span>
            </div>

            <div className="dn-console__body">
              <div className="dn-methods" role="tablist" aria-label="Choose giving method">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={method === m.id && !completedDonation}
                    className={`dn-method-btn${method === m.id && !completedDonation ? ' is-active' : ''}`}
                    onClick={() => {
                      setCompletedDonation(null);
                      setMethod(m.id);
                    }}
                  >
                    <strong>{m.label}</strong>
                    <span>{m.sub}</span>
                  </button>
                ))}
              </div>

              {capturingReturn ? (
                <div className="vy-pp-busy" role="status">
                  Confirming your PayPal contribution &amp; generating your official 501(c)(3) PDF receipt…
                </div>
              ) : completedDonation ? (
                <div className="vy-don-thanks" role="status">
                  <span className="vy-don-thanks__sa" lang="sa">॥ धन्यवादः ॥</span>
                  <h3>Thank You, {completedDonation.donorName}!</h3>
                  <p className="vy-don-thanks__lead">
                    Your generous tax-deductible gift of{' '}
                    <strong>
                      ${Number(completedDonation.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                      {completedDonation.currency || 'USD'}
                    </strong>{' '}
                    has been received.
                  </p>

                  <div className="vy-don-thanks__meta">
                    <div>
                      <span>Receipt Number</span>
                      <strong>{completedDonation.receiptNumber}</strong>
                    </div>
                    <div>
                      <span>Transaction ID</span>
                      <strong>{completedDonation.paypalCaptureId || completedDonation.paypalOrderId}</strong>
                    </div>
                    <div>
                      <span>501(c)(3) EIN</span>
                      <strong>{ORG.ein}</strong>
                    </div>
                  </div>

                  <p className="vy-don-thanks__email">
                    {completedDonation.emailSent
                      ? `✓ Official PDF tax receipt emailed to ${completedDonation.donorEmail}`
                      : '✓ Official invoice saved! Download your PDF tax receipt below.'}
                  </p>

                  <div className="vy-don-thanks__actions">
                    <a
                      href={cmsApi.getReceiptPdfUrl(completedDonation.receiptNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dn-cta-btn"
                    >
                      <Icon name="award" size={16} />
                      <span>Download Official PDF Receipt</span>
                    </a>
                    <button
                      type="button"
                      className="vy-don-thanks__again"
                      onClick={() => setShowThankYouModal(true)}
                    >
                      Open Certificate &amp; Refer Friends
                    </button>
                    <button
                      type="button"
                      className="vy-don-thanks__again"
                      onClick={() => setCompletedDonation(null)}
                    >
                      Make Another Gift
                    </button>
                  </div>
                </div>
              ) : method === 'paypal' ? (
                <>
                  {returnMessage && (
                    <div className="vy-pp-error" role="alert">
                      {returnMessage}
                    </div>
                  )}
                  <p className="dn-amounts-head">Choose a gift amount (or enter any custom amount below):</p>
                  <div className="dn-amounts" role="group" aria-label="Suggested donation amounts">
                    {tiers.map((lvl, idx) => (
                      <button
                        key={`${lvl.amount}-${idx}`}
                        type="button"
                        className={`dn-amt${safeIdx === idx ? ' is-selected' : ''}`}
                        onClick={() => {
                          setSelectedIdx(idx);
                          setCustomUrlAmount(null);
                        }}
                      >
                        {lvl.amount}
                      </button>
                    ))}
                  </div>
                  {safeIdx >= 0 && tiers[safeIdx]?.note && (
                    <p className="dn-impact-callout">{tiers[safeIdx].note}</p>
                  )}
                  <PayPalDonateBox
                    selectedAmount={selectedAmountNumber}
                    initialNote={urlPreFill.employer ? `Employer Matching Gift — ${urlPreFill.employer}` : ''}
                    fallbackUrl={LINKS.donate}
                    onSuccess={(donation) => setCompletedDonation(donation)}
                  />
                </>
              ) : method === 'annual' ? (
                <div className="dn-panel-box">
                  <span className="dn-panel-tag">Most Impactful · Monthly or Yearly Patronage</span>
                  <h3>Monthly &amp; Annual Recurring Giving</h3>
                  <p>
                    Sustain Sanskrit e-learning year-round with an automatic <strong>Monthly</strong> or{' '}
                    <strong>Yearly</strong> gift on Vyoma USA’s official PayPal Donate page (with optional fee coverage).
                  </p>
                  <div className="dn-panel-qr">
                    <img src={PAYPAL_QR_IMG} alt="Scan for Monthly or Yearly PayPal Donation" width={96} height={96} />
                    <div>
                      <strong>Prefer to give on your phone?</strong>
                      <span>Scan this QR code to choose Monthly or Yearly giving directly in PayPal.</span>
                    </div>
                  </div>
                  <a
                    href={paypalRecurringUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dn-cta-btn"
                  >
                    <span>Donate Monthly or Yearly via PayPal</span>
                    <Icon name="external" size={15} />
                  </a>
                  <p className="dn-fine">Processed securely on Vyoma Sanskrit E-Learning Inc.’s official PayPal Donate page.</p>
                </div>
              ) : method === 'zelle' ? (
                <div className="dn-panel-box">
                  <span className="dn-panel-tag">Zero Processing Fee · 100% Goes to Mission</span>
                  <h3>Bank Transfer with Zelle</h3>
                  <p className="dn-zelle-num">{ORG.zelle}</p>
                  <p>
                    Open your U.S. banking app → select <strong>Send Money with Zelle®</strong> → enter{' '}
                    <strong>{ORG.zelle}</strong> (Recipient: <strong>{ORG.legalName}</strong>).
                  </p>
                  <button
                    type="button"
                    className="dn-cta-btn"
                    onClick={() => copyText('zelle', ORG.zelle)}
                  >
                    <Icon name={copiedKey === 'zelle' ? 'check' : 'copy'} size={15} />
                    <span>{copiedKey === 'zelle' ? 'Zelle Number Copied!' : `Copy ${ORG.zelle}`}</span>
                  </button>
                  <ZelleReceiptForm defaultAmount={selectedAmountNumber} />
                </div>
              ) : (
                <div className="dn-panel-box">
                  <span className="dn-panel-tag">Double or Triple Your Impact</span>
                  <h3>Employer Matching &amp; Volunteer Hours</h3>
                  <p>
                    22+ major U.S. companies (Microsoft, Google, Apple, Cisco, Intel, RBC, and more) match donations
                    1:1–3:1 or donate $25+/hr for volunteer time to <strong>{ORG.legalName}</strong>.
                  </p>
                  <a href="/matching-donations" className="dn-cta-btn">
                    <span>Open Employer Matching Guide</span>
                    <Icon name="arrow" size={15} />
                  </a>
                  <button
                    type="button"
                    className="dn-cta-btn dn-cta-btn--soft"
                    onClick={() => copyText('ein2', ORG.ein)}
                  >
                    <Icon name={copiedKey === 'ein2' ? 'check' : 'copy'} size={15} />
                    <span>{copiedKey === 'ein2' ? 'EIN Copied!' : `Copy EIN: ${ORG.ein}`}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* 2. Where Your Gift Goes */}
      <section className="dn-section" aria-labelledby="impact-pillars-title">
        <div className="container">
          <div className="dn-head">
            <p className="dn-eyebrow">Where Your Gift Goes</p>
            <h2 id="impact-pillars-title">Every dollar directly sustains Sanskrit learning.</h2>
            <p>
              As a volunteer-driven U.S. 501(c)(3) public charity, Vyoma USA focuses resources directly on education,
              digital learning tools, and community outreach.
            </p>
          </div>

          <div className="dn-impact-grid">
            {IMPACT_PILLARS.map((item) => (
              <article className="dn-impact-card" key={item.num}>
                <div className="dn-impact-card__top">
                  <span className="dn-impact-card__icon">
                    <Icon name={item.icon} size={20} />
                  </span>
                  <span className="dn-impact-card__num">{item.num}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Employer Matching Spotlight Banner */}
      <section className="dn-section dn-section--tint" aria-labelledby="match-banner-title">
        <div className="container">
          <div className="dn-match-card">
            <div className="dn-match-card__copy">
              <span className="dn-match-card__eyebrow">Corporate Giving · 22+ Companies</span>
              <h2 id="match-banner-title">Multiply Your Gift with Employer Matching</h2>
              <p>
                Work at Microsoft, Google, Apple, Intel, Cisco, Oracle, or another matching-gift employer? Look up{' '}
                <strong>{ORG.legalName}</strong> (EIN <strong>{ORG.ein}</strong>) in your company portal and double or
                triple your contribution at zero extra cost.
              </p>
            </div>
            <div className="dn-match-card__actions">
              <a href="/matching-donations" className="dn-match-btn">
                <span>Check Your Company</span>
                <Icon name="arrow" size={15} />
              </a>
              <button
                type="button"
                className="dn-match-btn dn-match-btn--ghost"
                onClick={() => copyText('ein-banner', ORG.ein)}
              >
                <Icon name={copiedKey === 'ein-banner' ? 'check' : 'copy'} size={15} />
                <span>{copiedKey === 'ein-banner' ? 'EIN Copied!' : `Copy EIN ${ORG.ein}`}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Simple 3-Step Giving Confidence */}
      <section className="dn-section" aria-labelledby="steps-title">
        <div className="container">
          <div className="dn-head">
            <p className="dn-eyebrow">Simple &amp; Transparent</p>
            <h2 id="steps-title">Giving takes less than a minute.</h2>
          </div>
          <div className="dn-steps">
            {STEPS.map((st) => (
              <div className="dn-step" key={st.num}>
                <span className="dn-step__num">{st.num}</span>
                <h3>{st.title}</h3>
                <p>{st.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FAQ & Donor Support */}
      <section className="dn-section dn-section--tint" aria-labelledby="faq-title">
        <div className="container dn-faq-grid">
          <aside className="dn-faq-aside">
            <p className="dn-eyebrow">Donor Support</p>
            <h2 id="faq-title">Questions about giving?</h2>
            <p>
              Need a duplicate tax receipt, employer matching confirmation, or assistance with Zelle or Annual Scheme
              giving? Our volunteer team is glad to help.
            </p>
            <div className="dn-faq-contact">
              <div>
                Email: <a href={`mailto:${ORG.email}`}>{ORG.email}</a>
              </div>
              <div>
                Zelle / Phone: <a href={ORG.phoneHref}>{ORG.zelle}</a>
              </div>
              <div>
                Tax ID (EIN): <strong>{ORG.ein}</strong>
              </div>
            </div>
          </aside>

          <div className="dn-faq-list">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className={`dn-faq-item${isOpen ? ' is-open' : ''}`} key={item.id || idx}>
                  <button
                    type="button"
                    className="dn-faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <i aria-hidden="true">{isOpen ? '−' : '+'}</i>
                  </button>
                  {isOpen && <div className="dn-faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Refer Friends & Family to Donate */}
      <section className="dn-section" id="refer-donation" aria-labelledby="refer-title">
        <div className="container">
          <div className="dn-refer-card">
            <div className="dn-refer-card__copy">
              <p className="dn-eyebrow">Share &amp; Multiply Your Impact</p>
              <h2 id="refer-title">Invite Friends &amp; Family to Support Vyoma USA</h2>
              <p>
                Create your personal referral link in seconds and share it on WhatsApp, Email, or LinkedIn. Visitors
                who open your link see a personal invitation from you on the Donate page.
              </p>
            </div>
            <div className="dn-refer-card__tools">
              <input
                type="text"
                className="dn-refer-input"
                placeholder="Enter your name (optional, e.g., Priya Sharma)"
                value={referName}
                onChange={(e) => setReferName(e.target.value)}
                aria-label="Your name for referral link"
              />
              {(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : 'https://vyomausa.org';
                const clean = referName.trim();
                const url = clean ? `${origin}/donate?ref=${encodeURIComponent(clean)}` : `${origin}/donate`;
                const text = clean
                  ? `Join me in supporting Vyoma Sanskrit E-Learning Inc. (501(c)(3)) to preserve Sanskrit education worldwide: ${url}`
                  : `Support Vyoma Sanskrit E-Learning Inc. (501(c)(3)) in keeping 500+ online Sanskrit courses accessible to all: ${url}`;
                return (
                  <>
                    <div className="dn-ty-refer__link-box">
                      <input type="text" readOnly value={url} aria-label="Donation referral URL" />
                      <button type="button" onClick={() => copyText('reflink', url)}>
                        <Icon name={copiedKey === 'reflink' ? 'check' : 'copy'} size={14} />
                        <span>{copiedKey === 'reflink' ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>
                    <div className="dn-ty-share-row">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dn-share-btn"
                      >
                        <Icon name="phone" size={14} />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={`mailto:?subject=${encodeURIComponent('Support Sanskrit Education — Vyoma USA')}&body=${encodeURIComponent(text)}`}
                        className="dn-share-btn"
                      >
                        <Icon name="mail" size={14} />
                        <span>Email</span>
                      </a>
                      <a
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dn-share-btn"
                      >
                        <Icon name="globe" size={14} />
                        <span>LinkedIn</span>
                      </a>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      </section>

      {showThankYouModal && completedDonation && (
        <DonationThankYouModal
          donation={completedDonation}
          org={ORG}
          onClose={() => setShowThankYouModal(false)}
          onMakeAnother={() => {
            setShowThankYouModal(false);
            setCompletedDonation(null);
          }}
        />
      )}
    </div>
  );
}
