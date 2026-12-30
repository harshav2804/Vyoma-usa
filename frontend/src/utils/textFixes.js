/**
 * Agreed spellings for the whole website. Text saved in the admin panel, and course text that comes from
 * Edmingle, is corrected with these lists when it is shown, so an old spelling cannot come back.
 */
const SITE_FIXES = [
  [/\bSanskrit ?from ?home(?!\.org)\b/gi, 'Sanskrit From Home'],
  [/\bSanskritFromHome\.org\b/g, 'sanskritfromhome.org'],
  [/\bSanskritfromhome\.org\b/g, 'sanskritfromhome.org'],
  [/\+1 \(513\)-334-7274/g, '+1 (513) 334-7274'],
  [/\b479, Wilson St\b/g, '479 Wilson St'],
  [/\bMI\s*[–-]\s*48220\b/g, 'MI 48220'],
  [/\band the membership fee is \$0\.00/g, 'and membership is free'],
  [/\$0\.00 membership fee\b/g, 'free membership'],
  [/\$0\.00 (open )?membership\b/gi, 'free $1membership'],
  [/विद्या दानं परमं दानम्/g, 'विद्यादानं परमं दानम्'],
  [/\bU S Bank\b/g, 'U.S. Bank'],
  // Sanskrit words in IAST
  [/\bVyakarana\b/g, 'Vyākaraṇa'],
  [/\bvyakarana\b/g, 'vyākaraṇa'],
  [/\bVedanta\b/g, 'Vedānta'],
  [/\bBhagavad Gita\b/g, 'Bhagavad Gītā'],
  [/\bGanita\b/g, 'Gaṇita'],
  [/\bRamayana\b/g, 'Rāmāyaṇa'],
  [/\bSundarakanda\b/g, 'Sundarakāṇḍa'],
  [/\bShastra\b/g, 'Śāstra'],
  [/\bSamskrita-Seva\b/g, 'Saṃskṛta-Sevā'],
];

const COURSE_FIXES = [
  [/\b(does|did) not comprise of\b/g, '$1 not contain'],
  [/\bcompris(es|ed|e) of\b/g, 'compris$1'],
  [/\b([Ff])ocuss(es|ed|ing)\b/g, '$1ocus$2'],
  [/\bmost common type of words\b/g, 'most common types of words'],
  [/\bPatralayadvara\b/g, 'Patracharadvara'],
  [/\bintroduces lot of\b/g, 'introduces a lot of'],
  [/\badvices\b/g, 'advice'],
  [/\bceleberations\b/g, 'celebrations'],
  [/\bconsiderd\b/g, 'considered'],
  [/\benroling\b/g, 'enrolling'],
  [/\bgrammatcially\b/g, 'grammatically'],
  [/\bimprovind\b/g, 'improving'],
  [/\bmanisfestation\b/g, 'manifestation'],
  [/\bmillenia\b/g, 'millennia'],
  [/\bpriniples\b/g, 'principles'],
  [/\brythmic\b/g, 'rhythmic'],
  [/\bsamsasa\b/g, 'samasa'],
  [/\bsuccintly\b/g, 'succinctly'],
  [/\bthe all the\b/g, 'all the'],
  [/\band the, /g, 'and the '],
  [/\bin tamil\b/g, 'in Tamil'],
  [/\b(the|explains) \1\b/g, '$1'],
  [/ +([,.])(?=\s|$)/g, '$1'],
  [/([a-z]{3,}),([a-z]{3,})/g, '$1, $2'],
  [/([a-z]{3,})\.([A-Z][a-z]+)/g, '$1. $2'],
];

const apply = (list, text) => list.reduce((t, [from, to]) => t.replace(from, to), text);

export function fixSiteText(text) {
  if (typeof text !== 'string' || /^(https?:|mailto:|tel:|\/|data:)/i.test(text)) return text;
  return apply(SITE_FIXES, text);
}

export function fixCourseText(course) {
  if (!course?.description) return course;
  const description = apply(COURSE_FIXES, course.description);
  return description === course.description ? course : { ...course, description };
}
