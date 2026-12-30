const IS_LOCAL_DEV =
  typeof window !== 'undefined' && window.location && window.location.port === '3000';

const API_BASE =
  (typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_URL) ||
  (IS_LOCAL_DEV
    ? 'http://localhost:5000/api'
    : typeof window !== 'undefined' && window.location
      ? `${window.location.origin}/api`
      : 'http://localhost:5000/api');

const TOKEN_KEY = 'vyoma_usa_jwt_token_v1';
const VAULT_TOKEN_KEY = 'vyoma_usa_vault_token_v1';

export function getAuthToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function getVaultToken() {
  try {
    return window.sessionStorage.getItem(VAULT_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setVaultToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(VAULT_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(VAULT_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
      setVaultToken('');
    }
  } catch {
    // ignore
  }
}

async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const vaultToken = getVaultToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (vaultToken) {
    headers['X-Vault-Token'] = vaultToken;
  }

  const controller = new AbortController();
  const timeoutMs = Number(options.timeoutMs || 25000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('This is taking longer than usual. Please check your internet connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json;
}

export const cmsApi = {
  health: () => apiRequest('/health'),
  getContent: () => apiRequest('/content'),
  saveContent: (data) => apiRequest('/content', { method: 'PUT', body: JSON.stringify({ data }) }),
  resetContent: () => apiRequest('/content/reset', { method: 'POST' }),
  login: (username, password, otp = '') =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, otp }),
    }),
  requestEmailOtp: (email) =>
    apiRequest('/auth/email-otp/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyEmailOtp: (email, otp) =>
    apiRequest('/auth/email-otp/verify', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),
  loginWithPassword: (email, password) =>
    apiRequest('/auth/password-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getSecurityProfile: () => apiRequest('/auth/security-profile'),
  requestSecurityOtp: (purpose, newEmail = '') =>
    apiRequest('/auth/security-otp/request', {
      method: 'POST',
      body: JSON.stringify({ purpose, newEmail }),
    }),
  setAdminPasswordWithOtp: (newPassword, otp) =>
    apiRequest('/auth/security/set-password', {
      method: 'POST',
      body: JSON.stringify({ newPassword, otp }),
    }),
  revealAdminPasswordWithOtp: (otp) =>
    apiRequest('/auth/security/reveal-password', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),
  requestVaultOtp: (section) =>
    apiRequest('/auth/vault-otp/request', {
      method: 'POST',
      body: JSON.stringify({ section }),
    }),
  verifyVaultOtp: (otp) =>
    apiRequest('/auth/vault-otp/verify', {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),
  verifyVaultPassword: (email, password) =>
    apiRequest('/auth/vault-password/verify', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  changePrimaryEmailWithOtp: (newEmail, otp) =>
    apiRequest('/auth/security/change-email', {
      method: 'POST',
      body: JSON.stringify({ newEmail, otp }),
    }),
  getAllowedEmails: () => apiRequest('/auth/allowed-emails'),
  updateAllowedEmails: (emails) =>
    apiRequest('/auth/allowed-emails', {
      method: 'PUT',
      body: JSON.stringify({ emails }),
    }),
  emailOtpStatus: () => apiRequest('/auth/email-otp/status'),
  me: () => apiRequest('/auth/me'),
  setup2FA: () => apiRequest('/auth/2fa/setup', { method: 'POST' }),
  enable2FA: (code) =>
    apiRequest('/auth/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  disable2FA: (password, code) =>
    apiRequest('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ password, code }),
    }),
  updateCredentials: (username, password) =>
    apiRequest('/auth/credentials', {
      method: 'PUT',
      body: JSON.stringify({ username, password }),
    }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest('/upload', { method: 'POST', body: fd });
  },
  submitJoinUs: (payload) =>
    apiRequest('/submissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSubmissions: () => apiRequest('/submissions'),
  deleteSubmission: (id) => apiRequest(`/submissions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  // PayPal Donations & Official Invoices
  getDonationConfig: () => apiRequest('/donations/config'),
  createPayPalOrder: (payload) =>
    apiRequest('/donations/paypal/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  capturePayPalOrder: (payload) =>
    apiRequest('/donations/paypal/capture-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitZelleClaim: (payload) =>
    apiRequest('/donations/zelle/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyZelleDonation: (id) =>
    apiRequest(`/donations/${encodeURIComponent(id)}/verify-zelle`, {
      method: 'POST',
    }),
  rejectZelleDonation: (id, reason = '') =>
    apiRequest(`/donations/${encodeURIComponent(id)}/reject-zelle`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  getDonations: () => apiRequest('/donations'),
  getEdmingleStats: () => apiRequest('/edmingle/stats'),
  syncEdmingleStats: () => apiRequest('/edmingle/stats?refresh=1'),
  getLiveFreeCourses: () => apiRequest('/edmingle/free-courses'),
  getReceiptPdfUrl: (receiptNumber) =>
    `${API_BASE}/donations/${encodeURIComponent(receiptNumber)}/receipt.pdf`,
  // Visitor Analytics & Spam Blocker
  trackVisit: (payload) =>
    fetch(`${API_BASE}/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {}),
  getAdminAnalytics: () => apiRequest('/admin/analytics'),
  blockIp: (ip, reason) =>
    apiRequest('/admin/security/block-ip', {
      method: 'POST',
      body: JSON.stringify({ ip, reason }),
    }),
  unblockIp: (id) =>
    apiRequest(`/admin/security/block-ip/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  // Employer Matching Donations & HR Confirmation Pipeline
  uploadMatchingProof: (file) => {
    const fd = new FormData();
    fd.append('proof', file);
    return apiRequest('/matching-claims/proof', { method: 'POST', body: fd });
  },
  submitMatchingClaim: (payload) =>
    apiRequest('/matching-claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMatchingClaimByToken: (token) =>
    apiRequest(`/matching-claims/confirm/${encodeURIComponent(token)}`),
  confirmMatchingClaimByToken: (token, payload) =>
    apiRequest(`/matching-claims/confirm/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminMatchingClaims: () => apiRequest('/admin/matching-claims'),
  updateAdminMatchingClaim: (id, payload) =>
    apiRequest(`/admin/matching-claims/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  resendMatchingHrEmail: (id) =>
    apiRequest(`/admin/matching-claims/${encodeURIComponent(id)}/resend-hr`, {
      method: 'POST',
    }),
  deleteAdminMatchingClaim: (id) =>
    apiRequest(`/admin/matching-claims/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

