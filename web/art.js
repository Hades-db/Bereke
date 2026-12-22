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
      <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22355C"/><stop offset=".55" stop-color="#E58E5A"/><stop offset="1" stop-color="#F7C58B"/></linearGradient>
      <radialGradient id="${id}door" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#6E7F92"/><stop offset=".7" stop-color="#26303B"/><stop offset="1" stop-color="#11161C"/></radialGradient>
      <linearGradient id="${id}metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${shade(c, -14)}"/><stop offset=".25" stop-color="${shade(c, 18)}"/><stop offset=".6" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -20)}"/></linearGradient>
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

  const T = (x, y, size, txt, fill = '#fff', w = 300) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="${size}" font-weight="${w}" fill="${fill}">${txt}</text>`;
  const screen = (x, y, w, h, r, id) => { const cp = `${id}c${x}${y}`; return `<clipPath id="${cp}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
    <g clip-path="url(#${cp})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}wall)"/>
    <circle cx="${x + w * .8}" cy="${y + h * .22}" r="${Math.min(w, h) * .42}" fill="#1EA672" opacity=".35"/><circle cx="${x + w * .18}" cy="${y + h * .85}" r="${Math.min(w, h) * .5}" fill="#D97706" opacity=".18"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}gloss)" opacity=".5"/></g>`; };
  const SHAPES = {
    laptop: [220, 150, (p, id) => `<rect x="30" y="6" width="160" height="106" rx="7" fill="url(#${id}edge)"/><rect x="32.5" y="8.5" width="155" height="101" rx="5.5" fill="#0B0B0E"/>
      ${screen(38, 15, 144, 90, 2, id)}${p.brand === 'Apple' ? `<rect x="101" y="8.5" width="18" height="5" rx="2.5" fill="#0B0B0E"/>` : `<circle cx="110" cy="11.5" r="1.4" fill="#222"/>`}
      ${T(110, 66, 16, '09:41')}<path d="M16 112h188l12 13.5c0 2.5-2 3.5-4.5 3.5H8.5C6 129 4 128 4 125.5Z" fill="url(#${id}body)" stroke="rgba(0,0,0,.18)" stroke-width=".6"/>
      <path d="M4 125.5h212" stroke="rgba(255,255,255,.35)" stroke-width=".8"/><rect x="94" y="112" width="32" height="3.2" rx="1.6" fill="rgba(0,0,0,.2)"/>`],
    tablet: [150, 200, (p, id) => `<rect x="2" y="2" width="146" height="196" rx="16" fill="url(#${id}edge)"/><rect x="4.5" y="4.5" width="141" height="191" rx="14" fill="#0B0B0E"/>
      ${screen(11, 11, 128, 178, 7, id)}<circle cx="75" cy="7.6" r="1.6" fill="#222"/>${T(75, 70, 26, '09:41')}${T(75, 86, 8.5, 'Вторник, 15 декабря', 'rgba(255,255,255,.8)', 400)}`],
    tv: [240, 168, (p, id) => `<rect x="3" y="3" width="234" height="138" rx="3" fill="#0E0E10" stroke="${shade(p.color_hex || '#222', 25)}" stroke-width="1.2"/>
      <rect x="6" y="6" width="228" height="132" rx="1.5" fill="url(#${id}sky)"/><circle cx="160" cy="88" r="16" fill="#FFE2B0" opacity=".9"/>
      <path d="M6 112 52 74l30 24 38-40 46 44 28-22 40 30v28H6Z" fill="#1E2A40" opacity=".9"/><path d="M6 124 60 100l44 18 50-22 80 28v14H6Z" fill="#141C2C"/>
      <rect x="6" y="6" width="228" height="132" rx="1.5" fill="url(#${id}gloss)" opacity=".35"/>
      ${p.brand === 'LG' ? `<path d="M100 141h40l6 14H94Z" fill="#2B2C2F"/><rect x="84" y="155" width="72" height="5" rx="2.5" fill="#1C1D1F"/>`
        : `<path d="M44 141 34 162M196 141l10 21" stroke="#2A2B2E" stroke-width="4" stroke-linecap="round"/>`}`],
    headphones: [170, 170, (p, id) => `<path d="M30 104C30 34 140 34 140 104" fill="none" stroke="url(#${id}body)" stroke-width="13" stroke-linecap="round"/>
      <path d="M37 98C40 48 130 48 133 98" fill="none" stroke="${shade(p.color_hex || '#333', -25)}" stroke-width="5" stroke-linecap="round" opacity=".55"/>
      ${[[12, 1], [124, -1]].map(([x, d]) => `<rect x="${x}" y="88" width="34" height="66" rx="16" fill="url(#${id}body)" stroke="rgba(0,0,0,.2)" stroke-width=".7"/>
        <rect x="${d > 0 ? x + 24 : x - 2}" y="94" width="12" height="54" rx="6" fill="${shade(p.color_hex || '#333', -30)}"/>
        <rect x="${x + 4}" y="92" width="26" height="58" rx="13" fill="url(#${id}gloss)" opacity=".6"/>`).join('')}`],
    earbuds: [170, 150, (p, id) => `<rect x="14" y="30" width="112" height="98" rx="34" fill="url(#${id}body)" stroke="rgba(0,0,0,.14)" stroke-width=".8"/>
      <path d="M17 62h106" stroke="rgba(0,0,0,.14)" stroke-width="1.2"/><circle cx="70" cy="90" r="2.2" fill="#5BD68F"/><rect x="14" y="30" width="112" height="98" rx="34" fill="url(#${id}gloss)" opacity=".6"/>
      <g transform="translate(128 46) rotate(12)"><ellipse cx="12" cy="12" rx="12" ry="13" fill="url(#${id}body)" stroke="rgba(0,0,0,.16)" stroke-width=".7"/><rect x="7" y="20" width="9" height="40" rx="4.5" fill="url(#${id}body)" stroke="rgba(0,0,0,.16)" stroke-width=".7"/><ellipse cx="9" cy="10" rx="5" ry="4" fill="#2A2A2C" opacity=".85"/></g>`],
    watch: [120, 200, (p, id) => p.brand === 'Apple'
      ? `<rect x="33" y="0" width="54" height="56" rx="9" fill="url(#${id}body)"/><rect x="33" y="144" width="54" height="56" rx="9" fill="url(#${id}body)"/>
        <rect x="16" y="42" width="88" height="116" rx="28" fill="url(#${id}metal)" stroke="rgba(0,0,0,.25)" stroke-width=".8"/><rect x="22" y="48" width="76" height="104" rx="23" fill="#050507"/>
        <rect x="103" y="76" width="7" height="18" rx="3.5" fill="url(#${id}metal)"/>${rings(60, 86, id)}${T(60, 136, 15, '10:09', '#fff', 500)}`
      : `<rect x="36" y="0" width="48" height="60" rx="9" fill="url(#${id}body)"/><rect x="36" y="140" width="48" height="60" rx="9" fill="url(#${id}body)"/>
        <circle cx="60" cy="100" r="50" fill="url(#${id}metal)" stroke="rgba(0,0,0,.25)" stroke-width=".8"/><circle cx="60" cy="100" r="43" fill="#050507"/>
        <rect x="108" y="88" width="6" height="10" rx="3" fill="url(#${id}metal)"/><rect x="108" y="104" width="6" height="10" rx="3" fill="url(#${id}metal)"/>${rings(60, 90, id)}${T(60, 126, 13, '10:09', '#fff', 500)}`],
    fridge: [120, 220, (p, id) => `<rect x="8" y="4" width="104" height="208" rx="9" fill="url(#${id}metal)" stroke="rgba(0,0,0,.2)" stroke-width=".8"/>
      <path d="M8 136h104" stroke="rgba(0,0,0,.25)" stroke-width="1.4"/><rect x="94" y="40" width="6" height="56" rx="3" fill="${shade(p.color_hex || '#999', -30)}"/><rect x="94" y="150" width="6" height="44" rx="3" fill="${shade(p.color_hex || '#999', -30)}"/>
      <rect x="22" y="22" width="26" height="12" rx="3" fill="#15181B"/>${T(35, 31, 7, '3°C', '#5BD68F', 600)}<rect x="8" y="4" width="104" height="208" rx="9" fill="url(#${id}gloss)" opacity=".7"/>
      <rect x="16" y="212" width="12" height="4" rx="1.5" fill="#333"/><rect x="92" y="212" width="12" height="4" rx="1.5" fill="#333"/>`],
    washer: [170, 186, (p, id) => `<rect x="6" y="4" width="158" height="176" rx="11" fill="url(#${id}metal)" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
      <path d="M6 40h158" stroke="rgba(0,0,0,.14)" stroke-width="1.2"/><rect x="62" y="14" width="44" height="16" rx="4" fill="#15181B"/>${T(84, 25.5, 8, '1:25', '#5BD68F', 600)}
      <circle cx="138" cy="22" r="10" fill="${shade(p.color_hex || '#eee', -12)}" stroke="rgba(0,0,0,.2)"/><rect x="18" y="18" width="30" height="7" rx="3.5" fill="rgba(0,0,0,.12)"/>
      <circle cx="85" cy="110" r="56" fill="${shade(p.color_hex || '#eee', -18)}" stroke="rgba(0,0,0,.2)"/><circle cx="85" cy="110" r="46" fill="url(#${id}door)"/>
      <path d="M58 88a36 36 0 0 1 30-14" stroke="rgba(255,255,255,.45)" stroke-width="4" stroke-linecap="round" fill="none"/><rect x="6" y="4" width="158" height="176" rx="11" fill="url(#${id}gloss)" opacity=".5"/>`],
    vacuum: [110, 220, (p, id) => `<rect x="38" y="6" width="34" height="74" rx="14" fill="#C9CCD0" stroke="rgba(0,0,0,.2)" stroke-width=".8"/>
      ${[20, 34, 48, 62].map((y) => `<path d="M40 ${y}h30" stroke="rgba(0,0,0,.18)" stroke-width="1.2"/>`).join('')}<rect x="66" y="26" width="26" height="34" rx="10" fill="url(#${id}body)"/>
      <path d="M86 58 94 84" stroke="#7E5AA8" stroke-width="7" stroke-linecap="round"/><rect x="50" y="80" width="10" height="112" rx="5" fill="url(#${id}body)"/>
      <rect x="22" y="190" width="66" height="20" rx="8" fill="#3C3D40"/><path d="M26 210h58" stroke="#3CE68A" stroke-width="2.5"/>`],
    ps5: [130, 220, (p, id) => `<path d="M18 14C40 4 52 8 54 12v196c-2 4-14 8-36-2Z" fill="url(#${id}body)" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
      <path d="M112 14C90 4 78 8 76 12v196c2 4 14 8 36-2Z" fill="url(#${id}body)" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
      <rect x="54" y="10" width="22" height="200" rx="8" fill="#121316"/><path d="M57 20v40" stroke="#4B8BFF" stroke-width="2" stroke-linecap="round" opacity=".9"/>
      <path d="M18 14C40 4 52 8 54 12v196" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1"/>`],
    switch: [250, 116, (p, id) => { const neon = /red|blue/i.test(p.color_name || ''); const L = neon ? '#00B2E3' : '#EDEDEB', R = neon ? '#FF4554' : '#EDEDEB';
      return `<path d="M44 6H30C16 6 6 18 6 32v52c0 14 10 26 24 26h14Z" fill="${L}" stroke="rgba(0,0,0,.2)" stroke-width=".8"/><path d="M206 6h14c14 0 24 12 24 26v52c0 14-10 26-24 26h-14Z" fill="${R}" stroke="rgba(0,0,0,.2)" stroke-width=".8"/>
      <rect x="44" y="6" width="162" height="104" rx="4" fill="#141518"/>${screen(50, 12, 150, 92, 2, id)}${T(125, 64, 18, 'Bereke', '#fff', 600)}
      <circle cx="26" cy="34" r="8" fill="#26272B"/><circle cx="225" cy="70" r="8" fill="#26272B"/>${[[26, 66], [18, 74], [34, 74], [26, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#26272B"/>`).join('')}
      ${[[225, 26], [217, 34], [233, 34], [225, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#26272B"/>`).join('')}`; }],
  };
  function rings(cx, cy, id) {
    return [[22, '#FA114F'], [16, '#A6FF00'], [10, '#00F0FF']].map(([r, c], i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-opacity=".22" stroke-width="5"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * r * [.75, .6, .85][i]} 999" transform="rotate(-90 ${cx} ${cy})"/>`).join('');
  }

  /* ---------- украшения и слитки ---------- */
  const gemDefs = (id) => `<linearGradient id="${id}gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#DDEBF5"/><stop offset=".7" stop-color="#A9C3D8"/><stop offset="1" stop-color="#F4FAFF"/></linearGradient>
    <linearGradient id="${id}band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(JC, 40)}"/><stop offset=".35" stop-color="${JC}"/><stop offset=".7" stop-color="${shade(JC, -22)}"/><stop offset="1" stop-color="${shade(JC, 15)}"/></linearGradient>`;
  let JC = '#D9AE55';
  const band = (cx, cy, rx, ry, w, id, rot = 0) => `<g transform="rotate(${rot} ${cx} ${cy})"><path fill-rule="evenodd" fill="url(#${id}band)" stroke="${shade(JC, -35)}" stroke-width=".7"
      d="M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0ZM${cx - rx + w} ${cy}a${rx - w} ${ry - w * .85} 0 1 0 ${2 * (rx - w)} 0a${rx - w} ${ry - w * .85} 0 1 0 ${-2 * (rx - w)} 0Z"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx - w}" ry="${ry - w * .85}" fill="none" stroke="${shade(JC, -45)}" stroke-width="1.4" opacity=".5"/>
    <path d="M${cx - rx * .8} ${cy - ry * .55}A${rx} ${ry} 0 0 1 ${cx + rx * .3} ${cy - ry * .97}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/></g>`;
  const gem = (x, y, s, id) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-12 -4-6-12h12l6 8L0 14Z" fill="url(#${id}gem)" stroke="#8FA9BE" stroke-width=".6"/>
    <path d="M-12-4h24M-6-12-3-4 0 14 3-4 6-12M-3-4 0-12 3-4" fill="none" stroke="#8FA9BE" stroke-width=".5" opacity=".8"/><path d="M-5-10-2-5" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></g>`;
  const sparkle = (x, y, r) => `<path d="M${x} ${y - r}C${x + r * .15} ${y - r * .15} ${x + r * .15} ${y - r * .15} ${x + r} ${y}C${x + r * .15} ${y + r * .15} ${x + r * .15} ${y + r * .15} ${x} ${y + r}C${x - r * .15} ${y + r * .15} ${x - r * .15} ${y + r * .15} ${x - r} ${y}C${x - r * .15} ${y - r * .15} ${x - r * .15} ${y - r * .15} ${x} ${y - r}Z" fill="#fff" opacity=".9"/>`;
  Object.assign(SHAPES, {
    ring: [160, 160, (p, id) => `<defs>${gemDefs(id)}</defs>${band(80, 104, 50, 40, 9, id)}
      <path d="M70 66 66 58M90 66 94 58M80 66v-9" stroke="${shade(JC, -20)}" stroke-width="3" stroke-linecap="round"/><ellipse cx="80" cy="66" rx="12" ry="4" fill="url(#${id}band)"/>
      ${gem(80, 44, 1.45, id)}${sparkle(112, 30, 7)}${sparkle(48, 40, 4)}`],
    earrings: [170, 160, (p, id) => `<defs>${gemDefs(id)}</defs>${[52, 118].map((x, i) => `<g transform="rotate(${i ? 6 : -6} ${x} 30)">
      <circle cx="${x}" cy="30" r="11" fill="url(#${id}band)" stroke="${shade(JC, -35)}" stroke-width=".6"/>${gem(x, 30, .6, id)}
      <path d="M${x} 41v14" stroke="${shade(JC, -10)}" stroke-width="3"/><circle cx="${x}" cy="58" r="4" fill="none" stroke="url(#${id}band)" stroke-width="2.4"/>
      <path d="M${x} 64c16 22 17 46 0 58c-17-12-16-36 0-58Z" fill="url(#${id}gem)" stroke="url(#${id}band)" stroke-width="3.2"/>
      <path d="M${x} 70v48M${x - 9} 100h18M${x - 6} 86l6 6 6-6" stroke="#9CB5C9" stroke-width=".7" fill="none"/><path d="M${x - 5} 78c-3 6-4 12-3 18" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/></g>`).join('')}
      ${sparkle(140, 92, 6)}${sparkle(30, 110, 4)}`],
    chain: [170, 170, (p, id) => { let links = ''; const N = 34;
      for (let i = 0; i <= N; i++) { const t = i / N, x = 22 + 126 * t, y = 18 + 520 * t * (1 - t), dx = 126, dy = 520 * (1 - 2 * t), a = Math.atan2(dy, dx) * 180 / Math.PI + (i % 2 ? 90 : 0);
        links += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${i % 2 ? 2.6 : 4.6}" ry="${i % 2 ? 4.6 : 2.8}" transform="rotate(${(a - (i % 2 ? 90 : 0)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="none" stroke="url(#${id}band)" stroke-width="2.3"/>`; }
      return `<defs>${gemDefs(id)}</defs>${links}<circle cx="22" cy="18" r="4.5" fill="none" stroke="url(#${id}band)" stroke-width="2.6"/><path d="M148 18l6 -5" stroke="url(#${id}band)" stroke-width="3" stroke-linecap="round"/>${sparkle(85, 140, 6)}${sparkle(130, 70, 4)}`; }],
    bracelet: [170, 150, (p, id) => { let beads = ''; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, x = 85 + 62 * Math.cos(a), y = 66 + 36 * Math.sin(a); beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 4 ? 2.6 : 5.2}" fill="url(#${id}band)" stroke="${shade(JC, -35)}" stroke-width=".5"/>`; }
      return `<defs>${gemDefs(id)}</defs><ellipse cx="85" cy="66" rx="62" ry="36" fill="none" stroke="url(#${id}band)" stroke-width="2.4"/>${beads}
      <path d="M70 102v8M85 102v10M100 101v8" stroke="${shade(JC, -10)}" stroke-width="1.6"/><path d="M70 122c-9-6-9-14-3-14 2 0 3 2 3 3 0-1 1-3 3-3 6 0 6 8-3 14Z" fill="#E48C9B" stroke="url(#${id}band)" stroke-width="1.6"/>
      <circle cx="85" cy="121" r="8" fill="url(#${id}band)" stroke="${shade(JC, -35)}" stroke-width=".6"/>${gem(85, 121, .45, id)}<path d="M100 110l6 10-6 10-6-10Z" fill="#7DB7E8" stroke="url(#${id}band)" stroke-width="1.4"/>${sparkle(140, 28, 5)}`; }],
    rings2: [180, 150, (p, id) => `<defs>${gemDefs(id)}</defs>${band(70, 82, 44, 36, 10, id, -14)}${band(114, 76, 40, 33, 8, id, 12)}
      ${[0, 1, 2, 3, 4].map((k) => `<circle cx="${100 + k * 7}" cy="${46 + k * 1.2}" r="1.8" fill="url(#${id}gem)" stroke="#9CB5C9" stroke-width=".4"/>`).join('')}${sparkle(152, 34, 6)}${sparkle(28, 46, 4)}`],
    bar: [150, 200, (p, id) => { const w = p._v || (p.storages || [''])[0], gold = /золот/i.test(p.name), C = p.color_hex || '#D8B04C', ink = shade(C, -42);
      return `<defs><linearGradient id="${id}bar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(C, 45)}"/><stop offset=".35" stop-color="${C}"/><stop offset=".65" stop-color="${shade(C, -14)}"/><stop offset="1" stop-color="${shade(C, 25)}"/></linearGradient></defs>
      <rect x="6" y="4" width="138" height="192" rx="10" fill="#FBFBF8" stroke="rgba(0,0,0,.12)"/><rect x="6" y="4" width="138" height="30" rx="10" fill="#1EA672"/><rect x="6" y="24" width="138" height="10" fill="#1EA672"/>
      <text x="75" y="24" text-anchor="middle" font-family="-apple-system,Segoe UI,Roboto,sans-serif" font-size="9.5" font-weight="700" fill="#fff" letter-spacing=".6">НБКР · КЫРГЫЗСТАН</text>
      <rect x="${gold ? 35 : 28}" y="${gold ? 48 : 46}" width="${gold ? 80 : 94}" height="${gold ? 108 : 112}" rx="7" fill="rgba(0,0,0,.06)"/>
      <rect x="${gold ? 39 : 32}" y="${gold ? 52 : 50}" width="${gold ? 72 : 86}" height="${gold ? 100 : 104}" rx="5" fill="url(#${id}bar)" stroke="${shade(C, -30)}" stroke-width=".8"/>
      <rect x="${gold ? 44 : 37}" y="${gold ? 57 : 55}" width="${gold ? 62 : 76}" height="${gold ? 90 : 94}" rx="3" fill="none" stroke="${shade(C, -22)}" stroke-width=".8" opacity=".7"/>
      <circle cx="75" cy="76" r="9" fill="none" stroke="${ink}" stroke-width="1.2" opacity=".8"/><path d="M70 76h10M75 71v10" stroke="${ink}" stroke-width="1" opacity=".8"/>
      <text x="75" y="106" text-anchor="middle" font-family="Georgia,serif" font-size="${String(w).length > 4 ? 15 : 19}" font-weight="700" fill="${ink}">${w}</text>
      <text x="75" y="124" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="700" fill="${ink}" letter-spacing="1">${gold ? 'GOLD' : 'SILVER'}</text>
      <text x="75" y="139" text-anchor="middle" font-family="Georgia,serif" font-size="10" fill="${ink}">${gold ? '999,9' : '999'}</text>
      <path d="M${gold ? 43 : 36} 60l14 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>
      ${[170, 178, 186].map((y, i) => `<rect x="20" y="${y - 4}" width="${[110, 84, 96][i]}" height="3" rx="1.5" fill="#D4D8DC"/>`).join('')}`; }],
  });
  const shapeOf = (p) => ({ laptops: 'laptop', tablets: 'tablet', tv: 'tv', watches: 'watch' })[p.category]
    || (p.category === 'audio' ? (/airpods|buds/i.test(p.name) ? 'earbuds' : 'headphones') : null)
    || (p.category === 'appliances' ? (/холод/i.test(p.name) ? 'fridge' : /стирал/i.test(p.name) ? 'washer' : 'vacuum') : null)
    || (p.category === 'gaming' ? (/switch/i.test(p.name) ? 'switch' : 'ps5') : null)
    || (p.category === 'gold' ? 'bar' : null)
    || (p.category === 'jewelry' ? (/серьг/i.test(p.name) ? 'earrings' : /цеп/i.test(p.name) ? 'chain' : /браслет/i.test(p.name) ? 'bracelet' : /обручал/i.test(p.name) ? 'rings2' : 'ring') : null)
    || 'tablet';
  /* mode: 'back' | 'duo'; maxW — максимальная ширина рисунка */
  function render(p, height = 110, mode = 'back', maxW) {
    const ph = (p.photos || [])[0]; // фото магазина важнее рисунка
    if (ph) { const w = Math.round(Math.min(height, maxW || height)); return `<img class="ph-img" src="${String(ph).replace(/"/g, '')}" width="${w}" height="${mode === 'duo' ? Math.round(height) : w}" alt="${p.name}" loading="lazy">`; }
    const id = 'a' + (++uid), shape = p.category && p.category !== 'phones' ? shapeOf(p) : null;
    if (shape) {
      JC = p.color_hex || '#D9AE55';
      const [w, h, draw] = SHAPES[shape], k = Math.min(height / h, (maxW || height * 1.3) / w);
      return `<svg width="${Math.round(w * k)}" height="${Math.round(h * k)}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${p.name}">${defs(id, p.color_hex || '#27272A')}${draw(p, id)}</svg>`;
    }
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
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM14 18.5v2M18.5 14h2"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16.5v-5M12 16.5V7M17 16.5v-8"/>',
    store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-4.5h4V20"/>',
    download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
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
    home: '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19v-8.5Z"/>',
    heart: '<path d="M12 19.5s-7.5-4.4-7.5-10a4.3 4.3 0 0 1 7.5-2.8 4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10-7.5 10Z"/>',
    upload: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9"/><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
    camera: '<path d="M4 8.5A2 2 0 0 1 6 6.5h1.8l1.4-2h5.6l1.4 2H18a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z"/><circle cx="12" cy="13" r="3.5"/>',
    mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
    clip: '<path d="m19.5 11.5-7.4 7.4a4.6 4.6 0 0 1-6.5-6.5l7.8-7.8a3 3 0 0 1 4.3 4.3l-7.7 7.7a1.5 1.5 0 0 1-2.1-2.1l6.9-6.9"/>',
    faceid: '<path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16M9 9v1.5M15 9v1.5M12 9v3.5h-1M9.5 15.5c1.5 1.2 3.5 1.2 5 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4.4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z"/>',
    docs: '<path d="M8 3.5h6.5L19 8v10.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z"/><path d="M14.5 3.5V8H19M9.5 13h6M9.5 16.5h4"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    laptop: '<rect x="4.5" y="5" width="15" height="10.5" rx="1.5"/><path d="M2.5 18.5h19"/>',
    tablet: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M11 18h2"/>',
    tv: '<rect x="3" y="4.5" width="18" height="12.5" rx="2"/><path d="M8 20.5h8M12 17v3.5"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6.5" rx="1.5"/><rect x="16.5" y="14" width="4" height="6.5" rx="1.5"/>',
    watch: '<rect x="6.5" y="6.5" width="11" height="11" rx="3"/><path d="M9 6.5 9.6 3h4.8l.6 3.5M9 17.5l.6 3.5h4.8l.6-3.5M12 9.5V12l1.5 1"/>',
    fridge: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 9.5h12M9 5.5v2M9 12.5v3"/>',
    gamepad: '<path d="M7 8h10a4 4 0 0 1 4 4.4l-.5 3.6a2.5 2.5 0 0 1-4.3 1.3L14.5 15h-5l-1.7 2.3a2.5 2.5 0 0 1-4.3-1.3L3 12.4A4 4 0 0 1 7 8Z"/><path d="M7.5 11v3M6 12.5h3M15.5 12h.01M17.5 13.5h.01"/>',
    moon: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor"/>',
    gem: '<path d="M6.5 4h11l3.5 5-9 11L3 9Z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
    goldbar: '<path d="M3.5 18.5 6.5 9h11l3 9.5Z"/><path d="M9 9l1-3.5h4L15 9M9.5 14h5"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M4 4l16 16M9.9 5.7A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.6 6.9C4 8.6 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.3-1.1M10 10.1a3 3 0 0 0 4 4"/>',
    backspace: '<path d="M9 5h10.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6.5-7Z"/><path d="m12 9.5 5 5M17 9.5l-5 5"/>',
    wifi: '<path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M5.5 10a2.6 2.6 0 0 1 0 4"/>',
    truck: '<path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  };
  return (name, size = 22, sw = 1.7) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
})();

/* Бренд и иллюстрации */
const Brand = {
  mark: (s = 32, color = '#1EA672') => `<svg width="${s}" height="${s}" viewBox="0 0 40 40" fill="none"><g transform="rotate(45 20 20)" stroke="${color}" stroke-width="3.1" stroke-linejoin="round">
    <rect x="8.5" y="8.5" width="10" height="10" rx="2.2"/><rect x="21.5" y="8.5" width="10" height="10" rx="2.2"/><rect x="8.5" y="21.5" width="10" height="10" rx="2.2"/><rect x="21.5" y="21.5" width="10" height="10" rx="2.2"/></g>
    <rect x="17.4" y="17.4" width="5.2" height="5.2" rx="1" transform="rotate(45 20 20)" fill="${color}"/></svg>`,
  logo: (s = 32) => `<span class="wordmark">${Brand.mark(s)}<span>Bereke</span></span>`,
  flag: () => `<svg width="22" height="15" viewBox="0 0 22 15"><rect width="22" height="15" rx="2.5" fill="#E8112D"/><g fill="#FFEF00">${Array.from({ length: 20 }, (_, i) => `<rect x="10.6" y="2" width=".8" height="2.6" transform="rotate(${i * 18} 11 7.5)"/>`).join('')}<circle cx="11" cy="7.5" r="3.1"/></g><circle cx="11" cy="7.5" r="2.1" fill="#E8112D"/><path d="M9.3 7.2h3.4M9.2 8h3.6" stroke="#FFEF00" stroke-width=".45"/></svg>`,
  idFront: () => `<svg viewBox="0 0 86 54" width="100%" height="100%"><rect width="86" height="54" rx="5" fill="#E8F1F8"/><rect width="86" height="11" rx="5" fill="#C83A3A"/><rect y="6" width="86" height="5" fill="#C83A3A"/>
    <circle cx="8" cy="5.5" r="3" fill="#F5D33A"/><rect x="14" y="3.5" width="34" height="2" rx="1" fill="#fff" opacity=".85"/><rect x="6" y="16" width="22" height="28" rx="2" fill="#B9C7D4"/>
    <circle cx="17" cy="26" r="5.5" fill="#8C9CAD"/><path d="M8.5 44c1-6 4.5-8.5 8.5-8.5s7.5 2.5 8.5 8.5Z" fill="#8C9CAD"/>
    ${[17, 23, 29, 35, 41].map((y, i) => `<rect x="33" y="${y}" width="${[40, 30, 36, 24, 32][i]}" height="2.6" rx="1.3" fill="#9FB1C2"/>`).join('')}</svg>`,
  idBack: () => `<svg viewBox="0 0 86 54" width="100%" height="100%"><rect width="86" height="54" rx="5" fill="#EEF3F7"/>
    ${[7, 12, 17, 22].map((y, i) => `<rect x="6" y="${y}" width="${[46, 38, 50, 30][i]}" height="2.4" rx="1.2" fill="#A9B8C6"/>`).join('')}<rect x="60" y="6" width="20" height="20" rx="2" fill="#fff" stroke="#C4D0DB"/>
    <rect x="4" y="32" width="78" height="18" rx="2" fill="#fff"/>${[36, 41, 46].map((y) => `<text x="7" y="${y + 2}" font-family="monospace" font-size="4.6" fill="#7C8B99">IDKGZ&lt;&lt;&lt;2150919950123&lt;&lt;&lt;&lt;</text>`).join('')}</svg>`,
  selfie: () => `<svg viewBox="0 0 54 54" width="100%" height="100%"><rect width="54" height="54" rx="27" fill="#DCE7E1"/><circle cx="27" cy="21" r="9" fill="#9AA9A1"/>
    <path d="M10 50c2-10 8.5-14 17-14s15 4 17 14Z" fill="#9AA9A1"/><rect x="29" y="32" width="15" height="10" rx="1.5" fill="#E8F1F8" stroke="#B9C7D4" stroke-width=".8" transform="rotate(-8 36 37)"/></svg>`,
};
