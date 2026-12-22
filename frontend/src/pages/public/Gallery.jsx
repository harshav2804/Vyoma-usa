import { useEffect, useMemo, useState } from 'react';
import Button from '../../components/common/Button';
import Icon from '../../components/common/Icon';
import {
  BlurReveal,
  FloatingMotes,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  SpotlightCard,
} from '../../components/common/MotionBits';
import { withImage } from '../../utils/contentGuards';
import { useSiteContent } from '../../context/SiteContentContext';
import { LINKS, ORG } from '../../utils/constants';

export default function Gallery() {
  const { content } = useSiteContent();
  const galleryPhotos = withImage(content.gallery);

  const albums = useMemo(() => {
    const base =
      Array.isArray(content.galleryAlbums) && content.galleryAlbums.length > 0
        ? content.galleryAlbums
        : [
            { id: 'tour-2024', label: 'USA Tour 2024' },
            { id: 'tour-2018', label: 'USA Tour 2018' },
          ];
    const seen = new Set(base.map((a) => a.id));
    const extras = [];
    for (const p of galleryPhotos) {
      if (p.album && !seen.has(p.album)) {
        seen.add(p.album);
        extras.push({
          id: p.album,
          label: p.album.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        });
      }
    }
    return [...base, ...extras];
  }, [content.galleryAlbums, galleryPhotos]);

  const albumLabelMap = useMemo(() => {
    const map = {};
    for (const a of albums) map[a.id] = a.label;
    return map;
  }, [albums]);

  // Only show album tabs that actually contain photos, with a count on each
  const tabs = useMemo(() => {
    const countFor = (id) =>
      id === 'MIT & Universities'
        ? galleryPhotos.filter((p) => p.tag === 'MIT & Universities').length
        : galleryPhotos.filter((p) => p.album === id).length;
    return [
      { id: 'all', label: 'All Moments', count: galleryPhotos.length },
      ...albums.map((a) => ({ id: a.id, label: a.label, count: countFor(a.id) })),
      { id: 'MIT & Universities', label: 'MIT & Universities', count: countFor('MIT & Universities') },
    ].filter((t) => t.id === 'all' || t.count > 0);
  }, [albums, galleryPhotos]);

  // Show photos in batches so 100+ uploads never create an endless page
  const PAGE_SIZE = 12;
  const [activeTab, setActiveTab] = useState('all');
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [shownCount, setShownCount] = useState(PAGE_SIZE);

  const visiblePhotos = galleryPhotos.filter((p) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'MIT & Universities') return p.tag === 'MIT & Universities';
    return p.album === activeTab;
  });

  const shownPhotos = visiblePhotos.slice(0, shownCount);
  const remaining = Math.max(0, visiblePhotos.length - shownPhotos.length);

  const primaryAlbum = albums[0] || { id: 'tour-2024', label: 'USA Tour 2024' };
  const secondaryAlbum = albums[1] || { id: 'tour-2018', label: 'USA Tour 2018' };

  useEffect(() => {
    if (lightboxIdx === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i + 1) % visiblePhotos.length);
      if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [lightboxIdx, visiblePhotos.length]);

  const currentPhoto = lightboxIdx !== null ? visiblePhotos[lightboxIdx] : null;

  return (
    <div className="lux-gallery-page">
      <ScrollProgressBar />

      {/* Royal-Blue Gallery Hero */}
      <section className="lux-gal-hero" aria-labelledby="gallery-title">
        <div className="lux-aurora" aria-hidden="true">
          <span className="lux-aurora__orb lux-aurora__orb--1" />
          <span className="lux-aurora__orb lux-aurora__orb--2" />
        </div>
        <FloatingMotes />

        <div className="container lux-gal-hero__inner">
          <p className="lux-gal-hero__crumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>Gallery</span>
          </p>
          <p className="lux-support__eyebrow">
            <span className="lux-head__dot" aria-hidden="true" />
            <ShinyText>Vyoma USA · Photo Archive</ShinyText>
          </p>
          <SplitText text="Moments Across America." as="h1" id="gallery-title" className="lux-gal-hero__title" />
          <p className="lux-gal-hero__lead">
            Explore photographs from Vyoma USA’s educational discourses, university lectures at MIT and UT Austin,
            corporate leadership sessions at Google, children’s Sanskrit camps, and community gatherings.
          </p>

          <div className="lux-crs-summary">
            <div>
              <strong>{galleryPhotos.length}</strong>
              <span>Archived Photos</span>
            </div>
            <div>
              <strong>{albums.length}</strong>
              <span>Tours &amp; Albums</span>
            </div>
            <div>
              <strong>{galleryPhotos.filter((p) => p.album === primaryAlbum.id).length}</strong>
              <span>{primaryAlbum.label}</span>
            </div>
            <div>
              <strong>{galleryPhotos.filter((p) => p.album === secondaryAlbum.id).length}</strong>
              <span>{secondaryAlbum.label}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Tabs + Photo Grid */}
      <section className="lux-gal-body section" aria-label="Photo gallery albums">
        <div className="container">
          <div className="lux-gal-tabs" role="tablist" aria-label="Filter gallery by album">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`lux-gal-tab${activeTab === tab.id ? ' is-active' : ''}`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setLightboxIdx(null);
                  setShownCount(PAGE_SIZE);
                }}
              >
                <span>{tab.label}</span>
                <span className="lux-gal-tab__count">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="lux-gal-grid">
            {shownPhotos.map((photo, idx) => (
              <BlurReveal key={photo.id || `${photo.src}-${idx}`} delay={(idx % 4) * 50}>
                <SpotlightCard
                  as="button"
                  type="button"
                  className="lux-gal-card"
                  onClick={() => setLightboxIdx(idx)}
                  aria-label={`View full photo: ${[photo.title, photo.place].filter(Boolean).join(' — ')}`}
                >
                  <div className="lux-gal-card__img">
                    <img
                      src={photo.src}
                      alt={[photo.title, photo.place].filter(Boolean).join(' — ') || 'Vyoma USA photo'}
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="lux-gal-card__badge">
                      {albumLabelMap[photo.album] || photo.album || 'Vyoma USA'}
                    </span>
                  </div>
                  {(photo.title || photo.place) && (
                    <div className="lux-gal-card__cap">
                      {photo.title && <h3>{photo.title}</h3>}
                      {photo.place && <p>{photo.place}</p>}
                    </div>
                  )}
                </SpotlightCard>
              </BlurReveal>
            ))}
          </div>

          {visiblePhotos.length === 0 && <p className="vy-empty-note">No photos in this album yet.</p>}

          {remaining > 0 && (
            <div className="vy-show-more-wrap">
              <p className="vy-show-more-wrap__status">
                Showing {shownPhotos.length} of {visiblePhotos.length} photos
              </p>
              <button type="button" className="vy-show-more" onClick={() => setShownCount((n) => n + PAGE_SIZE * 2)}>
                Show {Math.min(remaining, PAGE_SIZE * 2)} more photos
              </button>
            </div>
          )}

          {/* Support Callout at Bottom of Gallery */}
          <BlurReveal className="lux-gal-cta">
            <div>
              <h2>Help bring more Sanskrit workshops to communities across the U.S.</h2>
              <p>{ORG.legalName} · 501(c)(3) Non-Profit Public Charity · EIN {ORG.ein}</p>
            </div>
            <Button href="/donate" variant="light" size="lg" icon="heart" className="lux-pill-btn">
              Donate to Vyoma
            </Button>
          </BlurReveal>
        </div>
      </section>

      {/* Interactive Lightbox Modal */}
      {currentPhoto && (
        <div
          className="lux-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={currentPhoto.title}
          onClick={() => setLightboxIdx(null)}
        >
          <div className="lux-lightbox__inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lux-lightbox__close"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close photo viewer"
            >
              <Icon name="close" size={22} />
            </button>

            <div className="lux-lightbox__stage">
              <button
                type="button"
                className="lux-lightbox__nav lux-lightbox__nav--prev"
                onClick={() => setLightboxIdx((i) => (i - 1 + visiblePhotos.length) % visiblePhotos.length)}
                aria-label="Previous photo"
              >
                ‹
              </button>

              <img src={currentPhoto.src} alt={currentPhoto.title} />

              <button
                type="button"
                className="lux-lightbox__nav lux-lightbox__nav--next"
                onClick={() => setLightboxIdx((i) => (i + 1) % visiblePhotos.length)}
                aria-label="Next photo"
              >
                ›
              </button>
            </div>

            <div className="lux-lightbox__meta">
              <div>
                {currentPhoto.title && <strong>{currentPhoto.title}</strong>}
                {currentPhoto.place && <span>{currentPhoto.place}</span>}
              </div>
              <span className="lux-lightbox__count">
                {lightboxIdx + 1} / {visiblePhotos.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

