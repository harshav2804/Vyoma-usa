import { useState } from 'react';
import Icon from '../../components/common/Icon';
import PersonPhoto from '../../components/common/PersonPhoto';
import { withName } from '../../utils/contentGuards';
import {
  AuroraBg,
  BlurReveal,
  ClickSpark,
  CountUpNumber,
  FloatingMotes,
  GradientText,
  Magnet,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
  StarBorderCard,
  TiltedFrame,
} from '../../components/common/MotionBits';
import { IMAGES } from '../../utils/constants';
import { useSiteContent } from '../../context/SiteContentContext';

export default function About() {
  const { content } = useSiteContent();
  const ORG = content.org;
  const LINKS = content.links;
  const STATS = content.stats;
  const FOUNDING_MEMBERS = withName(content.foundingMembers);
  const PATRONS = withName(content.patrons);
  const [showAllPatrons, setShowAllPatrons] = useState(false);
  const PATRON_PREVIEW = 12;
  const [showAllFounders, setShowAllFounders] = useState(false);
  const FOUNDER_PREVIEW = 8;
  const visibleFounders = showAllFounders ? FOUNDING_MEMBERS : FOUNDING_MEMBERS.slice(0, FOUNDER_PREVIEW);
  const visiblePatrons = showAllPatrons ? PATRONS : PATRONS.slice(0, PATRON_PREVIEW);
  const GOVERNANCE_PILLARS = [
    {
      num: '01',
      title: '501(c)(3) Public Charity',
      text: `${ORG.legalName} is a registered U.S. non-profit, non-religious, and non-political educational organization (Federal EIN: ${ORG.ein}).`,
    },
    {
      num: '02',
      title: 'Open $0.00 Membership',
      text: content.about.membershipStatement,
    },
    {
      num: '03',
      title: 'Unanimous Board Oversight',
      text: 'Institutional research and academic project grants require clear proposals, defined deliverables, and unanimous approval from all Board members (individuals are not funded directly).',
    },
  ];
  return (
    <ClickSpark className="vy-about-page">
      <ScrollProgressBar />

      {/* 1. Vyoma Blue Editorial Hero */}
      <section className="vy-join-hero" aria-labelledby="about-page-title">
        <AuroraBg light />
        <span className="vy-join-watermark" lang="sa" aria-hidden="true">व्योम</span>

        <div className="container vy-join-hero__inner">
          <nav className="vy-join-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>About Us</span>
          </nav>

          <p className="vy-join-kicker">
            <span className="vy-join-kicker__bar" aria-hidden="true" />
            <ShinyText>Mission · Leadership · Governance</ShinyText>
          </p>

          <SplitText
            text={content.about.heroTitle}
            as="h1"
            id="about-page-title"
            className="vy-join-hero__title"
          />

          <p className="vy-join-hero__lead">{content.about.heroLead}</p>

          <div className="vy-join-hero__actions">
            <Magnet>
              <a href="/our-work" className="vy-btn vy-btn--primary">
                <span>Explore Our Work</span>
                <Icon name="arrow" size={16} />
              </a>
            </Magnet>
            <Magnet>
              <a href="/join-us" className="vy-btn vy-btn--outline">
                <span>Join Our Movement ($0.00)</span>
              </a>
            </Magnet>
          </div>
        </div>
      </section>

      {/* 2. Mission & Vision */}
      <section className="vy-about-mission" id="mission" aria-labelledby="mission-title">
        <div className="container vy-about-mission__grid">
          <BlurReveal delay={40}>
            <TiltedFrame maxTilt={5} className="vy-path-tilt">
              <div className="vy-about-photo">
                <img src={content.about.missionImage || IMAGES.mitTalk.src} alt={IMAGES.mitTalk.alt} loading="lazy" />
                <div className="vy-about-photo__cap">
                  <span>Vyoma USA Outreach</span>
                  <strong>MIT · Leadership Lessons from Indic Texts</strong>
                </div>
              </div>
            </TiltedFrame>
          </BlurReveal>

          <BlurReveal delay={110} className="vy-about-mission__copy">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <ShinyText>Mission &amp; Vision</ShinyText>
            </p>
            <h2 id="mission-title">
              Making 3,500+ years of Sanskrit wisdom <GradientText>accessible to all.</GradientText>
            </h2>
            <p>
              Guided by the vision of <strong>संस्कृतम् · संस्कृतिः · संस्कारः</strong> (Language · Culture · Values),
              Vyoma USA bridges traditional Sanskrit scholarship with contemporary digital education.
            </p>
            <p>
              Working closely with Vyoma Linguistic Labs Foundation and the global <em>Sanskrit From Home</em>{' '}
              ecosystem, we support free online courses, interactive linguistic tools, university discourses, youth
              summer camps, and institutional research.
            </p>
            <div className="vy-about-mission__tags">
              <span>Non-Profit</span>
              <span>Non-Religious</span>
              <span>Non-Political</span>
              <span>Public Charity</span>
            </div>
          </BlurReveal>
        </div>
      </section>

      {/* 3. Leadership — Founding Members & Patrons (hidden when the admin has none) */}
      {(FOUNDING_MEMBERS.length > 0 || PATRONS.length > 0) && (
      <section className="vy-about-leaders" id="leadership" aria-labelledby="leaders-title">
        <div className="container">
          <div className="vy-don-steps__head">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <ShinyText>Stewardship &amp; Leadership</ShinyText>
            </p>
            <h2 id="leaders-title">{FOUNDING_MEMBERS.length > 0 ? 'Founding Members of Vyoma USA' : 'Our Patrons'}</h2>
          </div>

          {FOUNDING_MEMBERS.length > 0 && (
          <div className="vy-leaders-grid">
            {visibleFounders.map((member, idx) => (
              <BlurReveal key={member.id || `${member.name}-${idx}`} delay={Math.min(idx, 7) * 70} className="vy-don-steps__cell">
                <StarBorderCard className="vy-path-star">
                  <SpotlightCard className="vy-leader-card">
                    <div className="vy-leader-card__img">
                      <PersonPhoto src={member.photo} name={member.name} loading="lazy" />
                      <span className="vy-leader-card__role">{member.role}</span>
                    </div>
                    <div className="vy-leader-card__body">
                      <h3>{member.name}</h3>
                      <p>{member.role} · {ORG.shortName}</p>
                    </div>
                  </SpotlightCard>
                </StarBorderCard>
              </BlurReveal>
            ))}
          </div>
          )}
          {FOUNDING_MEMBERS.length > FOUNDER_PREVIEW && (
            <div className="vy-show-more-wrap">
              <button
                type="button"
                className="vy-show-more"
                aria-expanded={showAllFounders}
                onClick={() => setShowAllFounders((v) => !v)}
              >
                {showAllFounders ? 'Show fewer members' : `Show all ${FOUNDING_MEMBERS.length} founding members`}
              </button>
            </div>
          )}

          {PATRONS.length > 0 && (
          <div className="vy-about-patrons">
            {FOUNDING_MEMBERS.length > 0 && (
              <p className="vy-join-kicker">
                <span className="vy-join-kicker__bar" aria-hidden="true" />
                <span>Our Patrons</span>
              </p>
            )}
            <div className="vy-about-patrons__row">
              {visiblePatrons.map((p, idx) => (
                <div className="vy-patron-pill" key={p.id || `${p.name}-${idx}`}>
                  <PersonPhoto src={p.photo} name={p.name} loading="lazy" />
                  <span>{p.name}</span>
                </div>
              ))}
            </div>
            {PATRONS.length > PATRON_PREVIEW && (
              <button
                type="button"
                className="vy-show-more"
                aria-expanded={showAllPatrons}
                onClick={() => setShowAllPatrons((v) => !v)}
              >
                {showAllPatrons ? 'Show fewer patrons' : `Show all ${PATRONS.length} patrons`}
              </button>
            )}
          </div>
          )}
        </div>
      </section>
      )}

      {/* 4. Governance & Transparency */}
      <section className="vy-about-gov" id="governance" aria-labelledby="gov-title">
        <div className="container">
          <div className="vy-don-steps__head">
            <p className="vy-join-kicker">
              <span className="vy-join-kicker__bar" aria-hidden="true" />
              <ShinyText>Governance &amp; Transparency</ShinyText>
            </p>
            <h2 id="gov-title">Accountable, inclusive, and mission-first.</h2>
          </div>

          <div className="vy-don-steps__grid">
            {GOVERNANCE_PILLARS.map((item, idx) => (
              <BlurReveal key={item.num} delay={idx * 90} className="vy-don-steps__cell">
                <SpotlightCard className="vy-don-step-card">
                  <span className="vy-don-step-card__num">{item.num}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Closing CTA */}
      <section className="vy-about-cta" aria-label="Support or join Vyoma USA">
        <div className="container">
          <StarBorderCard className="vy-path-star">
            <div className="vy-contact-card vy-about-cta__banner">
              <FloatingMotes />
              <div>
                <p className="vy-contact-card__kicker">Be Part of Our Story</p>
                <h2>Support or join Vyoma Sanskrit E-Learning Inc.</h2>
                <p>
                  {ORG.legalName} · {ORG.addressLines.join(' ')} · EIN {ORG.ein}
                </p>
              </div>
              <div className="vy-about-cta__actions">
                <Magnet>
                  <a href="/donate" className="vy-btn vy-btn--white">
                    <span>Donate Now</span>
                    <Icon name="arrow" size={15} />
                  </a>
                </Magnet>
                <Magnet>
                  <a href={LINKS.privacyPolicy} target="_blank" rel="noopener noreferrer" className="vy-btn vy-btn--ghost-white">
                    <span>Privacy Policy</span>
                    <Icon name="external" size={14} />
                  </a>
                </Magnet>
              </div>
            </div>
          </StarBorderCard>
        </div>
      </section>
    </ClickSpark>
  );
}

