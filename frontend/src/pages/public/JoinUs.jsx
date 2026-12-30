import { useEffect, useState } from 'react';
import Icon from '../../components/common/Icon';
import {
  AuroraBg,
  BlurReveal,
  ClickSpark,
  CountUpNumber,
  FloatingMotes,
  GradientText,
  Magnet,
  MarqueeTrack,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
  StarBorderCard,
  TiltedFrame,
} from '../../components/common/MotionBits';
import { IMAGES } from '../../utils/constants';
import { useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';

const PATHWAYS = [
  {
    id: 'membership',
    num: '01',
    label: 'Free Membership',
    badge: 'Free · Open to All',
    title: 'Become a Vyoma USA Member',
    summary:
      'Membership is open to anyone without discrimination on the basis of race, sex, gender, disability, age, sexual orientation, political, veteran or religious affiliation/status and membership is free.',
    highlights: [
      'No membership fee — completely open and inclusive',
      'Receive updates on new Sanskrit courses, webinars & USA Tours',
      'Connect with a nationwide community of Sanskrit learners & scholars',
    ],
    image: IMAGES.mitAudience.src,
    imageAlt: IMAGES.mitAudience.alt,
    ctaLabel: 'Apply for Free Membership',
  },
  {
    id: 'volunteer',
    num: '02',
    label: 'Volunteer',
    badge: 'Sevā · Share Your Skills',
    title: 'Volunteer With Our Movement',
    summary:
      'Contribute your time, creativity, and skills to help carry Sanskrit education across the United States—whether you are an educator, technologist, organizer, or enthusiastic learner.',
    highlights: [
      'Assist with online webinars, study groups & children’s summer camps',
      'Support digital tools, design, video editing & community outreach',
      'Coordinate local workshops and USA Tour events in your city',
    ],
    image: IMAGES.austinCamp.src,
    imageAlt: IMAGES.austinCamp.alt,
    ctaLabel: 'Sign Up to Volunteer',
  },
  {
    id: 'host',
    num: '03',
    label: 'Host a Session',
    badge: 'Universities & Workplaces',
    title: 'Host a Talk or Workshop',
    summary:
      'Invite Vyoma USA scholars to your university campus, corporate office, or local community center for engaging discourses on Sanskrit, Leadership Lessons from Indic Texts, and Indian Knowledge Systems.',
    highlights: [
      'Inspired by sessions at MIT, UT Austin & Google Mountain View',
      'Tailored for university clubs, corporate groups & family communities',
      'Available both in-person during USA Tours and via live webinar',
    ],
    image: IMAGES.googleMountainView.src,
    imageAlt: IMAGES.googleMountainView.alt,
    ctaLabel: 'Propose a Session',
  },
  {
    id: 'support',
    num: '04',
    label: 'Give & Match',
    badge: '501(c)(3) · EIN 84-2818659',
    title: 'Patronage & Employer Matching',
    summary:
      'Multiply your impact through one-time donations, our recurring Annual Scheme, zero-fee Zelle transfers, or corporate Employer Matching Donations.',
    highlights: [
      '100% tax-deductible U.S. 501(c)(3) public charity contributions',
      'Double your impact via Employer Matching Donation programs',
      'Zero-fee direct transfer via Zelle: +1 (513) 334-7274',
    ],
    image: IMAGES.mitTalk.src,
    imageAlt: IMAGES.mitTalk.alt,
    ctaLabel: 'Connect on Patronage',
  },
];

const MOVEMENT_CHIPS = [
  'Free Membership',
  'Volunteer Across the USA',
  'Host Campus & Corporate Talks',
  'Employer Matching Donations',
  '501(c)(3) Non-Profit · EIN 84-2818659',
  'Sanskrit for All Generations',
];

// The page address decides which way to join is open first
const pathwayForPath = (path) => PATHWAYS.find((p) => path === `/${p.id}`) || PATHWAYS[0];

export default function JoinUs({ path = '/join-us' }) {
  const { content, liveStats } = useSiteContent();
  const ORG = content.org;
  const LINKS = content.links;
  const [activePathway, setActivePathway] = useState(() => pathwayForPath(path).id);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formRenderedAt] = useState(() => Date.now());
  const [hpWebsite, setHpWebsite] = useState('');
  const [spamError, setSpamError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    location: '',
    pathway: pathwayForPath(path).label,
    message: '',
  });

  useEffect(() => {
    const target = pathwayForPath(path);
    setActivePathway(target.id);
    setForm((prev) => ({ ...prev, pathway: target.label }));
  }, [path]);

  const current = PATHWAYS.find((p) => p.id === activePathway) || PATHWAYS[0];

  const selectPathwayForForm = (pathwayObj) => {
    setForm((prev) => ({ ...prev, pathway: pathwayObj.label }));
    setSubmitted(false);
    setSpamError('');
    const el = document.getElementById('join-form-studio');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const copyZelle = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ORG.zelle).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || submitting) return;
    setSubmitting(true);
    setSpamError('');
    try {
      await cmsApi.submitJoinUs({
        ...form,
        hpField: hpWebsite,
        formRenderedAt,
      });
      setSubmitted(true);
    } catch (err) {
      setSpamError(err?.message || 'Could not submit right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const mailtoHref = `mailto:${ORG.email}?subject=${encodeURIComponent(
    `[Vyoma USA · Join Us] ${form.pathway} — ${form.name || 'New Inquiry'}`
  )}&body=${encodeURIComponent(
    `Name: ${form.name}\nEmail: ${form.email}\nCity / State: ${form.location}\nInterest: ${form.pathway}\n\nMessage:\n${form.message}`
  )}`;

  return (
    <ClickSpark className="vy-join-page">
      <ScrollProgressBar />

      {/* 1. Vyoma Blue Editorial Hero */}
      <section className="vy-join-hero" aria-labelledby="join-title">
        <AuroraBg light />
        <span className="vy-join-watermark" lang="sa" aria-hidden="true">सहयोगः</span>

        <div className="container vy-join-hero__inner">
          <nav className="vy-join-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>Join Us</span>
          </nav>

          <p className="vy-join-kicker">
            <span className="vy-join-kicker__bar" aria-hidden="true" />
            <ShinyText>Membership · Volunteer · Outreach · Get in Touch</ShinyText>
          </p>

          <SplitText
            text="How can anyone join this wonderful movement?"
            as="h1"
            id="join-title"
            className="vy-join-hero__title"
          />

          <p className="vy-join-hero__lead">
            Membership at {ORG.legalName} is open to anyone without discrimination on the basis of race, sex, gender,
            disability, age, sexual orientation, political, veteran, or religious affiliation—and{' '}
            <strong>membership is free</strong>.
          </p>

          <div className="vy-join-hero__actions">
            <Magnet>
              <a href="#join-form-studio" className="vy-btn vy-btn--primary">
                <span>Join the Movement</span>
                <Icon name="arrow" size={16} />
              </a>
            </Magnet>
            <Magnet>
              <a
                href={LINKS.matchingDonation}
                target="_blank"
                rel="noopener noreferrer"
                className="vy-btn vy-btn--outline"
              >
                <span>Employer Matching Donation</span>
                <Icon name="external" size={14} />
              </a>
            </Magnet>
          </div>

          <div className="vy-join-stats">
            <div>
              <strong>Free</strong>
              <span>Open Membership</span>
            </div>
            <div>
              <strong>4 Pathways</strong>
              <span>Member · Volunteer · Host · Match</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive 4-Pathway Explorer */}
      <section className="vy-join-paths" aria-labelledby="paths-title">
        <div className="container">
          <div className="vy-join-head">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <ShinyText>Four Ways to Participate</ShinyText>
            </p>
            <h2 id="paths-title">
              Choose how you would like to <GradientText>contribute.</GradientText>
            </h2>
          </div>

          <div className="vy-path-tabs" role="tablist" aria-label="Ways to join Vyoma USA">
            {PATHWAYS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activePathway === item.id}
                className={`vy-path-tab${activePathway === item.id ? ' is-active' : ''}`}
                onClick={() => setActivePathway(item.id)}
              >
                <span className="vy-path-tab__num">{item.num}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <BlurReveal delay={60}>
            <StarBorderCard className="vy-path-star">
              <SpotlightCard className="vy-path-panel" key={current.id}>
                <div className="vy-path-panel__copy rb-fade-swap">
                  <span className="vy-path-panel__badge">{current.badge}</span>
                  <h3>{current.title}</h3>
                  <p className="vy-path-panel__summary">{current.summary}</p>
                  <ul className="vy-path-panel__list">
                    {current.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                  <div className="vy-path-panel__actions">
                    <Magnet>
                      <button
                        type="button"
                        className="vy-btn vy-btn--primary"
                        onClick={() => selectPathwayForForm(current)}
                      >
                        <span>{current.ctaLabel}</span>
                        <Icon name="arrow" size={16} />
                      </button>
                    </Magnet>
                    {current.id === 'support' && (
                      <a href="/donate" className="vy-link-inline">
                        <span>Donate Online</span>
                        <Icon name="arrow" size={14} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="vy-path-panel__visual rb-fade-swap">
                  <TiltedFrame maxTilt={5} className="vy-path-tilt">
                    <div className="vy-path-frame">
                      <img src={current.image} alt={current.imageAlt} loading="lazy" />
                    </div>
                  </TiltedFrame>
                </div>
              </SpotlightCard>
            </StarBorderCard>
          </BlurReveal>
        </div>
      </section>

      {/* 3. Interactive Join Us Form Studio + Official Get in Touch Card */}
      <section className="vy-join-studio" id="join-form-studio" aria-labelledby="studio-title">
        <div className="container">
          <div className="vy-join-studio__grid">
            {/* Left: Interactive Application Form */}
            <BlurReveal delay={40} className="vy-join-studio__cell">
              <div className="vy-form-card">
                <p className="vy-join-kicker">
                  <span className="vy-join-kicker__bar" aria-hidden="true" />
                  <span>Direct Connection</span>
                </p>
                <h2 id="studio-title">Send us your interest.</h2>
                <p className="vy-form-card__sub">
                  Fill out the form below to join as a free member, volunteer, or connect with the Vyoma USA team.
                </p>

                {submitted ? (
                  <div className="vy-form-success rb-fade-swap" role="status">
                    <span className="vy-form-success__icon" aria-hidden="true">
                      <Icon name="check" size={24} />
                    </span>
                    <h3>Thank you, {form.name}!</h3>
                    <p>
                      Your interest in <strong>{form.pathway}</strong> is ready. Click below to send it directly to{' '}
                      <strong>{ORG.email}</strong> from your email client, or submit another response.
                    </p>
                    <div className="vy-form-success__actions">
                      <a href={mailtoHref} className="vy-btn vy-btn--primary">
                        <span>Send via Email ({ORG.email})</span>
                        <Icon name="mail" size={15} />
                      </a>
                      <button
                        type="button"
                        className="vy-btn vy-btn--outline"
                        onClick={() => {
                          setSubmitted(false);
                          setForm({ name: '', email: '', location: '', pathway: pathwayForPath(path).label, message: '' });
                        }}
                      >
                        Reset Form
                      </button>
                    </div>
                  </div>
                ) : (
                  <form className="vy-form" onSubmit={handleSubmit}>
                    <div className="vy-form__chips" role="group" aria-label="Select pathway">
                      {PATHWAYS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`vy-chip${form.pathway === p.label ? ' is-selected' : ''}`}
                          onClick={() => setForm((prev) => ({ ...prev, pathway: p.label }))}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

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
                    {spamError && (
                      <p role="alert" style={{ color: '#b91c1c', fontSize: '0.88rem', fontWeight: 700, margin: '0 0 0.5rem' }}>
                        {spamError}
                      </p>
                    )}
                    <div className="vy-form__row">
                      <label>
                        <span>Full Name *</span>
                        <input
                          type="text"
                          required
                          placeholder="Your full name"
                          value={form.name}
                          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        />
                      </label>
                      <label>
                        <span>Email Address *</span>
                        <input
                          type="email"
                          required
                          placeholder="you@example.com"
                          value={form.email}
                          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                        />
                      </label>
                    </div>

                    <label>
                      <span>City &amp; State (Optional)</span>
                      <input
                        type="text"
                        placeholder="e.g., Austin, TX or Detroit, MI"
                        value={form.location}
                        onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                      />
                    </label>

                    <label>
                      <span>How would you like to get involved?</span>
                      <textarea
                        rows={4}
                        placeholder="Share your interest in membership, volunteering, hosting a workshop, or supporting Sanskrit education..."
                        value={form.message}
                        onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                      />
                    </label>

                    <div className="vy-form__foot">
                      <Magnet>
                        <button type="submit" className="vy-btn vy-btn--primary" disabled={submitting}>
                          <span>{submitting ? 'Submitting...' : 'Submit & Connect'}</span>
                          <Icon name="arrow" size={16} />
                        </button>
                      </Magnet>
                      <a href={`mailto:${ORG.email}`} className="vy-link-inline">
                        Or email {ORG.email} directly
                      </a>
                    </div>
                  </form>
                )}
              </div>
            </BlurReveal>

            {/* Right: Official Get in Touch & Giving Card */}
            <BlurReveal delay={120} className="vy-join-studio__cell">
              <StarBorderCard className="vy-contact-star">
                <div className="vy-contact-card">
                  <FloatingMotes />
                  <p className="vy-contact-card__kicker">Get in Touch · Official Details</p>
                  <h3>{ORG.legalName}</h3>

                  <div className="vy-contact-list">
                    <div className="vy-contact-item">
                      <span className="vy-contact-item__icon"><Icon name="globe" size={18} /></span>
                      <div>
                        <strong>Address</strong>
                        <p>{ORG.addressLines[0]}<br />{ORG.addressLines[1]}</p>
                      </div>
                    </div>

                    <div className="vy-contact-item">
                      <span className="vy-contact-item__icon"><Icon name="mail" size={18} /></span>
                      <div>
                        <strong>Email</strong>
                        <a href={`mailto:${ORG.email}`}>{ORG.email}</a>
                      </div>
                    </div>

                    <div className="vy-contact-item">
                      <span className="vy-contact-item__icon"><Icon name="phone" size={18} /></span>
                      <div>
                        <strong>Phone &amp; Zelle Digital Payment</strong>
                        <a href={ORG.phoneHref}>{ORG.phoneDisplay}</a>
                      </div>
                    </div>
                  </div>

                  <div className="vy-contact-zelle">
                    <button type="button" className="vy-zelle-btn" onClick={copyZelle}>
                      <Icon name={copied ? 'check' : 'copy'} size={15} />
                      <span>{copied ? 'Zelle Number Copied!' : `Copy Zelle: ${ORG.zelle}`}</span>
                    </button>
                  </div>

                  <div className="vy-contact-links">
                    <a href="/donate" className="vy-contact-pill">
                      Donate Online <Icon name="arrow" size={13} />
                    </a>
                    <a
                      href="https://www.paypal.com/donate/?hosted_button_id=L2TQMDR49QGXU&source=qr"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vy-contact-pill"
                    >
                      Monthly / Yearly <Icon name="external" size={13} />
                    </a>
                    <a href="/matching-donations" className="vy-contact-pill">
                      Matching Donation <Icon name="arrow" size={13} />
                    </a>
                  </div>

                  <div className="vy-contact-decl">
                    <Icon name="shield" size={16} />
                    <span>
                      501(c)(3) Non-Profit, Non-Religious &amp; Non-Political Public Charity · EIN {ORG.ein}
                    </span>
                  </div>
                </div>
              </StarBorderCard>
            </BlurReveal>
          </div>
        </div>
      </section>
    </ClickSpark>
  );
}

