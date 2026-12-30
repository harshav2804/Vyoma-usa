import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cmsApi, getAuthToken, setAuthToken, setVaultToken } from '../services/cmsApi';
import {
  FOUNDING_MEMBERS,
  IMAGES,
  LINKS,
  MEDIA_BASE,
  mongoMedia,
  ORG,
  PATRONS,
  STATS,
  SUPPORTERS,
} from '../utils/constants';
import { deepWithLiveCounts, liveStatKey, newestStats } from '../utils/liveCounts';
import { fixSiteText } from '../utils/textFixes';

const STORAGE_KEY = 'vyoma_usa_cms_content_v2';
const AUTH_CREDS_KEY = 'vyoma_usa_admin_creds_v1';
const AUTH_SESSION_KEY = 'vyoma_usa_admin_session_v1';

const OLD_WHY_SANSKRIT_SLIDE = '6b0e51edbd291c5db1e2591d';
const WHY_SANSKRIT_SLIDE = '/assets/images/why-sanskrit-slide.jpg';

const OLD_SITE_PAGES = {
  3: '/privacy-policy',
  233: '/courses',
  331: '/apps',
  229603: '/testimonials',
  230043: '/matching-donations',
};

// Rewrite any stored /api/media/<id> origin to the current environment's MEDIA_BASE
function normalizeMediaUrls(value) {
  if (typeof value === 'string') {
    // Links to the old WordPress site stop working once this site takes over vyomausa.org
    if (value.includes('vyomausa.org/?page_id=')) {
      const id = value.split('page_id=')[1].match(/^\d+/)?.[0];
      if (OLD_SITE_PAGES[id]) return OLD_SITE_PAGES[id];
    }
    const match = value.match(/\/api\/media\/([a-f0-9]{24})$/i);
    if (match) {
      // The old "Why Sanskrit" slide had wording mistakes; the corrected slide ships with the website
      if (match[1] === OLD_WHY_SANSKRIT_SLIDE) return WHY_SANSKRIT_SLIDE;
      return `${MEDIA_BASE}${match[1]}`;
    }
    return fixSiteText(value);
  }
  if (Array.isArray(value)) return value.map(normalizeMediaUrls);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = normalizeMediaUrls(value[k]);
    return out;
  }
  return value;
}

export const DEFAULT_THEME = {
  primaryColor: '#0756A6',
  accentColor: '#2389D1',
  fontFamily: 'Shobhika',
};

export const DEFAULT_SEO = {
  siteTitle: 'Vyoma USA | Preserving Sanskrit Heritage Worldwide',
  metaDescription:
    'Vyoma Sanskrit E-Learning Inc. is a U.S. 501(c)(3) non-profit educational organization making authentic Sanskrit education accessible through {courses} online courses, mobile apps, and community initiatives.',
  keywords:
    'Vyoma USA, Sanskrit e-learning, learn Sanskrit online, 501c3 Sanskrit nonprofit, Sanskrit From Home, employer matching donations, Sanskrit courses USA',
  ogImage: '/assets/images/vyoma-hero-reference-background-lettered.jpg',
  geoRegion: 'US-MI',
  geoPlace: 'Ferndale, Michigan, USA',
  geoSummary:
    'Vyoma Sanskrit E-Learning Inc. (EIN 84-2818659) is a 501(c)(3) non-profit public charity based in Ferndale, Michigan, USA, delivering {courses} online Sanskrit courses to {learners} learners worldwide.',
};

export const THEME_FONT_OPTIONS = [
  { id: 'Shobhika', label: 'Shobhika (Official Vyoma Default)', css: "'Shobhika', serif", google: '' },
  { id: 'Noto Serif Devanagari', label: 'Noto Serif + Devanagari', css: "'Noto Serif Devanagari', 'Noto Serif', Georgia, serif", google: 'Noto+Serif:wght@400;600;700&family=Noto+Serif+Devanagari:wght@400;600;700' },
  { id: 'Merriweather', label: 'Merriweather (Editorial Serif)', css: "'Merriweather', 'Shobhika', Georgia, serif", google: 'Merriweather:wght@400;700;900' },
  { id: 'Lora', label: 'Lora (Classic Academic)', css: "'Lora', 'Shobhika', Georgia, serif", google: 'Lora:wght@400;600;700' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Modern Clean)', css: "'Plus Jakarta Sans', 'Shobhika', sans-serif", google: 'Plus+Jakarta+Sans:wght@400;600;700;800' },
  { id: 'Inter', label: 'Inter (Minimal Institutional)', css: "'Inter', 'Shobhika', sans-serif", google: 'Inter:wght@400;600;700;800' },
];

export const DEFAULT_ADMIN_CREDS = {
  username: 'admin',
  password: 'vyoma@2026',
};

export const DEFAULT_SANSKRIT_VERSES = [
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

export const DEFAULT_GALLERY_ALBUMS = [
  { id: 'tour-2024', label: 'USA Tour 2024' },
  { id: 'tour-2018', label: 'USA Tour 2018' },
];

export const DEFAULT_DONATION_TIERS = [
  { id: 'tier-1', amount: '$25', impact: 'Supports free online Sanskrit learning materials and audio stotra lessons.' },
  { id: 'tier-2', amount: '$50', impact: 'Helps sustain live weekly Sanskrit webinars for learners of all ages.' },
  { id: 'tier-3', amount: '$100', impact: 'Helps fund children’s Sanskrit workshops and family learning camps across the U.S.' },
  { id: 'tier-4', amount: '$250', impact: 'Supports e-learning platform engineering, mobile apps, and digital archives.' },
  { id: 'tier-5', amount: '$500', impact: 'Co-sponsors university discourses and board-approved Sanskrit research projects.' },
];

export const DEFAULT_DONATION_FAQS = [
  {
    id: 'faq-1',
    q: 'Is my donation tax-deductible in the United States?',
    a: 'Yes. Vyoma Sanskrit E-Learning Inc. is a 501(c)(3) non-profit, non-religious, and non-political public charity. Your contributions are tax-deductible to the extent allowed by U.S. law (EIN: 84-2818659).',
  },
  {
    id: 'faq-2',
    q: 'Which donation method has zero processing fees?',
    a: 'Zelle Digital Payment (+1 (513) 334-7274) has zero processing fees, meaning 100% of your gift goes directly toward Vyoma USA’s Sanskrit education mission.',
  },
  {
    id: 'faq-3',
    q: 'How do I submit an Employer Matching Donation?',
    a: 'Look up "Vyoma Sanskrit E-Learning Inc." or EIN "84-2818659" in your company’s matching-gifts portal (such as Benevity, CyberGrants, or YourCause), or follow our official Employer Matching guide.',
  },
  {
    id: 'faq-4',
    q: 'Where does my contribution go?',
    a: 'Your generosity supports free and accessible online Sanskrit courses ({courses} courses), mobile apps, live webinars, children’s Sanskrit camps, university discourses, and board-approved academic research projects.',
  },
];

export const DEFAULT_MATCHING_COMPANIES = [
  { id: 'mc-1', name: 'Google', domain: 'google.com', program: '1:1 Gift & Volunteer Match' },
  { id: 'mc-2', name: 'Microsoft', domain: 'microsoft.com', program: '1:1 Gift + $25/hr Volunteer' },
  { id: 'mc-3', name: 'Apple', domain: 'apple.com', program: '1:1 Gift & Volunteer Match' },
  { id: 'mc-4', name: 'NVIDIA', domain: 'nvidia.com', program: 'Corporate Gift Match' },
  { id: 'mc-5', name: 'Johnson & Johnson', domain: 'jnj.com', program: 'Corporate Gift Match' },
  { id: 'mc-6', name: 'Cisco', domain: 'cisco.com', program: 'Gift & Volunteer Match' },
  { id: 'mc-7', name: 'Oracle', domain: 'oracle.com', program: 'Corporate Gift Match' },
  { id: 'mc-8', name: 'Qualcomm', domain: 'qualcomm.com', program: 'Corporate Gift Match' },
  { id: 'mc-9', name: 'Intel Foundation', domain: 'intel.com', program: 'Gift & Volunteer Grants' },
  { id: 'mc-10', name: 'SAP', domain: 'sap.com', program: 'Corporate Gift Match' },
  { id: 'mc-11', name: 'Samsung', domain: 'samsung.com', program: 'Corporate Gift Match' },
  { id: 'mc-12', name: 'Applied Materials', domain: 'appliedmaterials.com', program: 'Corporate Gift Match' },
  { id: 'mc-13', name: 'Palo Alto Networks', domain: 'paloaltonetworks.com', program: 'Corporate Gift Match' },
  { id: 'mc-14', name: 'Verizon', domain: 'verizon.com', program: 'Gift & Volunteer Match' },
  { id: 'mc-15', name: 'Comcast', domain: 'comcast.com', program: 'Corporate Gift Match' },
  { id: 'mc-16', name: 'Netflix', domain: 'netflix.com', program: 'Corporate Gift Match' },
  { id: 'mc-17', name: 'U.S. Bank Foundation', domain: 'usbank.com', program: 'Foundation Gift Match' },
  { id: 'mc-18', name: 'RBC', domain: 'rbc.com', program: 'Corporate Gift Match' },
  { id: 'mc-19', name: 'HPI', domain: 'hp.com', program: 'Corporate Gift Match' },
  { id: 'mc-20', name: 'CDK Global', domain: 'cdkglobal.com', program: 'Corporate Gift Match' },
  { id: 'mc-21', name: 'Abbott Laboratories – EGC', domain: 'abbott.com', program: 'Employee Giving Campaign' },
  { id: 'mc-22', name: 'Genentech', domain: 'gene.com', program: 'Corporate Gift Match' },
];

export const DEFAULT_GALLERY = [
  { id: 'g1', src: mongoMedia('6b0e51ecbd291c5db1e2591a'), title: 'Leadership Lessons from Indic Texts', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g2', src: mongoMedia('6b0e51f0bd291c5db1e25953'), title: 'Leadership Lessons on Rāmāyaṇa', place: 'Google · Mountain View, CA', album: 'tour-2024', tag: 'Corporate & Talks' },
  { id: 'g3', src: mongoMedia('6b0e51f0bd291c5db1e25956'), title: 'Management Lessons from Sundarakāṇḍa', place: 'University of Texas · Austin, TX', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g4', src: mongoMedia('6b0e51f0bd291c5db1e25959'), title: 'Children’s Sanskrit Summer Camp', place: 'Austin · Round Rock, TX', album: 'tour-2024', tag: 'Youth & Community' },
  { id: 'g5', src: mongoMedia('6b0e51f1bd291c5db1e2595c'), title: 'Nine Gems from Sundarakāṇḍa', place: 'Chinmaya Mission · Andover, MA', album: 'tour-2024', tag: 'Youth & Community' },
  { id: 'g6', src: mongoMedia('6b0e51f1bd291c5db1e2595f'), title: 'Power of Sanskrit & Indian Knowledge Systems', place: 'Vyoma USA · IKS Session', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g7', src: mongoMedia('6b0e51f1bd291c5db1e25962'), title: 'Interactive Discourse at MIT', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g8', src: mongoMedia('6b0e51f2bd291c5db1e25965'), title: 'Engaged Audience at Google Mountain View', place: 'Google · Mountain View, CA', album: 'tour-2024', tag: 'Corporate & Talks' },
  { id: 'g9', src: mongoMedia('6b0e51f2bd291c5db1e25968'), title: 'Young Learners in Austin Camp', place: 'Austin · Round Rock, TX', album: 'tour-2024', tag: 'Youth & Community' },
  { id: 'g10', src: mongoMedia('6b0e51f2bd291c5db1e2596b'), title: 'Indic Texts & Leadership Session', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g11', src: mongoMedia('6b0e51f3bd291c5db1e2596e'), title: 'MIT Campus Gathering', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g12', src: mongoMedia('6b0e51f3bd291c5db1e25971'), title: 'Q&A with Scholars & Students', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
  { id: 'g13', src: mongoMedia('6b0e51f3bd291c5db1e25974'), title: 'Community Sanskrit Discourse', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g14', src: mongoMedia('6b0e51f3bd291c5db1e25977'), title: 'Interactive Sanskrit Workshop', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g15', src: mongoMedia('6b0e51f3bd291c5db1e2597a'), title: 'Evening Satsang & Sanskrit Talk', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g16', src: mongoMedia('6b0e51f3bd291c5db1e2597d'), title: 'Scholars & Families Session', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g17', src: mongoMedia('6b0e51f3bd291c5db1e25980'), title: 'Morning Sanskrit Chanting & Study', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g18', src: mongoMedia('6b0e51f4bd291c5db1e25983'), title: 'Vyoma USA Community Gathering', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g19', src: mongoMedia('6b0e51f4bd291c5db1e25986'), title: 'Outreach Discourse & Fellowship', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  { id: 'g20', src: mongoMedia('6b0e51f4bd291c5db1e25989'), title: 'Concluding Session — USA Tour 2018', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
];

export const DEFAULT_TESTIMONIALS = [
  { id: 1, src: mongoMedia('6b0e51f4bd291c5db1e2598c'), title: 'Learner Reflection I', category: 'Learner Voice' },
  { id: 2, src: mongoMedia('6b0e51f4bd291c5db1e2598f'), title: 'Learner Reflection II', category: 'Learner Voice' },
  { id: 3, src: mongoMedia('6b0e51f4bd291c5db1e25992'), title: 'Learner Reflection III', category: 'Learner Voice' },
  { id: 4, src: mongoMedia('6b0e51f5bd291c5db1e25995'), title: 'Learner Reflection IV', category: 'Community Story' },
  { id: 5, src: mongoMedia('6b0e51f5bd291c5db1e25998'), title: 'Learner Reflection V', category: 'Community Story' },
  { id: 6, src: mongoMedia('6b0e51f5bd291c5db1e2599b'), title: 'Learner Reflection VI', category: 'Community Story' },
  { id: 7, src: mongoMedia('6b0e51f5bd291c5db1e2599e'), title: 'Learner Reflection VII', category: 'Global Impact' },
  { id: 8, src: mongoMedia('6b0e51f5bd291c5db1e259a1'), title: 'Learner Reflection VIII', category: 'Global Impact' },
  { id: 9, src: mongoMedia('6b0e51f5bd291c5db1e259a4'), title: 'Learner Reflection IX', category: 'Global Impact' },
  { id: 10, src: mongoMedia('6b0e51f6bd291c5db1e259a7'), title: 'Learner Reflection X', category: 'Featured Reflection' },
  { id: 11, src: mongoMedia('6b0e51f6bd291c5db1e259aa'), title: 'Learner Reflection XI', category: 'Featured Reflection' },
];

export const DEFAULT_APPS = [
  {
    sl: 1,
    name: 'Sanskrit From Home',
    displayName: 'Sanskrit From Home',
    tagline: 'Vyoma’s Official Mobile Gurukulam',
    description:
      'Carry {courses} structured Sanskrit courses, live webinars, audio lessons, chanting practice, and self-paced study paths wherever you go—beautifully synced across iOS, Android, and Web.',
    googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.edmingle.vyoma&hl=en&gl=US',
    googlePlayBadge: mongoMedia('6b0e51f6bd291c5db1e259ad'),
    appStoreUrl: 'https://apps.apple.com/in/app/sanskrit-from-home/id6446798898',
    appStoreBadge: mongoMedia('6b0e51f6bd291c5db1e259b0'),
    artwork: IMAGES.sfhPlatform.src,
  },
];

export const DEFAULT_PORTALS = [
  {
    id: 'p1',
    num: '01',
    tag: 'E-Learning Platform',
    title: 'Sanskrit From Home',
    urlLabel: 'sanskritfromhome.org',
    href: 'https://www.sanskritfromhome.org/',
    image: IMAGES.sfhPlatform.src,
    description:
      'Live and pre-recorded Sanskrit courses in stotras, grammar (vyākaraṇa), Vedānta, and yoga—accessible to learners of every age and background.',
    secondaryHref: '/courses',
    secondaryLabel: 'Browse {courses} Courses',
    featured: true,
    tone: 'sapphire',
  },
  {
    id: 'p2',
    num: '02',
    tag: 'Parent Foundation',
    title: 'Vyoma Linguistic Labs Foundation',
    urlLabel: 'vyoma.org',
    href: 'https://vyoma.org/',
    image: IMAGES.vyomaFoundation.src,
    description:
      'Main foundation portal for Sanskrit e-learning, scholarly research, digital innovations, and global cultural preservation programs.',
    featured: true,
    tone: 'porcelain',
  },
  {
    id: 'p3',
    num: '03',
    tag: 'Open Directory',
    title: 'Where Sanskrit',
    urlLabel: 'vyoma.org/where-sanskrit',
    href: 'https://vyoma.org/where-sanskrit/',
    image: IMAGES.vyomaIksCourse.src,
    description:
      'Curated directory of Sanskrit text repositories, dictionaries, computational tools, fonts, and learning resources.',
    featured: false,
  },
  {
    id: 'p4',
    num: '04',
    tag: 'Catalog & Media',
    title: 'Digital Sanskrit Guru',
    urlLabel: 'digitalsanskritguru.com',
    href: 'https://digitalsanskritguru.com/product-catalog/',
    image: IMAGES.dsgCatalog.src,
    description:
      'Product catalog for e-learning bundles, USB/pendrive versions, books, and interactive Sanskrit learning games.',
    featured: false,
  },
  {
    id: 'p5',
    num: '05',
    tag: 'Mobile Learning',
    title: 'Vyoma Sanskrit E-Learning Inc.',
    urlLabel: 'vyomausa.org · Apps',
    href: '/apps',
    image: IMAGES.sfhMobileApp.src,
    secondaryHref: '/apps',
    secondaryLabel: 'View Apps Page',
    description:
      'Official Vyoma Saṃskṛta-Sevā mobile apps including Sanskrit From Home on Google Play Store and Apple iOS App Store.',
    featured: false,
  },
];

export const DEFAULT_SITE_CONTENT = {
  hero: {
    eyebrowWords: ['संस्कृतम्', 'संस्कृतिः', 'संस्कारः'],
    title: 'Teaching Sanskrit to All.',
    lead: 'Support Vyoma Sanskrit E-Learning Inc., a non-profit, non-religious, and non-political educational organization preserving 3,500+ years of Sanskrit heritage by connecting teachers, learners, and scholars worldwide through e-learning.',
    primaryCta: 'Donate Now',
    secondaryCta: 'Annual Scheme',
    backgroundImage: '/assets/images/vyoma-hero-reference-background-lettered.jpg',
  },
  about: {
    heroTitle: 'Preserving Sanskrit heritage for every generation.',
    heroLead:
      'Vyoma Sanskrit E-Learning Inc. is a U.S. 501(c)(3) non-profit educational organization dedicated to teaching Sanskrit to the public at large through modern e-learning tools, live instruction, and community outreach.',
    homeTitle: 'Rooted in Sanskrit heritage, built for every learner.',
    membershipStatement:
      'Membership is open to anyone without discrimination on the basis of race, sex, gender, disability, age, sexual orientation, political, veteran or religious affiliation/status and membership is free.',
    missionImage: IMAGES.mitTalk.src,
  },
  org: { ...ORG },
  links: { ...LINKS },
  stats: STATS.map((s) => ({ ...s })),
  sanskritVerses: DEFAULT_SANSKRIT_VERSES,
  patrons: PATRONS.map((p, i) => ({ id: `pat-${i + 1}`, ...p })),
  supporters: SUPPORTERS.map((s, i) => ({ id: `sup-${i + 1}`, ...s })),
  foundingMembers: FOUNDING_MEMBERS.map((m, i) => ({ id: `fm-${i + 1}`, ...m })),
  galleryAlbums: DEFAULT_GALLERY_ALBUMS,
  gallery: DEFAULT_GALLERY,
  featuredVideo: {
    title: 'Why Sanskrit?',
    eyebrow: 'Official Documentary Playlist',
    subtitle: 'Hear directly from students, scholars & leaders across America',
    description:
      'Explore Vyoma USA’s curated video anthology featuring learners and educators sharing how Sanskrit deepens clarity of thought, connects generations, and enriches everyday life.',
    image: WHY_SANSKRIT_SLIDE,
    playlistUrl: 'https://www.youtube.com/playlist?list=PLmozlYyYE-ESTXKV5sCbribDYhNuVyLJP',
  },
  testimonials: DEFAULT_TESTIMONIALS,
  apps: DEFAULT_APPS,
  portals: DEFAULT_PORTALS,
  courses: [],
  donationTiers: DEFAULT_DONATION_TIERS,
  donationFaqs: DEFAULT_DONATION_FAQS,
  matchingCompanies: DEFAULT_MATCHING_COMPANIES,
  events: [],
  theme: DEFAULT_THEME,
  seo: DEFAULT_SEO,
};

function loadSavedContent() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_CONTENT;
    const parsed = normalizeMediaUrls(JSON.parse(raw));
    return {
      ...DEFAULT_SITE_CONTENT,
      ...parsed,
      hero: { ...DEFAULT_SITE_CONTENT.hero, ...(parsed.hero || {}) },
      about: { ...DEFAULT_SITE_CONTENT.about, ...(parsed.about || {}) },
      org: { ...DEFAULT_SITE_CONTENT.org, ...(parsed.org || {}) },
      links: { ...DEFAULT_SITE_CONTENT.links, ...(parsed.links || {}) },
      featuredVideo: { ...DEFAULT_SITE_CONTENT.featuredVideo, ...(parsed.featuredVideo || {}) },
      theme: { ...DEFAULT_THEME, ...(parsed.theme || {}) },
      seo: { ...DEFAULT_SEO, ...(parsed.seo || {}) },
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

function loadCreds() {
  try {
    const raw = window.localStorage.getItem(AUTH_CREDS_KEY);
    return raw ? { ...DEFAULT_ADMIN_CREDS, ...JSON.parse(raw) } : DEFAULT_ADMIN_CREDS;
  } catch {
    return DEFAULT_ADMIN_CREDS;
  }
}

/**
 * Compresses an uploaded image File into a compact JPEG Data URL (max 1200px)
 * so photos upload cleanly and persist smoothly in localStorage.
 */
export function readAndCompressImage(file, maxWidth = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Shrinks a photo before it is uploaded (max 1600px), so many large phone photos never make pages slow.
 * Keeps the original when it is already small, is an SVG / GIF, or cannot be read by the browser.
 */
export async function shrinkPhoto(file, maxSide = 1600) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file?.type || '')) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (scale === 1 && file.size < 350 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    // WebP keeps transparent logos transparent
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.82));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type.split('/')[1].replace('jpeg', 'jpg');
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.${ext}`, { type: blob.type });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const SiteContentContext = createContext(null);

export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(() => loadSavedContent());
  const [creds, setCreds] = useState(() => loadCreds());
  // Only treat user as authenticated if a real JWT token exists (prevents ghost sessions that can't save to MongoDB)
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getAuthToken()));
  const [backendStatus, setBackendStatus] = useState('checking'); // 'mongodb-atlas' | 'local-fallback' | 'offline' | 'checking'
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [saveError, setSaveError] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const saveTimerRef = useRef(null);
  const pendingSaveRef = useRef(null);
  const latestContentRef = useRef(content);
  latestContentRef.current = content;

  // Hydrate live content, check backend/MongoDB Atlas health, and verify JWT session on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await cmsApi.getContent();
        if (!active) return;
        setBackendStatus(res.database || 'local-fallback');
        if (res.data && typeof res.data === 'object') {
          const remote = normalizeMediaUrls(res.data);
          const merged = {
            ...DEFAULT_SITE_CONTENT,
            ...remote,
            hero: { ...DEFAULT_SITE_CONTENT.hero, ...(remote.hero || {}) },
            about: { ...DEFAULT_SITE_CONTENT.about, ...(remote.about || {}) },
            org: { ...DEFAULT_SITE_CONTENT.org, ...(remote.org || {}) },
            links: { ...DEFAULT_SITE_CONTENT.links, ...(remote.links || {}) },
            featuredVideo: { ...DEFAULT_SITE_CONTENT.featuredVideo, ...(remote.featuredVideo || {}) },
          };
          setContent(merged);
          latestContentRef.current = merged;
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }

        // Verify stored JWT token against backend so expired/invalid sessions prompt clean re-login
        if (getAuthToken()) {
          try {
            const me = await cmsApi.me();
            if (active && me?.username) {
              setCreds((c) => ({ ...c, username: me.username }));
              setIsAuthenticated(true);
            }
          } catch (err) {
            if (active && /401|auth|token|expired|required/i.test(err?.message || '')) {
              setAuthToken('');
              setIsAuthenticated(false);
              try {
                window.localStorage.removeItem(AUTH_SESSION_KEY);
              } catch {
                // ignore
              }
            }
          }
        }
      } catch {
        if (active) setBackendStatus('offline');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const commitToBackend = useCallback(async (payload) => {
    const token = getAuthToken();
    if (!token) {
      setSaveState('error');
      setSaveError('Not authenticated with backend server. Please sign out and sign in again.');
      return false;
    }

    setSaveState('saving');
    setSaveError('');
    pendingSaveRef.current = null;
    try {
      const res = await cmsApi.saveContent(payload);
      setBackendStatus(res.database || 'local-fallback');
      setSaveState('saved');
      setSaveError('');
      return true;
    } catch (err) {
      const msg = err?.message || 'Failed to save changes to MongoDB Atlas';
      setSaveState('error');
      setSaveError(msg);
      if (/401|auth|token|expired|required/i.test(msg)) {
        setAuthToken('');
        setIsAuthenticated(false);
        try {
          window.localStorage.removeItem(AUTH_SESSION_KEY);
        } catch {
          // ignore
        }
      }
      return false;
    }
  }, []);

  // Flush any pending debounced save if user refreshes or closes the tab immediately after editing
  useEffect(() => {
    const onBeforeUnload = () => {
      if (pendingSaveRef.current && getAuthToken()) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        const payload = pendingSaveRef.current;
        pendingSaveRef.current = null;
        try {
          const apiBase =
            (typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_URL) ||
            (typeof window !== 'undefined' && window.location && window.location.port === '3000'
              ? 'http://localhost:5000/api'
              : typeof window !== 'undefined' && window.location
                ? `${window.location.origin}/api`
                : 'http://localhost:5000/api');
          fetch(`${apiBase}/content`, {
            method: 'PUT',
            keepalive: true,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${getAuthToken()}`,
            },
            body: JSON.stringify({ data: payload }),
          }).catch(() => {});
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Sync changes to localStorage + MongoDB Atlas API (immediate for add/remove, short 250ms debounce for typing to prevent keystroke lag)
  const persistContent = useCallback(
    (next, immediate = false) => {
      latestContentRef.current = next;

      const writeLocal = (data) => {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          setStorageWarning('');
        } catch {
          setStorageWarning('Browser storage is full, saving directly to MongoDB Atlas.');
        }
      };

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      if (immediate) {
        writeLocal(next);
        commitToBackend(next);
      } else {
        setSaveState('saving');
        pendingSaveRef.current = next;
        saveTimerRef.current = setTimeout(() => {
          writeLocal(latestContentRef.current);
          commitToBackend(latestContentRef.current);
        }, 250);
      }
    },
    [commitToBackend]
  );

  const saveNow = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    return commitToBackend(latestContentRef.current);
  }, [commitToBackend]);

  const updateSection = useCallback(
    (key, updater, options = {}) => {
      setContent((prev) => {
        const nextVal = typeof updater === 'function' ? updater(prev[key]) : updater;
        const next = { ...prev, [key]: nextVal };
        persistContent(next, Boolean(options.immediate));
        return next;
      });
    },
    [persistContent]
  );

  const replaceAllContent = useCallback(
    (nextObj) => {
      const merged = normalizeMediaUrls({ ...DEFAULT_SITE_CONTENT, ...nextObj });
      setContent(merged);
      persistContent(merged, true);
    },
    [persistContent]
  );

  // Explicit publish: saves draft to MongoDB Atlas + updates live website state ONLY when admin presses Save
  const publishContent = useCallback(
    async (nextObj) => {
      const merged = normalizeMediaUrls({
        ...DEFAULT_SITE_CONTENT,
        ...nextObj,
        hero: { ...DEFAULT_SITE_CONTENT.hero, ...(nextObj.hero || {}) },
        about: { ...DEFAULT_SITE_CONTENT.about, ...(nextObj.about || {}) },
        org: { ...DEFAULT_SITE_CONTENT.org, ...(nextObj.org || {}) },
        links: { ...DEFAULT_SITE_CONTENT.links, ...(nextObj.links || {}) },
        featuredVideo: { ...DEFAULT_SITE_CONTENT.featuredVideo, ...(nextObj.featuredVideo || {}) },
        theme: { ...DEFAULT_THEME, ...(nextObj.theme || {}) },
        seo: { ...DEFAULT_SEO, ...(nextObj.seo || {}) },
      });
      const ok = await commitToBackend(merged);
      if (ok) {
        setContent(merged);
        latestContentRef.current = merged;
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          setStorageWarning('');
        } catch {
          setStorageWarning('Browser storage is full, saved directly to MongoDB Atlas.');
        }
      }
      return ok;
    },
    [commitToBackend]
  );

  const resetAllContent = useCallback(async () => {
    setContent(DEFAULT_SITE_CONTENT);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    if (getAuthToken()) {
      try {
        await cmsApi.resetContent();
      } catch {
        // ignore if offline
      }
    }
    setStorageWarning('');
  }, []);

  const uploadPhoto = useCallback(async (file) => {
    // Signed-in admins always upload to the server. If that fails, show the error: embedding the photo
    // inside the page content instead would slow the website down for every visitor.
    if (getAuthToken()) {
      const res = await cmsApi.uploadImage(await shrinkPhoto(file));
      if (!res.url) throw new Error('Image upload failed. Please try again.');
      return res.url;
    }
    return readAndCompressImage(file);
  }, []);

  const login = useCallback(
    async (username, password, otp = '') => {
      try {
        const res = await cmsApi.login(username, password, otp);
        if (res.ok && res.requiresOtp) {
          return { ok: false, requiresOtp: true, message: '' };
        }
        if (res.ok && res.token) {
          setAuthToken(res.token);
          setIsAuthenticated(true);
          setCreds((c) => ({ ...c, username: res.username || username.trim() }));
          try {
            window.localStorage.setItem(AUTH_SESSION_KEY, 'true');
          } catch {
            // ignore
          }
          return { ok: true, requiresOtp: false, message: '' };
        }
        return { ok: false, requiresOtp: false, message: res.message || 'Invalid credentials.' };
      } catch (err) {
        return {
          ok: false,
          requiresOtp: Boolean(otp),
          message: err?.message || 'Unable to sign in. Please check your credentials and try again.',
        };
      }
    },
    []
  );

  const verifyEmailOtpLogin = useCallback(async (email, otp) => {
    try {
      const res = await cmsApi.verifyEmailOtp(email, otp);
      if (res.ok && res.token) {
        setAuthToken(res.token);
        if (res.vaultToken) setVaultToken(res.vaultToken);
        setIsAuthenticated(true);
        setCreds((c) => ({ ...c, username: res.username || email.trim().toLowerCase() }));
        try {
          window.localStorage.setItem(AUTH_SESSION_KEY, 'true');
        } catch {
          // ignore
        }
        return { ok: true, message: '' };
      }
      return { ok: false, message: res.message || 'Invalid 6-digit OTP.' };
    } catch (err) {
      return { ok: false, message: err?.message || 'OTP verification failed.' };
    }
  }, []);

  const loginWithEmailPassword = useCallback(async (email, password) => {
    try {
      const res = await cmsApi.loginWithPassword(email, password);
      if (res.ok && res.token) {
        setAuthToken(res.token);
        if (res.vaultToken) setVaultToken(res.vaultToken);
        setIsAuthenticated(true);
        setCreds((c) => ({ ...c, username: res.username || email.trim().toLowerCase() }));
        try {
          window.localStorage.setItem(AUTH_SESSION_KEY, 'true');
        } catch {
          // ignore
        }
        return { ok: true, message: '' };
      }
      return { ok: false, message: res.message || 'Invalid email or password.' };
    } catch (err) {
      return { ok: false, message: err?.message || 'Password sign-in failed.' };
    }
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setAuthToken('');
    try {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const updateCredentials = useCallback(async (newUsername, newPassword) => {
    const cleanUser = newUsername.trim() || DEFAULT_ADMIN_CREDS.username;
    const cleanPass = newPassword || DEFAULT_ADMIN_CREDS.password;
    if (getAuthToken()) {
      try {
        const res = await cmsApi.updateCredentials(cleanUser, cleanPass);
        if (res.token) setAuthToken(res.token);
      } catch {
        // ignore if offline
      }
    }
    const next = { username: cleanUser, password: cleanPass };
    setCreds(next);
    try {
      window.localStorage.setItem(AUTH_CREDS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  // Apply Live Theme Customizer (Main Brand Colour & Font Family) to the public website
  useEffect(() => {
    const theme = { ...DEFAULT_THEME, ...(content.theme || {}) };
    const root = document.documentElement;
    const fontMeta = THEME_FONT_OPTIONS.find((f) => f.id === theme.fontFamily) || THEME_FONT_OPTIONS[0];

    // Load Google Font stylesheet dynamically if a non-Shobhika font is chosen
    const fontLinkId = 'vyoma-custom-google-font';
    let linkEl = document.getElementById(fontLinkId);
    if (fontMeta.google) {
      const href = `https://fonts.googleapis.com/css2?family=${fontMeta.google}&display=swap`;
      if (!linkEl) {
        linkEl = document.createElement('link');
        linkEl.id = fontLinkId;
        linkEl.rel = 'stylesheet';
        document.head.appendChild(linkEl);
      }
      if (linkEl.href !== href) linkEl.href = href;
    } else if (linkEl) {
      linkEl.remove();
    }

    const isDefaultColors =
      String(theme.primaryColor || '').toUpperCase() === DEFAULT_THEME.primaryColor &&
      String(theme.accentColor || '').toUpperCase() === DEFAULT_THEME.accentColor;
    const isDefaultFont = fontMeta.id === DEFAULT_THEME.fontFamily;

    root.style.setProperty('--navy', theme.primaryColor || DEFAULT_THEME.primaryColor);
    root.style.setProperty('--vyoma-blue', theme.accentColor || DEFAULT_THEME.accentColor);
    root.style.setProperty('--font-sans', fontMeta.css);
    root.style.setProperty('--font-deva', fontMeta.css);

    const styleId = 'vyoma-live-theme-overrides';
    let styleEl = document.getElementById(styleId);
    if (isDefaultColors && isDefaultFont) {
      if (styleEl) styleEl.remove();
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    const p = theme.primaryColor || DEFAULT_THEME.primaryColor;
    const a = theme.accentColor || DEFAULT_THEME.accentColor;
    const cssParts = [];
    if (!isDefaultFont) {
      cssParts.push(
        `body, body button, body input, body select, body textarea, h1, h2, h3, h4, .lux-head h2, .hero-give__title { font-family: ${fontMeta.css} !important; }`
      );
    }
    if (!isDefaultColors) {
      cssParts.push(`
        .btn--primary, .dn-pp-btn--paypal, .ev-btn:not(.ev-btn--ghost), .lux-link:hover {
          background: linear-gradient(135deg, ${p} 0%, ${a} 100%) !important;
          border-color: ${p} !important;
        }
        .btn--outline, .lux-link, .ev-btn--ghost, .hero-give__title, .lux-head h2, .dn-head h2, .ev-head h2,
        .lux-head__eyebrow, .ev-kicker, .dn-hero__title, .mnc-hero__title {
          color: ${p} !important;
        }
        .btn--outline, .lux-link { border-color: ${p} !important; }
        .lux-head__dot, .lux-head--center .lux-head__eyebrow::after, .ev-live-dot, .rb-progress__bar {
          background: ${a} !important;
        }
        .lux-init, .lux-sanctuary, .lux-footer, .dn-hero {
          background: linear-gradient(155deg, ${p} 0%, ${a} 100%) !important;
        }
      `);
    }
    styleEl.textContent = cssParts.join('\n');
  }, [content.theme]);

  // Listen to storage events across tabs so editing in Admin updates open Public tabs live!
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setContent(loadSavedContent());
      }
      if (e.key === AUTH_SESSION_KEY) {
        setIsAuthenticated(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Pages that stay open update by themselves: every minute, and as soon as the visitor returns to the tab
  const [polledStats, setPolledStats] = useState(null);
  const shownStatsRef = useRef(null);
  useEffect(() => {
    let active = true;
    let lastCheck = Date.now();
    const check = () => {
      if (document.hidden || Date.now() - lastCheck < 55000) return;
      lastCheck = Date.now();
      cmsApi
        .getEdmingleStats()
        .then((res) => {
          const fresh = res?.stats;
          if (!active || !(Number(fresh?.courses) > 0)) return;
          // Redraw the page only when a number really changed
          const same = (a) => a && ['courses', 'users', 'teachers', 'freeCourses', 'freeVersion'].every((k) => a[k] === fresh[k]);
          if (!same(shownStatsRef.current)) setPolledStats(fresh);
        })
        .catch(() => {}); // keep the numbers already shown
    };
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const liveStats = useMemo(() => {
    const live = newestStats(content.edmingleStats, polledStats);
    shownStatsRef.current = live;
    const statList = Array.isArray(content.stats) ? content.stats : STATS;
    const findVal = (matcher, idx, fallback) => {
      const hit = statList.find((s) => matcher.test(String(s?.label || ''))) || statList[idx];
      const n = Number(String(hit?.value ?? '').replace(/[^\d]/g, ''));
      return Number.isFinite(n) && n > 0 ? n : fallback;
    };
    const courses = Number(live?.courses) || findVal(/course/i, 0, STATS[0].value);
    const users = Number(live?.users) || findVal(/user|learner|student/i, 1, STATS[1].value);
    const teachers = Number(live?.teachers) || findVal(/teacher|tutor|faculty/i, 2, STATS[2].value);
    const freeCourses = Number(live?.freeCourses) || null;
    return {
      courses,
      freeCourses,
      freeVersion: live?.freeVersion || null,
      freeCoursesText: freeCourses ? `${freeCourses.toLocaleString('en-US')}+` : '',
      users,
      teachers,
      coursesText: `${courses.toLocaleString('en-US')}+`,
      usersText: `${users.toLocaleString('en-US')}+`,
      teachersText: `${teachers.toLocaleString('en-US')}+`,
      updatedAt: live?.updatedAt || null,
      source: live?.source || 'default',
    };
  }, [content.stats, content.edmingleStats, polledStats]);

  // Every text and counter on every page gets its course count here, so pages can never disagree
  const hydratedContent = useMemo(() => {
    const next = deepWithLiveCounts(content, liveStats, ['courses', 'edmingleStats']);
    if (!Array.isArray(next.stats)) return next;
    return {
      ...next,
      stats: next.stats.map((s) => {
        const key = liveStatKey(s?.label);
        return key ? { ...s, value: liveStats[key], suffix: '+' } : s;
      }),
    };
  }, [content, liveStats]);

  const contextValue = useMemo(
    () => ({
      content: hydratedContent,
      liveStats,
      updateSection,
      replaceAllContent,
      publishContent,
      resetAllContent,
      saveNow,
      uploadPhoto,
      backendStatus,
      saveState,
      saveError,
      storageWarning,
      isAuthenticated,
      adminUsername: creds.username,
      login,
      verifyEmailOtpLogin,
      loginWithEmailPassword,
      logout,
      updateCredentials,
    }),
    [
      hydratedContent,
      liveStats,
      updateSection,
      replaceAllContent,
      publishContent,
      resetAllContent,
      saveNow,
      uploadPhoto,
      backendStatus,
      saveState,
      saveError,
      storageWarning,
      isAuthenticated,
      creds.username,
      login,
      verifyEmailOtpLogin,
      loginWithEmailPassword,
      logout,
      updateCredentials,
    ]
  );

  return (
    <SiteContentContext.Provider value={contextValue}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  const ctx = useContext(SiteContentContext);
  if (!ctx) {
    throw new Error('useSiteContent must be used inside SiteContentProvider');
  }
  return ctx;
}

