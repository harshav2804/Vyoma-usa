import { useEffect, useMemo, useRef, useState } from 'react';
import Button from '../../components/common/Button';
import Icon from '../../components/common/Icon';
import {
  BlurReveal,
  FloatingMotes,
  ScrollProgressBar,
  ShinyText,
  SplitText,
  StarBorderCard,
} from '../../components/common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';
import { fixCourseText } from '../../utils/textFixes';

const listOf = (list, single) => (Array.isArray(list) ? list : [single]).filter(Boolean);
const subjectsOf = (c) => listOf(c.subjects, c.subject);
const languagesOf = (c) => listOf(c.languages, c.language);

// "21 hrs", "1 hr", "9 months", or nothing when Edmingle has no duration
const durationOf = (c) => c.durationText || (c.duration ? `${c.duration} ${Number(c.duration) === 1 ? 'hr' : 'hrs'}` : '');

export default function Learning() {
  const { content, liveStats } = useSiteContent();
  const [liveFreeCourses, setLiveFreeCourses] = useState(null);
  const [loadingLive, setLoadingLive] = useState(true);

  useEffect(() => {
    let active = true;
    let retryTimer = null;
    const load = (attempt) => {
      cmsApi
        .getLiveFreeCourses()
        .then((res) => {
          if (!Array.isArray(res?.items) || res.items.length === 0) throw new Error('No live courses yet');
          if (active) setLiveFreeCourses(res.items.map(fixCourseText));
        })
        .catch(() => {
          // The server may still be waking up: show the saved list and keep trying for the live one
          if (active && attempt < 4) retryTimer = setTimeout(() => load(attempt + 1), 8000);
        })
        .finally(() => {
          if (active) setLoadingLive(false);
        });
    };
    load(1);
    return () => {
      active = false;
      clearTimeout(retryTimer);
    };
    // Loads again when a course is added, removed or edited in Edmingle while the page is open
  }, [liveStats.freeVersion]);

  const isLive = Boolean(liveFreeCourses);
  const savedCourses = useMemo(() => (content.courses || []).map(fixCourseText), [content.courses]);
  const COURSES = liveFreeCourses || savedCourses;
  // The saved backup list is incomplete, so its size is never shown as the course count
  const freeCount = isLive ? liveFreeCourses.length : liveStats.freeCourses;
  const LINKS = content.links;
  const ORG = content.org;
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All');
  const [language, setLanguage] = useState('All');
  const [status, setStatus] = useState('All');
  const [pageSize, setPageSize] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 700 ? 12 : 24
  );
  const [page, setPage] = useState(1);
  const listTopRef = useRef(null);
  const firstPageRender = useRef(true);

  // When moving between pages, bring the visitor back to the top of the list
  useEffect(() => {
    if (firstPageRender.current) {
      firstPageRender.current = false;
      return;
    }
    const el = listTopRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 96;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  }, [page]);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [expandedSl, setExpandedSl] = useState(null);
  const [brokenImgs, setBrokenImgs] = useState({});

  const subjects = useMemo(
    () => ['All', ...Array.from(new Set(COURSES.flatMap(subjectsOf))).sort()],
    [COURSES]
  );
  const languages = useMemo(
    () => ['All', ...Array.from(new Set(COURSES.flatMap(languagesOf))).sort()],
    [COURSES]
  );
  const statuses = useMemo(
    () => ['All', ...Array.from(new Set(COURSES.map((c) => c.status).filter(Boolean))).sort()],
    [COURSES]
  );

  const totalHours = useMemo(
    () => COURSES.reduce((acc, c) => acc + (Number(c.hours) || 0), 0),
    [COURSES]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COURSES.filter((c) => {
      if (subject !== 'All' && !subjectsOf(c).includes(subject)) return false;
      if (language !== 'All' && !languagesOf(c).includes(language)) return false;
      if (status !== 'All' && c.status !== status) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.tutors.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.language.toLowerCase().includes(q)
      );
    });
  }, [COURSES, query, subject, language, status]);

  const effectiveSize = pageSize === 0 ? filtered.length || 1 : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * effectiveSize, safePage * effectiveSize);

  const resetFilters = () => {
    setQuery('');
    setSubject('All');
    setLanguage('All');
    setStatus('All');
    setPage(1);
  };

  return (
    <div className="lux-courses-page">
      <ScrollProgressBar />

      {/* Royal-Blue Courses Hero */}
      <section className="lux-gal-hero" aria-labelledby="courses-title">
        <div className="lux-aurora" aria-hidden="true">
          <span className="lux-aurora__orb lux-aurora__orb--1" />
          <span className="lux-aurora__orb lux-aurora__orb--2" />
        </div>
        <FloatingMotes />

        <div className="container lux-gal-hero__inner">
          <p className="lux-gal-hero__crumb">
            <a href="/">Home</a>
            <span aria-hidden="true">/</span>
            <span>Courses</span>
          </p>
          <p className="lux-support__eyebrow">
            <span className="lux-head__dot" aria-hidden="true" />
            <ShinyText>
              Vyoma Saṃskṛta-Pāṭhaśālā · Free Courses
            </ShinyText>
          </p>
          <SplitText text="Free Sanskrit Courses Directory." as="h1" id="courses-title" className="lux-gal-hero__title" />
          <p className="lux-gal-hero__lead">
            Vyoma offers {liveStats.coursesText} Sanskrit courses. Explore {freeCount ? `all ${freeCount}` : 'the'} free
            courses here, spanning Vyākaraṇa, Vedānta, Yoga, Gaṇita, Devotional Texts, and Indian Knowledge Systems.
          </p>

          <div className="lux-crs-summary">
            <div>
              <strong>{liveStats.coursesText}</strong>
              <span>Total Courses</span>
            </div>
            {freeCount || loadingLive ? (
              <div>
                <strong>{freeCount || '…'}</strong>
                <span>Free Courses</span>
              </div>
            ) : null}
            {(isLive || loadingLive) && (
              <>
                <div>
                  <strong>{isLive ? subjects.length - 1 : '…'}</strong>
                  <span>Subjects</span>
                </div>
                <div>
                  <strong>{isLive ? languages.length - 1 : '…'}</strong>
                  <span>Languages</span>
                </div>
                <div>
                  <strong>{isLive ? `${Math.round(totalHours).toLocaleString('en-US')}+` : '…'}</strong>
                  <span>Study Hours</span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Filter Toolbar + Luxury Data Table */}
      <section ref={listTopRef} className="lux-crs-body section" aria-label="Courses directory table">
        <div className="container">
          <BlurReveal className="lux-crs-toolbar">
            <div className="lux-crs-search">
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search courses, tutors, or subjects…"
                aria-label="Search courses"
              />
            </div>

            <div className="lux-crs-filters">
              <select
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by subject"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Subjects' : s}
                  </option>
                ))}
              </select>

              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by language"
              >
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {l === 'All' ? 'All Languages' : l}
                  </option>
                ))}
              </select>

              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
              >
                {statuses.map((st) => (
                  <option key={st} value={st}>
                    {st === 'All' ? 'All Statuses' : st}
                  </option>
                ))}
              </select>

              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
              >
                <option value={12}>12 per page</option>
                <option value={24}>24 per page</option>
                <option value={48}>48 per page</option>
                <option value={96}>96 per page</option>
                <option value={0}>Show All{isLive ? ` (${COURSES.length})` : ''}</option>
              </select>
            </div>

            <div className="lux-crs-meta">
              <span>
                {isLive ? (
                  <>
                    Showing <strong>{paged.length}</strong> of <strong>{filtered.length}</strong> free courses
                  </>
                ) : loadingLive ? (
                  'Loading courses…'
                ) : (
                  'Some courses may not be shown right now. Please check back soon.'
                )}
              </span>
              <div className="lux-crs-meta__right">
                {(query || subject !== 'All' || language !== 'All' || status !== 'All') && (
                  <button type="button" className="lux-crs-reset" onClick={resetFilters}>
                    Clear filters
                  </button>
                )}
                <div className="lux-crs-view-toggle" role="group" aria-label="Course view mode">
                  <button
                    type="button"
                    className={viewMode === 'cards' ? 'is-active' : ''}
                    onClick={() => setViewMode('cards')}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    className={viewMode === 'table' ? 'is-active' : ''}
                    onClick={() => setViewMode('table')}
                  >
                    Table
                  </button>
                </div>
              </div>
            </div>
          </BlurReveal>

          {loadingLive && !isLive ? (
            <div className="lux-crs-card-grid" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div className="lux-crs-card is-loading" key={n} />
              ))}
            </div>
          ) : viewMode === 'cards' ? (
            paged.length === 0 ? (
              <div className="lux-crs-empty-card">
                No courses match your search criteria. Try clearing filters.
              </div>
            ) : (
              <div className="lux-crs-card-grid">
                {paged.map((course) => {
                  const key = `${course.sl}-${course.name}`;
                  const isOpen = expandedSl === course.sl;
                  const hasImg = Boolean(course.image) && !brokenImgs[key];
                  const shortDesc =
                    course.description && course.description.length > 135 && !isOpen
                      ? `${course.description.slice(0, 135)}…`
                      : course.description;
                  return (
                    <article className="lux-crs-card" key={key}>
                      <a
                        href={course.url || LINKS.sanskritFromHome}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lux-crs-card__media"
                        aria-label={`Open ${course.name}`}
                      >
                        {hasImg ? (
                          <img
                            src={course.image}
                            alt={course.name}
                            loading="lazy"
                            onError={() => setBrokenImgs((prev) => ({ ...prev, [key]: true }))}
                          />
                        ) : (
                          <div className="lux-crs-card__fallback" aria-hidden="true">
                            <span lang="sa">संस्कृतम्</span>
                            <small>{course.subject || 'Vyoma Course'}</small>
                          </div>
                        )}
                        {course.status && (
                          <span
                            className={`lux-crs-card__status ${
                              /ongoing/i.test(course.status) ? 'is-ongoing' : 'is-done'
                            }`}
                          >
                            {course.status}
                          </span>
                        )}
                      </a>

                      <div className="lux-crs-card__body">
                        <div className="lux-crs-card__pills">
                          {course.subject && (
                            <span className="lux-crs-pill lux-crs-pill--subject">{course.subject}</span>
                          )}
                          {course.language && (
                            <span className="lux-crs-pill lux-crs-pill--lang">{course.language}</span>
                          )}
                        </div>

                        <h3 className="lux-crs-card__title">
                          {course.url ? (
                            <a href={course.url} target="_blank" rel="noopener noreferrer">
                              {course.name}
                            </a>
                          ) : (
                            course.name
                          )}
                        </h3>

                        {course.tutors && (
                          <p className="lux-crs-card__tutor">
                            <strong>Tutor:</strong> {course.tutors}
                          </p>
                        )}

                        {shortDesc && (
                          <p className="lux-crs-card__desc">
                            {shortDesc}{' '}
                            {course.description.length > 135 && (
                              <button
                                type="button"
                                className="lux-crs-more"
                                onClick={() => setExpandedSl(isOpen ? null : course.sl)}
                              >
                                {isOpen ? 'Show less' : 'Read more'}
                              </button>
                            )}
                          </p>
                        )}

                        <div className="lux-crs-card__foot">
                          <div className="lux-crs-card__stats">
                            {course.lectures && <span>{course.lectures} {course.lectures === '1' ? 'Lecture' : 'Lectures'}</span>}
                            {durationOf(course) && <span>{durationOf(course)}</span>}
                          </div>
                          {course.url && (
                            <a
                              href={course.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="lux-crs-card__cta"
                            >
                              <span>Open Course</span>
                              <Icon name="external" size={13} />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : (
          <StarBorderCard className="lux-crs-table-star">
            <div className="lux-crs-table-wrap">
              <table className="lux-crs-table">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Course Name &amp; Description</th>
                    <th>Subject</th>
                    <th>Language</th>
                    <th>Tutors</th>
                    <th>Lectures</th>
                    <th>Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="lux-crs-empty">
                        No courses match your search criteria. Try clearing filters.
                      </td>
                    </tr>
                  ) : (
                    paged.map((course, idx) => {
                      const key = `${course.sl}-${course.name}`;
                      const isOpen = expandedSl === course.sl;
                      const hasImg = Boolean(course.image) && !brokenImgs[key];
                      const shortDesc =
                        course.description.length > 155 && !isOpen
                          ? `${course.description.slice(0, 155)}…`
                          : course.description;
                      return (
                        <tr key={key}>
                          <td data-label="No." className="lux-crs-sl">
                            {(safePage - 1) * effectiveSize + idx + 1}
                          </td>
                          <td data-label="Course" className="lux-crs-name-cell">
                            <div className="lux-crs-row-flex">
                              {hasImg && (
                                <a
                                  href={course.url || LINKS.sanskritFromHome}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="lux-crs-thumb"
                                  tabIndex={-1}
                                  aria-hidden="true"
                                >
                                  <img
                                    src={course.image}
                                    alt=""
                                    loading="lazy"
                                    onError={() => setBrokenImgs((prev) => ({ ...prev, [key]: true }))}
                                  />
                                </a>
                              )}
                              <div className="lux-crs-row-info">
                                <div className="lux-crs-title-row">
                                  {course.url ? (
                                    <a
                                      href={course.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="lux-crs-link"
                                    >
                                      <span>{course.name}</span>
                                      <Icon name="external" size={14} />
                                    </a>
                                  ) : (
                                    <span className="lux-crs-link">{course.name}</span>
                                  )}
                                  {course.nature && <span className="lux-crs-nature">{course.nature}</span>}
                                </div>
                                {course.description && (
                                  <p className="lux-crs-desc">
                                    {shortDesc}{' '}
                                    {course.description.length > 155 && (
                                      <button
                                        type="button"
                                        className="lux-crs-more"
                                        onClick={() => setExpandedSl(isOpen ? null : course.sl)}
                                      >
                                        {isOpen ? 'Show less' : 'Read more'}
                                      </button>
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td data-label="Subject">
                            {course.subject && <span className="lux-crs-pill lux-crs-pill--subject">{course.subject}</span>}
                          </td>
                          <td data-label="Language">
                            {course.language && <span className="lux-crs-pill lux-crs-pill--lang">{course.language}</span>}
                          </td>
                          <td data-label="Tutors" className="lux-crs-tutor">
                            {course.tutors}
                          </td>
                          <td data-label="Lectures" className="lux-crs-num">
                            {course.lectures}
                          </td>
                          <td data-label="Duration (hrs)" className="lux-crs-num">
                            {course.durationText || course.duration}
                          </td>
                          <td data-label="Status">
                            <span
                              className={`lux-crs-status ${
                                /ongoing/i.test(course.status) ? 'is-ongoing' : 'is-done'
                              }`}
                            >
                              {course.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </StarBorderCard>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && !(loadingLive && !isLive) && (
            <div className="lux-crs-pager" aria-label="Courses pagination">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Previous
              </button>
              <span>
                Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next →
              </button>
            </div>
          )}

          {/* Support Callout */}
          <BlurReveal className="lux-gal-cta">
            <div>
              <h2>Help keep Sanskrit courses free and accessible worldwide.</h2>
              <p>
                {ORG.legalName} · 501(c)(3) Non-Profit Public Charity · EIN {ORG.ein}
              </p>
            </div>
            <Button href="/donate" variant="light" size="lg" icon="heart" className="lux-pill-btn">
              Donate to Vyoma
            </Button>
          </BlurReveal>
        </div>
      </section>
    </div>
  );
}

