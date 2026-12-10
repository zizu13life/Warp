import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

api.interceptors.response.use(response => response, error => {
  const requestPath = error.config?.url || '';
  if (error.response?.status === 401 && requestPath.startsWith('/api/') &&
      !requestPath.startsWith('/api/v1/links/unlock/')) {
    const returnTo = window.location.pathname + window.location.search;
    window.location.assign('/auth/login?return_to=' + encodeURIComponent(returnTo));
  }
  return Promise.reject(error);
});

export const getCurrentUser = () => api.get('/api/v1/me').then(r => r.data);
export const signOut = () => api.post('/auth/logout');

export const getDeployment = () => api.get('/api/v1/config').then(r => r.data);

// ─── Links ────────────────────────────────────────────────────────────────────
export const createLink       = (data) => api.post('/api/v1/links', data).then(r => r.data);
export const bulkCreateLinks  = (links) => api.post('/api/v1/links/bulk', { links }).then(r => r.data);
export const listLinks        = (page = 1, tag = '', search = '') =>
  api.get('/api/v1/links', { params: { page, limit: 20, tag: tag || undefined, search: search || undefined } }).then(r => r.data);
export const getLink          = (id) => api.get(`/api/v1/links/${id}`).then(r => r.data);
export const updateLink       = (id, data) => api.patch(`/api/v1/links/${id}`, data).then(r => r.data);
export const deleteLink       = (id) => api.delete(`/api/v1/links/${id}`);
export const unlockLink       = (code, password) =>
  api.post(`/api/v1/links/unlock/${code}`, { password }).then(r => r.data);
export const getExportCSVUrl  = (tag = '', search = '') =>
  `${api.defaults.baseURL}/api/v1/links/export?tag=${encodeURIComponent(tag)}&search=${encodeURIComponent(search)}`;

// ─── Analytics ────────────────────────────────────────────────────────────────
export const getLinkAnalytics = (id, period = 7) =>
  api.get(`/api/v1/links/${id}/analytics`, { params: { period } }).then(r => r.data);

// ─── QR Code ──────────────────────────────────────────────────────────────────
export const getQRCodeUrl = (id, size = 256, host = '') =>
  `${api.defaults.baseURL}/api/v1/links/${id}/qr?size=${size}&host=${encodeURIComponent(host)}`;

// ─── Domains ──────────────────────────────────────────────────────────────────
export const listDomains   = ()      => api.get('/api/v1/domains').then(r => r.data);
export const createDomain  = (data)  => api.post('/api/v1/domains', data).then(r => r.data);
export const verifyDomain  = (id)    => api.post(`/api/v1/domains/${id}/verify`).then(r => r.data);
export const deleteDomain  = (id)    => api.delete(`/api/v1/domains/${id}`);

// ─── Health ───────────────────────────────────────────────────────────────────
export const getHealth = () => api.get('/healthz').then(r => r.data);
