"use strict";
/* Data model, dates and statistics. No DOM in this file.

   S.ex     {id: {n: name, m: muscle, bw: bodyweight exercise?, q: key of EQUIP, off: hidden?}}
   S.plan   [{id, day 0-6, title, sub, kind: gym|cardio|yoga|other, items: [{x: exercise id, sets, reps}]}]
   S.weeks  {"<monday>": {s: [{id, p: plan id, day, title, sub, kind, done, custom, note, km, min,
                               yt: yoga type, yl: yoga level,
                               items: [{x, reps, sets: [{w, r, d: ticked}]}]}]}}
   S.body   [{d: date, kg}]
   S.off    [{id, from, to, kind: key of OFF, note}]  holidays, illness and so on; both dates included
   S.steps  {date: count}
   A week is a copy of the plan, made when first edited, so changing one never alters another. */

const KEY = "training-log.v1";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MUSCLES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Other"];

const YOGA = ["Vinyasa", "Hatha", "Ashtanga", "Yin", "Restorative", "Hot yoga", "Power", "Iyengar", "Kundalini", "Other"];
const LEVELS = ["Beginner", "Intermediate", "Expert"];

const OFF = { holiday: ["🏖️", "Holiday"], sick: ["🤒", "Sick"], injury: ["🩹", "Injured"], other: ["⏸️", "Time off"] };
const OFF_DAYS = 3;   // a week with this many days off is left out of averages and never breaks a streak

/* ---------- dates: always local, stored as YYYY-MM-DD ---------- */
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const day = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const mondayOf = s => plus(s, -((day(s).getDay() + 6) % 7));
const today = () => iso(new Date());
const fmt = s => day(s).getDate() + " " + MONTHS[day(s).getMonth()];
const thisWeek = () => mondayOf(today());
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) ? n : 0; };
const clone = o => JSON.parse(JSON.stringify(o));
const round = (n, p = 0) => Math.round(n * 10 ** p) / 10 ** p;
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const earliest = key => (a, b) => a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;      // for sort

/* A brand-new log: nothing planned, so the app asks for a schedule. */
const starter = () => ({ v: 1, ex: {}, weeks: {}, body: [], off: [], steps: {}, set: { rest: 90, sound: true, skin: "blobski" }, backup: "", plan: [] });

/* ---------- storage ---------- */
let S = load();
let virt = {};      // weeks that are only shown so far, not saved
let index = null;   // history per exercise, rebuilt after a change

function valid(o) {
  return !!o && o.v === 1 && [o.ex, o.weeks].every(v => v && typeof v === "object") && Array.isArray(o.plan) && Array.isArray(o.body) &&
    Object.keys(o.weeks).every(k => isDate(k) && Array.isArray(o.weeks[k].s));
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { }
  if (raw) try { const o = JSON.parse(raw); if (valid(o)) return normal(o); throw 0; } catch (e) {
    try { localStorage.setItem(KEY + ".unreadable", raw); } catch (_) { }   // never silently lose a log
  }
  return starter();
}
function normal(o) {
  o.set = Object.assign({ rest: 90, sound: true }, o.set); o.backup = o.backup || "";
  o.off = (Array.isArray(o.off) ? o.off : []).filter(f => f && isDate(f.from) && isDate(f.to) && f.from <= f.to && Object.hasOwn(OFF, f.kind));
  o.steps = Object.fromEntries(Object.entries(o.steps || {}).filter(([d, n]) => isDate(d) && n > 0 && isFinite(n)));
  /* yoga used to be saved as "other" */
  for (const s of o.plan.concat(...Object.values(o.weeks).map(w => w.s))) if (s.kind === "other" && /yoga/i.test(s.title)) s.kind = "yoga";
  return o;
}
function save() {
  index = null; cloudSoon();
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
}

/* ---------- weeks ---------- */
const fromPlan = p => ({
  id: uid(), p: p.id, day: p.day, title: p.title, sub: p.sub, kind: p.kind, done: false, note: "", km: "", min: "",
  items: p.items.map(blankItem)
});
const blankItem = i => ({ x: i.x, reps: i.reps, sets: Array.from({ length: i.sets }, () => ({ w: "", r: "", d: false })) });
function week(k) { return S.weeks[k] || virt[k] || (virt[k] = { s: S.plan.map(fromPlan) }); }
function touch(k) { if (!S.weeks[k]) S.weeks[k] = week(k); return S.weeks[k]; }
const counts = s => s.d && num(s.r) > 0;
const started = s => !!(s.done || s.note || s.km || s.min || s.yt || s.yl || s.items.some(i => i.sets.some(t => t.w !== "" || t.r !== "")));

/* A plan edit reaches this week and later ones, except sessions already started or changed by hand. */
function planChanged(id) {
  virt = {};
  const now = thisWeek(), p = S.plan.find(q => q.id === id);
  for (const k in S.weeks) if (k >= now) {
    const w = S.weeks[k], i = w.s.findIndex(s => s.p === id);
    if (i < 0) { if (p && !(w.gone || []).includes(id)) w.s.push(fromPlan(p)); }
    else if (!started(w.s[i]) && !w.s[i].custom) {
      if (p) w.s[i] = Object.assign(fromPlan(p), { id: w.s[i].id, day: w.s[i].moved ? w.s[i].day : p.day, moved: w.s[i].moved });
      else w.s.splice(i, 1);
    }
  }
}

/* ---------- statistics ---------- */
/* Epley estimate. Above 15 reps it stops meaning much, so those sets are left out. */
const e1rm = s => { const w = num(s.w), r = num(s.r); return w > 0 && r > 0 && r <= 15 ? (r === 1 ? w : w * (1 + r / 30)) : 0; };

function history(x) {
  if (!index) {
    index = {};
    for (const k of Object.keys(S.weeks).sort()) for (const s of S.weeks[k].s) for (const it of s.items) {
      const sets = it.sets.filter(counts);
      if (sets.length) (index[it.x] = index[it.x] || []).push({ d: plus(k, s.day), k, sid: s.id, sets });
    }
    for (const x in index) index[x].sort(earliest("d"));
  }
  return index[x] || [];
}
const maxOf = (sets, f) => Math.max(0, ...sets.map(f));
const sum = (a, f) => a.reduce((t, v) => t + f(v), 0);
const METRICS = {
  e1rm: { n: "Estimated max", u: "kg", f: h => maxOf(h.sets, e1rm), help: "The most you could probably lift once, worked out from weight and reps. The best single measure of getting stronger." },
  top: { n: "Top weight", u: "kg", f: h => maxOf(h.sets, s => num(s.w)), help: "The heaviest set of each session." },
  vol: { n: "Volume", u: "kg", f: h => sum(h.sets, s => num(s.w) * num(s.r)), help: "Weight × reps, added up over the session." },
  reps: { n: "Best set", u: "reps", f: h => maxOf(h.sets, s => num(s.r)), help: "The most reps in one set." },
  total: { n: "Total reps", u: "reps", f: h => sum(h.sets, s => num(s.r)), help: "All reps in the session." },
  mins: { n: "Total time", u: "min", f: h => sum(h.sets, s => num(s.r)), help: "All the minutes in the session." },
  long: { n: "Longest", u: "min", f: h => maxOf(h.sets, s => num(s.r)), help: "The longest go in one session." }
};
/* Timed exercises keep their minutes where others keep reps. */
const timed = x => !!(S.ex[x] || CATALOG[x] || {}).min, unit = x => timed(x) ? "min" : "reps";
/* The check on minutes leaves alone an exercise someone made themselves, in weight and reps, under the same name. */
const isWarm = x => !!(CATALOG[x] || {}).warm && timed(x);
const stretch = x => isWarm(x) ? CATALOG[x].stretch || "" : "";
const firstItem = x => isWarm(x) ? { x, sets: 1, reps: stretch(x) ? "1" : "5" } : timed(x) ? { x, sets: 3, reps: "1" } : { x, sets: 3, reps: "8–12" };
/* Warm-ups go first and a post-workout stretch stays last, with everything else in between. */
function addItems(items, xs, make = i => i) {
  const last = x => stretch(x) === "post", get = f => xs.filter(f).map(x => make(firstItem(x)));
  let end = items.length; while (end && last(items[end - 1].x)) end--;
  items.splice(end, 0, ...get(x => !isWarm(x))); items.push(...get(last)); items.unshift(...get(x => isWarm(x) && !last(x)));
}
const metricsFor = x => timed(x) ? ["mins", "long"] : isBw(x) ? ["total", "reps", "top"] : ["e1rm", "top", "vol"];
const series = (x, m, since) => history(x).filter(h => h.d >= since).map(h => ({ d: h.d, v: METRICS[m].f(h) })).filter(p => p.v > 0);

/* Is this set the best ever, before this session? Bodyweight moves compare added weight, then reps. */
function isBest(x, set, k, sid, date) {
  if (!counts(set) || isWarm(x)) return false;
  const old = history(x).filter(h => h.d < date && !(h.k === k && h.sid === sid)).flatMap(h => h.sets);
  if (!old.length) return false;
  if (isBw(x)) return old.every(o => num(set.w) > num(o.w) || (num(set.w) === num(o.w) && num(set.r) > num(o.r)));
  return e1rm(set) > maxOf(old, e1rm) + .01;
}
/* Is it logged as reps, plus any added weight? */
const isBw = x => !!(S.ex[x] || {}).bw;
/* how strong a set is, for ranking sets of one exercise */
const strength = (x, s) => isBw(x) ? num(s.w) * 1000 + num(s.r) : e1rm(s);
/* What to try next, from last time: go up once every set at the top weight reached the top of the target, otherwise build up to it.
   Gives { say }, or nothing where there is no sensible advice. With a new weight to try: w, the reps to start it at (r), and the lightest set it replaces (min). */
function nextStep(it, last, date) {
  const x = it.x, e = S.ex[x] || {}, [lo, hi = lo] = (String(it.reps).match(/\d+/g) || []).map(Number);
  if (!last || !lo || hi > 30 || timed(x) || /assist/i.test(e.n) || /sec|min/i.test(it.reps)) return null;      // on an assisted machine, more weight is easier
  const top = maxOf(last.sets, s => num(s.w)), at = last.sets.filter(s => num(s.w) === top), kg = top + (e.bw ? " kg added" : " kg");
  const all = (sets, n) => sets.every(s => num(s.r) >= n), step = w => w < 15 ? 1 : equip(x) === "d" ? 2 : w >= 100 && !e.bw ? 5 : 2.5, up = w => round(w + step(w), 2);
  if (last.d < plus(date, -28)) return { say: "It's been a while, so ease back in" };
  if (!top) return !e.bw ? null : all(at, hi) ? { say: `Go for ${hi + 1} reps, or add a little weight` } : { say: `Build up to ${hi} reps on every set` };
  if (all(at, hi) && at.length >= Math.min(2, it.sets.length)) return { say: `You hit ${hi} reps at ${top} kg`, w: up(top), r: lo, min: top };
  if (!all(at, lo)) {                                          // the top weight was a jump too far: go up from the heaviest one that went well
    const ok = maxOf(last.sets, s => all(last.sets.filter(t => num(t.w) === num(s.w)), hi) ? num(s.w) : 0);
    if (ok && up(ok) < top) return { say: `${top} kg was a big jump from ${ok} kg`, w: up(ok), r: lo, min: Math.min(...last.sets.map(s => num(s.w)).filter(w => w > ok)) };
  }
  return { say: `Stay at ${kg} and build up to ${all(at, lo) ? hi : lo} reps` };
}
/* What set j's boxes suggest, and what is saved if they are left alone: the new weight to try, or the same set last time. Lighter sets, such as warm-ups, stay as they were. */
function suggest(it, j, last, tip) {
  const q = last && (last.sets[j] || last.sets[last.sets.length - 1]);
  if (!q) return { w: isBw(it.x) ? "0" : "", r: "" };
  return tip && tip.w && num(q.w) >= tip.min ? { w: String(tip.w), r: String(tip.r) } : { w: String(num(q.w)), r: String(num(q.r)) };
}
const lastTime = (x, date, sid) => history(x).filter(h => h.d <= date && h.sid !== sid).pop();

const offOn = d => S.off.find(f => f.from <= d && d <= f.to);
const offDays = k => DAYS.filter((_, i) => offOn(plus(k, i))).length;
const offIn = (from, to) => S.off.filter(f => f.from <= to && f.to >= from);
/* Weeks that count towards an average: finished, and not mostly time off. */
function typical(w) { const past = w.filter(r => r.k < thisWeek()), on = past.filter(r => r.off < OFF_DAYS); return on.length ? on : past; }
/* The weekly goal: what they chose, or up to four of what they plan. */
const goalOf = () => S.set.goal || Math.min(4, S.plan.length) || 4;
function streakOf(w) {
  let n = 0; const goal = goalOf(), now = thisWeek();
  for (const r of [...w].reverse()) { if (r.done >= goal) n++; else if (r.k < now && r.off < OFF_DAYS) break; }
  return n;
}

/* One row per week from the first saved week in range up to now, empty weeks included. */
function weekly(since) {
  const now = thisWeek(), ks = Object.keys(S.weeks).filter(k => k <= now && k >= mondayOf(since) && S.weeks[k].s.some(started)).sort(), out = [];
  if (ks.length) for (let k = ks[0]; k <= now; k = plus(k, 7)) {
    const r = { k, done: 0, of: 0, vol: 0, sets: 0, km: 0, m: {}, off: offDays(k) };
    if (S.weeks[k]) for (const s of S.weeks[k].s) {
      r.of++; if (s.done) r.done++;
      r.km += num(s.km);
      for (const it of s.items) for (const t of it.sets) if (counts(t)) {
        const m = (S.ex[it.x] || {}).m || "Other";
        r.sets++; r.vol += num(t.w) * num(t.r); r.m[m] = (r.m[m] || 0) + 1;
      }
    }
    out.push(r);
  }
  return out;
}

/* Average of the last three sessions against the first three in range. */
function trends(since) {
  const out = [];
  for (const x in S.ex) {
    const m = metricsFor(x)[0], p = series(x, m, since);
    if (p.length < 4) continue;
    const n = Math.min(3, Math.floor(p.length / 2)), avg = a => sum(a, q => q.v) / a.length;
    out.push({ x, m, p, pct: (avg(p.slice(-n)) / avg(p.slice(0, n)) - 1) * 100 });
  }
  return out.sort((a, b) => b.pct - a.pct);
}
