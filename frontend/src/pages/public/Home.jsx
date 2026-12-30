import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '../../components/common/Button';
import Icon from '../../components/common/Icon';
import Hero from '../../components/public/Hero';
import HomeEventsShowcase from '../../components/public/HomeEventsShowcase';
import SmartImage from '../../components/common/SmartImage';
import PersonPhoto from '../../components/common/PersonPhoto';
import { withName } from '../../utils/contentGuards';
import {
  BlurReveal,
  CountUpNumber,
  FloatingMotes,
  MarqueeTrack,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
  StarBorderCard,
  TiltedFrame,
} from '../../components/common/MotionBits';
import {
  IMAGES,
  LEARNING_MODES,
  LINKS,
} from '../../utils/constants';
import { useSiteContent } from '../../context/SiteContentContext';
import { withLiveCounts } from '../../utils/liveCounts';

const WORK = [
  {
    num: '01',
    tag: 'E-Learning & Workshops',
    title: 'Sanskrit education',
    text: 'Structured self-paced courses, live webinars, and in-person workshops welcoming learners at every stage of their Sanskrit journey.',
    href: '/courses',
    image: IMAGES.austinCamp,
  },
  {
    num: '02',
    tag: 'Digital Platforms',
    title: 'Technology & innovation',
    text: 'Purpose-built e-learning tools, mobile apps, and interactive study platforms connecting teachers and learners across the globe.',
    href: '/apps',
    image: IMAGES.onlineGurukulam,
  },
  {
    num: '03',
    tag: 'Academic Grants',
    title: 'Research & scholarship',
    text: 'Supporting academic research, Indian Knowledge Systems (IKS), and institutional projects advancing Sanskrit scholarship.',
    href: '/our-work',
    image: IMAGES.mitTalk,
  },
  {
    num: '04',
    tag: 'USA Tours & Talks',
    title: 'Community & outreach',
    text: 'University lectures, corporate leadership discourses, and family camps bringing timeless Sanskrit wisdom to communities across America.',
    href: '/gallery',
    image: IMAGES.googleMountainView,
  },
];

const INITIATIVES = [
  {
    num: '01',
    title: 'Sanskrit From Home',
    text: 'Explore {courses} structured online Sanskrit courses, guided paths, and live interactive sessions through Vyoma Saṃskṛta-Pāṭhaśālā.',
    href: LINKS.sanskritFromHome,
    external: true,
    image: IMAGES.sfhPlatform,
    domain: 'sanskritfromhome.org',
    badge: 'Flagship E-Learning Portal',
  },
  {
    num: '02',
    title: 'Digital Sanskrit Guru',
    text: 'Discover interactive digital tools, e-learning bundles, books, games, and study companions crafted for self-paced Sanskrit mastery.',
    href: LINKS.digitalSanskritGuru,
    external: true,
    image: IMAGES.vyomaProducts,
    domain: 'digitalsanskritguru.com',
    badge: 'Catalog & Study Tools',
  },
  {
    num: '03',
    title: 'Indian Knowledge Systems & Outreach',
    text: 'University talks at MIT, UT Austin, and Google Mountain View, alongside community workshops and institutional research grants.',
    href: '/our-work',
    image: IMAGES.powerOfSanskrit,
    domain: 'Vyoma USA · Our Work',
    badge: 'USA & Global Programs',
  },
];

const TOUR_GALLERY = [
  { image: IMAGES.mitTalk, title: 'Leadership Lessons from Indic Texts', place: 'MIT · Cambridge, MA' },
  { image: IMAGES.googleMountainView, title: 'Leadership Lessons on Rāmāyaṇa', place: 'Google · Mountain View, CA' },
  { image: IMAGES.utAustin, title: 'Management Lessons from Sundarakāṇḍa', place: 'University of Texas · Austin, TX' },
  { image: IMAGES.austinCamp, title: 'Children’s Sanskrit Summer Camp', place: 'Austin · Round Rock, TX' },
  { image: IMAGES.chinmayaAndover, title: 'Nine Gems from Sundarakāṇḍa', place: 'Chinmaya Mission · Andover, MA' },
  { image: IMAGES.mitAudience, title: 'Scholars & Seekers Gathering', place: 'MIT · USA Tour 2024' },
];

const COMMUNITY_LINKS = [
  {
    eyebrow: 'Learner Voices',
    title: 'Testimonials & Why Sanskrit',
    text: 'Hear from students, families, and scholars across America on how Sanskrit enriches thought and daily life.',
    href: '/testimonials',
    image: IMAGES.utAustin,
  },
  {
    eyebrow: 'Community Gallery',
    title: 'Moments from USA Tour 2024',
    text: 'Browse photographs and highlights from Vyoma’s educational sessions at MIT, Google, UT Austin, and community centers.',
    href: '/gallery',
    image: IMAGES.chinmayaAndover,
  },
  {
    eyebrow: 'Official Catalog',
    title: 'Explore {courses} Sanskrit Courses',
    text: 'Search and filter free Sanskrit courses across Vyākaraṇa, Vedānta, Yoga, and Stotras.',
    href: '/courses',
    image: IMAGES.vyomaIksCourse,
  },
];

function LuxHeading({ eyebrow, title, text, id, light = false, center = false }) {
  return (
    <BlurReveal className={`lux-head${light ? ' lux-head--light' : ''}${center ? ' lux-head--center' : ''}`}>
      <p className="lux-head__eyebrow">
        <span className="lux-head__dot" aria-hidden="true" />
        <ShinyText>{eyebrow}</ShinyText>
      </p>
      <SplitText text={title} as="h2" id={id} />
      {text && <p className="lux-head__text">{text}</p>}
    </BlurReveal>
  );
}

function About() {
  const { content } = useSiteContent();
  const ORG = content.org;
  const ABOUT = content.about || {};
  const missionImg = ABOUT.missionImage
    ? { src: ABOUT.missionImage, alt: IMAGES.mitTalk.alt, credit: IMAGES.mitTalk.credit }
    : IMAGES.mitTalk;
  const highlights = [
    { icon: 'book', title: 'Educational mission', desc: 'Non-profit, non-religious, non-political Sanskrit education for all.' },
    { icon: 'layers', title: 'Technology-enabled learning', desc: 'E-learning platforms, interactive tools, and live global classrooms.' },
    { icon: 'globe', title: 'Global Sanskrit community', desc: 'Connecting teachers, scholars, and seekers across the U.S., India, and beyond.' },
  ];

  return (
    <section className="lux-about section" id="about" aria-labelledby="about-title">
      <div className="container lux-about__grid">
        <BlurReveal className="lux-about__visual">
          <TiltedFrame className="lux-about__tilt" maxTilt={5}>
            <div className="lux-about__main-photo">
              <SmartImage image={missionImg} sizes="(min-width: 960px) 46vw, 100vw" />
              <div className="lux-about__photo-caption">
                <span>Vyoma USA Tour 2024</span>
                <strong>MIT · Leadership Lessons from Indic Texts</strong>
              </div>
            </div>
          </TiltedFrame>

          <div className="lux-about__inset-photo">
            <SmartImage image={IMAGES.austinCamp} sizes="260px" />
          </div>

          <div className="lux-about__seal">
            <span className="lux-about__seal-num">3,500+</span>
            <span className="lux-about__seal-label">Years of living Sanskrit heritage</span>
          </div>
        </BlurReveal>

        <div className="lux-about__copy">
          <LuxHeading
            eyebrow="About Vyoma USA"
            id="about-title"
            title={ABOUT.homeTitle || 'Rooted in Sanskrit heritage, built for every learner.'}
          />
          <BlurReveal delay={90}>
            <p className="lux-about__lead">
              {ABOUT.heroLead ||
                `${ORG.legalName} is a U.S. 501(c)(3) non-profit, non-religious, and non-political educational organization dedicated to teaching Sanskrit to the public at large through e-learning tools and in-person teaching.`}
            </p>
            <p className="lux-about__body">
              We connect learners, teachers, and scholars worldwide—carrying forward an ancient language tradition with
              modern digital access, academic rigor, and free, open community membership.
            </p>
          </BlurReveal>

          <div className="lux-about__pillars">
            {highlights.map((item, idx) => (
              <BlurReveal key={item.title} delay={140 + idx * 70}>
                <SpotlightCard className="lux-about__pillar">
                  <span className="lux-about__pillar-icon">
                    <Icon name={item.icon} size={20} />
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.desc}</p>
                  </div>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>

          <BlurReveal delay={320} className="lux-about__cta">
            <Button href="/our-work" variant="primary" size="md" icon="arrow" className="lux-pill-btn">
              Explore our work
            </Button>
            <span className="lux-about__meta">Education across generations · EIN {ORG.ein}</span>
          </BlurReveal>
        </div>
      </div>
    </section>
  );
}

function AreasOfWork() {
  return (
    <section className="lux-work section" id="work" aria-labelledby="work-title">
      <div className="container">
        <div className="lux-topline">
          <LuxHeading
            eyebrow="Our areas of work"
            id="work-title"
            title="Four pillars advancing Sanskrit worldwide."
            text="Sanskrit education is the starting point. Technology, research, and community outreach open new ways to carry it forward."
          />
          <BlurReveal delay={100}>
            <a className="lux-link" href="/our-work">
              <span>Explore all our work</span>
              <Icon name="arrow" size={18} />
            </a>
          </BlurReveal>
        </div>

        <div className="lux-work__grid">
          {WORK.map((item, idx) => (
            <BlurReveal key={item.title} delay={idx * 80}>
              <SpotlightCard as="a" href={item.href} className="lux-work-card">
                <div className="lux-work-card__media">
                  <SmartImage image={item.image} sizes="(min-width: 960px) 25vw, 100vw" />
                  <span className="lux-work-card__num">{item.num}</span>
                  <span className="lux-work-card__tag">{item.tag}</span>
                </div>
                <div className="lux-work-card__body">
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <span className="lux-work-card__cta">
                    Explore the work <Icon name="arrow" size={16} />
                  </span>
                </div>
              </SpotlightCard>
            </BlurReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Initiatives() {
  const { liveStats } = useSiteContent();
  return (
    <section className="lux-init section" id="initiatives" aria-labelledby="initiatives-title">
      <div className="lux-aurora" aria-hidden="true">
        <span className="lux-aurora__orb lux-aurora__orb--1" />
        <span className="lux-aurora__orb lux-aurora__orb--2" />
      </div>

      <div className="container">
        <div className="lux-topline">
          <LuxHeading
            eyebrow="Featured initiatives"
            id="initiatives-title"
            title="Learning platforms built for every seeker."
            text="Flagship digital learning platforms, interactive study tools, and community programs across the Vyoma ecosystem."
            light
          />
          <BlurReveal delay={100}>
            <Button href={LINKS.sanskritFromHome} variant="light" size="md" external className="lux-pill-btn">
              Visit Sanskrit From Home
            </Button>
          </BlurReveal>
        </div>

        <div className="lux-init__grid">
          {INITIATIVES.map((item, idx) => (
            <BlurReveal key={item.title} delay={idx * 90}>
              <SpotlightCard
                as="a"
                href={item.href}
                className="lux-init-card"
                {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                <div className="lux-init-card__media">
                  <SmartImage image={item.image} sizes="(min-width: 960px) 33vw, 100vw" />
                  <span className="lux-init-card__badge">{item.badge}</span>
                </div>
                <div className="lux-init-card__body">
                  <div className="lux-init-card__top">
                    <span className="lux-init-card__domain">{item.domain}</span>
                    <span className="lux-init-card__num">{item.num}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{withLiveCounts(item.text, liveStats)}</p>
                  <span className="lux-init-card__cta">
                    Explore platform <Icon name={item.external ? 'external' : 'arrow'} size={16} />
                  </span>
                </div>
              </SpotlightCard>
            </BlurReveal>
          ))}
        </div>
      </div>

      {/* Moving Learning Modes Marquee Strip */}
      <div className="lux-modes-ribbon" aria-label="Six modes of Sanskrit learning at Vyoma">
        <MarqueeTrack slow>
          {LEARNING_MODES.map((m) => (
            <div className="lux-mode-chip" key={m.title}>
              <span className="lux-mode-chip__deva" lang="sa">{m.num}</span>
              <span className="lux-mode-chip__title">{m.title}</span>
              <span className="lux-mode-chip__sep" aria-hidden="true">✦</span>
            </div>
          ))}
        </MarqueeTrack>
      </div>
    </section>
  );
}

function Impact() {
  const { content } = useSiteContent();
  const impactCards = [
    ...content.stats,
    { value: 3500, suffix: '+', label: 'Years of Heritage', icon: 'award' },
  ];

  return (
    <section className="lux-impact section" id="impact" aria-labelledby="impact-title">
      <div className="container">
        <div className="lux-impact__shell">
          <div className="lux-impact__intro">
            <LuxHeading
              eyebrow="Our impact"
              id="impact-title"
              title="A living tradition reaching every corner of the globe."
              text="A growing global learning community connected by shared curiosity, dedicated faculty, and open access to Sanskrit."
            />
            <BlurReveal delay={140} className="lux-impact__actions">
              <a className="lux-link" href="/testimonials">
                <span>Read learner testimonials</span>
                <Icon name="arrow" size={18} />
              </a>
            </BlurReveal>
            <p className="lux-impact__note">
              Figures reflect Vyoma’s broader learning ecosystem, not Vyoma USA alone.
            </p>
          </div>

          <div className="lux-impact__cards" aria-label="Verified indicators from Vyoma’s broader learning ecosystem">
            {impactCards.map((stat, idx) => (
              <BlurReveal key={stat.label} delay={idx * 90}>
                <SpotlightCard className="lux-stat-card">
                  <span className="lux-stat-card__icon">
                    <Icon name={stat.icon} size={22} />
                  </span>
                  <p className="lux-stat-card__val">
                    <CountUpNumber target={stat.value} suffix={stat.suffix} />
                  </p>
                  <p className="lux-stat-card__label">{stat.label}</p>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Community() {
  const { content, liveStats } = useSiteContent();
  const tourPhotos = (content.gallery && content.gallery.length > 0
    ? content.gallery.slice(0, 8).map((p) => ({
        id: p.id || p.src,
        image: { src: p.src, alt: `${p.title} — ${p.place}` },
        title: p.title,
        place: p.place,
      }))
    : TOUR_GALLERY.map((p) => ({ id: p.title, ...p })));

  return (
    <section className="lux-community section" id="community" aria-labelledby="community-title">
      <div className="container">
        <div className="lux-topline">
          <LuxHeading
            eyebrow="News & community"
            id="community-title"
            title="Updates from the Vyoma community."
            text="Highlights from our USA Tours, university talks, family camps, and community gatherings."
          />
          <BlurReveal delay={100}>
            <a className="lux-link" href="/gallery">
              <span>Explore full gallery</span>
              <Icon name="arrow" size={18} />
            </a>
          </BlurReveal>
        </div>

        <div className="lux-community__grid">
          {COMMUNITY_LINKS.map((item, idx) => (
            <BlurReveal key={item.title} delay={idx * 90}>
              <SpotlightCard as="a" href={item.href} className="lux-comm-card">
                <div className="lux-comm-card__media">
                  <SmartImage image={item.image} sizes="(min-width: 960px) 33vw, 100vw" />
                </div>
                <div className="lux-comm-card__body">
                  <span className="lux-comm-card__eyebrow">{item.eyebrow}</span>
                  <h3>{withLiveCounts(item.title, liveStats)}</h3>
                  <p>{item.text}</p>
                  <span className="lux-comm-card__cta">
                    Explore <Icon name="arrow" size={16} />
                  </span>
                </div>
              </SpotlightCard>
            </BlurReveal>
          ))}
        </div>
      </div>

      {/* Moving Real Vyoma USA Tour Photo Strip (live from MongoDB Atlas Gallery) */}
      <div className="lux-tour-strip" aria-label="Vyoma USA Tour photo highlights">
        <MarqueeTrack slow>
          {tourPhotos.map((photo) => (
            <figure className="lux-tour-tile" key={photo.id}>
              <SmartImage image={photo.image} sizes="360px" />
              <figcaption>
                <strong>{photo.title}</strong>
                <span>{photo.place}</span>
              </figcaption>
            </figure>
          ))}
        </MarqueeTrack>
      </div>
    </section>
  );
}

/* Searchable list of every patron / supporter. Rendered on <body> so no section can clip it. */
function PeopleDirectory({ title, people, onClose }) {
  const [search, setSearch] = useState('');
  const closeRef = useRef(null);
  const q = search.trim().toLowerCase();
  const shown = q ? people.filter((p) => String(p.name).toLowerCase().includes(q)) : people;

  useEffect(() => {
    const opener = document.activeElement;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  return createPortal(
    <div className="lux-dir-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="lux-dir-modal" onClick={(e) => e.stopPropagation()}>
        <div className="lux-dir-modal__head">
          <div>
            <h3>
              {title} ({people.length})
            </h3>
            <p>Honoring every generous contributor sustaining Vyoma USA.</p>
          </div>
          <button type="button" ref={closeRef} className="lux-dir-modal__close" onClick={onClose} aria-label="Close list">
            ×
          </button>
        </div>
        <div className="lux-dir-modal__search">
          <input
            type="search"
            placeholder="Search by name…"
            aria-label="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="lux-dir-modal__grid">
          {shown.map((p, idx) => (
            <div className="lux-dir-person" key={p.id || `${p.name}-${idx}`}>
              <PersonPhoto src={p.photo} name={p.name} width={64} height={64} loading="lazy" decoding="async" />
              <strong>{p.name}</strong>
            </div>
          ))}
          {shown.length === 0 && <p className="lux-dir-empty">No one found with that name.</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}

function useIsSmallScreen() {
  const query = '(max-width: 900px)';
  const [isSmall, setIsSmall] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setIsSmall(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isSmall;
}

function PatronsAndSupporters() {
  const { content } = useSiteContent();
  const PATRONS = withName(content.patrons);
  const SUPPORTERS = withName(content.supporters);
  const patronTrackRef = useRef(null);
  const [directoryModal, setDirectoryModal] = useState(null); // null | 'patrons' | 'supporters'
  const closeDirectory = useCallback(() => setDirectoryModal(null), []);
  const isSmall = useIsSmallScreen();

  // The section keeps the same height however many supporters are added:
  //   phone / tablet, 4+  → rows gliding slowly from right to left (one row for 4-7 people, else two)
  //   desktop, 10+ people → two scrolling rows
  //   fewer               → a simple centred list
  // Only the first SUPPORTER_PREVIEW are drawn here; "View all" opens the full searchable list.
  const SUPPORTER_PREVIEW = 30;
  const supporterLayout =
    isSmall && SUPPORTERS.length >= 4 ? 'glide' : !isSmall && SUPPORTERS.length >= 10 ? 'marquee' : 'static';
  const previewSupporters = SUPPORTERS.slice(0, SUPPORTER_PREVIEW);
  const half = Math.ceil(previewSupporters.length / 2);
  const rowOne = previewSupporters.slice(0, half);
  const rowTwo = previewSupporters.slice(half);
  const glideRows = previewSupporters.length < 8 ? [previewSupporters] : [rowOne, rowTwo];

  const slidePatrons = (dir) => {
    const el = patronTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 4) return;
    const card = el.querySelector('.lux-patron-slide');
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;
    const step = (card ? card.getBoundingClientRect().width + 18 : 220) * (isMobile ? 1 : 2);
    const current = el.scrollLeft;

    if (dir > 0) {
      if (current >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollTo({ left: Math.min(maxScroll, current + step), behavior: 'smooth' });
      }
    } else if (current <= 8) {
      el.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      el.scrollTo({ left: Math.max(0, current - step), behavior: 'smooth' });
    }
  };

  if (PATRONS.length === 0 && SUPPORTERS.length === 0) return null;

  const renderSupporter = (person, idx, row = 'r1') => (
    <SpotlightCard className="lux-supporter-card" key={person.id || `${person.name}-${row}-${idx}`}>
      <div className="lux-supporter-card__img">
        <PersonPhoto src={person.photo} name={person.name} width={72} height={72} loading="lazy" decoding="async" />
      </div>
      <div className="lux-supporter-card__info">
        <span className="lux-supporter-card__tag">Supporter</span>
        <h3>{person.name}</h3>
      </div>
    </SpotlightCard>
  );

  return (
    <section className="lux-honor section" id="patrons" aria-labelledby={PATRONS.length ? 'patrons-title' : 'supporters-title'}>
      {PATRONS.length > 0 && (
      <div className="container">
        <LuxHeading
          eyebrow="Pillars of Philanthropy"
          id="patrons-title"
          title="Our Patrons"
          text="Generous visionaries whose enduring patronage empowers Vyoma USA to carry Sanskrit education to learners everywhere."
          center
        />

        {/* Compact Single-Row Horizontal Patrons Slider — fixed height even with 100+ Patrons */}
        <div className="lux-honor-bar">
          <span className="lux-honor-bar__count">
            {PATRONS.length} {PATRONS.length === 1 ? 'Patron' : 'Patrons'}
          </span>
          <div className="lux-honor-bar__actions">
            {PATRONS.length > 1 && (
              <>
                <button
                  type="button"
                  className="lux-honor-nav"
                  onClick={() => slidePatrons(-1)}
                  aria-label="Previous patrons"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="lux-honor-nav"
                  onClick={() => slidePatrons(1)}
                  aria-label="Next patrons"
                >
                  ›
                </button>
              </>
            )}
            {PATRONS.length > 5 && (
              <button
                type="button"
                className="lux-honor-all"
                onClick={() => setDirectoryModal('patrons')}
              >
                View All ({PATRONS.length})
              </button>
            )}
          </div>
        </div>

        <div
          ref={patronTrackRef}
          className={`lux-patrons__slider${PATRONS.length <= 5 ? ' is-centered' : ''}`}
          role="region"
          aria-label="Our Patrons slider"
        >
          {PATRONS.map((person, idx) => (
            <div className="lux-patron-slide" key={person.id || `${person.name}-${idx}`}>
              <TiltedFrame maxTilt={5} className="lux-patron-tilt">
                <StarBorderCard className="lux-patron-star">
                  <SpotlightCard className="lux-patron-card">
                    <div className="lux-patron-card__avatar">
                      <PersonPhoto src={person.photo} name={person.name} width={140} height={140} loading="lazy" decoding="async" />
                      <span className="lux-patron-card__ring" aria-hidden="true" />
                    </div>
                    <span className="lux-patron-card__badge">Patron</span>
                    <h3>{person.name}</h3>
                  </SpotlightCard>
                </StarBorderCard>
              </TiltedFrame>
            </div>
          ))}
        </div>
      </div>      )}

      {/* Our Supporters: fixed height on every screen, see supporterLayout above */}
      {SUPPORTERS.length > 0 && (
      <div className="lux-supporters" id="supporters" aria-labelledby="supporters-title">
        <div className="container">
          <LuxHeading
            eyebrow="Community Champions"
            id="supporters-title"
            title="Our Supporters"
            text="Dedicated friends and benefactors sustaining Vyoma’s mission of teaching Sanskrit to all."
            center
          />
        </div>

        {supporterLayout === 'glide' ? (
          <div className="lux-supporters__glide">
            {glideRows.map((row, r) => (
              // Same calm speed however many people are in the row
              <div key={r} style={{ '--glide-time': `${row.length * 18}s` }}>
                <MarqueeTrack>{row.map((p, i) => renderSupporter(p, i, `g${r}`))}</MarqueeTrack>
              </div>
            ))}
          </div>
        ) : supporterLayout === 'marquee' ? (
          <div className="lux-supporters__tracks">
            <MarqueeTrack slow>{rowOne.map((p, i) => renderSupporter(p, i, 'r1'))}</MarqueeTrack>
            <MarqueeTrack slow reverse className="lux-supporters__track-two">
              {rowTwo.map((p, i) => renderSupporter(p, i, 'r2'))}
            </MarqueeTrack>
          </div>
        ) : (
          <div className="container">
            <div className="lux-supporters__static">{SUPPORTERS.map((p, i) => renderSupporter(p, i, 'st'))}</div>
          </div>
        )}
        {supporterLayout !== 'static' && (
          <div className="lux-supporters__more">
            <button type="button" className="lux-honor-all" onClick={() => setDirectoryModal('supporters')}>
              View all {SUPPORTERS.length} supporters
            </button>
          </div>
        )}
      </div>
      )}

      {directoryModal && (
        <PeopleDirectory
          title={directoryModal === 'patrons' ? 'All Patrons' : 'All Supporters'}
          people={directoryModal === 'patrons' ? PATRONS : SUPPORTERS}
          onClose={closeDirectory}
        />
      )}
    </section>
  );
}

function FoundingMembers() {
  const { content } = useSiteContent();
  const FOUNDING_MEMBERS = withName(content.foundingMembers);
  if (FOUNDING_MEMBERS.length === 0) return null;
  // Home shows the first few; the About page lists everyone, so this section never grows endlessly
  const FOUNDER_PREVIEW = 6;
  return (
    <section className="lux-founders section" id="team" aria-labelledby="founders-title">
      <div className="lux-aurora" aria-hidden="true">
        <span className="lux-aurora__orb lux-aurora__orb--1" />
        <span className="lux-aurora__orb lux-aurora__orb--2" />
      </div>
      <FloatingMotes />

      <div className="container lux-founders__inner">
        <LuxHeading
          eyebrow="Stewardship & Leadership"
          id="founders-title"
          title="Founding Members of Vyoma USA"
          text="The visionary leaders guiding Vyoma Sanskrit E-Learning Inc.’s non-profit governance, philanthropy, and global outreach."
          light
          center
        />

        <div className="lux-founders__grid">
          {FOUNDING_MEMBERS.slice(0, FOUNDER_PREVIEW).map((member, idx) => (
            <BlurReveal key={member.id || `${member.name}-${idx}`} delay={Math.min(idx, 7) * 80}>
              <TiltedFrame maxTilt={5} className="lux-founder-tilt">
                <StarBorderCard className="lux-founder-star">
                  <SpotlightCard className="lux-founder-card">
                    <div className="lux-founder-card__photo">
                      <PersonPhoto src={member.photo} name={member.name} width={360} height={360} loading="lazy" decoding="async" />
                      <span className="lux-founder-card__fade" aria-hidden="true" />
                      <span className="lux-founder-card__role-pill">{member.role}</span>
                    </div>
                    <div className="lux-founder-card__body">
                      <h3>{member.name}</h3>
                      <p>{member.role} · Vyoma USA</p>
                    </div>
                  </SpotlightCard>
                </StarBorderCard>
              </TiltedFrame>
            </BlurReveal>
          ))}
        </div>
        {FOUNDING_MEMBERS.length > FOUNDER_PREVIEW && (
          <div className="lux-supporters__more">
            <a className="lux-honor-all" href="/about#leadership">
              Meet all {FOUNDING_MEMBERS.length} founding members
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

function Support() {
  const { content } = useSiteContent();
  const ORG = content.org;
  const LINKS_LIVE = content.links;
  const [copied, setCopied] = useState(false);

  const copyZelle = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ORG.zelle).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section className="lux-support section" id="support" aria-labelledby="support-title">
      <div className="container">
        <BlurReveal>
          <StarBorderCard className="lux-sanctuary-star">
            <div className="lux-sanctuary">
              <div className="lux-aurora" aria-hidden="true">
                <span className="lux-aurora__orb lux-aurora__orb--1" />
                <span className="lux-aurora__orb lux-aurora__orb--2" />
              </div>
              <FloatingMotes />

              {/* Top Centered Rotating Devanagari Medallion */}
              <div className="lux-sanctuary__header">
                <div className="lux-sanctuary__crest" aria-hidden="true">
                  <span className="lux-sanctuary__orbit lux-sanctuary__orbit--outer" />
                  <span className="lux-sanctuary__orbit lux-sanctuary__orbit--inner" />
                  <span className="lux-sanctuary__deva" lang="sa">विद्या • ज्ञान</span>
                </div>

                <p className="lux-support__eyebrow">
                  <span className="lux-head__dot" aria-hidden="true" />
                  <ShinyText>Support the Mission · Give Today</ShinyText>
                </p>

                <SplitText text="Help keep Sanskrit alive for generations to come." as="h2" id="support-title" className="lux-sanctuary__title" />

                <p className="lux-sanctuary__lead">
                  Every contribution helps keep 3,500+ years of Sanskrit wisdom accessible to learners across the
                  United States, India, and the world—free of barriers.
                </p>
              </div>

              {/* 3 Distinct Luxury Giving Channels */}
              <div className="lux-sanctuary__channels">
                <SpotlightCard className="lux-channel">
                  <span className="lux-channel__icon">
                    <Icon name="heart" size={22} />
                  </span>
                  <span className="lux-channel__kicker">One-Time Gift</span>
                  <h3>Donate via PayPal</h3>
                  <p>Make an immediate tax-deductible gift to support courses, webinars, and youth camps.</p>
                  <div className="lux-channel__action">
                    <Button href="/donate" variant="light" size="md" icon="arrow" className="lux-pill-btn">
                      Donate Now
                    </Button>
                  </div>
                </SpotlightCard>

                <SpotlightCard className="lux-channel lux-channel--featured">
                  <span className="lux-channel__badge">Most Impactful</span>
                  <span className="lux-channel__icon">
                    <Icon name="award" size={22} />
                  </span>
                  <span className="lux-channel__kicker">Recurring Patronage</span>
                  <h3>Annual Scheme</h3>
                  <p>Sustain Sanskrit education year-round and help Vyoma plan long-term digital &amp; academic initiatives.</p>
                  <div className="lux-channel__action">
                    <Button
                      href="https://www.paypal.com/donate/?hosted_button_id=L2TQMDR49QGXU&source=qr"
                      variant="light"
                      size="md"
                      icon="external"
                      external
                      className="lux-pill-btn"
                    >
                      Join Annual Scheme
                    </Button>
                  </div>
                </SpotlightCard>

                <SpotlightCard className="lux-channel">
                  <span className="lux-channel__icon">
                    <Icon name="phone" size={22} />
                  </span>
                  <span className="lux-channel__kicker">Zero-Fee Direct Transfer</span>
                  <h3>Zelle Digital Payment</h3>
                  <p className="lux-channel__zelle-num">{ORG.zelle}</p>
                  <p>100% of your gift goes directly toward Vyoma USA’s educational mission.</p>
                  <div className="lux-channel__action">
                    <button type="button" className="lux-channel__copy-btn" onClick={copyZelle}>
                      <Icon name={copied ? 'check' : 'copy'} size={15} />
                      <span>{copied ? 'Number Copied!' : 'Copy Zelle Number'}</span>
                    </button>
                  </div>
                </SpotlightCard>
              </div>

              {/* Bottom Trust & Employer Matching Strip */}
              <div className="lux-sanctuary__foot">
                <span className="lux-sanctuary__tax">
                  <Icon name="shield" size={16} />
                  <span>{ORG.legalName} · 501(c)(3) Non-Profit Public Charity · EIN {ORG.ein}</span>
                </span>
                <div className="lux-sanctuary__links">
                  <a href={LINKS_LIVE.matchingDonation} target="_blank" rel="noopener noreferrer">
                    Employer Matching Donation <Icon name="external" size={14} />
                  </a>
                  <a href="/volunteer">
                    Volunteer &amp; Get Involved <Icon name="arrow" size={14} />
                  </a>
                </div>
              </div>
            </div>
          </StarBorderCard>
        </BlurReveal>
      </div>
    </section>
  );
}

const SANSKRIT_VERSES = [
  {
    dev: 'विद्या ददाति विनयं विनयाद्याति पात्रताम् ।',
    iast: 'Vidyā dadāti vinayaṃ vinayādyāti pātratām',
    meaning: 'True knowledge bestows humility; from humility comes worthiness and character.',
    source: 'Hitopadeśa',
  },
  {
    dev: 'न हि ज्ञानेन सदृशं पवित्रमिह विद्यते ।',
    iast: 'Na hi jñānena sadṛśaṃ pavitram iha vidyate',
    meaning: 'In this world, there is nothing as purifying and luminous as true knowledge.',
    source: 'Śrīmad Bhagavad Gītā · 4.38',
  },
  {
    dev: 'सा विद्या या विमुक्तये ।',
    iast: 'Sā vidyā yā vimuktaye',
    meaning: 'That alone is true education which liberates the mind and elevates the spirit.',
    source: 'Viṣṇu Purāṇa · 1.19.41',
  },
];

const HERITAGE_TRIAD = [
  {
    sa: 'संस्कृतम्',
    en: 'The Language',
    text: 'Structured online courses across Vyākaraṇa, Vedānta, Stotras, and Yoga.',
    href: '/courses',
    cta: 'Browse Courses',
  },
  {
    sa: 'संस्कृतिः',
    en: 'The Culture',
    text: 'Five global digital portals, mobile apps, and open Sanskrit repositories.',
    href: '/our-work',
    cta: 'Explore Portals',
  },
  {
    sa: 'संस्कारः',
    en: 'The Values',
    text: 'Youth camps, university talks, and free, open community membership.',
    href: '/join-us',
    cta: 'Join the Movement',
  },
];

function VerseText({ verse }) {
  return (
    <>
      <p className="vy-wisdom-card__dev" lang="sa">{verse.dev}</p>
      <p className="vy-wisdom-card__iast">{verse.iast}</p>
      <p className="vy-wisdom-card__meaning">“{verse.meaning}”</p>
      <footer>— {verse.source}</footer>
    </>
  );
}

function VyomaVerticalPillar() {
  const { content } = useSiteContent();
  const verses =
    Array.isArray(content.sanskritVerses) && content.sanskritVerses.length > 0
      ? content.sanskritVerses
      : SANSKRIT_VERSES;
  const [verseIdx, setVerseIdx] = useState(0);
  const sectionRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const safeIdx = verseIdx % verses.length;
  const verse = verses[safeIdx];

  useEffect(() => {
    if (paused || verses.length <= 1) return undefined;
    const timer = setInterval(() => {
      if (sectionRef.current?.hasAttribute('data-away')) return; // off screen: nothing to change
      setVerseIdx((i) => (i + 1) % verses.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused, verses.length]);

  return (
    <section ref={sectionRef} className="vy-vert section" id="vyoma-ethos" aria-labelledby="vyoma-wisdom-title">
      <div className="container vy-vert__wrap">
        {/* Clean Vertical V Y O M A Architectural Spine */}
        <div className="vy-vert__rail" aria-hidden="true">
          <span className="vy-vert__rail-line" />
          <div className="vy-vert__rail-letters">
            {'VYOMA'.split('').map((ch, idx) => (
              <span key={`${ch}-${idx}`}>{ch}</span>
            ))}
          </div>
          <span className="vy-vert__rail-line" />
        </div>

        {/* Interactive Sanskrit Wisdom + Heritage Triad */}
        <div className="vy-vert__main">
          <BlurReveal className="vy-wisdom-card">
            <div
              className="vy-wisdom-card__inner"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <div className="vy-wisdom-card__top">
                <p className="vy-join-kicker" id="vyoma-wisdom-title">
                  <span className="vy-join-kicker__bar" aria-hidden="true" />
                  <span>Subhāṣitam · Living Sanskrit Wisdom</span>
                </p>
                <div className="vy-wisdom-card__nav">
                  <span className="vy-wisdom-card__count">
                    {String(safeIdx + 1).padStart(2, '0')} / {String(verses.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous Sanskrit verse"
                    onClick={() => setVerseIdx((i) => (i - 1 + verses.length) % verses.length)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next Sanskrit verse"
                    onClick={() => setVerseIdx((i) => (i + 1) % verses.length)}
                  >
                    ›
                  </button>
                </div>
              </div>

              <div className="vy-wisdom-card__stack">
                <blockquote className="vy-wisdom-card__quote vy-wisdom-card__quote--anim" key={safeIdx}>
                  <VerseText verse={verse} />
                </blockquote>
                {/* Invisible copies keep room for the longest verse, so the page never moves when the verse changes */}
                {verses.map((v, i) => (
                  <div className="vy-wisdom-card__quote vy-wisdom-card__room" aria-hidden="true" key={`room-${i}`}>
                    <VerseText verse={v} />
                  </div>
                ))}
              </div>

              <div className="vy-wisdom-card__timer" aria-hidden="true">
                <span key={safeIdx} className={paused ? 'is-paused' : ''} />
              </div>
            </div>
          </BlurReveal>

          <div className="vy-triad-row">
            {HERITAGE_TRIAD.map((item, idx) => (
              <BlurReveal key={item.sa} delay={idx * 70} className="vy-triad-cell">
                <a href={item.href} className="vy-triad-card">
                  <span className="vy-triad-card__sa" lang="sa">{item.sa}</span>
                  <h3>{item.en}</h3>
                  <p>{item.text}</p>
                  <span className="vy-triad-card__cta">
                    {item.cta} <Icon name="arrow" size={14} />
                  </span>
                </a>
              </BlurReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <ScrollProgressBar />
      <Hero />
      <HomeEventsShowcase />
      <About />
      <VyomaVerticalPillar />
      <AreasOfWork />
      <Initiatives />
      <Impact />
      <PatronsAndSupporters />
      <FoundingMembers />
      <Community />
      <Support />
    </>
  );
}
