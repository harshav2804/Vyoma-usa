const crypto = require('crypto');
const SiteContent = require('../models/SiteContent');
const { isDbConnected } = require('../config/database');
const { readLocalStore, writeLocalStore } = require('../utils/localStore');
const { readFields, toList, buildCourse } = require('./courseFields');

const SNAPSHOT_KEY = 'edmingle-last-known'; // separate document, never mixed with the CMS content ('main')
const CATALOG_FORMAT = 2; // saved lists from before this format had guessed subjects and hours, so they are not reused
const DEFAULT_REFRESH_MS = 5 * 60 * 1000; // Refresh live from Edmingle every 5 minutes

let currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
let cachedStats = null; // { courses, users, teachers, formatted: { courses, users, teachers }, updatedAt }
let cachedFreeCourses = null; // { items: [], count: 0, updatedAt }
let inflightRefresh = null;
let inflightFreeCourses = null;
let refreshTimer = null;
let inflightLogin = null;
const REQUEST_TIMEOUT_MS = 30 * 1000; // a hanging Edmingle request must never block later updates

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
    if (!cachedFreeCourses && saved?.free?.format === CATALOG_FORMAT && saved.free.items?.length > 0) {
      cachedFreeCourses = { ...saved.free, fetchedMs: 0 }; // 0 = refresh from Edmingle at the next chance
    }
  } catch (err) {
    console.warn('[Edmingle] Could not load last-known numbers:', err.message);
  }
}

/** Numbers for the website: total courses + free courses, always from the same place. */
function getPublicStats() {
  if (!cachedStats) return null;
  return { ...cachedStats, freeCourses: cachedFreeCourses?.count || null, freeVersion: cachedFreeCourses?.version || null };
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

/**
 * The public course list that sanskritfromhome.org itself shows, with teacher, subject, language, hours, lectures,
 * picture and the correct course link for each course.
 */
async function fetchPublicListing() {
  const { instituteId } = getConfig();
  const byId = new Map();
  for (let page = 1; page <= 20; page += 1) {
    const res = await edmingleGet(
      `/institute/${encodeURIComponent(instituteId)}/courses?get_tutors=1&get_tags=1&get_student_count=1` +
        `&course_tag_ids=3,4,5,8,23,24,25&order_by=DESC&per_page=1000&page=${page}`
    );
    if (!Array.isArray(res?.institute_courses)) throw new Error(`Edmingle public list unavailable (code ${res?.code})`);
    res.institute_courses.forEach((d) => (d?.course_bundles || []).forEach((b) => byId.set(String(b.bundle_id), b)));
    if (!res.page_context?.has_more_page) break;
  }
  if (byId.size === 0) throw new Error('Edmingle public list is empty');
  return byId;
}

const PRICE_RECHECK_MS = 6 * 60 * 60 * 1000;
const checkedPrices = new Map(); // bundle_id -> { paid, detail, at }: only new courses need a separate price request

async function checkPrice(bundleId) {
  const known = checkedPrices.get(bundleId);
  if (known && Date.now() - known.at < PRICE_RECHECK_MS) return known;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    try {
      const detail = (await edmingleGet(`/bundles/${bundleId}`))?.bundle;
      if (detail) {
        const entry = {
          paid: Number(detail.cost || 0) > 0 || Number(detail.actual_cost || 0) > 0,
          detail: {
            img_url: detail.img_url,
            institution_bundle_id: detail.institution_bundle_id,
            bundle_description: detail.bundle_description,
          },
          at: Date.now(),
        };
        checkedPrices.set(bundleId, entry);
        return entry;
      }
    } catch {
      // try again
    }
  }
  return known || null;
}

async function fetchLiveFreeCourses(forceRefresh = false) {
  const MAX_AGE_MS = 4 * 60 * 1000;
  if (!forceRefresh && cachedFreeCourses && Date.now() - cachedFreeCourses.fetchedMs < MAX_AGE_MS) {
    return cachedFreeCourses;
  }
  if (inflightFreeCourses) return inflightFreeCourses;

  inflightFreeCourses = (async () => {
    const t0 = Date.now();
    try {
      const [records, coursesRes, listing] = await Promise.all([
        fetchUniquePublishedBundles(),
        edmingleGet('/organization/courses?page=1&per_page=2000'),
        fetchPublicListing().catch((err) => {
          console.warn('[Edmingle] Public course list failed, using course records:', err.message);
          return null;
        }),
      ]);
      if (!Array.isArray(coursesRes?.courses)) {
        throw new Error(`Edmingle course prices unavailable (code ${coursesRes?.code})`);
      }
      const innerCourses = new Map(coursesRes.courses.map((c) => [String(c.course_id), c]));
      const recordById = new Map(records.map((b) => [String(b.bundle_id), b]));

      // Free courses a visitor can really open. New ones appear by themselves at the next sync.
      const candidates = new Map(); // course name -> { listed, record }
      const add = (listed, record) => {
        const course = listed || record;
        const key = String(course.bundle_name || '').trim().toLowerCase();
        const learners = (c) => Number(c?.listed?.student_count ?? c?.record?.enrollments ?? 0);
        const entry = { listed, record };
        if (key && (!candidates.has(key) || learners(entry) > learners(candidates.get(key)))) candidates.set(key, entry);
      };
      if (listing) {
        for (const [id, listed] of listing) {
          const fields = readFields(listed, null);
          const isCourse = toList(fields.Type).length > 0; // learning programmes have no Type
          // Finished courses nobody can join are left out. New and upcoming ones always show, even with no learners yet
          const isClosedAndUnused =
            /completed/i.test(toList(fields.Status)[0] || '') &&
            !Number(listed.student_count) &&
            !Number(listed.is_course_enrollment_allowed);
          const isPaid = Number(listed.cost || 0) > 0 || Number(listed.actual_cost || 0) > 0;
          if (isCourse && !isClosedAndUnused && !isPaid) add(listed, recordById.get(id));
        }
      } else {
        records.forEach((record) => add(null, record));
      }

      const queue = Array.from(candidates.values());
      const items = [];
      let unchecked = 0; // courses whose price Edmingle did not return
      const lastFree = new Map((cachedFreeCourses?.items || []).map((item) => [item.id, item]));
      const CONCURRENCY = 25;
      for (let i = 0; i < queue.length; i += CONCURRENCY) {
        const results = await Promise.all(
          queue.slice(i, i + CONCURRENCY).map(async ({ listed, record }) => {
            const course = listed || record;
            const id = String(course.bundle_id);
            const inner = (course.course_ids || []).map((cid) => innerCourses.get(String(cid))).filter(Boolean);
            if (inner.some((c) => Number(c.cost || 0) > 0)) return null;
            const price = await checkPrice(id);
            if (!price) {
              unchecked += 1;
              // Price unknown: keep what we knew last time, never guess that a course is free
              return lastFree.get(`edm-${id}`) || null;
            }
            if (price.paid) return null; // Paid course — strictly excluded!
            return buildCourse({ listed, record, detail: price.detail, fallbackImage: inner[0]?.img_url });
          })
        );
        items.push(...results.filter((item) => item?.name));
      }

      if (items.length === 0) throw new Error('Edmingle returned no free courses');
      const mostlyChecked = unchecked <= queue.length * 0.05;
      if (unchecked > 0) console.warn(`[Edmingle] ${unchecked} course prices could not be checked.`);
      if (!mostlyChecked && cachedFreeCourses) return cachedFreeCourses; // Edmingle trouble: keep the last good list
      // The simpler record list must not replace a complete list that has teachers and correct links
      if (!listing && cachedFreeCourses?.detailsFrom === 'public-list') return cachedFreeCourses;

      // Upcoming and ongoing courses first (so newly added ones are seen), then the most popular
      const order = (item) => (/upcoming/i.test(item.status) ? 0 : /ongoing/i.test(item.status) ? 1 : 2);
      items.sort((a, b) => order(a) - order(b) || b.enrollments - a.enrollments);

      // Changes only when something visitors see changes (not for every new enrolment)
      const visible = items.map(({ enrollments, ...rest }) => rest).sort((a, b) => a.id.localeCompare(b.id));
      const version = crypto.createHash('sha1').update(JSON.stringify(visible)).digest('hex').slice(0, 12);
      const changed = version !== cachedFreeCourses?.version;

      cachedFreeCourses = {
        items,
        count: items.length,
        version,
        format: CATALOG_FORMAT,
        detailsFrom: listing ? 'public-list' : 'course-records',
        updatedAt: new Date().toISOString(),
        fetchedMs: Date.now(),
        source: 'edmingle-live-free',
      };
      if (mostlyChecked && changed) {
        const { fetchedMs, ...toSave } = cachedFreeCourses;
        await saveSnapshot({ free: toSave });
      }
      console.log(
        `[Edmingle] Live FREE courses synced in ${Date.now() - t0} ms -> ${items.length} free courses (${cachedFreeCourses.detailsFrom}).`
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
