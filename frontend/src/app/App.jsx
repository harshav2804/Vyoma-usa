import { Suspense, lazy, startTransition, useCallback, useEffect, useState } from 'react';
import { SiteContentProvider } from '../context/SiteContentContext';
import SeoGeoTracker from '../components/common/SeoGeoTracker';
import LogoIntro from '../components/common/LogoIntro';
import PublicLayout from '../layouts/PublicLayout';
import Home from '../pages/public/Home';
import Button from '../components/common/Button';
import { MOVED_PAGES, SITE_PAGES } from '../utils/constants';

// Named chunk loaders so we can prefetch pages on hover & idle for 0ms route switching
const loadGallery = () => import('../pages/public/Gallery');
const loadLearning = () => import('../pages/public/Learning');
const loadTestimonials = () => import('../pages/public/Testimonials');
const loadApps = () => import('../pages/public/Apps');
const loadOurWork = () => import('../pages/public/OurWork');
const loadJoinUs = () => import('../pages/public/JoinUs');
const loadDonate = () => import('../pages/public/Donate');
const loadMatchingDonations = () => import('../pages/public/MatchingDonations');
const loadMatchingConfirm = () => import('../pages/public/MatchingConfirm');
const loadAbout = () => import('../pages/public/About');
const loadPrivacyPolicy = () => import('../pages/public/PrivacyPolicy');
const loadAdminPanel = () => import('../pages/admin/AdminPanel');

const Gallery = lazy(loadGallery);
const Learning = lazy(loadLearning);
const Testimonials = lazy(loadTestimonials);
const Apps = lazy(loadApps);
const OurWork = lazy(loadOurWork);
const JoinUs = lazy(loadJoinUs);
const Donate = lazy(loadDonate);
const MatchingDonations = lazy(loadMatchingDonations);
const MatchingConfirm = lazy(loadMatchingConfirm);
const About = lazy(loadAbout);
const PrivacyPolicy = lazy(loadPrivacyPolicy);
const AdminPanel = lazy(loadAdminPanel);

const PREFETCH_MAP = [
  ['/gallery', loadGallery],
  ['/courses', loadLearning],
  ['/learning', loadLearning],
  ['/testimonials', loadTestimonials],
  ['/apps', loadApps],
  ['/our-work', loadOurWork],
  ['/join-us', loadJoinUs],
  ['/volunteer', loadJoinUs],
  ['/membership', loadJoinUs],
  ['/contact', loadJoinUs],
  ['/donate', loadDonate],
  ['/matching-donations', loadMatchingDonations],
  ['/matching-donation', loadMatchingDonations],
  ['/about', loadAbout],
  ['/privacy-policy', loadPrivacyPolicy],
  ['/privacy', loadPrivacyPolicy],
];

function prefetchRoute(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  for (const [prefix, loader] of PREFETCH_MAP) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) {
      loader();
      return;
    }
  }
}

function normalizePath(p) {
  return (p || '/').replace(/\/+$/, '') || '/';
}

// Opens the right page for an old address before anything is drawn
function resolveMoved(url) {
  const target = MOVED_PAGES[normalizePath(url.pathname)];
  return target ? new URL(`${target.split('#')[0]}${url.search}${target.includes('#') ? `#${target.split('#')[1]}` : ''}`, url.origin) : url;
}

/**
 * Scrolls to a section: waits for the page to load, then keeps the section in place while pictures above it
 * are still loading. Stops at once when the visitor scrolls, taps or types.
 */
let sectionTimer = null;
const stopSectionScroll = () => clearTimeout(sectionTimer);

function scrollToSection(id) {
  stopSectionScroll();
  const started = Date.now();
  let foundAt = 0;
  const step = () => {
    const el = document.getElementById(id);
    const now = Date.now();
    if (el) {
      if (!foundAt) foundAt = now;
      const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      if (Math.abs(el.getBoundingClientRect().top - offset) > 4) el.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    if (foundAt ? now - foundAt < 2500 : now - started < 5000) sectionTimer = setTimeout(step, 150);
  };
  step();
}

/* Remembers how far each visited page was scrolled, so Back returns to the same place */
const PLACES_KEY = 'vyoma_usa_places_v1';
let places = {};
let entryId = '';

const newEntryId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function rememberPlace() {
  if (entryId) places[entryId] = Math.round(window.scrollY);
}

function returnToPlace(y) {
  stopSectionScroll();
  const started = Date.now();
  const step = () => {
    // The page may still be loading and not be tall enough yet
    const room = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.min(y, room), left: 0, behavior: 'instant' });
    if (room < y && Date.now() - started < 3000) sectionTimer = setTimeout(step, 60);
  };
  requestAnimationFrame(step);
}

if (typeof window !== 'undefined') {
  try {
    places = JSON.parse(window.sessionStorage.getItem(PLACES_KEY)) || {};
    window.history.scrollRestoration = 'manual';
  } catch {
    // places are simply not remembered
  }
  window.addEventListener('pagehide', () => {
    rememberPlace();
    try {
      window.sessionStorage.setItem(PLACES_KEY, JSON.stringify(Object.fromEntries(Object.entries(places).slice(-60))));
    } catch {
      // ignore
    }
  });
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((type) =>
    window.addEventListener(type, stopSectionScroll, { passive: true })
  );
}

function PageFallback() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#0756A6', fontWeight: 700 }}>
      Loading…
    </div>
  );
}

function NotFound() {
  return <section className="route-page__not-found"><p className="editorial-heading__eyebrow">Page not found</p><h1>Let’s find your way.</h1><Button href="/" variant="primary">Return to the homepage</Button></section>;
}

export default function App() {
  const [path, setPath] = useState(() => {
    const here = new URL(window.location.href);
    const url = resolveMoved(here);
    entryId = window.history.state?.vyId || newEntryId();
    window.history.replaceState({ ...(window.history.state || {}), vyId: entryId }, '', `${url.pathname}${url.search}${url.hash}`);
    return normalizePath(url.pathname);
  });
  const isAdminRoute = path === '/vyomaadmin' || path.startsWith('/vyomaadmin/');
  const page = SITE_PAGES[path];

  const navigateTo = useCallback((requested, replace = false) => {
    const urlObj = resolveMoved(requested);
    stopSectionScroll();
    const nextPath = normalizePath(urlObj.pathname);
    const fullTarget = `${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
    const currentPath = normalizePath(window.location.pathname);
    const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (fullTarget !== currentFull) {
      if (replace) {
        window.history.replaceState({ vyId: entryId }, '', fullTarget);
      } else {
        rememberPlace();
        entryId = newEntryId();
        window.history.pushState({ vyId: entryId }, '', fullTarget);
      }
    }

    startTransition(() => {
      setPath(nextPath);
    });

    if (urlObj.hash) {
      if (nextPath !== currentPath) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      setTimeout(() => scrollToSection(urlObj.hash.slice(1)), 60);
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, []);

  // A link from outside, such as /about#leadership, opens at that section
  useEffect(() => {
    const y = places[entryId];
    if (y > 0) returnToPlace(y);
    else if (window.location.hash.length > 1) scrollToSection(window.location.hash.slice(1));
  }, []);

  // Zero-lag SPA navigation: intercept internal <a> clicks + handle browser Back/Forward
  useEffect(() => {
    const onPopState = (e) => {
      // By now the address has changed but the old page is still on screen: note its place first
      rememberPlace();
      const nextId = e.state?.vyId;
      entryId = nextId || newEntryId();
      if (!nextId) window.history.replaceState({ ...(e.state || {}), vyId: entryId }, '');
      startTransition(() => {
        setPath(normalizePath(window.location.pathname));
      });
      const y = places[entryId];
      if (y === undefined && window.location.hash.length > 1) scrollToSection(window.location.hash.slice(1));
      else setTimeout(() => returnToPlace(y || 0), 30);
    };

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:')
      ) {
        return;
      }

      let url;
      try {
        url = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith('/api/')) return;

      e.preventDefault();
      navigateTo(url);
    };

    // Prefetch lazy page chunk immediately on hover/touchstart for 0ms switching
    const onHover = (e) => {
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref.startsWith('/')) return;
      prefetchRoute(rawHref.split(/[?#]/)[0]);
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onClick);
    document.addEventListener('pointerenter', onHover, true);
    document.addEventListener('touchstart', onHover, { passive: true, capture: true });
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick);
      document.removeEventListener('pointerenter', onHover, true);
      document.removeEventListener('touchstart', onHover, true);
    };
  }, [navigateTo]);

  // Background-warm primary public routes during browser idle time so switching is instantaneous
  useEffect(() => {
    if (isAdminRoute) return undefined;
    const warm = () => {
      loadAbout();
      loadOurWork();
      loadLearning();
      loadDonate();
      loadApps();
      loadGallery();
      loadTestimonials();
      loadJoinUs();
      loadMatchingDonations();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 2200 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(warm, 1200);
    return () => clearTimeout(timer);
  }, [isAdminRoute]);

  useEffect(() => {
    const title = isAdminRoute
      ? 'Admin Studio | Vyoma USA'
      : page
      ? `${page.title} | Vyoma USA`
      : 'Vyoma USA | Preserving Knowledge. Connecting Generations.';
    const description =
      page?.description ||
      'Vyoma Sanskrit E-Learning Inc. is a U.S. non-profit educational organization making Sanskrit education accessible through technology, teaching and community initiatives.';
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${window.location.origin}${path}`);
  }, [path, page, isAdminRoute]);

  return (
    <SiteContentProvider>
      <SeoGeoTracker path={path} isAdminRoute={isAdminRoute} />
      {isAdminRoute ? (
        <Suspense fallback={<PageFallback />}>
          <AdminPanel />
        </Suspense>
      ) : (
        <>
          <LogoIntro />
          <PublicLayout activePath={path}>
            <Suspense fallback={<PageFallback />}>
              {path === '/' ? (
                <Home />
              ) : path === '/gallery' ? (
                <Gallery />
              ) : path === '/courses' || path === '/learning' ? (
                <Learning />
              ) : path === '/testimonials' ? (
                <Testimonials />
              ) : path === '/apps' ? (
                <Apps />
              ) : path === '/our-work' || path.startsWith('/our-work/') ? (
                <OurWork />
              ) : path === '/join-us' || path === '/volunteer' || path === '/membership' || path === '/contact' ? (
                <JoinUs path={path} />
              ) : path === '/donate' ? (
                <Donate />
              ) : path === '/matching-donations' || path === '/matching-donation' ? (
                <MatchingDonations />
              ) : path === '/matching-confirm' ? (
                <MatchingConfirm />
              ) : path === '/about' || path.startsWith('/about/') ? (
                <About />
              ) : path === '/privacy-policy' || path === '/privacy' ? (
                <PrivacyPolicy />
              ) : (
                <NotFound />
              )}
            </Suspense>
          </PublicLayout>
        </>
      )}
    </SiteContentProvider>
  );
}
