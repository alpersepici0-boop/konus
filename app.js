import { score, DialogEngine, isSlot, LEVELS } from './core.js';
import { STT, Mic, TTS } from './audio.js';
import { wordsSession, phrasesSession, reviewSession, placementSession, wordId, phraseId, shuffle } from './exercises.js';
import * as P from './progress.js';
import { sfx, setSfx } from './sfx.js';
import { landmarkSvg } from './landmarks.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel mod */ } },
};

// ================= Ayarlar =================
const settings = {
  kid: store.get('konus_kid', false),
  slow: store.get('konus_slow', false),
  sfx: store.get('konus_sfx', true),
};
TTS.slow = settings.slow;
setSfx(settings.sfx);
document.body.classList.toggle('kid', settings.kid);

// ================= Veri =================
let UNITS = [];
const LESSONS = {};
let ALL_WORDS = [], ALL_PHRASES = [], WORDS_BY_ID = {}, PHRASES_BY_ID = {}, UNIT_OF = {};
let PLACEMENT = null;

async function loadAll() {
  UNITS = (await (await fetch('lessons/index.json')).json()).units;
  await Promise.all(UNITS.map(async (u) => { LESSONS[u.id] = await (await fetch(`lessons/${u.id}.json`)).json(); }));
  for (const u of UNITS) {
    const L = LESSONS[u.id];
    for (const w of L.vocab) { ALL_WORDS.push(w); WORDS_BY_ID[wordId(w)] = w; UNIT_OF[wordId(w)] = u.id; }
    for (const p of L.phrases) { ALL_PHRASES.push(p); PHRASES_BY_ID[phraseId(p)] = p; UNIT_OF[phraseId(p)] = u.id; }
  }
}
const unitIds = () => UNITS.map((u) => u.id);
const cityOf = (id) => UNITS.find((u) => u.id === id)?.cityTr ?? '';
const codeOf = (id) => UNITS.find((u) => u.id === id)?.code ?? '';
const NODE_INFO = {
  words: { icon: '📒', name: 'Sözlük', hint: 'Şehrin kelimeleri' },
  phrases: { icon: '✉️', name: 'Kartpostal', hint: 'Kalıp cümleler' },
  talk: { icon: '☕', name: 'Buluşma', hint: 'Yerel rehberle sohbet' },
};

function isUnlocked(ui, node) {
  const pl = P.state().placement;
  if (pl && ui < (pl.unlockUnits ?? 0)) return true;
  const order = [];
  UNITS.forEach((u) => P.NODES.forEach((n) => order.push([u.id, n])));
  const k = ui * 3 + P.NODES.indexOf(node);
  if (k === 0) return true;
  const [pu, pn] = order[k - 1];
  return P.nodeDone(pu, pn);
}

// ================= Ortak parçalar =================
function topbar({ back = false, title = '' } = {}) {
  if (back) {
    return `<header class="bar"><button class="icon" data-act="home" aria-label="Kapat">✕</button>
      <div class="bar-title">${title}</div><span class="w40"></span></header>`;
  }
  return `<header class="bar passport-bar">
    <div class="brand"><small>PASAPORT · PASSPORT</small><b>Konuş</b></div>
    <span class="grow"></span>
    <div class="chip" title="Toplam mil">✈ <b>${P.state().xp}</b> <small>mil</small></div>
    <div class="chip" title="Günlük seri">🔥 <b>${P.streak()}</b></div>
  </header>`;
}

function tabbar(active) {
  const due = P.dueIds().length;
  const tab = (id, icon, label, badge = '') =>
    `<button class="tab ${active === id ? 'on' : ''}" data-act="${id}"><span>${icon}</span>${label}${badge}</button>`;
  return `<nav class="tabs">${tab('home', '🧭', 'Rota')}${tab('review', '🧳', 'Bavul', due ? `<i class="dot">${due}</i>` : '')}${tab('stats', '🛂', 'Pasaport')}</nav>`;
}

function bannerHtml() {
  if (STT.status === 'ready') return '';
  if (STT.status === 'error') {
    return `<div class="banner err">Konuşma motoru yüklenemedi. İlk açılışta internet gerekiyor; bağlantını kontrol edip uygulamayı yeniden aç.<br><small>${esc(STT.error)}</small></div>`;
  }
  const first = !store.get('konus_model_ok', false);
  return `<div class="banner">${first ? 'Konuşma motoru indiriliyor (yalnızca ilk sefer, ~45 MB). Sonra internetsiz çalışır.' : 'Konuşma motoru hazırlanıyor…'}
    <div class="bar-p"><i style="width:${first ? STT.percent : 100}%"></i></div></div>`;
}

function micHtml(hint = 'Dokun, konuş, tekrar dokun') {
  const ready = STT.status === 'ready';
  return `<div class="dock">
    <div class="mic-hint" id="mic-hint">${ready ? hint : 'Konuşma motoru bekleniyor…'}</div>
    <button class="mic" id="mic" data-act="mic" ${ready ? '' : 'disabled'} aria-label="Mikrofon">🎤</button>
  </div>`;
}

STT.onChange = () => {
  const el = document.getElementById('banner');
  if (el) el.innerHTML = bannerHtml();
  const b = document.getElementById('mic');
  if (b && STT.status === 'ready' && !recording) {
    b.disabled = false;
    document.getElementById('mic-hint').textContent = 'Dokun, konuş, tekrar dokun';
  }
};

function wordsHtml(r) {
  const parts = r.words.filter((w) => w.expected !== null).map((w) => {
    if (isSlot(w.expected)) return `<span class="w-slot">${esc(w.heard ?? '…')}</span>`;
    return `<span class="w-${w.status}">${esc(w.expected)}</span>`;
  });
  return `<div class="words">${parts.join(' ')}</div>`;
}

function ring(frac, size = 54, inner = '') {
  const r = (size - 8) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/></svg>
    <span>${inner}</span></div>`;
}

function toast(html) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = html;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2600);
}

// ================= Mikrofon akışı =================
let recording = false;
let onHeard = null;

async function toggleMic() {
  const btn = document.getElementById('mic');
  const hint = document.getElementById('mic-hint');
  if (!btn || STT.status !== 'ready') return;
  if (!recording) {
    speechSynthesis.cancel();
    try {
      Mic.onLevel = (lvl) => btn.style.setProperty('--lvl', String(1 + Math.min(lvl * 6, 0.6)));
      await Mic.start();
    } catch (e) {
      hint.textContent = 'Mikrofon izni gerekli: Ayarlar › Safari › Mikrofon';
      return;
    }
    recording = true;
    btn.classList.add('rec');
    btn.textContent = '■';
    hint.textContent = 'Dinliyorum… bitince dokun';
  } else {
    recording = false;
    btn.classList.remove('rec');
    btn.classList.add('busy');
    btn.textContent = '…';
    btn.disabled = true;
    hint.textContent = 'Anlıyorum…';
    const t0 = performance.now();
    const audio = await Mic.stop();
    const res = audio ? await STT.transcribe(audio) : { text: '', ms: 0 };
    const total = Math.round(performance.now() - t0);
    btn.classList.remove('busy');
    btn.textContent = '🎤';
    btn.disabled = false;
    hint.textContent = audio ? 'Dokun, konuş, tekrar dokun' : 'Ses duyamadım, biraz daha yüksek sesle dene';
    if (audio && onHeard) onHeard(res.text, total);
  }
}

// ================= Ekranlar =================
const screens = {};

// ---------- Harita ----------
screens.home = () => {
  onHeard = null;
  const st = P.state();
  const goal = st.goal;
  const tx = P.todayXP();
  const due = P.dueIds().length;
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let current = null;
  const tickets = UNITS.map((u, ui) => {
    const L = LESSONS[u.id];
    const ch = Object.values(L.characters)[0];
    const done = P.unitDone(u.id);
    const anyOpen = P.NODES.some((n) => isUnlocked(ui, n));
    const legs = P.NODES.map((n) => {
      const d = P.nodeDone(u.id, n);
      const open = isUnlocked(ui, n);
      const isNext = open && !d && !current;
      if (isNext) current = u.id;
      return `<button class="leg ${d ? 'done' : ''} ${open ? '' : 'locked'} ${isNext ? 'next' : ''}" data-act="node" data-u="${u.id}" data-n="${n}" ${open ? '' : 'aria-disabled="true"'}>
        <span class="leg-i">${d ? '✓' : open ? NODE_INFO[n].icon : '🔒'}</span><span class="leg-t">${NODE_INFO[n].name}</span></button>`;
    }).join('');
    const isCur = current === u.id;
    const date = st.nodes[u.id]?.date;
    return `<div class="stop ${done ? 'visited' : ''} ${isCur ? 'current' : ''} ${anyOpen ? '' : 'far'}">
      <div class="rail"><span class="pin">${done ? '●' : isCur ? '✈' : '○'}</span></div>
      <article class="ticket">
        <div class="stub"><small>KOD</small><b>${u.code}</b><span class="flag">${u.flag}</span><small>Ü${ui + 1}</small></div>
        <div class="tmain">
          <div class="t-art">${landmarkSvg(u.landmark)}</div>
          <div class="t-top"><small>VARIŞ · ${esc(u.city)}</small>${isCur ? '<span class="now">ŞİMDİ</span>' : ''}</div>
          <div class="t-city">${esc(u.cityTr)}</div>
          <div class="t-topic">${esc(u.titleTr)} · <i>${esc(u.title)}</i></div>
          <div class="t-guide"><span class="guide-av">${ch.avatar}</span>Rehber: <b>${esc(ch.name)}</b></div>
          <div class="legs">${legs}</div>
        </div>
        ${done ? `<div class="stamp"><b>${esc(u.city)}</b><span>VISITED</span><small>${starsText(st.nodes[u.id].talk)}</small></div>` : ''}
      </article>
    </div>`;
  }).join('');

  $app.innerHTML = `${topbar()}
  <main class="scroll">
    <div id="banner">${bannerHtml()}</div>
    ${!standalone && /iPhone|iPad/.test(navigator.userAgent) ? '<div class="banner">İpucu: ••• › Paylaş › <b>Ana Ekrana Ekle</b>; Konuş normal bir uygulama gibi açılsın.</div>' : ''}
    <div class="today">
      ${ring(tx / goal, 66, `<b>${Math.min(tx, goal)}</b><small>/${goal} mil</small>`)}
      <div class="grow"><b class="serif">Bugünkü yolculuk</b><div class="note">${tx >= goal ? 'Bugünün rotası tamam, iyi yolculuklar! 🎉' : `Hedefe ${goal - tx} mil kaldı`}</div></div>
      ${due ? `<button class="pill" data-act="review">🧳 Bavul · ${due}</button>` : ''}
    </div>
    ${!st.placement ? `<button class="visa-card" data-act="placement"><span class="visa-i">🛂</span><span class="grow"><b class="serif">Vize görüşmesi</b><div class="note">3 dakikalık seviye sınavı. Bildiğin şehirleri atla.</div></span><span class="arrow">›</span></button>` : ''}
    <div class="route-head"><span class="serif">A1 Rotası</span><small>${UNITS.filter((u) => P.unitDone(u.id)).length}/${UNITS.length} damga</small></div>
    <div class="route">${tickets}</div>
    <div class="note center route-end">A2 rotası yakında: yeni şehirler, yeni rehberler ✈</div>
  </main>
  ${tabbar('home')}`;
  const cur = document.querySelector('.stop.current');
  if (cur && !screens.home.scrolled) { screens.home.scrolled = true; cur.scrollIntoView({ block: 'center' }); }
};
const starsFor = (s) => (s >= 85 ? 3 : s >= 65 ? 2 : 1);
const starsText = (s) => '★'.repeat(starsFor(s ?? 0)) + '☆'.repeat(3 - starsFor(s ?? 0));

// ---------- Ders oturumu (alıştırmalar) ----------
let R = null;

function startSession(kind, items, meta = {}) {
  if (!items.length) { toast('Çalışılacak bir şey bulunamadı'); return go('home'); }
  R = { kind, items, i: 0, total: 0, correct: 0, xp: 0, mistakes: [], retried: new Set(), meta, answered: false, t0: Date.now(), levels: {} };
  renderExercise();
}

screens.node = (unitId, node) => {
  const L = LESSONS[unitId];
  if (node === 'words') startSession('words', wordsSession(L, ALL_WORDS), { unitId, node, title: `${cityOf(unitId)} · Sözlük`, code: codeOf(unitId) });
  else if (node === 'phrases') startSession('phrases', phrasesSession(L, ALL_PHRASES), { unitId, node, title: `${cityOf(unitId)} · Kartpostal`, code: codeOf(unitId) });
  else startTalk(unitId);
};

screens.review = () => {
  let ids = P.dueIds();
  let mode = 'due';
  if (!ids.length) { ids = P.weakIds(12).map((x) => x.id); mode = 'weak'; }
  if (!ids.length) {
    onHeard = null;
    $app.innerHTML = `${topbar()}<main class="center-col">
      <div class="big-emoji">🧳</div><h2 class="serif">Bavulun şimdilik boş</h2>
      <p class="note">Öğrendiğin kelime ve cümleler, unutmaya başlayacağın zamanda bavuluna geri gelir.</p>
      <button class="primary" data-act="home">Rotaya dön</button></main>${tabbar('review')}`;
    return;
  }
  const items = reviewSession(shuffle(ids), WORDS_BY_ID, PHRASES_BY_ID, ALL_WORDS, ALL_PHRASES, (id) => LESSONS[UNIT_OF[id]].vocab);
  startSession('review', items, { title: mode === 'due' ? 'Bavul tekrarı' : 'Gümrükte takılanlar' });
};

screens.placement = async () => {
  PLACEMENT ??= (await (await fetch('lessons/placement.json')).json()).questions;
  startSession('placement', placementSession(PLACEMENT), { title: 'Vize görüşmesi', code: '🛂' });
};

function sessionLevel() {
  const u = R.meta.unitId;
  return (u ? LESSONS[u].level : 'A1').toLowerCase();
}

function renderExercise() {
  const ex = R.items[R.i];
  R.answered = false;
  R.selected = null;
  onHeard = null;
  const pct = (R.i / R.items.length) * 100;
  let body = '';
  const audioBtn = (t) => `<button class="sound" data-act="say" data-text="${esc(t)}" aria-label="Dinle">🔊</button>`;

  if (ex.type === 'intro') {
    const w = ex.word;
    P.introduce(ex.id);
    body = `<div class="label">Yeni kelime</div>
      <div class="flash"><div class="flash-emoji">${w.emoji}</div><div class="flash-en">${esc(w.en)} ${audioBtn(w.en)}</div><div class="flash-tr">${esc(w.tr)}</div></div>
      <div class="spacer"></div><button class="primary" data-act="next-ex">Anladım</button>`;
    setTimeout(() => TTS.say(w.en), 250);
  } else if (ex.type === 'choice') {
    body = `<div class="label">${esc(ex.prompt)}</div>
      <div class="q ${ex.bigEmoji ? 'q-emoji' : ''}">${esc(ex.big)} ${ex.audio && !ex.bigEmoji ? audioBtn(ex.audio) : ''}</div>
      ${ex.audio && ex.bigEmoji ? `<button class="sound big" data-act="say" data-text="${esc(ex.audio)}">🔊</button>` : ''}
      ${ex.sub ? `<div class="sub">${esc(ex.sub)}</div>` : ''}
      <div class="opts">${ex.options.map((o, i) => `<button class="opt" data-act="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <div class="spacer"></div>`;
    if (ex.audio) setTimeout(() => TTS.say(ex.audio), 300);
  } else if (ex.type === 'pickPicture') {
    body = `<div class="label">${esc(ex.prompt)}</div>
      <button class="sound big" data-act="say" data-text="${esc(ex.audio)}">🔊</button>
      <div class="grid">${ex.options.map((o, i) => `<button class="pic" data-act="opt" data-i="${i}">${o}</button>`).join('')}</div>
      <div class="spacer"></div>`;
    setTimeout(() => TTS.say(ex.audio), 300);
  } else if (ex.type === 'order') {
    R.picked = [];
    body = `<div class="label">${esc(ex.prompt)}</div>
      <div class="sub big-sub">${esc(ex.sub)}</div>
      <div class="answer-line" id="answer-line"></div>
      <div class="tiles" id="tiles">${ex.tiles.map((t, i) => `<button class="tile" data-act="tile" data-i="${i}">${esc(t)}</button>`).join('')}</div>
      <div class="spacer"></div>
      <button class="primary" data-act="check-order" id="check" disabled>Kontrol et</button>`;
  } else if (ex.type === 'speak') {
    R.tries = 0;
    body = `<div class="label">${esc(ex.prompt)}</div>
      <div class="q">${esc(ex.text)} ${audioBtn(ex.text)}</div>
      <div class="sub">${esc(ex.sub)}</div>
      <div id="speak-result"></div>
      <div class="spacer"></div>
      ${micHtml()}
      <button class="secondary" data-act="skip-speak">Şu an konuşamıyorum</button>`;
    onHeard = (text) => handleSpeak(text);
    setTimeout(() => TTS.say(ex.text), 300);
  }

  $app.innerHTML = `${topbar({ back: true, title: esc(R.meta.title) })}
    <div class="flight"><div class="flight-line"><i style="width:${pct}%"></i></div><span class="plane" style="left:${pct}%">✈</span><span class="flight-end">${esc(R.meta.code ?? '🏁')}</span></div>
    <main class="ex">${body}</main>
    <div class="sheet" id="sheet"></div>`;
}

function answer(ok, revealHtml = '', sayText = '') {
  const ex = R.items[R.i];
  if (R.answered) return;
  R.answered = true;
  const firstTry = !R.retried.has(R.i);
  if (R.kind === 'placement') {
    R.levels[ex.lvl] = R.levels[ex.lvl] ?? { ok: 0, n: 0 };
    R.levels[ex.lvl].n++;
    if (ok) R.levels[ex.lvl].ok++;
    return setTimeout(nextExercise, 650);
  }
  if (ex.id) P.review(ex.id, ok);
  R.total++;
  if (ok) { R.correct++; if (firstTry) R.xp += 10; sfx.correct(); } else {
    sfx.wrong();
    const word = WORDS_BY_ID[ex.id]?.en ?? PHRASES_BY_ID[ex.id]?.en;
    if (word) R.mistakes.push(word);
    // Yanlış yapılan alıştırma sonda bir kez daha gelir.
    if (!R.retried.has(R.i)) { R.retried.add(R.items.length); R.items.push({ ...ex }); }
  }
  const sheet = document.getElementById('sheet');
  const praise = ['Harika!', 'Doğru!', 'Süper!', 'Aynen böyle!', 'Mükemmel!'];
  sheet.className = `sheet show ${ok ? 'ok' : 'bad'}`;
  sheet.innerHTML = `<div class="sheet-msg">${ok ? `✅ ${praise[Math.floor(Math.random() * praise.length)]}` : '❌ Doğru cevap:'}</div>
    ${revealHtml ? `<div class="sheet-reveal">${revealHtml}</div>` : ''}
    <button class="primary" data-act="next-ex">Devam</button>`;
  if (sayText) TTS.say(sayText);
}

function nextExercise() {
  speechSynthesis.cancel();
  R.i++;
  if (R.i >= R.items.length) return finishSession();
  renderExercise();
}

function handleOption(i) {
  const ex = R.items[R.i];
  if (R.answered) return;
  const ok = i === ex.answer;
  document.querySelectorAll('[data-act="opt"]').forEach((b, k) => {
    if (k === ex.answer) b.classList.add('right');
    else if (k === i) b.classList.add('wrong');
    b.disabled = true;
  });
  const correctText = ex.type === 'pickPicture' ? `${ex.options[ex.answer]} ${ex.reveal}` : ex.options[ex.answer];
  const say = ex.reveal && ex.type !== 'pickPicture' ? (ex.audioAfter ?? ex.reveal) : ex.sayOption ? ex.options[ex.answer] : ex.type === 'pickPicture' ? ex.reveal : '';
  const extra = ex.reveal && ex.type === 'choice' ? `<div class="note">${esc(ex.reveal)}</div>` : '';
  answer(ok, ok ? extra : `${esc(correctText)}${extra}`, R.kind === 'placement' ? '' : say);
}

function handleTile(i) {
  const ex = R.items[R.i];
  if (R.answered) return;
  const tile = document.querySelector(`.tile[data-i="${i}"]`);
  if (tile.classList.contains('used')) return;
  tile.classList.add('used');
  R.picked.push(i);
  sfx.tap();
  drawAnswerLine(ex);
}

function drawAnswerLine(ex) {
  document.getElementById('answer-line').innerHTML = R.picked.map((i, k) =>
    `<button class="tile in" data-act="untile" data-k="${k}">${esc(ex.tiles[i])}</button>`).join('');
  document.getElementById('check').disabled = R.picked.length !== ex.tiles.length;
}

function handleUntile(k) {
  if (R.answered) return;
  const ex = R.items[R.i];
  const i = R.picked.splice(k, 1)[0];
  document.querySelector(`.tile[data-i="${i}"]`).classList.remove('used');
  drawAnswerLine(ex);
}

function checkOrder() {
  const ex = R.items[R.i];
  const built = R.picked.map((i) => ex.tiles[i].toLowerCase()).join(' ');
  const ok = built === ex.answerWords.join(' ').toLowerCase();
  answer(ok, ok ? '' : esc(ex.answerWords.join(' ')), ex.audio);
}

function handleSpeak(text) {
  const ex = R.items[R.i];
  if (R.answered) return;
  const r = score(ex.text, text, sessionLevel());
  R.tries++;
  document.getElementById('speak-result').innerHTML = `<div class="result">${wordsHtml(r)}
    <div class="heard">Duyulan: “${esc(text)}”</div><div class="score">${r.passed ? '✅' : '🔁'} Puan: ${r.score}</div></div>`;
  if (r.passed) {
    P.countSpoken();
    if (r.score === 100) R.xp += 5;
    answer(true, `Puan: ${r.score}`);
  } else if (R.tries >= 2) {
    answer(false, esc(ex.text), ex.text);
  } else {
    sfx.wrong();
    document.getElementById('mic-hint').textContent = 'Bir kez daha dene: önce 🔊 ile dinle';
  }
}

function finishSession() {
  onHeard = null;
  const acc = R.total ? Math.round((R.correct / R.total) * 100) : 100;
  if (R.kind === 'placement') return finishPlacement();
  const bonus = 20;
  if (R.kind === 'review') P.countReview();
  if (R.meta.unitId) P.completeNode(R.meta.unitId, R.meta.node, acc);
  P.addXP(R.xp + bonus);
  const badges = P.checkBadges(unitIds());
  const uniq = [...new Set(R.mistakes)].slice(0, 4);
  showDone({
    icon: R.kind === 'review' ? '🧳' : NODE_INFO[R.meta.node]?.icon ?? '🎫',
    title: R.kind === 'review' ? 'Bavul düzenlendi!' : `${NODE_INFO[R.meta.node].name} tamam!`,
    stats: [['✈', `+${R.xp + bonus} mil`], ['🎯', `%${acc} doğru`], ['⏱️', `${Math.max(1, Math.round((Date.now() - R.t0) / 60000))} dk`]],
    mistakes: uniq, badges,
  });
}

function finishPlacement() {
  const lv = R.levels;
  const a1 = lv.a1?.ok ?? 0, a2 = lv.a2?.ok ?? 0, b1 = lv.b1?.ok ?? 0;
  let level = 'A1', unlock = 0, msg = 'Yolculuğa Londra\'dan başlamak en doğrusu. Mia seni bekliyor!';
  if (a1 >= 4) { unlock = 5; msg = 'Temelin iyi: ilk 5 şehrin kapısı açıldı, istediğinden başla.'; }
  if (a1 >= 4 && a2 >= 3) { level = 'A2'; unlock = 10; msg = 'A1 rotasındaki bütün şehirler açıldı. A2 rotası yakında.'; }
  if (a1 >= 4 && a2 >= 3 && b1 >= 2) { level = 'B1'; unlock = 10; msg = 'Seviyen B1 civarı. Şimdilik A1 buluşmalarıyla akıcılık çalışabilirsin; üst rotalar yolda.'; }
  P.setPlacement({ level, unlockUnits: unlock, date: P.today(), a1, a2, b1 });
  P.addXP(20);
  sfx.done();
  $app.innerHTML = `<main class="center-col done">
    <div class="big-stamp visa"><b>VİZE ${level}</b><span>ONAYLANDI · APPROVED</span><small>${stampDate()}</small></div>
    <h2 class="serif">Vize görüşmesi bitti</h2>
    <div class="note">A1: ${a1}/5 · A2: ${a2}/4 · B1: ${b1}/3</div>
    <p>${msg}</p><div class="spacer"></div><button class="primary" data-act="home">Rotaya git</button></main>`;
}

function showDone({ icon, title, stats, mistakes = [], badges = [], stamp = null }) {
  sfx.done();
  const hero = stamp
    ? `<div class="big-stamp"><b>${esc(stamp.city)}</b><span>${esc(stamp.line)}</span><small>${esc(stamp.date)}</small></div>`
    : `<div class="big-emoji pop">${icon}</div>`;
  $app.innerHTML = `<main class="center-col done">
    <canvas class="confetti" id="confetti"></canvas>
    ${hero}
    <h2 class="serif">${title}</h2>
    <div class="stat-row">${stats.map(([i, t]) => `<div class="stat"><span>${i}</span><b>${t}</b></div>`).join('')}</div>
    ${badges.map((b) => `<div class="badge-won"><span>${b.icon}</span><div><b>Yeni hatıra: ${esc(b.name)}</b><div class="note">${esc(b.desc)}</div></div></div>`).join('')}
    ${mistakes.length ? `<div class="work"><b>Not defterine: tekrar bak</b>${mistakes.map((w) => `<button data-act="say" data-text="${esc(w)}">🔊 ${esc(w)}</button>`).join('')}</div>` : ''}
    <div class="spacer"></div>
    <button class="primary" data-act="home">Rotaya dön</button>
  </main>`;
  confetti(document.getElementById('confetti'));
  if (badges.length) setTimeout(() => sfx.badge(), 700);
}
const stampDate = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();

function confetti(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const W = (canvas.width = innerWidth * dpr), H = (canvas.height = innerHeight * dpr);
  const g = canvas.getContext('2d');
  const colors = ['#ff9800', '#e91e63', '#2196f3', '#4caf50', '#9c27b0', '#ffc107'];
  const parts = Array.from({ length: 90 }, (_, i) => ({
    x: Math.random() * W, y: -Math.random() * H * 0.5, v: (2 + Math.random() * 3) * dpr,
    r: Math.random() * 6, c: colors[i % colors.length], s: (5 + Math.random() * 5) * dpr,
  }));
  const t0 = performance.now();
  (function frame(t) {
    const k = (t - t0) / 2600;
    if (k > 1 || !canvas.isConnected) return g.clearRect(0, 0, W, H);
    g.clearRect(0, 0, W, H);
    g.globalAlpha = 1 - k * 0.7;
    for (const p of parts) {
      p.y += p.v; p.x += Math.sin(p.y / 40 + p.r) * dpr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r + k * 10);
      g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
    }
    requestAnimationFrame(frame);
  })(t0);
}

// ---------- Sohbet (sahneli diyalog) ----------
let T = null;

function startTalk(unitId) {
  const lesson = LESSONS[unitId];
  T = { lesson, engine: new DialogEngine(lesson), chat: [], xp: 0 };
  onHeard = handleTalk;
  renderTalk();
  botSpeaks();
}

function renderTalk(talking = false) {
  const { lesson, chat } = T;
  const ch = Object.values(lesson.characters)[0];
  const u = UNITS.find((x) => x.id === lesson.id);
  $app.innerHTML = `${topbar({ back: true, title: `${esc(u.cityTr)} · Buluşma` })}
  <div class="postcard">
    <div class="pc-img">${landmarkSvg(u.landmark)}<div class="actor ${talking ? 'talking' : ''}" id="actor">${ch.avatar}</div></div>
    <div class="pc-stamp"><span>${u.flag}</span><small>${u.code}</small></div>
    <div class="pc-caption">Greetings from <b>${esc(u.city)}</b> · Rehber: ${esc(ch.name)}</div>
    <button class="slow-btn ${settings.slow ? 'on' : ''}" data-act="slow">🐢 Yavaş</button>
  </div>
  <main class="talk">
    <div class="chat" id="chat">${chat.map((m) => `<div class="msg ${m.kind}">
      ${m.kind === 'tip' ? '<span class="av">💡</span>' : ''}
      <div class="bubble">${esc(m.text)}${m.sub ? `<small>${esc(m.sub)}</small>` : ''}
      ${m.kind === 'bot' ? `<button class="mini" data-act="say-bot" data-text="${esc(m.text)}">🔊</button>` : ''}</div></div>`).join('')}</div>
    ${micHtml()}
  </main>`;
  const c = document.getElementById('chat');
  c.scrollTop = c.scrollHeight;
}

async function botSpeaks() {
  const e = T.engine;
  const ch = T.lesson.characters[e.node.speaker];
  T.chat.push({ kind: 'bot', text: e.botLine, sub: e.fill(e.node.tr) });
  renderTalk(true);
  await TTS.say(e.botLine, ch.voice);
  document.getElementById('actor')?.classList.remove('talking');
  if (e.finished) finishTalk();
}

async function handleTalk(text) {
  const e = T.engine;
  T.chat.push({ kind: 'me', text: text || '…' });
  const out = e.hear(text);
  if (out.advanced) {
    out.score.mistakes.forEach((w) => { const id = wordIdFor(w); if (id) P.review(id, false); });
    if (!out.gaveUp) { T.xp += 10; P.countSpoken(); sfx.correct(); }
    if (out.gaveUp) T.chat.push({ kind: 'tip', text: `Şöyle diyebilirsin: ${out.closest.hint}`, sub: out.closest.hintTr });
    await botSpeaks();
  } else {
    sfx.wrong();
    T.chat.push({ kind: 'tip', text: `İpucu: ${out.closest.hint}`, sub: out.closest.hintTr });
    renderTalk();
  }
}
// Sohbette yanlış söylenen kelime, ünitedeki kelime listesinde varsa tekrar listesine düşer.
const wordIdFor = (w) => { const x = ALL_WORDS.find((v) => v.en.toLowerCase() === w); return x ? wordId(x) : null; };

function finishTalk() {
  const e = T.engine;
  const avg = e.averageScore;
  const unitId = T.lesson.id;
  P.completeNode(unitId, 'talk', avg);
  const xp = T.xp + 20;
  P.addXP(xp);
  const badges = P.checkBadges(unitIds());
  const u = UNITS.find((x) => x.id === unitId);
  const unitDone = P.unitDone(unitId);
  onHeard = null;
  setTimeout(() => showDone({
    stamp: unitDone ? { city: u.city, line: `VISITED · ${starsText(avg)}`, date: stampDate() } : null,
    icon: '☕',
    title: unitDone ? `${esc(u.cityTr)} damgası pasaportunda!` : `Buluşma tamam ${starsText(avg)}`,
    stats: [['✈', `+${xp} mil`], ['🎙️', `Puan ${avg}`], ['🛂', unitDone ? 'Damga' : 'Buluşma']],
    mistakes: e.topMistakes(), badges,
  }), 500);
}

// ---------- Gelişim ----------
screens.stats = () => {
  onHeard = null;
  const st = P.state();
  const days = P.lastDaysXP(7);
  const maxXp = Math.max(st.goal, ...days.map((d) => d.xp));
  const dn = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];
  const bars = days.map((d, i) => {
    const h = Math.round((d.xp / maxXp) * 90);
    const wd = dn[new Date(d.day + 'T12:00:00').getDay()];
    return `<g><rect x="${i * 44 + 8}" y="${100 - h}" width="28" height="${h}" rx="4" class="${d.xp >= st.goal ? 'bar-ok' : 'bar'}"/>
      <text x="${i * 44 + 22}" y="116" text-anchor="middle" class="bar-t">${wd}</text>
      ${d.xp ? `<text x="${i * 44 + 22}" y="${96 - h}" text-anchor="middle" class="bar-v">${d.xp}</text>` : ''}</g>`;
  }).join('');
  const stamps = UNITS.map((u, i) => {
    const done = P.unitDone(u.id);
    const rot = [-8, 6, -3, 9, -6, 4, -10, 7, -4, 5][i % 10];
    return done
      ? `<div class="pstamp s${i % 4}" style="--r:${rot}deg"><b>${esc(u.city)}</b><span>${u.flag}</span><small>${starsText(st.nodes[u.id].talk)}</small></div>`
      : `<div class="pstamp empty"><span>${u.code}</span></div>`;
  }).join('');
  const done = UNITS.filter((u) => P.unitDone(u.id)).length;
  const acc = st.stats.answered ? Math.round((st.stats.correct / st.stats.answered) * 100) : 0;
  const weak = P.weakIds(6).map((w) => WORDS_BY_ID[w.id]?.en ?? PHRASES_BY_ID[w.id]?.en ?? w.id.slice(2)).filter(Boolean);
  $app.innerHTML = `${topbar()}
  <main class="scroll">
    <section class="idpage">
      <div class="id-top"><small>PASAPORT · PASSPORT · TÜRKİYE</small><span>🛂</span></div>
      <div class="id-body">
        <div class="photo">${settings.kid ? '🧒' : '🧑'}</div>
        <div class="id-fields">
          <div><small>Vize / Visa</small><b>${st.placement?.level ?? 'A1'}</b></div>
          <div><small>Seviye / Level</small><b>${P.level()}</b></div>
          <div><small>Toplam mil / Miles</small><b>${st.xp}</b></div>
          <div><small>Seri / Streak</small><b>${P.streak()} gün</b></div>
        </div>
      </div>
      <div class="mrz">P&lt;TUR&lt;&lt;KONUS&lt;&lt;${String(st.xp).padStart(6, '0')}&lt;&lt;A1&lt;${String(done).padStart(2, '0')}&lt;&lt;&lt;&lt;&lt;&lt;</div>
    </section>
    <div class="kpis">
      <div class="kpi"><span>📒</span><b>${P.learnedWords()}</b><small>kelime</small></div>
      <div class="kpi"><span>🛂</span><b>${done}/${UNITS.length}</b><small>damga</small></div>
      <div class="kpi"><span>🎯</span><b>%${acc}</b><small>doğruluk</small></div>
      <div class="kpi"><span>🎙️</span><b>${st.stats.spoken}</b><small>konuşma</small></div>
    </div>
    <div class="section">Damgalar</div>
    <div class="stamps">${stamps}</div>
    <div class="section">Son 7 gün (mil)</div>
    <div class="card col"><svg viewBox="0 0 308 122" class="chart">${bars}</svg>
      <div class="note">Yeşil: o günün ${st.goal} millik hedefi tamam</div></div>
    <div class="section">Hatıralar</div>
    <div class="badges">${P.BADGES.map((b) => `<div class="badge ${st.badges[b.id] ? 'got' : ''}" title="${esc(b.desc)}"><span>${b.icon}</span><small>${esc(b.name)}</small></div>`).join('')}</div>
    ${weak.length ? `<div class="section">Gümrükte takılanlar</div><div class="card col">${weak.map((w) => `<button class="row-btn" data-act="say" data-text="${esc(w)}">🔊 ${esc(w)}</button>`).join('')}
      <button class="pill" data-act="review">Bavula koy, çalış</button></div>` : ''}
    <div class="section">Ayarlar</div>
    <div class="card col">
      <div class="set-row">Çocuk modu <button class="switch ${settings.kid ? 'on' : ''}" data-act="kid"></button></div>
      <div class="set-row">Yavaş konuşma <button class="switch ${settings.slow ? 'on' : ''}" data-act="slow"></button></div>
      <div class="set-row">Ses efektleri <button class="switch ${settings.sfx ? 'on' : ''}" data-act="sfx"></button></div>
      <div class="set-row">Günlük hedef <select id="goal">${[30, 50, 80, 120].map((g) => `<option value="${g}" ${g === st.goal ? 'selected' : ''}>${g} mil</option>`).join('')}</select></div>
    </div>
    <button class="card" data-act="placement"><span class="emoji">🛂</span><span class="grow"><b>Vize görüşmesi</b><div class="note">${st.placement ? 'Seviye sınavına yeniden gir' : 'Seviye sınavı · 3 dakika'}</div></span></button>
    <button class="card" data-act="test"><span class="emoji">⏱️</span><span class="grow"><b>Motor testi</b><div class="note">Konuşma tanıma hızı ve doğruluğu</div></span></button>
    <button class="secondary danger" data-act="reset">Pasaportu sıfırla</button>
  </main>${tabbar('stats')}`;
  document.getElementById('goal').onchange = (e) => { P.setGoal(Number(e.target.value)); };
};

// ---------- Motor testi ----------
const TEST_SENTENCES = [
  'Hello, my name is Alper.',
  'I live in Usak and I work in a nature park.',
  'Could you tell me where the bus station is?',
  'I think the weather will be better tomorrow.',
  'Thirty three thousand three hundred and thirty three.',
  'She sells seashells by the seashore.',
];
const MT = { i: 0, level: 'a1', last: null, lat: [] };

screens.test = () => {
  const target = TEST_SENTENCES[MT.i];
  onHeard = (text, ms) => {
    MT.lat.push(ms);
    MT.last = { ...score(target, text, MT.level), heard: text, ms };
    screens.test();
  };
  const avg = MT.lat.length ? Math.round(MT.lat.reduce((a, b) => a + b, 0) / MT.lat.length) : null;
  $app.innerHTML = `${topbar({ back: true, title: 'Motor testi' })}
  <main class="ex">
    <div id="banner">${bannerHtml()}</div>
    <div class="row">Seviye
      <select id="level">${Object.keys(LEVELS).map((l) => `<option value="${l}" ${l === MT.level ? 'selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select>
      <span class="note">Cümle ${MT.i + 1}/${TEST_SENTENCES.length}</span></div>
    <div class="q">${esc(target)} <button class="sound" data-act="say" data-text="${esc(target)}">🔊</button></div>
    ${MT.last ? `<div class="result">${wordsHtml(MT.last)}<div class="heard">Duyulan: “${esc(MT.last.heard)}”</div>
      <div class="score">Puan: ${MT.last.score} · Süre: ${MT.last.ms} ms</div>
      <div class="note">Ortalama süre: ${avg} ms (${MT.lat.length} deneme)</div></div>` : ''}
    <div class="spacer"></div>
    <div class="row" style="justify-content:space-between">
      <button class="secondary" data-act="tprev">‹ Önceki</button>${micHtml()}<button class="secondary" data-act="tnext">Sonraki ›</button>
    </div>
  </main>`;
  document.getElementById('level').onchange = (e) => { MT.level = e.target.value; MT.last = null; screens.test(); };
};

// ================= Olaylar =================
$app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'mic') return toggleMic();
  if (recording) return;
  switch (act) {
    case 'home': speechSynthesis.cancel(); go('home'); break;
    case 'review': go('review'); break;
    case 'stats': go('stats'); break;
    case 'test': go('test'); break;
    case 'placement': go('placement'); break;
    case 'node':
      if (el.getAttribute('aria-disabled')) { toast('🔒 Bu bilet henüz açılmadı: önce önceki durağı bitir'); sfx.wrong(); break; }
      go('node', el.dataset.u, el.dataset.n); break;
    case 'say': case 'say-bot': TTS.say(el.dataset.text); break;
    case 'opt': handleOption(Number(el.dataset.i)); break;
    case 'tile': handleTile(Number(el.dataset.i)); break;
    case 'untile': handleUntile(Number(el.dataset.k)); break;
    case 'check-order': checkOrder(); break;
    case 'next-ex': nextExercise(); break;
    case 'skip-speak': answer(false, esc(R.items[R.i].text)); break;
    case 'kid':
      settings.kid = !settings.kid; store.set('konus_kid', settings.kid);
      document.body.classList.toggle('kid', settings.kid);
      el.classList.toggle('on', settings.kid);
      if (location.hash.startsWith('#stats')) screens.stats(); else screens.home();
      break;
    case 'slow':
      settings.slow = !settings.slow; TTS.slow = settings.slow; store.set('konus_slow', settings.slow);
      el.classList.toggle('on', settings.slow); break;
    case 'sfx':
      settings.sfx = !settings.sfx; setSfx(settings.sfx); store.set('konus_sfx', settings.sfx);
      el.classList.toggle('on', settings.sfx); break;
    case 'reset':
      if (confirm('Tüm ilerleme, XP ve rozetler silinsin mi?')) { P.resetAll(); go('home'); }
      break;
    case 'tprev': MT.i = (MT.i + TEST_SENTENCES.length - 1) % TEST_SENTENCES.length; MT.last = null; screens.test(); break;
    case 'tnext': MT.i = (MT.i + 1) % TEST_SENTENCES.length; MT.last = null; screens.test(); break;
  }
});

function go(name, ...args) {
  history.replaceState(null, '', name === 'home' ? '#' : `#${name}`);
  screens[name](...args);
  window.scrollTo(0, 0);
}

// ================= Başlat =================
TTS.init();
STT.init();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
loadAll().then(() => {
  // v1'deki eski ilerleme (yıldızlar) yeni haritaya taşınır.
  const old = store.get('konus_progress', null);
  if (old && !store.get('konus_migrated', false)) {
    for (const [id, sc] of Object.entries(old)) P.NODES.forEach((n) => P.completeNode(id, n, sc));
    store.set('konus_migrated', true);
  }
  screens.home();
});
