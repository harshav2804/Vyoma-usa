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

export function getAuthToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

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
  login: (username, password) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => apiRequest('/auth/me'),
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
};

