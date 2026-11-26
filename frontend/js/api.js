/**
 * Shared REST API client for TaskFlow frontend.
 * Automatically resolves base URL whether served via Express (port 5000) or Live Server.
 */
const API_BASE =
  window.location.port === '5000' || window.location.hostname === ''
    ? '/api'
    : `${window.location.protocol}//${window.location.hostname}:5000/api`;

const SOCKET_ORIGIN =
  window.location.port === '5000' || window.location.hostname === ''
    ? window.location.origin
    : `${window.location.protocol}//${window.location.hostname}:5000`;

const AuthStorage = {
  getToken() {
    return localStorage.getItem('taskflow_token');
  },
  getUser() {
    try {
      const raw = localStorage.getItem('taskflow_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession(token, user) {
    localStorage.setItem('taskflow_token', token);
    localStorage.setItem('taskflow_user', JSON.stringify(user));
  },
  clearSession() {
    localStorage.removeItem('taskflow_token');
    localStorage.removeItem('taskflow_user');
  }
};

async function apiRequest(endpoint, options = {}) {
  const token = AuthStorage.getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
    AuthStorage.clearSession();
    window.location.href = 'login.html';
    throw new Error(data.message || 'Session expired. Please log in again.');
  }

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong while communicating with the server.');
  }

  return data;
}

window.TaskFlowAPI = {
  API_BASE,
  SOCKET_ORIGIN,
  AuthStorage,
  request: apiRequest,
  get: (url) => apiRequest(url, { method: 'GET' }),
  post: (url, body) => apiRequest(url, { method: 'POST', body: JSON.stringify(body) }),
  put: (url, body) => apiRequest(url, { method: 'PUT', body: JSON.stringify(body) }),
  del: (url) => apiRequest(url, { method: 'DELETE' })
};
