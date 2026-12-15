const API = {
  token: localStorage.getItem('bereke_token') || '',
  async req(method, url, body, isForm) {
    const headers = {};
    if (this.token) headers.Authorization = 'Bearer ' + this.token;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    if (this.demo === undefined) {
      try { this.demo = !(await fetch('api/products')).headers.get('content-type')?.includes('json'); } catch { this.demo = true; }
      if (this.demo) document.dispatchEvent(new Event('bereke-demo'));
    }
    if (this.demo) {
      try { return await Mock.handle(method, url, isForm ? null : body, this.token, isForm); }
      catch (e) { throw new Error(e.detail || e.message); }
    }
    const r = await fetch('api' + url, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const d = data.detail;
      throw new Error(typeof d === 'string' ? d : Array.isArray(d) ? 'Проверьте заполнение полей' : 'Ошибка ' + r.status);
    }
    return data;
  },
  get: (u) => API.req('GET', u),
  post: (u, b) => API.req('POST', u, b),
  put: (u, b) => API.req('PUT', u, b),
  patch: (u, b) => API.req('PATCH', u, b),
  setToken(t) { this.token = t; t ? localStorage.setItem('bereke_token', t) : localStorage.removeItem('bereke_token'); },
};
const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' сом';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fdate = (iso) => (iso ? iso.split('-').reverse().join('.') : '—');
