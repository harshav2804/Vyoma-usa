import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/common/Icon';
import Logo from '../../components/common/Logo';
import ImageCropModal from '../../components/admin/ImageCropModal';
import {
  DEFAULT_ADMIN_CREDS,
  DEFAULT_DONATION_FAQS,
  DEFAULT_DONATION_TIERS,
  DEFAULT_GALLERY_ALBUMS,
  DEFAULT_MATCHING_COMPANIES,
  DEFAULT_SANSKRIT_VERSES,
  DEFAULT_SEO,
  DEFAULT_THEME,
  THEME_FONT_OPTIONS,
  useSiteContent,
} from '../../context/SiteContentContext';
import { cmsApi, getAuthToken, getVaultToken, setAuthToken, setVaultToken } from '../../services/cmsApi';
import { mongoMedia } from '../../utils/constants';
import { liveStatKey } from '../../utils/liveCounts';
import '../../styles/admin.css';

/* -------------------- Reusable Cloud Image Picker (Direct S3 / Cloud URL Paste + Upload & Crop Everywhere) -------------------- */
function normalizeS3OrImageUrl(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  // Convert s3://bucket-name/path/to/photo.jpg -> https://bucket-name.s3.amazonaws.com/path/to/photo.jpg
  if (/^s3:\/\//i.test(clean)) {
    const rest = clean.replace(/^s3:\/\//i, '');
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      const bucket = rest.slice(0, slashIdx);
      const key = rest.slice(slashIdx + 1);
      return `https://${bucket}.s3.amazonaws.com/${key}`;
    }
  }
  return clean;
}

function ImagePicker({ label, value, onChange, hint }) {
  const { uploadPhoto } = useSiteContent();
  const fileRef = useRef(null);
  const [urlInput, setUrlInput] = useState(value || '');
  const [imgBroken, setImgBroken] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setUrlInput(value || '');
    setImgBroken(false);
  }, [value]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setPendingFile(file);
    e.target.value = '';
  };

  const handleCroppedUpload = async (finalFile) => {
    setBusy(true);
    setErr('');
    try {
      const url = await uploadPhoto(finalFile);
      onChange(url);
      setUrlInput(url);
      setPendingFile(null);
    } catch (uploadErr) {
      setErr(uploadErr?.message || 'Image upload failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleUrlChange = (rawVal) => {
    setUrlInput(rawVal);
    const normalized = normalizeS3OrImageUrl(rawVal);
    if (!normalized) {
      onChange('');
      setImgBroken(false);
      setErr('');
      return;
    }
    if (!/^https?:\/\/|^\//i.test(normalized)) {
      setErr('Enter a valid https:// S3, CloudFront, or s3://bucket/key image link.');
      return;
    }
    setErr('');
    setImgBroken(false);
    onChange(normalized);
  };

  return (
    <div className="as-img-picker">
      <div className="as-img-picker__preview">
        {value && !imgBroken ? (
          <img src={value} alt={label || 'Preview'} onError={() => setImgBroken(true)} />
        ) : (
          <span>{imgBroken ? 'URL unreadable' : 'No image'}</span>
        )}
      </div>
      <div className="as-img-picker__body">
        {label && <label className="as-label" style={{ marginBottom: '0.25rem' }}>{label}</label>}

        {/* Always-visible Direct AWS S3 / Cloud URL Paste Input */}
        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'stretch', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="as-input"
            style={{ flex: '1 1 240px' }}
            placeholder="Paste AWS S3 / CloudFront / HTTPS image URL directly (or s3://bucket/key)…"
            value={urlInput}
            onChange={(e) => handleUrlChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData?.getData('text');
              if (pasted) {
                e.preventDefault();
                handleUrlChange(pasted);
              }
            }}
          />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
          <button
            type="button"
            className="as-btn as-btn--soft"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? 'Uploading…' : 'Upload & Crop'}
          </button>
          {value && (
            <button
              type="button"
              className="as-btn as-btn--ghost"
              onClick={() => {
                setUrlInput('');
                setImgBroken(false);
                setErr('');
                onChange('');
              }}
            >
              Clear
            </button>
          )}
        </div>

        <small className="as-hint">
          Paste any public AWS S3, CloudFront, or HTTPS URL directly above — or click Upload &amp; Crop for a local file.
        </small>

        {imgBroken && (
          <small className="as-err-inline">
            Could not load image preview — make sure your S3 object has public read access or a valid HTTPS URL.
          </small>
        )}
        {err && <small className="as-err-inline">{err}</small>}
        {hint && <small className="as-hint">{hint}</small>}
      </div>

      {pendingFile && (
        <ImageCropModal
          file={pendingFile}
          busy={busy}
          onCancel={() => !busy && setPendingFile(null)}
          onConfirm={handleCroppedUpload}
        />
      )}
    </div>
  );
}

/* -------------------- Executive Admin Sign-In (Email+OTP & Password+OTP, Single Primary Support Email Only) -------------------- */
function EyeIcon({ visible }) {
  return visible ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// Full Production Security Active (no auto-filled credentials; OTP Vault enforced on Inbox & Donations)
const TEMP_TESTING_ADMIN_MODE = false;
const TEMP_TEST_EMAIL = '';
const TEMP_TEST_PASSWORD = '';

function AdminLogin() {
  const { verifyEmailOtpLogin, loginWithEmailPassword } = useSiteContent();
  const [loginMode, setLoginMode] = useState(TEMP_TESTING_ADMIN_MODE ? 'password' : 'otp'); // 'otp' | 'password'
  const [email, setEmail] = useState(TEMP_TESTING_ADMIN_MODE ? TEMP_TEST_EMAIL : '');
  const [password, setPassword] = useState(TEMP_TESTING_ADMIN_MODE ? TEMP_TEST_PASSWORD : '');
  const [showPassword, setShowPassword] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpSent, setOtpSent] = useState(false);
  const [maskedInbox, setMaskedInbox] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const otpRefs = useRef([]);

  const otpCode = otpDigits.join('');

  const handleRequestEmailOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter your primary authorized support email.');
      return;
    }
    if (loginMode === 'password') {
      if (!password) {
        setError('Please enter your admin password.');
        return;
      }
      setBusy(true);
      setError('');
      setInfoMsg('');
      const res = await loginWithEmailPassword(cleanEmail, password);
      setBusy(false);
      if (!res?.ok) {
        setError(res?.message || 'Invalid email or password.');
      }
      return;
    }
    setBusy(true);
    setError('');
    setInfoMsg('');
    try {
      const res = await cmsApi.requestEmailOtp(cleanEmail);
      setOtpSent(true);
      setMaskedInbox(res.maskedInbox || 'su****@****usa.org');
      setOtpDigits(['', '', '', '', '', '']);
      setInfoMsg(res.message || `A fresh 6-digit OTP has been sent to ${res.maskedInbox || 'su****@****usa.org'}.`);
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setError(err?.message || 'Could not send OTP to this email.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmailOtp = async (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setError('Please enter all 6 digits from your email.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await verifyEmailOtpLogin(email.trim().toLowerCase(), otpCode);
    setBusy(false);
    if (!res?.ok) {
      setError(res?.message || 'Invalid or expired 6-digit OTP.');
    }
  };

  const handleDigitChange = (idx, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      cleaned.slice(0, 6).split('').forEach((ch, i) => {
        if (idx + i < 6) next[idx + i] = ch;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(5, idx + cleaned.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = cleaned;
    setOtpDigits(next);
    if (cleaned && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleDigitPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setOtpDigits(next);
    otpRefs.current[Math.min(5, pasted.length)]?.focus();
  };

  return (
    <div className="as-auth-shell">
      <div className="as-auth-card">
        {/* Left Royal Vyoma Brand Panel */}
        <div className="as-auth-brand">
          <span className="as-auth-brand__watermark" lang="sa" aria-hidden="true">
            संस्कृतम्
          </span>
          <div className="as-auth-brand__top">
            <div className="as-auth-brand__logo">
              <Logo width={150} transparent />
            </div>
            <span className="as-auth-brand__badge">Admin Studio · 501(c)(3)</span>
          </div>

          <div className="as-auth-brand__copy">
            <h2>Vyoma USA Executive Portal</h2>
            <p>
              Protected by single-email access and 1-hour session security. Sign in with your primary support email via
              6-Digit OTP or Password.
            </p>
          </div>

          <ul className="as-auth-brand__points">
            <li>
              <Icon name="shield" size={16} />
              <span>Single primary support email only</span>
            </li>
            <li>
              <Icon name="mail" size={16} />
              <span>Sign in via Email + OTP or Email + Password</span>
            </li>
            <li>
              <Icon name="clock" size={16} />
              <span>1-hour session timeout &amp; OTP-verified settings</span>
            </li>
          </ul>
        </div>

        {/* Right Dual Auth (Email+OTP or Email+Password) Form Panel */}
        <div className="as-auth-panel">
          {loginMode === 'otp' && (
            <div className="as-auth-step">
              <span className={!otpSent ? 'is-active' : 'is-done'}>1. Support Email</span>
              <i aria-hidden="true" />
              <span className={otpSent ? 'is-active' : ''}>2. 6-Digit OTP</span>
            </div>
          )}

          {!otpSent && (
            <div className="as-seg" role="tablist" aria-label="Sign-in method" style={{ marginBottom: '0.95rem', width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'otp'}
                className={loginMode === 'otp' ? 'is-active' : ''}
                onClick={() => {
                  setLoginMode('otp');
                  setError('');
                  setInfoMsg('');
                }}
              >
                Email + OTP
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'password'}
                className={loginMode === 'password' ? 'is-active' : ''}
                onClick={() => {
                  setLoginMode('password');
                  setError('');
                  setInfoMsg('');
                }}
              >
                Email + Password
              </button>
            </div>
          )}

          <div className="as-auth-panel__head">
            <h1>{!otpSent ? 'Admin Sign In' : 'Enter Verification Code'}</h1>
            <p>
              {!otpSent
                ? loginMode === 'password'
                  ? 'Sign in directly with your primary support email and admin password (no OTP required).'
                  : 'Enter your primary authorized support email address to receive a fresh 6-digit sign-in code.'
                : `For your 6-digit OTP, check the primary support email: ${maskedInbox || 'su****@****usa.org'}`}
            </p>
          </div>

          {error && (
            <div className="as-alert as-alert--danger" role="alert">
              {error}
            </div>
          )}

          {infoMsg && !error && (
            <div className="as-auth-info" role="status">
              <Icon name="check" size={15} />
              <span>{infoMsg}</span>
            </div>
          )}

          {!otpSent ? (
            <form onSubmit={handleRequestEmailOtp} className="as-login-form">
              <label className="as-field">
                <span>Primary Support Email</span>
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="Enter your authorized email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              {loginMode === 'password' && (
                <label className="as-field">
                  <span>Admin Password</span>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      placeholder="Enter your admin password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ width: '100%', paddingRight: '2.75rem' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: 8,
                        background: 'transparent',
                        border: 'none',
                        color: '#4a6b8a',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 6,
                      }}
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>
                </label>
              )}

              <button type="submit" className="as-btn as-btn--primary as-btn--full as-auth-submit" disabled={busy}>
                <span>
                  {busy
                    ? loginMode === 'password'
                      ? 'Signing In…'
                      : 'Sending 6-Digit Code…'
                    : loginMode === 'password'
                      ? 'Sign In with Password'
                      : 'Send 6-Digit OTP'}
                </span>
                <Icon name="arrow" size={15} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyEmailOtp} className="as-login-form">
              <div className="as-field">
                <span>6-Digit Verification Code</span>
                <div className="as-otp-boxes" onPaste={handleDigitPaste}>
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      aria-label={`OTP digit ${idx + 1}`}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="as-btn as-btn--primary as-btn--full as-auth-submit"
                disabled={busy || otpCode.length < 6}
              >
                {busy ? 'Verifying Code…' : 'Verify & Open Admin Studio'}
              </button>

              <div className="as-auth-actions">
                <button
                  type="button"
                  className="as-btn as-btn--soft"
                  disabled={busy}
                  onClick={handleRequestEmailOtp}
                >
                  Resend New Code
                </button>
                <button
                  type="button"
                  className="as-btn as-btn--ghost"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpDigits(['', '', '', '', '', '']);
                    setInfoMsg('');
                    setError('');
                  }}
                >
                  Change Email
                </button>
              </div>
            </form>
          )}

          <div className="as-auth-panel__foot">
            <a href="/">← Return to Vyoma USA Website</a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Sidebar Navigation Groups (Logical Order Matching Website) -------------------- */
const NAV_GROUPS = [
  {
    group: 'Overview & Activity',
    items: [
      { id: 'overview', label: 'Dashboard', icon: 'layers' },
      { id: 'analytics', label: 'Visitors & Spam', icon: 'globe' },
      { id: 'inbox', label: 'Inbox & Receipts', icon: 'mail' },
      { id: 'donations', label: 'Donations & Invoices', icon: 'heart' },
    ],
  },
  {
    group: 'Website Pages',
    items: [
      { id: 'hero', label: 'Home Hero & Stats', icon: 'compass' },
      { id: 'events', label: 'Events & Popups', icon: 'award' },
      { id: 'about', label: 'About & Org', icon: 'shield' },
      { id: 'apps', label: 'Our Work & Apps', icon: 'phone' },
      { id: 'courses', label: 'Courses Catalog', icon: 'book' },
      { id: 'testimonials', label: 'Testimonials & Video', icon: 'video' },
      { id: 'gallery', label: 'Gallery & Albums', icon: 'globe' },
      { id: 'people', label: 'Team & Patrons', icon: 'users' },
    ],
  },
  {
    group: 'Settings',
    items: [
      { id: 'appearance', label: 'Theme & SEO / GEO', icon: 'compass' },
      { id: 'security', label: 'Security & Backup', icon: 'shield' },
    ],
  },
];

const ALL_TABS = NAV_GROUPS.flatMap((g) => g.items);

const TAB_GUIDE = {
  overview: {
    desc: 'Quick snapshot of your live website stats, stored PayPal donations, and recent visitor inquiries.',
    mode: 'live',
    previewPath: '/',
    previewLabel: 'Open Home Page',
  },
  analytics: {
    desc: 'Exact real human visitor counts (bots & crawlers excluded), top visited pages, and active Spam Blocker + IP blocklist controls.',
    mode: 'live',
    previewPath: '/',
    previewLabel: 'Open Website',
  },
  inbox: {
    desc: 'Live inquiries from /join-us and employer matching receipts from /matching-donations (stored automatically in MongoDB Atlas).',
    mode: 'live',
    previewPath: '/join-us',
    previewLabel: 'Open Join Us Page',
  },
  hero: {
    desc: 'Control the Home page top banner, live Edmingle impact numbers, and auto-rotating Sanskrit wisdom verses.',
    mode: 'draft',
    previewPath: '/',
    previewLabel: 'Preview Home Page',
  },
  events: {
    desc: 'Add upcoming Vyoma USA events. When 1 or more events are active, they appear as cards on the Home page and pop up automatically on every visit. When none are active, nothing is shown.',
    mode: 'draft',
    previewPath: '/',
    previewLabel: 'Preview Home Popup',
  },
  donations: {
    desc: 'View live PayPal donation invoices & PDFs, and edit payment channels, suggested amounts, matching companies, and FAQs.',
    mode: 'draft',
    previewPath: '/donate',
    previewLabel: 'Preview Donate Page',
  },
  about: {
    desc: 'Edit About Us mission text, registered US address, and global portal / app store / YouTube links.',
    mode: 'draft',
    previewPath: '/about',
    previewLabel: 'Preview About Page',
  },
  courses: {
    desc: 'The /courses page is live from Edmingle. Here you manage the backup list shown only if Edmingle cannot be reached.',
    mode: 'draft',
    previewPath: '/courses',
    previewLabel: 'Preview Courses Page',
  },
  gallery: {
    desc: 'Organize USA tour albums (e.g. 2024, 2026) and upload or assign photos displayed on /gallery.',
    mode: 'draft',
    previewPath: '/gallery',
    previewLabel: 'Preview Gallery Page',
  },
  testimonials: {
    desc: 'Update the featured YouTube “Why Sanskrit?” playlist and manage learner testimonial cards.',
    mode: 'draft',
    previewPath: '/testimonials',
    previewLabel: 'Preview Testimonials',
  },
  apps: {
    desc: 'Manage Vyoma mobile apps (Google Play & Apple App Store) and official portals listed on /our-work.',
    mode: 'draft',
    previewPath: '/apps',
    previewLabel: 'Preview Apps Page',
  },
  people: {
    desc: 'Add, update portraits, or remove Founding Members, Patrons, and Supporters shown across Home & About.',
    mode: 'draft',
    previewPath: '/about',
    previewLabel: 'Preview Leadership',
  },
  appearance: {
    desc: 'Customize your website main brand colour, site-wide font family, Google SEO meta tags, and GEO (AI Search) profile.',
    mode: 'draft',
    previewPath: '/',
    previewLabel: 'Preview Website',
  },
  security: {
    desc: 'Update your Admin Studio login credentials, download JSON backups, or restore factory defaults.',
    mode: 'live',
    previewPath: '/',
    previewLabel: 'Open Website',
  },
};

function formatEventDateTime(dateIso, timeVal, tz = 'EST') {
  if (!dateIso) return '';
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dateObj = new Date(y, m - 1, d);
  const datePart = dateObj.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  if (!timeVal) return datePart;
  const [hh, mm] = timeVal.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return datePart;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const minStr = String(mm).padStart(2, '0');
  return `${datePart} · ${h12}:${minStr} ${suffix}${tz ? ` ${tz}` : ''}`;
}

const EVENT_TAG_OPTIONS = [
  'Upcoming Event',
  'USA Tour',
  'Youth & Family Camp',
  'Live Webinar',
  'University Talk',
  'Workshop',
  'Community Gathering',
];

const EVENT_TIMEZONES = ['EST', 'CST', 'MST', 'PST', 'IST'];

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
      sanskritVerses:
        Array.isArray(src.sanskritVerses) && src.sanskritVerses.length > 0
          ? src.sanskritVerses
          : DEFAULT_SANSKRIT_VERSES,
      events: Array.isArray(src.events) ? src.events : [],
      theme: { ...DEFAULT_THEME, ...(src.theme || {}) },
      seo: { ...DEFAULT_SEO, ...(src.seo || {}) },
    })
  );
}

export default function AdminPanel() {
  const {
    content,
    liveStats,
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
  // Admin media libraries render in batches so 100+ photos stay fast and compact
  const ADMIN_MEDIA_PAGE = 24;
  const [mediaLimit, setMediaLimit] = useState({ gallery: ADMIN_MEDIA_PAGE, testimonials: ADMIN_MEDIA_PAGE });
  const showMoreMedia = (key) =>
    setMediaLimit((m) => ({ ...m, [key]: (m[key] || ADMIN_MEDIA_PAGE) + ADMIN_MEDIA_PAGE * 2 }));
  const [dirty, setDirty] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [heroSub, setHeroSub] = useState('banner'); // 'banner' | 'stats' | 'verses'
  const [donSub, setDonSub] = useState('invoices'); // 'invoices' | 'channels' | 'companies' | 'faqs'
  const [galSub, setGalSub] = useState('photos'); // 'albums' | 'photos'
  const [appsSub, setAppsSub] = useState('apps'); // 'apps' | 'portals'
  const [peopleSub, setPeopleSub] = useState('foundingMembers'); // 'foundingMembers' | 'patrons' | 'supporters'
  const [appearSub, setAppearSub] = useState('theme'); // 'theme' | 'seo'
  const [openItemKey, setOpenItemKey] = useState(''); // Which single item card is expanded for editing
  const [analyticsData, setAnalyticsData] = useState(null);
  const [spamData, setSpamData] = useState({ blockedSpamCount: 0, blockedIps: [], recentSpamLogs: [] });
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [blockIpForm, setBlockIpForm] = useState({ ip: '', reason: '' });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toast, setToast] = useState('');

  // Inbox state
  const [submissions, setSubmissions] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [inboxFilter, setInboxFilter] = useState('all'); // 'all' | 'matching' | 'join'

  // Live Donation Invoices Ledger (MongoDB Atlas)
  const [donations, setDonations] = useState([]);
  const [totalRaised, setTotalRaised] = useState(0);
  const [loadingDonations, setLoadingDonations] = useState(false);
  const [matchingClaims, setMatchingClaims] = useState([]);
  const [matchingSummary, setMatchingSummary] = useState(null);
  const [loadingClaims, setLoadingClaims] = useState(false);

  // Section-local add forms
  const [courseSearch, setCourseSearch] = useState('');
  const [editingCourseRef, setEditingCourseRef] = useState(null);
  const [syncingEdmingle, setSyncingEdmingle] = useState(false);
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
  const [newEvent, setNewEvent] = useState({
    title: '',
    tag: 'Upcoming Event',
    dateIso: '',
    timeVal: '18:00',
    timezone: 'EST',
    date: '',
    location: '',
    description: '',
    ctaLabel: 'Learn More',
    ctaUrl: '',
    image: '',
    active: true,
    showPopup: true,
  });
  const [secProfile, setSecProfile] = useState({
    primaryEmail: 'support@vyomausa.org',
    maskedEmail: 'su****@****usa.org',
    passwordLoginEnabled: false,
    smtpReady: false,
  });
  // Set / Change Admin Password (OTP Verified)
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [showPwdNew, setShowPwdNew] = useState(false);
  const [showPwdConfirm, setShowPwdConfirm] = useState(false);
  const [pwdOtp, setPwdOtp] = useState('');
  const [pwdOtpSent, setPwdOtpSent] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  // OTP-Protected View Saved Admin Password Vault
  const [revealOtp, setRevealOtp] = useState('');
  const [revealOtpSent, setRevealOtpSent] = useState(false);
  const [revealBusy, setRevealBusy] = useState(false);
  const [revealMsg, setRevealMsg] = useState('');
  const [revealedPassword, setRevealedPassword] = useState('');
  const [sessionMinsLeft, setSessionMinsLeft] = useState(60);
  // Secondary Vault Gate for Inbox & Receipts + Donations & Invoices
  const [vaultUnlocked, setVaultUnlocked] = useState(() => TEMP_TESTING_ADMIN_MODE || Boolean(getVaultToken()));
  const [vaultEmail, setVaultEmail] = useState('');
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultOtp, setVaultOtp] = useState('');
  const [vaultOtpSent, setVaultOtpSent] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultMsg, setVaultMsg] = useState('');
  const [vaultMasked, setVaultMasked] = useState('su****@****usa.org');
  const importRef = useRef(null);

  const handleVaultPasswordUnlock = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = vaultEmail.trim().toLowerCase();
    if (!cleanEmail || !vaultPassword) {
      setVaultMsg('Enter your email and password to unlock.');
      return;
    }
    setVaultBusy(true);
    setVaultMsg('');
    try {
      const res = await cmsApi.verifyVaultPassword(cleanEmail, vaultPassword);
      if (res?.vaultToken) {
        setVaultToken(res.vaultToken);
        setVaultUnlocked(true);
        setVaultEmail('');
        setVaultPassword('');
        setVaultOtp('');
        setVaultOtpSent(false);
        setVaultMsg('');
        flash('Vault unlocked for 30 minutes!');
      }
    } catch (err) {
      setVaultMsg(err?.message || 'Incorrect email or password.');
    } finally {
      setVaultBusy(false);
    }
  };

  const lockVault = () => {
    setVaultToken('');
    setVaultUnlocked(false);
    setVaultOtp('');
    setVaultOtpSent(false);
    setVaultMsg('');
    setSubmissions([]);
    setDonations([]);
    setMatchingClaims([]);
  };

  // Strict 1-Hour Admin Session Timeout (matches backend 1h JWT expiry + auto-logout)
  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const getExpiryMs = () => {
      try {
        const tok = getAuthToken();
        const parts = String(tok || '').split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          if (payload?.exp) return payload.exp * 1000;
        }
      } catch {
        // ignore parse errors
      }
      return Date.now() + 60 * 60 * 1000;
    };

    const expiresAt = getExpiryMs();
    const checkSession = () => {
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        logout();
        return;
      }
      setSessionMinsLeft(Math.max(1, Math.ceil(remainingMs / 60000)));
    };

    checkSession();
    const timer = setInterval(checkSession, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated, logout]);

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

  const loadDonations = () => {
    setLoadingDonations(true);
    cmsApi
      .getDonations()
      .then((res) => {
        setDonations(res.items || []);
        setTotalRaised(Number(res.totalRaised || 0));
      })
      .catch(() => {})
      .finally(() => setLoadingDonations(false));
  };

  const exportDonationsCsv = () => {
    const header = ['Receipt Number', 'Date', 'Donor Name', 'Email', 'Amount', 'Currency', 'Status', 'PayPal Transaction ID', 'Email Sent', 'Note'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = donations.map((d) => [
      d.receiptNumber,
      d.createdAt ? new Date(d.createdAt).toISOString() : '',
      d.donorName,
      d.donorEmail,
      Number(d.amount || 0).toFixed(2),
      d.currency || 'USD',
      d.status || 'COMPLETED',
      d.paypalCaptureId || d.paypalOrderId || '',
      d.emailSent ? 'Yes' : 'No',
      d.note || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyoma-usa-donations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadAnalytics = () => {
    setLoadingAnalytics(true);
    cmsApi
      .getAdminAnalytics()
      .then((res) => {
        if (res?.analytics) setAnalyticsData(res.analytics);
        if (res?.spam) setSpamData(res.spam);
      })
      .catch(() => {})
      .finally(() => setLoadingAnalytics(false));
  };

  const loadSecurityProfile = () => {
    cmsApi
      .getSecurityProfile()
      .then((res) => {
        if (res?.ok) {
          setSecProfile({
            primaryEmail: res.primaryEmail || 'support@vyomausa.org',
            maskedEmail: res.maskedEmail || 'su****@****usa.org',
            passwordLoginEnabled: Boolean(res.passwordLoginEnabled),
            smtpReady: Boolean(res.smtpReady),
          });
        }
      })
      .catch(() => {});
  };

  const loadMatchingClaims = () => {
    setLoadingClaims(true);
    cmsApi
      .getAdminMatchingClaims()
      .then((res) => {
        setMatchingClaims(res?.items || []);
        setMatchingSummary(res?.summary || null);
      })
      .catch(() => {})
      .finally(() => setLoadingClaims(false));
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    if (vaultUnlocked && (activeTab === 'overview' || activeTab === 'inbox')) {
      loadInbox();
    }
    if (vaultUnlocked && (activeTab === 'overview' || activeTab === 'donations')) {
      loadDonations();
      loadMatchingClaims();
    }
    if (activeTab === 'overview' || activeTab === 'analytics') {
      loadAnalytics();
    }
    if (activeTab === 'security') {
      loadSecurityProfile();
    }
  }, [isAuthenticated, activeTab, vaultUnlocked]);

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

  // All matching courses (no silent cap); the list below renders them in batches
  const [courseLimit, setCourseLimit] = useState(20);
  const matchingCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    const list = draft.courses || [];
    if (!q) return list;
    return list.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.subject || '').toLowerCase().includes(q) ||
        (c.tutors || '').toLowerCase().includes(q)
    );
  }, [draft.courses, courseSearch]);
  const filteredCourses = useMemo(() => matchingCourses.slice(0, courseLimit), [matchingCourses, courseLimit]);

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
    <div className={`as-shell${sidebarCollapsed ? ' is-collapsed' : ''}`}>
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
                  {item.id === 'events' && (draft.events || []).filter((e) => e.active !== false).length > 0 && (
                    <span className="as-nav__badge">
                      {(draft.events || []).filter((e) => e.active !== false).length}
                    </span>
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
          <div className="as-side__user" title={adminUsername}>
            <Icon name="mail" size={13} />
            <span>{adminUsername}</span>
          </div>
          <div className="as-side__user" title="Automatic 1-hour security timeout">
            <Icon name="clock" size={13} />
            <span>Session: {sessionMinsLeft}m left</span>
          </div>
          <a href="/" target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft as-btn--full">
            <span>View Live Website</span>
            <Icon name="external" size={14} />
          </a>
          <button type="button" className="as-btn as-btn--ghost as-btn--full" onClick={logout}>
            Sign Out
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
              onClick={() => {
                if (window.innerWidth <= 980) {
                  setSidebarOpen((o) => !o);
                } else {
                  setSidebarCollapsed((c) => !c);
                }
              }}
              aria-label="Toggle sidebar"
              title="Open or close sidebar"
            >
              <Icon name={sidebarOpen ? 'close' : 'menu'} size={19} />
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
          {/* Plain-English Page Context Banner */}
          {TAB_GUIDE[activeTab] && (
            <div className="as-context-bar">
              <div className="as-context-bar__copy">
                <span className={`as-mode-tag${TAB_GUIDE[activeTab].mode === 'live' ? ' is-live' : ''}`}>
                  {TAB_GUIDE[activeTab].mode === 'live' ? '● Live Database View' : '✎ Draft Editor · Press Save & Publish'}
                </span>
                <p>{TAB_GUIDE[activeTab].desc}</p>
              </div>
              <a
                href={TAB_GUIDE[activeTab].previewPath}
                target="_blank"
                rel="noopener noreferrer"
                className="as-btn as-btn--soft"
              >
                <span>{TAB_GUIDE[activeTab].previewLabel}</span>
                <Icon name="external" size={14} />
              </a>
            </div>
          )}
          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <div className="as-stack">
              <div className="as-kpi-grid">
                <button type="button" className="as-kpi" onClick={() => setActiveTab('courses')}>
                  <strong>{liveStats.coursesText}</strong>
                  <span>Unique Courses (Live Edmingle)</span>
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
                <button type="button" className="as-kpi as-kpi--accent" onClick={() => setActiveTab('donations')}>
                  <strong>${totalRaised.toLocaleString('en-US', { maximumFractionDigits: 0 })}</strong>
                  <span>Donations ({donations.length} Receipts)</span>
                </button>
                <button type="button" className="as-kpi" onClick={() => setActiveTab('inbox')}>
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
              <div className="as-subtabs" role="tablist" aria-label="Home sections">
                <button type="button" className={heroSub === 'banner' ? 'is-active' : ''} onClick={() => setHeroSub('banner')}>
                  1. Hero Banner
                </button>
                <button type="button" className={heroSub === 'stats' ? 'is-active' : ''} onClick={() => setHeroSub('stats')}>
                  2. Live Impact Stats ({(draft.stats || []).length})
                </button>
                <button type="button" className={heroSub === 'verses' ? 'is-active' : ''} onClick={() => setHeroSub('verses')}>
                  3. Sanskrit Wisdom Verses ({(draft.sanskritVerses || []).length})
                </button>
              </div>

              {heroSub === 'banner' && (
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
              )}

              {heroSub === 'stats' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Impact Counter Strip ({(draft.stats || []).length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>
                      Counters labelled Courses, Users or Teachers sync live from Edmingle LMS every 5 minutes.
                      {liveStats.updatedAt ? ` Last synced: ${new Date(liveStats.updatedAt).toLocaleString()}.` : ''}
                    </p>
                  </div>
                  <div className="as-row-actions">
                    <button
                      type="button"
                      className="as-btn as-btn--soft"
                      disabled={syncingEdmingle}
                      onClick={async () => {
                        setSyncingEdmingle(true);
                        try {
                          const res = await cmsApi.syncEdmingleStats();
                          if (res?.stats) {
                            setDraft((prev) => ({
                              ...prev,
                              stats: (prev.stats || []).map((st) => {
                                const key = liveStatKey(st.label);
                                return key ? { ...st, value: res.stats[key], live: true } : st;
                              }),
                            }));
                            flash(
                              `Synced live from Edmingle: ${res.stats.formatted.courses} Courses, ${res.stats.formatted.users} Users, ${res.stats.formatted.teachers} Teachers.`
                            );
                          }
                        } catch {
                          flash('Could not sync Edmingle stats right now.');
                        } finally {
                          setSyncingEdmingle(false);
                        }
                      }}
                    >
                      {syncingEdmingle ? 'Syncing Edmingle…' : 'Sync Live Edmingle Now'}
                    </button>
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
                </div>
                <div className="as-list">
                  {(draft.stats || []).map((st, idx) => (
                    <div className="as-subcard as-grid4" key={idx}>
                      <label className="as-field">
                        <span>Number {liveStatKey(st.label) ? '· Live Edmingle' : ''}</span>
                        <input
                          type="number"
                          value={st.value}
                          disabled={Boolean(liveStatKey(st.label))}
                          title={liveStatKey(st.label) ? 'Automatically synced live from Edmingle LMS' : ''}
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
              )}

              {/* Subhāṣitam · Living Sanskrit Wisdom Verses */}
              {heroSub === 'verses' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Subhāṣitam · Living Sanskrit Wisdom ({(draft.sanskritVerses || []).length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>
                      Auto-rotating Sanskrit verses displayed on the Home page.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    onClick={() =>
                      patchDraft('sanskritVerses', (list) => [
                        ...(list || []),
                        {
                          dev: 'सत्यमेव जयते ।',
                          iast: 'Satyameva jayate',
                          meaning: 'Truth alone triumphs.',
                          source: 'Muṇḍaka Upaniṣad',
                        },
                      ])
                    }
                  >
                    + Add Verse
                  </button>
                </div>
                <div className="as-list">
                  {(draft.sanskritVerses || []).map((v, idx) => (
                    <div className="as-subcard as-stack-sm" key={idx}>
                      <div className="as-grid2">
                        <label className="as-field">
                          <span>Devanagari Verse</span>
                          <input
                            type="text"
                            value={v.dev || ''}
                            onChange={(e) =>
                              patchDraft('sanskritVerses', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, dev: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <label className="as-field">
                          <span>IAST Transliteration</span>
                          <input
                            type="text"
                            value={v.iast || ''}
                            onChange={(e) =>
                              patchDraft('sanskritVerses', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, iast: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                      </div>
                      <label className="as-field">
                        <span>English Meaning</span>
                        <input
                          type="text"
                          value={v.meaning || ''}
                          onChange={(e) =>
                            patchDraft('sanskritVerses', (list) =>
                              list.map((it, i) => (i === idx ? { ...it, meaning: e.target.value } : it))
                            )
                          }
                        />
                      </label>
                      <div className="as-grid2">
                        <label className="as-field">
                          <span>Source Text</span>
                          <input
                            type="text"
                            value={v.source || ''}
                            onChange={(e) =>
                              patchDraft('sanskritVerses', (list) =>
                                list.map((it, i) => (i === idx ? { ...it, source: e.target.value } : it))
                              )
                            }
                          />
                        </label>
                        <div className="as-align-end">
                          <button
                            type="button"
                            className="as-btn as-btn--danger"
                            onClick={() => patchDraft('sanskritVerses', (list) => list.filter((_, i) => i !== idx))}
                          >
                            Remove Verse
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </div>
          )}

          {/* ==================== 2B. EVENTS & HOME POPUPS ==================== */}
          {activeTab === 'events' && (
            <div className="as-stack">
              <div className="as-card">
                <h2>Add Upcoming Event</h2>
                <p className="as-card__sub">
                  Add as many upcoming events as you need. Active events display as cards on the Home page AND pop up
                  automatically whenever someone opens the Home page.
                </p>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Event Title *</span>
                    <input
                      type="text"
                      placeholder="e.g., USA Tour 2026 — Leadership Talk at MIT"
                      value={newEvent.title}
                      onChange={(e) => setNewEvent((ev) => ({ ...ev, title: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Event Category</span>
                    <select
                      className="as-input"
                      value={newEvent.tag}
                      onChange={(e) => setNewEvent((ev) => ({ ...ev, tag: e.target.value }))}
                    >
                      {EVENT_TAG_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="as-grid3">
                  <label className="as-field">
                    <span>Event Date (Calendar)</span>
                    <input
                      type="date"
                      value={newEvent.dateIso}
                      onChange={(e) => {
                        const dateIso = e.target.value;
                        setNewEvent((ev) => ({
                          ...ev,
                          dateIso,
                          date: formatEventDateTime(dateIso, ev.timeVal, ev.timezone),
                        }));
                      }}
                    />
                  </label>
                  <label className="as-field">
                    <span>Start Time</span>
                    <input
                      type="time"
                      value={newEvent.timeVal}
                      onChange={(e) => {
                        const timeVal = e.target.value;
                        setNewEvent((ev) => ({
                          ...ev,
                          timeVal,
                          date: formatEventDateTime(ev.dateIso, timeVal, ev.timezone),
                        }));
                      }}
                    />
                  </label>
                  <label className="as-field">
                    <span>Timezone</span>
                    <select
                      className="as-input"
                      value={newEvent.timezone}
                      onChange={(e) => {
                        const timezone = e.target.value;
                        setNewEvent((ev) => ({
                          ...ev,
                          timezone,
                          date: formatEventDateTime(ev.dateIso, ev.timeVal, timezone),
                        }));
                      }}
                    >
                      {EVENT_TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {newEvent.date && (
                  <p className="as-muted" style={{ margin: 0, fontSize: '0.84rem' }}>
                    Preview on website: <strong style={{ color: '#0756A6' }}>{newEvent.date}</strong>
                  </p>
                )}

                <div className="as-grid2">
                  <label className="as-field">
                    <span>Location / Online</span>
                    <input
                      type="text"
                      placeholder="e.g., Austin, TX or Online via Zoom"
                      value={newEvent.location}
                      onChange={(e) => setNewEvent((ev) => ({ ...ev, location: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Event Link (Optional — leave blank for plain card)</span>
                    <input
                      type="text"
                      placeholder="https://... (optional)"
                      value={newEvent.ctaUrl}
                      onChange={(e) => setNewEvent((ev) => ({ ...ev, ctaUrl: e.target.value }))}
                    />
                  </label>
                </div>
                <label className="as-field">
                  <span>Short Description (Optional)</span>
                  <textarea
                    rows={2}
                    placeholder="One or two sentences about the event…"
                    value={newEvent.description}
                    onChange={(e) => setNewEvent((ev) => ({ ...ev, description: e.target.value }))}
                  />
                </label>
                <ImagePicker
                  label="Event Poster / Banner Image (Optional)"
                  value={newEvent.image}
                  onChange={(url) => setNewEvent((ev) => ({ ...ev, image: url }))}
                  hint="Leave blank to use the branded Vyoma Blue Sanskrit banner."
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 700, color: '#0756A6' }}>
                  <input
                    type="checkbox"
                    checked={newEvent.showPopup !== false}
                    onChange={(e) => setNewEvent((ev) => ({ ...ev, showPopup: e.target.checked }))}
                    style={{ width: '17px', height: '17px', accentColor: '#0756A6' }}
                  />
                  <span>Show as automatic Home Page Popup when visitors arrive (uncheck to show only in the Events slider)</span>
                </label>
                <div>
                  <button
                    type="button"
                    className="as-btn as-btn--primary"
                    onClick={() => {
                      if (!newEvent.title.trim()) {
                        flash('Please enter an Event Title first.');
                        return;
                      }
                      const formattedDate =
                        newEvent.date || formatEventDateTime(newEvent.dateIso, newEvent.timeVal, newEvent.timezone);
                      patchDraft('events', (list) => [
                        {
                          ...newEvent,
                          id: `evt-${Date.now()}`,
                          title: newEvent.title.trim(),
                          date: formattedDate,
                          active: true,
                          showPopup: newEvent.showPopup !== false,
                        },
                        ...(list || []),
                      ]);
                      setNewEvent({
                        title: '',
                        tag: 'Upcoming Event',
                        dateIso: '',
                        timeVal: '18:00',
                        timezone: 'EST',
                        date: '',
                        location: '',
                        description: '',
                        ctaLabel: 'Learn More',
                        ctaUrl: '',
                        image: '',
                        active: true,
                        showPopup: true,
                      });
                      flash('Event added to draft — click Save & Publish to update the Home page.');
                    }}
                  >
                    + Add Event to Draft
                  </button>
                </div>
              </div>

              <div className="as-card">
                <h2>
                  Manage Events ({(draft.events || []).length} total ·{' '}
                  {(draft.events || []).filter((e) => e.active !== false).length} active)
                </h2>
                {(draft.events || []).length === 0 ? (
                  <p className="as-empty">
                    No events added yet. When no active events exist, nothing is shown on the Home page and no popup
                    appears.
                  </p>
                ) : (
                  <div className="as-list">
                    {(draft.events || []).map((ev, idx) => {
                      const itemKey = `ev-${ev.id || idx}`;
                      const isEditing = openItemKey === itemKey;
                      return (
                        <div className={`as-compact-card ${isEditing ? 'is-open' : ''}`} key={ev.id || idx}>
                          <div className="as-compact-row">
                            <div className="as-compact-row__main">
                              {ev.image ? (
                                <img src={ev.image} alt="" className="as-compact-row__thumb" />
                              ) : (
                                <div className="as-compact-row__thumb as-compact-row__thumb--empty">#{idx + 1}</div>
                              )}
                              <div className="as-compact-row__info">
                                <strong>{ev.title || 'Untitled Event'}</strong>
                                <span>
                                  {[ev.tag, ev.date, ev.location].filter(Boolean).join(' · ') || 'No date or location set yet'}
                                </span>
                              </div>
                            </div>
                            <div className="as-row-actions">
                              <button
                                type="button"
                                className={`as-btn ${ev.active !== false ? 'as-btn--soft' : 'as-btn--ghost'}`}
                                onClick={() =>
                                  patchDraft('events', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, active: it.active === false } : it))
                                  )
                                }
                              >
                                {ev.active !== false ? 'Live' : 'Hidden'}
                              </button>
                              <button
                                type="button"
                                className={`as-btn ${ev.showPopup !== false ? 'as-btn--soft' : 'as-btn--ghost'}`}
                                title="Toggle whether this event opens as a Home Page Popup"
                                onClick={() =>
                                  patchDraft('events', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, showPopup: it.showPopup === false } : it))
                                  )
                                }
                              >
                                {ev.showPopup !== false ? 'Popup: ON' : 'Popup: OFF'}
                              </button>
                              {idx > 0 && (
                                <button
                                  type="button"
                                  className="as-btn as-btn--ghost"
                                  title="Move up"
                                  onClick={() =>
                                    patchDraft('events', (list) => {
                                      const copy = [...list];
                                      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                      return copy;
                                    })
                                  }
                                >
                                  ↑
                                </button>
                              )}
                              {idx < (draft.events || []).length - 1 && (
                                <button
                                  type="button"
                                  className="as-btn as-btn--ghost"
                                  title="Move down"
                                  onClick={() =>
                                    patchDraft('events', (list) => {
                                      const copy = [...list];
                                      [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                      return copy;
                                    })
                                  }
                                >
                                  ↓
                                </button>
                              )}
                              <button
                                type="button"
                                className={`as-btn ${isEditing ? 'as-btn--primary' : 'as-btn--soft'}`}
                                onClick={() => setOpenItemKey(isEditing ? '' : itemKey)}
                              >
                                {isEditing ? 'Done' : 'Edit'}
                              </button>
                              <button
                                type="button"
                                className="as-btn as-btn--danger"
                                onClick={() => {
                                  if (isEditing) setOpenItemKey('');
                                  patchDraft('events', (list) => list.filter((_, i) => i !== idx));
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="as-compact-editor as-stack-sm">
                              <div className="as-grid2">
                                <label className="as-field">
                                  <span>Event Title</span>
                                  <input
                                    type="text"
                                    placeholder="e.g., Sanskrit Youth Camp 2026"
                                    value={ev.title || ''}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                                      )
                                    }
                                  />
                                </label>
                                <label className="as-field">
                                  <span>Category Tag</span>
                                  <select
                                    className="as-input"
                                    value={ev.tag || 'Upcoming Event'}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, tag: e.target.value } : it))
                                      )
                                    }
                                  >
                                    {EVENT_TAG_OPTIONS.map((t) => (
                                      <option key={t} value={t}>
                                        {t}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="as-field">
                                  <span>Date &amp; Time</span>
                                  <input
                                    type="text"
                                    placeholder="e.g., Jun 14, 2026 · 6:00 PM EST"
                                    value={ev.date || ''}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, date: e.target.value } : it))
                                      )
                                    }
                                  />
                                </label>
                                <label className="as-field">
                                  <span>Location / Venue</span>
                                  <input
                                    type="text"
                                    placeholder="e.g., Cambridge, MA or Online via Zoom"
                                    value={ev.location || ''}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, location: e.target.value } : it))
                                      )
                                    }
                                  />
                                </label>
                                <label className="as-field">
                                  <span>Details / Registration Link (Optional)</span>
                                  <input
                                    type="text"
                                    placeholder="https://... or /join-us"
                                    value={ev.ctaUrl || ''}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, ctaUrl: e.target.value } : it))
                                      )
                                    }
                                  />
                                </label>
                                <label className="as-field">
                                  <span>Button Label (Optional)</span>
                                  <input
                                    type="text"
                                    placeholder="Leave blank for Learn More"
                                    value={ev.ctaLabel || ''}
                                    onChange={(e) =>
                                      patchDraft('events', (list) =>
                                        list.map((it, i) => (i === idx ? { ...it, ctaLabel: e.target.value } : it))
                                      )
                                    }
                                  />
                                </label>
                              </div>
                              <label className="as-field">
                                <span>Description</span>
                                <textarea
                                  rows={2}
                                  placeholder="Short summary shown on the Home page card and popup"
                                  value={ev.description || ''}
                                  onChange={(e) =>
                                    patchDraft('events', (list) =>
                                      list.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                                    )
                                  }
                                />
                              </label>
                              <ImagePicker
                                label="Event Poster Image"
                                value={ev.image || ''}
                                onChange={(url) =>
                                  patchDraft('events', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, image: url } : it))
                                  )
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 3. DONATIONS & MATCHING (VAULT OTP PROTECTED) ==================== */}
          {activeTab === 'donations' && (
            !vaultUnlocked ? (
              <div className="as-card" style={{ border: '2px solid #DC2626', background: '#FFF5F5' }}>
                <div className="as-card__head">
                  <div>
                    <span
                      className="as-pill"
                      style={{ background: '#FEE2E2', color: '#991B1B', fontWeight: 700, marginBottom: '0.45rem', display: 'inline-block' }}
                    >
                      RESTRICTED ACCESS · SECONDARY OTP REQUIRED
                    </span>
                    <h2 style={{ color: '#991B1B', margin: '0.15rem 0 0' }}>
                      Donations &amp; Invoices Vault Locked
                    </h2>
                    <p style={{ margin: '0.35rem 0 0', color: '#7F1D1D', fontSize: '0.88rem', lineHeight: 1.5 }}>
                      For financial privacy, accessing <strong>Donations &amp; Invoices</strong> or{' '}
                      <strong>Inbox &amp; Receipts</strong> requires a separate 6-digit Security OTP. Requesting a code
                      immediately sends a <strong>RED Security Alert email</strong> to <strong>{vaultMasked}</strong>{' '}
                      notifying the support inbox that someone tried to access these records.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleVaultPasswordUnlock}
                  style={{ display: 'grid', gap: '0.65rem', marginTop: '0.95rem', maxWidth: '460px' }}
                  autoComplete="off"
                >
                  <input
                    type="email"
                    className="as-input"
                    placeholder="Enter admin email"
                    autoComplete="off"
                    value={vaultEmail}
                    onChange={(e) => setVaultEmail(e.target.value)}
                  />
                  <input
                    type="password"
                    className="as-input"
                    placeholder="Enter admin password"
                    autoComplete="new-password"
                    value={vaultPassword}
                    onChange={(e) => setVaultPassword(e.target.value)}
                  />
                  <div className="as-inline-btns">
                    <button type="submit" className="as-btn as-btn--primary" disabled={vaultBusy}>
                      {vaultBusy ? 'Unlocking…' : 'Unlock Donations & Invoices'}
                    </button>
                    <button
                      type="button"
                      className="as-btn as-btn--danger"
                      disabled={vaultBusy}
                      onClick={async () => {
                        setVaultBusy(true);
                        setVaultMsg('');
                        try {
                          const res = await cmsApi.requestVaultOtp('Donations & Invoices');
                          setVaultOtpSent(true);
                          setVaultOtp('');
                          if (res?.maskedInbox) setVaultMasked(res.maskedInbox);
                          setVaultMsg(res?.message || `Red Security Alert & 6-digit OTP sent to ${vaultMasked}.`);
                        } catch (err) {
                          setVaultMsg(err?.message || 'Could not send Security Alert OTP.');
                        } finally {
                          setVaultBusy(false);
                        }
                      }}
                    >
                      {vaultBusy ? 'Sending OTP…' : vaultOtpSent ? 'Resend OTP' : 'Or Unlock with Email OTP'}
                    </button>
                  </div>
                </form>

                {vaultOtpSent && (
                  <div className="as-inline-add" style={{ marginTop: '0.9rem' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="as-input"
                      placeholder={`Enter 6-digit OTP from the red alert email (${vaultMasked})`}
                      value={vaultOtp}
                      onChange={(e) => setVaultOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <button
                      type="button"
                      className="as-btn as-btn--primary"
                      disabled={vaultBusy || vaultOtp.length !== 6}
                      onClick={async () => {
                        setVaultBusy(true);
                        setVaultMsg('');
                        try {
                          const res = await cmsApi.verifyVaultOtp(vaultOtp);
                          if (res?.vaultToken) {
                            setVaultToken(res.vaultToken);
                            setVaultUnlocked(true);
                            setVaultOtp('');
                            setVaultOtpSent(false);
                            setVaultMsg('');
                            flash('Vault unlocked for 30 minutes!');
                          }
                        } catch (err) {
                          setVaultMsg(err?.message || 'Incorrect or expired 6-digit OTP.');
                        } finally {
                          setVaultBusy(false);
                        }
                      }}
                    >
                      {vaultBusy ? 'Verifying…' : 'Verify OTP & Unlock'}
                    </button>
                  </div>
                )}

                {vaultMsg && (
                  <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem', fontWeight: 700, color: '#B91C1C' }}>
                    {vaultMsg}
                  </p>
                )}
              </div>
            ) : (
            <div className="as-stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div className="as-subtabs" role="tablist" aria-label="Donation sections">
                  <button type="button" className={donSub === 'invoices' ? 'is-active' : ''} onClick={() => setDonSub('invoices')}>
                    1. Stored Invoices ({donations.length})
                  </button>
                  <button type="button" className={donSub === 'claims' ? 'is-active' : ''} onClick={() => setDonSub('claims')}>
                    2. Matching Claims ({matchingClaims.length})
                  </button>
                  <button type="button" className={donSub === 'channels' ? 'is-active' : ''} onClick={() => setDonSub('channels')}>
                    3. Channels &amp; Tiers ({(draft.donationTiers || []).length})
                  </button>
                  <button type="button" className={donSub === 'companies' ? 'is-active' : ''} onClick={() => setDonSub('companies')}>
                    4. Matching Companies ({(draft.matchingCompanies || []).length})
                  </button>
                  <button type="button" className={donSub === 'faqs' ? 'is-active' : ''} onClick={() => setDonSub('faqs')}>
                    5. Donation FAQs ({(draft.donationFaqs || []).length})
                  </button>
                </div>
                <button type="button" className="as-btn as-btn--danger" onClick={lockVault}>
                  Lock Vault
                </button>
              </div>

              {/* Live Stored PayPal Donations & Official 501(c)(3) Invoices */}
              {donSub === 'invoices' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Stored Donation Invoices ({donations.length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0' }}>
                      Total Verified Raised:{' '}
                      <strong style={{ color: '#0756A6' }}>
                        ${totalRaised.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD
                      </strong>
                    </p>
                  </div>
                  <div className="as-row-actions">
                    <button type="button" className="as-btn as-btn--soft" onClick={loadDonations} disabled={loadingDonations}>
                      {loadingDonations ? 'Refreshing…' : 'Refresh'}
                    </button>
                    <button
                      type="button"
                      className="as-btn as-btn--primary"
                      onClick={exportDonationsCsv}
                      disabled={donations.length === 0}
                    >
                      Export CSV
                    </button>
                  </div>
                </div>

                {donations.length === 0 ? (
                  <p className="as-muted">
                    No PayPal REST API donations recorded yet. Once donors complete checkout on <code>/donate</code>,
                    their official 501(c)(3) receipt, transaction ID, and downloadable PDF invoice appear here automatically.
                  </p>
                ) : (
                  <div className="as-stack-sm">
                    {donations.map((d) => {
                      const isZelle = String(d.provider || '').toLowerCase() === 'zelle';
                      const st = String(d.status || 'COMPLETED').toUpperCase();
                      const isPending = st === 'PENDING_VERIFICATION';
                      const isRejected = st === 'REJECTED';
                      const isCompleted = st === 'COMPLETED';
                      const isPayPalHeld = !isZelle && st === 'PENDING';
                      const isFailed = ['FAILED', 'DECLINED', 'REFUNDED'].includes(st);
                      return (
                        <div className="as-item-card" key={d._id || d.receiptNumber}>
                          <div className="as-item-card__head">
                            <div>
                              <strong>
                                {d.donorName} — ${Number(d.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                                {d.currency || 'USD'}
                              </strong>
                              <div className="as-muted" style={{ fontSize: '0.82rem', marginTop: '0.15rem' }}>
                                <span className="as-pill" style={{ marginRight: 6 }}>
                                  {isZelle ? 'ZELLE' : 'PAYPAL'}
                                </span>
                                Receipt <code>{d.receiptNumber}</code> · {d.donorEmail}
                                {d.donorPhone ? ` · ${d.donorPhone}` : ''} ·{' '}
                                {d.createdAt ? new Date(d.createdAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <div className="as-row-actions">
                              <span
                                className="as-pill"
                                style={{
                                  background: isPending || isPayPalHeld ? '#FEF3C7' : isRejected || isFailed ? '#FEE2E2' : '#DCFCE7',
                                  color: isPending || isPayPalHeld ? '#92400E' : isRejected || isFailed ? '#991B1B' : '#166534',
                                }}
                              >
                                {isPending
                                  ? 'Pending Zelle Match'
                                  : isPayPalHeld
                                    ? 'Pending at PayPal'
                                    : isRejected
                                      ? 'Rejected'
                                      : isFailed
                                        ? st === 'REFUNDED'
                                          ? 'Refunded'
                                          : 'Payment Failed'
                                        : 'Verified · Completed'}
                              </span>

                              {d.proofUrl && (
                                <a
                                  href={d.proofUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="as-btn as-btn--soft"
                                >
                                  View Proof
                                </a>
                              )}

                              {isCompleted && (
                                <a
                                  href={cmsApi.getReceiptPdfUrl(d.receiptNumber)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="as-btn as-btn--soft"
                                >
                                  Download PDF
                                </a>
                              )}

                              {isZelle && isPending && (
                                <>
                                  <button
                                    type="button"
                                    className="as-btn as-btn--primary"
                                    onClick={async () => {
                                      if (
                                        !window.confirm(
                                          `Confirm that $${Number(d.amount || 0).toFixed(2)} from "${d.zelleSender || d.donorName}" (Ref: ${d.zelleReference}) matches your Zelle bank statement? This will immediately email the official 501(c)(3) PDF receipt to ${d.donorEmail}.`
                                        )
                                      ) {
                                        return;
                                      }
                                      try {
                                        const res = await cmsApi.verifyZelleDonation(d._id);
                                        flash(res?.message || 'Zelle verified & PDF receipt emailed!');
                                        loadDonations();
                                      } catch (err) {
                                        flash(err?.message || 'Verification failed.');
                                      }
                                    }}
                                  >
                                    Verify Match &amp; Email Receipt
                                  </button>
                                  <button
                                    type="button"
                                    className="as-btn as-btn--danger"
                                    onClick={async () => {
                                      const reason = window.prompt(
                                        `Reject Zelle receipt request ${d.receiptNumber}? No receipt will be issued, and ${d.donorEmail} will be emailed this reason:`,
                                        'The transfer details did not match our Zelle records.'
                                      );
                                      if (reason === null) return;
                                      try {
                                        const res = await cmsApi.rejectZelleDonation(d._id, reason);
                                        flash(res?.message || 'Zelle request rejected.');
                                        loadDonations();
                                      } catch (err) {
                                        flash(err?.message || 'Could not reject.');
                                      }
                                    }}
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="as-muted" style={{ fontSize: '0.8rem', lineHeight: 1.5 }}>
                            {isZelle ? (
                              <>
                                Zelle Ref: <code>{d.zelleReference || '—'}</code> · Date:{' '}
                                <strong>{d.zelleDate || '—'}</strong> · Sender:{' '}
                                <strong>{d.zelleSender || '—'}</strong>
                                {d.donorAddress ? ` · Address: ${d.donorAddress}` : ''} · Email Receipt:{' '}
                                <strong>
                                  {d.emailSent
                                    ? 'Sent ✓'
                                    : isPending
                                      ? 'Locked until verified'
                                      : isRejected
                                        ? `Not issued. Reason: ${d.statusReason || 'Rejected'} (donor ${d.noticeSent ? 'emailed ✓' : 'not emailed'})`
                                        : 'Not sent'}
                                </strong>
                              </>
                            ) : (
                              <>
                                PayPal Ref: <code>{d.paypalCaptureId || d.paypalOrderId || '—'}</code>
                                {d.donorAddress ? ` · Address: ${d.donorAddress}` : ''} · Email Receipt:{' '}
                                <strong>
                                  {d.emailSent
                                    ? 'Sent ✓'
                                    : isPayPalHeld
                                      ? 'Sent automatically once PayPal completes the payment'
                                      : isFailed
                                        ? `Not issued. ${d.statusReason || ''} (donor ${d.noticeSent ? 'emailed ✓' : 'not emailed'})`
                                        : 'Not sent'}
                                </strong>
                              </>
                            )}
                            {d.note ? ` · Note: "${d.note}"` : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {/* Live Employer Matching Claims & HR Confirmation Pipeline */}
              {donSub === 'claims' && (
              <div className="as-stack">
                <div className="as-kpis">
                  <div className="as-kpi">
                    <strong>{matchingSummary?.totalCount ?? matchingClaims.length}</strong>
                    <span>Total Matching Claims</span>
                  </div>
                  <div className="as-kpi">
                    <strong>{matchingSummary?.pendingHrCount ?? 0}</strong>
                    <span>Pending HR Approval</span>
                  </div>
                  <div className="as-kpi">
                    <strong>{matchingSummary?.hrConfirmedCount ?? 0}</strong>
                    <span>HR Confirmed / Verified</span>
                  </div>
                  <div className="as-kpi">
                    <strong>
                      ${Number(matchingSummary?.totalReceivedMatch || 0).toLocaleString('en-US')} / $
                      {Number(matchingSummary?.totalExpectedMatch || 0).toLocaleString('en-US')}
                    </strong>
                    <span>Match Funds Received / Expected</span>
                  </div>
                </div>

                <div className="as-card">
                  <div className="as-card__head">
                    <div>
                      <h2>Employer Matching &amp; HR Confirmation Pipeline ({matchingClaims.length})</h2>
                      <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                        Tracks every corporate matching claim from Employee Submission → HR 1-Click Confirmation → Funds Received.
                      </p>
                    </div>
                    <button type="button" className="as-btn as-btn--soft" onClick={loadMatchingClaims} disabled={loadingClaims}>
                      {loadingClaims ? 'Refreshing…' : 'Refresh'}
                    </button>
                  </div>

                  {matchingClaims.length === 0 ? (
                    <p className="as-empty">
                      No matching claims submitted yet. Claims submitted on <code>/matching-donations</code> appear here
                      with HR confirmation status and proof attachments.
                    </p>
                  ) : (
                    <div className="as-list">
                      {matchingClaims.map((c) => {
                        const itemKey = `mclaim-${c._id || c.claimCode}`;
                        const isOpen = openItemKey === itemKey;
                        return (
                        <div className={`as-compact-card ${isOpen ? 'is-open' : ''}`} key={c._id || c.claimCode}>
                          <div className="as-compact-row">
                            <div className="as-compact-row__info">
                              <strong>
                                {c.employerName} — {c.employeeName} (${Number(c.donationAmount || 0).toLocaleString('en-US')} → $
                                {Number(c.expectedMatchAmount || 0).toLocaleString('en-US')} match)
                              </strong>
                              <span>
                                <code>{c.claimCode}</code> · {c.employeeEmail}
                                {c.employeePhone ? ` · ${c.employeePhone}` : ''}
                                {c.hrEmail ? ` · HR: ${c.hrEmail}` : ''}
                                {c.hrConfirmedBy ? ` · Approved by ${c.hrConfirmedBy}` : ''}
                              </span>
                            </div>
                            <div className="as-row-actions">
                              <button
                                type="button"
                                className={`as-btn ${isOpen ? 'as-btn--primary' : 'as-btn--soft'}`}
                                onClick={() => setOpenItemKey(isOpen ? '' : itemKey)}
                              >
                                {isOpen ? 'Hide' : 'Details'}
                              </button>
                              {c.proofUrl && (
                                <a href={c.proofUrl} target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft">
                                  View Proof
                                </a>
                              )}
                              {c.hrEmail && (c.status === 'PENDING_HR' || c.status === 'SUBMITTED') && (
                                <button
                                  type="button"
                                  className="as-btn as-btn--soft"
                                  onClick={async () => {
                                    try {
                                      const res = await cmsApi.resendMatchingHrEmail(c._id);
                                      flash(res?.message || 'Resent HR verification email.');
                                    } catch (err) {
                                      flash(err?.message || 'Could not resend HR email.');
                                    }
                                  }}
                                >
                                  Resend HR Email
                                </button>
                              )}
                              <select
                                className="as-input"
                                style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.78rem' }}
                                value={c.status || 'SUBMITTED'}
                                onChange={async (e) => {
                                  const nextStatus = e.target.value;
                                  await cmsApi.updateAdminMatchingClaim(c._id, { status: nextStatus });
                                  loadMatchingClaims();
                                  flash(`Updated ${c.claimCode} to ${nextStatus.replace('_', ' ')}.`);
                                }}
                              >
                                <option value="SUBMITTED">Submitted</option>
                                <option value="PENDING_HR">Pending HR</option>
                                <option value="HR_CONFIRMED">HR Confirmed</option>
                                <option value="HR_DECLINED">HR Declined</option>
                                <option value="VYOMA_VERIFIED">Vyoma Verified</option>
                                <option value="FUNDS_RECEIVED">Funds Received</option>
                              </select>
                              <button
                                type="button"
                                className="as-btn as-btn--danger"
                                onClick={async () => {
                                  if (!window.confirm(`Delete matching claim ${c.claimCode}?`)) return;
                                  await cmsApi.deleteAdminMatchingClaim(c._id);
                                  loadMatchingClaims();
                                  flash(`Deleted ${c.claimCode}.`);
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          {isOpen && (
                            <div className="as-compact-editor" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', fontSize: '0.84rem', color: '#16324f' }}>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Employee Full Name</strong>{c.employeeName}</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Employee Email</strong>{c.employeeEmail}</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Phone Number</strong>{c.employeePhone || '—'}</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Mailing Address</strong>{c.employeeAddress || '—'}</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Employer &amp; Portal</strong>{c.employerName} ({c.matchingPortal})</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>Donation Date &amp; Receipt #</strong>{c.donationDate || '—'} · {c.receiptNumber || '—'}</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>HR Contact</strong>{c.hrName || '—'} ({c.hrEmail || '—'})</div>
                              <div><strong style={{ color: '#0756A6', display: 'block' }}>HR Review</strong>{c.hrConfirmedBy ? `${c.hrConfirmedBy}${c.hrTitle ? ` (${c.hrTitle})` : ''} · ${c.hrConfirmedAt ? new Date(c.hrConfirmedAt).toLocaleString() : ''}` : 'Awaiting HR confirmation'}</div>
                              {c.hrNote && <div style={{ gridColumn: '1 / -1' }}><strong style={{ color: '#0756A6', display: 'block' }}>HR Note</strong>{c.hrNote}</div>}
                              {c.notes && <div style={{ gridColumn: '1 / -1' }}><strong style={{ color: '#0756A6', display: 'block' }}>Employee Notes</strong>{c.notes}</div>}
                            </div>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              )}

              {donSub === 'channels' && (
              <>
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
                    <span>PayPal Monthly / Yearly Donate URL (QR &amp; Recurring)</span>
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
              </>
              )}

              {/* Matching Donation Companies (22+) */}
              {donSub === 'companies' && (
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
              )}

              {/* Donation FAQs */}
              {donSub === 'faqs' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Donation FAQs ({(draft.donationFaqs || []).length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Click Edit on any question to update it, or click + Add FAQ to create a fresh blank entry.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="as-btn as-btn--primary"
                    onClick={() => {
                      const newId = `faq-${Date.now()}`;
                      patchDraft('donationFaqs', (list) => [{ id: newId, q: '', a: '' }, ...(list || [])]);
                      setOpenItemKey(`faq-${newId}`);
                    }}
                  >
                    + Add FAQ
                  </button>
                </div>
                <div className="as-list">
                  {(draft.donationFaqs || []).map((faq, idx) => {
                    const itemKey = `faq-${faq.id || idx}`;
                    const isEditing = openItemKey === itemKey;
                    return (
                      <div className={`as-compact-card ${isEditing ? 'is-open' : ''}`} key={faq.id || idx}>
                        <div className="as-compact-row">
                          <div className="as-compact-row__main">
                            <div className="as-compact-row__info">
                              <strong>{faq.q || 'Untitled Question'}</strong>
                              <span>{faq.a ? faq.a.slice(0, 100) + (faq.a.length > 100 ? '…' : '') : 'No answer written yet'}</span>
                            </div>
                          </div>
                          <div className="as-row-actions">
                            <button
                              type="button"
                              className={`as-btn ${isEditing ? 'as-btn--primary' : 'as-btn--soft'}`}
                              onClick={() => setOpenItemKey(isEditing ? '' : itemKey)}
                            >
                              {isEditing ? 'Done' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="as-btn as-btn--danger"
                              onClick={() => {
                                if (isEditing) setOpenItemKey('');
                                patchDraft('donationFaqs', (list) => list.filter((_, i) => i !== idx));
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="as-compact-editor as-stack-sm">
                            <label className="as-field">
                              <span>Question</span>
                              <input
                                type="text"
                                placeholder="e.g., Is my donation tax-deductible in the USA?"
                                value={faq.q || ''}
                                onChange={(e) =>
                                  patchDraft('donationFaqs', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, q: e.target.value } : it))
                                  )
                                }
                              />
                            </label>
                            <label className="as-field">
                              <span>Answer</span>
                              <textarea
                                rows={3}
                                placeholder="Write a clear, helpful answer for donors..."
                                value={faq.a || ''}
                                onChange={(e) =>
                                  patchDraft('donationFaqs', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, a: e.target.value } : it))
                                  )
                                }
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}
            </div>
            )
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
                  <span>Official Free Membership Statement</span>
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

              <div className="as-card">
                <h2>Ecosystem Portals, App Stores &amp; YouTube Links</h2>
                <div className="as-grid2">
                  <label className="as-field">
                    <span>Sanskrit From Home URL</span>
                    <input
                      type="text"
                      value={draft.links.sanskritFromHome || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, sanskritFromHome: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Digital Sanskrit Guru URL</span>
                    <input
                      type="text"
                      value={draft.links.digitalSanskritGuru || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, digitalSanskritGuru: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Vyoma Linguistic Labs URL</span>
                    <input
                      type="text"
                      value={draft.links.vyomaLabs || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, vyomaLabs: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Where Sanskrit URL</span>
                    <input
                      type="text"
                      value={draft.links.whereSanskrit || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, whereSanskrit: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Google Play Store URL</span>
                    <input
                      type="text"
                      value={draft.links.googlePlay || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, googlePlay: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>Apple App Store URL</span>
                    <input
                      type="text"
                      value={draft.links.appStore || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, appStore: e.target.value }))}
                    />
                  </label>
                  <label className="as-field">
                    <span>YouTube Channel / Playlist URL</span>
                    <input
                      type="text"
                      value={draft.links.youtube || ''}
                      onChange={(e) => patchDraft('links', (l) => ({ ...l, youtube: e.target.value }))}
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
                  <div>
                    <h2>Backup Course List ({(draft.courses || []).length} saved)</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>
                      The website shows {liveStats.coursesText} courses live from Edmingle. This saved list appears on
                      /courses only if Edmingle cannot be reached.
                    </p>
                  </div>
                  <input
                    type="search"
                    className="as-input as-search-box"
                    placeholder="Search courses by name, subject, or tutor…"
                    value={courseSearch}
                    onChange={(e) => {
                      setCourseSearch(e.target.value);
                      setCourseLimit(20);
                    }}
                  />
                </div>
                <div className="as-list">
                  {filteredCourses.map((c, idx) => {
                    const isEditing = editingCourseRef === c;
                    const updateThisCourse = (patch) =>
                      patchDraft('courses', (list) =>
                        list.map((it) => {
                          if (it !== c) return it;
                          const updated = { ...it, ...patch };
                          if (isEditing) setEditingCourseRef(updated);
                          return updated;
                        })
                      );
                    return (
                      <div className="as-subcard as-stack-sm" key={`${c.sl}-${idx}`}>
                        <div className="as-course-row">
                          <div className="as-course-row__main">
                            <input
                              className="as-input"
                              value={c.name}
                              onChange={(e) => updateThisCourse({ name: e.target.value })}
                            />
                            <div className="as-course-row__meta">
                              <span>{c.subject}</span> · <span>{c.language}</span> · <span>{c.tutors || 'Vyoma Faculty'}</span>
                              {c.status ? ` · ${c.status}` : ''}
                            </div>
                          </div>
                          <div className="as-row-actions">
                            <button
                              type="button"
                              className="as-btn as-btn--soft"
                              onClick={() => setEditingCourseRef(isEditing ? null : c)}
                            >
                              {isEditing ? 'Close' : 'Edit Details'}
                            </button>
                            <button
                              type="button"
                              className="as-btn as-btn--danger"
                              onClick={() => {
                                if (isEditing) setEditingCourseRef(null);
                                patchDraft('courses', (list) => list.filter((it) => it !== c));
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="as-stack-sm" style={{ paddingTop: '0.5rem', borderTop: '1px solid #E8F3FC' }}>
                            <div className="as-grid3">
                              <label className="as-field">
                                <span>Course URL</span>
                                <input
                                  type="text"
                                  value={c.url || ''}
                                  onChange={(e) => updateThisCourse({ url: e.target.value })}
                                />
                              </label>
                              <label className="as-field">
                                <span>Subject</span>
                                <input
                                  type="text"
                                  value={c.subject || ''}
                                  onChange={(e) => updateThisCourse({ subject: e.target.value })}
                                />
                              </label>
                              <label className="as-field">
                                <span>Language</span>
                                <input
                                  type="text"
                                  value={c.language || ''}
                                  onChange={(e) => updateThisCourse({ language: e.target.value })}
                                />
                              </label>
                              <label className="as-field">
                                <span>Tutors</span>
                                <input
                                  type="text"
                                  value={c.tutors || ''}
                                  onChange={(e) => updateThisCourse({ tutors: e.target.value })}
                                />
                              </label>
                              <label className="as-field">
                                <span>Duration (hrs)</span>
                                <input
                                  type="text"
                                  value={c.duration || ''}
                                  onChange={(e) => updateThisCourse({ duration: e.target.value })}
                                />
                              </label>
                              <label className="as-field">
                                <span>Status</span>
                                <input
                                  type="text"
                                  value={c.status || ''}
                                  onChange={(e) => updateThisCourse({ status: e.target.value })}
                                />
                              </label>
                            </div>
                            <label className="as-field">
                              <span>Description</span>
                              <textarea
                                rows={2}
                                value={c.description || ''}
                                onChange={(e) => updateThisCourse({ description: e.target.value })}
                              />
                            </label>
                            <ImagePicker
                              label="Course Thumbnail Image"
                              value={c.image || ''}
                              onChange={(url) => updateThisCourse({ image: url })}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {matchingCourses.length > filteredCourses.length && (
                  <div className="as-show-more">
                    <span>
                      Showing {filteredCourses.length} of {matchingCourses.length} courses
                    </span>
                    <button type="button" className="as-btn as-btn--ghost" onClick={() => setCourseLimit((n) => n + 40)}>
                      Show more
                    </button>
                    <button type="button" className="as-btn as-btn--ghost" onClick={() => setCourseLimit(Infinity)}>
                      Show all
                    </button>
                  </div>
                )}
                {courseSearch.trim() && matchingCourses.length === 0 && (
                  <p className="as-muted">No courses match “{courseSearch.trim()}”.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 6. GALLERY & ALBUMS ==================== */}
          {activeTab === 'gallery' && (
            <div className="as-stack">
              <div className="as-subtabs" role="tablist" aria-label="Gallery sections">
                <button type="button" className={galSub === 'photos' ? 'is-active' : ''} onClick={() => setGalSub('photos')}>
                  1. Photos Library ({(draft.gallery || []).length})
                </button>
                <button type="button" className={galSub === 'albums' ? 'is-active' : ''} onClick={() => setGalSub('albums')}>
                  2. Tour Albums ({galleryAlbums.length})
                </button>
              </div>

              {galSub === 'albums' && (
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
              )}

              {galSub === 'photos' && (
              <>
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
                  {(draft.gallery || []).slice(0, mediaLimit.gallery).map((photo, idx) => (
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
                {(draft.gallery || []).length > mediaLimit.gallery && (
                  <div className="as-show-more">
                    <span>
                      Showing {mediaLimit.gallery} of {(draft.gallery || []).length}
                    </span>
                    <button type="button" className="as-btn as-btn--ghost" onClick={() => showMoreMedia('gallery')}>
                      Show more
                    </button>
                    <button
                      type="button"
                      className="as-btn as-btn--ghost"
                      onClick={() => setMediaLimit((m) => ({ ...m, gallery: Infinity }))}
                    >
                      Show all
                    </button>
                  </div>
                )}
              </div>
              </>
              )}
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
                      setMediaLimit((m) => ({ ...m, testimonials: Infinity }));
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
                  {(draft.testimonials || []).slice(0, mediaLimit.testimonials).map((item, idx) => (
                    <div className="as-media-card" key={item.id || idx}>
                      <img src={item.src} alt={item.title} />
                      <input
                        className="as-input"
                        placeholder="Title / Learner Name"
                        value={item.title}
                        onChange={(e) =>
                          patchDraft('testimonials', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                          )
                        }
                      />
                      <input
                        className="as-input"
                        placeholder="Category (e.g., Learner Voice)"
                        value={item.category || ''}
                        onChange={(e) =>
                          patchDraft('testimonials', (list) =>
                            list.map((it, i) => (i === idx ? { ...it, category: e.target.value } : it))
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
                {(draft.testimonials || []).length > mediaLimit.testimonials && (
                  <div className="as-show-more">
                    <span>
                      Showing {mediaLimit.testimonials} of {(draft.testimonials || []).length}
                    </span>
                    <button type="button" className="as-btn as-btn--ghost" onClick={() => showMoreMedia('testimonials')}>
                      Show more
                    </button>
                    <button
                      type="button"
                      className="as-btn as-btn--ghost"
                      onClick={() => setMediaLimit((m) => ({ ...m, testimonials: Infinity }))}
                    >
                      Show all
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 8. APPS & OUR WORK PORTALS ==================== */}
          {activeTab === 'apps' && (
            <div className="as-stack">
              <div className="as-subtabs" role="tablist" aria-label="Apps and Portals">
                <button type="button" className={appsSub === 'apps' ? 'is-active' : ''} onClick={() => setAppsSub('apps')}>
                  1. Mobile Apps ({(draft.apps || []).length})
                </button>
                <button type="button" className={appsSub === 'portals' ? 'is-active' : ''} onClick={() => setAppsSub('portals')}>
                  2. Our Work Portals ({(draft.portals || []).length})
                </button>
              </div>

              {appsSub === 'apps' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Mobile Apps Directory ({(draft.apps || []).length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Click Edit on any app to modify its links or artwork, or click + Add App to create a new blank app.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="as-btn as-btn--primary"
                    onClick={() => {
                      const newId = `app-${Date.now()}`;
                      patchDraft('apps', (list) => [
                        {
                          id: newId,
                          sl: Date.now(),
                          name: '',
                          displayName: '',
                          tagline: '',
                          description: '',
                          googlePlayUrl: '',
                          googlePlayBadge: mongoMedia('6b0e51f6bd291c5db1e259ad'),
                          appStoreUrl: '',
                          appStoreBadge: mongoMedia('6b0e51f6bd291c5db1e259b0'),
                          artwork: '',
                        },
                        ...(list || []),
                      ]);
                      setOpenItemKey(`app-${newId}`);
                    }}
                  >
                    + Add App
                  </button>
                </div>
                <div className="as-list">
                  {(draft.apps || []).map((app, idx) => {
                    const itemKey = `app-${app.id || app.sl || idx}`;
                    const isEditing = openItemKey === itemKey;
                    return (
                      <div className={`as-compact-card ${isEditing ? 'is-open' : ''}`} key={app.id || app.sl || idx}>
                        <div className="as-compact-row">
                          <div className="as-compact-row__main">
                            {app.artwork ? (
                              <img src={app.artwork} alt="" className="as-compact-row__thumb" />
                            ) : (
                              <div className="as-compact-row__thumb as-compact-row__thumb--empty">App</div>
                            )}
                            <div className="as-compact-row__info">
                              <strong>{app.name || 'Untitled Mobile App'}</strong>
                              <span>{app.tagline || app.description || 'No tagline added yet'}</span>
                            </div>
                          </div>
                          <div className="as-row-actions">
                            <button
                              type="button"
                              className={`as-btn ${isEditing ? 'as-btn--primary' : 'as-btn--soft'}`}
                              onClick={() => setOpenItemKey(isEditing ? '' : itemKey)}
                            >
                              {isEditing ? 'Done' : 'Edit'}
                            </button>
                            {(draft.apps || []).length > 1 && (
                              <button
                                type="button"
                                className="as-btn as-btn--danger"
                                onClick={() => {
                                  if (isEditing) setOpenItemKey('');
                                  patchDraft('apps', (list) => list.filter((_, i) => i !== idx));
                                }}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing && (
                          <div className="as-compact-editor as-stack-sm">
                            <div className="as-grid2">
                              <label className="as-field">
                                <span>App Name</span>
                                <input
                                  type="text"
                                  placeholder="e.g., Sanskrit From Home"
                                  value={app.name || ''}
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
                                <span>Short Tagline</span>
                                <input
                                  type="text"
                                  placeholder="e.g., Interactive Sanskrit Learning Companion"
                                  value={app.tagline || ''}
                                  onChange={(e) =>
                                    patchDraft('apps', (list) =>
                                      list.map((it, i) => (i === idx ? { ...it, tagline: e.target.value } : it))
                                    )
                                  }
                                />
                              </label>
                              <label className="as-field">
                                <span>Google Play Store URL (Optional)</span>
                                <input
                                  type="text"
                                  placeholder="https://play.google.com/store/apps/details?id=..."
                                  value={app.googlePlayUrl || ''}
                                  onChange={(e) =>
                                    patchDraft('apps', (list) =>
                                      list.map((it, i) => (i === idx ? { ...it, googlePlayUrl: e.target.value } : it))
                                    )
                                  }
                                />
                              </label>
                              <label className="as-field">
                                <span>Apple App Store URL (Optional)</span>
                                <input
                                  type="text"
                                  placeholder="https://apps.apple.com/app/..."
                                  value={app.appStoreUrl || ''}
                                  onChange={(e) =>
                                    patchDraft('apps', (list) =>
                                      list.map((it, i) => (i === idx ? { ...it, appStoreUrl: e.target.value } : it))
                                    )
                                  }
                                />
                              </label>
                            </div>
                            <label className="as-field">
                              <span>App Description</span>
                              <textarea
                                rows={2}
                                placeholder="Briefly describe what learners can do with this app..."
                                value={app.description || ''}
                                onChange={(e) =>
                                  patchDraft('apps', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                                  )
                                }
                              />
                            </label>
                            <ImagePicker
                              label="App Showcase Artwork"
                              value={app.artwork || ''}
                              onChange={(url) =>
                                patchDraft('apps', (list) =>
                                  list.map((it, i) => (i === idx ? { ...it, artwork: url } : it))
                                )
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {appsSub === 'portals' && (
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Our Work Official Portals ({(draft.portals || []).length})</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Click Edit on any portal to update its banner or link, or click + Add Portal for a blank entry.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="as-btn as-btn--primary"
                    onClick={() => {
                      const newId = `p-${Date.now()}`;
                      patchDraft('portals', (list) => [
                        {
                          id: newId,
                          num: String((list || []).length + 1).padStart(2, '0'),
                          tag: '',
                          title: '',
                          urlLabel: '',
                          href: '',
                          image: '',
                          description: '',
                          featured: false,
                        },
                        ...(list || []),
                      ]);
                      setOpenItemKey(`portal-${newId}`);
                    }}
                  >
                    + Add Portal
                  </button>
                </div>
                <div className="as-list">
                  {(draft.portals || []).map((portal, idx) => {
                    const itemKey = `portal-${portal.id || idx}`;
                    const isEditing = openItemKey === itemKey;
                    return (
                      <div className={`as-compact-card ${isEditing ? 'is-open' : ''}`} key={portal.id || idx}>
                        <div className="as-compact-row">
                          <div className="as-compact-row__main">
                            {portal.image ? (
                              <img src={portal.image} alt="" className="as-compact-row__thumb" />
                            ) : (
                              <div className="as-compact-row__thumb as-compact-row__thumb--empty">Web</div>
                            )}
                            <div className="as-compact-row__info">
                              <strong>{portal.title || 'Untitled Portal'}</strong>
                              <span>{portal.href || portal.urlLabel || 'No URL added yet'}</span>
                            </div>
                          </div>
                          <div className="as-row-actions">
                            <button
                              type="button"
                              className={`as-btn ${isEditing ? 'as-btn--primary' : 'as-btn--soft'}`}
                              onClick={() => setOpenItemKey(isEditing ? '' : itemKey)}
                            >
                              {isEditing ? 'Done' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="as-btn as-btn--danger"
                              onClick={() => {
                                if (isEditing) setOpenItemKey('');
                                patchDraft('portals', (list) => list.filter((_, i) => i !== idx));
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="as-compact-editor as-stack-sm">
                            <div className="as-grid2">
                              <label className="as-field">
                                <span>Portal Title</span>
                                <input
                                  type="text"
                                  placeholder="e.g., Sanskrit From Home"
                                  value={portal.title || ''}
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
                                  placeholder="https://sanskritfromhome.org"
                                  value={portal.href || ''}
                                  onChange={(e) =>
                                    patchDraft('portals', (list) =>
                                      list.map((it, i) =>
                                        i === idx
                                          ? {
                                              ...it,
                                              href: e.target.value,
                                              urlLabel: e.target.value.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
                                            }
                                          : it
                                      )
                                    )
                                  }
                                />
                              </label>
                            </div>
                            <label className="as-field">
                              <span>Description</span>
                              <textarea
                                rows={2}
                                placeholder="Short overview of this Vyoma portal..."
                                value={portal.description || ''}
                                onChange={(e) =>
                                  patchDraft('portals', (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                                  )
                                }
                              />
                            </label>
                            <ImagePicker
                              label="Portal Banner Image"
                              value={portal.image || ''}
                              onChange={(url) =>
                                patchDraft('portals', (list) =>
                                  list.map((it, i) => (i === idx ? { ...it, image: url } : it))
                                )
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}
            </div>
          )}

          {/* ==================== 9. TEAM, PATRONS & SUPPORTERS ==================== */}
          {activeTab === 'people' && (
            <div className="as-stack">
              <div className="as-subtabs" role="tablist" aria-label="People groups">
                <button type="button" className={peopleSub === 'foundingMembers' ? 'is-active' : ''} onClick={() => setPeopleSub('foundingMembers')}>
                  1. Founding Members ({(draft.foundingMembers || []).length})
                </button>
                <button type="button" className={peopleSub === 'patrons' ? 'is-active' : ''} onClick={() => setPeopleSub('patrons')}>
                  2. Patrons ({(draft.patrons || []).length})
                </button>
                <button type="button" className={peopleSub === 'supporters' ? 'is-active' : ''} onClick={() => setPeopleSub('supporters')}>
                  3. Supporters ({(draft.supporters || []).length})
                </button>
              </div>

              {[
                { key: 'foundingMembers', title: 'Founding Members of Vyoma USA', hasRole: true },
                { key: 'patrons', title: 'Our Patrons', hasRole: false },
                { key: 'supporters', title: 'Our Supporters', hasRole: false },
              ]
                .filter((grp) => grp.key === peopleSub)
                .map((grp) => (
                <div className="as-card" key={grp.key}>
                  <div className="as-card__head">
                    <div>
                      <h2>
                        {grp.title} ({(draft[grp.key] || []).length})
                      </h2>
                      <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                        Click Edit on any person to update their name or photo, or click + Add Person to add a new blank profile.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="as-btn as-btn--primary"
                      onClick={() => {
                        const newId = `${grp.key}-${Date.now()}`;
                        patchDraft(grp.key, (list) => [
                          {
                            id: newId,
                            name: '',
                            ...(grp.hasRole ? { role: '' } : {}),
                            photo: '',
                          },
                          ...(list || []),
                        ]);
                        setOpenItemKey(`person-${newId}`);
                      }}
                    >
                      + Add Person
                    </button>
                  </div>
                  <div className="as-list">
                    {(draft[grp.key] || []).map((person, idx) => {
                      const itemKey = `person-${person.id || `${grp.key}-${idx}`}`;
                      const isEditing = openItemKey === itemKey;
                      const initials = (person.name || 'N')
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() || '')
                        .join('');
                      return (
                        <div className={`as-compact-card ${isEditing ? 'is-open' : ''}`} key={person.id || idx}>
                          <div className="as-compact-row">
                            <div className="as-compact-row__main">
                              {person.photo ? (
                                <img src={person.photo} alt="" className="as-compact-row__thumb as-compact-row__thumb--round" />
                              ) : (
                                <div className="as-compact-row__thumb as-compact-row__thumb--round as-compact-row__thumb--empty">
                                  {initials || 'NP'}
                                </div>
                              )}
                              <div className="as-compact-row__info">
                                <strong>{person.name || 'New Person (enter name)'}</strong>
                                {!String(person.name || '').trim() && (
                                  <em className="as-warn-note">Hidden on the website until a name is entered</em>
                                )}
                                <span>
                                  {grp.hasRole ? person.role || 'No role set' : person.photo ? 'Photo uploaded' : 'No portrait photo yet'}
                                </span>
                              </div>
                            </div>
                            <div className="as-row-actions">
                              {/* Order here = order on the website (e.g. President first) */}
                              <button
                                type="button"
                                className="as-btn as-btn--ghost as-btn--icon"
                                disabled={idx === 0}
                                aria-label={`Move ${person.name || 'person'} up`}
                                title="Move up"
                                onClick={() =>
                                  patchDraft(grp.key, (list) => {
                                    const next = [...list];
                                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                    return next;
                                  })
                                }
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                className="as-btn as-btn--ghost as-btn--icon"
                                disabled={idx === (draft[grp.key] || []).length - 1}
                                aria-label={`Move ${person.name || 'person'} down`}
                                title="Move down"
                                onClick={() =>
                                  patchDraft(grp.key, (list) => {
                                    const next = [...list];
                                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                    return next;
                                  })
                                }
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                className={`as-btn ${isEditing ? 'as-btn--primary' : 'as-btn--soft'}`}
                                onClick={() => setOpenItemKey(isEditing ? '' : itemKey)}
                              >
                                {isEditing ? 'Done' : 'Edit'}
                              </button>
                              <button
                                type="button"
                                className="as-btn as-btn--danger"
                                onClick={() => {
                                  if (isEditing) setOpenItemKey('');
                                  patchDraft(grp.key, (list) => list.filter((_, i) => i !== idx));
                                }}
                              >
                                Remove
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="as-compact-editor as-stack-sm">
                              <div className="as-grid2">
                                <label className="as-field">
                                  <span>Full Name</span>
                                  <input
                                    type="text"
                                    placeholder="e.g., Dr. Venkatasubramanian P"
                                    value={person.name || ''}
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
                                      placeholder="e.g., President, Treasurer, Secretary"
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
                                value={person.photo || ''}
                                onChange={(url) =>
                                  patchDraft(grp.key, (list) =>
                                    list.map((it, i) => (i === idx ? { ...it, photo: url } : it))
                                  )
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ==================== 10. INBOX (VAULT OTP PROTECTED) ==================== */}
          {activeTab === 'inbox' && (
            !vaultUnlocked ? (
              <div className="as-card" style={{ border: '2px solid #DC2626', background: '#FFF5F5' }}>
                <div className="as-card__head">
                  <div>
                    <span
                      className="as-pill"
                      style={{ background: '#FEE2E2', color: '#991B1B', fontWeight: 700, marginBottom: '0.45rem', display: 'inline-block' }}
                    >
                      RESTRICTED ACCESS · SECONDARY OTP REQUIRED
                    </span>
                    <h2 style={{ color: '#991B1B', margin: '0.15rem 0 0' }}>
                      Inbox &amp; Receipts Vault Locked
                    </h2>
                    <p style={{ margin: '0.35rem 0 0', color: '#7F1D1D', fontSize: '0.88rem', lineHeight: 1.5 }}>
                      Accessing <strong>Inbox &amp; Receipts</strong> or <strong>Donations &amp; Invoices</strong> requires
                      a separate 6-digit Security OTP. Clicking below sends a <strong>RED Security Alert email</strong> to{' '}
                      <strong>{vaultMasked}</strong> immediately alerting that someone tried to access these records.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleVaultPasswordUnlock}
                  style={{ display: 'grid', gap: '0.65rem', marginTop: '0.95rem', maxWidth: '460px' }}
                  autoComplete="off"
                >
                  <input
                    type="email"
                    className="as-input"
                    placeholder="Enter admin email"
                    autoComplete="off"
                    value={vaultEmail}
                    onChange={(e) => setVaultEmail(e.target.value)}
                  />
                  <input
                    type="password"
                    className="as-input"
                    placeholder="Enter admin password"
                    autoComplete="new-password"
                    value={vaultPassword}
                    onChange={(e) => setVaultPassword(e.target.value)}
                  />
                  <div className="as-inline-btns">
                    <button type="submit" className="as-btn as-btn--primary" disabled={vaultBusy}>
                      {vaultBusy ? 'Unlocking…' : 'Unlock Inbox & Receipts'}
                    </button>
                    <button
                      type="button"
                      className="as-btn as-btn--danger"
                      disabled={vaultBusy}
                      onClick={async () => {
                        setVaultBusy(true);
                        setVaultMsg('');
                        try {
                          const res = await cmsApi.requestVaultOtp('Inbox & Receipts');
                          setVaultOtpSent(true);
                          setVaultOtp('');
                          if (res?.maskedInbox) setVaultMasked(res.maskedInbox);
                          setVaultMsg(res?.message || `Red Security Alert & 6-digit OTP sent to ${vaultMasked}.`);
                        } catch (err) {
                          setVaultMsg(err?.message || 'Could not send Security Alert OTP.');
                        } finally {
                          setVaultBusy(false);
                        }
                      }}
                    >
                      {vaultBusy ? 'Sending OTP…' : vaultOtpSent ? 'Resend OTP' : 'Or Unlock with Email OTP'}
                    </button>
                  </div>
                </form>

                {vaultOtpSent && (
                  <div className="as-inline-add" style={{ marginTop: '0.9rem' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="as-input"
                      placeholder={`Enter 6-digit OTP from the red alert email (${vaultMasked})`}
                      value={vaultOtp}
                      onChange={(e) => setVaultOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <button
                      type="button"
                      className="as-btn as-btn--primary"
                      disabled={vaultBusy || vaultOtp.length !== 6}
                      onClick={async () => {
                        setVaultBusy(true);
                        setVaultMsg('');
                        try {
                          const res = await cmsApi.verifyVaultOtp(vaultOtp);
                          if (res?.vaultToken) {
                            setVaultToken(res.vaultToken);
                            setVaultUnlocked(true);
                            setVaultOtp('');
                            setVaultOtpSent(false);
                            setVaultMsg('');
                            flash('Vault unlocked for 30 minutes!');
                          }
                        } catch (err) {
                          setVaultMsg(err?.message || 'Incorrect or expired 6-digit OTP.');
                        } finally {
                          setVaultBusy(false);
                        }
                      }}
                    >
                      {vaultBusy ? 'Verifying…' : 'Verify OTP & Unlock'}
                    </button>
                  </div>
                )}

                {vaultMsg && (
                  <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem', fontWeight: 700, color: '#B91C1C' }}>
                    {vaultMsg}
                  </p>
                )}
              </div>
            ) : (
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
                    <button type="button" className="as-btn as-btn--danger" onClick={lockVault}>
                      Lock Vault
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
            )
          )}

          {/* ==================== 11. SECURITY & BACKUP ==================== */}
          {activeTab === 'security' && (
            <div className="as-stack">
              {/* Card 1: Set / Change Admin Login Password (OTP Verified + Show/Hide Eye Toggle) */}
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Admin Login Password (Direct Email + Password Sign-In)</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Set or update your Admin password here (verified with a 6-digit Security OTP sent to{' '}
                      <strong>{secProfile.maskedEmail}</strong>). Once set, you can sign in directly with Email + Password
                      (no OTP needed at login) or with Email + OTP.
                    </p>
                  </div>
                  <span className={`as-mode-tag${secProfile.passwordLoginEnabled ? ' is-live' : ''}`}>
                    {secProfile.passwordLoginEnabled ? '● Password Login Enabled' : '○ Not Set Yet (OTP-Only)'}
                  </span>
                </div>

                <div className="as-grid-2" style={{ marginBottom: '0.85rem' }}>
                  <label className="as-field">
                    <span>New Admin Password (min 10 chars: A-Z, a-z, 0-9)</span>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type={showPwdNew ? 'text' : 'password'}
                        className="as-input"
                        style={{ width: '100%', paddingRight: '2.75rem' }}
                        placeholder="Enter a strong password"
                        value={pwdNew}
                        onChange={(e) => setPwdNew(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwdNew((v) => !v)}
                        aria-label={showPwdNew ? 'Hide password' : 'Show password'}
                        title={showPwdNew ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: 8,
                          background: 'transparent',
                          border: 'none',
                          color: '#4a6b8a',
                          cursor: 'pointer',
                          padding: 6,
                          display: 'inline-flex',
                        }}
                      >
                        <EyeIcon visible={showPwdNew} />
                      </button>
                    </div>
                  </label>

                  <label className="as-field">
                    <span>Confirm New Password</span>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <input
                        type={showPwdConfirm ? 'text' : 'password'}
                        className="as-input"
                        style={{ width: '100%', paddingRight: '2.75rem' }}
                        placeholder="Re-enter password"
                        value={pwdConfirm}
                        onChange={(e) => setPwdConfirm(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwdConfirm((v) => !v)}
                        aria-label={showPwdConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        title={showPwdConfirm ? 'Hide confirm password' : 'Show confirm password'}
                        style={{
                          position: 'absolute',
                          right: 8,
                          background: 'transparent',
                          border: 'none',
                          color: '#4a6b8a',
                          cursor: 'pointer',
                          padding: 6,
                          display: 'inline-flex',
                        }}
                      >
                        <EyeIcon visible={showPwdConfirm} />
                      </button>
                    </div>
                  </label>
                </div>

                {pwdOtpSent && (
                  <div className="as-inline-add" style={{ marginBottom: '0.85rem' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className="as-input"
                      placeholder="Enter 6-digit Security OTP from your primary email"
                      value={pwdOtp}
                      onChange={(e) => setPwdOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    <button
                      type="button"
                      className="as-btn as-btn--primary"
                      disabled={pwdBusy || pwdOtp.length !== 6}
                      onClick={async () => {
                        if (pwdNew !== pwdConfirm) {
                          setPwdMsg('Passwords do not match.');
                          return;
                        }
                        setPwdBusy(true);
                        setPwdMsg('');
                        try {
                          const res = await cmsApi.setAdminPasswordWithOtp(pwdNew, pwdOtp);
                          if (res?.token) setAuthToken(res.token);
                          setSecProfile((p) => ({ ...p, passwordLoginEnabled: true }));
                          setPwdNew('');
                          setPwdConfirm('');
                          setPwdOtp('');
                          setPwdOtpSent(false);
                          setPwdMsg(res?.message || 'Admin password updated successfully!');
                          flash('Admin password saved! All other sessions signed out.');
                        } catch (err) {
                          setPwdMsg(err?.message || 'Failed to save password.');
                        } finally {
                          setPwdBusy(false);
                        }
                      }}
                    >
                      {pwdBusy ? 'Saving…' : 'Verify OTP & Save Password'}
                    </button>
                  </div>
                )}

                <div className="as-inline-btns">
                  <button
                    type="button"
                    className="as-btn as-btn--soft"
                    disabled={pwdBusy}
                    onClick={async () => {
                      if (pwdNew.length < 10 || !/[A-Z]/.test(pwdNew) || !/[a-z]/.test(pwdNew) || !/[0-9]/.test(pwdNew)) {
                        setPwdMsg('Password must be at least 10 characters with uppercase, lowercase, and a number.');
                        return;
                      }
                      if (pwdNew !== pwdConfirm) {
                        setPwdMsg('Passwords do not match.');
                        return;
                      }
                      setPwdBusy(true);
                      setPwdMsg('');
                      try {
                        const res = await cmsApi.requestSecurityOtp('change-password');
                        setPwdOtpSent(true);
                        setPwdOtp('');
                        setPwdMsg(res?.message || `6-digit Security OTP sent to ${secProfile.maskedEmail}.`);
                      } catch (err) {
                        setPwdMsg(err?.message || 'Could not send Security OTP.');
                      } finally {
                        setPwdBusy(false);
                      }
                    }}
                  >
                    {pwdBusy ? 'Sending OTP…' : pwdOtpSent ? 'Resend 6-Digit Security OTP' : 'Send 6-Digit Security OTP'}
                  </button>
                </div>

                {pwdMsg && (
                  <p style={{ margin: '0.75rem 0 0', fontSize: '0.85rem', fontWeight: 700, color: '#0756A6' }}>
                    {pwdMsg}
                  </p>
                )}
              </div>

              {/* Card 2: OTP-Protected View Saved Admin Password Vault */}
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>View Saved Admin Password (OTP Verification Required)</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Your password is stored encrypted (AES-256-GCM). To view the current saved password, verify a fresh{' '}
                      <strong>6-digit OTP sent to {secProfile.maskedEmail}</strong>.
                    </p>
                  </div>
                  <span className="as-mode-tag is-live">● OTP Protected</span>
                </div>

                {revealedPassword ? (
                  <div
                    className="as-compact-card"
                    style={{ background: '#F5FAFF', borderColor: 'rgba(7,86,166,0.28)', marginBottom: '0.5rem' }}
                  >
                    <div className="as-compact-row">
                      <div className="as-compact-row__info">
                        <span style={{ fontSize: '0.78rem', color: '#4a6b8a' }}>
                          Current Admin Password (auto-hides in 60s)
                        </span>
                        <strong style={{ fontFamily: 'monospace', fontSize: '1.08rem', letterSpacing: '0.04em' }}>
                          {revealedPassword}
                        </strong>
                      </div>
                      <div className="as-row-actions">
                        <button
                          type="button"
                          className="as-btn as-btn--soft"
                          onClick={() => {
                            if (navigator.clipboard) navigator.clipboard.writeText(revealedPassword).catch(() => {});
                            flash('Password copied to clipboard.');
                          }}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="as-btn as-btn--ghost"
                          onClick={() => {
                            setRevealedPassword('');
                            setRevealMsg('Password hidden.');
                          }}
                        >
                          Hide Password
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="as-inline-btns" style={{ marginBottom: revealOtpSent ? '0.85rem' : 0 }}>
                      <button
                        type="button"
                        className="as-btn as-btn--soft"
                        disabled={revealBusy}
                        onClick={async () => {
                          setRevealBusy(true);
                          setRevealMsg('');
                          try {
                            const res = await cmsApi.requestSecurityOtp('view-password');
                            setRevealOtpSent(true);
                            setRevealOtp('');
                            setRevealMsg(res?.message || `6-digit Security OTP sent to ${secProfile.maskedEmail}.`);
                          } catch (err) {
                            setRevealMsg(err?.message || 'Could not send OTP.');
                          } finally {
                            setRevealBusy(false);
                          }
                        }}
                      >
                        {revealBusy
                          ? 'Sending OTP…'
                          : revealOtpSent
                            ? 'Resend 6-Digit OTP'
                            : 'Send 6-Digit OTP to View Password'}
                      </button>
                    </div>

                    {revealOtpSent && (
                      <div className="as-inline-add" style={{ marginBottom: '0.5rem' }}>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className="as-input"
                          placeholder={`Enter 6-digit OTP sent to ${secProfile.maskedEmail}`}
                          value={revealOtp}
                          onChange={(e) => setRevealOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        />
                        <button
                          type="button"
                          className="as-btn as-btn--primary"
                          disabled={revealBusy || revealOtp.length !== 6}
                          onClick={async () => {
                            setRevealBusy(true);
                            setRevealMsg('');
                            try {
                              const res = await cmsApi.revealAdminPasswordWithOtp(revealOtp);
                              if (res?.password) {
                                setRevealedPassword(res.password);
                                setRevealOtp('');
                                setRevealOtpSent(false);
                                setRevealMsg('OTP verified! Password revealed below (auto-hides in 60 seconds).');
                                setTimeout(() => setRevealedPassword(''), 60000);
                              }
                            } catch (err) {
                              setRevealMsg(err?.message || 'Incorrect or expired OTP.');
                            } finally {
                              setRevealBusy(false);
                            }
                          }}
                        >
                          {revealBusy ? 'Verifying…' : 'Verify OTP & View Password'}
                        </button>
                      </div>
                    )}
                  </>
                )}

                {revealMsg && (
                  <p style={{ margin: '0.6rem 0 0', fontSize: '0.85rem', fontWeight: 700, color: '#0756A6' }}>
                    {revealMsg}
                  </p>
                )}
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

          {/* ==================== VISITORS ANALYTICS & SPAM BLOCKER ==================== */}
          {activeTab === 'analytics' && (
            <div className="as-stack">
              <div className="as-card">
                <div className="as-card__head">
                  <div>
                    <h2>Exact Website Visitors (Bots &amp; Crawlers Filtered Out)</h2>
                    <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                      Real-time visitor counter stored in MongoDB Atlas. Automated bots and Admin Studio visits are excluded.
                    </p>
                  </div>
                  <button type="button" className="as-btn as-btn--soft" onClick={loadAnalytics} disabled={loadingAnalytics}>
                    {loadingAnalytics ? 'Refreshing…' : 'Refresh Stats'}
                  </button>
                </div>

                <div className="as-kpis">
                  <div className="as-kpi">
                    <strong>{(analyticsData?.uniqueVisitors ?? 0).toLocaleString('en-US')}</strong>
                    <span>Exact Unique Visitors</span>
                  </div>
                  <div className="as-kpi">
                    <strong>{(analyticsData?.totalPageViews ?? 0).toLocaleString('en-US')}</strong>
                    <span>Total Page Views</span>
                  </div>
                  <div className="as-kpi">
                    <strong>
                      {(analyticsData?.todayUnique ?? 0).toLocaleString('en-US')} / {(analyticsData?.todayViews ?? 0).toLocaleString('en-US')}
                    </strong>
                    <span>Today (Unique / Views)</span>
                  </div>
                  <div className="as-kpi">
                    <strong style={{ color: '#b91c1c' }}>{(spamData?.blockedSpamCount ?? 0).toLocaleString('en-US')}</strong>
                    <span>Spam Attempts Blocked</span>
                  </div>
                </div>
              </div>

              <div className="as-grid2">
                <div className="as-card">
                  <h2>Last 7 Days Traffic</h2>
                  <div className="as-stack-sm" style={{ marginTop: '0.6rem' }}>
                    {(() => {
                      const days = analyticsData?.last7Days || [];
                      const maxV = Math.max(1, ...days.map((d) => d.views || 0));
                      return days.map((d) => (
                        <div key={d.date} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 84px', alignItems: 'center', gap: '0.65rem', fontSize: '0.82rem' }}>
                          <span style={{ color: '#355474', fontWeight: 700 }}>{d.date.slice(5)}</span>
                          <div style={{ height: '10px', borderRadius: '999px', background: '#E8F3FC', overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${Math.round(((d.views || 0) / maxV) * 100)}%`,
                                background: 'linear-gradient(90deg, #0756A6, #2389D1)',
                                borderRadius: '999px',
                              }}
                            />
                          </div>
                          <span style={{ textAlign: 'right', color: '#0756A6', fontWeight: 700 }}>
                            {d.views} ({d.unique} u)
                          </span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div className="as-card">
                  <h2>Most Visited Pages</h2>
                  {(analyticsData?.topPages || []).length === 0 ? (
                    <p className="as-empty">No visits recorded yet. Open public pages to see live counts appear here.</p>
                  ) : (
                    <div className="as-list">
                      {(analyticsData?.topPages || []).map((p) => (
                        <div className="as-compact-row" key={p.path} style={{ border: '1px solid rgba(7,86,166,0.12)', borderRadius: '10px' }}>
                          <strong style={{ color: '#0756A6', fontSize: '0.88rem' }}>{p.path}</strong>
                          <span className="as-pill">
                            {p.views} views · {p.unique} unique
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="as-card">
                <h2>Spam Blocker &amp; IP Blocklist</h2>
                <p className="as-muted" style={{ margin: '0 0 0.85rem', fontSize: '0.84rem' }}>
                  Active Protection: Honeypot bot trap, 1.5s human speed check, per-IP rate limiting (4/15min), link/keyword spam filter, and manual IP ban list.
                </p>

                <div className="as-grid3" style={{ marginBottom: '0.9rem' }}>
                  <input
                    className="as-input"
                    placeholder="IP address to block (e.g., 203.0.113.45)"
                    value={blockIpForm.ip}
                    onChange={(e) => setBlockIpForm((f) => ({ ...f, ip: e.target.value }))}
                  />
                  <input
                    className="as-input"
                    placeholder="Reason (e.g., Repeated spam form submissions)"
                    value={blockIpForm.reason}
                    onChange={(e) => setBlockIpForm((f) => ({ ...f, reason: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="as-btn as-btn--danger"
                    onClick={async () => {
                      if (!blockIpForm.ip.trim()) return;
                      try {
                        await cmsApi.blockIp(blockIpForm.ip.trim(), blockIpForm.reason.trim() || 'Blocked by Admin');
                        setBlockIpForm({ ip: '', reason: '' });
                        loadAnalytics();
                        flash(`Blocked IP ${blockIpForm.ip.trim()}.`);
                      } catch (err) {
                        flash(err?.message || 'Failed to block IP.');
                      }
                    }}
                  >
                    + Block Spammer IP
                  </button>
                </div>

                <h3 style={{ fontSize: '0.94rem', color: '#0756A6', margin: '0.75rem 0 0.45rem' }}>
                  Blocked IPs ({(spamData?.blockedIps || []).length})
                </h3>
                {(spamData?.blockedIps || []).length === 0 ? (
                  <p className="as-empty">No IPs manually blocked yet.</p>
                ) : (
                  <div className="as-list">
                    {(spamData?.blockedIps || []).map((b) => (
                      <div className="as-compact-card" key={b._id || b.ip}>
                        <div className="as-compact-row">
                          <div className="as-compact-row__info">
                            <strong>{b.ip}</strong>
                            <span>
                              {b.reason} · {b.hits || 0} blocked attempts
                            </span>
                          </div>
                          <button
                            type="button"
                            className="as-btn as-btn--soft"
                            onClick={async () => {
                              await cmsApi.unblockIp(b._id || b.ip);
                              loadAnalytics();
                              flash(`Unblocked IP ${b.ip}.`);
                            }}
                          >
                            Unblock
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <h3 style={{ fontSize: '0.94rem', color: '#0756A6', margin: '1.1rem 0 0.45rem' }}>
                  Recent Blocked Spam Attempts ({(spamData?.recentSpamLogs || []).length})
                </h3>
                {(spamData?.recentSpamLogs || []).length === 0 ? (
                  <p className="as-empty">Zero spam attempts detected so far — your forms are protected.</p>
                ) : (
                  <div className="as-list">
                    {(spamData?.recentSpamLogs || []).map((log) => (
                      <div className="as-compact-card" key={log._id || `${log.ip}-${log.createdAt}`}>
                        <div className="as-compact-row">
                          <div className="as-compact-row__info">
                            <strong>
                              {log.ip || 'Unknown IP'} — {log.reason}
                            </strong>
                            <span>
                              {log.payloadPreview || log.path} · {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                            </span>
                          </div>
                          {log.ip && log.ip !== 'unknown' && (
                            <button
                              type="button"
                              className="as-btn as-btn--danger"
                              onClick={async () => {
                                await cmsApi.blockIp(log.ip, log.reason || 'Spam attempt');
                                loadAnalytics();
                                flash(`Blocked IP ${log.ip}.`);
                              }}
                            >
                              Block IP
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== APPEARANCE (THEME COLOURS & FONTS) + SEO & GEO ==================== */}
          {activeTab === 'appearance' && (
            <div className="as-stack">
              <div className="as-subtabs" role="tablist" aria-label="Appearance and SEO">
                <button type="button" className={appearSub === 'theme' ? 'is-active' : ''} onClick={() => setAppearSub('theme')}>
                  1. Main Colour &amp; Font
                </button>
                <button type="button" className={appearSub === 'seo' ? 'is-active' : ''} onClick={() => setAppearSub('seo')}>
                  2. SEO &amp; GEO Config
                </button>
              </div>

              {appearSub === 'theme' && (
                <div className="as-card">
                  <div className="as-card__head">
                    <div>
                      <h2>Website Brand Colour &amp; Typography</h2>
                      <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                        Change only the main brand colour and font across the public website. Click Save &amp; Publish to go live.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="as-btn as-btn--soft"
                      onClick={() => patchDraft('theme', () => ({ ...DEFAULT_THEME }))}
                    >
                      Reset to Official Vyoma Blue
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '1rem' }}>
                    {[
                      { label: 'Vyoma Official Blue', primary: '#0756A6', accent: '#2389D1' },
                      { label: 'Royal Indigo', primary: '#1E3A8A', accent: '#3B82F6' },
                      { label: 'Deep Emerald', primary: '#065F46', accent: '#10B981' },
                      { label: 'Heritage Maroon', primary: '#7F1D1D', accent: '#DC2626' },
                      { label: 'Classic Slate', primary: '#1E293B', accent: '#0284C7' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="as-btn as-btn--soft"
                        onClick={() =>
                          patchDraft('theme', (t) => ({
                            ...t,
                            primaryColor: preset.primary,
                            accentColor: preset.accent,
                          }))
                        }
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                      >
                        <span
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '999px',
                            background: preset.primary,
                            border: '2px solid #fff',
                            boxShadow: '0 0 0 1px rgba(0,0,0,0.18)',
                          }}
                        />
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="as-grid3">
                    <label className="as-field">
                      <span>Main Brand Colour</span>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input
                          type="color"
                          value={draft.theme?.primaryColor || DEFAULT_THEME.primaryColor}
                          onChange={(e) => patchDraft('theme', (t) => ({ ...t, primaryColor: e.target.value }))}
                          style={{ width: '48px', height: '40px', padding: '2px', borderRadius: '8px', cursor: 'pointer' }}
                        />
                        <input
                          type="text"
                          value={draft.theme?.primaryColor || DEFAULT_THEME.primaryColor}
                          onChange={(e) => patchDraft('theme', (t) => ({ ...t, primaryColor: e.target.value }))}
                        />
                      </div>
                    </label>

                    <label className="as-field">
                      <span>Secondary Accent Colour</span>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input
                          type="color"
                          value={draft.theme?.accentColor || DEFAULT_THEME.accentColor}
                          onChange={(e) => patchDraft('theme', (t) => ({ ...t, accentColor: e.target.value }))}
                          style={{ width: '48px', height: '40px', padding: '2px', borderRadius: '8px', cursor: 'pointer' }}
                        />
                        <input
                          type="text"
                          value={draft.theme?.accentColor || DEFAULT_THEME.accentColor}
                          onChange={(e) => patchDraft('theme', (t) => ({ ...t, accentColor: e.target.value }))}
                        />
                      </div>
                    </label>

                    <label className="as-field">
                      <span>Site-Wide Font Family</span>
                      <select
                        className="as-input"
                        value={draft.theme?.fontFamily || DEFAULT_THEME.fontFamily}
                        onChange={(e) => patchDraft('theme', (t) => ({ ...t, fontFamily: e.target.value }))}
                      >
                        {THEME_FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div
                    style={{
                      marginTop: '1rem',
                      padding: '1.1rem 1.25rem',
                      borderRadius: '14px',
                      border: `1px solid ${draft.theme?.primaryColor || '#0756A6'}33`,
                      background: `linear-gradient(135deg, ${draft.theme?.primaryColor || '#0756A6'} 0%, ${draft.theme?.accentColor || '#2389D1'} 100%)`,
                      color: '#FFFFFF',
                    }}
                  >
                    <small style={{ opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: '0.72rem' }}>
                      Live Brand Preview · {draft.theme?.fontFamily || 'Shobhika'}
                    </small>
                    <h3 style={{ margin: '0.35rem 0 0.25rem', color: '#FFFFFF', fontSize: '1.35rem' }}>
                      Vyoma Sanskrit E-Learning Inc.
                    </h3>
                    <p style={{ margin: 0, opacity: 0.92, fontSize: '0.9rem' }}>
                      संस्कृतम् · संस्कृतिः · संस्कारः — Preserving Sanskrit heritage for every generation.
                    </p>
                  </div>
                </div>
              )}

              {appearSub === 'seo' && (
                <div className="as-card">
                  <div className="as-card__head">
                    <div>
                      <h2>SEO &amp; GEO (Google + AI Search Optimization)</h2>
                      <p className="as-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
                        Powers Google Search meta tags, Open Graph social previews, Schema.org JSON-LD, and AI assistants (ChatGPT, Perplexity, Gemini).
                      </p>
                    </div>
                    <div className="as-row-actions">
                      <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft">
                        robots.txt
                      </a>
                      <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft">
                        sitemap.xml
                      </a>
                      <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="as-btn as-btn--soft">
                        llms.txt (GEO)
                      </a>
                    </div>
                  </div>

                  <div className="as-stack-sm">
                    <label className="as-field">
                      <span>Default Site Title (Google Search Headline)</span>
                      <input
                        type="text"
                        value={draft.seo?.siteTitle || ''}
                        onChange={(e) => patchDraft('seo', (s) => ({ ...s, siteTitle: e.target.value }))}
                      />
                    </label>
                    <label className="as-field">
                      <span>Default Meta Description (140–160 characters ideal)</span>
                      <textarea
                        rows={2}
                        value={draft.seo?.metaDescription || ''}
                        onChange={(e) => patchDraft('seo', (s) => ({ ...s, metaDescription: e.target.value }))}
                      />
                    </label>
                    <label className="as-field">
                      <span>SEO Keywords (comma-separated)</span>
                      <input
                        type="text"
                        value={draft.seo?.keywords || ''}
                        onChange={(e) => patchDraft('seo', (s) => ({ ...s, keywords: e.target.value }))}
                      />
                    </label>
                    <div className="as-grid2">
                      <label className="as-field">
                        <span>GEO Region Code (e.g., US-MI)</span>
                        <input
                          type="text"
                          value={draft.seo?.geoRegion || ''}
                          onChange={(e) => patchDraft('seo', (s) => ({ ...s, geoRegion: e.target.value }))}
                        />
                      </label>
                      <label className="as-field">
                        <span>GEO Place Name (e.g., Ferndale, Michigan, USA)</span>
                        <input
                          type="text"
                          value={draft.seo?.geoPlace || ''}
                          onChange={(e) => patchDraft('seo', (s) => ({ ...s, geoPlace: e.target.value }))}
                        />
                      </label>
                    </div>
                    <label className="as-field">
                      <span>GEO / AI Authoritative Summary (used in Schema.org JSON-LD)</span>
                      <textarea
                        rows={3}
                        value={draft.seo?.geoSummary || ''}
                        onChange={(e) => patchDraft('seo', (s) => ({ ...s, geoSummary: e.target.value }))}
                      />
                    </label>
                    <ImagePicker
                      label="Social Share Image (Open Graph / WhatsApp / LinkedIn Preview)"
                      value={draft.seo?.ogImage || ''}
                      onChange={(url) => patchDraft('seo', (s) => ({ ...s, ogImage: url }))}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
