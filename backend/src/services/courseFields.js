/**
 * Reads the official course details that Vyoma's team fills in on Edmingle (Subject, Language, Type, Status,
 * Number of Lectures, Duration, Teacher). Nothing here is guessed: a detail missing in Edmingle stays empty.
 */
function stripHtml(html = '') {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ndash;/gi, '–')
    .replace(/&amp;/gi, '&')
    .replace(/[\u200B-\u200D\u2060\uFEFF](?![\u0900-\u097F])/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toList(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(',');
  return [...new Set(raw.map((v) => stripHtml(v)).filter((v) => v && v !== '-'))];
}

/** Field values by name, from the public course list ("tags") or from the course record ("customfield_data"). */
function readFields(listed, record) {
  const fields = {};
  for (const c of record?.customfield_data || []) {
    if (c?.field_display_name) fields[c.field_display_name] = c.field_value;
  }
  for (const t of listed?.tags || []) {
    if (t?.label && toList(t.value).length > 0) fields[t.label] = t.value;
  }
  return fields;
}

/** "21" -> 21 hours; "Phase 1 - 12 hrs | Phase 2 - 180 hrs" -> 192 hours; "9 months" -> text only, no hours. */
function parseDuration(value) {
  const text = stripHtml(Array.isArray(value) ? value[0] : value);
  const round = (n) => Math.round(n * 100) / 100;
  const inHours = [...text.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:hours?|hrs?)\b/gi)].map((m) => Number(m[1]));
  if (inHours.length > 0) return { hours: round(inHours.reduce((a, b) => a + b, 0)), text: '' };
  if (/\d.*\b(day|week|month|year)s?\b/i.test(text)) return { hours: null, text };
  const num = Number((text.match(/\d+(?:\.\d+)?/) || [])[0]);
  return { hours: num > 0 ? round(num) : null, text: '' };
}

function parseLectures(value) {
  const text = stripHtml(Array.isArray(value) ? value[0] : value);
  const m = text.match(/^(\d+)(?:\s*(?:-|–|to)\s*(\d+))?(?:\s*(?:sessions?|lectures?|classes))?$/i);
  if (!m || Number(m[1]) === 0) return '';
  return m[2] ? `${m[1]}–${m[2]}` : m[1];
}

function teacherNames(listed) {
  return [...new Set((listed?.tutors || []).map((t) => stripHtml(t?.tutor_name)).filter(Boolean))].join(', ');
}

/** The course page on Sanskrit From Home needs the institution's own number, not the general bundle number. */
function courseUrl(listed, record, detail) {
  const id = listed?.institution_bundle_id || record?.institution_bundle_id || detail?.institution_bundle_id;
  const slug = String(listed?.pretty_name || record?.pretty_name || '').trim();
  if (!id) return 'https://www.sanskritfromhome.org/course-listing';
  return `https://www.sanskritfromhome.org/course-details/${slug ? `${encodeURIComponent(slug)}-` : ''}${id}`;
}

/** Everything one course card shows. */
function buildCourse({ listed, record, detail, fallbackImage = '' }) {
  const id = String(listed?.bundle_id || record?.bundle_id);
  const fields = readFields(listed, record);
  const subjects = toList(fields.Subject);
  const languages = [...new Set(toList(fields.Language).flatMap((l) => l.split(/\s*-\s*/)).filter(Boolean))];
  const duration = parseDuration(fields.Duration);
  return {
    sl: id,
    id: `edm-${id}`,
    name: stripHtml(listed?.bundle_name || record?.bundle_name),
    url: courseUrl(listed, record, detail),
    nature: toList(fields.Type)[0] || '',
    subject: subjects.join(', '),
    subjects,
    language: languages.join(' & '),
    languages,
    description: stripHtml(listed?.bundle_description || record?.bundle_description || detail?.bundle_description),
    tutors: teacherNames(listed),
    lectures: parseLectures(fields['Number of Lectures']),
    duration: duration.hours ? String(duration.hours) : '',
    durationText: duration.text,
    hours: duration.hours,
    status: toList(fields.Status)[0] || '',
    image: String(listed?.img_url || record?.img_url || detail?.img_url || fallbackImage || '').split('?')[0].trim(),
    enrollments: Number(listed?.student_count ?? record?.enrollments ?? 0) || 0,
    free: true,
  };
}

module.exports = { stripHtml, toList, readFields, parseDuration, parseLectures, courseUrl, buildCourse };
