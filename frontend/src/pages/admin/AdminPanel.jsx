import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/common/Icon';
import Logo from '../../components/common/Logo';
import {
  DEFAULT_ADMIN_CREDS,
  DEFAULT_DONATION_FAQS,
  DEFAULT_DONATION_TIERS,
  DEFAULT_GALLERY_ALBUMS,
  DEFAULT_MATCHING_COMPANIES,
  useSiteContent,
} from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';
import { mongoMedia } from '../../utils/constants';
import '../../styles/admin.css';

/* -------------------- Reusable Cloud Image Picker -------------------- */
function ImagePicker({ label, value, onChange, hint }) {
  const { uploadPhoto } = useSiteContent();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      const url = await uploadPhoto(file);
      onChange(url);
    } catch {
      setErr('Image upload failed. Please try again.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="as-img-picker">
      <div className="as-img-picker__preview">
        {value ? <img src={value} alt={label || 'Preview'} /> : <span>No image</span>}
      </div>
      <div className="as-img-picker__body">
        {label && <label className="as-label">{label}</label>}
        <input
          type="text"
          className="as-input"
          placeholder="Upload from device or paste image URL…"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        />
        <div className="as-img-picker__actions">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
          <button
            type="button"
            className="as-btn as-btn--soft"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? 'Uploading to MongoDB…' : 'Upload Photo'}
          </button>
          {value && (
            <button type="button" className="as-btn as-btn--ghost" onClick={() => onChange('')}>
              Clear
            </button>
          )}
        </div>
        {err && <small className="as-err-inline">{err}</small>}
        {hint && <small className="as-hint">{hint}</small>}
      </div>
    </div>
  );
}

/* -------------------- Executive Admin Sign-In -------------------- */
function AdminLogin() {
  const { login } = useSiteContent();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const ok = await login(username, password);
    setBusy(false);
    if (!ok) setError('Invalid username or password. Please try again.');
  };

  return (
    <div className="as-login-shell">
      <div className="as-login-card">
        <div className="as-login-card__brand">
          <Logo width={144} transparent />
          <span className="as-pill">Admin Studio</span>
        </div>
        <h1>Sign in to Vyoma USA</h1>
        <p className="as-login-card__sub">
          Edit every page, donation tier, matching company, gallery album, and course. Changes stay in draft until you
          press <strong>Save &amp; Publish</strong>.
        </p>

        {error && (
          <div className="as-alert as-alert--danger" role="alert">
            {error}
          </div>
        )}

        <div className="as-test-creds">
          <div className="as-test-creds__head">
            <span>Test Login Credentials</span>
            <button
              type="button"
              className="as-test-creds__fill"
              onClick={() => {
                setUsername('admin');
                setPassword('vyoma@2026');
              }}
            >
              Auto-Fill
            </button>
          </div>
          <div className="as-test-creds__rows">
            <div>
              <strong>Username:</strong> <code>admin</code>
            </div>
            <div>
              <strong>Password:</strong> <code>vyoma@2026</code>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="as-login-form">
          <label className="as-field">
            <span>Username</span>
            <input
              type="text"
              required
              autoFocus
              placeholder="Enter admin username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="as-field">
            <span>Password</span>
            <div className="as-pass-row">
              <input
                type={showPass ? 'text' : 'password'}
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShowPass((s) => !s)}>
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>
          <button type="submit" className="as-btn as-btn--primary as-btn--full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In to Admin Studio'}
          </button>
        </form>

        <div className="as-login-card__foot">
          <a href="/">← Return to Vyoma USA Website</a>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Sidebar Navigation Groups -------------------- */
const NAV_GROUPS = [
  {
    group: 'General',
    items: [
      { id: 'overview', label: 'Dashboard', icon: 'layers' },
      { id: 'inbox', label: 'Inbox & Receipts', icon: 'mail' },
    ],
  },
  {
    group: 'Pages & Content',
    items: [
      { id: 'hero', label: 'Home Hero & Stats', icon: 'compass' },
      { id: 'donations', label: 'Donations & Matching', icon: 'heart' },
      { id: 'about', label: 'About & Organization', icon: 'shield' },
      { id: 'courses', label: 'Courses Catalog', icon: 'book' },
      { id: 'gallery', label: 'Gallery & Albums', icon: 'globe' },
      { id: 'testimonials', label: 'Testimonials & Video', icon: 'video' },
      { id: 'apps', label: 'Apps & Our Work', icon: 'phone' },
      { id: 'people', label: 'Team & Patrons', icon: 'users' },
    ],
  },
  {
    group: 'System',
    items: [{ id: 'security', label: 'Security & Backup', icon: 'award' }],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

function cloneContent(src) {
  return JSON.parse(
    JSON.stringify({
      ...src,
      galleryAlbums:
        Array.isArray(src.galleryAlbums) && src.galleryAlbums.length > 0
          ? src.galleryAlbums
          : DEFAULT_GALLERY_ALBUMS,
      donationTiers:
        Array.isArray(src.donationTiers) && src.donationTiers.length > 0
          ? src.donationTiers
          : DEFAULT_DONATION_TIERS,
      donationFaqs:
        Array.isArray(src.donationFaqs) && src.donationFaqs.length > 0
          ? src.donationFaqs
          : DEFAULT_DONATION_FAQS,
      matchingCompanies:
        Array.isArray(src.matchingCompanies) && src.matchingCompanies.length > 0
          ? src.matchingCompanies
          : DEFAULT_MATCHING_COMPANIES,
    })
  );
}

export default function AdminPanel() {
  const {
    content,
    publishContent,
    resetAllContent,
    backendStatus,
    saveError,
    isAuthenticated,
    adminUsername,
    logout,
    updateCredentials,
  } = useSiteContent();

  // EXPLICIT DRAFT STATE — nothing updates the live website until Save & Publish is clicked!
  const [draft, setDraft] = useState(() => cloneContent(content));
  const [dirty, setDirty] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');

  // Inbox state
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [inboxFilter, setInboxFilter] = useState('all'); // 'all' | 'matching' | 'join'

  // Section-local add forms
  const [courseSearch, setCourseSearch] = useState('');
  const [newCourse, setNewCourse] = useState({
    name: '',
    url: 'https://www.sanskritfromhome.org/',
    image: '',
    nature: 'Recorded',
    subject: 'Sanskrit',
    language: 'English',
    description: '',
    tutors: '',
    lectures: '',
    duration: '',
    status: 'Completed',
  });
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newPhoto, setNewPhoto] = useState({
    src: '',
    title: '',
    place: 'Vyoma USA',
    album: 'tour-2024',
    tag: 'MIT & Universities',
  });
  const [newTest, setNewTest] = useState({ src: '', title: '', category: 'Learner Voice' });
  const [newCompany, setNewCompany] = useState({ name: '', domain: '', program: 'Corporate Gift Match' });
  const [secForm, setSecForm] = useState({ username: adminUsername, password: '' });
  const importRef = useRef(null);

  // Sync draft when live MongoDB content hydrates on initial load (only if user hasn't started editing)
  useEffect(() => {
    if (!dirty) {
      setDraft(cloneContent(content));
    }
  }, [content, dirty]);

  // Warn before closing tab if there are unsaved draft edits
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  // Load Inbox submissions from MongoDB Atlas on login & when visiting Overview / Inbox
  const loadInbox = () => {
    setLoadingSubs(true);
    cmsApi
      .getSubmissions()
      .then((res) => setSubmissions(res.items || []))
      .catch(() => {})
      .finally(() => setLoadingSubs(false));
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeTab === 'overview' || activeTab === 'inbox') {
      loadInbox();
    }
  }, [isAuthenticated, activeTab]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setSidebarOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [sidebarOpen]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Draft updater — marks dirty without touching the live site!
  const patchDraft = (key, updater) => {
    setDraft((prev) => {
      const nextVal = typeof updater === 'function' ? updater(prev[key]) : updater;
      return { ...prev, [key]: nextVal };
    });
    setDirty(true);
  };

  // EXPLICIT SAVE & PUBLISH -> pushes draft to MongoDB Atlas + updates live website
  const handleSaveAndPublish = async () => {
    if (publishing) return;
    let payload = draft;

    // Auto-include any staged photo in Gallery or Testimonial form if user uploaded and clicked Save directly
    if (newPhoto.src) {
      const alb = newPhoto.album || (draft.galleryAlbums?.[0]?.id || 'tour-2024');
      payload = {
        ...payload,
        gallery: [
          {
            ...newPhoto,
            album: alb,
            id: `g-${Date.now()}`,
            title: newPhoto.title.trim() || 'Vyoma USA Gallery Moment',
            place: newPhoto.place.trim() || 'Vyoma USA',
          },
          ...(payload.gallery || []),
        ],
      };
      setNewPhoto({ src: '', title: '', place: 'Vyoma USA', album: alb, tag: 'MIT & Universities' });
    }
    if (newTest.src) {
      payload = {
        ...payload,
        testimonials: [
          ...(payload.testimonials || []),
          {
            id: Date.now(),
            src: newTest.src,
            title: newTest.title.trim() || `Learner Reflection ${(payload.testimonials?.length || 0) + 1}`,
            category: newTest.category.trim() || 'Learner Voice',
          },
        ],
      };
      setNewTest({ src: '', title: '', category: 'Learner Voice' });
    }

    setPublishing(true);
    const ok = await publishContent(payload);
    setPublishing(false);
    if (ok) {
      setDraft(cloneContent(payload));
      setDirty(false);
      flash('Saved & published live to MongoDB Atlas!');
    } else {
      flash('Save failed — please check connection or sign in again.');
    }
  };

  const handleDiscard = () => {
    setDraft(cloneContent(content));
    setDirty(false);
    setNewPhoto({ src: '', title: '', place: 'Vyoma USA', album: 'tour-2024', tag: 'MIT & Universities' });
    setNewTest({ src: '', title: '', category: 'Learner Voice' });
    flash('Unsaved draft changes discarded.');
  };

  const galleryAlbums = useMemo(() => {
    const base =
      Array.isArray(draft.galleryAlbums) && draft.galleryAlbums.length > 0
        ? draft.galleryAlbums
        : DEFAULT_GALLERY_ALBUMS;
    const seen = new Set(base.map((a) => a.id));
    const extras = [];
    for (const p of draft.gallery || []) {
      if (p.album && !seen.has(p.album)) {
        seen.add(p.album);
        extras.push({
          id: p.album,
          label: p.album.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        });
      }
    }
    return [...base, ...extras];
  }, [draft.galleryAlbums, draft.gallery]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    const list = draft.courses || [];
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.subject || '').toLowerCase().includes(q) ||
          (c.tutors || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [draft.courses, courseSearch]);

  const filteredInbox = useMemo(() => {
    if (inboxFilter === 'matching') {
      return submissions.filter((s) => /matching/i.test(s.pathway || ''));
    }
    if (inboxFilter === 'join') {
      return submissions.filter((s) => !/matching/i.test(s.pathway || ''));
    }
    return submissions;
  }, [submissions, inboxFilter]);

  if (!isAuthenticated) {
    return <AdminLogin />;
  }

  const currentTabMeta = ALL_TABS.find((t) => t.id === activeTab) || ALL_TABS[0];

  return (
    <div className="as-shell">
      {/* Sidebar */}
      <aside className={`as-side${sidebarOpen ? ' is-open' : ''}`}>
        <div className="as-side__brand">
          <a href="/" aria-label="Vyoma USA home">
            <Logo width={124} transparent />
          </a>
          <span className="as-pill">CMS Studio</span>
        </div>

        <nav className="as-nav" aria-label="Admin sections">
          {NAV_GROUPS.map((grp) => (
            <div className="as-nav__group" key={grp.group}>
              <span className="as-nav__heading">{grp.group}</span>
              {grp.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`as-nav__item${activeTab === item.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                  {item.id === 'inbox' && submissions.length > 0 && (
                    <span className="as-nav__badge">{submissions.length}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="as-side__foot">
          <div className="as-db-pill">
            <i className={backendStatus === 'mongodb-atlas' ? 'is-online' : ''} />
            <span>{backendStatus === 'mongodb-atlas' ? 'MongoDB Atlas Live' : 'Checking DB…'}</span>
          </div>
          <a href="/" target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft as-btn--full">
            <span>View Live Website</span>
            <Icon name="external" size={14} />
          </a>
          <button type="button" className="as-btn as-btn--ghost as-btn--full" onClick={logout}>
            Sign Out ({adminUsername})
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="as-backdrop" aria-hidden="true" onClick={() => setSidebarOpen(false)} />}

      {/* Main Workspace */}
      <div className="as-main">
        {/* Sticky Executive Topbar with Explicit Save & Publish */}
        <header className="as-topbar">
          <div className="as-topbar__left">
            <button
              type="button"
              className="as-menu-btn"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle admin navigation"
            >
              <Icon name={sidebarOpen ? 'close' : 'menu'} size={20} />
            </button>
            <div>
              <h1>{currentTabMeta.label}</h1>
              <p>Edit freely in draft mode — changes go live only when you press Save &amp; Publish.</p>
            </div>
          </div>

          <div className="as-topbar__right">
            <span className={`as-status-badge${dirty || newPhoto.src || newTest.src ? ' is-dirty' : ''}`}>
              {publishing
                ? 'Publishing…'
                : dirty || newPhoto.src || newTest.src
                ? '● Unsaved Changes'
                : '✓ All Changes Live'}
            </span>
            {(dirty || newPhoto.src || newTest.src) && (
              <button type="button" className="as-btn as-btn--ghost" onClick={handleDiscard} disabled={publishing}>
                Discard
              </button>
            )}
            <button
              type="button"
              className={`as-btn as-btn--primary${dirty || newPhoto.src || newTest.src ? ' is-ready' : ''}`}
              onClick={handleSaveAndPublish}
              disabled={publishing || (!dirty && !newPhoto.src && !newTest.src)}
            >
              <Icon name="check" size={15} />
              <span>{publishing ? 'Saving…' : 'Save & Publish'}</span>
            </button>
          </div>
        </header>

        {/* Unsaved Changes Reminder Strip */}
        {(dirty || newPhoto.src || newTest.src) && (
          <div className="as-dirty-bar" role="status">
            <span>You have unpublished draft changes. The public website will update once you click Save &amp; Publish.</span>
            <button type="button" onClick={handleSaveAndPublish} disabled={publishing}>
              {publishing ? 'Publishing…' : 'Save & Publish Now'}
            </button>
          </div>
        )}

        {saveError && (
          <div className="as-alert as-alert--danger as-alert--pad" role="alert">
            Save error: {saveError}
          </div>
        )}
        {toast && <div className="as-toast">{toast}</div>}

        <div className="as-body">
          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <div className="as-stack">
              <div className="as-kpi-grid">
                <button type="button" className="as-kpi" onClick={() => setActiveTab('courses')}>
                  <strong>{(draft.courses || []).length}</strong>
                  <span>Official Courses</span>
                </button>
                <button type="button" className="as-kpi" onClick={() => setActiveTab('gallery')}>
                  <strong>{(draft.gallery || []).length}</strong>
                  <span>Gallery Photos ({galleryAlbums.length} Albums)</span>
                </button>
                <button type="button" className="as-kpi" onClick={() => setActiveTab('donations')}>
                  <strong>{(draft.matchingCompanies || []).length}</strong>
                  <span>Matching Companies</span>
                </button>
                <button type="button" className="as-kpi" onClick={() => setActiveTab('people')}>
                  <strong>
                    {(draft.foundingMembers || []).length +
                      (draft.patrons || []).length +
                      (draft.supporters || []).length}
                  </strong>
                  <span>Team &amp; Patrons</span>
                </button>
                <button type="button" className="as-kpi as-kpi--accent" onClick={() => setActiveTab('inbox')}>
                  <strong>{submissions.length}</strong>
                  <span>Inbox Submissions</span>
                </button>
              </div>

              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Recent Inbox Submissions ({submissions.length})</h2>
                    <p>Join Us inquiries and Employer Matching donation receipt confirmations.</p>
                  </div>
                  <button type="button" className="as-btn as-btn--soft" onClick={() => setActiveTab('inbox')}>
                    Open Full Inbox
                  </button>
                </div>
                {submissions.length === 0 ? (
                  <p className="as-empty">No submissions yet. Entries from /join-us and /matching-donations appear here.</p>
                ) : (
                  <div className="as-list">
                    {submissions.slice(0, 4).map((sub) => (
                      <div className="as-subcard" key={sub._id}>
                        <div className="as-subcard__row">
                          <div>
                            <strong>{sub.name}</strong> · <a href={`mailto:${sub.email}`}>{sub.email}</a>
                            {sub.location ? ` · ${sub.location}` : ''}
                          </div>
                          <span className="as-pill">{sub.pathway}</span>
                        </div>
                        {sub.message && <p className="as-subcard__msg">{sub.message}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="as-card">
                <h2>Quick Manage Sections</h2>
                <div className="as-quick-grid">
                  {ALL_TABS.filter((t) => t.id !== 'overview').map((t) => (
                    <button key={t.id} type="button" className="as-quick-btn" onClick={() => setActiveTab(t.id)}>
                      <Icon name={t.icon} size={17} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. HOME HERO & STATS ==================== */}
          {activeTab === 'hero' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Home Page Hero Banner</h2>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Main Headline</span>
                    <input
                      type="text"
                      value={draft.hero.title}
                      onChange={(e) => patchDraft('hero', (h) => ({ ...h, title: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Sanskrit Eyebrow Words (comma-separated)</span>
                    <input
                      type="text"
                      value={(draft.hero.eyebrowWords || []).join(', ')}
                      onChange={(e) =>
                        patchDraft('hero', (h) => ({
                          ...h,
                          eyebrowWords: e.target.value.split(',').map((w) => w.trim()).filter(Boolean),
                        }))
                      }
                    />
                  </label>
                </div>
                <label className="as-field">
                  <span>Hero Lead Paragraph</span>
                  <textarea
                    rows={3}
                    value={draft.hero.lead}
                    onChange={(e) => patchDraft('hero', (h) => ({ ...h, lead: e.target.value }))}
                  />
                </label>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Primary Button Label</span>
                    <input
                      type="text"
                      value={draft.hero.primaryCta}
                      onChange={(e) => patchDraft('hero', (h) => ({ ...h, primaryCta: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Secondary Button Label</span>
                    <input
                      type="text"
                      value={draft.hero.secondaryCta}
                      onChange={(e) => patchDraft('hero', (h) => ({ ...h, secondaryCta: e.target.value }))}
                    />
                  </label>
                </div>
                <ImagePicker
                  label="Hero Background Artwork"
                  value={draft.hero.backgroundImage}
                  onChange={(url) => patchDraft('hero', (h) => ({ ...h, backgroundImage: url }))}
                  hint="Clear to use the default Vyoma USA hero illustration."
                />
              </div>

              <div className="as-card">
                <div className="as-card__head">
                  <h2>Impact Counter Strip ({(draft.stats || []).length})</h2>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('stats', (list) => [...list, { value: 100, suffix: '+', label: 'New Metric', icon: 'book' }])
                    }
                  >
                    + Add Stat
                  </button>
                </div>
                <div className="as-list">
                  {(draft.stats || []).map((st, idx) => (
                    <div className="as-subcard as-grid4" key={idx}>
                      <label className="as-field">
                        <span>Number</span>
                        <input
                          type="number"
                          value={st.value}
                          onChange={(e) =>
                            patchDraft('stats', (list) =>
                              list.map((it, i) => (i === idx ? { ...it, value: Number(e.target.value) || 0 } : it))
                            )
                          }
                        />
                      </label>
                      <label className="as-field">
                        <span>Suffix</span>
                        <input
                          type="text"
                          value={st.suffix}
                          onChange={(e) =>
                            patchDraft('stats', (list) =>
                              list.map((it, i) => (i === idx ? { ...it, suffix: e.target.value } : it))
                            )
                          }
                        />
                      </label>
                      <label className="as-field">
                        <span>Label</span>
                        <input
                          type="text"
                          value={st.label}
                          onChange={(e) =>
                            patchDraft('stats', (list) =>
                              list.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it))
                            )
                          }
                        />
                      </label>
                      <div className="as-align-end">
                        <button
                          type="button"
                          className="as-btn as-btn--danger"
                          onClick={() => patchDraft('stats', (list) => list.filter((_, i) => i !== idx))}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. DONATIONS & MATCHING (NEW!) ==================== */}
          {activeTab === 'donations' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Payment Channels &amp; Tax-Exempt Details</h2>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>PayPal One-Time Donate URL</span>
                    <input
                      type="text"
                      value={draft.links.donate}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, donate: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>PayPal Annual Scheme URL</span>
                    <input
                      type="text"
                      value={draft.links.donateAnnual}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, donateAnnual: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Zero-Fee Zelle Number</span>
                    <input
                      type="text"
                      value={draft.org.zelle}
                      onChange={(e) =>
                        patchDraft('org', (o) => ({ ...o, zelle: e.target.value, phoneDisplay: e.target.value }))
                      }
                    />
                  </label>
                  <label className="as-field">
                    <span>Federal EIN (501c3)</span>
                    <input
                      type="text"
                      value={draft.org.ein}
                      onChange={(e) => patchDraft('org', (o) => ({ ...o, ein: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Donor Support Email</span>
                    <input
                      type="text"
                      value={draft.org.email}
                      onChange={(e) => patchDraft('org', (o) => ({ ...o, email: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Legal Charity Name</span>
                    <input
                      type="text"
                      value={draft.org.legalName}
                      onChange={(e) => patchDraft('org', (o) => ({ ...o, legalName: e.target.value }))}
                    />
                  </label>
                </div>
              </div>

              {/* Suggested Donation Tiers */}
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Suggested Donation Tiers ({(draft.donationTiers || []).length})</h2>
                    <p>Shown on /donate inside the One-Time Giving Console.</p>
                  </div>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('donationTiers', (list) => [
                        ...(list || []),
                        { id: `tier-${Date.now()}`, amount: '$1,000', impact: 'Supports Vyoma USA educational programs.' },
                      ])
                    }
                  >
                    + Add Tier
                  </button>
                </div>
                <div className="as-list">
                  {(draft.donationTiers || []).map((tier, idx) => (
                    <div className="as-subcard as-tier-row" key={tier.id || idx}>
                      <input
                        className="as-input"
                        placeholder="$100"
                        value={tier.amount}
                        onChange={(e) =>
                          patchDraft('donationTiers', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, amount: e.target.value } : it))
                          )
                        }
                      />
                      <input
                        className="as-input"
                        placeholder="What this gift sustains…"
                        value={tier.impact}
                        onChange={(e) =>
                          patchDraft('donationTiers', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, impact: e.target.value } : it))
                          )
                        }
                      />
                      <button
                        type="button"
                        className="as-btn as-btn--danger"
                        onClick={() => patchDraft('donationTiers', (list) => list.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Matching Donation Companies (22+) */}
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Employer Matching Companies ({(draft.matchingCompanies || []).length})</h2>
                    <p>Displayed with company logos on /matching-donations.</p>
                  </div>
                </div>
                <div className="as-grid3" style={{ marginBottom: '0.85rem' }}>
                  <input
                    className="as-input"
                    placeholder="Company Name (e.g., Amazon)"
                    value={newCompany.name}
                    onChange={(e) => setNewCompany((c) => ({ ...c, name: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Domain for Logo (e.g., amazon.com)"
                    value={newCompany.domain}
                    onChange={(e) => setNewCompany((c) => ({ ...c, domain: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Program Note (e.g., 1:1 Gift Match)"
                    value={newCompany.program}
                    onChange={(e) => setNewCompany((c) => ({ ...c, program: e.target.value }))}
                  />
                </div>
                <button
                  type="button"
                  className="as-btn as-btn--soft"
                  onClick={() => {
                    if (!newCompany.name.trim()) return;
                    const cleanDomain =
                      newCompany.domain.trim() ||
                      `${newCompany.name.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
                    patchDraft('matchingCompanies', (list) => [
                      {
                        id: `mc-${Date.now()}`,
                        name: newCompany.name.trim(),
                        domain: cleanDomain,
                        program: newCompany.program.trim() || 'Corporate Gift Match',
                      },
                      ...(list || []),
                    ]);
                    setNewCompany({ name: '', domain: '', program: 'Corporate Gift Match' });
                  }}
                >
                  + Add Matching Company
                </button>

                <div className="as-list" style={{ marginTop: '1rem' }}>
                  {(draft.matchingCompanies || []).map((co, idx) => (
                    <div className="as-subcard as-grid4" key={co.id || co.name}>
                      <input
                        className="as-input"
                        value={co.name}
                        onChange={(e) =>
                          patchDraft('matchingCompanies', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                          )
                        }
                      />
                      <input
                        className="as-input"
                        value={co.domain}
                        onChange={(e) =>
                          patchDraft('matchingCompanies', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, domain: e.target.value } : it))
                          )
                        }
                      />
                      <input
                        className="as-input"
                        value={co.program}
                        onChange={(e) =>
                          patchDraft('matchingCompanies', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, program: e.target.value } : it))
                          )
                        }
                      />
                      <button
                        type="button"
                        className="as-btn as-btn--danger"
                        onClick={() => patchDraft('matchingCompanies', (list) => list.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Donation FAQs */}
              <div className="as-card">
                <div className="as-card__head">
                  <h2>Donation FAQs ({(draft.donationFaqs || []).length})</h2>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('donationFaqs', (list) => [
                        ...(list || []),
                        { id: `faq-${Date.now()}`, q: 'New Question?', a: 'Answer here.' },
                      ])
                    }
                  >
                    + Add FAQ
                  </button>
                </div>
                <div className="as-list">
                  {(draft.donationFaqs || []).map((faq, idx) => (
                    <div className="as-subcard as-stack-sm" key={faq.id || idx}>
                      <input
                        className="as-input"
                        value={faq.q}
                        onChange={(e) =>
                          patchDraft('donationFaqs', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, q: e.target.value } : it))
                          )
                        }
                      />
                      <textarea
                        className="as-textarea"
                        rows={2}
                        value={faq.a}
                        onChange={(e) =>
                          patchDraft('donationFaqs', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, a: e.target.value } : it))
                          )
                        }
                      />
                      <div>
                        <button
                          type="button"
                          className="as-btn as-btn--danger"
                          onClick={() => patchDraft('donationFaqs', (list) => list.filter((_, i) => i !== idx))}
                        >
                          Remove FAQ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. ABOUT & ORGANIZATION ==================== */}
          {activeTab === 'about' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>About Page &amp; Home Mission Section</h2>
                <label className="as-field">
                  <span>About Page Hero Title</span>
                  <input
                    type="text"
                    value={draft.about.heroTitle}
                    onChange={(e) => patchDraft('about', (a) => ({ ...a, heroTitle: e.target.value }))}
                  />
                </label>
                <label className="as-field">
                  <span>About Lead Description</span>
                  <textarea
                    rows={3}
                    value={draft.about.heroLead}
                    onChange={(e) => patchDraft('about', (a) => ({ ...a, heroLead: e.target.value }))}
                  />
                </label>
                <label className="as-field">
                  <span>Home Page About Heading</span>
                  <input
                    type="text"
                    value={draft.about.homeTitle}
                    onChange={(e) => patchDraft('about', (a) => ({ ...a, homeTitle: e.target.value }))}
                  />
                </label>
                <label className="as-field">
                  <span>Official $0.00 Open Membership Statement</span>
                  <textarea
                    rows={3}
                    value={draft.about.membershipStatement}
                    onChange={(e) => patchDraft('about', (a) => ({ ...a, membershipStatement: e.target.value }))}
                  />
                </label>
                <ImagePicker
                  label="Mission & Home About Photograph"
                  value={draft.about.missionImage}
                  onChange={(url) => patchDraft('about', (a) => ({ ...a, missionImage: url }))}
                />
              </div>

              <div className="as-card">
                <h2>Registered Address &amp; Legal Links</h2>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Address Line 1</span>
                    <input
                      type="text"
                      value={draft.org.addressLines[0] || ''}
                      onChange={(e) =>
                        patchDraft('org', (o) => ({ ...o, addressLines: [e.target.value, o.addressLines[1] || ''] }))
                      }
                    />
                  </label>
                  <label className="as-field">
                    <span>Address Line 2</span>
                    <input
                      type="text"
                      value={draft.org.addressLines[1] || ''}
                      onChange={(e) =>
                        patchDraft('org', (o) => ({ ...o, addressLines: [o.addressLines[0] || '', e.target.value] }))
                      }
                    />
                  </label>
                  <label className="as-field">
                    <span>Google Maps URL</span>
                    <input
                      type="text"
                      value={draft.org.mapsUrl || ''}
                      onChange={(e) => patchDraft('org', (o) => ({ ...o, mapsUrl: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Privacy Policy URL</span>
                    <input
                      type="text"
                      value={draft.links.privacyPolicy || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, privacyPolicy: e.target.value }))}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. COURSES CATALOG ==================== */}
          {activeTab === 'courses' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Add New Course</h2>
                <div className="as-grid3">
                  <input
                    className="as-input"
                    placeholder="Course Name *"
                    value={newCourse.name}
                    onChange={(e) => setNewCourse((c) => ({ ...c, name: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Course URL (sanskritfromhome.org/...)"
                    value={newCourse.url}
                    onChange={(e) => setNewCourse((c) => ({ ...c, url: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Subject (e.g., Vedanta)"
                    value={newCourse.subject}
                    onChange={(e) => setNewCourse((c) => ({ ...c, subject: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Language (e.g., English)"
                    value={newCourse.language}
                    onChange={(e) => setNewCourse((c) => ({ ...c, language: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Tutors"
                    value={newCourse.tutors}
                    onChange={(e) => setNewCourse((c) => ({ ...c, tutors: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Duration (hours)"
                    value={newCourse.duration}
                    onChange={(e) => setNewCourse((c) => ({ ...c, duration: e.target.value }))}
                  />
                </div>
                <ImagePicker
                  label="Course Thumbnail Image (Optional)"
                  value={newCourse.image}
                  onChange={(url) => setNewCourse((c) => ({ ...c, image: url }))}
                />
                <textarea
                  className="as-textarea"
                  rows={2}
                  placeholder="Course Description"
                  value={newCourse.description}
                  onChange={(e) => setNewCourse((c) => ({ ...c, description: e.target.value }))}
                />
                <div>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() => {
                      if (!newCourse.name.trim()) {
                        flash('Please enter a Course Name first.');
                        return;
                      }
                      patchDraft('courses', (list) => [{ ...newCourse, sl: String(list.length + 1) }, ...list]);
                      setNewCourse({
                        name: '',
                        url: 'https://www.sanskritfromhome.org/',
                        image: '',
                        nature: 'Recorded',
                        subject: 'Sanskrit',
                        language: 'English',
                        description: '',
                        tutors: '',
                        lectures: '',
                        duration: '',
                        status: 'Completed',
                      });
                      flash('Added to draft — press Save & Publish to update website.');
                    }}
                  >
                    + Add Course to Draft
                  </button>
                </div>
              </div>

              <div className="as-card">
                <div className="as-card__head">
                  <h2>Manage Existing Courses ({(draft.courses || []).length})</h2>
                  <input
                    type="search"
                    className="as-input as-search-box"
                    placeholder="Search courses by name, subject, or tutor…"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                  />
                </div>
                <div className="as-list">
                  {filteredCourses.map((c, idx) => (
                    <div className="as-subcard as-course-row" key={`${c.sl}-${idx}`}>
                      <div className="as-course-row__main">
                        <input
                          className="as-input"
                          value={c.name}
                          onChange={(e) =>
                            patchDraft('courses', (list) =>
                              list.map((it) => (it === c ? { ...it, name: e.target.value } : it))
                            )
                          }
                        />
                        <div className="as-course-row__meta">
                          <span>{c.subject}</span> · <span>{c.language}</span> · <span>{c.tutors || 'Vyoma Faculty'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="as-btn as-btn--danger"
                        onClick={() => patchDraft('courses', (list) => list.filter((it) => it !== c))}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. GALLERY & ALBUMS ==================== */}
          {activeTab === 'gallery' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Gallery Albums / Tours ({galleryAlbums.length})</h2>
                <p className="as-card__sub">
                  Add any new tour year (e.g., “USA Tour 2026”, “USA Tour 2027”), rename, or delete albums. Each album
                  automatically gets its own filter tab on /gallery.
                </p>
                <div className="as-inline-add">
                  <input
                    className="as-input"
                    placeholder="New Album Name (e.g., USA Tour 2026 or USA Tour 2027)"
                    value={newAlbumName}
                    onChange={(e) => setNewAlbumName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() => {
                      const label = newAlbumName.trim();
                      if (!label) return;
                      const slug =
                        label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `album-${Date.now()}`;
                      const uniqueId = galleryAlbums.some((a) => a.id === slug) ? `${slug}-${Date.now()}` : slug;
                      patchDraft('galleryAlbums', () => [{ id: uniqueId, label }, ...galleryAlbums]);
                      setNewPhoto((p) => ({ ...p, album: uniqueId }));
                      setNewAlbumName('');
                      flash(`Album “${label}” added to draft.`);
                    }}
                  >
                    + Add Album
                  </button>
                </div>

                <div className="as-list" style={{ marginTop: '0.85rem' }}>
                  {galleryAlbums.map((alb, aIdx) => {
                    const count = (draft.gallery || []).filter((p) => p.album === alb.id).length;
                    return (
                      <div className="as-subcard as-album-row" key={alb.id}>
                        <input
                          className="as-input"
                          value={alb.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            patchDraft('galleryAlbums', () =>
                              galleryAlbums.map((it, i) => (i === aIdx ? { ...it, label: val } : it))
                            );
                          }}
                        />
                        <span className="as-pill">{count} photos</span>
                        {galleryAlbums.length > 1 && (
                          <button
                            type="button"
                            className="as-btn as-btn--danger"
                            onClick={() => {
                              const next = galleryAlbums.filter((_, i) => i !== aIdx);
                              patchDraft('galleryAlbums', () => next);
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="as-card">
                <h2>Upload / Add Gallery Photo</h2>
                <ImagePicker
                  label="Photo"
                  value={newPhoto.src}
                  onChange={(url) => setNewPhoto((p) => ({ ...p, src: url }))}
                />
                <div className="as-grid3">
                  <input
                    className="as-input"
                    placeholder="Photo Title (optional)"
                    value={newPhoto.title}
                    onChange={(e) => setNewPhoto((p) => ({ ...p, title: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Location (e.g., MIT · Cambridge, MA)"
                    value={newPhoto.place}
                    onChange={(e) => setNewPhoto((p) => ({ ...p, place: e.target.value }))}
                  />
                  <select
                    className="as-input"
                    value={newPhoto.album}
                    onChange={(e) => setNewPhoto((p) => ({ ...p, album: e.target.value }))}
                  >
                    {galleryAlbums.map((alb) => (
                      <option key={alb.id} value={alb.id}>
                        {alb.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() => {
                      if (!newPhoto.src) {
                        flash('Upload a photo or paste an image URL first.');
                        return;
                      }
                      const selAlbum = newPhoto.album || galleryAlbums[0]?.id || 'tour-2024';
                      patchDraft('gallery', (list) => [
                        {
                          ...newPhoto,
                          album: selAlbum,
                          id: `g-${Date.now()}`,
                          title: newPhoto.title.trim() || 'Vyoma USA Gallery Moment',
                          place: newPhoto.place.trim() || 'Vyoma USA',
                        },
                        ...list,
                      ]);
                      setNewPhoto({ src: '', title: '', place: 'Vyoma USA', album: selAlbum, tag: 'MIT & Universities' });
                      flash('Photo added to draft — press Save & Publish to update website.');
                    }}
                  >
                    + Add Photo to Draft
                  </button>
                </div>
              </div>

              <div className="as-card">
                <h2>All Gallery Photos ({(draft.gallery || []).length})</h2>
                <div className="as-media-grid">
                  {(draft.gallery || []).map((photo, idx) => (
                    <div className="as-media-card" key={photo.id || `${photo.src}-${idx}`}>
                      <img src={photo.src} alt={photo.title} />
                      <input
                        className="as-input"
                        value={photo.title}
                        onChange={(e) =>
                          patchDraft('gallery', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                          )
                        }
                      />
                      <input
                        className="as-input"
                        value={photo.place}
                        onChange={(e) =>
                          patchDraft('gallery', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, place: e.target.value } : it))
                          )
                        }
                      />
                      <select
                        className="as-input"
                        value={photo.album || galleryAlbums[0]?.id || 'tour-2024'}
                        onChange={(e) =>
                          patchDraft('gallery', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, album: e.target.value } : it))
                          )
                        }
                      >
                        {galleryAlbums.map((alb) => (
                          <option key={alb.id} value={alb.id}>
                            {alb.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="as-btn as-btn--danger as-btn--full"
                        onClick={() => patchDraft('gallery', (list) => list.filter((_, i) => i !== idx))}
                      >
                        Remove Photo
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 7. TESTIMONIALS & VIDEO ==================== */}
          {activeTab === 'testimonials' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Featured “Why Sanskrit?” Video Showcase</h2>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Headline</span>
                    <input
                      type="text"
                      value={draft.featuredVideo.title}
                      onChange={(e) => patchDraft('featuredVideo', (v) => ({ ...v, title: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>YouTube Playlist URL</span>
                    <input
                      type="text"
                      value={draft.featuredVideo.playlistUrl}
                      onChange={(e) => patchDraft('featuredVideo', (v) => ({ ...v, playlistUrl: e.target.value }))}
                    />
                  </label>
                </div>
                <label className="as-field">
                  <span>Description</span>
                  <textarea
                    rows={2}
                    value={draft.featuredVideo.description}
                    onChange={(e) => patchDraft('featuredVideo', (v) => ({ ...v, description: e.target.value }))}
                  />
                </label>
                <ImagePicker
                  label="Video Banner Image"
                  value={draft.featuredVideo.image}
                  onChange={(url) => patchDraft('featuredVideo', (v) => ({ ...v, image: url }))}
                />
              </div>

              <div className="as-card">
                <h2>Add Testimonial Image</h2>
                <ImagePicker
                  label="Testimonial Graphic / Photo"
                  value={newTest.src}
                  onChange={(url) => setNewTest((t) => ({ ...t, src: url }))}
                />
                <div className="as-grid2">
                  <input
                    className="as-input"
                    placeholder="Title (e.g., Learner Reflection XII)"
                    value={newTest.title}
                    onChange={(e) => setNewTest((t) => ({ ...t, title: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Category (e.g., Learner Voice)"
                    value={newTest.category}
                    onChange={(e) => setNewTest((t) => ({ ...t, category: e.target.value }))}
                  />
                </div>
                <div>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() => {
                      if (!newTest.src) {
                        flash('Upload a testimonial image first.');
                        return;
                      }
                      patchDraft('testimonials', (list) => [
                        ...list,
                        {
                          id: Date.now(),
                          src: newTest.src,
                          title: newTest.title.trim() || `Learner Reflection ${list.length + 1}`,
                          category: newTest.category.trim() || 'Learner Voice',
                        },
                      ]);
                      setNewTest({ src: '', title: '', category: 'Learner Voice' });
                      flash('Added to draft — press Save & Publish to update website.');
                    }}
                  >
                    + Add Testimonial to Draft
                  </button>
                </div>
              </div>

              <div className="as-card">
                <h2>All Testimonials ({(draft.testimonials || []).length})</h2>
                <div className="as-media-grid">
                  {(draft.testimonials || []).map((item, idx) => (
                    <div className="as-media-card" key={item.id || idx}>
                      <img src={item.src} alt={item.title} />
                      <input
                        className="as-input"
                        value={item.title}
                        onChange={(e) =>
                          patchDraft('testimonials', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                          )
                        }
                      />
                      <button
                        type="button"
                        className="as-btn as-btn--danger as-btn--full"
                        onClick={() => patchDraft('testimonials', (list) => list.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 8. APPS & OUR WORK PORTALS ==================== */}
          {activeTab === 'apps' && (
            <div className="as-stack">
              <div className="as-card">
                <div className="as-card__head">
                  <h2>Mobile Apps Directory ({(draft.apps || []).length})</h2>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('apps', (list) => [
                        ...list,
                        {
                          sl: list.length + 1,
                          name: 'New Vyoma App',
                          displayName: 'New Vyoma App',
                          tagline: 'Sanskrit Learning Companion',
                          description: 'Official Vyoma Sanskrit learning app.',
                          googlePlayUrl: 'https://play.google.com/store/apps/developer?id=Vyoma_labs',
                          googlePlayBadge: mongoMedia('6b0e51f6bd291c5db1e259ad'),
                          appStoreUrl: 'https://apps.apple.com/in/developer/vyoma-linguistic-labs-foundation/id814475390',
                          appStoreBadge: mongoMedia('6b0e51f6bd291c5db1e259b0'),
                          artwork: mongoMedia('6b0e51f6bd291c5db1e259b3'),
                        },
                      ])
                    }
                  >
                    + Add App
                  </button>
                </div>
                <div className="as-list">
                  {(draft.apps || []).map((app, idx) => (
                    <div className="as-subcard as-stack-sm" key={app.sl || idx}>
                      <div className="as-grid2">
                        <label className="as-field">
                          <span>App Name</span>
                          <input
                            type="text"
                            value={app.name}
                            onChange={(e) =>
                              patchDraft('apps', (list) =>
                                list.map((it, i) =>
                                  i === idx ? { ...it, name: e.target.value, displayName: e.target.value } : it
                                )
                              )
                            }
                          />
                        </label>
                        <label className="as-field">
                          <span>Tagline</span>
                          <input
                            type="text"
                            value={app.tagline || ''}
                            onChange={(e) =>
                              patchDraft('apps', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, tagline: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label className="as-field">
                          <span>Google Play URL</span>
                          <input
                            type="text"
                            value={app.googlePlayUrl || ''}
                            onChange={(e) =>
                              patchDraft('apps', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, googlePlayUrl: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label className="as-field">
                          <span>Apple App Store URL</span>
                          <input
                            type="text"
                            value={app.appStoreUrl || ''}
                            onChange={(e) =>
                              patchDraft('apps', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, appStoreUrl: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                      </div>
                      <ImagePicker
                        label="App Showcase Artwork"
                        value={app.artwork}
                        onChange={(url) =>
                          patchDraft('apps', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, artwork: url } : it))
                          )
                        }
                      />
                      {draft.apps.length > 1 && (
                        <div>
                          <button
                            type="button"
                            className="as-btn as-btn--danger"
                            onClick={() => patchDraft('apps', (list) => list.filter((_, i) => i !== idx))}
                          >
                            Remove App
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="as-card">
                <div className="as-card__head">
                  <h2>Our Work Official Portals ({(draft.portals || []).length})</h2>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('portals', (list) => [
                        ...list,
                        {
                          id: `p-${Date.now()}`,
                          num: String(list.length + 1).padStart(2, '0'),
                          tag: 'Portal',
                          title: 'New Portal',
                          urlLabel: 'vyomausa.org',
                          href: 'https://vyomausa.org/',
                          image: mongoMedia('6b0e538646a18cb7abaeff51'),
                          description: 'Official Vyoma educational resource.',
                          featured: false,
                        },
                      ])
                    }
                  >
                    + Add Portal
                  </button>
                </div>
                <div className="as-list">
                  {(draft.portals || []).map((portal, idx) => (
                    <div className="as-subcard as-stack-sm" key={portal.id || idx}>
                      <div className="as-grid2">
                        <label className="as-field">
                          <span>Portal Title</span>
                          <input
                            type="text"
                            value={portal.title}
                            onChange={(e) =>
                              patchDraft('portals', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label className="as-field">
                          <span>Destination URL</span>
                          <input
                            type="text"
                            value={portal.href}
                            onChange={(e) =>
                              patchDraft('portals', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, href: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                      </div>
                      <label className="as-field">
                        <span>Description</span>
                        <textarea
                          rows={2}
                          value={portal.description}
                          onChange={(e) =>
                            patchDraft('portals', (list) =>
                              list.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                            )
                          }
                        />
                      </label>
                      <ImagePicker
                        label="Portal Banner Image"
                        value={portal.image}
                        onChange={(url) =>
                          patchDraft('portals', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, image: url } : it))
                          )
                        }
                      />
                      <div>
                        <button
                          type="button"
                          className="as-btn as-btn--danger"
                          onClick={() => patchDraft('portals', (list) => list.filter((_, i) => i !== idx))}
                        >
                          Remove Portal
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 9. TEAM, PATRONS & SUPPORTERS ==================== */}
          {activeTab === 'people' && (
            <div className="as-stack">
              {[
                { key: 'foundingMembers', title: 'Founding Members of Vyoma USA', hasRole: true },
                { key: 'patrons', title: 'Our Patrons', hasRole: false },
                { key: 'supporters', title: 'Our Supporters', hasRole: false },
              ].map((grp) => (
                <div className="as-card" key={grp.key}>
                  <div className="as-card__head">
                    <h2>
                      {grp.title} ({(draft[grp.key] || []).length})
                    </h2>
                    <button
                      type="button"
                      className="as-btn as-btn--soft"
                      onClick={() =>
                        patchDraft(grp.key, (list) => [
                          ...list,
                          {
                            id: `${grp.key}-${Date.now()}`,
                            name: 'New Person',
                            ...(grp.hasRole ? { role: 'Board Member' } : {}),
                            photo: '',
                          },
                        ])
                      }
                    >
                      + Add Person
                    </button>
                  </div>
                  <div className="as-list">
                    {(draft[grp.key] || []).map((person, idx) => (
                      <div className="as-subcard as-stack-sm" key={person.id || idx}>
                        <div className="as-grid2">
                          <label className="as-field">
                            <span>Full Name</span>
                            <input
                              type="text"
                              value={person.name}
                              onChange={(e) =>
                                patchDraft(grp.key, (list) =>
                                  list.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                                )
                              }
                            />
                          </label>
                          {grp.hasRole && (
                            <label className="as-field">
                              <span>Role / Title</span>
                              <input
                                type="text"
                                value={person.role || ''}
                                onChange={(e) =>
                                  patchDraft(grp.key, (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, role: e.target.value } : it))
                                  )
                                }
                              />
                            </label>
                          )}
                        </div>
                        <ImagePicker
                          label="Portrait Photo"
                          value={person.photo}
                          onChange={(url) =>
                            patchDraft(grp.key, (list) =>
                              list.map((it, i) => (i === idx ? { ...it, photo: url } : it))
                            )
                          }
                        />
                        <div>
                          <button
                            type="button"
                            className="as-btn as-btn--danger"
                            onClick={() => patchDraft(grp.key, (list) => list.filter((_, i) => i !== idx))}
                          >
                            Remove Person
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ==================== 10. INBOX (JOIN US & MATCHING RECEIPTS) ==================== */}
          {activeTab === 'inbox' && (
            <div className="as-stack">
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Inbox Submissions ({filteredInbox.length})</h2>
                    <p>Every Join Us inquiry and Matching Donation receipt confirmation saved in MongoDB Atlas.</p>
                  </div>
                  <div className="as-inline-btns">
                    <div className="as-seg">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'matching', label: 'Matching' },
                        { id: 'join', label: 'Join Us' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={inboxFilter === f.id ? 'is-active' : ''}
                          onClick={() => setInboxFilter(f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="as-btn as-btn--soft" onClick={loadInbox}>
                      Refresh
                    </button>
                  </div>
                </div>

                {loadingSubs ? (
                  <p className="as-empty">Loading submissions…</p>
                ) : filteredInbox.length === 0 ? (
                  <p className="as-empty">No submissions in this category yet.</p>
                ) : (
                  <div className="as-list">
                    {filteredInbox.map((sub) => (
                      <div className="as-subcard as-stack-sm" key={sub._id}>
                        <div className="as-subcard__row">
                          <div>
                            <strong>{sub.name}</strong> · <a href={`mailto:${sub.email}`}>{sub.email}</a>
                            {sub.location ? ` · ${sub.location}` : ''}
                          </div>
                          <span className="as-pill">{sub.pathway}</span>
                        </div>
                        {sub.message && <p className="as-subcard__msg">{sub.message}</p>}
                        <div className="as-subcard__row">
                          <small className="as-hint">
                            {sub.createdAt ? new Date(sub.createdAt).toLocaleString() : ''}
                          </small>
                          <div className="as-inline-btns">
                            <a
                              href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                                sub.email
                              )}&su=${encodeURIComponent(`Re: ${sub.pathway} — Vyoma USA`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="as-btn as-btn--soft"
                            >
                              Reply in Gmail
                            </a>
                            <button
                              type="button"
                              className="as-btn as-btn--danger"
                              onClick={async () => {
                                await cmsApi.deleteSubmission(sub._id).catch(() => {});
                                setSubmissions((prev) => prev.filter((x) => x._id !== sub._id));
                                flash('Submission deleted.');
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 11. SECURITY & BACKUP ==================== */}
          {activeTab === 'security' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Admin Credentials</h2>
                <p className="as-card__sub">
                  Default login: <code>{DEFAULT_ADMIN_CREDS.username}</code> / <code>{DEFAULT_ADMIN_CREDS.password}</code>.
                  Updated credentials are encrypted with bcrypt in MongoDB Atlas.
                </p>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Admin Username</span>
                    <input
                      type="text"
                      value={secForm.username}
                      onChange={(e) => setSecForm((s) => ({ ...s, username: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>New Password</span>
                    <input
                      type="password"
                      placeholder="Enter new password"
                      value={secForm.password}
                      onChange={(e) => setSecForm((s) => ({ ...s, password: e.target.value }))}
                    />
                  </label>
                </div>
                <div>
                  <button
                    type="button"
                    className="as-btn as-btn--primary"
                    onClick={async () => {
                      if (!secForm.password) {
                        flash('Please enter a new password.');
                        return;
                      }
                      await updateCredentials(secForm.username, secForm.password);
                      setSecForm((s) => ({ ...s, password: '' }));
                      flash('Admin credentials updated in MongoDB Atlas!');
                    }}
                  >
                    Update Login Credentials
                  </button>
                </div>
              </div>

              <div className="as-card">
                <h2>Backup &amp; Restore</h2>
                <div className="as-inline-btns">
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `vyoma-usa-backup-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Export JSON Backup
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        try {
                          const parsed = JSON.parse(String(reader.result));
                          setDraft(cloneContent(parsed));
                          setDirty(true);
                          flash('Backup loaded into draft — click Save & Publish to apply.');
                        } catch {
                          flash('Invalid JSON backup file.');
                        }
                      };
                      reader.readAsText(f);
                      e.target.value = '';
                    }}
                  />
                  <button type="button" className="as-btn as-btn--soft" onClick={() => importRef.current?.click()}>
                    Import JSON Backup
                  </button>
                  <button
                    type="button"
                    className="as-btn as-btn--danger"
                    onClick={async () => {
                      if (window.confirm('Reset all site content back to original Vyoma USA defaults?')) {
                        await resetAllContent();
                        setDirty(false);
                        flash('Reset to defaults.');
                      }
                    }}
                  >
                    Reset to Defaults
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
