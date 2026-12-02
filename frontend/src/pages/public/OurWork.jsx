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
import { IMAGES, LINKS as DEFAULT_LINKS } from '../../utils/constants';
import { useSiteContent } from '../../context/SiteContentContext';

const CORE_AREAS = [
  {
    id: 'education',
    num: '01',
    tag: 'E-Learning & Workshops',
    title: 'Sanskrit Education',
    description:
      'Structured self-paced courses, live webinars, 1-on-1 faculty instruction, and in-person workshops welcoming learners of all ages—from beginners to advanced Shastra scholars.',
    image: IMAGES.austinCamp.src,
    imageAlt: IMAGES.austinCamp.alt,
    primaryHref: '/courses',
    primaryLabel: 'Browse 215+ Courses',
    secondaryHref: DEFAULT_LINKS.sanskritFromHome,
    secondaryLabel: 'SanskritFromHome.org',
    secondaryExternal: true,
  },
  {
    id: 'technology',
    num: '02',
    tag: 'Digital Platforms & Apps',
    title: 'Technology & Innovation',
    description:
      'Purpose-built e-learning platforms, mobile learning apps on iOS and Android, interactive Sandhi & grammar tools, multimedia USB/pendrive bundles, and digital games.',
    image: IMAGES.sfhPlatform.src,
    imageAlt: IMAGES.sfhPlatform.alt,
    primaryHref: '/apps',
    primaryLabel: 'Explore Mobile Apps',
    secondaryHref: DEFAULT_LINKS.digitalSanskritGuru,
    secondaryLabel: 'Digital Sanskrit Guru',
    secondaryExternal: true,
  },
  {
    id: 'research',
    num: '03',
    tag: 'Academic Grants & IKS',
    title: 'Research & Knowledge',
    description:
      'Supporting US and non-US institutions on Sanskrit research, Indian Knowledge Systems (IKS), computational linguistic tools, and curated open Sanskrit text repositories.',
    image: IMAGES.mitTalk.src,
    imageAlt: IMAGES.mitTalk.alt,
    primaryHref: DEFAULT_LINKS.whereSanskrit,
    primaryLabel: 'Explore Where Sanskrit',
    primaryExternal: true,
    secondaryHref: DEFAULT_LINKS.vyomaOrg,
    secondaryLabel: 'Vyoma Foundation',
    secondaryExternal: true,
  },
  {
    id: 'outreach',
    num: '04',
    tag: 'USA Tours & Community',
    title: 'Community & Outreach',
    description:
      'University discourses at MIT and UT Austin, corporate leadership sessions at Google Mountain View, children’s Sanskrit summer camps, and vibrant community gatherings.',
    image: IMAGES.googleMountainView.src,
    imageAlt: IMAGES.googleMountainView.alt,
    primaryHref: '/gallery',
    primaryLabel: 'View Photo Gallery',
    secondaryHref: '/testimonials',
    secondaryLabel: 'Learner Testimonials',
  },
];

const FEATURED_PORTALS = [
  {
    num: '01',
    tag: 'E-Learning Platform',
    title: 'Sanskritfromhome',
    urlLabel: 'sanskritfromhome.org',
    href: 'https://www.sanskritfromhome.org/',
    image: IMAGES.sfhPlatform.src,
    description:
      'Live and pre-recorded Sanskrit courses in stotras, grammar (vyakarana), Vedanta, and yoga—accessible to learners of every age and background.',
    secondaryHref: '/courses',
    secondaryLabel: 'Browse 215+ Courses',
    tone: 'sapphire',
  },
  {
    num: '02',
    tag: 'Parent Foundation',
    title: 'Vyoma Linguistic Labs Foundation',
    urlLabel: 'vyoma.org',
    href: 'https://vyoma.org/',
    image: IMAGES.vyomaFoundation.src,
    description:
      'Main foundation portal for Sanskrit e-learning, scholarly research, digital innovations, and global cultural preservation programs.',
    tone: 'porcelain',
  },
];

const ECOSYSTEM_PORTALS = [
  {
    num: '03',
    tag: 'Open Directory',
    title: 'Where Sanskrit',
    urlLabel: 'vyoma.org/where-sanskrit',
    href: 'https://vyoma.org/where-sanskrit/',
    image: IMAGES.vyomaIksCourse.src,
    description:
      'Curated directory of Sanskrit text repositories, dictionaries, computational tools, fonts, and learning resources.',
  },
  {
    num: '04',
    tag: 'Catalog & Media',
    title: 'Digital Sanskrit Guru',
    urlLabel: 'digitalsanskritguru.com',
    href: 'https://digitalsanskritguru.com/product-catalog/',
    image: IMAGES.dsgCatalog.src,
    description:
      'Product catalog for e-learning bundles, USB/pendrive versions, books, and interactive Sanskrit learning games.',
  },
  {
    num: '05',
    tag: 'Mobile Learning',
    title: 'Vyoma Sanskrit E-Learning Inc.',
    urlLabel: 'vyomausa.org · Apps',
    href: 'https://vyomausa.org/?page_id=331',
    image: IMAGES.sfhMobileApp.src,
    secondaryHref: '/apps',
    secondaryLabel: 'View Apps Page',
    description:
      'Official Vyoma Samskrita-Seva mobile apps including Sanskritfromhome on Google Play Store and Apple iOS App Store.',
  },
];

const ACTIVITIES = [
  {
    num: 'I',
    title: 'Modes of Learning',
    summary:
      'Six flexible pathways tailored to every learner—from independent exploration to personalized mentorship.',
    points: [
      'Self-Paced & Self-Focused study with Vyoma tools (e.g., Sandhi tool)',
      'Live Webinars & In-Person Workshops (groups of 10–25 students)',
      'Blended Paths, 1-on-1 Faculty Teaching & Personal Companion',
    ],
  },
  {
    num: 'II',
    title: 'Fundraiser Activities',
    summary:
      'Sustaining free and accessible Sanskrit education through community generosity and transparent stewardship.',
    points: [
      'Actively raising funds via tax-deductible donations through Vyoma USA',
      'One-time gifts, Annual Scheme patronage, Zelle & Employer Matching',
      '100% aligned with our 501(c)(3) non-profit educational mission',
    ],
  },
  {
    num: 'III',
    title: 'Project Activities',
    summary:
      'Supporting institutional research and academic initiatives that advance Sanskrit development and outreach.',
    points: [
      'Funding US and non-US organizations on Sanskrit research & academic projects',
      'Requires formal project proposals with clear objectives and deliverables',
      'Unanimous Board approval required (individuals are not funded directly)',
    ],
  },
];

const ECOSYSTEM_RIBBON = [
  'Sanskritfromhome.org',
  'Vyoma Linguistic Labs',
  'Where Sanskrit',
  'Digital Sanskrit Guru',
  'Vyoma USA Apps',
  '405+ Courses',
  'Indian Knowledge Systems',
];

export default function OurWork() {
  const { content, liveStats } = useSiteContent();
  const LINKS = content.links;
  const ORG = content.org;
  const featuredPortals = content.portals.filter((p) => p.featured);
  const ecosystemPortals = content.portals.filter((p) => !p.featured);
  const ribbonItems = ECOSYSTEM_RIBBON.map((item) => (item === '405+ Courses' ? `${liveStats.coursesText} Courses` : item));

  return (
    <ClickSpark className="noir-test-page lux-work-page">
      <ScrollProgressBar />

      {/* 1. Living Porcelain & Royal-Sapphire Hero */}
      <section className="noir-test-hero" aria-labelledby="our-work-title">
        <AuroraBg light />
        <span className="noir-watermark" lang="sa" aria-hidden="true">कार्यम्</span>
        <div className="container noir-test-hero__inner">
          <nav className="noir-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>Our Work</span>
          </nav>

          <p className="noir-kicker">
            <span className="noir-kicker__line" aria-hidden="true" />
            <ShinyText>Education · Technology · Research · Outreach</ShinyText>
          </p>

          <SplitText
            text="Our Work & Global Ecosystem."
            as="h1"
            id="our-work-title"
            className="noir-test-hero__title"
          />

          <p className="noir-test-hero__lead">
            Vyoma connects timeless Sanskrit scholarship with modern technology—spanning online classrooms, open
            linguistic directories, multimedia study catalogs, mobile apps, research grants, and community outreach.
          </p>

          <div className="noir-metrics">
            <div>
              <strong><CountUpNumber target={4} /></strong>
              <span>Core Focus Areas</span>
            </div>
            <div>
              <strong><CountUpNumber target={5} /></strong>
              <span>Official Portals</span>
            </div>
            <div>
              <strong><CountUpNumber target={liveStats.courses} suffix="+" /></strong>
              <span>Unique Courses</span>
            </div>
            <div>
              <strong><CountUpNumber target={liveStats.users} suffix="+" /></strong>
              <span>Registered Learners</span>
            </div>
          </div>
        </div>
      </section>

      {/* Kinetic Portal Marquee Ribbon */}
      <div className="rb-ribbon-band" aria-hidden="true">
        <MarqueeTrack slow>
          {ribbonItems.map((label) => (
            <span className="rb-ribbon-pill" key={label}>
              <i /> {label}
            </span>
          ))}
        </MarqueeTrack>
      </div>

      {/* 2. Four Core Areas of Work */}
      <section className="lux-work-areas" aria-labelledby="areas-title">
        <div className="container">
          <div className="noir-section-head">
            <div>
              <p className="noir-kicker">
                <span className="noir-kicker__line" aria-hidden="true" />
                <ShinyText>Four Core Areas</ShinyText>
              </p>
              <h2 id="areas-title">
                Creating opportunities through <GradientText>knowledge.</GradientText>
              </h2>
            </div>
          </div>

          <div className="lux-work-areas__grid">
            {CORE_AREAS.map((area, idx) => (
              <BlurReveal key={area.id} delay={idx * 90} className="lux-work-cell">
                <TiltedFrame maxTilt={4} className="lux-work-tilt">
                  <SpotlightCard as="article" id={area.id} className="lux-area-card">
                    <div className="lux-area-card__media">
                      <img src={area.image} alt={area.imageAlt} loading="lazy" />
                      <span className="lux-area-card__num">{area.num}</span>
                      <span className="lux-area-card__tag">{area.tag}</span>
                    </div>
                    <div className="lux-area-card__body">
                      <h3>{area.title}</h3>
                      <p>{area.description}</p>
                      <div className="lux-area-card__actions">
                        <Magnet>
                          <a
                            href={area.primaryHref}
                            className="lux-portal-btn lux-portal-btn--primary"
                            {...(area.primaryExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          >
                            <span>{area.primaryLabel}</span>
                            <Icon name={area.primaryExternal ? 'external' : 'arrow'} size={14} />
                          </a>
                        </Magnet>
                        {area.secondaryHref && (
                          <a
                            href={area.secondaryHref}
                            className="lux-portal-link lux-portal-link--subtle"
                            {...(area.secondaryExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          >
                            <span>{area.secondaryLabel}</span>
                            {area.secondaryExternal && <Icon name="external" size={13} />}
                          </a>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                </TiltedFrame>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. The Five Official Vyoma Portals */}
      <section className="lux-work-portals" aria-labelledby="portals-title">
        <div className="container">
          <div className="noir-section-head">
            <div>
              <p className="noir-kicker">
                <span className="noir-kicker__line" aria-hidden="true" />
                <ShinyText>The Vyoma Digital Ecosystem</ShinyText>
              </p>
              <h2 id="portals-title">Five official portals serving Sanskrit learners worldwide.</h2>
            </div>
          </div>

          <div className="lux-work-featured">
            {featuredPortals.map((portal, idx) => (
              <BlurReveal key={portal.title} delay={idx * 100} className="lux-work-cell">
                <StarBorderCard className="lux-work-star">
                  <SpotlightCard as="article" className={`lux-portal-card lux-portal-card--${portal.tone}`}>
                    <div className="lux-portal-card__media">
                      <img src={portal.image} alt={portal.title} loading="lazy" />
                    </div>
                    <div className="lux-portal-card__content">
                      <div className="lux-portal-card__top">
                        <span className="lux-portal-card__num">{portal.num}</span>
                        <span className="lux-portal-card__tag">{portal.tag}</span>
                      </div>
                      <h3>{portal.title}</h3>
                      <p className="lux-portal-card__url">{portal.urlLabel}</p>
                      <p className="lux-portal-card__desc">{portal.description}</p>
                      <div className="lux-portal-card__actions">
                        <Magnet>
                          <a
                            href={portal.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="lux-portal-btn lux-portal-btn--primary"
                          >
                            <span>Visit Portal</span>
                            <Icon name="external" size={14} />
                          </a>
                        </Magnet>
                        {portal.secondaryHref && (
                          <a href={portal.secondaryHref} className="lux-portal-btn lux-portal-btn--ghost">
                            <span>{portal.secondaryLabel}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                </StarBorderCard>
              </BlurReveal>
            ))}
          </div>

          <div className="lux-work-grid">
            {ecosystemPortals.map((portal, idx) => (
              <BlurReveal key={portal.title} delay={idx * 90} className="lux-work-cell">
                <SpotlightCard as="article" className="lux-portal-card lux-portal-card--clean">
                  <div className="lux-portal-card__media lux-portal-card__media--sm">
                    <img src={portal.image} alt={portal.title} loading="lazy" />
                  </div>
                  <div className="lux-portal-card__content">
                    <div className="lux-portal-card__top">
                      <span className="lux-portal-card__num">{portal.num}</span>
                      <span className="lux-portal-card__tag">{portal.tag}</span>
                    </div>
                    <h3>{portal.title}</h3>
                    <p className="lux-portal-card__url">{portal.urlLabel}</p>
                    <p className="lux-portal-card__desc">{portal.description}</p>
                    <div className="lux-portal-card__actions">
                      <a
                        href={portal.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lux-portal-link"
                      >
                        <span>Explore Resource</span>
                        <Icon name="external" size={14} />
                      </a>
                      {portal.secondaryHref && (
                        <a href={portal.secondaryHref} className="lux-portal-link lux-portal-link--subtle">
                          <span>{portal.secondaryLabel} →</span>
                        </a>
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. E-Learning, Fundraiser & Project Activities */}
      <section className="lux-work-pillars" aria-labelledby="pillars-title">
        <div className="container">
          <div className="noir-section-head noir-section-head--center">
            <p className="noir-kicker">
              <span className="noir-kicker__line" aria-hidden="true" />
              <ShinyText>Vyoma USA · E-Learning Activities</ShinyText>
            </p>
            <h2 id="pillars-title">How we teach, sustain, and advance Sanskrit education.</h2>
          </div>

          <div className="lux-work-grid">
            {ACTIVITIES.map((act, idx) => (
              <BlurReveal key={act.title} delay={idx * 90} className="lux-work-cell">
                <SpotlightCard as="article" className="lux-pillar-card">
                  <span className="lux-pillar-card__num">{act.num}</span>
                  <h3>{act.title}</h3>
                  <p className="lux-pillar-card__summary">{act.summary}</p>
                  <ul>
                    {act.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Royal-Sapphire Closing CTA */}
      <section className="noir-closing" aria-label="Support Vyoma USA">
        <div className="container">
          <StarBorderCard className="lux-work-star">
            <div className="noir-closing__card">
              <FloatingMotes />
              <div className="noir-closing__copy">
                <p className="noir-kicker noir-kicker--gold">
                  <span className="noir-kicker__line" aria-hidden="true" />
                  <ShinyText>Support Accessible Sanskrit Learning</ShinyText>
                </p>
                <h2>Partner with Vyoma to keep knowledge open to all.</h2>
                <p>
                  {ORG.legalName} · 501(c)(3) Public Charity · EIN {ORG.ein}
                </p>
              </div>
              <div className="noir-closing__actions">
                <Magnet>
                  <a href={LINKS.donate} target="_blank" rel="noopener noreferrer" className="noir-gold-btn">
                    <span>Donate Now</span>
                    <Icon name="external" size={14} />
                  </a>
                </Magnet>
                <Magnet>
                  <a href="/courses" className="noir-outline-btn">
                    <span>Explore Courses</span>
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
