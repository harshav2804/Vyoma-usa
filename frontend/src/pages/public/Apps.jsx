import Icon from '../../components/common/Icon';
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
import { IMAGES, LINKS as DEFAULT_LINKS, mongoMedia } from '../../utils/constants';
import { useSiteContent } from '../../context/SiteContentContext';

const OFFICIAL_APPS = [
  {
    sl: 1,
    name: 'Sanskritfromhome',
    displayName: 'Sanskrit From Home',
    tagline: 'Vyoma’s Official Mobile Gurukulam',
    description:
      'Carry 405+ structured Sanskrit courses, live webinars, audio lessons, chanting practice, and self-paced study paths wherever you go—beautifully synced across iOS, Android, and Web.',
    googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.edmingle.vyoma&hl=en&gl=US',
    googlePlayBadge: mongoMedia('6b0e51f6bd291c5db1e259ad'),
    appStoreUrl: 'https://apps.apple.com/in/app/sanskrit-from-home/id6446798898',
    appStoreBadge: mongoMedia('6b0e51f6bd291c5db1e259b0'),
  },
];

const ECOSYSTEM_SUITES = [
  {
    num: '01',
    eyebrow: 'Android · Google Play',
    title: 'Vyoma Labs on Google Play',
    description:
      'Browse the complete suite of Vyoma Sanskrit learning, chanting, stotra, and linguistic apps published for Android phones and tablets.',
    href: DEFAULT_LINKS.googlePlay,
    cta: 'Open Google Play Store',
    tone: 'obsidian',
  },
  {
    num: '02',
    eyebrow: 'iOS · Apple App Store',
    title: 'Vyoma on the App Store',
    description:
      'Discover all official iOS applications crafted by Vyoma Linguistic Labs Foundation for iPhone and iPad learners worldwide.',
    href: DEFAULT_LINKS.appStore,
    cta: 'Open Apple App Store',
    tone: 'ivory',
  },
  {
    num: '03',
    eyebrow: 'Desktop & Browser',
    title: 'SanskritFromHome.org Portal',
    description:
      'Experience the full desktop classroom with structured learning paths, interactive assessments, downloadable manuals, and live webinars.',
    href: DEFAULT_LINKS.sanskritFromHome,
    cta: 'Launch Web Portal',
    tone: 'pearl',
  },
];

export default function Apps() {
  const { content, liveStats } = useSiteContent();
  const OFFICIAL_APPS_LIVE = content.apps;
  const LINKS = content.links;
  const ORG = content.org;
  const flagship = OFFICIAL_APPS_LIVE[0] || OFFICIAL_APPS[0];
  const suites = [
    { ...ECOSYSTEM_SUITES[0], href: LINKS.googlePlay },
    { ...ECOSYSTEM_SUITES[1], href: LINKS.appStore },
    { ...ECOSYSTEM_SUITES[2], href: LINKS.sanskritFromHome },
  ];

  return (
    <ClickSpark className="noir-apps-page">
      <ScrollProgressBar />

      {/* 1. Living Royal-Sapphire Hardware Launch Hero */}
      <section className="noir-apps-hero" aria-labelledby="apps-title">
        <AuroraBg />
        <FloatingMotes />
        <span className="noir-watermark noir-watermark--dark" lang="sa" aria-hidden="true">संस्कृत-सेवा</span>
        <div className="noir-apps-hero__glow" aria-hidden="true" />

        <div className="container noir-apps-hero__grid">
          <div className="noir-apps-hero__copy">
            <nav className="noir-crumb noir-crumb--dark" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <span aria-hidden="true">/</span>
              <span>Apps</span>
            </nav>

            <p className="noir-kicker noir-kicker--gold">
              <span className="noir-kicker__line" aria-hidden="true" />
              <ShinyText>Vyoma Samskrita-Seva Apps</ShinyText>
            </p>

            <SplitText
              text="Sanskrit, in the palm of your hand."
              as="h1"
              id="apps-title"
              className="noir-apps-hero__title"
            />

            <p className="noir-apps-hero__lead">{flagship.description}</p>

            <div className="noir-apps-hero__stores">
              <Magnet>
                <a
                  href={flagship.googlePlayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="noir-store-pill"
                >
                  <img src={flagship.googlePlayBadge} alt="Get Sanskritfromhome on Google Play" />
                </a>
              </Magnet>
              <Magnet>
                <a
                  href={flagship.appStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="noir-store-pill"
                >
                  <img src={flagship.appStoreBadge} alt="Download Sanskritfromhome on the App Store" />
                </a>
              </Magnet>
            </div>

            <div className="noir-apps-hero__specs">
              <div>
                <strong>Android &amp; iOS</strong>
                <span>Official Release</span>
              </div>
              <div>
                <strong><CountUpNumber target={liveStats.courses} suffix="+" /></strong>
                <span>Courses Ready</span>
              </div>
              <div>
                <strong><CountUpNumber target={liveStats.users} suffix="+" /></strong>
                <span>Active Learners</span>
              </div>
            </div>
          </div>

          {/* Floating 3D Sapphire-Glass Device Showcase */}
          <div className="noir-apps-hero__device">
            <TiltedFrame className="noir-device-tilt rb-float" maxTilt={8}>
              <StarBorderCard className="noir-device-star">
                <div className="noir-device">
                  <div className="noir-device__bezel">
                    <div className="noir-device__notch" aria-hidden="true" />
                    <div className="noir-device__screen">
                      <div className="noir-device__topbar">
                        <span className="noir-device__brand">Sanskrit From Home</span>
                        <span className="noir-device__live">Official App</span>
                      </div>
                      <img
                        src={flagship.artwork || IMAGES.sfhPlatform.src}
                        alt={flagship.displayName}
                        className="noir-device__art"
                      />
                      <div className="noir-device__footer">
                        <div>
                          <small>FLAGSHIP · SL. NO 01</small>
                          <strong>Sanskritfromhome</strong>
                        </div>
                        <span className="noir-device__platforms">iOS · Android</span>
                      </div>
                    </div>
                  </div>
                </div>
              </StarBorderCard>
            </TiltedFrame>
          </div>
        </div>
      </section>

      {/* 2. Interactive Bento Showcase */}
      <section className="noir-bento-sec" aria-labelledby="bento-title">
        <div className="container">
          <div className="noir-section-head">
            <div>
              <p className="noir-kicker">
                <span className="noir-kicker__line" aria-hidden="true" />
                <ShinyText>Crafted for Modern Learners</ShinyText>
              </p>
              <h2 id="bento-title">
                An Online Gurukulam designed for <GradientText>effortless daily study.</GradientText>
              </h2>
            </div>
          </div>

          <div className="noir-bento">
            <BlurReveal delay={0} className="noir-bento__cell noir-bento__cell--dark">
              <SpotlightCard className="noir-bento-card noir-bento-card--obsidian">
                <span className="noir-bento-card__num">01</span>
                <h3>{liveStats.coursesText} Structured Sanskrit Courses</h3>
                <p>
                  Study Vyakarana, Bhagavad Gita, Stotras, Vedanta, Yoga, Ganita, and Indian Knowledge Systems at your
                  own rhythm—guided by {liveStats.teachersText} dedicated scholars.
                </p>
                <div className="noir-bento-card__tags">
                  <span>Self-Paced</span>
                  <span>Live Webinars</span>
                  <span>All Levels</span>
                </div>
              </SpotlightCard>
            </BlurReveal>

            <BlurReveal delay={100} className="noir-bento__cell">
              <SpotlightCard className="noir-bento-card noir-bento-card--gold">
                <span className="noir-bento-card__num">02</span>
                <h3>Listen &amp; Chant Anywhere</h3>
                <p>
                  High-clarity audio lessons and pronunciation guidance built for daily listening, reflection, and
                  memorization on the move.
                </p>
              </SpotlightCard>
            </BlurReveal>

            <BlurReveal delay={200} className="noir-bento__cell">
              <SpotlightCard className="noir-bento-card noir-bento-card--ivory">
                <span className="noir-bento-card__num">03</span>
                <h3>Synced Across Every Device</h3>
                <p>
                  Start a lecture on your laptop at sanskritfromhome.org and continue seamlessly on your iPhone, iPad,
                  or Android device.
                </p>
              </SpotlightCard>
            </BlurReveal>
          </div>
        </div>
      </section>

      {/* 3. Official Apps Directory Table */}
      <section className="noir-dir-sec" aria-labelledby="apps-directory-title">
        <div className="container">
          <div className="noir-section-head noir-section-head--center">
            <p className="noir-kicker">
              <span className="noir-kicker__line" aria-hidden="true" />
              <ShinyText>Official Vyoma USA Directory</ShinyText>
            </p>
            <h2 id="apps-directory-title">List of Apps available on Google Play Store and iOS / App Store</h2>
          </div>

          <BlurReveal delay={80}>
            <StarBorderCard className="lux-work-star">
              <div className="noir-table-shell">
                <table className="noir-table">
                  <thead>
                    <tr>
                      <th scope="col">Sl. No</th>
                      <th scope="col">App Name</th>
                      <th scope="col">Google Play Store</th>
                      <th scope="col">iOS / App Store</th>
                    </tr>
                  </thead>
                  <tbody>
                    {OFFICIAL_APPS_LIVE.map((app) => (
                      <tr key={app.sl}>
                        <td data-label="Sl. No">
                          <span className="noir-table__sl">{String(app.sl).padStart(2, '0')}</span>
                        </td>
                        <td data-label="App Name">
                          <div className="noir-table__app">
                            <strong>{app.name}</strong>
                            <span>{app.tagline}</span>
                          </div>
                        </td>
                        <td data-label="Google Play Store">
                          <a
                            href={app.googlePlayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="noir-table__badge"
                          >
                            <img src={app.googlePlayBadge} alt="Google Play Store" />
                          </a>
                        </td>
                        <td data-label="iOS / App Store">
                          <a
                            href={app.appStoreUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="noir-table__badge"
                          >
                            <img src={app.appStoreBadge} alt="iOS App Store" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </StarBorderCard>
          </BlurReveal>
        </div>
      </section>

      {/* 4. Developer Suites & Web Portals Triptych */}
      <section className="noir-suites-sec" aria-labelledby="suites-title">
        <div className="container">
          <div className="noir-section-head noir-section-head--center">
            <p className="noir-kicker">
              <span className="noir-kicker__line" aria-hidden="true" />
              <ShinyText>Complete Digital Ecosystem</ShinyText>
            </p>
            <h2 id="suites-title">Explore all Vyoma developer stores &amp; portals.</h2>
          </div>

          <div className="noir-suites__grid">
            {suites.map((suite, idx) => (
              <BlurReveal key={suite.title} delay={idx * 90} className="noir-suites__cell">
                <SpotlightCard as="article" className={`noir-suite-card noir-suite-card--${suite.tone}`}>
                  <div className="noir-suite-card__top">
                    <span className="noir-suite-card__num">{suite.num}</span>
                    <span className="noir-suite-card__eyebrow">{suite.eyebrow}</span>
                  </div>
                  <h3>{suite.title}</h3>
                  <p>{suite.description}</p>
                  <a
                    href={suite.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="noir-suite-card__link"
                  >
                    <span>{suite.cta}</span>
                    <Icon name="external" size={14} />
                  </a>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Royal-Sapphire Closing Invitation */}
      <section className="noir-closing" aria-label="Support Vyoma digital tools">
        <div className="container">
          <StarBorderCard className="lux-work-star">
            <div className="noir-closing__card">
              <FloatingMotes />
              <div className="noir-closing__copy">
                <p className="noir-kicker noir-kicker--gold">
                  <span className="noir-kicker__line" aria-hidden="true" />
                  <ShinyText>Sustain Free Sanskrit Technology</ShinyText>
                </p>
                <h2>Help keep Vyoma’s apps &amp; courses open to every learner.</h2>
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
                    <span>View 215+ Courses</span>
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
