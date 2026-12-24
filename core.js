"use strict";
/* Data model, dates and statistics. No DOM in this file.

   S.ex     {id: {n: name, m: muscle, bw: bodyweight exercise?}}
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

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(n) ? n : 0; };
const clone = o => JSON.parse(JSON.stringify(o));
const round = (n, p = 0) => Math.round(n * 10 ** p) / 10 ** p;

const LIBRARY = {
  Chest: ["Bench press", "Incline bench press", "Incline dumbbell press", "Dumbbell bench press", "Flys", "Cable crossover", "Chest press machine", "Push-ups*"],
  Back: ["Pull-ups*", "Chin-ups*", "Lat pull-down", "Seated row", "Barbell row", "Dumbbell row", "T-bar row", "Deadlift", "Straight-arm pull-down", "Shrugs"],
  Shoulders: ["Military press", "Overhead press", "Lateral raises", "Rear delt machine", "Face pulls", "Arnold press", "Front raises", "Upright row"],
  Biceps: ["Seated bicep curls", "Hammer curls", "Barbell curl", "Preacher curl", "Cable curl"],
  Triceps: ["Dips*", "Tricep extensions", "Tricep push-down", "Skull crushers", "Close-grip bench press"],
  Quads: ["Angled leg press", "Leg extension", "Back squat", "Front squat", "Goblet squat", "Hack squat", "Walking lunges", "Bulgarian split squat"],
  Hamstrings: ["Leg curl", "Romanian deadlift", "Good mornings"],
  Glutes: ["Glute bridge", "Hip thrust", "Hip abduction", "Cable kickback"],
  Calves: ["Standing calf raise", "Seated calf raise"],
  Core: ["Plank*", "Hanging leg raise*", "Cable crunch", "Ab wheel*", "Russian twist"]
};
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function starter() {
  const ex = {};
  for (const m in LIBRARY) for (const raw of LIBRARY[m]) {
    const n = raw.replace("*", "");
    ex[slug(n)] = { n, m, bw: raw.endsWith("*") };
  }
  const s = (day, title, items) => ({ id: uid(), day, title, sub: "", kind: "gym", items: items.map(([x, sets, reps]) => ({ x: slug(x), sets, reps })) });
  return {
    v: 1, ex, weeks: {}, body: [], off: [], steps: {}, set: { rest: 90, sound: true }, backup: "",
    plan: [
      s(0, "Push", [["Bench press", 4, "6–8"], ["Overhead press", 3, "8–12"], ["Flys", 3, "12–15"], ["Tricep extensions", 3, "12–15"]]),
      s(2, "Pull", [["Pull-ups", 3, "6–10"], ["Seated row", 3, "10–12"], ["Face pulls", 3, "15–20"], ["Hammer curls", 3, "10–12"]]),
      s(4, "Legs", [["Angled leg press", 4, "8–10"], ["Leg extension", 3, "12–15"], ["Leg curl", 3, "12–15"], ["Glute bridge", 3, "10–12"]])
    ]
  };
}

/* ---------- storage ---------- */
let S = load();
let virt = {};      // weeks that are only shown so far, not saved
let index = null;   // history per exercise, rebuilt after a change

function valid(o) {
  return !!o && o.v === 1 && [o.ex, o.weeks].every(v => v && typeof v === "object") && Array.isArray(o.plan) && Array.isArray(o.body) &&
    Object.keys(o.weeks).every(k => /^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(o.weeks[k].s));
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
  const date = /^\d{4}-\d\d-\d\d$/;
  o.off = (Array.isArray(o.off) ? o.off : []).filter(f => f && date.test(f.from) && date.test(f.to) && f.from <= f.to && Object.hasOwn(OFF, f.kind));
  o.steps = Object.fromEntries(Object.entries(o.steps || {}).filter(([d, n]) => date.test(d) && n > 0 && isFinite(n)));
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
  const now = mondayOf(today()), p = S.plan.find(q => q.id === id);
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
    for (const x in index) index[x].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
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
  total: { n: "Total reps", u: "reps", f: h => sum(h.sets, s => num(s.r)), help: "All reps in the session." }
};
const metricsFor = x => S.ex[x] && S.ex[x].bw ? ["total", "reps", "top"] : ["e1rm", "top", "vol"];
const series = (x, m, since) => history(x).filter(h => h.d >= since).map(h => ({ d: h.d, v: METRICS[m].f(h) })).filter(p => p.v > 0);

/* Is this set the best ever, before this session? Bodyweight moves compare added weight, then reps. */
function isBest(x, set, k, sid, date) {
  if (!counts(set)) return false;
  const old = history(x).filter(h => h.d < date && !(h.k === k && h.sid === sid)).flatMap(h => h.sets);
  if (!old.length) return false;
  if (S.ex[x].bw) return old.every(o => num(set.w) > num(o.w) || (num(set.w) === num(o.w) && num(set.r) > num(o.r)));
  return e1rm(set) > maxOf(old, e1rm) + .01;
}
const lastTime = (x, date, sid) => history(x).filter(h => h.d <= date && h.sid !== sid).pop();

const offOn = d => S.off.find(f => f.from <= d && d <= f.to);
const offDays = k => DAYS.filter((_, i) => offOn(plus(k, i))).length;
const offIn = (from, to) => S.off.filter(f => f.from <= to && f.to >= from);
/* Weeks that count towards an average: finished, and not mostly time off. */
function typical(w) { const past = w.filter(r => r.k < mondayOf(today())), on = past.filter(r => r.off < OFF_DAYS); return on.length ? on : past; }
function streakOf(w) {
  let n = 0; const now = mondayOf(today());
  for (const r of [...w].reverse()) { if (r.done >= 3) n++; else if (r.k < now && r.off < OFF_DAYS) break; }
  return n;
}

/* One row per week from the first saved week in range up to now, empty weeks included. */
function weekly(since) {
  const now = mondayOf(today()), ks = Object.keys(S.weeks).filter(k => k <= now && k >= mondayOf(since) && S.weeks[k].s.some(started)).sort(), out = [];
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
