/* Реалистичные рендеры смартфонов (SVG): корпус с градиентом, блок камер по модели, фронтальная панель. */
const Art = (() => {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const shade = (hex, pct) => {
    const n = parseInt(hex.replace('#', ''), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = pct < 0 ? 0 : 255, p = Math.abs(pct) / 100;
    r = clamp((t - r) * p + r); g = clamp((t - g) * p + g); b = clamp((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  };
  const lum = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
  const style = (p) => p.brand === 'Apple' ? (/pro/i.test(p.name) ? 'iphone-pro' : 'iphone')
    : p.brand === 'Samsung' ? (/ultra/i.test(p.name) ? 'ultra' : 'galaxy-a')
    : /redmi|note/i.test(p.name) ? 'redmi' : 'xiaomi-square';
  let uid = 0;
  const lens = (x, y, r, id) => `<circle cx="${x}" cy="${y}" r="${r + 2.2}" fill="url(#${id}ring)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#0A0A0D"/>
    <circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="url(#${id}glass)"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.18}" fill="#fff" opacity=".35"/>`;
  const flash = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="#F5F1E6" stroke="rgba(0,0,0,.2)" stroke-width=".6"/>`;
  function camera(s, id, c) {
    const bump = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#${id}bump)" stroke="rgba(0,0,0,.18)" stroke-width=".7"/>
      <rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="${r - 1}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width=".7"/>`;
    switch (s) {
      case 'iphone-pro': return bump(10, 9, 44, 44, 12) + lens(22, 21, 7, id) + lens(22, 41, 7, id) + lens(40, 31, 7, id) + flash(41, 16) + `<circle cx="41" cy="46" r="2" fill="#111"/>`;
      case 'iphone': return bump(10, 9, 26, 44, 11) + lens(23, 21, 7, id) + lens(23, 41, 7, id) + flash(31, 31);
      case 'ultra': return lens(20, 18, 6.5, id) + lens(20, 36, 6.5, id) + lens(20, 54, 6.5, id) + lens(36, 22, 4.5, id) + lens(36, 36, 4.5, id) + flash(36, 50);
      case 'galaxy-a': return bump(12, 9, 18, 56, 9) + lens(21, 19, 5.8, id) + lens(21, 37, 5.8, id) + lens(21, 55, 5.8, id) + flash(36, 19);
      case 'redmi': return bump(10, 9, 34, 50, 10) + lens(27, 23, 9, id) + lens(20, 46, 5, id) + lens(34, 46, 4, id) + flash(36, 15);
      default: return bump(10, 9, 46, 46, 11) + lens(22, 21, 7, id) + lens(44, 21, 7, id) + lens(22, 43, 7, id) + lens(44, 43, 5, id) + flash(33, 32);
    }
  }
  function defs(id, c) {
    return `<defs>
      <linearGradient id="${id}body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, 22)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -18)}"/></linearGradient>
      <linearGradient id="${id}edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(c, -25)}"/><stop offset=".5" stop-color="${shade(c, 30)}"/><stop offset="1" stop-color="${shade(c, -25)}"/></linearGradient>
      <linearGradient id="${id}bump" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, 12)}"/><stop offset="1" stop-color="${shade(c, -12)}"/></linearGradient>
      <linearGradient id="${id}ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9A9AA2"/><stop offset=".5" stop-color="#3A3A40"/><stop offset="1" stop-color="#C9C9CF"/></linearGradient>
      <radialGradient id="${id}glass" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#3B4A6B"/><stop offset=".6" stop-color="#14141A"/><stop offset="1" stop-color="#050507"/></radialGradient>
      <linearGradient id="${id}gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".35" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F5C3A"/><stop offset=".5" stop-color="#1B2A4A"/><stop offset="1" stop-color="#0B0B12"/></linearGradient>
    </defs>`;
  }
  const W = 100, H = 206;
  function back(p, id) {
    const c = p.color_hex || '#27272A';
    const stroke = lum(c) > 0.8 ? 'rgba(0,0,0,.16)' : 'rgba(0,0,0,.35)';
    return `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="url(#${id}edge)"/>
      <rect x="2.5" y="2.5" width="${W - 5}" height="${H - 5}" rx="15.5" fill="url(#${id}body)" stroke="${stroke}" stroke-width=".6"/>
      <rect x="2.5" y="2.5" width="${W - 5}" height="${H - 5}" rx="15.5" fill="url(#${id}gloss)"/>
      ${camera(style(p), id, c)}`;
  }
  function front(p, id) {
    const c = p.color_hex || '#27272A', s = style(p), apple = p.brand === 'Apple';
    return `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="url(#${id}edge)"/>
      <rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="15" fill="#050507"/>
      <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="12" fill="url(#${id}wall)"/>
      <circle cx="78" cy="40" r="34" fill="#146C43" opacity=".35"/><circle cx="22" cy="150" r="40" fill="#D97706" opacity=".18"/>
      <text x="50" y="42" text-anchor="middle" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="17" font-weight="300" fill="#fff">09:41</text>
      ${apple ? `<rect x="36" y="11" width="28" height="8" rx="4" fill="#000"/>` : `<circle cx="50" cy="14" r="3" fill="#000"/>`}
      <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="12" fill="url(#${id}gloss)" opacity=".6"/>`;
  }
  /* mode: 'back' | 'duo' */
  function render(p, height = 110, mode = 'back') {
    const id = 'a' + (++uid);
    if (mode === 'duo') {
      const w = height * (W / H);
      return `<svg width="${w * 1.75}" height="${height}" viewBox="0 0 175 ${H}" role="img" aria-label="${p.name}">${defs(id, p.color_hex || '#27272A')}
        <g transform="translate(0,0)">${front(p, id)}</g><g transform="translate(75,0)">${back(p, id)}</g></svg>`;
    }
    return `<svg width="${height * (W / H)}" height="${height}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${p.name}">${defs(id, p.color_hex || '#27272A')}${back(p, id)}</svg>`;
  }
  return { render };
})();

/* Набор линейных иконок (stroke = currentColor) */
const I = (() => {
  const P = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    bag: '<path d="M5.5 8h13l-1 12.5h-11L5.5 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>',
    bell: '<path d="M6.5 16.5v-5.5a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-3.9A8 8 0 1 1 20 12Z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.4 1.8-2.1 3.2-2.1s2.6.7 3.2 2.1M14.5 10h4M14.5 13.5h3"/>',
    face: '<path d="M4 8.5V6.5A2.5 2.5 0 0 1 6.5 4h2M15.5 4h2A2.5 2.5 0 0 1 20 6.5v2M20 15.5v2a2.5 2.5 0 0 1-2.5 2.5h-2M8.5 20h-2A2.5 2.5 0 0 1 4 17.5v-2"/><circle cx="12" cy="10.5" r="2.6"/><path d="M8 17c.8-1.6 2.2-2.5 4-2.5s3.2.9 4 2.5"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.3 2.9 7.9 7 9.5 4.1-1.6 7-5.2 7-9.5V6l-7-3Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    xcircle: '<circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
    doc: '<path d="M7 3.5h6.5L18 8v12.5H7V3.5Z"/><path d="M13.5 3.5V8H18M9.5 12.5h5.5M9.5 16h5.5"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5Z"/>',
    logout: '<path d="M14.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3.5M10 8l-4 4 4 4M6 12h9.5"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h3.5"/>',
    send: '<path d="M4.5 12 19.5 5l-4 15-3.7-6.3L4.5 12Z"/><path d="m11.8 13.7 7.7-8.7"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M19.5 11.5a7.5 7.5 0 1 0-2.2 5.3M19.5 5v6.5H13"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.3"/><circle cx="17" cy="17" r="2.3"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16.5" height="11.5" rx="2.5"/><path d="M16.5 13.8h.01"/>',
    truck: '<path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  };
  return (name, size = 22, sw = 1.7) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
})();
