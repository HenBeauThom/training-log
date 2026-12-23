"use strict";
/* Holiday mode: the whole app in Australian colours. The choice is saved with the other settings. */
const oz = () => !!S.set.oz;
const BAR = { light: ["#E4DEF8", "#FFE6C2"], dark: ["#1B1430", "#0E2230"] };   // colour behind the status bar
function skin() {
  document.documentElement.classList.toggle("oz", oz());
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = BAR[m.media.includes("dark") ? "dark" : "light"][+oz()]; });
}
function party() {
  const p = document.createElement("div"); p.className = "party"; p.setAttribute("aria-hidden", "true");
  p.innerHTML = Array.from({ length: 26 }, (_, i) => `<span style="left:${Math.random() * 94}%;animation-delay:${(Math.random() * 1.4).toFixed(2)}s">${["🦘", "🐨", "🏄", "☀️", "🪃", "🐊", "🌴"][i % 7]}</span>`).join("");
  document.body.append(p); setTimeout(() => p.remove(), 4600);
}

/* Sydney Harbour at sunset */
const arch = [...Array(9)].map((_, i) => { const x = 34 + i * 16, k = (x - 98) / 80; return `M${x} 74V${(28 + 46 * k * k).toFixed(1)}`; }).join("");
const OZ_SCENE = `<svg class="scene" viewBox="0 0 360 116" aria-hidden="true">
  <circle cx="196" cy="70" r="40" fill="#FFF0B8" opacity=".9"/>
  <g fill="none" stroke="#6B2A2A" stroke-linecap="round"><path stroke-width="3.5" d="M18 74Q98 -18 178 74"/><path stroke-width="2" d="M18 82Q98 6 178 82"/><path stroke-width="1.5" d="${arch}"/><path stroke-width="4" d="M0 74H206"/></g>
  <path fill="#6B2A2A" d="M10 56h12v36H10zM174 56h12v36h-12z"/>
  <g fill="#FFFAF1" stroke="#E2B9A0" stroke-width="1"><path d="M224 86Q222 58 250 42Q250 66 262 86Z"/><path d="M246 86Q246 48 282 26Q278 60 294 86Z"/><path d="M278 86Q280 56 310 40Q306 66 318 86Z"/><path d="M308 86Q310 66 334 56Q329 72 338 86Z"/></g>
  <path fill="#8A3B2C" d="M212 85h136l6 9H206z"/>
  <path fill="#0A8791" d="M0 92q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V116H0z"/>
  <path fill="#F5CF8E" d="M0 108q90-12 180-3t180-3V116H0z"/></svg><span class="roo" aria-hidden="true"><i>🦘</i></span>`;

/* Every so often an animal runs along above the bottom bar. It never blocks a tap, and stays away while you type. */
const KOALA = `<svg width="62" height="50" viewBox="0 0 62 50"><g stroke="#7F8791" stroke-width="7" stroke-linecap="round"><path class="leg" d="M28 34v11"/><path class="leg b" d="M36 34v11"/><path class="leg b" d="M46 34v11"/><path class="leg" d="M53 34v11"/></g><ellipse cx="41" cy="27" rx="19" ry="13" fill="#9AA2AC"/><text x="0" y="31" style="font-size:30px">🐨</text></svg>`;
const CROC = `<svg width="112" height="44" viewBox="0 0 112 44"><g stroke="#3F7D3A" stroke-width="7" stroke-linecap="round"><path class="leg b" d="M50 31v8"/><path class="leg" d="M76 31v8"/></g>
  <path class="jaw" fill="#4E9446" d="M38 25L4 27Q0 30 4 32L40 34Z"/><path fill="#fff" d="M8 25l3 5 3-5 3 5 3-5 3 5 3-5 3 5 3-5z"/>
  <path fill="#5BA551" d="M3 21Q1 25 5 26L38 27Q42 35 54 35H80Q98 34 111 20Q96 25 86 19L82 13 77 17 72 11 67 16 62 10 57 15 52 10 47 15Q44 9 38 10Q32 11 31 17Z"/>
  <path fill="#CFE3A0" d="M44 31Q50 35 56 35H78Q84 35 90 32Q66 32 44 31Z"/><circle cx="37" cy="15" r="3.6" fill="#fff"/><circle cx="36" cy="15" r="1.9" fill="#1d2b16"/><circle cx="6" cy="22" r="1" fill="#2c5528"/>
  <g stroke="#4E9446" stroke-width="7" stroke-linecap="round"><path class="leg" d="M57 32v8"/><path class="leg b" d="M83 31v8"/></g></svg>`;
const ANIMALS = [["🦘", "hopper", 5], [CROC, "croc", 8], [KOALA, "koala", 9]];   // picture, gait, seconds to cross
let lastAnimal = -1;
function run() {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (!oz() || document.hidden || typing || document.querySelector("dialog[open], .runner") || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let i; do i = Math.floor(Math.random() * ANIMALS.length); while (i === lastAnimal);
  lastAnimal = i;
  const [pic, gait, secs] = ANIMALS[i], e = document.createElement("div");
  e.className = "runner " + gait + (Math.random() < .5 ? " right" : ""); e.setAttribute("aria-hidden", "true");
  e.style.animationDuration = secs + "s"; e.innerHTML = `<b><i>${pic}</i></b>`;
  e.onanimationend = ev => { if (ev.target === e) e.remove(); };
  document.body.append(e);
}
(function next(wait) { setTimeout(() => { run(); next(15000 + Math.random() * 20000); }, wait); })(6000);
