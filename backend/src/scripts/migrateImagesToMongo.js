require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const MediaAsset = require('../models/MediaAsset');
const SiteContent = require('../models/SiteContent');

const API_BASE = process.env.PUBLIC_API_BASE || `http://localhost:${process.env.PORT || 5000}`;

// Load official courses from frontend data file cleanly via regex/eval-free extraction
function loadCourses() {
  const filePath = path.join(__dirname, '..', '..', '..', 'frontend', 'src', 'data', 'coursesData.js');
  const raw = fs.readFileSync(filePath, 'utf8');
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  return JSON.parse(raw.slice(start, end + 1));
}

const SEED_CONTENT = {
  hero: {
    eyebrowWords: ['संस्कृतम्', 'संस्कृतिः', 'संस्कारः'],
    title: 'Teaching Sanskrit to All.',
    lead: 'Support Vyoma Sanskrit E-Learning Inc., a non-profit, non-religious, and non-political educational organization preserving 3,500+ years of Sanskrit heritage by connecting teachers, learners, and scholars worldwide through e-learning.',
    primaryCta: 'Donate Now',
    secondaryCta: 'Annual Scheme',
    backgroundImage: '/assets/images/vyoma-hero-reference-background.png',
  },
  about: {
    heroTitle: 'Preserving Sanskrit knowledge for every generation.',
    heroLead:
      'Vyoma Sanskrit E-Learning Inc. is a U.S. 501(c)(3) non-profit educational organization dedicated to teaching Sanskrit to the public at large through modern e-learning tools, live instruction, and community outreach.',
    homeTitle: 'An organization driven by knowledge and purpose.',
    membershipStatement:
      'Membership is open to anyone without discrimination on the basis of race, sex, gender, disability, age, sexual orientation, political, veteran or religious affiliation/status and the membership fee is $0.00.',
    missionImage: 'https://vyomausa.org/wp-content/uploads/2024/10/7a.Leadership-lessons-from-Indic-Texts-MIT.jpg',
  },
  org: {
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
  },
  links: {
    courses: 'https://vyomausa.org/?page_id=233',
    apps: 'https://vyomausa.org/?page_id=331',
    testimonials: 'https://vyomausa.org/?page_id=229603',
    sanskritFromHome: 'https://www.sanskritfromhome.org/',
    donate: 'https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=XVSPADWFMVY26&source=url',
    donateAnnual: 'https://www.paypal.com/ncp/payment/PDGCA65F5KZWA',
    matchingDonation: 'https://vyomausa.org/?page_id=230043',
    privacyPolicy: 'https://vyomausa.org/?page_id=3',
    googlePlay: 'https://play.google.com/store/apps/developer?id=Vyoma_labs',
    appStore: 'https://apps.apple.com/in/developer/vyoma-linguistic-labs-foundation/id814475390',
    vyomaOrg: 'https://vyoma.org/',
    whereSanskrit: 'https://vyoma.org/where-sanskrit/',
    digitalSanskritGuru: 'https://digitalsanskritguru.com/product-catalog/',
  },
  stats: [
    { value: 405, suffix: '+', label: 'Unique Courses', icon: 'book' },
    { value: 74861, suffix: '+', label: 'Registered Users', icon: 'users' },
    { value: 104, suffix: '+', label: 'Dedicated Teachers', icon: 'teacher' },
  ],
  patrons: [
    { id: 'pat-1', name: 'Shri. Kal Krishnan', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Shri-Kal-Krishnan_-California.png' },
    { id: 'pat-2', name: 'Smt. Rama Shankar', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Rama-Shankar.jpg' },
    { id: 'pat-3', name: 'Shri. Balaji Srinivasan', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/5.png' },
    { id: 'pat-4', name: 'Smt. Vani Ramesh Kadur', photo: 'https://vyomausa.org/wp-content/uploads/2024/10/Vani.png' },
    { id: 'pat-5', name: 'Smt. Arundhati Kulkarni', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/3.png' },
  ],
  supporters: [
    { id: 'sup-1', name: 'Shri. Vis Hariharan', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/1.jpg' },
    { id: 'sup-2', name: 'Dr. Rajeshwari', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Dr-rajeshwari_1.png' },
    { id: 'sup-3', name: 'Shri. Shankar Subramaniam', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/2.jpg' },
    { id: 'sup-4', name: 'Shri. Prasad Joshi', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Prasad-Joshi.png' },
    { id: 'sup-5', name: 'Shri. S M Haricharan', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/S-M-Haricharan.png' },
    { id: 'sup-6', name: 'Shri. Aditya Raman', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Aditya-Raman.png' },
    { id: 'sup-7', name: 'Shri. Chandrashekar Raman', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Chandrashekar-Raman.jpg' },
    { id: 'sup-8', name: 'Smt. Sowmya', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Sowmya.png' },
    { id: 'sup-9', name: 'Shri. Neelesh Bodas', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/neelesh.png' },
  ],
  foundingMembers: [
    { id: 'fm-1', name: 'Mahesh Nagesh', role: 'President', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Mahesh-Nagesh.jpg' },
    { id: 'fm-2', name: 'Srikanth Govindarajan', role: 'Treasurer', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Srikanth-Govindarajan.jpg' },
    { id: 'fm-3', name: 'Krishnaprasath R', role: 'Secretary', photo: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Krishnaprasath-Ramakrishnan.jpg' },
  ],
  gallery: [
    { id: 'g1', src: 'https://vyomausa.org/wp-content/uploads/2024/10/7a.Leadership-lessons-from-Indic-Texts-MIT.jpg', title: 'Leadership Lessons from Indic Texts', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g2', src: 'https://vyomausa.org/wp-content/uploads/2024/08/20062024_-leadershiplessonsonramayana_googleoffice_mountainview_CA.9-scaled.jpg', title: 'Leadership Lessons on Ramayana', place: 'Google · Mountain View, CA', album: 'tour-2024', tag: 'Corporate & Talks' },
    { id: 'g3', src: 'https://vyomausa.org/wp-content/uploads/2024/08/Discourse-on-Management-lessons-from-Sundarakanda-at-University-of-Texas-on-28th-May-4-scaled.jpg', title: 'Management Lessons from Sundarakanda', place: 'University of Texas · Austin, TX', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g4', src: 'https://vyomausa.org/wp-content/uploads/2024/08/3-june-2024-Childrens-camp-in-Austin-ISKCON-Round-Rock.jpg-scaled.jpg', title: 'Children’s Sanskrit Summer Camp', place: 'Austin · Round Rock, TX', album: 'tour-2024', tag: 'Youth & Community' },
    { id: 'g5', src: 'https://vyomausa.org/wp-content/uploads/2024/08/26062024_Discourse-on-9-gems-from-Sundarakanda-at-Chinmaya-Andover-1-scaled.jpg', title: 'Nine Gems from Sundarakanda', place: 'Chinmaya Mission · Andover, MA', album: 'tour-2024', tag: 'Youth & Community' },
    { id: 'g6', src: 'https://vyomausa.org/wp-content/uploads/2024/08/PowerofSanskritIKS-scaled.jpg', title: 'Power of Sanskrit & Indian Knowledge Systems', place: 'Vyoma USA · IKS Session', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g7', src: 'https://vyomausa.org/wp-content/uploads/2024/10/4a.Leadership-lessons-from-Indic-Texts-MIT.jpg', title: 'Interactive Discourse at MIT', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g8', src: 'https://vyomausa.org/wp-content/uploads/2024/08/20062024_-leadershiplessonsonramayana_googleoffice_mountainview_CA.3-scaled.jpg', title: 'Engaged Audience at Google Mountain View', place: 'Google · Mountain View, CA', album: 'tour-2024', tag: 'Corporate & Talks' },
    { id: 'g9', src: 'https://vyomausa.org/wp-content/uploads/2024/08/3-june-2024-Childrens-camp-in-Austin-ISKCON-Round-Rock1.jpg-scaled.jpg', title: 'Young Learners in Austin Camp', place: 'Austin · Round Rock, TX', album: 'tour-2024', tag: 'Youth & Community' },
    { id: 'g10', src: 'https://vyomausa.org/wp-content/uploads/2024/10/1a.Leadership-lessons-from-Indic-Texts-MIT.jpg', title: 'Indic Texts & Leadership Session', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g11', src: 'https://vyomausa.org/wp-content/uploads/2024/10/6a.Leadership-lessons-from-Indic-Texts-MIT.jpg', title: 'MIT Campus Gathering', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g12', src: 'https://vyomausa.org/wp-content/uploads/2024/10/3a.Leadership-lessons-from-Indic-Texts-MIT.jpg', title: 'Q&A with Scholars & Students', place: 'MIT · Cambridge, MA', album: 'tour-2024', tag: 'MIT & Universities' },
    { id: 'g13', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180609_181442.jpg', title: 'Community Sanskrit Discourse', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g14', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180610_110100.jpg', title: 'Interactive Sanskrit Workshop', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g15', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180612_205827.jpg', title: 'Evening Satsang & Sanskrit Talk', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g16', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180614_142040.jpg', title: 'Scholars & Families Session', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g17', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180620_093111.jpg', title: 'Morning Sanskrit Chanting & Study', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g18', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180624_133210.jpg', title: 'Vyoma USA Community Gathering', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g19', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180705_205137-min.jpg', title: 'Outreach Discourse & Fellowship', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
    { id: 'g20', src: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180709_174741-min.jpg', title: 'Concluding Session — USA Tour 2018', place: 'USA Tour 2018', album: 'tour-2018', tag: 'USA Tour 2018' },
  ],
  featuredVideo: {
    title: 'Why Sanskrit?',
    eyebrow: 'Official Documentary Playlist',
    subtitle: 'Hear directly from students, scholars & leaders across America',
    description:
      'Explore Vyoma USA’s curated video anthology featuring learners and educators sharing how Sanskrit deepens clarity of thought, connects generations, and enriches everyday life.',
    image: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_7.jpg',
    playlistUrl: 'https://www.youtube.com/playlist?list=PLmozlYyYE-ESTXKV5sCbribDYhNuVyLJP',
  },
  testimonials: [
    { id: 1, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_1.jpg', title: 'Learner Reflection I', category: 'Learner Voice' },
    { id: 2, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_2.jpg', title: 'Learner Reflection II', category: 'Learner Voice' },
    { id: 3, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_3.jpg', title: 'Learner Reflection III', category: 'Learner Voice' },
    { id: 4, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_4.jpg', title: 'Learner Reflection IV', category: 'Community Story' },
    { id: 5, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_5.jpg', title: 'Learner Reflection V', category: 'Community Story' },
    { id: 6, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_6.jpg', title: 'Learner Reflection VI', category: 'Community Story' },
    { id: 7, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_8.jpg', title: 'Learner Reflection VII', category: 'Global Impact' },
    { id: 8, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_10.jpg', title: 'Learner Reflection VIII', category: 'Global Impact' },
    { id: 9, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_11.jpg', title: 'Learner Reflection IX', category: 'Global Impact' },
    { id: 10, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_9.jpg', title: 'Learner Reflection X', category: 'Featured Reflection' },
    { id: 11, src: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Vyoma_USA_Testimonials_12.jpg', title: 'Learner Reflection XI', category: 'Featured Reflection' },
  ],
  apps: [
    {
      sl: 1,
      name: 'Sanskritfromhome',
      displayName: 'Sanskrit From Home',
      tagline: 'Vyoma’s Official Mobile Gurukulam',
      description:
        'Carry 405+ structured Sanskrit courses, live webinars, audio lessons, chanting practice, and self-paced study paths wherever you go—beautifully synced across iOS, Android, and Web.',
      googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.edmingle.vyoma&hl=en&gl=US',
      googlePlayBadge: 'https://www.vyomausa.org/wp-content/uploads/2020/04/Google-Play.png',
      appStoreUrl: 'https://apps.apple.com/in/app/sanskrit-from-home/id6446798898',
      appStoreBadge: 'https://www.vyomausa.org/wp-content/uploads/2020/04/App-Store.png',
      artwork: 'https://vyomalabs.b-cdn.net/vyoma-6606bb76c2b42.webp',
    },
  ],
  images: {
    mitTalk: 'https://vyomausa.org/wp-content/uploads/2024/10/7a.Leadership-lessons-from-Indic-Texts-MIT.jpg',
    mitAudience: 'https://vyomausa.org/wp-content/uploads/2024/10/4a.Leadership-lessons-from-Indic-Texts-MIT.jpg',
    googleMountainView: 'https://vyomausa.org/wp-content/uploads/2024/08/20062024_-leadershiplessonsonramayana_googleoffice_mountainview_CA.9-scaled.jpg',
    utAustin: 'https://vyomausa.org/wp-content/uploads/2024/08/Discourse-on-Management-lessons-from-Sundarakanda-at-University-of-Texas-on-28th-May-4-scaled.jpg',
    austinCamp: 'https://vyomausa.org/wp-content/uploads/2024/08/3-june-2024-Childrens-camp-in-Austin-ISKCON-Round-Rock.jpg-scaled.jpg',
    chinmayaAndover: 'https://vyomausa.org/wp-content/uploads/2024/08/26062024_Discourse-on-9-gems-from-Sundarakanda-at-Chinmaya-Andover-1-scaled.jpg',
    powerOfSanskrit: 'https://vyomausa.org/wp-content/uploads/2024/08/PowerofSanskritIKS-scaled.jpg',
    onlineGurukulam: 'https://vyomalabs.b-cdn.net/vyoma-6606bb76c2b42.webp',
    sfhPlatform: 'https://vyomalabs.b-cdn.net/vyoma-6606bb76c2b42.webp',
    sfhMobileApp: 'https://vyomalabs.b-cdn.net/v3/assets/images/header/mobile-bottom-tilt.png',
    vyomaFoundation: 'https://www.vyoma.org/wp-content/uploads/2025/10/Grand-final.png',
    dsgCatalog: 'https://digitalsanskritguru.com/wp-content/uploads/2022/11/DSG-PRoDUCTS.jpg',
    vyomaProducts: 'https://www.vyoma.org/wp-content/uploads/2023/03/All_products.png',
    vyomaIksCourse: 'https://vyoma.org/wp-content/uploads/2026/08/02_Introduction-to-Indian-Knowledge-Systems-IKS-Rediscover-the-Timeless-Wisdom-of-Bharat.jpg',
    vyoma2018Tour: 'https://vyomausa.org/wp-content/uploads/2020/04/Vyoma_IMG_20180609_181442.jpg',
  },
  portals: [
    {
      id: 'p1',
      num: '01',
      tag: 'E-Learning Platform',
      title: 'Sanskritfromhome',
      urlLabel: 'sanskritfromhome.org',
      href: 'https://www.sanskritfromhome.org/',
      image: 'https://vyomalabs.b-cdn.net/vyoma-6606bb76c2b42.webp',
      description:
        'Live and pre-recorded Sanskrit courses in stotras, grammar (vyakarana), Vedanta, and yoga—accessible to learners of every age and background.',
      secondaryHref: '/courses',
      secondaryLabel: 'Browse 215+ Courses',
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
      image: 'https://www.vyoma.org/wp-content/uploads/2025/10/Grand-final.png',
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
      image: 'https://vyoma.org/wp-content/uploads/2026/08/02_Introduction-to-Indian-Knowledge-Systems-IKS-Rediscover-the-Timeless-Wisdom-of-Bharat.jpg',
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
      image: 'https://digitalsanskritguru.com/wp-content/uploads/2022/11/DSG-PRoDUCTS.jpg',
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
      href: 'https://vyomausa.org/?page_id=331',
      image: 'https://vyomalabs.b-cdn.net/v3/assets/images/header/mobile-bottom-tilt.png',
      secondaryHref: '/apps',
      secondaryLabel: 'View Apps Page',
      description:
        'Official Vyoma Samskrita-Seva mobile apps including Sanskritfromhome on Google Play Store and Apple iOS App Store.',
      featured: false,
    },
  ],
};

const urlCache = new Map();

async function storeUrlInMongo(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return url;
  if (url.includes('/api/media/')) return url;
  if (urlCache.has(url)) return urlCache.get(url);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const arrBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    const filename = path.basename(new URL(url).pathname) || `img-${Date.now()}.jpg`;

    const existing = await MediaAsset.findOne({ filename, size: buf.length }, { _id: 1 });
    const asset = existing || (await MediaAsset.create({ filename, mimeType: contentType, size: buf.length, data: buf }));
    const mongoUrl = `${API_BASE}/api/media/${asset._id}`;
    urlCache.set(url, mongoUrl);
    console.log(`[OK] ${filename} (${Math.round(buf.length / 1024)} KB) -> ${mongoUrl}`);
    return mongoUrl;
  } catch (err) {
    console.warn(`[WARN] Could not fetch ${url}: ${err.message}`);
    return url;
  }
}

async function run() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in backend/.env');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('[DB] Connected to MongoDB Atlas for image migration.');

  const content = JSON.parse(JSON.stringify(SEED_CONTENT));
  content.courses = loadCourses();

  content.about.missionImage = await storeUrlInMongo(content.about.missionImage);
  content.featuredVideo.image = await storeUrlInMongo(content.featuredVideo.image);

  for (const p of content.patrons) p.photo = await storeUrlInMongo(p.photo);
  for (const s of content.supporters) s.photo = await storeUrlInMongo(s.photo);
  for (const m of content.foundingMembers) m.photo = await storeUrlInMongo(m.photo);
  for (const g of content.gallery) g.src = await storeUrlInMongo(g.src);
  for (const t of content.testimonials) t.src = await storeUrlInMongo(t.src);
  for (const a of content.apps) {
    a.googlePlayBadge = await storeUrlInMongo(a.googlePlayBadge);
    a.appStoreBadge = await storeUrlInMongo(a.appStoreBadge);
    a.artwork = await storeUrlInMongo(a.artwork);
  }
  for (const p of content.portals) p.image = await storeUrlInMongo(p.image);
  for (const key of Object.keys(content.images || {})) {
    content.images[key] = await storeUrlInMongo(content.images[key]);
  }

  await SiteContent.findOneAndUpdate(
    { key: 'main' },
    { key: 'main', data: content },
    { upsert: true, new: true }
  );

  const assets = await MediaAsset.find({}, { filename: 1 }).lean();
  const assetMap = {};
  for (const a of assets) assetMap[a.filename] = String(a._id);
  console.log('\n[MEDIA_MAP_JSON]' + JSON.stringify(assetMap));
  console.log(`\n[DONE] Saved SiteContent + ${assets.length} images directly inside MongoDB Atlas!`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[MIGRATION ERROR]', err);
  process.exit(1);
});

