// Alıştırma üretici: ünitenin kelime ve cümlelerinden karışık bir ders oturumu kurar.
// Her alıştırma: { type, id (tekrar takibi için), prompt, ... }

export const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const pick = (a, n) => shuffle(a).slice(0, n);

/** Doğru cevap + farklı yanlışlar → karıştırılmış seçenekler ve doğru indeks. */
function choices(correct, pool, n = 4, key = (x) => x) {
  const seen = new Set([key(correct)]);
  const wrong = [];
  for (const x of shuffle(pool)) {
    if (wrong.length >= n - 1) break;
    const k = key(x);
    if (!seen.has(k)) { seen.add(k); wrong.push(x); }
  }
  const opts = shuffle([correct, ...wrong]);
  return { options: opts, answer: opts.indexOf(correct) };
}

export const wordId = (w) => `v:${w.en}`;
export const phraseId = (p) => `p:${p.en}`;

/** Cümleyi dizme alıştırması için kelimelere ayır (noktalama atılır, büyük harf korunur). */
export const splitWords = (s) => s.replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean);

// ---------- Kelime alıştırmaları ----------
export function wordExercise(w, allWords, kind) {
  const id = wordId(w);
  const k = kind ?? pick(['pickPicture', 'trToEn', 'enToTr', 'pictureToWord'], 1)[0];
  if (k === 'pickPicture') {
    const c = choices(w, allWords, 4, (x) => x.emoji);
    return { type: 'pickPicture', id, audio: w.en, prompt: 'Duyduğun kelimenin resmine dokun', options: c.options.map((x) => x.emoji), answer: c.answer, reveal: w.en };
  }
  if (k === 'trToEn') {
    const c = choices(w, allWords, 4, (x) => x.en);
    return { type: 'choice', id, prompt: 'İngilizcesi hangisi?', big: `${w.emoji} ${w.tr}`, options: c.options.map((x) => x.en), answer: c.answer, sayOption: true };
  }
  if (k === 'enToTr') {
    const c = choices(w, allWords, 4, (x) => x.tr);
    return { type: 'choice', id, prompt: 'Anlamı ne?', big: w.en, audio: w.en, options: c.options.map((x) => x.tr), answer: c.answer };
  }
  const c = choices(w, allWords, 4, (x) => x.en);
  return { type: 'choice', id, prompt: 'Bu ne?', big: w.emoji, bigEmoji: true, options: c.options.map((x) => x.en), answer: c.answer, sayOption: true };
}

// ---------- Cümle alıştırmaları ----------
export function phraseExercise(p, allPhrases, vocab, kind) {
  const id = phraseId(p);
  const k = kind ?? pick(['listenSentence', 'order', 'fillBlank', 'speak'], 1)[0];
  if (k === 'listenSentence') {
    const c = choices(p, allPhrases, 3, (x) => x.tr);
    return { type: 'choice', id, prompt: 'Dinle: ne dedi?', audio: p.en, big: '🎧', bigEmoji: true, options: c.options.map((x) => x.tr), answer: c.answer, reveal: p.en };
  }
  if (k === 'order') {
    const words = splitWords(p.en);
    if (words.length < 3) return phraseExercise(p, allPhrases, vocab, 'listenSentence');
    let tiles = shuffle(words);
    for (let t = 0; t < 5 && tiles.join(' ') === words.join(' '); t++) tiles = shuffle(words);
    return { type: 'order', id, prompt: 'Cümleyi diz', sub: p.tr, tiles, answerWords: words, audio: p.en };
  }
  if (k === 'fillBlank') {
    const words = splitWords(p.en);
    const vocabSet = new Set(vocab.map((v) => v.en.toLowerCase()));
    // Önce ünitenin kelimelerinden biri, yoksa en uzun kelime boşluk olur.
    let idx = words.findIndex((w) => vocabSet.has(w.toLowerCase()));
    if (idx < 0) idx = words.reduce((bi, w, i, a) => (w.length > a[bi].length ? i : bi), 0);
    const target = words[idx];
    const pool = [...new Set([
      ...vocab.map((v) => v.en).filter((x) => !x.includes(' ')),
      ...allPhrases.flatMap((x) => splitWords(x.en)).filter((x) => x.length > 2),
    ])].filter((x) => x.toLowerCase() !== target.toLowerCase());
    const c = choices(target, pool, 4, (x) => x.toLowerCase());
    const shown = words.map((w, i) => (i === idx ? '____' : w)).join(' ');
    return { type: 'choice', id, prompt: 'Boşluğu doldur', big: shown, sub: p.tr, options: c.options, answer: c.answer, reveal: p.en, audioAfter: p.en };
  }
  return { type: 'speak', id, prompt: 'Sesli söyle', text: p.en, sub: p.tr };
}

// ---------- Oturumlar ----------
/** Kelimeler düğümü: önce tanıtım kartları (ikişer), arada alıştırmalar. */
export function wordsSession(lesson, allWords) {
  const out = [];
  const v = lesson.vocab;
  for (let i = 0; i < v.length; i += 2) {
    const pair = v.slice(i, i + 2);
    pair.forEach((w) => out.push({ type: 'intro', id: wordId(w), word: w }));
    pair.forEach((w) => out.push(wordExercise(w, allWords)));
  }
  // Sonda karışık pekiştirme
  pick(v, 4).forEach((w) => out.push(wordExercise(w, allWords)));
  return out;
}

/** Cümleler düğümü: her cümle için bir alıştırma + 3 konuşma + 2 ek. */
export function phrasesSession(lesson, allPhrases) {
  const ph = lesson.phrases;
  const kinds = ['listenSentence', 'order', 'fillBlank'];
  const out = ph.map((p, i) => phraseExercise(p, allPhrases, lesson.vocab, kinds[i % kinds.length]));
  pick(ph, 3).forEach((p) => out.push(phraseExercise(p, allPhrases, lesson.vocab, 'speak')));
  pick(ph, 2).forEach((p) => out.push(phraseExercise(p, allPhrases, lesson.vocab, 'order')));
  return shuffle(out.slice(0, ph.length)).concat(out.slice(ph.length));
}

/** Tekrar oturumu: vadesi gelen öğelerden karışık alıştırma. */
export function reviewSession(dueIds, wordsById, phrasesById, allWords, allPhrases, vocabOf, max = 12) {
  const out = [];
  for (const id of dueIds.slice(0, max)) {
    if (wordsById[id]) out.push(wordExercise(wordsById[id], allWords));
    else if (phrasesById[id]) {
      const p = phrasesById[id];
      out.push(phraseExercise(p, allPhrases, vocabOf(id), pick(['listenSentence', 'order', 'speak', 'fillBlank'], 1)[0]));
    }
  }
  return shuffle(out);
}

/** Seviye sınavı soruları (seçenekler karıştırılır). */
export function placementSession(questions) {
  return questions.map((q, i) => {
    const correct = q.options[q.answer];
    const opts = shuffle(q.options);
    return {
      type: 'choice', id: `q:${i}`, lvl: q.lvl, prompt: q.type === 'listen' ? 'Dinle ve seç' : 'Boşluğu doldur',
      big: q.type === 'listen' ? '🎧' : q.q, bigEmoji: q.type === 'listen', sub: q.type === 'listen' ? q.q : '',
      audio: q.audio, options: opts, answer: opts.indexOf(correct), quiet: true,
    };
  });
}
