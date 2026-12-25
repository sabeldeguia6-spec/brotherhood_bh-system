const API_BASE = 'api_all.php';
let TOKEN = localStorage.getItem('bh_token') || null;

function setToken(t) {
  TOKEN = t;
  if (t) localStorage.setItem('bh_token', t);
  else localStorage.removeItem('bh_token');
}

async function api(path, opts = {}) {
  const cleanPath = path.replace(/^\//, '');
  const url = API_BASE + '?route=' + cleanPath;
  
  const headers = { ...(opts.headers || {}) };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  

  let body = opts.body;
  if (body && typeof body === 'string') {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...opts, headers, body });
  if (res.status === 401) setToken(null);
  
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const apiGet    = (p)    => api(p);
const apiPost   = (p, b) => api(p, { 
  method: 'POST', 
  body: JSON.stringify(b || {}),
  headers: { 'Content-Type': 'application/json' }
});
const apiPut    = (p, b) => api(p, { 
  method: 'PUT', 
  body: JSON.stringify(b || {}),
  headers: { 'Content-Type': 'application/json' }
});
const apiPatch  = (p, b) => api(p, { 
  method: 'PATCH', 
  body: JSON.stringify(b || {}),
  headers: { 'Content-Type': 'application/json' }
});
const apiDelete = (p)    => api(p, { method: 'DELETE' });