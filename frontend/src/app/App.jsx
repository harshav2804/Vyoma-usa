import { Suspense, lazy, useEffect } from 'react';
import { SiteContentProvider } from '../context/SiteContentContext';
import LogoIntro from '../components/common/LogoIntro';
import PublicLayout from '../layouts/PublicLayout';
import Home from '../pages/public/Home';
import SmartImage from '../components/common/SmartImage';
import Button from '../components/common/Button';
import { LINKS, SITE_PAGES, IMAGES } from '../utils/constants';

const Gallery = lazy(() => import('../pages/public/Gallery'));
const Learning = lazy(() => import('../pages/public/Learning'));
const Testimonials = lazy(() => import('../pages/public/Testimonials'));
const Apps = lazy(() => import('../pages/public/Apps'));
const OurWork = lazy(() => import('../pages/public/OurWork'));
const JoinUs = lazy(() => import('../pages/public/JoinUs'));
const Donate = lazy(() => import('../pages/public/Donate'));
const MatchingDonations = lazy(() => import('../pages/public/MatchingDonations'));
const About = lazy(() => import('../pages/public/About'));
const AdminPanel = lazy(() => import('../pages/admin/AdminPanel'));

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
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = path === '/admin' || path.startsWith('/admin/');
  const page = SITE_PAGES[path];
  useEffect(() => {
    const title = isAdminRoute
      ? 'Admin Studio | Vyoma USA'
      : page
      ? `${page.title} | Vyoma USA`
      : 'Vyoma USA | Preserving Knowledge. Connecting Generations.';
    const description = page?.description || 'Vyoma Sanskrit E-Learning Inc. is a U.S. nonprofit educational organization making Sanskrit education accessible through technology, teaching and community initiatives.';
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${window.location.origin}${path}`);
  }, [path, page, isAdminRoute]);

  return (
    <SiteContentProvider>
      {isAdminRoute ? (
        <Suspense fallback={<PageFallback />}>
          <AdminPanel />
        </Suspense>
      ) : (
        <>
          <LogoIntro />
          <PublicLayout>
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
                <JoinUs />
              ) : path === '/donate' ? (
                <Donate />
              ) : path === '/matching-donations' || path === '/matching-donation' ? (
                <MatchingDonations />
              ) : path === '/about' || path.startsWith('/about/') ? (
                <About />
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
