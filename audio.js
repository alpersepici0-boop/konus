// Ses katmanı: Whisper (worker), mikrofon kaydı, cihazın seslendirme motoru.
const store = {
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel mod */ } },
};

// ================= Konuşma tanıma (Whisper, worker) =================
export const STT = {
  onChange: null,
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
        this.onChange?.();
      } else if (m.type === 'ready') {
        this.status = 'ready';
        store.set('konus_model_ok', true);
        this.onChange?.();
      } else if (m.type === 'error') {
        this.status = 'error';
        this.error = m.message;
        this.onChange?.();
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
export const Mic = {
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
export const TTS = {
  slow: false,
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
      u.rate = ((voice.rate ?? 0.45) / 0.45) * 0.92 * (TTS.slow ? 0.7 : 1);
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      u.onend = finish; u.onerror = finish;
      // iOS bazen onend göndermez: metin uzunluğuna göre güvenlik süresi.
      setTimeout(finish, 1500 + text.length * (TTS.slow ? 130 : 90));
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

