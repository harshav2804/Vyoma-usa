import { Suspense, lazy, startTransition, useCallback, useEffect, useState } from 'react';
import { SiteContentProvider } from '../context/SiteContentContext';
import SeoGeoTracker from '../components/common/SeoGeoTracker';
import LogoIntro from '../components/common/LogoIntro';
import PublicLayout from '../layouts/PublicLayout';
import Home from '../pages/public/Home';
import SmartImage from '../components/common/SmartImage';
import Button from '../components/common/Button';
import { LINKS, SITE_PAGES, IMAGES } from '../utils/constants';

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

function PageFallback() {
  return (
    <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: '#0756A6', fontWeight: 700 }}>
      Loading…
    </div>
  );
}

function RoutePage({ page, path }) {
  const related = Object.entries(SITE_PAGES).filter(([href]) => href !== path && href.startsWith(`${path}/`));
  const primaryHref = path === '/donate' ? LINKS.donate : path === '/learning' ? LINKS.sanskritFromHome : path === '/contact' ? 'mailto:support@vyomausa.org' : '/contact';
  const primaryLabel = path === '/donate' ? 'Donate to Vyoma' : path === '/learning' ? 'Explore Sanskrit From Home' : path === '/contact' ? 'Email Vyoma' : 'Connect with Vyoma';

  return (
    <div className="route-page">
      <section className="route-page__hero" aria-labelledby="route-title">
        <SmartImage image={IMAGES.manuscriptNepal} sizes="100vw" priority className="route-page__image" />
        <div className="route-page__veil" aria-hidden="true" />
        <div className="container route-page__copy">
          <p className="route-page__eyebrow">{page.eyebrow}</p>
          <h1 id="route-title">{page.title}</h1>
          <p>{page.description}</p>
          <Button href={primaryHref} variant="light" size="lg" external={path === '/donate' || path === '/learning'}>{primaryLabel}</Button>
        </div>
      </section>
      <section className="route-page__body section">
        <div className="container route-page__body-inner">
          <p className="route-page__breadcrumb"><a href="/">Home</a><span>/</span>{page.title}</p>
          <div className="route-page__statement">
            <p className="editorial-heading__eyebrow">Vyoma Sanskrit E-Learning Inc.</p>
            <h2>Preserving knowledge.<br /><em>Connecting generations.</em></h2>
          </div>
          <div className="route-page__aside">
            <p>Vyoma is a U.S. nonprofit educational organization supporting Sanskrit education through technology, teaching and community initiatives.</p>
            {related.length > 0 && <nav aria-label={`Related ${page.title} pages`}><h3>Explore this section</h3><ul>{related.map(([href, child]) => <li key={href}><a href={href}>{child.title}</a></li>)}</ul></nav>}
            <a className="text-link" href="/contact">Questions? Contact our team <i aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </div>
  );
}

function NotFound() {
  return <section className="route-page__not-found"><p className="editorial-heading__eyebrow">Page not found</p><h1>Let’s find your way.</h1><Button href="/" variant="primary">Return to the homepage</Button></section>;
}

export default function App() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));
  const isAdminRoute = path === '/vyomaadmin' || path.startsWith('/vyomaadmin/');
  const page = SITE_PAGES[path];

  const navigateTo = useCallback((urlObj, replace = false) => {
    const nextPath = normalizePath(urlObj.pathname);
    const fullTarget = `${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
    const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (fullTarget !== currentFull) {
      if (replace) {
        window.history.replaceState(null, '', fullTarget);
      } else {
        window.history.pushState(null, '', fullTarget);
      }
    }

    startTransition(() => {
      setPath(nextPath);
    });

    if (urlObj.hash) {
      const targetId = urlObj.hash.slice(1);
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
      });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, []);

  // Zero-lag SPA navigation: intercept internal <a> clicks + handle browser Back/Forward
  useEffect(() => {
    const onPopState = () => {
      startTransition(() => {
        setPath(normalizePath(window.location.pathname));
      });
      if (!window.location.hash) {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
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
      'Vyoma Sanskrit E-Learning Inc. is a U.S. nonprofit educational organization making Sanskrit education accessible through technology, teaching and community initiatives.';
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
              ) : page ? (
                <RoutePage page={page} path={path} />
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
