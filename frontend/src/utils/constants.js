// Single source of truth for organisation facts and links.
// Every figure and link here is taken from https://vyomausa.org/ — do not invent new ones.

export const ORG = {
  legalName: 'Vyoma Sanskrit E-Learning Inc.',
  shortName: 'Vyoma USA',
  ein: '84-2818659',
  status: '501(c)(3) public charity',
  addressLines: ['479, Wilson St,', 'Ferndale, MI – 48220, USA'],
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=479+Wilson+St+Ferndale+MI+48220',
  phoneDisplay: '+1 (513)-334-7274',
  phoneHref: 'tel:+15133347274',
  zelle: '+1 (513) 334-7274',
  email: 'support@vyomausa.org',
};

export const LINKS = {
  courses: 'https://vyomausa.org/?page_id=233',
  apps: 'https://vyomausa.org/?page_id=331',
  testimonials: 'https://vyomausa.org/?page_id=229603',
  sanskritFromHome: 'https://www.sanskritfromhome.org/',
  // Existing official PayPal destinations used on vyomausa.org
  donate: 'https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=XVSPADWFMVY26&source=url',
  donateAnnual: 'https://www.paypal.com/ncp/payment/PDGCA65F5KZWA',
  matchingDonation: '/matching-donations',
  privacyPolicy: 'https://vyomausa.org/?page_id=3',
  googlePlay: 'https://play.google.com/store/apps/developer?id=Vyoma_labs',
  appStore: 'https://apps.apple.com/in/developer/vyoma-linguistic-labs-foundation/id814475390',
  vyomaOrg: 'https://vyoma.org/',
  whereSanskrit: 'https://vyoma.org/where-sanskrit/',
  digitalSanskritGuru: 'https://digitalsanskritguru.com/product-catalog/',
};

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'work', label: 'Our Work', href: '/our-work' },
  { id: 'apps', label: 'Apps', href: '/apps' },
  { id: 'gallery', label: 'Gallery', href: '/gallery' },
  { id: 'courses', label: 'Courses', href: '/courses' },
  { id: 'testimonials', label: 'Testimonials', href: '/testimonials' },
  { id: 'join', label: 'Join Us', href: '/join-us' },
];

export const SITE_PAGES = {
  '/about': { title: 'About Vyoma', eyebrow: 'Our organization', description: 'Vyoma Sanskrit E-Learning Inc. is a U.S. nonprofit educational organization making Sanskrit learning accessible through technology, teaching and community initiatives.' },
  '/about/mission': { title: 'Mission & vision', eyebrow: 'Our purpose', description: 'Vyoma’s educational mission is to teach Sanskrit to the public through e-learning tools and other teaching methods.' },
  '/about/leadership': { title: 'Leadership', eyebrow: 'Our organization', description: 'Learn about the people responsible for guiding Vyoma Sanskrit E-Learning Inc.' },
  '/about/governance': { title: 'Governance', eyebrow: 'Transparency', description: 'Explore the governance and organizational information of Vyoma Sanskrit E-Learning Inc.' },
  '/our-work': { title: 'Our work', eyebrow: 'Education · technology · knowledge', description: 'Vyoma supports Sanskrit education, digital learning, academic projects and outreach.' },
  '/our-work/education': { title: 'Sanskrit education', eyebrow: 'Our work', description: 'Explore learning opportunities that make Sanskrit accessible to learners with different backgrounds and goals.' },
  '/our-work/technology': { title: 'Technology & innovation', eyebrow: 'Our work', description: 'Digital tools and e-learning technologies help connect Sanskrit learners, teachers and resources.' },
  '/our-work/research': { title: 'Research & knowledge', eyebrow: 'Our work', description: 'Vyoma supports research and academic projects related to Sanskrit development, education and outreach.' },
  '/our-work/outreach': { title: 'Community & outreach', eyebrow: 'Our work', description: 'Learn about educational workshops and community-based ways to connect with Sanskrit.' },
  '/courses': { title: 'Free Courses', eyebrow: 'Vyoma Saṃskṛta-Pāṭhaśālā', description: 'Browse live free Sanskrit courses synced from Vyoma Sanskrit E-Learning Inc.' },
  '/apps': { title: 'Apps', eyebrow: 'Vyoma Saṃskṛta-Sevā Apps', description: 'Download official Vyoma Sanskrit learning apps including Sanskrit From Home on Google Play Store and Apple App Store.' },
  '/testimonials': { title: 'Testimonials', eyebrow: 'What others think about Vyoma', description: 'Read learner reflections and watch Why Sanskrit video stories from the Vyoma USA global community.' },
  '/learning': { title: 'Courses & Learning', eyebrow: 'Explore Sanskrit', description: 'Discover Sanskrit courses, digital resources and learning opportunities from Vyoma and its learning partners.' },
  '/impact': { title: 'Our impact', eyebrow: 'Learning at scale', description: 'Explore verified indicators from Vyoma’s broader learning ecosystem.' },
  '/community': { title: 'Community', eyebrow: 'Learn together', description: 'Connect with the learners, teachers and supporters who share an interest in Sanskrit education.' },
  '/membership': { title: 'Membership & Join Us', eyebrow: 'Get involved', description: 'Vyoma membership is open to everyone with a $0.00 fee. Join our movement of accessible Sanskrit education.' },
  '/join-us': { title: 'Join Us', eyebrow: 'How can anyone join this wonderful movement?', description: 'Join Vyoma Sanskrit E-Learning Inc. through $0.00 open membership, volunteering, hosting workshops, or employer matching donations.' },
  '/volunteer': { title: 'Volunteer', eyebrow: 'Get involved', description: 'Find out how to connect with Vyoma about contributing time and skills to its educational mission.' },
  '/partners': { title: 'Partnerships', eyebrow: 'Get involved', description: 'Connect with Vyoma about educational partnerships, academic projects and outreach.' },
  '/news': { title: 'News & events', eyebrow: 'From the Vyoma community', description: 'Find updates, events and community highlights from Vyoma.' },
  '/events': { title: 'Events', eyebrow: 'From the Vyoma community', description: 'Explore Vyoma events, workshops and shared learning experiences.' },
  '/gallery': { title: 'Gallery', eyebrow: 'From the Vyoma community', description: 'Browse photographs and highlights from Vyoma’s educational activities.' },
  '/donate': { title: 'Support Vyoma', eyebrow: 'Knowledge deserves to be shared', description: 'Your support helps sustain accessible Sanskrit education, knowledge initiatives and educational resources.' },
  '/matching-donations': { title: 'Matching Donations & Volunteer Hours', eyebrow: 'Double or triple your gift', description: 'Learn how to match your donation or volunteer hours to Vyoma Sanskrit E-Learning Inc. (EIN 84-2818659) through 22+ supported U.S. companies.' },
  '/contact': { title: 'Contact Vyoma', eyebrow: 'We would love to hear from you', description: 'Contact Vyoma Sanskrit E-Learning Inc. with questions about our organization, learning programs or community.' },
  '/terms': { title: 'Terms & conditions', eyebrow: 'Website information', description: 'Review the terms that apply to use of the Vyoma USA website.' },
};

// Backup figures only. The website shows live Edmingle numbers; these appear only if Edmingle has never been reached.
export const STATS = [
  { value: 511, suffix: '+', label: 'Unique Courses', icon: 'book' },
  { value: 74861, suffix: '+', label: 'Registered Users', icon: 'users' },
  { value: 104, suffix: '+', label: 'Dedicated Teachers', icon: 'teacher' },
];

// Sanskrit shown on screen — please have a Sanskrit reviewer confirm before launch.
export const TRIAD = [
  { dev: 'संस्कृतम्', iast: 'Saṃskṛtam', gloss: 'The language' },
  { dev: 'संस्कृतिः', iast: 'Saṃskṛtiḥ', gloss: 'The culture' },
  { dev: 'संस्कारः', iast: 'Saṃskāraḥ', gloss: 'The values' },
];

// The fourteen Māheśvara Sūtras that open Pāṇini's grammar — used as a typographic motif.
export const MAHESVARA_SUTRAS = [
  'अइउण्', 'ऋऌक्', 'एओङ्', 'ऐऔच्', 'हयवरट्', 'लण्', 'ञमङणनम्',
  'झभञ्', 'घढधष्', 'जबगडदश्', 'खफछठथचटतव्', 'कपय्', 'शषसर्', 'हल्',
];

// MongoDB Atlas Media API base — works seamlessly on localhost:3000, Render single-service, and vyomausa.org
const IS_LOCAL_DEV =
  typeof window !== 'undefined' && window.location && window.location.port === '3000';

const API_ORIGIN =
  typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_URL
    ? process.env.REACT_APP_API_URL.replace(/\/api\/?$/, '')
    : IS_LOCAL_DEV
      ? 'http://localhost:5000'
      : typeof window !== 'undefined' && window.location
        ? window.location.origin
        : 'http://localhost:5000';

export const MEDIA_BASE = `${API_ORIGIN}/api/media/`;
export const mongoMedia = (id) => `${MEDIA_BASE}${id}`;

export const PATRONS = [
  {
    name: 'Shri. Kal Krishnan',
    photo: mongoMedia('6b0e51edbd291c5db1e25920'),
  },
  {
    name: 'Smt. Rama Shankar',
    photo: mongoMedia('6b0e51edbd291c5db1e25923'),
  },
  {
    name: 'Shri. Balaji Srinivasan',
    photo: mongoMedia('6b0e51edbd291c5db1e25926'),
  },
  {
    name: 'Smt. Vani Ramesh Kadur',
    photo: mongoMedia('6b0e51eebd291c5db1e25929'),
  },
  {
    name: 'Smt. Arundhati Kulkarni',
    photo: mongoMedia('6b0e51eebd291c5db1e2592c'),
  },
];

export const SUPPORTERS = [
  {
    name: 'Shri. Vis Hariharan',
    photo: mongoMedia('6b0e51eebd291c5db1e2592f'),
  },
  {
    name: 'Dr. Rajeshwari',
    photo: mongoMedia('6b0e51eebd291c5db1e25932'),
  },
  {
    name: 'Shri. Shankar Subramaniam',
    photo: mongoMedia('6b0e51efbd291c5db1e25935'),
  },
  {
    name: 'Shri. Prasad Joshi',
    photo: mongoMedia('6b0e51efbd291c5db1e25938'),
  },
  {
    name: 'Shri. S M Haricharan',
    photo: mongoMedia('6b0e51efbd291c5db1e2593b'),
  },
  {
    name: 'Shri. Aditya Raman',
    photo: mongoMedia('6b0e51efbd291c5db1e2593e'),
  },
  {
    name: 'Shri. Chandrashekar Raman',
    photo: mongoMedia('6b0e51efbd291c5db1e25941'),
  },
  {
    name: 'Smt. Sowmya',
    photo: mongoMedia('6b0e51efbd291c5db1e25944'),
  },
  {
    name: 'Shri. Neelesh Bodas',
    photo: mongoMedia('6b0e51efbd291c5db1e25947'),
  },
];

export const FOUNDING_MEMBERS = [
  {
    name: 'Mahesh Nagesh',
    role: 'President',
    photo: mongoMedia('6b0e51efbd291c5db1e2594a'),
  },
  {
    name: 'Srikanth Govindarajan',
    role: 'Treasurer',
    photo: mongoMedia('6b0e51efbd291c5db1e2594d'),
  },
  {
    name: 'Krishnaprasath R',
    role: 'Secretary',
    photo: mongoMedia('6b0e51f0bd291c5db1e25950'),
  },
];

export const LEARNING_MODES = [
  {
    num: '१',
    title: 'Self-Paced and Self-Focused',
    text: 'Learners choose their own areas of focus and learning pace using available courses and tools.',
    icon: 'compass',
    variant: 'feature',
  },
  {
    num: '२',
    title: 'Live Webinars',
    text: 'Participate in interactive online sessions covering specific Sanskrit topics.',
    icon: 'video',
  },
  {
    num: '३',
    title: 'In-Person Workshops',
    text: 'Virtual or face-to-face group learning experiences with common educational objectives.',
    icon: 'group',
  },
  {
    num: '४',
    title: 'Blended Learning',
    text: 'Structured learning paths combined with periodic live interactions.',
    icon: 'layers',
    variant: 'navy',
  },
  {
    num: '५',
    title: 'One-on-One Learning',
    text: 'Personalised teaching directly from Vyoma faculty.',
    icon: 'teacher',
  },
  {
    num: '६',
    title: 'Personal Companion',
    text: 'Individual learning paths, study manuals, learning resources and periodic guidance.',
    icon: 'book',
    variant: 'wide',
  },
];

// ---- Imagery -------------------------------------------------------------
// Photos are hot-linked from Unsplash (free Unsplash License) and Wikimedia Commons
// (public-domain manuscript scans). For production, download them into
// /public/assets/images and point these helpers at the local copies — or replace
// them with Vyoma's own photography.

const unsplash = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=72`;
const commons = (file, w) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${w}`;

const img = (build, key, alt, credit) => ({
  src: build(key, 1200),
  srcSet: `${build(key, 640)} 640w, ${build(key, 1200)} 1200w, ${build(key, 1800)} 1800w`,
  alt,
  credit,
});

const direct = (src, alt, credit) => ({ src, alt, credit });

export const IMAGES = {
  // All Vyoma USA & Vyoma India photography served directly from MongoDB Atlas (/api/media/<id>)
  mitTalk: direct(
    mongoMedia('6b0e51ecbd291c5db1e2591a'),
    'Vyoma USA discourse on Leadership Lessons from Indic Texts at MIT',
    'Vyoma USA Tour 2024 · MIT'
  ),
  mitAudience: direct(
    mongoMedia('6b0e51f1bd291c5db1e25962'),
    'Scholars and attendees gathered at MIT for Vyoma USA session',
    'Vyoma USA Tour 2024 · MIT'
  ),
  googleMountainView: direct(
    mongoMedia('6b0e51f0bd291c5db1e25953'),
    'Leadership Lessons on Ramayana at Google Mountain View, California',
    'Vyoma USA Tour 2024 · Google Mountain View, CA'
  ),
  utAustin: direct(
    mongoMedia('6b0e51f0bd291c5db1e25956'),
    'Discourse on Management Lessons from Sundarakanda at the University of Texas',
    'Vyoma USA Tour 2024 · University of Texas'
  ),
  austinCamp: direct(
    mongoMedia('6b0e51f0bd291c5db1e25959'),
    'Children learning Sanskrit at the Austin summer camp',
    'Vyoma USA Tour 2024 · Austin, TX'
  ),
  chinmayaAndover: direct(
    mongoMedia('6b0e51f1bd291c5db1e2595c'),
    'Discourse on Nine Gems from Sundarakanda at Chinmaya Andover',
    'Vyoma USA Tour 2024 · Andover, MA'
  ),
  powerOfSanskrit: direct(
    mongoMedia('6b0e51f1bd291c5db1e2595f'),
    'Power of Sanskrit and Indian Knowledge Systems session',
    'Vyoma USA · IKS Outreach'
  ),
  onlineGurukulam: direct(
    mongoMedia('6b0e51f6bd291c5db1e259b3'),
    'Sanskrit From Home Online Gurukulam digital learning platform',
    'sanskritfromhome.org'
  ),
  sfhPlatform: direct(
    mongoMedia('6b0e51f6bd291c5db1e259b3'),
    'Vyoma Sanskrit From Home digital e-learning ecosystem',
    'sanskritfromhome.org'
  ),
  sfhMobileApp: direct(
    mongoMedia('6b0e538646a18cb7abaeff51'),
    'Sanskrit From Home and Vyoma official mobile apps on iOS and Android',
    'sanskritfromhome.org'
  ),
  vyomaFoundation: direct(
    mongoMedia('6b0e51f7bd291c5db1e259b6'),
    'Vyoma Linguistic Labs Foundation Sanskrit e-learning and cultural programs',
    'vyoma.org'
  ),
  dsgCatalog: direct(
    mongoMedia('6b0e51f8bd291c5db1e259bc'),
    'Digital Sanskrit Guru product catalog of e-learning bundles, books, pendrives and games',
    'digitalsanskritguru.com'
  ),
  vyomaProducts: direct(
    mongoMedia('6b0e538646a18cb7abaeff51'),
    'Vyoma digital Sanskrit learning tools and study resources',
    'vyoma.org'
  ),
  vyomaIksCourse: direct(
    mongoMedia('6b0e51f7bd291c5db1e259b9'),
    'Introduction to Indian Knowledge Systems course from Vyoma',
    'vyoma.org'
  ),
  vyoma2018Tour: direct(
    mongoMedia('6b0e51f3bd291c5db1e25974'),
    'Vyoma USA community session during the USA Tour',
    'Vyoma USA'
  ),
  manuscriptNepal: img(
    commons,
    '828_CE_Paramesvaratantra_Sanskrit_palm_leaf_manuscipt,_Late_Gupta_script,_Nepal.jpg',
    'Leaves of a Sanskrit palm-leaf manuscript of the Pārameśvaratantra, dated 828 CE',
    'Cambridge University Library, via Wikimedia Commons (public domain)'
  ),
  manuscriptGrantha: img(
    commons,
    'Vedas_palm_leaf_manuscript,_Tamil_Grantha_Script,_Sanskrit,_Tamil_Nadu.jpg',
    'Sanskrit palm-leaf manuscript pages written in Grantha script',
    'Wikimedia Commons (public domain)'
  ),
  learnersLibrary: img(
    unsplash,
    'photo-1762512346988-045f4d5ad2b3',
    'University students studying together at a long library table',
    'Jaykumar Bherwani / Unsplash'
  ),
  teacherClassroom: img(
    unsplash,
    'photo-1778489769184-45868633c527',
    'A teacher guiding students working on a computer in a classroom',
    'Poddar Group of Institutions / Unsplash'
  ),
  learnerNotebook: img(
    unsplash,
    'photo-1765650113624-fc5d1bb3af2e',
    'A learner taking notes while studying on a laptop at a wooden table',
    'Fotografía Editorial / Unsplash'
  ),
  youngLearner: img(
    unsplash,
    'photo-1597933471507-1ca5765185d8',
    'A young learner using a laptop at home',
    'Thomas Park / Unsplash'
  ),
  onlineLearner: img(
    unsplash,
    'photo-1640163561331-1b68a6474957',
    'A learner attending an online session at a computer',
    'RUT MIIT / Unsplash'
  ),
  headphonesLearner: img(
    unsplash,
    'photo-1567641091594-71640a68f847',
    'A learner with headphones following a lesson on a laptop',
    'Samuel Bourke / Unsplash'
  ),
};
