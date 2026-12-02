require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const SiteContent = require('../models/SiteContent');

const COURSES_FILE = path.join(__dirname, '..', '..', '..', 'frontend', 'src', 'data', 'coursesData.js');
const TEST_ONLY = process.argv.includes('--test');
const CONCURRENCY = 12;

function loadCourses() {
  const raw = fs.readFileSync(COURSES_FILE, 'utf8');
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  return JSON.parse(raw.slice(start, end + 1));
}

function saveCoursesFile(courses) {
  const header = '// Official Vyoma USA Courses catalog extracted from https://vyomausa.org/?page_id=233\n';
  fs.writeFileSync(COURSES_FILE, `${header}export const COURSES = ${JSON.stringify(courses, null, 2)};\n`, 'utf8');
}

function extractImageFromHtml(html) {
  // 1. og:image meta tag
  const og1 = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  if (og1 && og1[1] && !/logo|favicon/i.test(og1[1])) return og1[1].trim();
  const og2 = html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (og2 && og2[1] && !/logo|favicon/i.test(og2[1])) return og2[1].trim();

  // 2. twitter:image
  const tw = html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
  if (tw && tw[1] && !/logo|favicon/i.test(tw[1])) return tw[1].trim();

  // 3. JSON-LD image
  const ld = html.match(/"image"\s*:\s*"(https?:\/\/[^"]+)"/i);
  if (ld && ld[1] && !/logo|favicon/i.test(ld[1])) return ld[1].trim();

  // 4. First course banner/CDN image (edmingle / vyomalabs / s3 / cloudfront)
  const cdn = html.match(/https?:\/\/[^"'\s<>]+(?:edmingle|vyomalabs|cloudfront|amazonaws|sanskritfromhome)[^"'\s<>]+?\.(?:jpg|jpeg|png|webp)(?:\?[^"'\s<>]*)?/i);
  if (cdn && cdn[0] && !/logo|favicon|icon/i.test(cdn[0])) return cdn[0].trim();

  return '';
}

async function fetchCourseThumb(course) {
  if (!course.url || !course.url.startsWith('http')) return '';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(course.url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    const html = await res.text();
    return extractImageFromHtml(html);
  } catch {
    return '';
  }
}

async function runPool(items, worker, limit) {
  let idx = 0;
  const results = new Array(items.length);
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  const courses = loadCourses();

  if (TEST_ONLY) {
    const sample = courses.slice(0, 5);
    for (const c of sample) {
      const img = await fetchCourseThumb(c);
      console.log(`[TEST] #${c.sl} ${c.name.slice(0, 42)} -> ${img || 'NONE'}`);
    }
    return;
  }

  console.log(`[START] Fetching course thumbnails for ${courses.length} courses from their official links...`);
  let found = 0;

  await runPool(
    courses,
    async (course, i) => {
      const img = await fetchCourseThumb(course);
      if (img) {
        course.image = img;
        found += 1;
      }
      if ((i + 1) % 25 === 0 || i + 1 === courses.length) {
        console.log(`[PROGRESS] ${i + 1}/${courses.length} checked (${found} images found)`);
      }
    },
    CONCURRENCY
  );

  saveCoursesFile(courses);
  console.log(`[SAVED] Updated ${COURSES_FILE} with ${found}/${courses.length} course thumbnails.`);

  if (process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI);
    const doc = await SiteContent.findOne({ key: 'main' });
    if (doc && doc.data) {
      const imgByUrl = new Map(courses.filter((c) => c.image).map((c) => [c.url, c.image]));
      const imgBySl = new Map(courses.filter((c) => c.image).map((c) => [String(c.sl), c.image]));
      const updatedCourses = (doc.data.courses || courses).map((c) => ({
        ...c,
        image: c.image || imgByUrl.get(c.url) || imgBySl.get(String(c.sl)) || '',
      }));
      doc.data = { ...doc.data, courses: updatedCourses };
      doc.markModified('data');
      await doc.save();
      console.log(`[DB] Updated MongoDB Atlas SiteContent.data.courses with ${found} course thumbnails!`);
    }
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});

