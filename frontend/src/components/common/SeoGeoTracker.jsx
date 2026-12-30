import { useEffect, useRef } from 'react';
import { DEFAULT_SEO, useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';
import { SITE_PAGES } from '../../utils/constants';
import { deepWithLiveCounts } from '../../utils/liveCounts';

const VISITOR_ID_KEY = 'vyoma_usa_vid_v1';

function getOrCreateVisitorId() {
  try {
    let id = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return `v_${Date.now().toString(36)}`;
  }
}

function upsertMeta(selector, attrName, attrValue, content) {
  if (!content) return;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function SeoGeoTracker({ path, isAdminRoute }) {
  const { content, liveStats } = useSiteContent();
  const lastTrackedRef = useRef('');

  // 1. Exact Visitor Analytics Tracking (skips /admin & avoids duplicate fire on same path)
  useEffect(() => {
    if (isAdminRoute) return;
    if (lastTrackedRef.current === path) return;
    lastTrackedRef.current = path;

    const visitorId = getOrCreateVisitorId();
    cmsApi.trackVisit({
      path,
      visitorId,
      referrer: document.referrer || '',
    });
  }, [path, isAdminRoute]);

  // 2. Dynamic SEO + GEO Meta Tags & Schema.org JSON-LD Structured Data
  useEffect(() => {
    const seo = deepWithLiveCounts({ ...DEFAULT_SEO, ...(content.seo || {}) }, liveStats);
    const page = SITE_PAGES[path];
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${path === '/' ? '' : path}`;

    const title = isAdminRoute
      ? 'Admin Studio | Vyoma USA'
      : page
      ? `${page.title} | Vyoma USA`
      : seo.siteTitle;

    const description = isAdminRoute
      ? 'Vyoma USA Content Management Studio'
      : page?.description || seo.metaDescription;

    const ogImage = seo.ogImage?.startsWith('http') ? seo.ogImage : `${origin}${seo.ogImage || ''}`;

    document.title = title;
    upsertMeta('meta[name="description"]', 'name', 'description', description);
    upsertMeta('meta[name="keywords"]', 'name', 'keywords', seo.keywords);
    upsertMeta('meta[name="robots"]', 'name', 'robots', isAdminRoute ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    upsertMeta('meta[name="geo.region"]', 'name', 'geo.region', seo.geoRegion);
    upsertMeta('meta[name="geo.placename"]', 'name', 'geo.placename', seo.geoPlace);
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
    upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Vyoma Sanskrit E-Learning Inc.');
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', ogImage);
    upsertMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    if (isAdminRoute) return;

    // Build authoritative Schema.org JSON-LD graph for Google SEO & AI GEO engines
    const graph = [
      {
        '@type': ['NGO', 'EducationalOrganization'],
        '@id': `${origin}/#organization`,
        name: content.org?.legalName || 'Vyoma Sanskrit E-Learning Inc.',
        alternateName: 'Vyoma USA',
        url: origin,
        logo: `${origin}/assets/images/vyoma-logo-official.png`,
        email: content.org?.email || 'support@vyomausa.org',
        taxID: content.org?.ein || '84-2818659',
        nonprofitStatus: 'Nonprofit501c3',
        description: seo.geoSummary || seo.metaDescription,
        areaServed: 'US',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '479, Wilson St',
          addressLocality: 'Ferndale',
          addressRegion: 'MI',
          postalCode: '48220',
          addressCountry: 'US',
        },
        sameAs: [
          'https://www.sanskritfromhome.org/',
          'https://vyoma.org/',
        ],
        knowsAbout: [
          'Sanskrit E-Learning',
          'Indian Knowledge Systems',
          'Vyakarana',
          'Vedanta',
          'Bhagavad Gita',
          `${liveStats.coursesText} Online Sanskrit Courses`,
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: 'Vyoma USA',
        publisher: { '@id': `${origin}/#organization` },
      },
    ];

    // Add FAQPage JSON-LD on Donate & Matching pages
    if ((path === '/donate' || path === '/matching-donations') && Array.isArray(content.donationFaqs) && content.donationFaqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: content.donationFaqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      });
    }

    // Add Event JSON-LD for active upcoming events on Home
    if (path === '/' && Array.isArray(content.events)) {
      const activeEvents = content.events.filter((ev) => ev && ev.active !== false && ev.title);
      activeEvents.slice(0, 6).forEach((ev) => {
        graph.push({
          '@type': 'Event',
          name: ev.title,
          description: ev.description || `${ev.title} hosted by Vyoma Sanskrit E-Learning Inc.`,
          location: {
            '@type': 'Place',
            name: ev.location || 'Online / USA',
          },
          organizer: { '@id': `${origin}/#organization` },
          ...(ev.image ? { image: ev.image } : {}),
        });
      });
    }

    const scriptId = 'vyoma-seo-geo-jsonld';
    let scriptEl = document.getElementById(scriptId);
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  }, [path, isAdminRoute, content.seo, content.org, content.events, content.donationFaqs, liveStats]);

  return null;
}

