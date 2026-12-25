"use strict";
/* Small SVG charts drawn at the real width of their box. Each takes [{d: label key, v}]. */

const kfmt = v => v >= 10000 ? round(v / 1000, 1) + "k" : String(round(v, v < 100 ? 1 : 0));
function ticks(lo, hi, n, whole) {
  const raw = (hi - lo || 1) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10, 20, 50, 100].find(s => s * mag >= raw && !(whole && s * mag % 1)) * mag, out = [];
  for (let t = Math.floor(lo / step) * step; t < hi + step * .999; t += step) out.push(round(t, 4));
  return out;
}

/* opt: {type: "line"|"bar", unit, label, tip(p), span: days after the first that a bar covers, 6 if left out}. Time off is shaded on every chart. */
function chart(box, pts, opt) {
  const W = box.clientWidth, H = 200, L = 38, R = 14, T = 28, B = 26;
  if (!W) return;
  if (!pts.length) { box.innerHTML = '<p class="empty">Nothing logged in this period yet.</p>'; return; }
  const bar = opt.type === "bar", vs = pts.map(p => p.v), hi = Math.max(...vs), lo = Math.min(...vs);
  const pad = (hi - lo) * .15 || hi * .05 || 1;
  const ts = bar ? ticks(0, hi || 1, 3, true) : ticks(Math.max(0, lo - pad), hi, 3);
  const y0 = ts[0], y1 = ts[ts.length - 1], y = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
  const t0 = +day(pts[0].d), t1 = +day(pts[pts.length - 1].d), slot = (W - L - R) / pts.length;
  const x = (p, i) => bar ? L + slot * (i + .5) : pts.length < 2 || t1 === t0 ? (L + W - R) / 2 : L + 6 + (W - L - R - 12) * (+day(p.d) - t0) / (t1 - t0);
  const xs = pts.map(x);
  let g = ts.map(t => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 7}" y="${y(t) + 4}" text-anchor="end">${kfmt(t)}</text>`).join("");

  const end = p => bar ? plus(p.d, opt.span == null ? 6 : opt.span) : p.d, offs = offIn(pts[0].d, end(pts[pts.length - 1]));
  const pos = d => L + 6 + (W - L - R - 12) * Math.max(0, Math.min(1, (+day(d) - t0) / (t1 - t0)));
  let bands = "", iconAt = -99;
  for (const f of offs) {
    let a, b;
    if (bar) { const hit = pts.map((p, i) => i).filter(i => pts[i].d <= f.to && end(pts[i]) >= f.from); if (!hit.length) continue; a = L + slot * hit[0]; b = L + slot * (hit[hit.length - 1] + 1); }
    else if (t1 === t0) continue; else { a = pos(f.from) - 3; b = pos(f.to) + 3; }
    bands += `<rect class="band" x="${a}" y="${T}" width="${b - a}" height="${H - T - B}"/>`;
    if ((a + b) / 2 - iconAt >= 18) { iconAt = (a + b) / 2; bands += `<text x="${iconAt}" y="${T - 4}" text-anchor="middle">${OFF[f.kind][0]}</text>`; }
  }
  g = bands + g;

  let from = -99;                                   // date labels, only where they fit
  xs.forEach((q, i) => {
    if (q - from < 58 || (i < pts.length - 1 && xs[xs.length - 1] - q < 58)) return;
    from = q; g += `<text x="${Math.min(q, W - 20)}" y="${H - 6}" text-anchor="middle">${fmt(pts[i].d)}</text>`;
  });
  if (bar) {
    const w = Math.max(Math.min(2, slot), Math.min(24, slot - 2));
    pts.forEach((p, i) => {
      const h = y(0) - y(p.v), r = Math.min(4, h, w / 2);
      if (h > 0) g += `<path class="bar" fill="url(#glow)" data-i="${i}" d="M${xs[i] - w / 2} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`;
    });
  } else {
    g += `<polyline class="line" points="${pts.map((p, i) => xs[i] + "," + y(p.v)).join(" ")}"/>`;
    const best = vs.lastIndexOf(hi);
    if (pts.length <= 40) pts.forEach((p, i) => { g += `<circle class="dot${i === best ? " best" : ""}" cx="${xs[i]}" cy="${y(p.v)}" r="${i === best ? 5.5 : 4}"/>`; });
    g += `<text class="lab" x="${Math.max(L + 16, Math.min(W - R - 12, xs[best]))}" y="${y(hi) - 9}" text-anchor="middle">${kfmt(hi)}</text>`;
  }
  box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opt.label || "Chart")}, ${pts.length} points, latest ${kfmt(vs[vs.length - 1])} ${esc(opt.unit || "")}${offs.length ? ", shaded for " + offs.map(f => OFF[f.kind][1]).join(", ") : ""}">${g}<line class="cross" y1="${T}" y2="${H - B}" hidden/></svg><div class="tip" hidden></div>`;

  const tip = box.querySelector(".tip"), cross = box.querySelector(".cross");
  const show = e => {
    const px = e.clientX - box.getBoundingClientRect().left;
    let i = 0; xs.forEach((q, j) => { if (Math.abs(q - px) < Math.abs(xs[i] - px)) i = j; });
    tip.hidden = false; tip.textContent = opt.tip ? opt.tip(pts[i]) : fmt(pts[i].d) + ": " + kfmt(pts[i].v) + " " + (opt.unit || "");
    const f = offIn(pts[i].d, end(pts[i]))[0]; if (f) tip.textContent += " · " + OFF[f.kind][1];
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, xs[i] - tip.offsetWidth / 2)) + "px";
    cross.removeAttribute("hidden"); cross.setAttribute("x1", xs[i]); cross.setAttribute("x2", xs[i]);
  };
  box.onpointerdown = box.onpointermove = show;
  box.onpointerleave = () => { tip.hidden = true; cross.setAttribute("hidden", ""); };
}

function spark(p) {
  const vs = p.map(q => q.v), lo = Math.min(...vs), hi = Math.max(...vs), W = 64, H = 24;
  return `<svg class="spark" width="${W}" height="${H}" aria-hidden="true"><polyline class="line" points="${vs.map((v, i) => round(3 + i * (W - 6) / (vs.length - 1), 1) + "," + round(H - 4 - (v - lo) / (hi - lo || 1) * (H - 8), 1)).join(" ")}"/></svg>`;
}
