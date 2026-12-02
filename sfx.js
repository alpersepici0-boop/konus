// Küçük ses efektleri: dosya yok, WebAudio ile anında üretilir (çevrimdışı).
let ctx = null;
let enabled = true;
export const setSfx = (on) => { enabled = on; };

function tone(freq, start, dur, type = 'sine', vol = 0.18) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

function play(notes) {
  if (!enabled) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx ??= new AC();
    if (ctx.state === 'suspended') ctx.resume();
    notes.forEach(([f, s, d, t, v]) => tone(f, s, d, t, v));
  } catch { /* ses yoksa sessiz geç */ }
}

export const sfx = {
  correct: () => play([[660, 0, 0.12], [880, 0.09, 0.18]]),
  wrong: () => play([[220, 0, 0.18, 'triangle', 0.15], [180, 0.12, 0.22, 'triangle', 0.15]]),
  tap: () => play([[520, 0, 0.05, 'sine', 0.08]]),
  done: () => play([[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.3]]),
  badge: () => play([[784, 0, 0.1], [988, 0.08, 0.1], [1175, 0.16, 0.1], [1568, 0.24, 0.35]]),
};
