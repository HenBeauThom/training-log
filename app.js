"use strict";
const APP_VERSION = 32;                                        // keep in step with VERSION in sw.js
const $ = (q, el = document) => el.querySelector(q);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const view = $("#view"), sheetEl = $("#sheet");
const exName = x => S.ex[x] ? S.ex[x].n : "Removed exercise";

let cur = mondayOf(today());                                  // week on screen
let ui = { seg: "Overview", range: 91, x: "", m: "" };       // progress screen
let R = {};                                                   // current route
let draw = null;                                              // redraws charts on resize

/* ---------- small helpers ---------- */
function toast(t) { const e = $("#toast"); (sheetEl.open ? sheetEl : document.body).append(e); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); }
function commit() { if (!save()) toast("Couldn't save. This phone's storage may be full."); }
function sheet(html, acts) {
  document.body.append($("#toast"));                          // it may be sitting inside the old sheet
  sheetEl.innerHTML = html; sheetEl.acts = acts || {};
  if (!sheetEl.open) sheetEl.showModal();
  sheetEl.scrollTop = 0;
}
const shut = () => sheetEl.open && sheetEl.close();
function sure(title, text, yes, fn) {
  sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn" data-a="yes">${esc(yes)}</button><button class="btn sec" data-a="no">Cancel</button>`,
    { yes() { shut(); fn(); }, no: shut });
}
const chips = (act, list, on, even) => `<div class="chips${even ? " even" : ""}">${list.map(([v, t]) => `<button class="chip" data-a="${act}" data-v="${esc(v)}" aria-pressed="${String(v) === String(on)}">${esc(t)}</button>`).join("")}</div>`;
const move = (a, i, by) => { const j = i + by; if (j >= 0 && j < a.length) a.splice(j, 0, a.splice(i, 1)[0]); };

let stale = false;                                            // a newer version is ready
function refresh() {
  if (!stale || R.tab === "session" && !/^#?(home|week|progress|plan|more)?$/.test(location.hash) || !$("#timer").hidden || sheetEl.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return false;
  stale = false; location.reload(); return true;
}

/* ---------- routing: the phone's back gesture works because each screen is a #hash ---------- */
function route() {
  shut();
  if (refresh()) return;
  const p = (location.hash.slice(1) || "home").split("/");
  R = { tab: p[0], a: p[1], b: p[2] };
  if (!SCREENS[R.tab]) R = { tab: "home" };
  document.querySelectorAll("#tabs a").forEach(a => {
    const on = a.hash === "#" + ({ session: "week", plan: "more" }[R.tab] || R.tab);
    a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.body.classList.toggle("work", R.tab === "session");      // no tab bar during a workout
  render(); scrollTo(0, 0); awake();
}
function render() { wear(S.set); draw = null; view.innerHTML = SCREENS[R.tab](); if (draw) draw(); }
addEventListener("hashchange", route);
nightTime.addEventListener("change", () => wear(S.set));
let rw = innerWidth; addEventListener("resize", () => { if (innerWidth !== rw) { rw = innerWidth; if (draw) draw(); } });

/* ---------- TRAIN: the week ---------- */
const describe = s => s.kind === "gym" ? s.items.length + (s.items.length === 1 ? " exercise" : " exercises")
  : [s.kind === "yoga" && s.yt, s.kind === "yoga" && s.yl, s.kind !== "yoga" && num(s.km) ? num(s.km) + " km" : "", num(s.min) ? num(s.min) + " min" : ""].filter(Boolean).join(", ");
function weekScreen() {
  const w = week(cur), done = w.s.filter(s => s.done).length, now = mondayOf(today());
  const goal = goalOf(), fresh = !S.plan.length && !w.s.length;
  const day = d => {
    const date = plus(cur, d), here = w.s.filter(s => s.day === d), isToday = date === today();
    return `<section class="${isToday ? "today" : ""}"><div class="dh${isToday ? " now" : ""}${isToday || offOn(date) ? " two" : ""}"><h2>${DAYS[d]}</h2><span class="mut">${fmt(date)}${S.steps[date] ? ", " + S.steps[date].toLocaleString() + " steps" : ""}</span>${offOn(date) ? `<button class="flag" data-a="off" data-v="${esc(offOn(date).id)}">${OFF[offOn(date).kind].join(" ")}</button>` : ""}</div>`
      + (here.map(s => `<div class="card sess${isToday && !s.done ? " go" : ""}"><a href="#session/${cur}/${s.id}"><h3>${esc(s.title)}</h3><span class="mut">${esc([describe(s), s.sub].filter(Boolean).join(" · "))}</span></a>
        <button class="ic" data-a="smenu" data-v="${s.id}" aria-label="Options for ${esc(s.title)}">⋯</button>
        ${isToday && !s.done ? startBtn(cur, s) : `<button class="tick" data-a="done" data-v="${s.id}" aria-pressed="${!!s.done}" aria-label="${esc(s.title)} done"><i></i></button>`}</div>`).join("") || `<div class="card nap rest">${pal("sleep")}<h3 class="grow">Rest day</h3><button class="chip" data-a="addsess" data-d="${d}" aria-label="Add a session on ${DAYS[d]}">+ Add session</button></div>`) + `</section>`;
  };
  return `<header class="glass train"><div class="brand"><img src="icons/${skinOf(S.set)}-180.png" alt="" width="52" height="52"><h1>Train</h1></div><div class="row"><button class="ic" data-a="wk" data-v="-7" aria-label="Previous week">‹</button><div class="range">${fmt(cur)} to ${fmt(plus(cur, 6))}</div><button class="ic" data-a="wk" data-v="7" aria-label="Next week">›</button></div>
    ${fresh ? "" : `<button class="slim" data-a="goal" aria-label="${done} of ${goal} sessions. Change your weekly goal"><b>${done} of ${goal} sessions</b>${dots(done, goal)}</button>`}</header>
    ${cur !== now ? `<button class="btn sec" data-a="now">Back to this week</button>` : ""}
    ${fresh ? setUpCard : DAYS.map((_, d) => day(d)).join("")}
    <button class="btn sec" style="margin-top:24px;background:var(--card)" data-a="addsess">Add a session this week</button>
    <button class="btn sec" style="background:var(--card)" data-a="off">Excuses (holiday, illness, injury)</button>`;
}
const dots = (done, goal) => `<span class="dots" aria-hidden="true">${Array.from({ length: Math.max(goal, done) }, (_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")}</span>`;
const startBtn = (k, s) => `<button class="btn" data-a="start" data-k="${k}" data-v="${s.id}">${started(s) ? "Carry on" : s.kind === "gym" ? "Start" : "Log it"}</button>`;

/* ---------- HOME: this week at a glance, today, and the group ---------- */
function homeScreen() {
  cur = mondayOf(today());                                    // so Train opens on this week too
  const w = week(cur), done = w.s.filter(s => s.done).length, goal = goalOf(), steps = weekSteps(cur), fresh = !S.plan.length && !w.s.length;
  const d0 = DAYS.findIndex((_, d) => plus(cur, d) === today()), here = w.s.filter(s => s.day === d0), next = w.s.filter(s => s.day > d0 && !s.done).sort((a, b) => a.day - b.day)[0];
  const now = here.map(s => `<div class="card sess${s.done ? "" : " go"}"><a href="#session/${cur}/${s.id}"><h3>${esc(s.title)}</h3><span class="mut">${esc([s.done ? "Done" : "", describe(s), s.sub].filter(Boolean).join(" · "))}</span></a>${s.done ? `<span class="tick" aria-pressed="true"><i></i></span>` : startBtn(cur, s)}</div>`).join("")
    || `<div class="card nap">${pal("sleep")}<div class="grow"><h3>Rest day</h3><p class="mut">${next ? `Sloths swear by them. Next up: ${esc(next.title)} on ${DAYS[next.day]}.` : "Sloths swear by them."}</p><button class="chip" style="margin-top:10px" data-a="addsess" data-d="${d0}">+ Add session</button></div></div>`;
  return `<header class="glass home"><div class="brand"><div><h1>Sloth Fitness</h1><p>You filthy sloth, you</p></div></div>${fresh ? "" : `<section class="hero"><div class="row count">${done ? `<span class="big${done > 9 ? " ten" : ""}">${done}</span>` : pal("crisps", "none")}<div class="grow"><p>So far this week</p><button class="of" data-a="goal" aria-label="${done} of ${goal} sessions. Change your weekly goal">${done >= goal ? "Weekly goal hit!" : `${done ? "" : "0 "}of ${goal} sessions`}</button>${steps ? `<button class="of" data-a="mysteps">${steps.toLocaleString()} steps</button>` : ""}</div></div>
    ${dots(done, goal)}</section>`}</header>${welcome()}
    ${fresh ? `<button class="btn sec" data-a="addsess">Or just log one session</button>` : `<div class="dh"><h2>Today</h2><span class="mut">${DAYS[d0]} ${fmt(today())}</span></div>${now}`}${groupCards()}`;
}

/* ---------- the welcome: a short list for someone new, which goes once it's done ---------- */
function welcome() {
  const inApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone, steps = [
    { on: inApp || S.set.hint, t: "Put the app on your home screen", p: "iPhone: tap Share, then Add to Home Screen. Android: open the browser menu, then Install app. Then open it from there, before you add anything.", b: `<button class="chip" data-a="hint">Got it</button>` },
    { on: C.uid || S.set.solo, t: "Keep your log safe", p: "With an account, your log survives a lost phone and you can join your group.", b: `<div class="chips"><button class="chip" data-a="signup">Create an account</button><button class="chip" data-a="signin">Sign in</button><button class="chip" data-a="solo">Not now</button></div>` },
    { on: S.plan.length, t: "Create your gym schedule", p: "Choose what you do on each day of a usual week. You can change it at any time.", b: `<button class="btn" data-a="setup">Create my schedule</button>` }], left = steps.filter(s => !s.on);
  if (!left.length) return "";
  if (S.plan.length) return left.map(s => `<div class="card"><h3>${s.t}</h3><p class="mut">${s.p}</p>${s.b}</div>`).join("");
  return `<div class="card nap">${pal("wave")}<div class="grow"><h2>Oh good, another one.</h2><p class="mut">Three steps. Take your time, obviously.</p></div></div>${steps.map((s, i) => `<div class="card todo${s.on ? " on" : ""}"><i>${s.on ? "" : i + 1}</i><div class="grow"><h3>${s.t}</h3>${s.on ? "" : `<p class="mut">${s.p}</p>${s.b}`}</div></div>`).join("")}`;
}
function goalSheet() {
  sheet(`<h2>Your weekly goal</h2><p>How many sessions make a good week? Yoga, runs and rides count too.</p>${chips("goal", [1, 2, 3, 4, 5, 6, 7].map(n => [n, n]), goalOf(), true)}<p class="mut">Pick one you can keep up. Your streak counts the weeks you reach it.</p>`, { goal(b) { S.set.goal = +b.dataset.v; commit(); shut(); render(); } });
}

/* ---------- the first schedule ---------- */
const setUpCard = `<div class="card"><h3>Create your gym schedule</h3><p class="mut">Choose what you do on each day of a usual week. It's then ready for you every week, and you can change it at any time.</p><button class="btn" data-a="setup">Create my schedule</button></div>`;
const USUAL = [["Push", "gym"], ["Pull", "gym"], ["Legs", "gym"], ["Upper body", "gym"], ["Lower body", "gym"], ["Full body", "gym"], ["Gym session", "gym"], ["Run", "cardio"], ["Cycle", "cardio"], ["Yoga", "yoga"], ["Activity", "other"]];
function setUp() {
  sheet(`<h2>Your usual week</h2><p class="mut">Leave a day as it is to rest. You add the exercises next, and can put a second session on a day afterwards.</p>${DAYS.map((n, d) => `<label class="day"><span>${n}</span><select data-d="${d}"><option value="">Rest day</option>${USUAL.map(([t], i) => `<option value="${i}">${t}</option>`).join("")}</select></label>`).join("")}
    <button class="btn" data-a="ok">Create my schedule</button><button class="btn sec" data-a="no">Not now</button>`, {
    ok() {
      const add = [...sheetEl.querySelectorAll("[data-d]")].filter(e => e.value).map(e => ({ id: uid(), day: +e.dataset.d, title: USUAL[e.value][0], sub: "", kind: USUAL[e.value][1], items: [] }));
      if (!add.length) return toast("Choose something for at least one day");
      S.plan.push(...add); add.forEach(p => planChanged(p.id)); commit(); shut();
      R.tab === "plan" ? render() : location.hash = "plan"; scrollTo(0, 0); toast("Schedule created");
    }, no: shut
  });
}

/* ---------- time off ---------- */
const span = f => fmt(f.from) + (f.to === f.from ? "" : " to " + fmt(f.to));
function timeOff(id) {
  const now = today(), start = R.tab === "week" && cur !== mondayOf(now) ? cur : now;
  const f = S.off.find(o => o.id === id) || { from: start, to: start, kind: "holiday", note: "" };
  sheet(`<h2>${id ? "Edit time off" : "Flag time off"}</h2><p class="mut">It's shaded on your charts. Weeks with ${OFF_DAYS} or more days off don't count towards your averages or break your streak.</p>
    <label class="f">Reason<select id="ok">${Object.keys(OFF).map(k => `<option value="${k}"${k === f.kind ? " selected" : ""}>${OFF[k].join(" ")}</option>`).join("")}</select></label>
    <div class="row"><label class="f grow">First day<input id="of" type="date" value="${f.from}"></label><label class="f grow">Last day<input id="ot" type="date" value="${f.to}"></label></div>
    <label class="f">Note<input id="on" value="${esc(f.note)}" placeholder="Optional"></label>
    <button class="btn" data-a="ok">Save</button>${id ? `<button class="btn bad" data-a="del">Delete</button>` : ""}`, {
    ok() {
      const from = $("#of").value, to = $("#ot").value;
      if (!from || !to) return toast("Choose both dates");
      if (to < from) return toast("The last day is before the first");
      S.off = S.off.filter(o => o.id !== id).concat({ id: id || uid(), from, to, kind: $("#ok").value, note: $("#on").value.trim() }).sort((a, b) => a.from < b.from ? -1 : 1);
      commit(); shut(); render();
    },
    del() { S.off = S.off.filter(o => o.id !== id); commit(); shut(); render(); }
  });
}

function sessionMenu(k, id) {
  const s = week(k).s.find(q => q.id === id), p = S.plan.find(q => q.id === s.p);
  sheet(`<h2>${esc(s.title)}</h2><p class="mut">Do it on</p>${chips("day", DAYS.map((n, i) => [i, n.slice(0, 3)]), s.day, true)}
    <label class="f">Name<input id="stitle" value="${esc(s.title)}"></label>
    <button class="btn" data-a="ok">Save name</button>
    ${s.custom && p ? `<button class="btn sec" data-a="reset">Go back to the usual exercises</button>` : ""}
    <button class="btn bad" data-a="del">Remove from this week</button>`, {
    day(e) { touch(k); s.day = +e.dataset.v; s.moved = !p || s.day !== p.day; commit(); shut(); render(); },
    ok() { touch(k); s.title = $("#stitle").value.trim() || s.title; commit(); shut(); render(); },
    reset() {
      sure("Go back to the usual exercises?", "Anything you logged in this session will be cleared.", "Go back", () => {
        touch(k); s.items = p.items.map(blankItem); s.custom = false; commit(); render();
      });
    },
    del() {
      const go = () => { const w = touch(k); w.s = w.s.filter(q => q !== s); if (s.p) (w.gone = w.gone || []).push(s.p); commit(); if (R.tab === "session") location.hash = "week"; else { shut(); render(); } };
      started(s) ? sure("Remove " + s.title + "?", "What you logged in it will be deleted.", "Remove", go) : go();
    }
  });
}
function addSession(b) {
  let day = b.dataset.d ? +b.dataset.d : cur === mondayOf(today()) ? (new Date().getDay() + 6) % 7 : 0;      // the rest day it was tapped on, or today
  sheet(`<h2>Add a session</h2><p class="mut">Day</p>${chips("day", DAYS.map((n, i) => [i, n.slice(0, 3)]), day, true)}${S.plan.length ? `<p class="mut">From your plan</p><div class="chips">${S.plan.map(p => `<button class="chip" data-a="plan" data-v="${p.id}">${esc(p.title)}</button>`).join("")}</div>` : ""}
    <p class="mut">Something new</p><div class="chips"><button class="chip" data-a="new" data-v="gym">Gym</button><button class="chip" data-a="new" data-v="full">Full body</button><button class="chip" data-a="new" data-v="cardio">Run</button><button class="chip" data-a="new" data-v="ride">Cycle</button><button class="chip" data-a="new" data-v="yoga">Yoga</button><button class="chip" data-a="new" data-v="other">Other</button></div>`, {
    day(e) { day = +e.dataset.v; for (const c of e.parentNode.children) c.setAttribute("aria-pressed", c === e); },
    plan(e) { put(fromPlan(S.plan.find(p => p.id === e.dataset.v))); },
    new(e) { const v = e.dataset.v; put(fromPlan({ id: "", day: 0, title: { gym: "Gym session", full: "Full body", cardio: "Run", ride: "Cycle", yoga: "Yoga", other: "Activity" }[v], sub: "", kind: { full: "gym", ride: "cardio" }[v] || v, items: [] })); }
  });
  function put(s) {
    s.day = day; s.moved = true;
    if (!s.items.length && s.kind === "gym") s.custom = true;
    touch(cur).s.push(s); commit(); location.hash = `session/${cur}/${s.id}`;
  }
}

/* ---------- TRAIN: one workout ---------- */
const found = () => /^\d{4}-\d\d-\d\d$/.test(R.a || "") && week(R.a).s.find(s => s.id === R.b);
const showSets = (x, sets) => timed(x) ? sets.map(t => num(t.r) + " min").join(", ") : sets.map(t => (num(t.w) ? num(t.w) + (S.ex[x] && S.ex[x].bw ? " kg added" : " kg") : S.ex[x] && S.ex[x].bw ? "Bodyweight" : "0 kg") + " × " + num(t.r)).join(", ");
const short = (x, sets) => timed(x) ? showSets(x, sets) : sets.map(t => num(t.w) + "×" + num(t.r)).join(", ");
function sessionScreen() {
  const s = found();
  if (!s) return `<header class="glass head"><a class="ic" href="#week" aria-label="Back">‹</a><h1>Not found</h1></header><p>This session isn't in your log any more.</p>`;
  const date = plus(R.a, s.day);
  const head = `<header class="glass head"><a class="ic" href="#week" aria-label="Back to the week">‹</a><h1>${esc(s.title)}<div class="mut">${DAYS[s.day]} ${fmt(date)}</div></h1><button class="ic" data-a="smenu" data-v="${s.id}" aria-label="Session options">⋯</button></header>`;
  const note = `<label class="f" style="margin-top:14px">Notes<textarea data-n="note" placeholder="How it felt, what to change">${esc(s.note)}</textarea></label>`;
  const fin = `<button class="btn" data-a="finish">${s.done ? "Mark as not done" : "Finish session"}</button>`;
  if (s.kind === "yoga") {
    const pick = (n, label, list) => `<label class="f grow">${label}<select data-n="${n}"><option value="">Choose</option>${list.map(v => `<option${v === s[n] ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
    return head + `<div class="card">${act(s)}<div class="row">${pick("yt", "Type of yoga", YOGA)}${pick("yl", "Intensity", LEVELS)}</div><label class="f">Time, minutes<input data-n="min" inputmode="decimal" value="${esc(s.min)}"></label>${note}</div>` + fin;
  }
  if (s.kind !== "gym") return head + `<div class="card">${act(s)}<div class="row"><label class="f grow">Distance, km<input data-n="km" inputmode="decimal" value="${esc(s.km)}"></label><label class="f grow">Time, minutes<input data-n="min" inputmode="decimal" value="${esc(s.min)}"></label></div><p id="pace" class="mut">${pace(s)}</p>${note}</div>` + fin;
  return head + s.items.map((it, i) => {
    if (stretch(it.x)) return `<section class="card ex" data-i="${i}"><div class="row"><button data-a="xmenu" tabindex="-1" aria-hidden="true">${slo(it.x)}</button><h3 class="grow">${esc(exName(it.x))}</h3><button class="ic" data-a="xmenu" aria-label="Change ${esc(exName(it.x))}">⋯</button></div>
      ${it.sets.map((t, j) => `<div class="set str" data-j="${j}"><button class="btn" data-a="stretch">${counts(t) ? "Stretch again" : `Start ${stretchMins(it)} min`}</button><button class="ok" data-a="set" aria-pressed="${!!counts(t)}" aria-label="Stretch done"></button></div>`).join("")}</section>`;
    const last = lastTime(it.x, date, s.id), bw = (S.ex[it.x] || {}).bw, tip = !s.done && !it.sets.every(counts) && nextStep(it, last, date);
    return `<section class="card ex" data-i="${i}"><div class="row"><button data-a="xmenu" tabindex="-1" aria-hidden="true">${slo(it.x)}</button><div class="grow"><h3>${esc(exName(it.x))}</h3><p class="last">${it.reps ? "Aim for " + esc(it.reps) + " " + unit(it.x) : timed(it.x) ? "No target" : "No rep target"}${last ? `<br>Last time, ${fmt(last.d)}: <b>${short(it.x, last.sets)}</b>` : ""}</p></div>
      <button class="ic" data-a="xmenu" aria-label="Change ${esc(exName(it.x))}">⋯</button></div>${tip ? `<p class="tip2">${tip.w ? `<b>Try ${tip.w} kg${bw ? " added" : ""}.</b> ` : ""}${esc(tip.say)}</p>` : ""}
      ${it.sets.map((t, j) => {
        const q = suggest(it, j, last, tip);
        return `<div class="set${timed(it.x) ? " one" : ""}" data-j="${j}"><span>${j + 1}</span>${timed(it.x) ? "" : `<div class="fld${bw ? " more" : ""}"><input data-f="w" inputmode="decimal" autocomplete="off" aria-label="Weight, set ${j + 1}" value="${esc(t.w)}" placeholder="${q.w}"><u>${bw ? "kg<br>added" : "kg"}</u></div>`}<div class="fld"><input data-f="r" inputmode="${timed(it.x) ? "decimal" : "numeric"}" autocomplete="off" aria-label="${timed(it.x) ? "Minutes" : "Reps"}, set ${j + 1}" value="${esc(t.r)}" placeholder="${q.r}"><u>${unit(it.x)}</u></div><button class="ok" data-a="set" aria-pressed="${!!counts(t)}" aria-label="Set ${j + 1} done"></button>${isBest(it.x, t, R.a, s.id, date) ? `<div class="pb">New best</div>` : ""}</div>`;
      }).join("")}
      <div class="links"><button data-a="addset">Add set</button>${it.sets.length > 1 ? `<button data-a="cutset">Remove last set</button>` : ""}</div></section>`;
  }).join("") + `<button class="btn sec" style="background:var(--card)" data-a="addex">Add exercise</button>
    ${s.custom ? `<button class="btn sec" style="background:var(--card)" data-a="keep">Do these exercises every week</button>` : ""}
    ${note}` + fin;
}
const suggested = (s, it, j) => { const date = plus(R.a, s.day), last = lastTime(it.x, date, s.id); return suggest(it, j, last, !s.done && nextStep(it, last, date)); };
const pace = s => num(s.km) && num(s.min) ? (p => `${Math.floor(p / 60)}:${String(p % 60).padStart(2, "0")} per km, ${round(num(s.km) / num(s.min) * 60, 1)} km/h`)(Math.round(num(s.min) * 60 / num(s.km))) : "";

function exerciseMenu(s, i) {
  const it = s.items[i];
  const done = fn => () => { touch(R.a); fn(); s.custom = true; commit(); shut(); render(); };
  sheet(`<h2>${esc(exName(it.x))}</h2>${slo(it.x, "big-slo")}<label class="f">${timed(it.x) ? "Target, minutes" : "Rep target"}<input id="reps" value="${esc(it.reps)}" placeholder="${timed(it.x) ? 5 : "8–12"}"></label>
    <button class="btn" data-a="ok">Save target</button>
    <button class="btn sec" data-a="swap">Swap for another exercise</button>
    <div class="row"><button class="btn sec" data-a="up" ${i ? "" : "disabled"}>Move up</button><button class="btn sec" data-a="down" ${i < s.items.length - 1 ? "" : "disabled"}>Move down</button></div>
    <button class="btn sec" data-a="see">See progress</button><button class="btn bad" data-a="del">Remove from this session</button>`, {
    ok: () => { const v = $("#reps").value.trim(); done(() => { it.reps = v; })(); },
    swap: () => picker("Swap " + exName(it.x) + " for", x => done(() => {
      if (it.sets.some(t => t.w !== "" || t.r !== "")) s.items.splice(i + 1, 0, blankItem({ x, sets: it.sets.length, reps: it.reps }));   // keep what's logged
      else s.items[i] = blankItem({ x, sets: it.sets.length, reps: it.reps });
    })(), { m: (S.ex[it.x] || {}).m, have: s.items.map(t => t.x) }),
    up: done(() => move(s.items, i, -1)), down: done(() => move(s.items, i, 1)),
    see() { ui.seg = "Exercise"; ui.x = it.x; ui.m = ""; location.hash = "progress"; },
    del() { const go = done(() => s.items.splice(i, 1)); it.sets.some(counts) ? sure("Remove " + exName(it.x) + "?", "The sets you logged for it today will be deleted.", "Remove", go) : go(); }
  });
}

/* Choose from the person's own exercises and the built-in ones, or type a new name to create one.
   With many, several can be ticked and cb gets a list of ids; without, one tap chooses. */
const equip = x => (S.ex[x] && S.ex[x].q) || (CATALOG[x] || {}).q || (S.ex[x] && S.ex[x].bw ? "w" : "");
function choices() {
  const names = new Set(Object.values(S.ex).map(e => e.n.toLowerCase())), all = {};
  for (const x in S.ex) if (!S.ex[x].off) all[x] = S.ex[x];
  for (const x in CATALOG) if (!S.ex[x] && !names.has(CATALOG[x].n.toLowerCase())) all[x] = CATALOG[x];
  return all;
}
const own = x => { if (!S.ex[x]) S.ex[x] = clone(CATALOG[x]); return x; };
function picker(title, cb, { many, m = "", have = [] } = {}) {
  const all = choices(), order = Object.keys(all).sort((a, b) => all[a].n.localeCompare(all[b].n)), sel = [];
  const recent = order.filter(x => history(x).length).sort((a, b) => history(a).slice(-1)[0].d < history(b).slice(-1)[0].d ? 1 : -1).slice(0, 8);
  const opt = (v, t, on) => `<option value="${v}"${v === on ? " selected" : ""}>${t}</option>`;
  sheet(`<div class="pk"><div class="row"><h2 class="grow">${esc(title)}</h2><button class="ic" data-a="no" aria-label="Close">×</button></div>
    <input id="find" type="search" placeholder="Search or type a new one" aria-label="Search exercises" autocomplete="off" enterkeyhint="search">
    <div class="row"><select id="pm" aria-label="Body part">${opt("", "Any body part", m)}${opt("warm", "Warm & stretch", m)}${MUSCLES.map(v => opt(v, v, m)).join("")}</select><select id="pq" aria-label="Equipment">${opt("", "Any equipment", "")}${Object.entries(EQUIP).map(([v, t]) => opt(v, t, "")).join("")}</select></div></div>
    <div id="hits" style="min-height:50dvh"></div>${many ? `<div class="pf" hidden><button class="btn" data-a="add"></button></div>` : ""}`, {
    no: shut,
    pick(b) {
      const x = b.dataset.v;
      if (!many) { shut(); return cb(own(x)); }
      const i = sel.indexOf(x); i < 0 ? sel.push(x) : sel.splice(i, 1);
      $("#find").blur();                                       // puts the keyboard away so the Add button shows
      for (const el of sheetEl.querySelectorAll(".li")) if (el.dataset.v === x) el.setAttribute("aria-pressed", i < 0);
      $(".pf").hidden = !sel.length; $(".pf .btn").textContent = sel.length === 1 ? "Add 1 exercise" : `Add ${sel.length} exercises`;
    },
    add() { shut(); cb(sel.map(own)); },
    make() { editExercise("", $("#find").value.trim(), id => cb(many ? sel.map(own).concat(id) : id), $("#pm").value.replace("warm", "Other")); },
    clear() { $("#pm").value = $("#pq").value = ""; list(); }
  });
  const li = x => {
    const h = history(x).slice(-1)[0], best = h && h.sets.reduce((a, b) => num(b.w) > num(a.w) || (num(b.w) === num(a.w) && num(b.r) > num(a.r)) ? b : a);
    return `<button class="li" data-a="pick" data-v="${esc(x)}"${many ? ` aria-pressed="${sel.includes(x)}"` : ""}>${slo(x, "", true)}<span class="grow"><b>${esc(all[x].n)}</b><small>${esc([...(isWarm(x) ? [stretch(x) ? "Stretch" : "Warm-up"] : [all[x].m, EQUIP[equip(x)]]), have.includes(x) ? "already here" : ""].filter(Boolean).join(" · "))}</small></span>${best ? `<span class="val">${num(best.w) ? num(best.w) + " kg × " + num(best.r) : num(best.r) + " " + unit(x)}<small>${fmt(h.d)}</small></span>` : ""}</button>`;
  };
  const list = () => {
    const typed = $("#find").value.trim(), words = typed.toLowerCase().split(/[\s-]+/).filter(Boolean), fm = $("#pm").value, fq = $("#pq").value;
    const hits = order.filter(x => (!fm || (fm === "warm" ? isWarm(x) : all[x].m === fm)) && (!fq || equip(x) === fq) && words.every(w => `${all[x].n} ${all[x].m} ${EQUIP[equip(x)] || ""}${isWarm(x) ? " warm up" : ""} ${ALSO[x] || ""}`.toLowerCase().includes(w)));
    let html = "", letter = "";
    if (!typed && !fm && !fq && recent.length) html = `<h3>Recent</h3>${recent.map(li).join("")}`;
    for (const x of hits) { const c = all[x].n[0].toUpperCase(); if (!typed && c !== letter) html += `<h3>${esc(letter = c)}</h3>`; html += li(x); }
    if (!hits.length) html = `<p class="mut" style="margin-top:16px">Nothing matches.</p>${fm || fq ? `<button class="btn sec" data-a="clear">Look in all exercises</button>` : ""}`;
    if (typed && !order.some(x => all[x].n.toLowerCase() === typed.toLowerCase())) html += `<button class="btn${hits.length ? " sec" : ""}" data-a="make">Create “${esc(typed)}”</button>`;
    $("#hits").innerHTML = html; sheetEl.scrollTop = 0;
  };
  $("#find").oninput = $("#pm").onchange = $("#pq").onchange = list; $("#find").onfocus = e => e.target.select(); list();
}
function editExercise(x, name, cb, m) {
  const e = S.ex[x] || { n: name, m: m || "Other", bw: false }, q = equip(x);
  sheet(`<h2>${x ? "Edit exercise" : "New exercise"}</h2><label class="f">Name<input id="en" value="${esc(e.n)}"></label><label class="f">Main muscle<select id="em">${MUSCLES.map(m => `<option${m === e.m ? " selected" : ""}>${m}</option>`).join("")}</select></label>
    <label class="f">Equipment<select id="eq"><option value="">Not set</option>${Object.entries(EQUIP).map(([v, t]) => `<option value="${v}"${v === q ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="f">What you log<select id="eb"><option value="">Weight and reps</option><option value="1"${e.bw && !e.min ? " selected" : ""}>Bodyweight reps, plus any added weight</option><option value="2"${e.min ? " selected" : ""}>Time, in minutes</option></select></label>
    <button class="btn" data-a="ok">Save</button>${x ? `<button class="btn bad" data-a="off">Hide from the list</button>` : ""}`, {
    ok() {
      const n = $("#en").value.trim(); if (!n) return $("#en").focus();
      const clash = Object.keys(S.ex).find(q => q !== x && S.ex[q].n.toLowerCase() === n.toLowerCase());
      if (clash && !S.ex[clash].off) return toast("You already have an exercise with that name");
      const id = x || clash || (slug(n) && !S.ex[slug(n)] ? slug(n) : uid());
      S.ex[id] = { n, m: $("#em").value, bw: !!$("#eb").value, q: $("#eq").value }; if ($("#eb").value === "2") S.ex[id].min = true; if (e.warm) S.ex[id].warm = true; commit(); shut(); cb ? cb(id) : render();
    },
    off() { S.ex[x].off = true; commit(); shut(); render(); toast("Hidden. Its history is kept."); }
  });
}

/* ---------- rest timer ---------- */
let endAt = 0, tickId = 0, audio = null, typed = null;
let hold = null;                                              // the stretch being timed: {k, sid, x, j}
const stretchMins = it => Math.min(60, num(it.reps)) || 1;
/* Typing reps ticks the set, so the rest starts when the field is left, or when the tick is tapped to confirm. typed: {t: that set, x, ran} */
const restAfter = x => { unlockAudio(); if (!isWarm(x)) rest(S.set.rest); };
const restTyped = () => { if (!typed.ran) { typed.ran = true; restAfter(typed.x); } };
function endTimer() { clearInterval(tickId); $("#timer").hidden = true; hold = null; }
function rest(sec, stretching = null) {
  if (!sec) return;
  endTimer(); hold = stretching;
  endAt = Date.now() + sec * 1000; clearInterval(tickId); tickId = setInterval(tick, 250); tick();
}
function tick() {
  const t = $("#timer"), left = Math.ceil((endAt - Date.now()) / 1000);
  if (left <= 0) {
    const was = hold; endTimer(); if (was) stretched(was);
    if (left > -5) { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); beep(); toast(was ? "Longest you've ever been" : "Nap's over. Next set."); }
    return;
  }
  if (t.hidden) t.innerHTML = `<b></b><button data-a="more">+30 s</button><button data-a="skip">${hold ? "Stop" : "Skip"}</button>`;
  t.hidden = false; $("b", t).textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
}
/* A stretch ticks itself when its time is up, wherever in the app you are by then. */
function stretched({ k, sid, x, j }) {
  const s = ((S.weeks[k] || {}).s || []).find(s => s.id === sid), i = s ? s.items.findIndex(q => q.x === x) : -1, it = s && s.items[i], t = it && it.sets[j]; if (!t) return;
  t.r = String(stretchMins(it)); t.d = true; commit();
  if (!sheetEl.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return render();
  const b = R.tab === "session" && R.a === k && $(`.ex[data-i="${i}"] [data-j="${j}"] .ok`); if (b) b.setAttribute("aria-pressed", true);   // typing, or in a menu: change only the tick
}
$("#timer").onclick = e => {
  const a = e.target.dataset.a;
  if (a === "more") { endAt += 30000; tick(); }
  if (a === "skip") endTimer();
};
function unlockAudio() { if (S.set.sound && !audio) try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } if (audio && audio.state === "suspended") audio.resume(); }
function beep() {
  if (!audio || !S.set.sound) return;
  [0, .25].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .15; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .15); });
}
/* ---------- the coach comes out for a new best ---------- */
const praised = {};                                           // the strongest set he has already cheered, per exercise and session
function praise(it, t) {
  const s = found(), key = s.id + it.x, now = strength(it.x, t);
  if (!isBest(it.x, t, R.a, s.id, plus(R.a, s.day))) return;
  if (now <= (praised[key] || 0) || it.sets.some(o => o !== t && counts(o) && strength(it.x, o) >= now)) return;
  praised[key] = now; coach(exName(it.x));
}
function coach(name) {
  let box = $("#coach"); if (box) box.remove();
  box = document.createElement("div"); box.id = "coach"; box.setAttribute("role", "status");
  box.innerHTML = `<div><b>New PR!</b><span>${esc(name)}</span><em>Un-sloth-ably strong.</em></div><svg viewBox="8 4 100 110" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg>`;
  document.body.append(box);
  const svg = $("svg", box), start = performance.now(), vv = window.visualViewport;
  const step = () => {
    if (!box.isConnected) return;
    const sec = (performance.now() - start) / 1000, keys = vv ? innerHeight - vv.height - vv.offsetTop : 0;
    box.style.bottom = keys > 90 ? keys + 8 + "px" : "";                       // stay above the keyboard
    box.classList.toggle("up", !$("#timer").hidden); box.classList.toggle("in", sec < 5.3);
    svg.innerHTML = coachFrame(calm.matches ? 4.4 : sec);
    if (sec > 5.8) return box.remove();
    calm.matches ? setTimeout(step, 250) : requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* keep the screen on during a workout, where the browser allows it */
let lock = null;
async function awake() {
  const want = R.tab === "session" && document.visibilityState === "visible";
  try {
    if (want && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.onrelease = () => { lock = null; }; }
    else if (!want && lock) lock.release();
  } catch (e) { }
}
document.addEventListener("visibilitychange", awake);

/* ---------- PROGRESS ---------- */
const since = () => ui.range ? plus(today(), -ui.range) : "0000-01-01";
const pct = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(round(v)) + "%";
const chartCard = (id, title, help) => `<div class="card"><h3>${esc(title)}</h3>${help ? `<p class="mut">${esc(help)}</p>` : ""}<div class="chart" id="${id}"></div></div>`;
function progressScreen() {
  const top = `<header class="glass"><h1>Progress</h1>${chips("seg", ["Overview", "Exercise", "Muscles", "Body", "Group"].map(s => [s, s]), ui.seg, true)}${ui.seg === "Group" ? "" : chips("range", [[28, "4 wks"], [91, "3 mo"], [182, "6 mo"], [0, "All"]], ui.range, true)}</header>`;
  return top + { Overview: overview, Exercise: exerciseView, Muscles: muscleView, Body: bodyView, Group: groupView }[ui.seg]();
}
function overview() {
  const w = weekly(since()), full = typical(w);
  if (!w.length) return `<div class="card">${idle("Log a session and your charts start here.")}</div>`;
  const avg = f => full.length ? sum(full, f) / full.length : 0, tr = trends(since());
  const streak = streakOf(w), offs = offIn(since(), "9999-12-31").reverse();
  draw = () => {
    chart($("#c1"), w.map(r => ({ d: r.k, v: r.done, of: r.of })), { type: "bar", unit: "sessions", label: "Sessions per week", tip: p => `Week of ${fmt(p.d)}: ${p.v} of ${p.of}` });
    chart($("#c2"), w.map(r => ({ d: r.k, v: r.vol, s: r.sets })), { type: "bar", unit: "kg", label: "Weight lifted per week", tip: p => `Week of ${fmt(p.d)}: ${Math.round(p.v).toLocaleString()} kg, ${p.s} sets` });
    if ($("#c3")) chart($("#c3"), w.map(r => ({ d: r.k, v: r.km })), { type: "bar", unit: "km", label: "Distance per week", tip: p => `Week of ${fmt(p.d)}: ${round(p.v, 1)} km` });
  };
  return `<div class="tiles"><div class="tile"><span class="big">${round(avg(r => r.done), 1)}</span><small>sessions a week</small></div><div class="tile"><span class="big">${round(avg(r => r.sets))}</span><small>sets a week</small></div><div class="tile"><span class="big">${streak}</span><small>${streak === 1 ? "week" : "weeks"} in a row at your goal</small></div></div>
    ${chartCard("c1", "Sessions done each week", "Averages above leave out this week" + (w.some(r => r.off >= OFF_DAYS) ? " and weeks you were mostly off." : "."))}
    ${chartCard("c2", "Weight lifted each week", "Weight × reps over every set, in kg.")}
    ${w.some(r => r.km) ? chartCard("c3", "Distance each week", "") : ""}
    <h2>Time off</h2><div class="card list">${offs.map(f => `<button class="li" data-a="off" data-v="${esc(f.id)}"><span class="grow"><b>${OFF[f.kind].join(" ")}</b><small>${esc([span(f), f.note].filter(Boolean).join(" · "))}</small></span></button>`).join("") || `<p class="mut" style="padding:12px 0 0">Nothing flagged in this period.</p>`}<button class="btn sec" style="margin:8px 0 12px" data-a="off">Excuses (holiday, illness, injury)</button></div>
    <h2>What's moving</h2><p class="mut" style="margin:0 2px 8px">Your last few sessions against your first few in this period, by estimated max unless it says otherwise. Tap one for its chart.</p>
    <div class="card list">${tr.map(t => `<button class="li" data-a="openx" data-v="${esc(t.x)}"><span class="grow"><b>${esc(exName(t.x))}</b>${t.m === "e1rm" ? "" : `<small>${METRICS[t.m].n}</small>`}</span>${spark(t.p)}<span class="val" style="width:52px">${pct(t.pct)}</span></button>`).join("") || `<p class="mut" style="padding:12px 0">Needs at least four sessions of an exercise in this period.</p>`}</div>`;
}
function exerciseView() {
  const xs = Object.keys(S.ex).filter(x => history(x).length).sort((a, b) => S.ex[a].n.localeCompare(S.ex[b].n));
  if (!xs.length) return `<div class="card">${idle("Log a set and its chart appears here.")}</div>`;
  if (!xs.includes(ui.x)) { ui.x = [...xs].sort((a, b) => history(b).length - history(a).length)[0]; ui.m = ""; }
  const x = ui.x, ms = metricsFor(x); if (!ms.includes(ui.m)) ui.m = ms[0];
  const M = METRICS[ui.m], p = series(x, ui.m, since()), hist = history(x).filter(h => h.d >= since()).reverse();
  const best = p.reduce((a, b) => b.v >= a.v ? b : a, { v: 0 }), last = p[p.length - 1];
  draw = () => chart($("#c1"), p, { unit: M.u, label: exName(x) + ", " + M.n, tip: q => `${fmt(q.d)}: ${round(q.v, 1).toLocaleString()} ${M.u}` });
  return `<select data-c="x" aria-label="Exercise">${xs.map(q => `<option value="${esc(q)}"${q === x ? " selected" : ""}>${esc(S.ex[q].n)}</option>`).join("")}</select><div style="height:12px"></div>
    <div class="card">${slo(x, "big-slo")}${chips("metric", ms.map(m => [m, x && S.ex[x].bw && m === "top" ? "Added weight" : METRICS[m].n]), ui.m, true)}<p class="mut">${M.help}</p><div class="chart" id="c1"></div></div>
    ${p.length ? `<div class="tiles"><div class="tile"><span class="big">${round(best.v, 1).toLocaleString()}</span><small>best ${M.u}, ${fmt(best.d)}</small></div><div class="tile"><span class="big">${round(last.v, 1).toLocaleString()}</span><small>latest ${M.u}, ${fmt(last.d)}</small></div><div class="tile"><span class="big">${hist.length}</span><small>sessions</small></div></div>` : ""}
    <h2>Every session</h2><div class="card list">${hist.map(h => `<a class="li" href="#session/${h.k}/${h.sid}"><span class="grow"><b>${fmt(h.d)}</b><small>${showSets(x, h.sets)}</small></span><span class="val">${round(M.f(h), 1).toLocaleString()} <small style="display:inline">${M.u}</small></span></a>`).join("") || `<p class="mut" style="padding:12px 0">None in this period.</p>`}</div>`;
}
function muscleView() {
  const w = weekly(since()), full = typical(w), base = full.length ? full : w;
  if (!w.length) return `<div class="card">${idle("Log a session and your muscle balance appears here.")}</div>`;
  const rows = MUSCLES.map(m => [m, sum(base, r => r.m[m] || 0) / base.length]).filter(r => r[1] || !["Other"].includes(r[0])).sort((a, b) => b[1] - a[1]), top = rows[0][1] || 1;
  const m = MUSCLES.includes(ui.mus) ? ui.mus : rows[0][0];
  draw = () => chart($("#c1"), w.map(r => ({ d: r.k, v: r.m[m] || 0 })), { type: "bar", unit: "sets", label: m + " sets per week", tip: p => `Week of ${fmt(p.d)}: ${p.v} sets` });
  return `<div class="card"><h3>Sets per muscle, average week</h3><p class="mut">Each exercise counts towards its main muscle only. A common guide for growth is 10 to 20 sets a week.</p>${rows.map(([n, v]) => `<div class="hb"><span>${n}</span><i style="width:${v / top * 100}%"></i><span class="val">${round(v, 1)}</span></div>`).join("")}</div>
    <h2>Week by week</h2><select data-c="mus" aria-label="Muscle">${MUSCLES.map(q => `<option${q === m ? " selected" : ""}>${q}</option>`).join("")}</select><div style="height:12px"></div>${chartCard("c1", m + ", sets each week", "")}`;
}
function bodyView() {
  const p = S.body.filter(b => b.d >= since()).map(b => ({ d: b.d, v: b.kg }));
  draw = () => chart($("#c1"), p, { unit: "kg", label: "Bodyweight" });
  return stepsCard() + `<div class="card"><h3>Log your weight</h3><div class="row" style="margin-top:8px"><input id="bd" type="date" aria-label="Date" value="${today()}" max="${today()}"><input id="bk" inputmode="decimal" placeholder="kg" aria-label="Weight in kg"></div><button class="btn" data-a="weigh">Save weight</button></div>
    ${chartCard("c1", "Bodyweight, kg", "")}
    ${p.length ? `<div class="card list">${[...p].reverse().map(b => `<div class="li"><span class="grow">${fmt(b.d)}</span><span class="val">${b.v} kg</span><button class="ic" data-a="unweigh" data-v="${b.d}" aria-label="Delete ${fmt(b.d)}">×</button></div>`).join("")}</div>` : ""}`;
}

/* ---------- PLAN ---------- */
function planScreen() {
  const p = S.plan.find(q => q.id === R.a);
  if (!p) return `<header class="glass head"><a class="ic" href="#more" aria-label="Back to More">‹</a><h1>Weekly plan</h1></header><p class="mut">Each new week starts from this. To change one week only, open that session in Train instead.</p>${S.plan.length ? "" : setUpCard}
    ${DAYS.map((n, d) => S.plan.filter(q => q.day === d).map((q, i) => `${i ? "" : `<h2>${n}</h2>`}<a class="card" style="display:flex;text-decoration:none;align-items:center;margin-bottom:8px" href="#plan/${q.id}"><span class="grow"><h3>${esc(q.title)}</h3><span class="mut">${esc([q.kind === "gym" ? q.items.map(t => exName(t.x)).join(", ") || "Tap to add exercises" : "", q.sub].filter(Boolean).join(" · "))}</span></span></a>`).join("")).join("")}
    ${S.plan.length ? `<button class="btn" style="margin-top:20px" data-a="newplan">Add a session to every week</button>` : ""}
    ${Object.keys(S.ex).length ? `<h2>Exercises</h2><button class="btn sec" style="background:var(--card)" data-a="lib">Edit your exercise list</button>` : ""}`;
  return `<header class="glass head"><a class="ic" href="#plan" aria-label="Back to the plan">‹</a><h1>${esc(p.title)}</h1></header>
    <div class="card"><label class="f">Name<input data-p="title" value="${esc(p.title)}"></label><label class="f">Details<input data-p="sub" value="${esc(p.sub)}" placeholder="Time, distance, a reminder"></label>
    <label class="f">Type<select data-p="kind">${[["gym", "Gym"], ["cardio", "Run or ride"], ["yoga", "Yoga"], ["other", "Other"]].map(([v, t]) => `<option value="${v}"${v === p.kind ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <p class="mut">Day</p>${chips("pday", DAYS.map((n, i) => [i, n.slice(0, 3)]), p.day, true)}</div>
    ${p.kind === "gym" ? `<div class="card list">${p.items.map((it, i) => `<div class="pi" data-i="${i}"><div class="row"><h3 class="grow">${esc(exName(it.x))}</h3><button class="ic" data-a="pmenu" aria-label="Move, swap or remove ${esc(exName(it.x))}">⋯</button></div>
      <div class="row"><div class="step"><button class="ic" data-a="less" aria-label="Fewer sets">−</button><b>${it.sets}</b><button class="ic" data-a="plus" aria-label="More sets">+</button></div><span class="mut">${it.sets === 1 ? "set" : "sets"} of</span><input data-pr class="grow" value="${esc(it.reps)}" aria-label="Target" placeholder="${timed(it.x) ? 5 : "8–12"}"><span class="mut">${unit(it.x)}</span></div></div>`).join("") || `<p class="mut" style="padding:12px 0 2px">No exercises yet.</p>`}</div>` + `<button class="btn" data-a="padd">Add exercise</button>` : ""}
    <button class="btn bad" data-a="pkill">Delete this session from the plan</button>`;
}
/* Keeps its place while moving, so an exercise can go several places in a row. */
function planMenu(i) {
  const p = plan(), t = p.items[i], go = by => () => { move(p.items, i, by); changed(p); planMenu(i + by); };
  sheet(`<h2>${esc(exName(t.x))}</h2><p class="mut">Number ${i + 1} of ${p.items.length} in ${esc(p.title)}</p>
    <div class="row"><button class="btn sec" data-a="up" ${i ? "" : "disabled"}>Move up</button><button class="btn sec" data-a="down" ${i < p.items.length - 1 ? "" : "disabled"}>Move down</button></div>
    <button class="btn sec" data-a="swap">Swap for another exercise</button><button class="btn bad" data-a="del">Remove</button><button class="btn" data-a="no">Done</button>`, {
    up: go(-1), down: go(1), no: shut,
    swap() { picker("Swap " + exName(t.x) + " for", x => { t.x = x; changed(p); }, { m: (S.ex[t.x] || {}).m, have: p.items.map(q => q.x) }); },
    del() { p.items.splice(i, 1); changed(p); shut(); }
  });
}
function library() {
  sheet(`<h2>Exercises</h2>${Object.keys(S.ex).filter(x => !S.ex[x].off).sort((a, b) => S.ex[a].n.localeCompare(S.ex[b].n)).map(x => `<button class="li" data-a="e" data-v="${esc(x)}"><span class="grow"><b>${esc(S.ex[x].n)}</b><small>${S.ex[x].m}${S.ex[x].bw ? ", bodyweight" : ""}</small></span></button>`).join("")}<button class="btn" data-a="n">New exercise</button>`,
    { e(b) { editExercise(b.dataset.v); }, n() { editExercise("", ""); } });
}

/* ---------- MORE ---------- */
function moreScreen() {
  const n = Object.keys(S.weeks).filter(k => S.weeks[k].s.some(started)).length;
  return `<header class="glass"><h1>More</h1></header>
    <div class="card"><h3>Weekly plan</h3><p class="mut">${S.plan.length ? `${S.plan.length} ${S.plan.length === 1 ? "session" : "sessions"} in your usual week.` : "What you do in a usual week. Nothing in it yet."}</p><a class="btn sec link" href="#plan">Change weekly plan</a></div>
    <div class="card"><h3>Skin</h3><div class="skins">${Object.keys(SKINS).map(k => `<button data-a="skin" data-v="${k}" data-skin="${k}" data-mode="${shade(S.set)}" aria-pressed="${k === skinOf(S.set)}"><img src="icons/${k}-180.png" alt="" width="54" height="54"><b>${SKINS[k]}</b></button>`).join("")}</div>${chips("mode", MODES, modeOf(S.set), true)}</div>
    <div class="card"><h3>Weekly goal</h3><p class="mut">The number of sessions that makes a good week.</p>${chips("setgoal", [1, 2, 3, 4, 5, 6, 7].map(n => [n, n]), goalOf(), true)}</div>
    ${accountCard()}<div class="card"><h3>Rest timer</h3><p class="mut">Starts when you tick a set.</p>${chips("rest", [[0, "Off"], [60, "1:00"], [90, "1:30"], [120, "2:00"], [180, "3:00"]], S.set.rest, true)}<p class="mut">Sound when it ends</p>${chips("sound", [[1, "On"], [0, "Off"]], S.set.sound ? 1 : 0)}</div>
    <div class="card"><h3>Backup</h3><p class="mut">Your log, ${n} ${n === 1 ? "week" : "weeks"} so far, ${C.uid ? "is kept on this phone and in your account. A file of your own is an optional extra." : "is stored only on this phone. Deleting the app deletes it, so save a copy now and then."} ${S.backup ? "Last backup: " + fmt(S.backup) + "." : "No backup yet."}</p>
    <button class="btn sec" data-a="export">Save a backup</button><button class="btn sec" data-a="csv">Export sets as a spreadsheet</button>
    <label class="btn sec" style="display:grid;place-items:center;cursor:pointer">Load a backup<input type="file" id="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></label></div>
    <p class="mut" style="text-align:center">Version ${APP_VERSION}. Updates install by themselves when you have signal.</p>`;
}
async function give(name, text, type) {
  const f = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === "AbortError") return false; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); return true;
}
function csv() {
  const q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, out = ["Date,Session,Exercise,Muscle,Set,Weight kg,Reps or minutes"];
  for (const k of Object.keys(S.weeks).sort()) for (const s of [...S.weeks[k].s].sort((a, b) => a.day - b.day)) for (const it of s.items)
    it.sets.filter(counts).forEach((t, i) => out.push([plus(k, s.day), q(s.title), q(exName(it.x)), (S.ex[it.x] || {}).m || "", i + 1, num(t.w), num(t.r)].join(",")));
  return "\ufeff" + out.join("\r\n");
}

/* ---------- actions ---------- */
const SCREENS = { home: homeScreen, week: weekScreen, session: sessionScreen, progress: progressScreen, plan: planScreen, more: moreScreen };
const at = e => +e.closest("[data-i]").dataset.i;
const plan = () => S.plan.find(q => q.id === R.a);
const changed = p => { planChanged(p.id); commit(); render(); };
const ACT = {
  heads: headSheet,
  start(e) { location.hash = `session/${e.dataset.k}/${e.dataset.v}`; }, mysteps() { ui.seg = "Body"; location.hash = "progress"; }, goal: goalSheet, solo() { S.set.solo = 1; commit(); render(); },
  group() { ui.seg = "Group"; ui.gw = 0; location.hash = "progress"; },
  hint() { S.set.hint = 1; commit(); render(); },
  off(e) { timeOff(e.dataset.v || ""); },
  wk(e) { cur = plus(cur, +e.dataset.v); render(); }, now() { cur = mondayOf(today()); render(); },
  done(e) { const s = touch(cur).s.find(q => q.id === e.dataset.v); s.done = !s.done; commit(); render(); },
  smenu(e) { sessionMenu(R.tab === "session" ? R.a : cur, e.dataset.v); },
  addsess: addSession, setup: setUp,
  /* workout */
  set(e) {
    const s = found(), it = s.items[at(e)], j = +e.closest(".set").dataset.j, t = it.sets[j]; touch(R.a);
    if (counts(t) && typed && typed.t === t) { restTyped(); typed = null; }
    else if (counts(t)) t.d = false;
    else {
      const q = suggested(s, it, j);
      if (t.w === "") t.w = q.w;
      if (stretch(it.x)) { t.r = String(stretchMins(it)); if (hold && hold.x === it.x) endTimer(); }
      if (t.r === "") t.r = q.r;
      if (!num(t.r)) { commit(); render(); return toast(timed(it.x) ? "Enter your minutes first" : "Enter your reps first"); }
      t.d = true; restAfter(it.x);
    }
    commit(); render();
    praise(it, t);
  },
  stretch(e) {
    touch(R.a); const s = found(), it = s.items[at(e)]; unlockAudio();
    rest(stretchMins(it) * 60, { k: R.a, sid: s.id, x: it.x, j: +e.closest(".set").dataset.j });
  },
  addset(e) { const it = found().items[at(e)], l = it.sets[it.sets.length - 1]; touch(R.a); it.sets.push({ w: l ? l.w : "", r: "", d: false }); commit(); render(); },
  cutset(e) { touch(R.a); found().items[at(e)].sets.pop(); commit(); render(); },
  xmenu(e) { exerciseMenu(found(), at(e)); },
  addex() { picker("Add exercises", xs => { const s = found(); touch(R.a); addItems(s.items, xs, blankItem); s.custom = true; commit(); render(); }, { many: true, have: found().items.map(t => t.x) }); },
  keep() {
    const s = found(), items = s.items.map(i => ({ x: i.x, sets: i.sets.length, reps: i.reps })), p = S.plan.find(q => q.id === s.p);
    sure("Do these every week?", p ? `Your usual ${p.title} session will change to these exercises.` : `${s.title} will be added to every week on ${DAYS[s.day]}.`, "Update my plan", () => {
      touch(R.a);
      if (p) p.items = items; else { const n = { id: uid(), day: s.day, title: s.title, sub: s.sub, kind: s.kind, items }; S.plan.push(n); s.p = n.id; }
      s.custom = false; changed(p || S.plan[S.plan.length - 1]); toast("Plan updated");
    });
  },
  finish() { const s = found(); touch(R.a); s.done = !s.done; commit(); if (s.done) { endTimer(); location.hash = "week"; toast(s.title + " done"); } else render(); },
  /* progress */
  seg(e) { ui.seg = e.dataset.v; render(); }, range(e) { ui.range = +e.dataset.v; render(); }, metric(e) { ui.m = e.dataset.v; render(); },
  openx(e) { ui.seg = "Exercise"; ui.x = e.dataset.v; ui.m = ""; render(); scrollTo(0, 0); },
  weigh() {
    const kg = num($("#bk").value), d = $("#bd").value; if (!d || kg < 20 || kg > 400) return toast("Enter a weight in kg");
    S.body = S.body.filter(b => b.d !== d).concat({ d, kg }).sort((a, b) => a.d < b.d ? -1 : 1); commit(); render();
  },
  unweigh(e) { S.body = S.body.filter(b => b.d !== e.dataset.v); commit(); render(); },
  /* plan */
  newplan() { const p = { id: uid(), day: 0, title: "New session", sub: "", kind: "gym", items: [] }; S.plan.push(p); planChanged(p.id); commit(); location.hash = "plan/" + p.id; },
  pday(e) { plan().day = +e.dataset.v; changed(plan()); },
  pmenu(e) { planMenu(at(e)); },
  less(e) { const t = plan().items[at(e)]; t.sets = Math.max(1, t.sets - 1); changed(plan()); },
  plus(e) { const t = plan().items[at(e)]; t.sets = Math.min(12, t.sets + 1); changed(plan()); },
  padd() { picker("Add exercises", xs => { addItems(plan().items, xs); changed(plan()); }, { many: true, have: plan().items.map(t => t.x) }); },
  pkill() { const p = plan(); sure("Delete " + p.title + "?", "It goes from future weeks. Past sessions stay in your log.", "Delete", () => { S.plan = S.plan.filter(q => q !== p); planChanged(p.id); commit(); location.hash = "plan"; }); },
  lib: library,
  /* more */
  skin(e) { S.set.skin = e.dataset.v; commit(); render(); }, mode(e) { S.set.mode = e.dataset.v; commit(); render(); },
  setgoal(e) { S.set.goal = +e.dataset.v; commit(); render(); },
  rest(e) { S.set.rest = +e.dataset.v; commit(); render(); }, sound(e) { S.set.sound = e.dataset.v === "1"; commit(); render(); },
  async export() { const old = S.backup; S.backup = today(); if (await give(`training-log-${today()}.json`, JSON.stringify(S), "application/json")) { commit(); render(); } else S.backup = old; },
  csv() { give(`training-sets-${today()}.csv`, csv(), "text/csv"); }
};
document.addEventListener("click", e => {
  if (e.target === sheetEl) return shut();                    // tap outside closes the sheet
  const b = e.target.closest("[data-a]"); if (!b || b.closest("#timer")) return;
  const f = (b.closest("dialog") ? sheetEl.acts : ACT)[b.dataset.a]; if (f) f(b);
});

/* typing saves at once; the screen is only redrawn when the field is left */
view.addEventListener("input", e => {
  const t = e.target, d = t.dataset;
  if (d.f) { const it = found().items[at(t)], s = it.sets[+t.closest(".set").dataset.j]; touch(R.a); s[d.f] = t.value.trim(); if (d.f === "r") { s.d = num(s.r) > 0; if (!s.d) typed = null; else if (!num(t.defaultValue) && !(typed && typed.t === s)) { typed = { t: s, x: it.x }; unlockAudio(); } } t.closest(".set").querySelector(".ok").setAttribute("aria-pressed", !!counts(s)); commit(); }
  else if (d.n) { const s = found(); touch(R.a); s[d.n] = t.value; if ($("#pace")) $("#pace").textContent = pace(s); if (d.n === "yt") $(".act").outerHTML = act(s); commit(); }
  else if ("pr" in d) { plan().items[at(t)].reps = t.value.trim(); planChanged(plan().id); commit(); }
  else if (d.p && d.p !== "kind") { plan()[d.p] = t.value; planChanged(plan().id); commit(); }
});
view.addEventListener("focusin", e => { if (e.target.dataset.f && e.target.value) e.target.select(); });      // so typing replaces a filled-in number
view.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.f === "r" && num(t.value)) {                    // reps typed, suggested weight left as it was: that is the weight
    const s = found(), it = s.items[at(t)], row = t.closest(".set"), j = +row.dataset.j, box = row.querySelector("[data-f=w]");
    if (box && it.sets[j].w === "") { box.value = it.sets[j].w = suggested(s, it, j).w; commit(); }
  }
  if (t.dataset.f === "r" && typed) {
    const me = typed, s = found(), it = s.items[at(t)]; t.defaultValue = t.value;
    if (it && it.sets.includes(me.t)) praise(it, me.t);
    if (R.a === mondayOf(today()) && !s.done) restTyped();
    setTimeout(() => { if (typed === me) typed = null; }, 600);
  }
  if (t.dataset.c) { ui[t.dataset.c] = t.value; if (t.dataset.c === "x") ui.m = ""; render(); }
  if (t.dataset.p === "kind") { plan().kind = t.value; changed(plan()); }
  if (t.id === "file" && t.files[0]) t.files[0].text().then(x => {
    let o = null; try { o = JSON.parse(x); } catch (_) { }
    t.value = "";
    if (!valid(o)) return toast("That file isn't a backup from this app");
    sure("Load this backup?", `It holds ${Object.keys(o.weeks).length} weeks and replaces everything in the app now.`, "Load it", () => { const { stepKey, name, face, skin, mode } = S.set; S = normal(o); Object.assign(S.set, { skin, mode }); if (C.uid) Object.assign(S.set, { stepKey, name, face }); virt = {}; commit(); render(); toast("Backup loaded"); });
  });
});
addEventListener("storage", e => { if (e.key === KEY && e.newValue) { S = load(); index = null; virt = {}; render(); } });

route();
cloudStart();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

/* ---------- updates: look for one on opening and on coming back, then reload when nothing is in progress ---------- */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener("controllerchange", () => { if (had) { stale = true; refresh(); } });
  sw.register("sw.js", { updateViaCache: "none" }).then(reg => {
    const look = () => document.visibilityState === "visible" && reg.update().catch(() => { });
    look(); document.addEventListener("visibilitychange", () => { look(); refresh(); });
  }).catch(() => { });
}
