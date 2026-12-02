// İlerleme: aralıklı tekrar (Leitner kutuları), XP, günlük seri, rozetler, istatistik.
// Hepsi telefonda (localStorage) durur; internet gerekmez.

const KEY = 'konus_state_v2';
const DAY = 86400000;
export const today = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const addDays = (iso, n) => today(new Date(new Date(iso + 'T12:00:00').getTime() + n * DAY));

const fresh = () => ({
  xp: 0, days: {}, streak: 0, lastDay: null, badges: {}, nodes: {}, srs: {},
  stats: { answered: 0, correct: 0, spoken: 0, reviews: 0 }, placement: null, goal: 50,
});

let S = (() => {
  try { return { ...fresh(), ...(JSON.parse(localStorage.getItem(KEY)) ?? {}) }; } catch { return fresh(); }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* özel mod */ } };
export const state = () => S;
export function resetAll() { S = fresh(); save(); }

// ---------- Aralıklı tekrar ----------
const INTERVALS = [0, 1, 2, 4, 8, 16]; // kutu → gün
export function review(id, ok, now = today()) {
  const it = S.srs[id] ?? { box: 0, due: now, seen: 0, ok: 0, bad: 0 };
  it.seen++;
  if (ok) { it.ok++; it.box = Math.min(5, it.box + 1); } else { it.bad++; it.box = 1; }
  it.due = addDays(now, ok ? INTERVALS[it.box] : 0);
  S.srs[id] = it;
  S.stats.answered++;
  if (ok) S.stats.correct++;
  save();
}
/** Tanıtılan öğeyi tekrar listesine ekler (puan saymaz). */
export function introduce(id, now = today()) {
  if (!S.srs[id]) { S.srs[id] = { box: 0, due: now, seen: 0, ok: 0, bad: 0 }; save(); }
}
export const dueIds = (now = today()) =>
  Object.entries(S.srs).filter(([, v]) => v.due <= now).sort((a, b) => a[1].box - b[1].box).map(([k]) => k);
export const learnedWords = () => Object.entries(S.srs).filter(([k, v]) => k.startsWith('v:') && v.box >= 3).length;
export const weakIds = (n = 5) =>
  Object.entries(S.srs).filter(([, v]) => v.bad > 0).sort((a, b) => b[1].bad - a[1].bad).slice(0, n).map(([k, v]) => ({ id: k, ...v }));

// ---------- XP ve seri ----------
export function addXP(n, now = today()) {
  if (S.lastDay !== now) {
    S.streak = S.lastDay === addDays(now, -1) ? S.streak + 1 : 1;
    S.lastDay = now;
  }
  S.xp += n;
  S.days[now] = (S.days[now] ?? 0) + n;
  save();
}
export const level = () => Math.floor(Math.sqrt(S.xp / 40)) + 1;
export const levelProgress = () => {
  const l = level(), lo = 40 * (l - 1) ** 2, hi = 40 * l ** 2;
  return (S.xp - lo) / (hi - lo);
};
export const todayXP = () => S.days[today()] ?? 0;
/** Seri, dün ya da bugün çalışılmadıysa sıfır gösterilir. */
export const streak = () => (S.lastDay === today() || S.lastDay === addDays(today(), -1) ? S.streak : 0);
export function lastDaysXP(n = 7) {
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(today(), i - n + 1);
    return { day: d, xp: S.days[d] ?? 0 };
  });
}

// ---------- Düğümler (ünite adımları) ----------
export const NODES = ['words', 'phrases', 'talk'];
export function completeNode(unitId, node, score = 100) {
  const u = (S.nodes[unitId] ??= {});
  u[node] = Math.max(u[node] ?? 0, score);
  u.date ??= today();
  save();
}
export const nodeDone = (unitId, node) => S.nodes[unitId]?.[node] != null;
export const unitDone = (unitId) => NODES.every((n) => nodeDone(unitId, n));
export const countSpoken = () => { S.stats.spoken++; save(); };
export const countReview = () => { S.stats.reviews++; save(); };
export function setPlacement(p) { S.placement = p; save(); }
export function setGoal(g) { S.goal = g; save(); }

// ---------- Rozetler ----------
export const BADGES = [
  { id: 'first', icon: '🎫', name: 'İlk bilet', desc: 'İlk dersini bitir', test: () => Object.keys(S.nodes).length > 0 },
  { id: 'talk1', icon: '☕', name: 'İlk buluşma', desc: 'Bir yerliyle ilk sohbetini bitir', test: () => Object.values(S.nodes).some((u) => u.talk != null) },
  { id: 'streak3', icon: '🧭', name: '3 gün yolda', desc: '3 gün üst üste çalış', test: () => S.streak >= 3 },
  { id: 'streak7', icon: '🗺️', name: 'Bir hafta yolda', desc: '7 gün üst üste çalış', test: () => S.streak >= 7 },
  { id: 'words25', icon: '📒', name: 'Cep sözlüğü', desc: '25 kelimeyi pekiştir', test: () => learnedWords() >= 25 },
  { id: 'words100', icon: '📚', name: 'Kalın sözlük', desc: '100 kelimeyi pekiştir', test: () => learnedWords() >= 100 },
  { id: 'speaker', icon: '🎙️', name: 'Konuşkan yolcu', desc: '20 cümleyi sesli doğru söyle', test: () => S.stats.spoken >= 20 },
  { id: 'perfect', icon: '💎', name: 'Kusursuz buluşma', desc: 'Bir sohbeti 90+ puanla bitir', test: () => Object.values(S.nodes).some((u) => (u.talk ?? 0) >= 90) },
  { id: 'reviewer', icon: '🧳', name: 'Düzenli bavul', desc: '5 bavul tekrarı yap', test: () => S.stats.reviews >= 5 },
  { id: 'half', icon: '🛫', name: 'Yarı yol', desc: '5 şehirden damga topla', test: (ids) => ids.filter(unitDone).length >= 5 },
  { id: 'a1', icon: '🛂', name: 'A1 vizesi', desc: 'A1 rotasındaki 10 damgayı topla', test: (ids) => ids.length > 0 && ids.every(unitDone) },
];
/** Yeni kazanılan rozetleri döndürür. */
export function checkBadges(unitIds) {
  const won = [];
  for (const b of BADGES) {
    if (!S.badges[b.id] && b.test(unitIds)) { S.badges[b.id] = today(); won.push(b); }
  }
  if (won.length) save();
  return won;
}
