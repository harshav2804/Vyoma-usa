const SiteContent = require('../models/SiteContent');
const { isDbConnected } = require('../config/database');
const { readLocalStore, writeLocalStore } = require('../utils/localStore');

const SNAPSHOT_KEY = 'edmingle-last-known'; // separate document, never mixed with the CMS content ('main')
const DEFAULT_REFRESH_MS = 5 * 60 * 1000; // Refresh live from Edmingle every 5 minutes

let currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
let cachedStats = null; // { courses, users, teachers, formatted: { courses, users, teachers }, updatedAt }
let cachedFreeCourses = null; // { items: [], count: 0, updatedAt }
let inflightRefresh = null;
let inflightFreeCourses = null;
let refreshTimer = null;
let inflightLogin = null;
const REQUEST_TIMEOUT_MS = 30 * 1000; // a hanging Edmingle request must never block later updates

function stripHtml(html = '') {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function detectCourseSubject(name = '', desc = '', category = '') {
  const cat = String(category || '').trim();
  if (cat && !/^\d+$/.test(cat) && !/^(sanskrit|default|general|uncategorized|other|all|none|course|courses)$/i.test(cat)) return cat;
  const text = `${name} ${desc}`.toLowerCase();
  if (/\b(vyakarana|grammar|panini|ashtadhyayi|laghu|siddhanta|kaumudi|sandhi|samasa|dhatu|vibhakti|karaka|subanta|tinganta)\b/.test(text))
    return 'Vyakarana & Grammar';
  if (/\b(gita|geeta|vedanta|upanishad|brahma\s*sutra|shankara|advaita|bhagavad|tattvabodha|atman|vivekachudamani)\b/.test(text))
    return 'Vedanta & Bhagavad Gita';
  if (/\b(ramayana|mahabharata|sundarakanda|valmiki|purana|bhagavata|itihasa|yuddhakanda|ayodhyakanda)\b/.test(text))
    return 'Ramayana & Itihasa';
  if (/\b(stotra|sahasranama|ashtakam|suprabhatam|lalita|vishnu|shiva|devi|bhakti|gitagovinda|devotional|stotram|namavali|stotras)\b/.test(text))
    return 'Devotional Texts & Stotras';
  if (/\b(spoken|conversation|sambhashana|fluent|everyday|beginner|getting started|pravesha|parichaya|level\s*1|basic\s*sanskrit|learn\s*sanskrit)\b/.test(text))
    return 'Spoken & Beginner Sanskrit';
  if (/\b(veda|vedic|sukta|mantra|chanting|rudram|chamakam|purusha\s*sukta|taittiriya|rigveda|yajurveda|samaveda)\b/.test(text))
    return 'Vedic Chanting & Mantras';
  if (/\b(yoga|patanjali|sankhya|nyaya|mimamsa|darshana|tarka|vaisheshika|dharma\s*shastra|arthashastra|kautilya|rajaniti)\b/.test(text))
    return 'Yoga & Darshana';
  if (/\b(kavya|kalidasa|raghuvamsha|meghaduta|kumarasambhava|subhashita|panchatantra|hitopadesha|sahitya|chandas|alankara|natya|amarakosha)\b/.test(text))
    return 'Kavya & Sahitya';
  if (/\b(child|children|kids|youth|balavihara|camp|story|stories|junior|school|family)\b/.test(text))
    return 'Children & Youth';
  if (/\b(ganita|math|astronomy|ayurveda|iks|indian knowledge|science|vastu|sangeeta|music|script|sharada|grantha|devanagari)\b/.test(text))
    return 'Indian Knowledge Systems';
  return 'Sanskrit Studies';
}

function detectCourseLanguage(name = '', desc = '', detailLanguages = []) {
  const fromApi = Array.isArray(detailLanguages)
    ? detailLanguages.map((l) => String(l?.language_name || l || '').trim()).filter(Boolean)
    : [];
  if (fromApi.length > 0) return fromApi[0];
  const titleText = String(name || '').toLowerCase();
  const fullText = `${name} ${desc}`.toLowerCase();
  if (/\bkannada\b/.test(titleText)) return 'Kannada';
  if (/\btamil\b/.test(titleText)) return 'Tamil';
  if (/\btelugu\b/.test(titleText)) return 'Telugu';
  if (/\bhindi\b/.test(titleText)) return 'Hindi';
  if (/\bmalayalam\b/.test(titleText)) return 'Malayalam';
  if (/\bmarathi\b/.test(titleText)) return 'Marathi';
  if (/\b(in sanskrit|sanskrit medium|संस्कृत)\b/.test(titleText)) return 'Sanskrit';
  if (/\bin kannada\b/.test(fullText)) return 'Kannada';
  if (/\bin tamil\b/.test(fullText)) return 'Tamil';
  if (/\bin telugu\b/.test(fullText)) return 'Telugu';
  if (/\bin hindi\b/.test(fullText)) return 'Hindi';
  if (/\bin malayalam\b/.test(fullText)) return 'Malayalam';
  return 'English';
}

function extractDurationHours(detailDuration, desc = '') {
  const num = parseFloat(String(detailDuration || '').replace(/[^\d.]/g, ''));
  if (Number.isFinite(num) && num > 0 && num < 500) return String(Math.round(num));
  const hrMatch = String(desc || '').match(/(\d+(?:\.\d+)?)\s*(?:\+?\s*)?(?:hours?|hrs?)\b/i);
  if (hrMatch) return String(Math.round(parseFloat(hrMatch[1])));
  const clsMatch = String(desc || '').match(/(\d+)\s*(?:classes|sessions|lectures|episodes|lessons)\b/i);
  if (clsMatch) return String(Math.max(1, Math.round(parseInt(clsMatch[1], 10) * 1)));
  return '6';
}

function getConfig() {
  return {
    baseUrl: (process.env.EDMINGLE_BASE_URL || 'https://vyoma-api.edmingle.com/nuSource/api/v1').replace(/\/+$/, ''),
    orgId: String(process.env.EDMINGLE_ORG_ID || '683').trim(),
    instituteId: String(process.env.EDMINGLE_INSTITUTE_ID || '483').trim(),
    username: (process.env.EDMINGLE_USERNAME || '').trim(),
    password: process.env.EDMINGLE_PASSWORD || '',
  };
}

function formatPlus(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `${Math.floor(num).toLocaleString('en-US')}+`;
}

// Several requests can notice an expired key together: they all share one login instead of cancelling each other's key
function loginForFreshKey() {
  if (!inflightLogin) {
    inflightLogin = requestFreshKey().finally(() => {
      inflightLogin = null;
    });
  }
  return inflightLogin;
}

async function requestFreshKey() {
  const cfg = getConfig();
  if (!cfg.username || !cfg.password) {
    throw new Error('Edmingle tutor login credentials are not configured in backend/.env');
  }
  const form = new FormData();
  form.append(
    'JSONString',
    JSON.stringify({
      username: cfg.username,
      password: cfg.password,
      persistent_login: true,
    })
  );

  const res = await fetch(`${cfg.baseUrl}/tutor/login`, {
    method: 'POST',
    headers: { ORGID: cfg.orgId, Accept: 'application/json' },
    body: form,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = await res.json();
  const freshKey = data?.user?.apikey || data?.apikey;
  if (!freshKey) {
    throw new Error(`Edmingle login failed: ${data?.message || res.status}`);
  }
  currentApiKey = freshKey;
  console.log('[Edmingle] Obtained fresh API key via /tutor/login.');
  return freshKey;
}

async function edmingleGet(endpoint, allowRetry = true) {
  const cfg = getConfig();
  if (!currentApiKey) {
    currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
  }
  if (!currentApiKey) {
    await loginForFreshKey();
  }

  const usedKey = currentApiKey;
  const res = await fetch(`${cfg.baseUrl}${endpoint}`, {
    headers: {
      APIKEY: usedKey,
      ORGID: cfg.orgId,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = await res.json();

  // Edmingle error 10002 = invalid/expired API key -> auto-login & retry seamlessly
  if (allowRetry && (data?.code === 10002 || res.status === 401)) {
    if (currentApiKey === usedKey) await loginForFreshKey(); // otherwise another request already renewed it
    return edmingleGet(endpoint, false);
  }

  return data;
}

/**
 * The ONE definition of "a Vyoma course": published in our organisation, not archived, has Status and Type,
 * has learners, and counted once per name. Both the total count and the free-courses page use this list.
 * Throws if Edmingle does not answer properly, so a wrong number can never replace the last correct one.
 */
async function fetchUniquePublishedBundles() {
  const { orgId } = getConfig();
  const PER_PAGE = 1000;
  const byId = new Map();
  for (let page = 1; page <= 20; page += 1) {
    const res = await edmingleGet(
      `/bundles/list?organization_id=${encodeURIComponent(orgId)}&page=${page}&per_page=${PER_PAGE}`
    );
    if (!Array.isArray(res?.bundle)) throw new Error(`Edmingle course list unavailable (code ${res?.code})`);
    const before = byId.size;
    res.bundle.forEach((b) => byId.set(String(b.bundle_id), b));
    const total = Number(res?.page_context?.total_rows);
    if (byId.size === before) break;
    if (Number.isFinite(total) && total > 0 ? byId.size >= total : res.bundle.length < PER_PAGE) break;
  }

  // Deduplicate by normalized bundle_name (keep highest-enrollment entry)
  const byName = new Map();
  for (const b of byId.values()) {
    const inOrg = Array.isArray(b.published_org_ids) && b.published_org_ids.map(String).includes(orgId);
    if (!inOrg || Number(b.is_archived) === 1 || !(Number(b.enrollments) > 0)) continue;
    const cfs = Array.isArray(b.customfield_data) ? b.customfield_data : [];
    const has = (name) => cfs.some((c) => c.field_display_name === name && c.field_value);
    if (!has('Status') || !has('Type')) continue;
    const nameKey = String(b.bundle_name || '').trim().toLowerCase();
    if (!nameKey) continue;
    const prev = byName.get(nameKey);
    if (!prev || Number(b.enrollments) > Number(prev.enrollments)) byName.set(nameKey, b);
  }
  if (byName.size === 0) throw new Error('Edmingle returned no published courses');
  return Array.from(byName.values());
}

/** Registered users = all learners in the Vyoma organisation on Edmingle who are not archived. */
async function fetchRegisteredUsers() {
  const res = await edmingleGet('/organization/students?is_archived=0&page=1&per_page=1');
  const total = Number(res?.page_context?.total_rows);
  if (!(total > 0)) throw new Error(`Edmingle learner count unavailable (code ${res?.code})`);
  return total;
}

/** Dedicated teachers = active tutors of the organisation, without volunteer, test and support accounts. */
async function fetchTeacherCount() {
  const { orgId } = getConfig();
  const NON_TEACHER_RE = /\b(volunteer|resource team|scholars of|sharada lipi teachers|test|demo|admin|support)\b/i;
  const PER_PAGE = 300;
  let count = 0;
  let received = 0;
  for (let page = 1; page <= 20; page += 1) {
    const res = await edmingleGet(`/organization/tutors?page=${page}&per_page=${PER_PAGE}`);
    if (!Array.isArray(res?.tutors)) throw new Error(`Edmingle teacher list unavailable (code ${res?.code})`);
    received += res.tutors.length;
    count += res.tutors.filter(
      (t) =>
        String(t.role) === '0' &&
        String(t.is_archived) === '0' &&
        Array.isArray(t.organization_ids) &&
        t.organization_ids.map(String).includes(orgId) &&
        !NON_TEACHER_RE.test(String(t.name || ''))
    ).length;
    const total = Number(res?.page_context?.total_rows);
    if (res.tutors.length === 0 || (total > 0 ? received >= total : res.tutors.length < PER_PAGE)) break;
  }
  return count;
}

/** Saves the last correct numbers and free-course list, so a server restart never falls back to old figures. */
async function saveSnapshot(part) {
  try {
    if (isDbConnected()) {
      const set = {};
      Object.keys(part).forEach((k) => {
        set[`data.${k}`] = part[k];
      });
      await SiteContent.updateOne({ key: SNAPSHOT_KEY }, { $set: set }, { upsert: true, setDefaultsOnInsert: false });
    } else {
      const store = readLocalStore();
      store.edmingle = { ...(store.edmingle || {}), ...part };
      writeLocalStore(store);
    }
  } catch (err) {
    console.warn('[Edmingle] Could not save last-known numbers:', err.message);
  }
}

async function restoreSnapshot() {
  if (cachedStats && cachedFreeCourses) return;
  try {
    const saved = isDbConnected()
      ? (await SiteContent.findOne({ key: SNAPSHOT_KEY }).lean())?.data
      : readLocalStore().edmingle;
    if (!cachedStats && Number(saved?.stats?.courses) > 0) cachedStats = saved.stats;
    if (!cachedFreeCourses && saved?.free?.items?.length > 0) {
      cachedFreeCourses = { ...saved.free, fetchedMs: 0 }; // 0 = refresh from Edmingle at the next chance
    }
  } catch (err) {
    console.warn('[Edmingle] Could not load last-known numbers:', err.message);
  }
}

/** Numbers for the website: total courses + free courses, always from the same place. */
function getPublicStats() {
  if (!cachedStats) return null;
  return { ...cachedStats, freeCourses: cachedFreeCourses?.count || null };
}

async function fetchLiveEdmingleStats() {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    const t0 = Date.now();
    try {
      // Ensure we have a valid key first before firing 3 parallel requests
      if (!currentApiKey) {
        currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
        if (!currentApiKey) await loginForFreshKey();
      }

      // Each figure is fetched on its own: if one fails it keeps its last correct value and the others still update
      const [courses, users, teachers] = (
        await Promise.allSettled([
          fetchUniquePublishedBundles().then((list) => list.length),
          fetchRegisteredUsers(),
          fetchTeacherCount(),
        ])
      ).map((result, idx) => {
        const key = ['courses', 'users', 'teachers'][idx];
        if (result.status === 'fulfilled' && result.value > 0) return result.value;
        console.warn(`[Edmingle] Could not refresh ${key}:`, result.reason?.message || result.value);
        return null;
      });

      const next = {
        courses: courses || cachedStats?.courses,
        users: users || cachedStats?.users,
        teachers: teachers || cachedStats?.teachers,
      };
      if ((courses || users || teachers) && next.courses && next.users && next.teachers) {
        const changed = ['courses', 'users', 'teachers'].some((key) => cachedStats?.[key] !== next[key]);
        cachedStats = {
          ...next,
          formatted: {
            courses: formatPlus(next.courses),
            users: formatPlus(next.users),
            teachers: formatPlus(next.teachers),
          },
          updatedAt: new Date().toISOString(),
          source: 'edmingle-live',
        };
        if (changed) await saveSnapshot({ stats: cachedStats });
        console.log(
          `[Edmingle] Live stats updated in ${Date.now() - t0} ms -> Courses: ${cachedStats.formatted.courses}, Users: ${cachedStats.formatted.users}, Teachers: ${cachedStats.formatted.teachers}`
        );
      }
      return cachedStats;
    } catch (err) {
      console.warn('[Edmingle] Stats refresh failed:', err.message);
      return cachedStats;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

function getCachedEdmingleStats() {
  return cachedStats;
}

/**
 * Injects ONLY the 3 live Edmingle metrics (Unique Courses, Registered Users, Dedicated Teachers)
 * into a SiteContent data object, leaving all other stats and CMS fields untouched.
 */
function applyEdmingleStatsToContent(contentData) {
  if (!cachedStats) return contentData;
  // Also works when nothing is saved in the CMS yet (for example after "Reset to defaults")
  if (!contentData || typeof contentData !== 'object') return { edmingleStats: getPublicStats() };

  const next = { ...contentData, edmingleStats: getPublicStats() };

  if (Array.isArray(contentData.stats)) {
    next.stats = contentData.stats.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const lbl = String(item.label || '').toLowerCase();
      if (lbl.includes('course')) {
        return { ...item, value: cachedStats.courses, suffix: '+', live: true };
      }
      if (lbl.includes('user') || lbl.includes('learner') || lbl.includes('student')) {
        return { ...item, value: cachedStats.users, suffix: '+', live: true };
      }
      if (lbl.includes('teacher') || lbl.includes('tutor') || lbl.includes('faculty')) {
        return { ...item, value: cachedStats.teachers, suffix: '+', live: true };
      }
      return item;
    });
  }

  return next;
}

async function fetchLiveFreeCourses(forceRefresh = false) {
  const MAX_AGE_MS = 15 * 60 * 1000;
  if (!forceRefresh && cachedFreeCourses && Date.now() - cachedFreeCourses.fetchedMs < MAX_AGE_MS) {
    return cachedFreeCourses;
  }
  if (inflightFreeCourses) return inflightFreeCourses;

  inflightFreeCourses = (async () => {
    const cfg = getConfig();
    const t0 = Date.now();
    try {
      if (!currentApiKey) {
        currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
        if (!currentApiKey) await loginForFreshKey();
      }

      const [uniqueBundles, coursesRes] = await Promise.all([
        fetchUniquePublishedBundles(),
        edmingleGet('/organization/courses?page=1&per_page=2000'),
      ]);

      if (!Array.isArray(coursesRes?.courses)) {
        throw new Error(`Edmingle course prices unavailable (code ${coursesRes?.code})`);
      }
      const courseMetaMap = new Map();
      for (const c of coursesRes.courses) {
        courseMetaMap.set(String(c.course_id), {
          cost: Number(c.cost || 0),
          category: String(c.category || '').trim(),
          img: String(c.img_url || '').trim(),
        });
      }

      // Verify bundle-level cost === 0 in fast parallel batches (concurrency 25) so ZERO paid courses slip through
      const CONCURRENCY = 25;
      const verifiedFree = [];
      let unchecked = 0; // courses whose price Edmingle did not return
      const lastFree = new Map((cachedFreeCourses?.items || []).map((item) => [item.id, item]));
      for (let i = 0; i < uniqueBundles.length; i += CONCURRENCY) {
        const chunk = uniqueBundles.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          chunk.map(async (b) => {
            const cids = Array.isArray(b.course_ids) ? b.course_ids.map(String) : [];
            const innerPaid = cids.some((id) => (courseMetaMap.get(id)?.cost || 0) > 0);
            if (innerPaid) return null;

            let detail = null;
            for (let attempt = 0; attempt < 3 && !detail; attempt += 1) {
              if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
              try {
                const dRes = await edmingleGet(`/bundles/${b.bundle_id}`);
                detail = dRes?.bundle || null;
              } catch {
                detail = null;
              }
            }
            if (!detail) {
              unchecked += 1;
              // Price unknown: keep what we knew last time, never guess that a course is free
              return lastFree.get(`edm-${b.bundle_id}`) || null;
            }

            const bCost = Number(detail.cost || 0);
            const bActual = Number(detail.actual_cost || 0);
            if (bCost > 0 || bActual > 0) return null; // Paid course — strictly excluded!

            const cfs = Array.isArray(b.customfield_data) ? b.customfield_data : [];
            const typeVal = cfs.find((c) => c.field_display_name === 'Type')?.field_value || 'Free Course';
            const statusVal = cfs.find((c) => c.field_display_name === 'Status')?.field_value || 'Ongoing';
            const firstCourseMeta = cids.map((id) => courseMetaMap.get(id)).find(Boolean) || {};
            const slug = String(b.pretty_name || '').trim();
            const courseUrl = slug
              ? `https://www.sanskritfromhome.org/course-details/${slug}-${b.bundle_id}`
              : `https://www.sanskritfromhome.org/course-details/${b.bundle_id}`;

            const cleanName = String(b.bundle_name || '').trim();
            const cleanDesc = stripHtml(b.bundle_description || detail?.bundle_description || '');

            return {
              sl: String(b.bundle_id),
              id: `edm-${b.bundle_id}`,
              name: cleanName,
              url: courseUrl,
              nature: String(typeVal).trim() || 'Free Course',
              subject: detectCourseSubject(cleanName, cleanDesc, firstCourseMeta.category),
              language: detectCourseLanguage(cleanName, cleanDesc, detail?.languages),
              description: cleanDesc,
              tutors: 'Vyoma Sanskrit Scholars',
              lectures: '',
              duration: extractDurationHours(detail?.duration, cleanDesc),
              status: String(statusVal).split(',')[0].trim() || 'Ongoing',
              image: String(b.img_url || detail?.img_url || firstCourseMeta.img || '').trim(),
              enrollments: Number(b.enrollments || 0),
              free: true,
            };
          })
        );
        for (const item of results) {
          if (item && item.name) verifiedFree.push(item);
        }
      }

      if (verifiedFree.length === 0) throw new Error('Edmingle returned no free courses');
      const mostlyChecked = unchecked <= uniqueBundles.length * 0.05;
      if (unchecked > 0) console.warn(`[Edmingle] ${unchecked} course prices could not be checked.`);
      if (!mostlyChecked && cachedFreeCourses) return cachedFreeCourses; // Edmingle trouble: keep the last good list

      // Sort by popularity (enrollments desc) so the richest courses appear first
      verifiedFree.sort((a, b) => (b.enrollments || 0) - (a.enrollments || 0));

      cachedFreeCourses = {
        items: verifiedFree,
        count: verifiedFree.length,
        updatedAt: new Date().toISOString(),
        fetchedMs: Date.now(),
        source: 'edmingle-live-free',
      };
      if (mostlyChecked) {
        const { fetchedMs, ...toSave } = cachedFreeCourses;
        await saveSnapshot({ free: toSave });
      }
      console.log(
        `[Edmingle] Live FREE courses synced in ${Date.now() - t0} ms -> ${verifiedFree.length} free courses (paid excluded).`
      );
      return cachedFreeCourses;
    } catch (err) {
      console.warn('[Edmingle] Free courses sync failed:', err.message);
      return cachedFreeCourses;
    } finally {
      inflightFreeCourses = null;
    }
  })();

  return inflightFreeCourses;
}

function getCachedFreeCourses() {
  return cachedFreeCourses;
}

function startEdminglePolling(onUpdated, intervalMs = DEFAULT_REFRESH_MS) {
  const notify = () => {
    if (cachedStats && typeof onUpdated === 'function') onUpdated(getPublicStats());
  };
  const refreshAll = async () => {
    await fetchLiveEdmingleStats();
    notify();
    await fetchLiveFreeCourses();
    notify();
  };

  // Last correct numbers first (instant), then live numbers in the background
  restoreSnapshot()
    .then(notify)
    .then(refreshAll)
    .catch((err) => console.warn('[Edmingle] First sync failed:', err.message));

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    refreshAll().catch((err) => console.warn('[Edmingle] Sync failed:', err.message));
  }, intervalMs);

  // Do not keep Node process alive solely for this timer
  if (typeof refreshTimer.unref === 'function') refreshTimer.unref();
}

module.exports = {
  fetchLiveEdmingleStats,
  getCachedEdmingleStats,
  getPublicStats,
  fetchLiveFreeCourses,
  getCachedFreeCourses,
  applyEdmingleStatsToContent,
  startEdminglePolling,
};
