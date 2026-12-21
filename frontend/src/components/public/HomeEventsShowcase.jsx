import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon';
import {
  ShinyText,
  SpotlightCard,
  StarBorderCard,
} from '../common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';
import '../../styles/events.css';

export default function HomeEventsShowcase() {
  const { content } = useSiteContent();
  const trackRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  // Only render active events with a title. If none exist, render NOTHING at all!
  const activeEvents = useMemo(
    () =>
      (Array.isArray(content.events) ? content.events : []).filter(
        (ev) => ev && ev.active !== false && String(ev.title || '').trim()
      ),
    [content.events]
  );

  // Only events with showPopup !== false open in the Home Page Popup
  const popupEvents = useMemo(
    () => activeEvents.filter((ev) => ev.showPopup !== false),
    [activeEvents]
  );

  // Popup opens automatically EVERY TIME the visitor arrives on the Home page when >= 1 popup-enabled event exists
  const [popupOpen, setPopupOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [popupIdx, setPopupIdx] = useState(0);
  const [descExpanded, setDescExpanded] = useState(false);

  // Collapse a long description again whenever the visitor switches events
  useEffect(() => {
    setDescExpanded(false);
  }, [popupIdx]);

  // Sync slider Back/Next button states on scroll & resize
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const sync = () => {
      setCanPrev(el.scrollLeft > 8);
      setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
      const firstCard = el.querySelector('.ev-slide');
      if (firstCard) {
        const step = firstCard.getBoundingClientRect().width + 20;
        if (step > 0) {
          setActiveSlide(Math.min(activeEvents.length - 1, Math.round(el.scrollLeft / step)));
        }
      }
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      el.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [activeEvents.length]);

  const slideBy = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector('.ev-slide');
    const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : el.clientWidth * 0.85;
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const scrollToSlide = (index) => {
    const el = trackRef.current;
    if (!el) return;
    const slides = el.querySelectorAll('.ev-slide');
    const target = slides[index];
    if (target) {
      el.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (popupEvents.length === 0 || dismissed) return undefined;
    let opened = false;
    const openOnce = () => {
      if (opened) return;
      opened = true;
      setPopupOpen(true);
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener('scroll', openOnce);
      window.removeEventListener('pointerdown', openOnce);
      window.removeEventListener('keydown', openOnce);
      clearTimeout(fallbackTimer);
    };
    // Open smoothly on first user interaction or after initial hero paint settles (protects LCP)
    window.addEventListener('scroll', openOnce, { passive: true, once: true });
    window.addEventListener('pointerdown', openOnce, { passive: true, once: true });
    window.addEventListener('keydown', openOnce, { passive: true, once: true });
    const fallbackTimer = setTimeout(openOnce, 6500);
    return cleanup;
  }, [popupEvents.length, dismissed]);

  // Close on Escape key + lock scroll while popup is open
  useEffect(() => {
    if (!popupOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setPopupOpen(false);
        setDismissed(true);
      }
      if (popupEvents.length > 1 && e.key === 'ArrowRight') {
        setPopupIdx((i) => (i + 1) % popupEvents.length);
      }
      if (popupEvents.length > 1 && e.key === 'ArrowLeft') {
        setPopupIdx((i) => (i - 1 + popupEvents.length) % popupEvents.length);
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [popupOpen, popupEvents.length]);

  if (activeEvents.length === 0) {
    return null;
  }

  const safePopupIdx = popupEvents.length > 0 ? popupIdx % popupEvents.length : 0;
  const activePopupEvent = popupEvents[safePopupIdx] || null;

  const closePopup = () => {
    setPopupOpen(false);
    setDismissed(true);
  };

  return (
    <>
      {/* 1. Dedicated Home Page Upcoming Events Cards Section */}
      <section className="ev-section" id="upcoming-events" aria-labelledby="ev-section-title">
        <div className="container">
          <div className="ev-head">
            <div className="ev-head__copy">
              <p className="ev-kicker">
                <span className="ev-live-dot" aria-hidden="true" />
                <ShinyText>Upcoming Vyoma USA Events</ShinyText>
              </p>
              <h2 id="ev-section-title">
                {activeEvents.length === 1 ? 'Featured Upcoming Event' : 'Upcoming Talks, Camps & Workshops'}
              </h2>
              <p>
                Join Vyoma Sanskrit E-Learning Inc. in person or live online for upcoming discourses, family Sanskrit
                camps, and university sessions.
              </p>
            </div>
            <div className="ev-head__controls">
              {(canPrev || canNext) && (
                <div className="ev-slider-nav" aria-label="Events slider controls">
                  <span className="ev-slider-count">
                    {activeSlide + 1} / {activeEvents.length}
                  </span>
                  <button
                    type="button"
                    className="ev-nav-btn"
                    onClick={() => slideBy(-1)}
                    disabled={!canPrev}
                    aria-label="Previous event"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="ev-nav-btn"
                    onClick={() => slideBy(1)}
                    disabled={!canNext}
                    aria-label="Next event"
                  >
                    ›
                  </button>
                </div>
              )}
              {popupEvents.length > 0 && (
                <button
                  type="button"
                  className="ev-btn ev-btn--ghost"
                  onClick={() => {
                    setPopupIdx(0);
                    setPopupOpen(true);
                  }}
                >
                  <Icon name="compass" size={15} />
                  <span>Event Spotlight</span>
                </button>
              )}
            </div>
          </div>

          <div
            ref={trackRef}
            className={
              activeEvents.length === 1
                ? 'ev-grid ev-grid--1'
                : activeEvents.length === 2
                ? 'ev-grid ev-grid--2'
                : activeEvents.length === 3
                ? 'ev-grid ev-grid--3'
                : 'ev-slider'
            }
            role="region"
            aria-label="Upcoming events carousel"
          >
            {activeEvents.map((ev, idx) => (
              <div className="ev-slide" key={ev.id || `${ev.title}-${idx}`}>
                <SpotlightCard as="article" className="ev-card">
                  <div className="ev-card__media">
                    {ev.image ? (
                      <img src={ev.image} alt={ev.title} width={480} height={320} loading="lazy" decoding="async" />
                    ) : (
                      <div className="ev-card__fallback" aria-hidden="true">
                        <span lang="sa">संस्कृतम्</span>
                        <small>{ev.tag || 'Vyoma USA Event'}</small>
                      </div>
                    )}
                    <span className="ev-card__tag">{ev.tag || 'Upcoming Event'}</span>
                  </div>

                  <div className="ev-card__body">
                    {(ev.date || ev.location) && (
                      <div className="ev-card__meta">
                        {ev.date && (
                          <span className="ev-meta-pill">
                            <Icon name="clock" size={13} />
                            <span>{ev.date}</span>
                          </span>
                        )}
                        {ev.location && (
                          <span className="ev-meta-pill">
                            <Icon name="globe" size={13} />
                            <span>{ev.location}</span>
                          </span>
                        )}
                      </div>
                    )}
                    <h3 className="ev-card__title">{ev.title}</h3>
                    {ev.description && <p className="ev-card__desc">{ev.description}</p>}
                    {ev.ctaUrl && (
                      <div className="ev-card__actions">
                        <a
                          href={ev.ctaUrl}
                          target={ev.ctaUrl.startsWith('/') ? undefined : '_blank'}
                          rel={ev.ctaUrl.startsWith('/') ? undefined : 'noopener noreferrer'}
                          className="ev-btn"
                        >
                          <span>{ev.ctaLabel || 'Learn More'}</span>
                          <Icon name={ev.ctaUrl.startsWith('/') ? 'arrow' : 'external'} size={14} />
                        </a>
                      </div>
                    )}
                  </div>
                </SpotlightCard>
              </div>
            ))}
          </div>

          {activeEvents.length > 1 && (
            <div className="ev-dots" role="tablist" aria-label="Choose event slide">
              {activeEvents.map((ev, idx) => (
                <button
                  key={ev.id || `dot-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={activeSlide === idx}
                  aria-label={`View event ${idx + 1} of ${activeEvents.length}`}
                  className={`ev-dot ${activeSlide === idx ? 'is-active' : ''}`}
                  onClick={() => scrollToSlide(idx)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. ReactBits Glass Spotlight Auto-Popup Modal (opens every time visitor lands on Home) */}
      {popupOpen && activePopupEvent && (
        <div
          className="ev-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ev-modal-title"
          onClick={closePopup}
        >
          <div className="ev-modal-wrap" onClick={(e) => e.stopPropagation()}>
            <StarBorderCard className="ev-modal-star">
              <div className="ev-modal">
                <button
                  type="button"
                  className="ev-modal__close"
                  aria-label="Close event announcement"
                  onClick={closePopup}
                >
                  ×
                </button>

                <div className="ev-modal__media">
                  {activePopupEvent.image ? (
                    <img src={activePopupEvent.image} alt={activePopupEvent.title} />
                  ) : (
                    <div className="ev-card__fallback" aria-hidden="true">
                      <span lang="sa">॥ स्वागतम् ॥</span>
                      <small>{activePopupEvent.tag || 'Upcoming Vyoma USA Event'}</small>
                    </div>
                  )}
                  <span className="ev-card__tag">{activePopupEvent.tag || 'Upcoming Event'}</span>
                </div>

                <div className="ev-modal__body" key={activePopupEvent.id || safePopupIdx}>
                  <div className="ev-modal__top">
                    <p className="ev-kicker">
                      <span className="ev-live-dot" aria-hidden="true" />
                      <ShinyText>
                        {activeEvents.length > 1
                          ? `Upcoming Event ${safePopupIdx + 1} of ${activeEvents.length}`
                          : 'Upcoming Vyoma USA Event'}
                      </ShinyText>
                    </p>
                  </div>

                  <h2 id="ev-modal-title" className="ev-modal__title">
                    {activePopupEvent.title}
                  </h2>

                  {(activePopupEvent.date || activePopupEvent.location) && (
                    <div className="ev-card__meta">
                      {activePopupEvent.date && (
                        <span className="ev-meta-pill">
                          <Icon name="clock" size={13} />
                          <span>{activePopupEvent.date}</span>
                        </span>
                      )}
                      {activePopupEvent.location && (
                        <span className="ev-meta-pill">
                          <Icon name="globe" size={13} />
                          <span>{activePopupEvent.location}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {activePopupEvent.description && (
                    <>
                      <p className={`ev-modal__desc${descExpanded ? ' is-expanded' : ''}`}>
                        {activePopupEvent.description}
                      </p>
                      {String(activePopupEvent.description).length > 220 && (
                        <button
                          type="button"
                          className="ev-modal__more"
                          aria-expanded={descExpanded}
                          onClick={() => setDescExpanded((v) => !v)}
                        >
                          {descExpanded ? 'Show less' : 'Read full details'}
                        </button>
                      )}
                    </>
                  )}

                  <div className="ev-modal__foot">
                    {activePopupEvent.ctaUrl && (
                      <a
                        href={activePopupEvent.ctaUrl}
                        target={activePopupEvent.ctaUrl.startsWith('/') ? undefined : '_blank'}
                        rel={activePopupEvent.ctaUrl.startsWith('/') ? undefined : 'noopener noreferrer'}
                        className="ev-btn"
                      >
                        <span>{activePopupEvent.ctaLabel || 'Learn More'}</span>
                        <Icon name={activePopupEvent.ctaUrl.startsWith('/') ? 'arrow' : 'external'} size={14} />
                      </a>
                    )}
                    <button type="button" className="ev-btn ev-btn--ghost" onClick={closePopup}>
                      Continue to Website
                    </button>
                  </div>
                </div>

                {popupEvents.length > 1 && (
                  <div className="ev-modal__pager">
                    <div className="ev-modal__dots" role="tablist" aria-label="Switch upcoming event">
                      {popupEvents.map((ev, i) => (
                        <button
                          key={ev.id || i}
                          type="button"
                          className={i === safePopupIdx ? 'is-active' : ''}
                          aria-label={`View event ${i + 1}: ${ev.title}`}
                          onClick={() => setPopupIdx(i)}
                        />
                      ))}
                    </div>
                    <div className="ev-modal__nav">
                      <button
                        type="button"
                        aria-label="Previous event"
                        onClick={() => setPopupIdx((i) => (i - 1 + popupEvents.length) % popupEvents.length)}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        aria-label="Next event"
                        onClick={() => setPopupIdx((i) => (i + 1) % popupEvents.length)}
                      >
                        ›
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </StarBorderCard>
          </div>
        </div>
      )}
    </>
  );
}

