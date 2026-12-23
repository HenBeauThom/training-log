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
