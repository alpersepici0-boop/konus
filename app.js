import { score, DialogEngine, MistakeBook, isSlot, LEVELS } from './core.js';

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
};
document.body.classList.toggle('kid', settings.kid);

// ================= Konuşma tanıma (Whisper, worker) =================
const STT = {
  worker: null, status: 'idle', percent: 0, error: '', files: {}, pending: new Map(), nextId: 1,
  init() {
    this.worker = new Worker('./stt-worker.js', { type: 'module' });
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'progress') {
        this.files[m.file] = m;
        const vals = Object.values(this.files);
        const loaded = vals.reduce((a, f) => a + (f.loaded || 0), 0);
        const total = vals.reduce((a, f) => a + (f.total || 0), 0);
        this.percent = total ? Math.round((loaded / total) * 100) : 0;
        this.status = 'loading';
        refreshBanner();
      } else if (m.type === 'ready') {
        this.status = 'ready';
        store.set('konus_model_ok', true);
        refreshBanner();
        refreshMic();
      } else if (m.type === 'error') {
        this.status = 'error';
        this.error = m.message;
        refreshBanner();
      } else if (m.type === 'result') {
        const p = this.pending.get(m.id);
        if (p) { this.pending.delete(m.id); p(m); }
      }
    };
    this.status = 'loading';
    this.worker.postMessage({ type: 'load' });
  },
  transcribe(audio) {
    return new Promise((resolve) => {
      const id = this.nextId++;
      this.pending.set(id, resolve);
      this.worker.postMessage({ type: 'transcribe', id, audio }, [audio.buffer]);
    });
  },
};

// ================= Mikrofon =================
// Her kayıtta açılır, bitince kapanır: iOS'ta mikrofon açıkken ses kulaklığa (ahize) yönlenir,
// kapatınca karakterlerin sesi hoparlörden normal duyulur.
const Mic = {
  ctx: null, stream: null, src: null, proc: null, chunks: [], onLevel: null,
  async start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.proc = this.ctx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.proc.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(d));
      if (this.onLevel) {
        let s = 0;
        for (let i = 0; i < d.length; i += 16) s += d[i] * d[i];
        this.onLevel(Math.sqrt(s / (d.length / 16)));
      }
    };
    this.src.connect(this.proc);
    this.proc.connect(this.ctx.destination);
  },
  async stop() {
    try { this.src?.disconnect(); this.proc?.disconnect(); } catch { /* yok say */ }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    const len = this.chunks.reduce((a, c) => a + c.length, 0);
    const sr = this.ctx.sampleRate;
    if (len < sr * 0.25) return null; // çok kısa
    const all = new Float32Array(len);
    let o = 0;
    for (const c of this.chunks) { all.set(c, o); o += c.length; }
    // Sessizlik kontrolü: Whisper sessizlikte uydurma kelime üretebilir.
    let peak = 0;
    for (let i = 0; i < all.length; i += 8) peak = Math.max(peak, Math.abs(all[i]));
    if (peak < 0.015) return null;
    // 16 kHz'e dönüştür
    const outLen = Math.ceil((len * 16000) / sr);
    const off = new OfflineAudioContext(1, outLen, 16000);
    const buf = off.createBuffer(1, len, sr);
    buf.copyToChannel(all, 0);
    const node = off.createBufferSource();
    node.buffer = buf;
    node.connect(off.destination);
    node.start();
    const rendered = await off.startRendering();
    this.ctx.suspend().catch(() => {});
    return new Float32Array(rendered.getChannelData(0));
  },
};

// ================= Seslendirme =================
const TTS = {
  voices: [],
  init() {
    const load = () => { this.voices = speechSynthesis.getVoices(); };
    load();
    speechSynthesis.onvoiceschanged = load;
  },
  pick(lang) {
    const exact = this.voices.filter((v) => v.lang.replace('_', '-') === lang);
    const pool = exact.length ? exact : this.voices.filter((v) => v.lang.startsWith('en'));
    const fav = ['Samantha', 'Daniel', 'Karen', 'Moira', 'Serena', 'Arthur', 'Ava', 'Allison', 'Google'];
    return pool.find((v) => fav.some((f) => v.name.includes(f)) && /enhanced|premium/i.test(v.name))
      || pool.find((v) => fav.some((f) => v.name.includes(f)))
      || pool.find((v) => v.localService) || pool[0] || null;
  },
  say(text, voice = {}) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voice.locale || 'en-US';
      const v = this.pick(u.lang);
      if (v) u.voice = v;
      u.pitch = voice.pitch ?? 1;
      u.rate = ((voice.rate ?? 0.45) / 0.45) * 0.92 * (settings.slow ? 0.7 : 1);
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      u.onend = finish; u.onerror = finish;
      // iOS bazen onend göndermez: metin uzunluğuna göre güvenlik süresi.
      setTimeout(finish, 1500 + text.length * (settings.slow ? 130 : 90));
      speechSynthesis.speak(u);
    });
  },
  unlock() {
    if (this.unlocked || !('speechSynthesis' in window)) return;
    this.unlocked = true;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  },
};
document.addEventListener('pointerdown', () => TTS.unlock(), { once: true, capture: true });

// ================= Veri =================
let UNITS = [];
const lessonCache = {};
async function loadLesson(id) {
  if (!lessonCache[id]) lessonCache[id] = await (await fetch(`lessons/${id}.json`)).json();
  return lessonCache[id];
}
const progress = () => store.get('konus_progress', {});

// ================= Ortak parçalar =================
function header(title, { back = false, slow = false } = {}) {
  return `<header>
    ${back ? '<button class="back" data-act="home" aria-label="Geri">‹</button>' : ''}
    ${back ? `<h2>${title}</h2>` : `<h1>${title}</h1>`}
    ${slow ? `<div class="toggle">Yavaş <button class="switch ${settings.slow ? 'on' : ''}" data-act="slow" aria-label="Yavaş konuşma"></button></div>` : ''}
    ${!back ? `<div class="toggle">${settings.kid ? 'Çocuk' : 'Yetişkin'} <button class="switch ${settings.kid ? 'on' : ''}" data-act="kid" aria-label="Çocuk modu"></button></div>` : ''}
  </header>`;
}

function bannerHtml() {
  if (STT.status === 'ready') return '';
  if (STT.status === 'error') {
    return `<div class="banner err">Konuşma motoru yüklenemedi. İlk açılışta internet gerekiyor; bağlantını kontrol edip sayfayı yenile.<br><small>${esc(STT.error)}</small></div>`;
  }
  const first = !store.get('konus_model_ok', false);
  return `<div class="banner">${first ? 'Konuşma motoru indiriliyor (yalnızca ilk sefer, ~45 MB). Sonra internetsiz çalışır.' : 'Konuşma motoru hazırlanıyor…'}
    <div class="bar"><i style="width:${first ? STT.percent : 100}%"></i></div></div>`;
}
function refreshBanner() {
  const el = document.getElementById('banner');
  if (el) el.innerHTML = bannerHtml();
}

function micHtml() {
  return `<div class="dock">
    <div class="mic-hint" id="mic-hint">${STT.status === 'ready' ? 'Dokun, konuş, tekrar dokun' : 'Konuşma motoru bekleniyor…'}</div>
    <button class="mic" id="mic" data-act="mic" ${STT.status === 'ready' ? '' : 'disabled'} aria-label="Mikrofon">🎤</button>
  </div>`;
}
function refreshMic() {
  const b = document.getElementById('mic');
  if (b && STT.status === 'ready' && !recording) {
    b.disabled = false;
    document.getElementById('mic-hint').textContent = 'Dokun, konuş, tekrar dokun';
  }
}

function wordsHtml(r) {
  const parts = r.words.filter((w) => w.expected !== null).map((w) => {
    if (isSlot(w.expected)) return `<span class="w-slot">${esc(w.heard ?? '…')}</span>`;
    return `<span class="w-${w.status}">${esc(w.expected)}</span>`;
  });
  return `<div class="words">${parts.join(' ')}</div>`;
}

// ================= Mikrofon akışı =================
let recording = false;
let onHeard = null; // aktif ekranın sonuç işleyicisi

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

screens.home = async () => {
  onHeard = null;
  if (!UNITS.length) UNITS = (await (await fetch('lessons/index.json')).json()).units;
  const prog = progress();
  const mistakes = MistakeBook.top(5);
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  $app.innerHTML = `${header('Konuş')}
  <main>
    <div id="banner">${bannerHtml()}</div>
    ${!standalone && /iPhone|iPad/.test(navigator.userAgent) ? '<div class="banner">İpucu: Paylaş düğmesine (□↑) dokunup <b>Ana Ekrana Ekle</b> de; Konuş normal bir uygulama gibi açılsın.</div>' : ''}
    <div class="section">A1 · Başlangıç</div>
    ${UNITS.map((u, i) => {
      const best = prog[u.id];
      const stars = best == null ? '' : '⭐'.repeat(best >= 85 ? 3 : best >= 65 ? 2 : 1);
      return `<button class="card" data-act="lesson" data-id="${u.id}">
        <span class="emoji">${u.avatar}</span>
        <span class="grow"><div class="t">Ünite ${i + 1} · ${esc(u.titleTr)}</div><div class="s">${esc(u.title)}</div></span>
        <span class="stars">${stars}</span></button>`;
    }).join('')}
    <div class="section">Araçlar</div>
    <div class="card"><span class="emoji">📒</span><span class="grow"><div class="t">Hata defterim</div>
      <div class="s">${mistakes.length ? mistakes.map((m) => `${esc(m.word)} (${m.count})`).join(', ') : 'Henüz hata yok'}</div></span></div>
    <button class="card" data-act="test"><span class="emoji">⏱️</span><span class="grow"><div class="t">Motor testi</div>
      <div class="s">Konuşma tanıma hızı ve puan doğruluğu</div></span></button>
  </main>`;
};

// ---------- Ünite ----------
let L = null; // aktif ünite durumu

screens.lesson = async (id) => {
  const lesson = await loadLesson(id);
  L = { lesson, step: 'learn', i: 0, result: null, engine: null, chat: [] };
  renderLearn();
};

function renderLearn() {
  const { lesson, i, result } = L;
  const p = lesson.phrases[i];
  const last = i === lesson.phrases.length - 1;
  onHeard = (text) => {
    const r = score(p.en, text, lesson.level.toLowerCase());
    r.mistakes.forEach((w) => MistakeBook.add(w, p.en));
    L.result = { ...r, heard: text };
    renderLearn();
  };
  $app.innerHTML = `${header(`${esc(lesson.titleTr)} · Öğren`, { back: true, slow: true })}
  <main>
    <div class="progress"><i style="width:${((i + 1) / lesson.phrases.length) * 100}%"></i></div>
    <div class="phrase">${esc(p.en)}</div>
    <div class="tr">${esc(p.tr)}</div>
    <button class="listen" data-act="say" data-text="${esc(p.en)}">🔊 Dinle</button>
    ${result ? `<div class="result">${wordsHtml(result)}<div class="heard">Duyulan: “${esc(result.heard)}”</div>
      <div class="score">${result.passed ? '✅' : '🔁'} Puan: ${result.score}</div></div>` : ''}
    <div class="spacer"></div>
    ${micHtml()}
    <button class="primary" data-act="next">${last ? `${esc(Object.values(lesson.characters)[0].name)} ile konuş →` : result?.passed ? 'Sonraki →' : 'Geç →'}</button>
  </main>`;
}

function nextPhrase() {
  if (L.i < L.lesson.phrases.length - 1) {
    L.i++; L.result = null; renderLearn();
    TTS.say(L.lesson.phrases[L.i].en);
  } else {
    startTalk();
  }
}

function startTalk() {
  L.step = 'talk';
  L.engine = new DialogEngine(L.lesson);
  L.chat = [];
  onHeard = handleTalk;
  renderTalk();
  botSpeaks();
}

function renderTalk() {
  const { lesson, chat } = L;
  $app.innerHTML = `${header(`${esc(lesson.titleTr)} · Konuş`, { back: true, slow: true })}
  <main>
    <div class="chat" id="chat">${chat.map((m) => `<div class="msg ${m.kind}">
      ${m.kind !== 'me' ? `<span class="av">${m.av}</span>` : ''}
      <div class="bubble">${esc(m.text)}${m.sub ? `<small>${esc(m.sub)}</small>` : ''}</div></div>`).join('')}</div>
    ${micHtml()}
  </main>`;
  const c = document.getElementById('chat');
  c.scrollTop = c.scrollHeight;
}

async function botSpeaks() {
  const e = L.engine;
  const ch = L.lesson.characters[e.node.speaker];
  L.chat.push({ kind: 'bot', av: ch.avatar, text: e.botLine, sub: e.fill(e.node.tr) });
  renderTalk();
  await TTS.say(e.botLine, ch.voice);
  if (e.finished) finishLesson();
}

async function handleTalk(text) {
  const e = L.engine;
  L.chat.push({ kind: 'me', text: text || '…' });
  const out = e.hear(text);
  if (out.advanced) {
    out.score.mistakes.forEach((w) => MistakeBook.add(w, out.example));
    if (out.gaveUp) L.chat.push({ kind: 'tip', av: '💡', text: `Şöyle diyebilirsin: ${out.closest.hint}`, sub: out.closest.hintTr });
    await botSpeaks();
  } else {
    // Konuşma sırasında düzeltme yok, sadece ipucu.
    L.chat.push({ kind: 'tip', av: '💡', text: `İpucu: ${out.closest.hint}`, sub: out.closest.hintTr });
    renderTalk();
  }
}

function finishLesson() {
  const e = L.engine;
  const avg = e.averageScore;
  const prog = progress();
  prog[L.lesson.id] = Math.max(prog[L.lesson.id] ?? 0, avg);
  store.set('konus_progress', prog);
  const stars = avg >= 85 ? 3 : avg >= 65 ? 2 : 1;
  const mistakes = e.topMistakes();
  const r = L.lesson.reward;
  onHeard = null;
  setTimeout(() => {
    $app.innerHTML = `<main class="reward">
      <canvas class="confetti" id="confetti"></canvas>
      <div class="sticker">${r.sticker}</div>
      <h2>${esc(r.titleTr)}</h2>
      <div class="tr">${esc(r.title)}</div>
      <div class="big-stars">${'⭐'.repeat(stars)}</div>
      <div>Ortalama puan: <b>${avg}</b></div>
      ${mistakes.length ? `<div class="work"><b>Üzerinde çalışalım</b>
        ${mistakes.map((w) => `<button data-act="say" data-text="${esc(w)}">🔊 ${esc(w)}</button>`).join('')}</div>` : ''}
      <div class="spacer"></div>
      <button class="primary" data-act="home">Devam</button>
    </main>`;
    confetti(document.getElementById('confetti'));
  }, 600);
}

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

// ---------- Motor testi ----------
const TEST_SENTENCES = [
  'Hello, my name is Alper.',
  'I live in Usak and I work in a nature park.',
  'Could you tell me where the bus station is?',
  'I think the weather will be better tomorrow.',
  'Thirty three thousand three hundred and thirty three.',
  'She sells seashells by the seashore.',
];
const T = { i: 0, level: 'a1', last: null, lat: [] };

screens.test = () => {
  const target = TEST_SENTENCES[T.i];
  onHeard = (text, ms) => {
    T.lat.push(ms);
    T.last = { ...score(target, text, T.level), heard: text, ms };
    screens.test();
  };
  const avg = T.lat.length ? Math.round(T.lat.reduce((a, b) => a + b, 0) / T.lat.length) : null;
  $app.innerHTML = `${header('Motor testi', { back: true, slow: true })}
  <main>
    <div id="banner">${bannerHtml()}</div>
    <div class="row">Seviye
      <select id="level">${Object.keys(LEVELS).map((l) => `<option value="${l}" ${l === T.level ? 'selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select>
      <span class="note">Cümle ${T.i + 1}/${TEST_SENTENCES.length}</span></div>
    <div class="phrase">${esc(target)}</div>
    <button class="listen" data-act="say" data-text="${esc(target)}">🔊 Dinle</button>
    ${T.last ? `<div class="result">${wordsHtml(T.last)}<div class="heard">Duyulan: “${esc(T.last.heard)}”</div>
      <div class="score">Puan: ${T.last.score} · Süre: ${T.last.ms} ms</div>
      <div class="note">Ortalama süre: ${avg} ms (${T.lat.length} deneme)</div></div>` : ''}
    <div class="note">Her cümleyi 3 kez söyle; birkaç kelimeyi bilerek yanlış söyle. Süre, konuşmayı bitirdiğin andan metnin çıkmasına kadar geçen zamandır.</div>
    <div class="spacer"></div>
    <div class="row" style="justify-content:space-between">
      <button class="secondary" data-act="tprev">‹ Önceki</button>
      ${micHtml()}
      <button class="secondary" data-act="tnext">Sonraki ›</button>
    </div>
  </main>`;
  document.getElementById('level').onchange = (e) => { T.level = e.target.value; T.last = null; screens.test(); };
};

// ================= Olaylar =================
$app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'mic') return toggleMic();
  if (recording) return; // kayıt sırasında gezinme yok
  switch (act) {
    case 'home': speechSynthesis.cancel(); go('home'); break;
    case 'lesson': go('lesson', el.dataset.id); break;
    case 'test': go('test'); break;
    case 'say': TTS.say(el.dataset.text); break;
    case 'next': nextPhrase(); break;
    case 'kid':
      settings.kid = !settings.kid; store.set('konus_kid', settings.kid);
      document.body.classList.toggle('kid', settings.kid); screens.home(); break;
    case 'slow':
      settings.slow = !settings.slow; store.set('konus_slow', settings.slow);
      el.classList.toggle('on', settings.slow); break;
    case 'tprev': T.i = (T.i + TEST_SENTENCES.length - 1) % TEST_SENTENCES.length; T.last = null; screens.test(); break;
    case 'tnext': T.i = (T.i + 1) % TEST_SENTENCES.length; T.last = null; screens.test(); break;
  }
});

function go(name, arg) {
  history.replaceState(null, '', name === 'home' ? '#' : `#${name}${arg ? '/' + arg : ''}`);
  screens[name](arg);
  window.scrollTo(0, 0);
}

// ================= Başlat =================
TTS.init();
STT.init();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
screens.home();
