// Konuş çekirdeği: metin normalizasyonu, telaffuz puanı, diyalog motoru.
// Flutter sürümündeki (lib/core/) Dart kodunun birebir JavaScript karşılığı.

// ---------------- Normalizer ----------------
const CONTRACTIONS = {
  "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is', "it's": 'it is',
  "we're": 'we are', "they're": 'they are', "that's": 'that is', "what's": 'what is',
  "where's": 'where is', "who's": 'who is', "how's": 'how is', "there's": 'there is',
  "let's": 'let us', "i've": 'i have', "you've": 'you have', "we've": 'we have',
  "they've": 'they have', "i'll": 'i will', "you'll": 'you will', "we'll": 'we will',
  "i'd": 'i would', "you'd": 'you would', "don't": 'do not', "doesn't": 'does not',
  "didn't": 'did not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
  "weren't": 'were not', "can't": 'can not', 'cannot': 'can not', "won't": 'will not',
  "wouldn't": 'would not', "shouldn't": 'should not', "couldn't": 'could not',
  "haven't": 'have not', "hasn't": 'has not',
};
const SYNONYMS = {
  yeah: 'yes', yep: 'yes', yup: 'yes', nope: 'no', ok: 'okay',
  favourite: 'favorite', colour: 'color', colours: 'colors', centre: 'center',
  theatre: 'theater', grey: 'gray', organise: 'organize', realise: 'realize',
  travelling: 'traveling',
};
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const TR = { 'ş': 's', 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ü': 'u', 'i̇': 'i', 'â': 'a' };

function numberWords(n) {
  if (n < 20) return [ONES[n]];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 === 0 ? [t] : [t, ONES[n % 10]];
}

export const isSlot = (t) => t.startsWith('{') && t.endsWith('}');

export function tokens(input) {
  let s = input.toLowerCase().replace(/[’‘]/g, "'");
  for (const [k, v] of Object.entries(TR)) s = s.split(k).join(v);
  s = s.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ');
  s = s.replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => (m === '00' ? `${h} o'clock` : `${h} ${m}`));
  s = s.replace(/\b[ap]\.m\./g, ' ');
  s = s.replace(/[^a-z0-9'{}\s]/g, ' ');
  const out = [];
  for (let w of s.split(/\s+/)) {
    if (!w) continue;
    if (isSlot(w)) { out.push(w); continue; }
    w = w.replace(/^'+|'+$/g, '');
    if (!w) continue;
    if (CONTRACTIONS[w]) { out.push(...CONTRACTIONS[w].split(' ')); continue; }
    if (/^\d+$/.test(w) && Number(w) < 100) { out.push(...numberWords(Number(w))); continue; }
    if (w.endsWith("'s")) w = w.slice(0, -2);
    w = w.replace(/'/g, '');
    out.push(SYNONYMS[w] ?? w);
  }
  return out;
}

// ---------------- Puanlayıcı ----------------
// Seviyeye göre: "yakın" eşiği, yakın kelimenin puan katkısı, geçme puanı.
export const LEVELS = {
  a1: { close: 0.60, credit: 0.80, pass: 60 },
  a2: { close: 0.65, credit: 0.70, pass: 68 },
  b1: { close: 0.70, credit: 0.60, pass: 75 },
  b2: { close: 0.75, credit: 0.50, pass: 80 },
  c1: { close: 0.80, credit: 0.40, pass: 85 },
};
const CRITICAL = new Set(['yes', 'no', 'not', 'never', 'nothing', 'nobody']);

function levenshtein(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function sim(e, h) {
  if (isSlot(e) || e === h) return 1;
  const len = Math.max(e.length, h.length);
  const s = 1 - levenshtein(e, h) / len;
  return len <= 3 ? s * 0.8 : s;
}

/** Hedef cümle ile duyulanı kelime kelime hizalar ve 0–100 puanlar. */
export function score(expected, heard, level = 'a1') {
  const p = LEVELS[level];
  const e = tokens(expected), h = tokens(heard);
  const n = e.length, m = h.length;
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i][0] = i;
  for (let j = 1; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      D[i][j] = Math.min(D[i - 1][j - 1] + 1 - sim(e[i - 1], h[j - 1]), D[i - 1][j] + 1, D[i][j - 1] + 1);
    }
  }
  const words = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const s = sim(e[i - 1], h[j - 1]);
      if (Math.abs(D[i][j] - (D[i - 1][j - 1] + 1 - s)) < 1e-9) {
        const status = s >= 0.999 ? 'correct' : s >= p.close ? 'close' : 'wrong';
        words.push({ expected: e[i - 1], heard: h[j - 1], status, sim: s });
        i--; j--; continue;
      }
    }
    if (i > 0 && (j === 0 || Math.abs(D[i][j] - (D[i - 1][j] + 1)) < 1e-9)) {
      words.push({ expected: e[i - 1], heard: null, status: 'missing', sim: 0 });
      i--;
    } else {
      words.push({ expected: null, heard: h[j - 1], status: 'extra', sim: 0 });
      j--;
    }
  }
  words.reverse();

  let earned = 0, count = 0, extras = 0;
  const slots = {};
  for (const w of words) {
    if (w.expected === null) { extras++; continue; }
    count++;
    if (isSlot(w.expected)) {
      if (w.heard) { slots[w.expected.slice(1, -1)] = w.heard; earned += 1; }
      continue;
    }
    if (w.status === 'correct') earned += 1;
    else if (w.status === 'close') earned += p.credit;
  }
  if (count === 0) return { words, score: 0, passed: false, slots, mistakes: [] };
  const raw = earned / count - 0.05 * extras;
  const sc = Math.max(0, Math.min(100, Math.round(Math.max(0, raw) * 100)));
  const meaningOk = words.every((w) => w.expected === null || !CRITICAL.has(w.expected) || w.status === 'correct');
  const extraNeg = words.some((w) => w.status === 'extra' && CRITICAL.has(w.heard));
  const mistakes = words
    .filter((w) => w.expected && !isSlot(w.expected) && (w.status === 'wrong' || w.status === 'missing'))
    .map((w) => w.expected);
  return { words, score: sc, passed: sc >= p.pass && meaningOk && !extraNeg, slots, mistakes };
}

// ---------------- Diyalog motoru ----------------
// Küçük yapı kelimeleri tek başına "çalışılacak kelime" olarak gösterilmez.
const STOP = new Set(['i', 'a', 'an', 'the', 'is', 'am', 'are', 'to', 'you', 'it', 'my', 'me', 'do', 'of', 'in', 'at', 'and', 'on', 'we', 'he', 'she']);
const PROPER = new Set(['name', 'city', 'petname', 'country']);
const FILLERS = new Set(['please', 'thanks', 'well', 'um', 'uh', 'oh', 'sorry']);
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export class DialogEngine {
  constructor(lesson, maxAttempts = 2) {
    this.lesson = lesson;
    this.level = lesson.level.toLowerCase();
    this.maxAttempts = maxAttempts;
    this.current = lesson.dialog.start;
    this.attempts = 0;
    this.slots = {};
    this.sessionMistakes = {};
    this.scores = [];
  }

  get node() { return this.lesson.dialog.nodes[this.current]; }
  get finished() { return this.node.replies.length === 0; }
  get botLine() { return this.fill(this.node.say); }

  fill(text) {
    const out = text.replace(/\{(\w+)\}/g, (_, k) => {
      const v = this.slots[k] ?? (k === 'name' ? 'friend' : 'that');
      return PROPER.has(k) ? cap(v) : v;
    });
    return cap(out);
  }

  /** Öğrencinin sözünü değerlendirir; geçerse ya da 2 denemede takılırsa ilerler. */
  hear(transcript) {
    const short = this.#shortAnswer(transcript);
    if (short) return short;
    let best = null;
    for (const reply of this.node.replies) {
      for (const ex of reply.examples) {
        const s = score(ex, transcript, this.level);
        if (!best || s.score > best.score.score) best = { reply, example: ex, score: s };
      }
    }
    this.attempts++;
    if (best.score.passed) {
      this.#commit(best.score);
      this.#advance(best.reply);
      return { matched: best.reply, closest: best.reply, example: best.example, score: best.score, advanced: true, gaveUp: false };
    }
    if (this.attempts >= this.maxAttempts) {
      this.#commit(best.score);
      const hintSlots = score(best.example, best.reply.hint, this.level).slots;
      for (const [k, v] of Object.entries(hintSlots)) if (!(k in this.slots)) this.slots[k] = v;
      this.#advance(best.reply);
      return { matched: null, closest: best.reply, example: best.example, score: best.score, advanced: true, gaveUp: true };
    }
    return { matched: null, closest: best.reply, example: best.example, score: best.score, advanced: false, gaveUp: false };
  }

  #shortAnswer(transcript) {
    const toks = tokens(transcript).filter((t) => !FILLERS.has(t));
    if (toks.length !== 1 || (toks[0] !== 'yes' && toks[0] !== 'no')) return null;
    for (const reply of this.node.replies) {
      for (const ex of reply.examples) {
        if (tokens(ex)[0] === toks[0]) {
          const s = { words: [], score: 80, passed: true, slots: {}, mistakes: [] };
          this.attempts++;
          this.#commit(s);
          this.#advance(reply);
          return { matched: reply, closest: reply, example: ex, score: s, advanced: true, gaveUp: false };
        }
      }
    }
    return null;
  }

  #commit(s) {
    if (s.passed) Object.assign(this.slots, s.slots);
    this.scores.push(s.score);
    for (const w of s.mistakes) this.sessionMistakes[w] = (this.sessionMistakes[w] ?? 0) + 1;
  }

  #advance(reply) { this.current = reply.next; this.attempts = 0; }

  topMistakes(n = 3) {
    return Object.entries(this.sessionMistakes).filter(([w]) => !STOP.has(w))
      .sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0]);
  }

  get averageScore() {
    return this.scores.length ? Math.round(this.scores.reduce((a, b) => a + b, 0) / this.scores.length) : 0;
  }
}

// ---------------- Hata defteri (localStorage) ----------------
const KEY = 'konus_mistakes_v1';
export const MistakeBook = {
  all() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } },
  save(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* özel mod */ } },
  add(word, sentence) {
    const m = this.all();
    m[word] = { word, sentence, count: (m[word]?.count ?? 0) + 1, t: Date.now() };
    this.save(m);
  },
  top(n = 5) { return Object.values(this.all()).sort((a, b) => b.count - a.count).slice(0, n); },
};
