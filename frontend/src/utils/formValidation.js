/**
 * Site-wide inline form validation for Vyoma USA.
 *
 * Replaces the browser's one-field-at-a-time "Please fill out this field." tooltip with
 * inline messages: on submit, EVERY invalid mandatory field is highlighted in red with its
 * own message underneath, the first one is focused, and screen readers hear a summary.
 *
 * - Works automatically for every <form> on the site (installFormValidation() in index.js).
 * - Uses native constraints: required, type="email", min / max, minLength, pattern.
 * - Custom (non-input) mandatory items: put data-vy-required on the field wrapper and
 *   data-vy-filled="true|false" to say whether it is complete (e.g. an upload area).
 * - Optional overrides: data-vy-label="Field name", data-vy-message="Custom message".
 * - Opt a form out with data-vy-novalidate.
 * - For a "form" without a <form> tag, call validateFields(containerElement) yourself.
 *
 * Only data-* / aria-* attributes React never manages are touched on React elements, and the
 * message itself is drawn with CSS (::after), so no DOM nodes are inserted into React's tree.
 */

const WRAPPER_SELECTOR = 'label, [data-vy-field], .vy-zf-field, .vy-pp-field, .as-field';
const CONTROL_SELECTOR = 'input, select, textarea';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let installed = false;
let errorHost = null;
let liveRegion = null;
let idCounter = 0;
const errorIds = new WeakMap();
const attemptedForms = new WeakSet();
const pendingForms = new Set();

/* ---------- helpers ---------- */

function ensureHosts() {
  if (errorHost && document.body.contains(errorHost)) return;
  errorHost = document.createElement('div');
  errorHost.id = 'vy-form-errors';
  errorHost.className = 'vy-sr-only';
  document.body.appendChild(errorHost);

  liveRegion = document.createElement('div');
  liveRegion.className = 'vy-sr-only';
  liveRegion.setAttribute('role', 'alert');
  liveRegion.setAttribute('aria-live', 'assertive');
  document.body.appendChild(liveRegion);
}

function isTextLike(el) {
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  return ['text', 'email', 'tel', 'url', 'search', 'password', ''].includes((el.getAttribute('type') || '').toLowerCase());
}

function getWrapper(el) {
  return el.closest(WRAPPER_SELECTOR) || el.parentElement;
}

function cleanLabel(text) {
  return String(text || '')
    .replace(/\*/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getLabel(el, wrapper) {
  const explicit = el?.getAttribute?.('data-vy-label') || wrapper?.getAttribute?.('data-vy-label');
  if (explicit) return explicit;
  if (el?.id) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (forLabel) return cleanLabel(forLabel.textContent);
  }
  const span = wrapper?.querySelector?.(':scope > span');
  if (span && cleanLabel(span.textContent)) return cleanLabel(span.textContent);
  const aria = el?.getAttribute?.('aria-label');
  if (aria) return cleanLabel(aria);
  return 'This field';
}

function formatNumber(n) {
  const num = Number(n);
  return Number.isFinite(num) ? num.toLocaleString('en-US') : n;
}

/** Returns an error message for a control, or '' when it is valid. */
function messageFor(el, wrapper) {
  const custom = el.getAttribute('data-vy-message');
  const label = getLabel(el, wrapper);
  const type = (el.getAttribute('type') || '').toLowerCase();
  const value = el.value || '';
  const required = el.required;

  // Treat whitespace-only answers in required text fields as empty.
  const empty = isTextLike(el) ? value.trim() === '' : el.validity.valueMissing;

  if (required && (empty || el.validity.valueMissing)) {
    if (custom) return custom;
    if (type === 'file') return `Please upload the required file for ${label}.`;
    if (type === 'checkbox') return 'Please tick this box to continue.';
    if (type === 'radio') return `Please choose an option for ${label}.`;
    if (el.tagName === 'SELECT') return `Please choose ${label}.`;
    if (type === 'date') return `${label} is required. Please pick a date.`;
    return `${label} is required.`;
  }

  if (el.validity.badInput) return `Please enter a valid number for ${label}.`;
  if (!value) return ''; // optional and empty → fine

  if (type === 'email' && (el.validity.typeMismatch || !EMAIL_RE.test(value.trim()))) {
    return 'Please enter a valid email address (e.g., name@example.com).';
  }
  if (el.validity.typeMismatch) return `Please enter a valid ${label}.`;
  if (el.validity.rangeUnderflow) return `${label} must be at least ${formatNumber(el.min)}.`;
  if (el.validity.rangeOverflow) return `${label} must be no more than ${formatNumber(el.max)}.`;
  if (el.validity.stepMismatch) return `Please enter a valid value for ${label}.`;
  if (el.validity.tooShort) return `${label} must be at least ${el.minLength} characters.`;
  if (el.validity.tooLong) return `${label} must be at most ${el.maxLength} characters.`;
  if (el.validity.patternMismatch) return el.title || custom || `Please match the requested format for ${label}.`;
  if (el.validity.customError) return el.validationMessage;
  return '';
}

function shouldCheck(el) {
  if (!el.willValidate) return false; // disabled, readonly, type=hidden, buttons
  if (el.getAttribute('aria-hidden') === 'true') return false; // honeypots
  return true;
}

function describe(target, msg) {
  if (!target) return;
  ensureHosts();
  let id = errorIds.get(target);
  if (!id) {
    idCounter += 1;
    id = `vy-field-error-${idCounter}`;
    errorIds.set(target, id);
  }
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement('span');
    node.id = id;
    errorHost.appendChild(node);
  }
  node.textContent = msg;
  const tokens = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  if (!tokens.includes(id)) target.setAttribute('aria-describedby', [...tokens, id].join(' '));
}

function undescribe(target) {
  if (!target) return;
  const id = errorIds.get(target);
  if (!id) return;
  document.getElementById(id)?.remove();
  const tokens = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter((t) => t && t !== id);
  if (tokens.length) target.setAttribute('aria-describedby', tokens.join(' '));
  else target.removeAttribute('aria-describedby');
}

function focusTargetFor(wrapper) {
  return wrapper.querySelector(
    'input:not([type="hidden"]):not([hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
  );
}

function showError(wrapper, control, msg) {
  if (!wrapper) return;
  wrapper.setAttribute('data-vy-invalid', '');
  wrapper.setAttribute('data-vy-error', msg);
  const target = control && !control.hidden ? control : focusTargetFor(wrapper);
  if (target) {
    target.setAttribute('aria-invalid', 'true');
    describe(target, msg);
  }
}

function clearError(wrapper, control) {
  if (!wrapper) return;
  wrapper.removeAttribute('data-vy-invalid');
  wrapper.removeAttribute('data-vy-error');
  const targets = new Set([control, focusTargetFor(wrapper)]);
  wrapper.querySelectorAll('[aria-invalid="true"]').forEach((n) => targets.add(n));
  targets.forEach((t) => {
    if (!t) return;
    t.removeAttribute('aria-invalid');
    undescribe(t);
  });
}

/** Validate one control and update its highlight. Returns true when valid. */
function checkControl(el, { showEmpty = true } = {}) {
  const wrapper = getWrapper(el);
  const msg = messageFor(el, wrapper);
  if (!msg) {
    clearError(wrapper, el);
    return true;
  }
  const isEmpty = isTextLike(el) ? !el.value.trim() : el.validity.valueMissing;
  if (isEmpty && !showEmpty) return false;
  showError(wrapper, el, msg);
  return false;
}

function checkCustom(wrapper) {
  const filled = wrapper.getAttribute('data-vy-filled') === 'true';
  if (filled) {
    clearError(wrapper);
    return true;
  }
  const label = getLabel(null, wrapper);
  showError(wrapper, null, wrapper.getAttribute('data-vy-message') || `${label} is required.`);
  return false;
}

/* ---------- public API ---------- */

/**
 * Validate every mandatory field inside a form or any container element.
 * Highlights all invalid fields, focuses the first, announces a summary.
 * Returns true when everything is valid.
 */
export function validateFields(container, { focus = true } = {}) {
  if (!container) return true;
  if (container instanceof HTMLFormElement) attemptedForms.add(container);
  else container.setAttribute('data-vy-attempted', '');

  const invalid = [];
  const seenWrappers = new Set();

  container.querySelectorAll(CONTROL_SELECTOR).forEach((el) => {
    if (!shouldCheck(el)) return;
    const wrapper = getWrapper(el);
    // One message per wrapper (e.g. a group with several inputs): first invalid wins.
    if (seenWrappers.has(wrapper) && wrapper?.hasAttribute('data-vy-invalid')) return;
    if (!checkControl(el)) {
      seenWrappers.add(wrapper);
      invalid.push(wrapper);
    }
  });

  container.querySelectorAll('[data-vy-required]').forEach((wrapper) => {
    if (!checkCustom(wrapper)) invalid.push(wrapper);
  });

  if (!invalid.length) return true;

  // Sort in document order so focus goes to the top-most problem.
  invalid.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  if (focus) {
    const first = invalid[0];
    const target = first.querySelector('[aria-invalid="true"]') || focusTargetFor(first);
    try {
      target?.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
    first.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }

  ensureHosts();
  const names = invalid.map((w) => getLabel(w.querySelector(CONTROL_SELECTOR), w));
  liveRegion.textContent = '';
  // Re-set on next frame so repeated submits are announced again.
  requestAnimationFrame(() => {
    liveRegion.textContent =
      invalid.length === 1
        ? `Please fix 1 field: ${invalid[0].getAttribute('data-vy-error')}`
        : `Please fix ${invalid.length} fields: ${names.join(', ')}.`;
  });
  return false;
}

/** Clear all highlights in a form/container (e.g. after a reset). */
export function clearFieldErrors(container) {
  if (!container) return;
  container.querySelectorAll('[data-vy-invalid]').forEach((w) => clearError(w));
}

function wasAttempted(el) {
  if (el.form) return attemptedForms.has(el.form);
  return Boolean(el.closest('[data-vy-attempted]'));
}

/** Install the global listeners once. Safe to call more than once. */
export function installFormValidation() {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  // 1. Forms WITHOUT noValidate: the browser fires "invalid" instead of "submit".
  //    Cancel the native tooltip and run our inline validation once for the whole form.
  document.addEventListener(
    'invalid',
    (e) => {
      const el = e.target;
      const form = el.form;
      if (form?.hasAttribute('data-vy-novalidate')) return;
      e.preventDefault();
      if (!form) {
        checkControl(el);
        return;
      }
      if (pendingForms.has(form)) return;
      pendingForms.add(form);
      setTimeout(() => {
        pendingForms.delete(form);
        validateFields(form);
      }, 0);
    },
    true
  );

  // 2. Every form (incl. noValidate ones): validate before React's onSubmit runs.
  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement) || form.hasAttribute('data-vy-novalidate')) return;
      if (!validateFields(form)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  // 3. Live feedback: clear / update a message as soon as the user fixes the field.
  const onEdit = (e) => {
    const el = e.target;
    if (!el?.matches?.(CONTROL_SELECTOR) || !shouldCheck(el)) return;
    const wrapper = getWrapper(el);
    if (wrapper?.hasAttribute('data-vy-invalid') || wasAttempted(el)) checkControl(el);
  };
  document.addEventListener('input', onEdit, true);
  document.addEventListener('change', onEdit, true);

  // 4. On leaving a field: flag wrong formats (e.g. half-typed email) straight away,
  //    and empty mandatory fields only once the user has tried to submit.
  document.addEventListener(
    'focusout',
    (e) => {
      const el = e.target;
      if (!el?.matches?.(CONTROL_SELECTOR) || !shouldCheck(el)) return;
      if (el.form?.hasAttribute('data-vy-novalidate')) return;
      checkControl(el, { showEmpty: wasAttempted(el) });
    },
    true
  );

  // 5. Custom mandatory items (data-vy-required): react when data-vy-filled changes.
  const observer = new MutationObserver((records) => {
    records.forEach((r) => {
      const w = r.target;
      if (w.hasAttribute('data-vy-invalid') && w.getAttribute('data-vy-filled') === 'true') clearError(w);
    });
  });
  const startObserver = () => observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-vy-filled'] });
  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver, { once: true });
}
