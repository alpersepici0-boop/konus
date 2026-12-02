// Şehirlerin simge yapıları: kodla çizilmiş özgün, düz illüstrasyonlar (dosya yok, çevrimdışı).
const W = 400, H = 170;
const svg = (body, sky) =>
  `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="g${sky.replace(/#/g, '')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.split(',')[0]}"/><stop offset="1" stop-color="${sky.split(',')[1] ?? sky.split(',')[0]}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g${sky.replace(/#/g, '')})"/>${body}</svg>`;
const cloud = (x, y, s = 1, o = .95) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}">
  <ellipse cx="0" cy="0" rx="22" ry="10"/><ellipse cx="16" cy="-6" rx="15" ry="11"/><ellipse cx="32" cy="1" rx="17" ry="9"/></g>`;
const sun = (x, y, r = 16, c = '#ffd166') => `<circle cx="${x}" cy="${y}" r="${r + 9}" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const water = (y, c1, c2) => `<rect y="${y}" width="${W}" height="${H - y}" fill="${c1}"/>
  ${[0, 1, 2].map((k) => `<path d="M0 ${y + 8 + k * 10} ${Array.from({ length: 9 }, (_, i) => `q25 -4 50 0`).join(' ')}" stroke="${c2}" stroke-width="2" fill="none" opacity=".6"/>`).join('')}`;
const palm = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M0 0 Q4 -30 -2 -62" stroke="#8d6e4a" stroke-width="6" fill="none" stroke-linecap="round"/>
  ${[[-34, -50], [-26, -74], [6, -80], [30, -66], [34, -46]].map(([dx, dy]) => `<path d="M-2 -62 Q${dx / 2} ${dy - 6} ${dx} ${dy}" stroke="#2e9e5b" stroke-width="7" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
const windows = (x, y, cols, rows, dx, dy, c = '#ffe9a8', w = 4, h = 5) =>
  Array.from({ length: cols * rows }, (_, i) => `<rect x="${x + (i % cols) * dx}" y="${y + Math.floor(i / cols) * dy}" width="${w}" height="${h}" fill="${c}"/>`).join('');

export const LANDMARKS = {
  // Big Ben, Westminster, Thames, kırmızı otobüs
  london: () => svg(`${cloud(40, 34)}${cloud(300, 24, .8)}
    <rect x="0" y="96" width="400" height="30" fill="#c9b48a"/>${windows(10, 102, 30, 2, 13, 10, '#8a7550', 6, 6)}
    <g fill="#d4bf8f"><rect x="226" y="40" width="34" height="90"/><rect x="230" y="26" width="26" height="16"/>
      <path d="M228 26 L243 6 L258 26Z" fill="#b89c63"/><rect x="242" y="1" width="2" height="7" fill="#b89c63"/></g>
    <circle cx="243" cy="56" r="11" fill="#fff8e6" stroke="#8a7550" stroke-width="2.5"/><path d="M243 56 V48 M243 56 L249 59" stroke="#333" stroke-width="2"/>
    ${windows(232, 76, 3, 5, 8, 10, '#8a7550', 4, 6)}
    ${water(126, '#5b8fb9', '#d6ecff')}
    <g transform="translate(60 106)"><rect width="64" height="30" rx="5" fill="#d7263d"/><rect y="12" width="64" height="2" fill="#a51b2d"/>
      ${windows(5, 4, 6, 2, 10, 13, '#cfe8ff', 7, 6)}<circle cx="14" cy="31" r="5" fill="#333"/><circle cx="50" cy="31" r="5" fill="#333"/></g>`,
    '#a9d4f5,#e3f2fd'),

  // Ha'penny Köprüsü ve renkli Gürcü kapıları
  dublin: () => svg(`${cloud(330, 30, .9)}${cloud(70, 22, .7)}
    ${[['#2f6f4f', 0], ['#c0392b', 68], ['#2d5aa0', 136], ['#e0a526', 204], ['#7b3f9e', 272], ['#1f8a8a', 340]].map(([c, x]) => `
      <rect x="${x}" y="30" width="66" height="82" fill="#b5653f"/>${windows(x + 8, 38, 3, 2, 18, 18, '#e8f1f8', 10, 12)}
      <rect x="${x + 24}" y="80" width="18" height="32" fill="${c}"/><path d="M${x + 24} 80 a9 9 0 0 1 18 0" fill="#f4e3b5"/><circle cx="${x + 38}" cy="96" r="1.5" fill="#ffd166"/>`).join('')}
    ${water(112, '#4a6d7c', '#b8d4dd')}
    <path d="M60 112 Q200 70 340 112" stroke="#f5f5f0" stroke-width="7" fill="none"/>
    <path d="M60 112 Q200 82 340 112" stroke="#f5f5f0" stroke-width="2" fill="none"/>
    <rect x="58" y="108" width="6" height="18" fill="#f5f5f0"/><rect x="336" y="108" width="6" height="18" fill="#f5f5f0"/>`,
    '#b9d7ea,#e8f1f8'),

  // Radcliffe Camera ve kuleler
  oxford: () => svg(`${sun(330, 36, 14)}${cloud(70, 30, .8)}
    ${[[30, 40], [90, 20], [300, 28], [360, 46]].map(([x, top]) => `<rect x="${x}" y="${top + 30}" width="16" height="${110 - top}" fill="#d9b779"/><path d="M${x - 2} ${top + 30} L${x + 8} ${top} L${x + 18} ${top + 30}Z" fill="#c9a35a"/>`).join('')}
    <rect x="0" y="118" width="400" height="52" fill="#7cb35a"/>
    <rect x="128" y="88" width="144" height="34" fill="#e4c88f"/>${windows(136, 94, 9, 2, 15, 13, '#8c6b3a', 6, 8)}
    <rect x="146" y="64" width="108" height="26" fill="#d9b779"/>${windows(154, 70, 7, 1, 14, 0, '#8c6b3a', 6, 14)}
    <path d="M150 64 Q200 6 250 64Z" fill="#9aa5a0"/><path d="M175 64 Q200 30 225 64" stroke="#7d8783" stroke-width="2" fill="none"/>
    <rect x="195" y="16" width="10" height="16" fill="#d9b779"/><path d="M193 16 L200 4 L207 16Z" fill="#9aa5a0"/>`,
    '#f6d9a8,#fdf1dc'),

  // Özgürlük Heykeli, silüet, sarı taksi
  newyork: () => svg(`${cloud(250, 28)}
    ${[[150, 70, 34], [186, 40, 30], [218, 60, 40], [262, 30, 26], [290, 80, 36], [328, 56, 30], [360, 74, 40]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${130 - y}" fill="#8fa3b8"/>${windows(x + 4, y + 6, Math.floor(w / 9), Math.floor((120 - y) / 12), 9, 12, '#d9e6f2', 4, 6)}`).join('')}
    <path d="M268 30 L275 6 L282 30Z" fill="#8fa3b8"/><rect x="274" y="0" width="2" height="8" fill="#8fa3b8"/>
    ${water(124, '#3f7fa8', '#bfe0f5')}
    <g fill="#4fa58b"><rect x="58" y="96" width="44" height="34" fill="#9c8c76"/><path d="M52 96 h56 l-6 -8 h-44z" fill="#b3a28a"/>
      <path d="M70 88 L74 46 L86 46 L90 88Z"/><circle cx="80" cy="40" r="8"/>
      <path d="M72 36 l-4 -8 M76 33 l-2 -9 M80 32 v-9 M84 33 l2 -9 M88 36 l4 -8" stroke="#4fa58b" stroke-width="3"/>
      <path d="M86 46 L96 14" stroke="#4fa58b" stroke-width="5" stroke-linecap="round"/><path d="M92 14 l4 -10 l4 10z" fill="#ffd166"/></g>
    <g transform="translate(300 134)"><rect width="56" height="16" rx="5" fill="#ffc72c"/><rect x="10" y="-10" width="32" height="12" rx="4" fill="#ffc72c"/>
      <rect x="14" y="-7" width="11" height="8" fill="#cfe8ff"/><rect x="28" y="-7" width="11" height="8" fill="#cfe8ff"/><circle cx="12" cy="17" r="5" fill="#333"/><circle cx="44" cy="17" r="5" fill="#333"/></g>`,
    '#9cc9ec,#e6f3fc'),

  // Opera Binası ve Harbour Köprüsü
  sydney: () => svg(`${sun(60, 34, 15)}${cloud(150, 26, .7)}
    <path d="M190 100 Q290 0 390 100" stroke="#6b7b8c" stroke-width="7" fill="none"/>
    <path d="M190 100 Q290 18 390 100" stroke="#6b7b8c" stroke-width="3" fill="none"/>
    ${Array.from({ length: 11 }, (_, i) => { const x = 205 + i * 17; const t = (x - 290) / 100; return `<line x1="${x}" y1="${100 - 82 * (1 - t * t) + 4}" x2="${x}" y2="96" stroke="#6b7b8c" stroke-width="1.5"/>`; }).join('')}
    <rect x="190" y="92" width="210" height="6" fill="#6b7b8c"/><rect x="186" y="78" width="12" height="30" fill="#c2b49a"/><rect x="378" y="78" width="12" height="30" fill="#c2b49a"/>
    ${water(106, '#2b7bb9', '#bfe3f7')}
    <rect x="30" y="96" width="150" height="14" fill="#e9dcc3"/>
    <g fill="#fbfbf7" stroke="#d9d4c6" stroke-width="1.5">
      <path d="M40 98 Q60 40 96 30 Q86 70 92 98Z"/><path d="M70 98 Q92 50 124 40 Q116 74 120 98Z"/>
      <path d="M100 98 Q122 58 150 52 Q144 80 148 98Z"/><path d="M128 98 Q146 70 170 66 Q166 86 170 98Z"/></g>`,
    '#8ccbf0,#e3f4fd'),

  // Kayalık üstündeki kale
  edinburgh: () => svg(`${cloud(60, 30)}${cloud(280, 40, .9)}${cloud(200, 18, .6)}
    <path d="M60 170 L90 104 L150 92 L250 90 L320 100 L360 170Z" fill="#6f6a5e"/><path d="M100 120 L130 108 M280 112 L300 130 M180 110 L200 124" stroke="#59544a" stroke-width="3"/>
    <g fill="#8e8a80"><rect x="120" y="62" width="170" height="32"/><rect x="150" y="38" width="40" height="30"/><rect x="236" y="46" width="32" height="22"/>
      ${Array.from({ length: 17 }, (_, i) => `<rect x="${120 + i * 10}" y="56" width="6" height="7"/>`).join('')}
      ${Array.from({ length: 5 }, (_, i) => `<rect x="${150 + i * 8}" y="32" width="5" height="7"/>`).join('')}</g>
    <rect x="166" y="16" width="2" height="22" fill="#555"/><path d="M168 16 h18 l-4 5 4 5 h-18z" fill="#1f5fae"/><path d="M168 16 l18 10 M186 16 l-18 10" stroke="#fff" stroke-width="2"/>
    ${windows(132, 70, 9, 2, 17, 11, '#3d3a33', 5, 7)}
    <rect x="0" y="140" width="400" height="30" fill="#5e8c4a"/>`,
    '#a8bccd,#dde6ee'),

  // Buzdağları, araştırma istasyonu, güney ışıkları, penguenler
  antarctica: () => svg(`
    <path d="M0 40 Q100 10 200 44 T400 30" stroke="#7ef0c3" stroke-width="16" fill="none" opacity=".45"/>
    <path d="M0 58 Q120 28 220 60 T400 50" stroke="#b48cf0" stroke-width="10" fill="none" opacity=".35"/>
    ${Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 71) % 400}" cy="${(i * 29) % 70 + 6}" r="1.2" fill="#fff"/>`).join('')}
    <path d="M0 110 L50 70 L90 96 L140 60 L190 104Z" fill="#e8f4fb"/><path d="M50 70 L70 100 L90 96Z M140 60 L150 104 L190 104Z" fill="#c4e0f0"/>
    ${water(112, '#24557a', '#7fb3d5')}
    <path d="M0 132 Q200 118 400 134 V170 H0Z" fill="#f4fafd"/>
    <g transform="translate(250 98)"><rect width="70" height="30" rx="3" fill="#e8613c"/><rect x="8" y="8" width="12" height="10" fill="#cfe8ff"/><rect x="28" y="8" width="12" height="10" fill="#cfe8ff"/><rect x="50" y="12" width="12" height="18" fill="#a83d17"/>
      <rect x="64" y="-24" width="2" height="24" fill="#666"/><circle cx="65" cy="-26" r="4" fill="#ddd"/></g>
    ${[[110, 144], [128, 148], [350, 146]].map(([x, y]) => `<g transform="translate(${x} ${y})"><ellipse rx="6" ry="9" fill="#222"/><ellipse rx="3.6" ry="6.5" cy="1.5" fill="#fff"/><path d="M-1 -6 l2 2 -2 1z" fill="#f4a261"/></g>`).join('')}`,
    '#0f1d3a,#3a5a8a'),

  // Renkli cankurtaran kulesi, palmiyeler, art deco otel
  miami: () => svg(`${sun(340, 38, 16, '#ffb347')}
    <rect x="200" y="54" width="120" height="66" fill="#ffd6e0"/><rect x="200" y="54" width="120" height="8" fill="#5ec8c8"/>
    ${windows(210, 70, 6, 3, 18, 15, '#5ec8c8', 10, 8)}<rect x="248" y="38" width="24" height="18" fill="#ffd6e0"/><text x="260" y="51" font-size="9" text-anchor="middle" fill="#e75480" font-family="sans-serif" font-weight="bold">HOTEL</text>
    ${water(104, '#2ec4d6', '#c9f4fa')}
    <path d="M0 122 Q200 110 400 124 V170 H0Z" fill="#f7deac"/>
    ${palm(40, 128, .9)}${palm(372, 132, .8)}
    <g transform="translate(120 96)"><path d="M-6 50 L2 22 M42 50 L34 22" stroke="#b07a4a" stroke-width="4"/>
      <rect x="-4" y="0" width="44" height="24" fill="#ff6b6b"/><rect x="-4" y="8" width="44" height="8" fill="#ffd166"/><rect x="-4" y="16" width="44" height="8" fill="#4ecdc4"/>
      <path d="M-8 0 L18 -16 L44 0Z" fill="#5f4bb6"/><rect x="18" y="-26" width="2" height="12" fill="#666"/><path d="M20 -26 h12 l-3 4 3 4 h-12z" fill="#ff6b6b"/></g>`,
    '#ffb38a,#ffe5c4'),

  // Kırmızı teleferik, tepeler, liman
  wellington: () => svg(`${cloud(70, 28)}${cloud(250, 22, .7)}
    <path d="M0 110 Q60 50 140 60 T260 40 T400 70 V170 H0Z" fill="#6fae5c"/>
    <path d="M0 130 Q100 96 200 110 T400 104 V170 H0Z" fill="#4f9150"/>
    ${[[60, 76, '#f4a261'], [100, 70, '#e9c46a'], [150, 62, '#ffffff'], [300, 54, '#e76f51'], [340, 62, '#ffffff']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="22" height="16" fill="${c}"/><path d="M${x - 2} ${y} L${x + 11} ${y - 9} L${x + 24} ${y}Z" fill="#7a4b3a"/>`).join('')}
    <path d="M110 150 L330 38" stroke="#555" stroke-width="2"/>
    <g transform="translate(210 98) rotate(-27)"><rect x="-22" y="-14" width="44" height="26" rx="3" fill="#d62828"/>${windows(-18, -10, 4, 1, 10, 0, '#cfe8ff', 7, 9)}<rect x="-22" y="6" width="44" height="3" fill="#a51b1b"/></g>
    ${water(146, '#2f6f9f', '#b8d8ef')}`,
    '#9fd0f0,#e4f3fc'),

  // Tower Bridge ve London Eye, gün batımı
  londonsunset: () => svg(`${sun(300, 70, 22, '#ff9f5a')}
    <circle cx="330" cy="70" r="48" fill="none" stroke="#5a4a6a" stroke-width="3"/>
    ${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<line x1="330" y1="70" x2="${330 + 48 * Math.cos(a)}" y2="${70 + 48 * Math.sin(a)}" stroke="#5a4a6a" stroke-width="1"/><circle cx="${330 + 48 * Math.cos(a)}" cy="${70 + 48 * Math.sin(a)}" r="3" fill="#5a4a6a"/>`; }).join('')}
    <path d="M310 124 L330 70 L350 124" stroke="#5a4a6a" stroke-width="4" fill="none"/>
    <g fill="#4a3f5c"><rect x="70" y="40" width="30" height="80"/><rect x="190" y="40" width="30" height="80"/>
      <path d="M66 40 L85 12 L104 40Z"/><path d="M186 40 L205 12 L224 40Z"/>
      <rect x="100" y="50" width="90" height="7"/><rect x="0" y="100" width="70" height="8"/><rect x="220" y="100" width="90" height="8"/><rect x="100" y="100" width="90" height="6"/></g>
    <path d="M0 100 Q35 60 70 64 M220 64 Q265 60 310 100" stroke="#4a3f5c" stroke-width="3" fill="none"/>
    ${windows(78, 52, 2, 4, 9, 14, '#ffcf8a', 4, 7)}${windows(198, 52, 2, 4, 9, 14, '#ffcf8a', 4, 7)}
    ${water(118, '#6a5a8c', '#ffb38a')}`,
    '#ff8f6b,#ffd29c'),
};

export const landmarkSvg = (name) => (LANDMARKS[name] ?? LANDMARKS.london)();
