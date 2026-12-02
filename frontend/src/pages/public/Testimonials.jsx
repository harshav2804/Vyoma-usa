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
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
  StarBorderCard,
} from '../../components/common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';

export default function Testimonials() {
  const { content, liveStats } = useSiteContent();
  const FEATURED_VIDEO = content.featuredVideo;
  const TESTIMONIALS = content.testimonials;
  const LINKS = content.links;
  const ORG = content.org;
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  useEffect(() => {
    if (lightboxIdx === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i + 1) % TESTIMONIALS.length);
      if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx]);

  const activeFeatured = TESTIMONIALS[featuredIdx];
  const activeLightbox = lightboxIdx !== null ? TESTIMONIALS[lightboxIdx] : null;

  return (
    <ClickSpark className="noir-test-page">
      <ScrollProgressBar />

      {/* 1. Living Porcelain & Royal-Sapphire Hero */}
      <section className="noir-test-hero" aria-labelledby="testimonials-title">
        <AuroraBg light />
        <span className="noir-watermark" lang="sa" aria-hidden="true">प्रशस्तिः</span>
        <div className="container noir-test-hero__inner">
          <nav className="noir-crumb" aria-label="Breadcrumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>Testimonials</span>
          </nav>

          <p className="noir-kicker">
            <span className="noir-kicker__line" aria-hidden="true" />
            <ShinyText>Voices of the Vyoma Community</ShinyText>
          </p>

          <SplitText
            text="What others think about Vyoma!"
            as="h1"
            id="testimonials-title"
            className="noir-test-hero__title"
          />

          <p className="noir-test-hero__lead">
            Want to know how learning Sanskrit can benefit individuals? Read authentic reflections and watch video
            stories from learners, families, and scholars across the United States and worldwide.
          </p>

          <div className="noir-metrics">
            <div>
              <strong><CountUpNumber target={liveStats.users} suffix="+" /></strong>
              <span>Registered Learners</span>
            </div>
            <div>
              <strong><CountUpNumber target={liveStats.courses} suffix="+" /></strong>
              <span>Unique Courses</span>
            </div>
            <div>
              <strong><CountUpNumber target={liveStats.teachers} suffix="+" /></strong>
              <span>Dedicated Teachers</span>
            </div>
            <div>
              <strong><CountUpNumber target={TESTIMONIALS.length} /></strong>
              <span>Featured Stories</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Royal-Sapphire Cinema Stage — "Why Sanskrit?" */}
      <section className="noir-cinema" aria-labelledby="why-sanskrit-title">
        <AuroraBg />
        <FloatingMotes />
        <div className="container">
          <div className="noir-cinema__grid">
            <BlurReveal delay={0} className="noir-cinema__visual">
              <StarBorderCard className="lux-work-star">
                <a
                  href={FEATURED_VIDEO.playlistUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="noir-cinema__frame"
                  aria-label="Watch Why Sanskrit playlist on YouTube"
                >
                  <img
                    src={FEATURED_VIDEO.image}
                    alt="Why Sanskrit — Testimonials of Vyoma Sanskrit E-Learning Inc."
                    width={960}
                    height={540}
                  />
                  <div className="noir-cinema__vignette" aria-hidden="true" />
                  <div className="noir-cinema__play" aria-hidden="true">
                    <span className="noir-cinema__ring" />
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                      <path d="M8 5.14v14l11-7-11-7z" />
                    </svg>
                  </div>
                  <span className="noir-cinema__pill">YouTube Video Playlist</span>
                </a>
              </StarBorderCard>
            </BlurReveal>

            <BlurReveal delay={110} className="noir-cinema__copy">
              <p className="noir-kicker noir-kicker--gold">
                <span className="noir-kicker__line" aria-hidden="true" />
                <ShinyText>{FEATURED_VIDEO.eyebrow}</ShinyText>
              </p>
              <h2 id="why-sanskrit-title">{FEATURED_VIDEO.title}</h2>
              <p className="noir-cinema__sub">{FEATURED_VIDEO.subtitle}</p>
              <p className="noir-cinema__desc">{FEATURED_VIDEO.description}</p>
              <p className="noir-cinema__verse" lang="sa">॥ वाचं धेनुमुपासीत ॥</p>
              <Magnet>
                <a
                  href={FEATURED_VIDEO.playlistUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="noir-gold-btn"
                >
                  <span>Watch Full Playlist</span>
                  <Icon name="external" size={15} />
                </a>
              </Magnet>
            </BlurReveal>
          </div>
        </div>
      </section>

      {/* 3. Interactive Curator's Spotlight Reader */}
      <section className="noir-spotlight" aria-labelledby="spotlight-title">
        <div className="container">
          <div className="noir-section-head">
            <div>
              <p className="noir-kicker">
                <span className="noir-kicker__line" aria-hidden="true" />
                <ShinyText>Curated Spotlight Reader</ShinyText>
              </p>
              <h2 id="spotlight-title">
                Check out what our <GradientText>learners think.</GradientText>
              </h2>
            </div>
            <div className="noir-spotlight__controls">
              <span className="noir-spotlight__count">
                {String(featuredIdx + 1).padStart(2, '0')} / {String(TESTIMONIALS.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                className="noir-icon-btn"
                onClick={() => setFeaturedIdx((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                aria-label="Previous featured testimonial"
              >
                ‹
              </button>
              <button
                type="button"
                className="noir-icon-btn"
                onClick={() => setFeaturedIdx((i) => (i + 1) % TESTIMONIALS.length)}
                aria-label="Next featured testimonial"
              >
                ›
              </button>
            </div>
          </div>

          <div className="noir-spotlight__stage">
            <StarBorderCard className="lux-work-star">
              <SpotlightCard
                as="button"
                type="button"
                className="noir-spotlight__canvas"
                onClick={() => setLightboxIdx(featuredIdx)}
                aria-label={`Open ${activeFeatured.title} full screen`}
              >
                <img
                  key={activeFeatured.id}
                  src={activeFeatured.src}
                  alt={`Testimonials of Vyoma Sanskrit E-Learning Inc. — ${activeFeatured.title}`}
                  className="rb-fade-swap"
                />
                <span className="noir-spotlight__expand">
                  <Icon name="external" size={14} />
                  <span>Click to Enlarge Full Screen</span>
                </span>
              </SpotlightCard>
            </StarBorderCard>

            <div className="noir-spotlight__strip" role="tablist" aria-label="Select testimonial">
              {TESTIMONIALS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={featuredIdx === idx}
                  className={`noir-thumb${featuredIdx === idx ? ' is-active' : ''}`}
                  onClick={() => setFeaturedIdx(idx)}
                >
                  <img src={item.src} alt={item.title} loading="lazy" />
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Complete 11-Card Museum Archive Grid */}
      <section className="noir-archive" aria-labelledby="archive-title">
        <div className="container">
          <div className="noir-section-head noir-section-head--center">
            <p className="noir-kicker">
              <span className="noir-kicker__line" aria-hidden="true" />
              <ShinyText>Complete Archive · Click Any Card to Enlarge</ShinyText>
            </p>
            <h2 id="archive-title">All {TESTIMONIALS.length} Official Learner Reflections</h2>
          </div>

          <div className="noir-archive__grid">
            {TESTIMONIALS.map((item, idx) => (
              <BlurReveal key={item.id} delay={(idx % 3) * 85} className="noir-archive__cell">
                <SpotlightCard
                  as="button"
                  type="button"
                  className="noir-frame-card"
                  onClick={() => setLightboxIdx(idx)}
                  aria-label={`Enlarge ${item.title}`}
                >
                  <div className="noir-frame-card__mat">
                    <img
                      src={item.src}
                      alt={`Testimonials of Vyoma Sanskrit E-Learning Inc. — ${item.title}`}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="noir-frame-card__hover">
                      <span>View Full Size</span>
                      <Icon name="external" size={13} />
                    </span>
                  </div>
                  <div className="noir-frame-card__foot">
                    <span className="noir-frame-card__num">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="noir-frame-card__title">{item.title}</span>
                    <span className="noir-frame-card__cat">{item.category}</span>
                  </div>
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Royal-Sapphire Closing Invitation */}
      <section className="noir-closing" aria-label="Begin your Sanskrit journey">
        <div className="container">
          <StarBorderCard className="lux-work-star">
            <div className="noir-closing__card">
              <FloatingMotes />
              <div className="noir-closing__copy">
                <p className="noir-kicker noir-kicker--gold">
                  <span className="noir-kicker__line" aria-hidden="true" />
                  <ShinyText>Join the Global Gurukulam</ShinyText>
                </p>
                <h2>Experience Vyoma’s courses, apps &amp; community.</h2>
                <p>
                  {ORG.legalName} · 501(c)(3) Public Charity · EIN {ORG.ein}
                </p>
              </div>
              <div className="noir-closing__actions">
                <Magnet>
                  <a href="/courses" className="noir-gold-btn">
                    <span>Explore 215+ Courses</span>
                  </a>
                </Magnet>
                <Magnet>
                  <a href={LINKS.donate} target="_blank" rel="noopener noreferrer" className="noir-outline-btn">
                    <span>Support Vyoma</span>
                    <Icon name="external" size={14} />
                  </a>
                </Magnet>
              </div>
            </div>
          </StarBorderCard>
        </div>
      </section>

      {/* Lightbox */}
      {activeLightbox && (
        <div
          className="noir-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightbox.title}
          onClick={() => setLightboxIdx(null)}
        >
          <div className="noir-lightbox__inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="noir-lightbox__close"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close testimonial"
            >
              ×
            </button>
            <button
              type="button"
              className="noir-lightbox__nav noir-lightbox__nav--prev"
              onClick={() => setLightboxIdx((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
              aria-label="Previous testimonial"
            >
              ‹
            </button>
            <figure className="noir-lightbox__figure">
              <img
                src={activeLightbox.src}
                alt={`Testimonials of Vyoma Sanskrit E-Learning Inc. — ${activeLightbox.title}`}
              />
              <figcaption>
                <div>
                  <strong>{activeLightbox.title}</strong>
                  <span>{activeLightbox.category}</span>
                </div>
                <em>
                  {String(lightboxIdx + 1).padStart(2, '0')} / {String(TESTIMONIALS.length).padStart(2, '0')}
                </em>
              </figcaption>
            </figure>
            <button
              type="button"
              className="noir-lightbox__nav noir-lightbox__nav--next"
              onClick={() => setLightboxIdx((i) => (i + 1) % TESTIMONIALS.length)}
              aria-label="Next testimonial"
            >
              ›
            </button>
          </div>
        </div>
      )}
    </ClickSpark>
  );
}
