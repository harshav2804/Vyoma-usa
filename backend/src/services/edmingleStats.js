const DEFAULT_REFRESH_MS = 10 * 60 * 1000; // Refresh from Edmingle every 10 minutes

let currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
let cachedStats = null; // { courses, users, teachers, formatted: { courses, users, teachers }, updatedAt }
let inflightRefresh = null;
let refreshTimer = null;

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

async function loginForFreshKey() {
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

  const res = await fetch(`${cfg.baseUrl}${endpoint}`, {
    headers: {
      APIKEY: currentApiKey,
      ORGID: cfg.orgId,
      Accept: 'application/json',
    },
  });
  const data = await res.json();

  // Edmingle error 10002 = invalid/expired API key -> auto-login & retry seamlessly
  if (allowRetry && (data?.code === 10002 || res.status === 401)) {
    await loginForFreshKey();
    return edmingleGet(endpoint, false);
  }

  return data;
}

async function fetchLiveEdmingleStats() {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    const cfg = getConfig();
    const t0 = Date.now();
    try {
      // Ensure we have a valid key first before firing 3 parallel requests
      if (!currentApiKey) {
        currentApiKey = (process.env.EDMINGLE_API_KEY || '').trim();
        if (!currentApiKey) await loginForFreshKey();
      }

      const [bundlesRes, studentsRes, tutorsRes] = await Promise.all([
        edmingleGet(`/bundles/list?organization_id=${encodeURIComponent(cfg.orgId)}&page=1&per_page=1000`),
        edmingleGet('/organization/students?is_archived=0&page=1&per_page=1'),
        edmingleGet('/organization/tutors?page=1&per_page=300'),
      ]);

      const bundles = Array.isArray(bundlesRes?.bundle) ? bundlesRes.bundle : [];
      const publishedCourses = bundles.filter((b) => {
        const inOrg = Array.isArray(b.published_org_ids) && b.published_org_ids.map(String).includes(cfg.orgId);
        if (!inOrg || Number(b.is_archived) === 1) return false;
        const cfs = Array.isArray(b.customfield_data) ? b.customfield_data : [];
        const hasStatus = cfs.some((c) => c.field_display_name === 'Status' && c.field_value);
        const hasType = cfs.some((c) => c.field_display_name === 'Type' && c.field_value);
        return hasStatus && hasType && Number(b.enrollments) > 0;
      });
      const courses = publishedCourses.length || Number(bundlesRes?.page_context?.total_rows);

      const users = Number(studentsRes?.page_context?.total_rows);

      const NON_TEACHER_RE = /\b(volunteer|resource team|scholars of|sharada lipi teachers|test|demo|admin|support)\b/i;
      const tutors = Array.isArray(tutorsRes?.tutors) ? tutorsRes.tutors : [];
      const orgTeachers = tutors.filter(
        (t) =>
          String(t.role) === '0' &&
          String(t.is_archived) === '0' &&
          Array.isArray(t.organization_ids) &&
          t.organization_ids.map(String).includes(cfg.orgId) &&
          !NON_TEACHER_RE.test(String(t.name || ''))
      );
      const teachers = orgTeachers.length || Number(tutorsRes?.page_context?.total_rows);

      if (Number.isFinite(courses) && Number.isFinite(users) && Number.isFinite(teachers)) {
        cachedStats = {
          courses,
          users,
          teachers,
          formatted: {
            courses: formatPlus(courses),
            users: formatPlus(users),
            teachers: formatPlus(teachers),
          },
          updatedAt: new Date().toISOString(),
          source: 'edmingle-live',
        };
        console.log(
          `[Edmingle] Live stats updated in ${Date.now() - t0} ms -> Courses: ${cachedStats.formatted.courses}, Users: ${cachedStats.formatted.users}, Teachers: ${cachedStats.formatted.teachers}`
        );
      } else {
        console.warn('[Edmingle] Incomplete stats response:', {
          courses: bundlesRes?.code,
          users: studentsRes?.code,
          teachers: tutorsRes?.code,
        });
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
  if (!cachedStats || !contentData || typeof contentData !== 'object') {
    return contentData;
  }

  const next = { ...contentData, edmingleStats: cachedStats };

  if (Array.isArray(contentData.stats)) {
    next.stats = contentData.stats.map((item, idx) => {
      if (!item || typeof item !== 'object') return item;
      const lbl = String(item.label || '').toLowerCase();
      if (lbl.includes('course') || idx === 0) {
        return { ...item, value: cachedStats.courses, suffix: '+', live: true };
      }
      if (lbl.includes('user') || lbl.includes('learner') || lbl.includes('student') || idx === 1) {
        return { ...item, value: cachedStats.users, suffix: '+', live: true };
      }
      if (lbl.includes('teacher') || lbl.includes('tutor') || lbl.includes('faculty') || idx === 2) {
        return { ...item, value: cachedStats.teachers, suffix: '+', live: true };
      }
      return item;
    });
  }

  return next;
}

function startEdminglePolling(onUpdated, intervalMs = DEFAULT_REFRESH_MS) {
  // Initial fetch in background (non-blocking startup)
  fetchLiveEdmingleStats().then((stats) => {
    if (stats && typeof onUpdated === 'function') onUpdated(stats);
  });

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(async () => {
    const prevKey = cachedStats ? `${cachedStats.courses}-${cachedStats.users}-${cachedStats.teachers}` : '';
    const stats = await fetchLiveEdmingleStats();
    const nextKey = stats ? `${stats.courses}-${stats.users}-${stats.teachers}` : '';
    if (stats && nextKey !== prevKey && typeof onUpdated === 'function') {
      onUpdated(stats);
    }
  }, intervalMs);

  // Do not keep Node process alive solely for this timer
  if (typeof refreshTimer.unref === 'function') refreshTimer.unref();
}

module.exports = {
  fetchLiveEdmingleStats,
  getCachedEdmingleStats,
  applyEdmingleStatsToContent,
  startEdminglePolling,
};
