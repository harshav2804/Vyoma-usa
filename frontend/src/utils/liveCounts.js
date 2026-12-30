/**
 * SINGLE SOURCE OF TRUTH for the course count shown anywhere on the website.
 *
 * Never type a course number ("405+ Courses") into a page. Write the token instead:
 *   {courses}     -> total unique courses in Edmingle, e.g. "511+"
 *   {freeCourses} -> free courses in Edmingle, e.g. "458+"
 *   {learners}    -> registered users in Edmingle
 *   {teachers}    -> dedicated teachers in Edmingle
 *
 * Older text already saved in the admin panel ("Browse 215+ Courses") is corrected automatically too.
 * `npm run check:counts` (runs before every build) stops the build if a number is typed in again.
 */
const WORDS =
  '(?:free|online|live|unique|structured|self-paced|recorded|official|open|digital|e-learning|sanskrit|and|&)';
const TYPED_COUNT = new RegExp(`\\b(\\d[\\d,]*)\\s?\\+(\\s+(?:${WORDS}\\s+){0,5}courses?\\b)`, 'gi');
const TYPED_LEARNERS =
  /\b(\d[\d,]*)\s?\+(\s+(?:(?:committed|registered|global|active|online|sanskrit)\s+){0,3}(?:learners|users|students)\b)/gi;

/** Which live number a counter shows, decided by its label (never by its position). */
export function liveStatKey(label) {
  const text = String(label || '');
  if (/course/i.test(text)) return 'courses';
  if (/user|learner|student/i.test(text)) return 'users';
  if (/teacher|tutor|faculty/i.test(text)) return 'teachers';
  return null;
}

export function withLiveCounts(text, liveStats) {
  if (typeof text !== 'string' || !liveStats?.coursesText) return text;
  const total = liveStats.coursesText;
  const free = liveStats.freeCoursesText || total;
  return text
    .replace(/\{courses\}/g, total)
    .replace(/\{freeCourses\}/g, free)
    .replace(/\{learners\}/g, liveStats.usersText || '')
    .replace(/\{teachers\}/g, liveStats.teachersText || '')
    .replace(TYPED_LEARNERS, (match, num, rest) =>
      // Only whole-platform figures; "200+ learners" at one event stays as written
      Number(num.replace(/,/g, '')) >= 50000 && liveStats.usersText ? `${liveStats.usersText}${rest}` : match
    )
    .replace(TYPED_COUNT, (match, num, rest) => {
      if (Number(num.replace(/,/g, '')) < 100) return match; // small numbers are not the catalogue size
      return `${/\bfree\b/i.test(rest) ? free : total}${rest}`;
    });
}

/** Applies withLiveCounts to every text inside an object, keeping unchanged parts identical (same reference). */
export function deepWithLiveCounts(value, liveStats, skipKeys = []) {
  if (typeof value === 'string') return withLiveCounts(value, liveStats);
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((v) => {
      const next = deepWithLiveCounts(v, liveStats);
      if (next !== v) changed = true;
      return next;
    });
    return changed ? out : value;
  }
  if (value && typeof value === 'object') {
    let out = value;
    Object.keys(value).forEach((key) => {
      if (skipKeys.includes(key)) return;
      const next = deepWithLiveCounts(value[key], liveStats);
      if (next !== value[key]) {
        if (out === value) out = { ...value };
        out[key] = next;
      }
    });
    return out;
  }
  return value;
}

/** Newest Edmingle numbers: placed in the page by the server, sent with the content, or checked while the page is open. */
export function newestStats(fromContent, polled) {
  const fromPage = typeof window !== 'undefined' ? window.__VYOMA_LIVE_STATS__ : null;
  const usable = [polled, fromContent, fromPage].filter((s) => Number(s?.courses) > 0);
  usable.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return usable[0] || null;
}
