"use strict";
/* Accounts and syncing, with Firebase. The phone's own copy (core.js) stays the one the app works from, so
   everything runs without signal or an account; this file keeps it level with the account's copy.

   users/{uid}/data/{part}      one part of the log as JSON text {j, t}: ex, plan, set, body, off, steps, w-<monday>
   board/{uid}                  what the group sees: {name, weeks: {monday: {done, of, steps}}, bests: [{n, d}]}, exercise and day only
   steps/{key}                  {uid}: whose steps key it is
   steps/{key}/days/{date_n}    dropped off by the iPhone Shortcut, read into the log, then removed

   These settings only name the project. They are not a secret: firestore.rules decides who can read what.
   authDomain is left out on purpose: only pop-up logins need it, and it makes every start wait on Google. */
const FIREBASE = {
  apiKey: "AIzaSyABJk8aMxNyeXG6stWi_052ReSwNago4b0", projectId: "training-log-eed5f",
  storageBucket: "training-log-eed5f.firebasestorage.app", messagingSenderId: "538650037241", appId: "1:538650037241:web:a7e0c6af3b446e23dfcb28"
};
const STEPS_URL = k => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/steps/${k}/days?documentId=`;

/* C is remembered: whose account this phone's log belongs to, and each part as the account last had it. */
const CKEY = KEY + ".cloud";
let C = blankC();
try { const c = JSON.parse(localStorage.getItem(CKEY)); if (c && c.uid && c.base && c.mt) C = c; } catch (e) { }
function blankC() { return { uid: "", base: {}, mt: {} }; }
const keepC = () => { try { localStorage.setItem(CKEY, JSON.stringify(C)); } catch (e) { } };

let auth = null, db = null, me = null, ready = false, trouble = "", waiting = 0;
let remote = {}, sent = {}, seen = null, crew = {}, crewIn = false, stops = [], stepStop = null, stepKey = "", soon = 0, later = 0;

/* ---------- the log as parts ---------- */
const PARTS = ["ex", "plan", "set", "body", "off", "steps"];
function parts() {
  const p = {};
  for (const id of PARTS) p[id] = JSON.stringify(S[id]);
  for (const k in S.weeks) p["w-" + k] = JSON.stringify(S.weeks[k]);
  return p;
}
function put(o, id, j) {
  let v = null; try { v = j ? JSON.parse(j) : null; } catch (e) { return; }
  if (id.startsWith("w-")) { const k = id.slice(2); if (v && Array.isArray(v.s)) o.weeks[k] = v; else delete o.weeks[k]; }
  else if (PARTS.includes(id) && v && Array.isArray(v) === ["plan", "body", "off"].includes(id)) o[id] = v;
}
const blankLog = () => { const o = starter(); if (S.set.hint) o.set.hint = 1; o.set.skin = skinOf(S.set); if (S.set.mode) o.set.mode = S.set.mode; return o; };
const untouched = o => !o.body.length && !Object.keys(o.steps).length && !Object.values(o.weeks).some(w => w.s.some(started));
function swapLog(o) { S = normal(o); virt = {}; save(); render(); }

/* called by save() in core.js */
function cloudSoon() { clearTimeout(soon); soon = setTimeout(cloudNow, 700); }
function cloudNow() {
  clearTimeout(soon);
  if (!C.uid) return;
  const p = parts(), now = Date.now();
  for (const id of new Set([...Object.keys(p), ...Object.keys(seen || {})])) if (seen && p[id] !== seen[id]) C.mt[id] = now;
  seen = p; keepC(); reconcile();
}
const busy = () => sheetEl.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);

/* Compare three copies of every part: this phone's, the account's, and the last one both agreed on. */
function reconcile() {
  if (!me || !ready || C.uid !== me.uid) return;
  const p = parts(), incoming = [], push = [];
  let merged = false;
  for (const id of new Set([...Object.keys(p), ...Object.keys(remote), ...Object.keys(C.base)])) {
    const l = p[id] || "", r = (remote[id] || {}).j || "", b = C.base[id] || "";
    if (sent[id] !== undefined) { if (l !== sent[id]) push.push([id, l]); }
    else if (l === r) { C.base[id] = r; delete C.mt[id]; }
    else if (r === b) push.push([id, l]);
    else if (l === b) incoming.push([id, r]);
    else if (id === "steps") { S.steps = mostSteps(S.steps, JSON.parse(r || "{}")); C.base[id] = r; merged = true; }
    else if ((C.mt[id] || Date.now()) > (remote[id] || { t: 0 }).t) push.push([id, l]);       // changed in both places: the later one stays
    else incoming.push([id, r]);
  }
  for (const [id, j] of push) send(id, j);
  if (incoming.length) {
    clearTimeout(later);
    if (busy()) later = setTimeout(reconcile, 1500);                             // never swap things under someone's fingers
    else {
      for (const [id, j] of incoming) { put(S, id, j); C.base[id] = j; delete C.mt[id]; }
      S = normal(S); virt = {}; save(); seen = parts(); render();
    }
  }
  if (merged) { save(); if (!busy()) render(); }
  keepC(); tellGroup(); watchSteps(); status();
}
function send(id, j) {
  sent[id] = j; const t = Date.now(), who = me.uid;
  db.doc(`users/${who}/data/${id}`).set({ j, t }).then(() => {
    if (C.uid !== who) return;
    trouble = ""; C.base[id] = j; remote[id] = { j, t };
    if (sent[id] === j) delete sent[id];
    keepC(); status();
  }, e => { if (sent[id] === j) delete sent[id]; failed(e); });
}
function mostSteps(a, b) { const o = Object.assign({}, a); for (const d in b) o[d] = Math.max(o[d] || 0, b[d]); return o; }

/* ---------- signing in ---------- */
function listen() {
  stopAll(); trouble = ""; seen = parts();
  stops.push(db.collection(`users/${me.uid}/data`).onSnapshot({ includeMetadataChanges: true }, q => {
    q.forEach(d => { if (!d.metadata.hasPendingWrites) remote[d.id] = d.data(); });
    if (!q.metadata.fromCache) { ready = true; trouble = ""; }
    reconcile();
  }, failed));
  stops.push(db.collection("board").onSnapshot({ includeMetadataChanges: true }, q => {
    crew = {}; q.forEach(d => { crew[d.id] = d.data(); });
    if (!crewIn && !q.metadata.fromCache) { crewIn = true; if (ready) reconcile(); }
    if ((R.tab === "progress" && ui.seg === "Group" || R.tab === "home") && !busy()) render();
  }, () => { }));
}
function stopAll() { stops.forEach(f => f()); stops = []; if (stepStop) stepStop(); stepStop = null; stepKey = ""; remote = {}; sent = {}; ready = false; crew = {}; crewIn = false; clearTimeout(later); }

/* First time this account is used on this phone: decide which log to keep. */
async function firstTime() {
  const who = me.uid; let q;
  try { q = await db.collection(`users/${who}/data`).get({ source: "server" }); } catch (e) { return failed(e); }
  if (!me || me.uid !== who || C.uid === who) return;
  const theirs = blankLog(); let any = false;
  q.forEach(d => { put(theirs, d.id, d.data().j); any = true; });
  const own = () => { C = Object.assign(blankC(), { uid: who }); keepC(); listen(); render(); };
  const stash = () => { try { localStorage.setItem(KEY + ".before-login", JSON.stringify(S)); } catch (e) { } };
  const useTheirs = () => { if (!untouched(S)) stash(); swapLog(theirs); own(); };
  if (C.uid && C.uid !== who) return useTheirs();                                // the log here is someone else's: never mix them
  if (!any) return own();                                                        // new account: this phone's log goes up
  if (untouched(S)) return useTheirs();
  sheet(`<h2>Which log should this phone use?</h2><p>Your account already has a log, and so does this phone.</p><button class="btn" data-a="a">Use my account's log</button><button class="btn sec" data-a="b">Combine them</button><p class="mut" style="margin-top:12px">Combining adds the weeks your account doesn't have. Where both have the same week, your account's is kept.</p>`, {
    a() { shut(); useTheirs(); },
    b() {
      shut(); stash();
      const o = clone(theirs);
      o.ex = Object.assign({}, S.ex, o.ex); o.steps = mostSteps(o.steps, S.steps);
      for (const k in S.weeks) if (!o.weeks[k] || !o.weeks[k].s.some(started)) o.weeks[k] = S.weeks[k];
      o.body = S.body.filter(b => !o.body.some(c => c.d === b.d)).concat(o.body).sort((a, b) => a.d < b.d ? -1 : 1);
      o.off = S.off.filter(f => !o.off.some(g => g.from <= f.to && g.to >= f.from)).concat(o.off).sort((a, b) => a.from < b.from ? -1 : 1);
      swapLog(o); own();
    }
  });
}
function failed(e) {
  trouble = e && e.code === "permission-denied" ? "denied" : e && e.code === "unavailable" ? "" : "error";
  if (trouble) console.warn("Sync:", e && e.code);
  status();
}
const AUTH_SAYS = {
  "auth/invalid-credential": "That email and password don't match", "auth/wrong-password": "That email and password don't match", "auth/user-not-found": "That email and password don't match",
  "auth/email-already-in-use": "That email already has an account. Try signing in.", "auth/invalid-email": "Check the email address", "auth/weak-password": "Choose a longer password",
  "auth/network-request-failed": "No connection. Try again when you have signal.", "auth/too-many-requests": "Too many tries. Wait a few minutes.",
  "auth/operation-not-allowed": "New accounts are switched off", "auth/admin-restricted-operation": "New accounts are switched off"
};
function signIn(make) {
  if (!auth) { loadCloud(); return toast("Still connecting. Try again in a moment."); }
  sheet(`<h2>${make ? "Create your account" : "Sign in"}</h2><form id="login">
    ${make ? `<label class="f">First name, shown to your group<input id="ln" maxlength="30" autocomplete="given-name" value="${esc(S.set.name || "")}"></label>` : ""}
    <label class="f">Email<input id="le" type="email" autocomplete="username" autocapitalize="none"></label>
    <label class="f">Password${make ? ", at least 8 characters" : ""}<input id="lp" type="password" autocomplete="${make ? "new-password" : "current-password"}"></label>
    <button class="btn">${make ? "Create account" : "Sign in"}</button></form>
    <button class="btn sec" data-a="other">${make ? "I already have an account" : "Create an account"}</button>${make ? "" : `<button class="btn bad" data-a="forgot">Forgot password</button>`}`, {
    other() { signIn(!make); },
    forgot() {
      const m = $("#le").value.trim(); if (!m) return toast("Enter your email first");
      auth.sendPasswordResetEmail(m).then(() => toast("If that email has an account, a reset link is on its way"), e => toast(AUTH_SAYS[e.code] || "That didn't work. Try again."));
    }
  });
  $("#login").onsubmit = async e => {
    e.preventDefault();
    const m = $("#le").value.trim(), pw = $("#lp").value, name = make ? $("#ln").value.trim() : "", b = $("#login button");
    if (make && !name) return toast("Enter your first name");
    if (!m || !pw) return toast("Enter your email and password");
    if (make && pw.length < 8) return toast("Use at least 8 characters");
    b.disabled = true;
    if (make) newName = name;
    try { await auth[make ? "createUserWithEmailAndPassword" : "signInWithEmailAndPassword"](m, pw); }
    catch (x) { newName = ""; b.disabled = false; toast(AUTH_SAYS[x.code] || "That didn't work. Try again."); }
  };
}
let newName = "";
function signOut() {
  const go = () => { stopAll(); C = blankC(); localStorage.removeItem(CKEY); auth.signOut(); swapLog(blankLog()); toast("Signed out"); };
  waiting || !ready ? sure("Sign out now?", "Some changes haven't reached your account yet and will be lost. Wait until it says everything is saved to keep them.", "Sign out anyway", go)
    : sure("Sign out?", "Your log is safe in your account, and comes off this phone until you sign in again.", "Sign out", go);
}

/* ---------- what the group sees: sessions, steps and new bests, and nothing else ---------- */
function newBests(from) {
  const out = [];
  for (const x in S.ex) {
    if (isWarm(x)) continue;
    const score = s => strength(x, s); let top = 0, hit = null;
    for (const h of history(x)) {
      const s = h.sets.reduce((a, b) => score(b) > score(a) ? b : a);
      if (top && score(s) > top + .01) hit = { n: S.ex[x].n.slice(0, 60), d: h.d };
      top = Math.max(top, score(s));
    }
    if (hit && hit.d >= from) out.push(hit);
  }
  return out.sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 8);
}
const weekSteps = k => DAYS.reduce((t, _, i) => t + (S.steps[plus(k, i)] || 0), 0);
const same = (a, b) => a === b || !!a && !!b && typeof a === "object" && typeof b === "object" && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k]));
/* Compared with what the group really has, never with a memory of having sent it: the app may have been closed before it got there. */
function tellGroup() {
  if (!crewIn) return;
  const now = mondayOf(today()), weeks = {};
  for (let i = 0, k = now; i < 4; i++, k = plus(k, -7)) { const w = week(k); weeks[k] = { done: w.s.filter(s => s.done).length, of: goalOf(), steps: weekSteps(k) }; if (i < 2) Object.assign(weeks[k], { d: DAYS.map((_, n) => S.steps[plus(k, n)] || 0), s: DAYS.map((_, n) => plus(k, n) > today() ? 0 : w.s.filter(s => s.done && s.day === n).length) }); }
  if (S.set.face) weeks.face = headOf(S.set.face);             // in here because the published rules allow no other field
  const b = { name: (S.set.name || "").slice(0, 30), weeks, bests: newBests(plus(now, -7)) };
  if (same(b, crew[me.uid])) return;
  db.doc("board/" + me.uid).set(b).catch(() => { });           // refused or lost: the next look puts it right
}
/* Sloth of the week: half for sessions, half for steps, each as a share of the group's best that week. A dead heat is shared. */
function slothOf(k) {
  const us = Object.keys(crew).map(u => { const w = (crew[u].weeks || {})[k] || {}; return { u, done: num(w.done), steps: num(w.steps) }; }), most = f => Math.max(0, ...us.map(f));
  const md = most(r => r.done), ms = most(r => r.steps); if (us.length < 2 || !md && !ms) return null;
  for (const r of us) r.score = (md ? r.done / md : 0) + (ms ? r.steps / ms : 0);
  const top = most(r => r.score); return us.filter(r => r.score > top - 1e-9);
}
const crewName = u => u === C.uid ? "You" : crew[u].name || "No name yet";
const CROWN = `<svg class="crown" viewBox="0 0 34 22" aria-hidden="true"><path d="M3 19L1.5 5l8 6L17 1.5 24.5 11l8-6L31 19Z" fill="#F5B82E" stroke="var(--frame)" stroke-width="2" stroke-linejoin="round"/></svg>`;
function crownCard(cls) {
  const won = slothOf(plus(mondayOf(today()), -7)); if (!won) return "";
  const said = r => `${r.done} ${r.done === 1 ? "session" : "sessions"}, ${r.steps.toLocaleString()} steps`;
  return `<span class="row ${cls}">${won.slice(0, 2).map(r => `<span class="king">${CROWN}${headPic((crew[r.u].weeks || {}).face)}</span>`).join("")}<span class="grow"><small>Sloth of the week</small><b class="won">${esc(won.map(r => crewName(r.u)).join(" and "))}</b><small>${won.length > 1 ? "A dead heat last week" : "Last week: " + said(won[0])}</small></span></span>`;
}
/* The last week's news: each person's day, and PRs. Steps count from yesterday, once a day is over; older days only if they were big. */
const BIG_DAY = 10000;
function news() {
  const out = [];
  for (const u of Object.keys(crew)) {
    const ws = crew[u].weeks || {};
    for (let i = 0; i < 7; i++) {
      const d = plus(today(), -i), k = mondayOf(d), w = ws[k] || {}, at = DAYS.findIndex((_, n) => plus(k, n) === d), n = num((w.s || [])[at]), st = i ? num((w.d || [])[at]) : 0;
      const said = [n ? `${n} ${n === 1 ? "session" : "sessions"}` : "", st && (i === 1 || st >= BIG_DAY) ? st.toLocaleString() + " steps" : ""].filter(Boolean).join(" and ");
      if (said) out.push({ u, d, t: "did " + said });
    }
    for (const b of Array.isArray(crew[u].bests) ? crew[u].bests : []) if (b.d > plus(today(), -7) && b.d <= today()) out.push({ u, d: b.d, t: "hit a PR on " + b.n, pr: 1 });
  }
  return out.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.pr || 0) - (a.pr || 0)).slice(0, 8);
}
/* The group on the home screen. Only when there is someone to train with. */
function groupCards() {
  const k = mondayOf(today()), us = Object.keys(crew).sort((a, b) => (b === C.uid) - (a === C.uid)), lead = slothOf(k), crown = crownCard("champ big-champ"), feed = news();
  if (!C.uid || us.length < 2) return "";
  const when = d => d === today() ? "Today" : d === plus(today(), -1) ? "Yesterday" : DAYS.find((_, n) => plus(mondayOf(d), n) === d);
  return `<button class="card crew" data-a="group"><span class="row"><b class="grow">The sleuth this week</b><span class="mut">See all ›</span></span>${crown}${us.slice(0, 4).map(u => { const w = (crew[u].weeks || {})[k] || {}; return `<span class="row">${headPic((crew[u].weeks || {}).face)}<span class="grow"><b>${esc(crewName(u))}${lead && lead.length === 1 && lead[0].u === u ? ` <em>in front</em>` : ""}</b><small>${num(w.steps) ? num(w.steps).toLocaleString() + " steps" : "No steps yet"}</small></span><span class="val">${num(w.done)} of ${num(w.of)}</span></span>`; }).join("")}</button>
    <h2>Sloth sightings</h2><div class="card list">${feed.map(f => `<div class="li">${headPic((crew[f.u].weeks || {}).face)}<span class="grow"><span><b class="in">${esc(crewName(f.u))}</b> ${esc(f.t)}</span><small>${when(f.d)}</small></span></div>`).join("") || `<p class="mut" style="padding:12px 0">Nothing to report. Disappointing, but on brand.</p>`}</div>`;
}
function groupView() {
  if (!C.uid) return `<div class="card"><h3>See how your group is doing</h3><p class="mut">Sign in to compare sessions, steps and new bests. Your weights, reps, notes, bodyweight and time off stay private.</p><button class="btn" data-a="signin">Sign in</button></div>`;
  const k = ui.gw ? plus(mondayOf(today()), -7) : mondayOf(today()), by = ui.by || "done";
  const rows = Object.keys(crew).map(u => ({ u, n: String(crew[u].name || "No name yet"), w: (crew[u].weeks || {})[k] || {}, f: (crew[u].weeks || {}).face, b: Array.isArray(crew[u].bests) ? crew[u].bests : [] })).sort((a, b) => num(b.w[by]) - num(a.w[by]) || a.n.localeCompare(b.n));
  const top = Math.max(1, ...rows.map(r => num(r.w[by]))), bests = rows.flatMap(r => r.b.map(b => ({ n: r.n, f: r.f, b }))).filter(x => /^\d{4}-\d\d-\d\d$/.test(x.b.d)).sort((a, b) => a.b.d < b.b.d ? 1 : -1).slice(0, 15);
  const lead = slothOf(mondayOf(today())), crown = crownCard("champ big-champ");
  const race = crown || lead ? `<div class="card">${crown || `<h3>Sloth of the week</h3>`}<p class="mut" style="margin:10px 0 0">${lead ? `This week so far: <b>${esc(lead.map(r => crewName(r.u)).join(" and "))}</b> ${lead.length > 1 || lead[0].u === C.uid ? "are" : "is"} in front. ` : ""}Half for sessions, half for steps. Crowned every Monday.</p></div>` : "";
  return race + chips("gw", [[0, "This week"], [1, "Last week"]], ui.gw ? 1 : 0, true) + `<div class="card">${chips("by", [["done", "Sessions"], ["steps", "Steps"]], by, true)}
    ${rows.map(r => `<div class="gr"><div class="row"><b class="grow">${esc(r.n)}${r.u === C.uid ? ` <span class="mut">you</span>` : ""}</b><span class="val">${by === "done" ? num(r.w.done) + " of " + num(r.w.of) : num(r.w.steps).toLocaleString()}</span></div><div class="track" style="--p:${Math.min(1, num(r.w[by]) / top)}"><i></i>${headPic(r.f)}</div></div>`).join("") || `<p class="mut">Loading. This needs signal.</p>`}${S.set.face ? "" : `<button class="btn sec" data-a="heads">Choose your head</button>`}</div>
    <h2>New bests</h2><div class="card list">${bests.map(({ n, f, b }) => `<div class="li">${headPic(f)}<span class="grow"><b>${esc(b.n)}</b><small>${esc(n)}, ${fmt(b.d)}</small></span><span class="val">PR achieved</span></div>`).join("") || `<p class="mut" style="padding:12px 0">None in the last two weeks.</p>`}</div>`;
}

/* ---------- steps from the iPhone Shortcut ---------- */
function watchSteps() {
  const k = S.set.stepKey || "";
  if (k === stepKey) return;
  if (stepStop) stepStop(); stepStop = null; stepKey = k;
  if (k) stepStop = db.collection(`steps/${k}/days`).onSnapshot(q => {
    const got = {}, done = [];
    q.forEach(d => { const m = /^(\d{4}-\d\d-\d\d)_([\d., ]+)$/.exec(d.id); if (m) got[m[1]] = Math.max(got[m[1]] || 0, Math.round(num(m[2].replace(/[, ]/g, "")))); done.push(d.ref); });
    if (!done.length || q.metadata.fromCache) return;
    S.steps = mostSteps(S.steps, got);
    if (save()) { done.forEach(r => r.delete().catch(() => { })); if (!busy()) render(); }
  }, failed);
}
async function newStepKey() {
  if (!ready) return toast("Needs signal. Try again in a moment.");
  const old = S.set.stepKey, k = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
  try { await db.doc("steps/" + k).set({ uid: me.uid }); } catch (e) { return toast("That didn't work. Try again."); }
  if (old) db.doc("steps/" + old).delete().catch(() => { });
  S.set.stepKey = k; commit(); stepSheet();
}
function stepSheet() {
  const url = STEPS_URL(S.set.stepKey);
  sheet(`<h2>Steps link</h2><p>Paste this into your Shortcut. It can only add step counts to your log, but keep it to yourself.</p><p class="code">${esc(url)}</p><button class="btn" data-a="copy">Copy link</button><button class="btn sec" data-a="no">Done</button><button class="btn bad" data-a="again">Make a new link</button>`, {
    copy() { navigator.clipboard.writeText(url).then(() => toast("Copied"), () => toast("Press and hold the link to copy it")); },
    no() { shut(); render(); },
    again() { sure("Make a new link?", "The old one stops working, so you'll need to update your Shortcut.", "Make a new link", newStepKey); }
  });
}
function stepsCard() {
  const from = since(), days = Object.keys(S.steps).filter(d => d >= from).sort();
  if (!days.length) return "";
  const vs = days.map(d => S.steps[d]), long = S.set.stepsBy === "week"; let pts = [];
  if (long) { const w = {}; for (const d of days) (w[mondayOf(d)] = w[mondayOf(d)] || []).push(S.steps[d]); for (let k = mondayOf(days[0]); k <= today(); k = plus(k, 7)) pts.push({ d: k, v: w[k] ? sum(w[k], v => v) / w[k].length : 0 }); }
  else for (let d = days[0]; d <= today(); d = plus(d, 1)) pts.push({ d, v: S.steps[d] || 0 });
  const then = draw;
  draw = () => { if (then) then(); chart($("#cs"), pts, { type: "bar", span: long ? 6 : 0, unit: "steps", label: "Steps", tip: p => (long ? "Week of " : "") + fmt(p.d) + ": " + (p.v ? Math.round(p.v).toLocaleString() + (long ? " a day" : "") : "none recorded") }); };
  return `<div class="tiles"><div class="tile"><span class="big">${Math.round(sum(vs, v => v) / vs.length).toLocaleString()}</span><small>steps a day</small></div><div class="tile"><span class="big">${Math.max(...vs).toLocaleString()}</span><small>best day</small></div><div class="tile"><span class="big">${(S.steps[today()] || 0).toLocaleString()}</span><small>today so far</small></div></div><div class="card"><h3 style="margin-bottom:10px">Steps</h3>${chips("stepsby", [["day", "Each day"], ["week", "Weekly average"]], long ? "week" : "day", true)}<div class="chart" id="cs"></div></div>`;
}

/* ---------- the account card in More ---------- */
function syncText() {
  if (trouble === "denied") return "This email isn't on the approved list yet. Your log is safe on this phone.";
  if (!me) return "You've been signed out. Sign in again to keep syncing. Your log is safe on this phone.";
  if (trouble) return "Syncing hit a problem and will try again. Your log is safe on this phone.";
  if (!ready) return "Waiting for signal. Your log is safe on this phone.";
  return waiting ? "Saving to your account…" : "Everything is saved to your account.";
}
function status() {
  const p = C.uid ? parts() : {}; waiting = Object.keys(sent).length || Object.keys(p).filter(id => p[id] !== (C.base[id] || "")).length;
  const e = $("#sync"); if (e) e.textContent = syncText();
}
function accountCard() {
  if (!C.uid && !me) return `<div class="card"><h3>Account</h3><p class="mut">Sign in to keep your log safe in the cloud, use it on a new phone, and see your group.</p><button class="btn" data-a="signup">Create an account</button><button class="btn sec" data-a="signin">Sign in</button></div>`;
  setTimeout(status);
  return `<div class="card"><h3>Account</h3><p class="mut">${esc(me ? me.email : "")}</p><p id="sync">${esc(syncText())}</p>
    ${trouble === "denied" || (me && !C.uid) ? `<button class="btn" data-a="retry">Try again</button>` : ""}${me ? "" : `<button class="btn" data-a="signin">Sign in</button>`}
    ${C.uid && me ? `<label class="f">Name your group sees<input id="gname" maxlength="30" value="${esc(S.set.name || "")}"></label><div class="row">${headPic(S.set.face)}<button class="btn sec" style="margin:0" data-a="heads">${S.set.face ? "Change your head" : "Choose your head"}</button></div>` : ""}
    ${me ? `<button class="btn sec" data-a="signout">Sign out</button>` : ""}</div>
    ${C.uid && me ? `<div class="card"><h3>Steps from your iPhone</h3><p class="mut">A Shortcut on your phone can send your steps here each day.</p><button class="btn sec" data-a="${S.set.stepKey ? "steplink" : "stepkey"}">${S.set.stepKey ? "Show my steps link" : "Get my steps link"}</button></div>` : ""}`;
}

/* ---------- starting up ---------- */
let loading = false;
function loadCloud() {
  if (auth || loading) return; loading = true;
  const add = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
  add("vendor/firebase-app-compat.js").then(() => add("vendor/firebase-auth-compat.js")).then(() => add("vendor/firebase-firestore-compat.js")).then(() => {
    firebase.initializeApp(FIREBASE); auth = firebase.auth(); db = firebase.firestore();
    auth.onAuthStateChanged(u => {
      if (u && me && u.uid === me.uid) return;
      stopAll(); me = u; trouble = "";
      if (u) {
        if (sheetEl.open) { document.activeElement.blur(); shut(); }
        if (newName) { S.set.name = newName; newName = ""; save(); }
        C.uid === u.uid ? listen() : firstTime();
      }
      if (R.tab !== "session" && R.tab !== "plan") render();
    });
  }).catch(() => { loading = false; });
}
function cloudStart() {
  Object.assign(ACT, {
    signin() { signIn(false); }, signup() { signIn(true); }, signout: signOut, stepkey: newStepKey, steplink: stepSheet,
    retry() { trouble = ""; status(); C.uid ? listen() : firstTime(); },
    stepsby(e) { S.set.stepsBy = e.dataset.v; commit(); render(); },
    gw(e) { ui.gw = +e.dataset.v; render(); }, by(e) { ui.by = e.dataset.v; render(); }
  });
  view.addEventListener("change", e => { if (e.target.id === "gname") { S.set.name = e.target.value.trim(); commit(); } });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return cloudNow();
    loadCloud(); if (me && !C.uid && !trouble && !sheetEl.open) firstTime(); else reconcile();
  });
  addEventListener("online", () => { loadCloud(); if (me && !C.uid && !trouble && !sheetEl.open) firstTime(); });
  loadCloud();
}
