// Sohbet ekranlarının arka plan sahneleri: kodla çizilmiş özgün düz illüstrasyonlar (dosya yok).
const W = 400, H = 170;
const svg = (body, sky = '#bfe3ff') =>
  `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="${W}" height="${H}" fill="${sky}"/>${body}</svg>`;
const sun = (x, y, r = 18) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd54f"/><circle cx="${x}" cy="${y}" r="${r + 8}" fill="#ffd54f" opacity=".25"/>`;
const cloud = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".95">
  <ellipse cx="0" cy="0" rx="22" ry="11"/><ellipse cx="16" cy="-6" rx="16" ry="12"/><ellipse cx="32" cy="1" rx="18" ry="10"/></g>`;
const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <rect x="-4" y="-6" width="8" height="30" rx="2" fill="#8d6e63"/>
  <circle cx="0" cy="-20" r="20" fill="#66bb6a"/><circle cx="-12" cy="-10" r="13" fill="#4caf50"/><circle cx="12" cy="-12" r="14" fill="#43a047"/></g>`;
const win = (x, y, w = 50, h = 40, sky = '#bfe3ff') => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${sky}" stroke="#fff" stroke-width="4"/>
  <line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#fff" stroke-width="3"/><line x1="${x}" y1="${y + h / 2}" x2="${x + w}" y2="${y + h / 2}" stroke="#fff" stroke-width="3"/></g>`;

export const SCENES = {
  park: () => svg(`${sun(340, 36)}${cloud(60, 40)}${cloud(220, 28, .8)}
    <path d="M0 120 Q100 95 200 118 T400 110 V170 H0Z" fill="#8bc34a"/><path d="M0 140 Q120 125 240 142 T400 135 V170 H0Z" fill="#7cb342"/>
    ${tree(48, 110, 1.1)}${tree(360, 112, .9)}
    <g><rect x="150" y="120" width="80" height="6" rx="2" fill="#a1887f"/><rect x="155" y="126" width="5" height="14" fill="#795548"/><rect x="220" y="126" width="5" height="14" fill="#795548"/><rect x="150" y="108" width="80" height="5" rx="2" fill="#a1887f"/></g>`),
  livingroom: () => svg(`<rect y="128" width="${W}" height="42" fill="#d7ccc8"/>${win(40, 30, 70, 56, '#bfe3ff')}
    <rect x="250" y="20" width="56" height="42" rx="3" fill="#fff3e0" stroke="#a1887f" stroke-width="4"/><circle cx="270" cy="38" r="7" fill="#ffab91"/><circle cx="286" cy="38" r="7" fill="#90caf9"/><rect x="262" y="46" width="32" height="10" rx="3" fill="#ce93d8"/>
    <rect x="200" y="96" width="150" height="40" rx="12" fill="#5c6bc0"/><rect x="200" y="84" width="150" height="24" rx="10" fill="#7986cb"/>
    <rect x="130" y="112" width="44" height="22" rx="3" fill="#8d6e63"/><circle cx="152" cy="106" r="6" fill="#ffcc80"/>`, '#fff8e1'),
  bedroom: () => svg(`<rect y="130" width="${W}" height="40" fill="#bcaaa4"/>${win(290, 24, 64, 52, '#ffcc80')}${sun(322, 62, 10)}
    <rect x="40" y="96" width="170" height="40" rx="8" fill="#90caf9"/><rect x="40" y="88" width="50" height="20" rx="8" fill="#fff"/><rect x="34" y="70" width="12" height="70" rx="3" fill="#8d6e63"/>
    <rect x="230" y="100" width="40" height="36" rx="3" fill="#a1887f"/><circle cx="250" cy="86" r="14" fill="#fff" stroke="#e53935" stroke-width="3"/><line x1="250" y1="86" x2="250" y2="78" stroke="#333" stroke-width="2"/><line x1="250" y1="86" x2="256" y2="88" stroke="#333" stroke-width="2"/>`, '#e8eaf6'),
  cafe: () => svg(`<rect y="128" width="${W}" height="42" fill="#a1887f"/><rect y="0" width="${W}" height="18" fill="#d84315"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${i * 50} 18 h50 v10 a25 10 0 0 1 -50 0z" fill="${i % 2 ? '#fff' : '#ff7043'}"/>`).join('')}
    <rect x="30" y="52" width="110" height="60" rx="4" fill="#4e342e"/><text x="85" y="76" font-size="12" fill="#fff" text-anchor="middle" font-family="sans-serif">MENU</text>
    <line x1="45" y1="88" x2="125" y2="88" stroke="#bcaaa4" stroke-width="2"/><line x1="45" y1="98" x2="110" y2="98" stroke="#bcaaa4" stroke-width="2"/>
    <rect x="230" y="100" width="130" height="10" rx="3" fill="#6d4c41"/><rect x="290" y="110" width="8" height="24" fill="#5d4037"/>
    <rect x="252" y="86" width="16" height="14" rx="3" fill="#fff"/><rect x="320" y="84" width="14" height="16" rx="3" fill="#ffccbc"/>`, '#ffe0b2'),
  shop: () => svg(`<rect y="130" width="${W}" height="40" fill="#cfd8dc"/>
    <line x1="30" y1="40" x2="190" y2="40" stroke="#9e9e9e" stroke-width="4"/>
    ${[['#ef5350', 45], ['#42a5f5', 85], ['#66bb6a', 125], ['#ffca28', 165]].map(([c, x]) => `<path d="M${x} 42 l-16 10 v40 h32 v-40z" fill="${c}"/>`).join('')}
    <rect x="240" y="60" width="120" height="76" rx="4" fill="#eceff1" stroke="#b0bec5" stroke-width="3"/><rect x="252" y="72" width="40" height="52" fill="#b0bec5"/><rect x="306" y="72" width="40" height="52" fill="#b0bec5"/>
    <text x="300" y="30" font-size="14" fill="#5c6bc0" text-anchor="middle" font-family="sans-serif" font-weight="bold">SALE</text>`, '#f3e5f5'),
  street: () => svg(`${cloud(300, 30)}<rect y="120" width="${W}" height="50" fill="#9e9e9e"/><rect y="142" width="${W}" height="4" fill="#fff" opacity=".7"/>
    <rect x="20" y="40" width="70" height="80" fill="#ffab91"/>${win(32, 56, 18, 18, '#e3f2fd')}${win(60, 56, 18, 18, '#e3f2fd')}<text x="55" y="50" font-size="10" text-anchor="middle" font-family="sans-serif">BANK</text>
    <path d="M110 60 L160 36 L210 60 Z" fill="#cfd8dc"/><rect x="114" y="60" width="92" height="60" fill="#eceff1"/>${[124, 146, 168, 190].map((x) => `<rect x="${x}" y="66" width="8" height="50" fill="#b0bec5"/>`).join('')}
    <rect x="330" y="70" width="6" height="50" fill="#616161"/><rect x="316" y="58" width="34" height="14" rx="2" fill="#43a047"/><path d="M346 58 l8 7 -8 7z" fill="#43a047"/>
    ${tree(260, 102, .8)}`),
  snow: () => svg(`${cloud(60, 34)}${cloud(250, 24, .7)}
    <path d="M0 110 L70 60 L130 100 L200 50 L280 104 L340 70 L400 100 V170 H0Z" fill="#e3f2fd"/><path d="M0 130 Q200 110 400 132 V170 H0Z" fill="#fff"/>
    ${Array.from({ length: 24 }, (_, i) => `<circle cx="${(i * 67) % 400}" cy="${(i * 37) % 110}" r="2" fill="#fff"/>`).join('')}
    <ellipse cx="320" cy="140" rx="40" ry="8" fill="#b3e5fc"/>`, '#b3d4f5'),
  beach: () => svg(`${sun(60, 40)}${cloud(250, 34, .8)}<rect y="90" width="${W}" height="40" fill="#4fc3f7"/>
    <path d="M0 96 q25 -6 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>
    <path d="M0 122 Q200 106 400 124 V170 H0Z" fill="#ffe082"/>
    <path d="M330 140 L330 70" stroke="#795548" stroke-width="3"/><path d="M290 80 Q330 40 370 80Z" fill="#ef5350"/><path d="M310 80 Q330 50 350 80Z" fill="#fff"/>
    <circle cx="120" cy="140" r="10" fill="#fff"/><path d="M110 140 h20 M120 130 v20" stroke="#e53935" stroke-width="3"/>`),
  house: () => svg(`${sun(350, 34)}${cloud(80, 30, .8)}<rect y="128" width="${W}" height="42" fill="#8bc34a"/>
    <rect x="110" y="66" width="160" height="66" fill="#ffccbc"/><path d="M96 70 L190 22 L284 70Z" fill="#d84315"/>
    <rect x="174" y="92" width="30" height="40" rx="3" fill="#6d4c41"/><circle cx="198" cy="113" r="2" fill="#ffd54f"/>${win(124, 80, 36, 28, '#e3f2fd')}${win(222, 80, 36, 28, '#e3f2fd')}
    ${[40, 56, 72, 310, 326, 342].map((x, i) => `<circle cx="${x}" cy="${126 - (i % 2) * 4}" r="7" fill="${['#f06292', '#ffd54f', '#ba68c8'][i % 3]}"/>`).join('')}`),
  city: () => svg(`${sun(60, 36)}${cloud(200, 30)}
    ${[[20, 60, '#90a4ae'], [70, 40, '#78909c'], [120, 70, '#b0bec5'], [260, 50, '#90a4ae'], [320, 30, '#78909c'], [360, 64, '#b0bec5']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="44" height="${130 - y}" fill="${c}"/>`).join('')}
    <rect x="176" y="70" width="70" height="60" rx="4" fill="#ef5350"/><text x="211" y="96" font-size="11" fill="#fff" text-anchor="middle" font-family="sans-serif" font-weight="bold">CINEMA</text>
    <rect y="128" width="${W}" height="42" fill="#a5d6a7"/><path d="M150 150 h100" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".6"/>`),
};

export const sceneSvg = (name) => (SCENES[name] ?? SCENES.park)();
