import { useState } from 'react';
import Icon from '../../components/common/Icon';
import {
  BlurReveal,
  ClickSpark,
  CountUpNumber,
  Magnet,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
  StarBorderCard,
} from '../../components/common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';

const METHODS = [
  { id: 'paypal', label: 'One-Time', sub: 'Give once' },
  { id: 'annual', label: 'Annual Scheme', sub: 'Give each year' },
  { id: 'zelle', label: 'Zelle', sub: 'Bank · No fee' },
  { id: 'match', label: 'Employer Match', sub: 'Company adds 2×' },
];

const IMPACT_LEVELS = [
  { amount: '$25', note: 'Helps keep self-paced Sanskrit courses and audio lessons free for new learners.' },
  { amount: '$50', note: 'Supports live interactive webinars and digital study materials for students.' },
  { amount: '$100', note: 'Helps fund children’s Sanskrit workshops and family learning camps across the U.S.' },
  { amount: '$250', note: 'Sustains Vyoma’s mobile apps, course hosting, and global e-learning infrastructure.' },
  { amount: '$500', note: 'Empowers university talks, Indian Knowledge Systems outreach, and scholarly initiatives.' },
];

function DonationMethodSketch({ type, title, caption }) {
  return (
    <div className="vy-don-method-sketch">
      <svg className="vy-don-method-sketch__drawing" viewBox="0 0 180 112" aria-hidden="true">
        {type === 'one-time' && (
          <>
            <rect x="12" y="16" width="119" height="78" rx="12" fill="#fff" stroke="#0756A6" strokeWidth="4" />
            <path d="M14 37h115" stroke="#0756A6" strokeWidth="12" opacity=".16" />
            <rect x="27" y="62" width="43" height="8" rx="4" fill="#8BBDE6" />
            <rect x="27" y="77" width="27" height="5" rx="2.5" fill="#C1DDF3" />
            <circle cx="135" cy="69" r="30" fill="#0756A6" stroke="#E8F3FC" strokeWidth="5" />
            <text x="135" y="76" textAnchor="middle" fill="#fff" fontFamily="Arial, sans-serif" fontSize="21" fontWeight="700">1×</text>
          </>
        )}
        {type === 'annual' && (
          <>
            <rect x="20" y="18" width="98" height="78" rx="10" fill="#fff" stroke="#0756A6" strokeWidth="4" />
            <path d="M21 41h96" stroke="#0756A6" strokeWidth="14" opacity=".16" />
            <path d="M43 14v15M95 14v15" stroke="#0756A6" strokeWidth="5" strokeLinecap="round" />
            <path d="M38 57h12m11 0h12m11 0h12m-46 15h12m11 0h12" stroke="#8BBDE6" strokeWidth="7" strokeLinecap="round" />
            <circle cx="137" cy="69" r="30" fill="#0756A6" stroke="#E8F3FC" strokeWidth="5" />
            <text x="137" y="75" textAnchor="middle" fill="#fff" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="700">1/YR</text>
          </>
        )}
        {type === 'zelle' && (
          <>
            <path d="M19 48 67 20l48 28H19Z" fill="#DCEEFF" stroke="#0756A6" strokeWidth="4" strokeLinejoin="round" />
            <path d="M28 88h78M35 53v31m21-31v31m22-31v31m21-31v31" stroke="#0756A6" strokeWidth="5" strokeLinecap="round" />
            <circle cx="137" cy="69" r="30" fill="#0756A6" stroke="#E8F3FC" strokeWidth="5" />
            <text x="137" y="76" textAnchor="middle" fill="#fff" fontFamily="Arial, sans-serif" fontSize="17" fontWeight="700">$0</text>
          </>
        )}
        {type === 'match' && (
          <>
            <circle cx="43" cy="62" r="23" fill="#fff" stroke="#0756A6" strokeWidth="4" />
            <text x="43" y="70" textAnchor="middle" fill="#0756A6" fontFamily="Arial, sans-serif" fontSize="25" fontWeight="700">$</text>
            <path d="M72 62h34m-9-9 9 9-9 9" fill="none" stroke="#0756A6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="139" cy="62" r="29" fill="#0756A6" stroke="#E8F3FC" strokeWidth="5" />
            <text x="139" y="70" textAnchor="middle" fill="#fff" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="700">2×</text>
          </>
        )}
      </svg>
      <div className="vy-don-method-sketch__copy">
        <strong>{title}</strong>
        <span>{caption}</span>
      </div>
    </div>
  );
}

export default function Donate() {
  const { content, liveStats } = useSiteContent();
  const ORG = content.org;
  const LINKS = content.links;

  const STEPS = [
    {
      num: '01',
      title: 'Choose Your Way to Give',
      text: 'Pick PayPal for instant card giving, Annual Scheme for yearly support, Zelle for zero-fee transfer, or Employer Matching.',
    },
    {
      num: '02',
      title: 'Complete Securely in Seconds',
      text: 'Every transaction goes directly through official PayPal or your bank’s Zelle—we never store your payment details.',
    },
    {
      num: '03',
      title: 'Receive Tax-Deductible Receipt',
      text: `${ORG.legalName} is a registered U.S. 501(c)(3) public charity (EIN ${ORG.ein}).`,
    },
  ];

  const IMPACT_LEVELS_LIVE =
    Array.isArray(content.donationTiers) && content.donationTiers.length > 0
      ? content.donationTiers.map((t) => ({ amount: t.amount, note: t.impact || t.note || '' }))
      : IMPACT_LEVELS;

  const FAQS =
    Array.isArray(content.donationFaqs) && content.donationFaqs.length > 0
      ? content.donationFaqs
      : [
          {
            q: 'Is my donation tax-deductible in the United States?',
            a: `Yes. ${ORG.legalName} is a 501(c)(3) non-profit, non-religious, and non-political public charity. Your contributions are tax-deductible to the extent allowed by U.S. law (EIN: ${ORG.ein}).`,
          },
          {
            q: 'Which donation method has zero processing fees?',
            a: `Zelle Digital Payment (${ORG.zelle}) has zero processing fees, meaning 100% of your gift goes directly toward Vyoma USA’s Sanskrit education mission.`,
          },
          {
            q: 'How do I submit an Employer Matching Donation?',
            a: `Look up "${ORG.legalName}" or EIN "${ORG.ein}" in your company’s matching-gifts portal (such as Benevity, CyberGrants, or YourCause), or follow our official Employer Matching guide.`,
          },
          {
            q: 'Where does my contribution go?',
            a: 'Your generosity supports free and accessible online Sanskrit courses (405+ courses), mobile apps, live webinars, children’s Sanskrit camps, university discourses, and board-approved academic research projects.',
          },
        ];

  const [method, setMethod] = useState('paypal');
  const [selectedImpact, setSelectedImpact] = useState(2);
  const safeImpactIdx = Math.min(selectedImpact, Math.max(0, IMPACT_LEVELS_LIVE.length - 1));
  const [copiedKey, setCopiedKey] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  const copyText = (key, value) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  return (
    <ClickSpark className="vy-don-page">
      <ScrollProgressBar />

      {/* 1. Home-Style Rounded Hero Box + Split Giving Console */}
      <section className="vy-don-hero" aria-labelledby="donate-title">
        <div className="vy-don-hero__box">
          <picture className="vy-don-hero__art" aria-hidden="true">
            <img src="/assets/images/vyoma-donate-hero-background.jpg" alt="" loading="eager" fetchPriority="high" decoding="async" />
          </picture>

          <div className="container vy-don-hero__grid">
          {/* Left: Clear, Human Story & Trust Facts */}
          <div className="vy-don-hero__copy">
            <nav className="vy-join-crumb" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <span aria-hidden="true">/</span>
              <span>Donate</span>
            </nav>

            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <ShinyText>Simple · Transparent · 501(c)(3) Tax-Deductible</ShinyText>
            </p>

            <SplitText
              text="Give the gift of Sanskrit."
              as="h1"
              id="donate-title"
              className="vy-don-hero__title"
            />

            <p className="vy-don-hero__lead">
              Every contribution helps {ORG.legalName} keep 3,500+ years of Sanskrit wisdom free, modern, and
              accessible to learners across the United States and around the world.
            </p>

            <div className="vy-don-trust">
              <div className="vy-don-trust__pill">
                <Icon name="shield" size={16} />
                <span>501(c)(3) Public Charity</span>
              </div>
              <button
                type="button"
                className="vy-don-trust__pill vy-don-trust__pill--copy"
                onClick={() => copyText('ein', ORG.ein)}
                title="Click to copy EIN"
              >
                <Icon name={copiedKey === 'ein' ? 'check' : 'copy'} size={15} />
                <span>{copiedKey === 'ein' ? 'EIN Copied!' : `EIN: ${ORG.ein}`}</span>
              </button>
            </div>

            <div className="vy-don-mini-stats">
              <div>
                <strong><CountUpNumber target={liveStats.courses} suffix="+" /></strong>
                <span>Unique Courses</span>
              </div>
              <div>
                <strong><CountUpNumber target={liveStats.users} suffix="+" /></strong>
                <span>Learners Reached</span>
              </div>
              <div>
                <strong>100%</strong>
                <span>Educational Mission</span>
              </div>
            </div>
          </div>

          {/* Right: Interactive Simple Giving Box */}
          <div className="vy-don-console-wrap">
            <StarBorderCard className="vy-don-star">
              <div className="vy-don-console">
                <div className="vy-don-console__head">
                  <span className="vy-don-console__label">Select Giving Method</span>
                  <span className="vy-don-console__secure">
                    <Icon name="shield" size={14} /> Official Channels
                  </span>
                </div>

                <div className="vy-don-tabs" role="tablist" aria-label="Donation methods">
                  {METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={method === m.id}
                      className={`vy-don-tab${method === m.id ? ' is-active' : ''}`}
                      onClick={() => setMethod(m.id)}
                    >
                      <strong>{m.label}</strong>
                      <span>{m.sub}</span>
                    </button>
                  ))}
                </div>

                {/* Method Content */}
                <div className="vy-don-pane rb-fade-swap" key={method}>
                  {method === 'paypal' && (
                    <>
                      <DonationMethodSketch type="one-time" title="One-time gift" caption="Give once. No monthly payments." />
                      <p className="vy-don-pane__label">See what your gift helps sustain:</p>
                      <div className="vy-don-amounts" role="group" aria-label="Sample impact amounts">
                        {IMPACT_LEVELS_LIVE.map((lvl, idx) => (
                          <button
                            key={`${lvl.amount}-${idx}`}
                            type="button"
                            className={`vy-don-amt${safeImpactIdx === idx ? ' is-selected' : ''}`}
                            onClick={() => setSelectedImpact(idx)}
                          >
                            {lvl.amount}
                          </button>
                        ))}
                      </div>
                      <p className="vy-don-impact-note">
                        {IMPACT_LEVELS_LIVE[safeImpactIdx]?.note}
                      </p>
                      <Magnet className="vy-don-full">
                        <a
                          href={LINKS.donate}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vy-btn vy-btn--primary vy-don-cta"
                        >
                          <span>Donate Now via PayPal</span>
                          <Icon name="external" size={15} />
                        </a>
                      </Magnet>
                      <p className="vy-don-fine">
                        Accepts PayPal, Debit &amp; Credit Cards. You can enter any amount on PayPal’s secure checkout.
                      </p>
                    </>
                  )}

                  {method === 'annual' && (
                    <>
                      <DonationMethodSketch type="annual" title="Yearly giving" caption="One gift each year supports the work all year." />
                      <div className="vy-don-highlight">
                        <span className="vy-don-highlight__tag">Most Impactful</span>
                        <h3>Annual Patronage Scheme</h3>
                        <p>
                          Join donors who sustain Sanskrit e-learning year-round—helping Vyoma plan new courses,
                          scholarships, and USA community workshops with confidence.
                        </p>
                      </div>
                      <Magnet className="vy-don-full">
                        <a
                          href={LINKS.donateAnnual}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vy-btn vy-btn--primary vy-don-cta"
                        >
                          <span>Join Annual Scheme</span>
                          <Icon name="external" size={15} />
                        </a>
                      </Magnet>
                      <p className="vy-don-fine">
                        Processed securely via Vyoma USA’s official PayPal Annual Scheme link.
                      </p>
                    </>
                  )}

                  {method === 'zelle' && (
                    <>
                      <DonationMethodSketch type="zelle" title="Bank transfer with Zelle" caption="Send directly from your bank. No transfer fee." />
                      <div className="vy-don-zelle-box">
                        <span className="vy-don-highlight__tag">Zero Processing Fee</span>
                        <p className="vy-don-zelle-box__num">{ORG.zelle}</p>
                        <p className="vy-don-zelle-box__org">Recipient: {ORG.legalName}</p>
                        <button
                          type="button"
                          className="vy-btn vy-btn--primary vy-don-cta"
                          onClick={() => copyText('zelle', ORG.zelle)}
                        >
                          <Icon name={copiedKey === 'zelle' ? 'check' : 'copy'} size={15} />
                          <span>{copiedKey === 'zelle' ? 'Zelle Number Copied!' : 'Copy Zelle Number'}</span>
                        </button>
                      </div>
                      <ol className="vy-don-zelle-steps">
                        <li>Open your U.S. banking app and select <strong>Send Money with Zelle</strong>.</li>
                        <li>Enter <strong>{ORG.zelle}</strong> and confirm <strong>{ORG.legalName}</strong>.</li>
                        <li>Include your email in the memo for your 501(c)(3) donation receipt.</li>
                      </ol>
                    </>
                  )}

                  {method === 'match' && (
                    <>
                      <DonationMethodSketch type="match" title="Employer match" caption="Your company may add a second gift." />
                      <div className="vy-don-highlight">
                        <span className="vy-don-highlight__tag">Double Your Impact</span>
                        <h3>Employer Matching Donations</h3>
                        <p>
                          Many U.S. employers match charitable gifts dollar-for-dollar. Use our details below in your
                          company’s giving portal:
                        </p>
                        <div className="vy-don-match-meta">
                          <div>
                            <small>Organization</small>
                            <strong>{ORG.legalName}</strong>
                          </div>
                          <div>
                            <small>Federal EIN</small>
                            <strong>{ORG.ein}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="vy-don-match-actions">
                        <button
                          type="button"
                          className="vy-btn vy-btn--outline"
                          onClick={() => copyText('ein-box', ORG.ein)}
                        >
                          <Icon name={copiedKey === 'ein-box' ? 'check' : 'copy'} size={15} />
                          <span>{copiedKey === 'ein-box' ? 'EIN Copied!' : `Copy EIN (${ORG.ein})`}</span>
                        </button>
                        <a
                          href="/matching-donations"
                          className="vy-btn vy-btn--primary"
                        >
                          <span>View Full Matching Guide</span>
                          <Icon name="arrow" size={14} />
                        </a>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </StarBorderCard>
          </div>
        </div>
        </div>
      </section>

      {/* Highlighted Employer Matching Callout Banner for Donors */}
      <section className="vy-match-callout" aria-labelledby="donate-match-callout-title">
        <div className="container">
          <div className="vy-match-callout__box">
            <div className="vy-match-callout__copy">
              <span className="vy-match-badge">Double or Triple Your Gift · No Extra Cost</span>
              <h2 id="donate-match-callout-title">Does your employer match donations or volunteer hours?</h2>
              <p>
                <strong>22+ leading U.S. companies</strong>—including Google, Microsoft, Apple, NVIDIA, Cisco, Intel,
                Oracle, and Johnson &amp; Johnson—match gifts (1:1 to 3:1) and volunteer hours to{' '}
                <strong>{ORG.legalName}</strong> (EIN <strong>{ORG.ein}</strong>).
              </p>
            </div>
            <div className="vy-match-callout__actions">
              <a href="/matching-donations" className="vy-btn vy-btn--primary">
                <span>View Matching Guide &amp; 22 Companies</span>
                <Icon name="arrow" size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Simple 3-Step Visual Guide */}
      <section className="vy-don-steps" aria-labelledby="steps-title">
        <div className="container">
          <div className="vy-don-steps__head">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <span>How Giving Works</span>
            </p>
            <h2 id="steps-title">Three simple steps. Complete transparency.</h2>
          </div>

          <div className="vy-don-steps__grid">
            {STEPS.map((s, idx) => (
              <BlurReveal key={s.num} delay={idx * 90} className="vy-don-steps__cell">
                <SpotlightCard className="vy-don-step-card">
                  <span className="vy-don-step-card__num">{s.num}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Simple Donor FAQ Accordion */}
      <section className="vy-don-faq" aria-labelledby="faq-title">
        <div className="container vy-don-faq__inner">
          <div className="vy-don-faq__intro">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <span>Quick Answers</span>
            </p>
            <h2 id="faq-title">Common questions about donating.</h2>
            <p>
              Have a question about matching gifts, wire transfers, or receipts? Email us anytime at{' '}
              <a href={`mailto:${ORG.email}`}>{ORG.email}</a> or call{' '}
              <a href={ORG.phoneHref}>{ORG.phoneDisplay}</a>.
            </p>
          </div>

          <div className="vy-don-faq__list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`vy-faq-item${isOpen ? ' is-open' : ''}`}>
                  <button
                    type="button"
                    className="vy-faq-item__btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <i aria-hidden="true">{isOpen ? '−' : '+'}</i>
                  </button>
                  {isOpen && <p className="vy-faq-item__ans rb-fade-swap">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </ClickSpark>
  );
}
