"use strict";
/* The sloth. One jointed drawing, posed by numbers, so every exercise costs a line rather than a picture.

   Space is 120 x 120 with the floor at y 112. Side view faces right. A pose has:
     h  hip [x, y]      t  lean in degrees (0 upright, 90 face down with head right, -90 on its back with head left)
     n  extra head tilt  u  shoulders raised by
     arms: r hand relative to shoulder, or a hand on the page, or A [upper, lower] angles; e elbow side (1 or -1)
     legs: f foot on the page, or L [thigh, shin] angles; k knee side
     The far arm and leg copy the near ones unless given as r2, a2, A2, f2, L2.
   Angles for limbs: 0 hangs down, 90 points right, 180 up. In front view, x is mirrored for the other side.
   A move is a function of the equipment letter (EQUIP in catalog.js) giving:
     p poses, played to and fro (round: played as a loop; rest: share of each step spent holding still)   hold what the hands carry   from where a cable or band starts   back/fore scenery */
const { slo, act, pal, idle, MOVES, moveFor, slothFrame, face, coachFrame, calm } = (() => {
const INK = "var(--ink2)", PAD = "var(--mark)", FUR = "#A08A6C", FAR = "#7E6A50", CREAM = "#F0E3CA", PATCH = "#5E4735";
const line = (a, b, w, c = INK) => `<path d="M${a.map(r1)}L${b.map(r1)}" stroke="${c}" stroke-width="${w}"/>`;
const r1 = n => Math.round(n * 10) / 10;
const pad = (a, b) => line(a, b, 6, PAD);
const bench = (x1, x2, y) => pad([x1, y], [x2, y]) + line([x1 + 8, y + 4], [x1 + 8, 111], 3) + line([x2 - 8, y + 4], [x2 - 8, 111], 3);
const seat = (x, y, back = -8) => pad([x - 8, y], [x + 16, y]) + pad([x - 11, y - 4], [x - 11 + back, y - 34]) + line([x + 4, y + 4], [x + 4, 111], 3);
const stack = (x, y) => line([x, y], [x, 111], 3) + `<rect x="${x - 5}" y="78" width="10" height="32" rx="2" fill="${INK}" stroke="none"/>`;
const bent = (x, y, to = 111) => line([x, y], [x, to], 3);

const lie = { h: [66, 82], t: -90, f: [84, 110] }, stand = { h: [60, 77], t: 2, f: [60, 110] };
const mix = (o, ...more) => Object.assign({}, o, ...more);
const press = q => q === "m" ? "smith" : q;
const carryAt = q => ({ b: [6, 4], m: [6, 4], d: [11, 9], k: [11, 9], o: [11, 9] }[q] || [30, 2]);   // squats: bar on the back, bell at the chest, or arms out
/* Out and about: how far round a stride or pedal turn we are comes in as at. */
const ground = at => [0, 1, 2].map(i => { const x = (i * 40 + 80 - at * 80 + 120) % 120; return line([Math.max(4, x), 118], [Math.min(116, x + 14), 118], 2, "var(--line)"); }).join("");
const stride = (legs, arms, hips, t, s) => (q, at = 0) => ({ round: 1, s, back: ground(at), p: [0, 1, 2, 3, 4].map(i => ({ h: [58, hips[i % 2]], t, n: -t / 2, L: legs[i % 4], L2: legs[(i + 2) % 4], A: arms[(i + 2) % 4], A2: arms[i % 4] })) });
const tyre = (x, at) => `<circle cx="${x}" cy="94" r="16" stroke="${INK}" stroke-width="3"/>` + [0, 60, 120].map(d => { const v = dir(d - at * 360); return line(add([x, 94], v, 15), add([x, 94], v, -15), 1); }).join("");
const MOVES = {
  run: stride([[34, 6], [16, -16], [-30, -52], [22, -80]], [[38, 128], [-4, 88], [-50, 40], [-4, 88]], [75, 77.5], 12, .9),
  walk: stride([[24, 8], [3, -3], [-20, -34], [12, -32]], [[24, 36], [2, 12], [-24, -12], [2, 12]], [79, 77], 3, 1.5),
  ride: (q, at = 0) => {
    const v = dir(90 - at * 360), a = add([57, 93], v, 7), b = add([57, 93], v, -7), pose = { h: [47, 68], t: 42, n: -34, f: a, f2: b, a: [86, 64] };
    return { round: 1, s: 1.5, p: [pose, pose], back: ground(at) + tyre(28, at) + tyre(94, at) + line([28, 94], [57, 93], 3, PAD) + line([57, 93], [48, 79], 3, PAD) + line([28, 94], [49, 81], 3, PAD) + line([49, 81], [84, 75], 3, PAD) + line([57, 93], [84, 75], 3, PAD) + line([94, 94], [82, 65], 3, PAD) + line([82, 65], [89, 64], 3) + line([41, 77], [54, 77], 5) + line(a, b, 2.4) };
  },
  skip: (q, at = 0) => {
    const c = Math.cos(at * Math.PI * 2), up = Math.max(0, c) * 9, w = at * Math.PI * 2, hx = 29 + Math.cos(w) * 1.5, hy = 70 + Math.sin(w) * 2 - up / 2, y = 54 + 59 * c;
    const pose = { h: [60, 78 + Math.max(0, -c) * 2.5 - up], f: [7, 110 - up], a: [hx, hy] };
    const Y = (4 * y - hy) / 3, rope = `<path d="M${r1(60 - hx - 5)} ${r1(hy)}C${r1(60 - hx - 12)} ${r1(Y)} ${r1(60 + hx + 12)} ${r1(Y)} ${r1(60 + hx + 5)} ${r1(hy)}" stroke="${PAD}" stroke-width="2.6"/>`;
    return { front: 1, round: 1, s: .9, still: .12, p: [pose, pose], back: at < .5 ? rope : "", over: at < .5 ? "" : rope };      // up behind, down in front
  },
  /* warm-up machines. Feet and hands follow the parts they rest on */
  tread: (q, at = 0) => { const M = MOVES.run(q, at); return { round: 1, s: .9, p: M.p.map(o => mix(o, { h: [52, o.h[1] - 7] })), back: line([96, 104], [102, 50], 4) + pad([95, 51], [108, 47]) + line([99, 66], [84, 66], 3), over: line([16, 107], [104, 107], 7) + [0, 1, 2, 3].map(i => { const x = 20 + (i * 20 + 80 - at * 80) % 80; return line([x, 107], [x + 5, 107], 1.6, "var(--card)"); }).join("") }; },
  ellip: (q, at = 0) => {
    const v = dir(at * 360), a = add([54, 98], [v[0] * 13, v[1] * 4], 1), b = add([54, 98], [v[0] * -13, v[1] * -4], 1), ha = [83 - v[0] * 7, 52], hb = [83 + v[0] * 7, 52], pose = { h: [54, 69], t: 6, n: -4, f: a, f2: b, a: ha, a2: hb };
    const arm = (h, f) => line(h, [90, 80], 3) + line([90, 80], [90 - (h[0] - 83) * .6, 94], 3) + line([f[0] - 8, f[1] + 4], [90 - (h[0] - 83) * .6, 94], 4, PAD);
    return { round: 1, s: 1.7, p: [pose, pose], back: `<circle cx="102" cy="94" r="13" stroke="${INK}" stroke-width="3"/>` + line([102, 94], add([102, 94], v, 11), 2) + line([20, 111], [114, 111], 4) + line([90, 111], [94, 46], 3) + pad([90, 45], [100, 41]) + arm(hb, b), over: arm(ha, a) };
  },
  rower: (q, at = 0) => ({ s: 2.4, p: [{ h: [61, 91], t: 24, n: -14, f: [80, 97], r: [27, 11] }, { h: [47, 91], t: -16, n: 8, f: [80, 97], r: [13, 15] }], hold: "grip", from: [96, 80],
    back: line([14, 102], [98, 102], 4) + line([20, 102], [20, 111], 3) + line([92, 102], [92, 111], 3) + pad([between(61, 47, at) - 7, 98], [between(61, 47, at) + 7, 98]) + `<circle cx="103" cy="88" r="13" fill="${PAD}" stroke="none"/><circle cx="103" cy="88" r="4" fill="var(--card)" stroke="none"/>` + line([84, 90], [79, 103], 4) }),
  bike: (q, at = 0) => {
    const air = q === "air", w = at * Math.PI * 2, v = dir(90 - at * 360), a = add([57, 92], v, 7), b = add([57, 92], v, -7), sway = air ? Math.cos(w) * 6 : 0, ha = [84 + sway, 58], hb = [84 - sway, 58], R = air ? 17 : 12, c = [96, air ? 88 : 92];
    const pose = { h: [47, 67], t: air ? 16 : 30, n: air ? -12 : -24, f: a, f2: b, a: ha, a2: hb };
    const spin = [0, 45, 90, 135].slice(0, air ? 4 : 2).map(d => { const u = dir(d * (air ? 1 : 2) - at * 360); return line(add(c, u, R - 2), add(c, u, 2 - R), air ? 2 : 1.2, air ? PAD : INK); }).join("");
    return { round: 1, s: 1.3, p: [pose, pose], back: `<circle cx="${c[0]}" cy="${c[1]}" r="${R}" stroke="${INK}" stroke-width="3"/>` + spin + line([28, 111], [112, 111], 4) + line([44, 111], [47, 77], 4) + line([57, 92], [44, 100], 3) + line([57, 92], c, 3) + line(c, [c[0] - 4, 111], 3) + line([40, 76], [54, 76], 5) + line([84, 74], c, 3) + (air ? line([86, 82], hb, 3) + line([86, 82], ha, 3) : line([84, 74], [84, 56], 3) + line([80, 58], [89, 55], 3)) + line(a, b, 2.4) };
  },
  airbike: (q, at) => MOVES.bike("air", at),
  stairs: (q, at = 0) => {
    const c = Math.cos(at * Math.PI * 2) * 8, a = [62, 95 - c], b = [62, 95 + c], pose = { h: [54, 68], t: 12, n: -8, f: a, f2: b, a: [82, 60] }, lever = f => line([104, 98], [f[0] - 2, f[1] + 4], 4, PAD) + line([f[0] - 5, f[1] + 4], [f[0] + 10, f[1] + 3], 5);
    return { round: 1, s: 1.8, still: .05, p: [pose, pose], back: line([34, 111], [114, 111], 4) + line([104, 111], [98, 44], 4) + pad([92, 45], [104, 41]) + line([101, 74], [78, 61], 3) + lever(b), over: lever(a) };
  },
  ski: () => ({ s: 2, p: [mix(stand, { h: [54, 77], t: 8, n: -8, f: [54, 110], A: [128, 150] }), { h: [44, 86], t: 50, n: -28, f: [54, 110], A: [6, -24] }], hold: "grip", both: 1, from: [98, 14],
    back: line([102, 10], [102, 111], 5) + line([88, 111], [116, 111], 4) + `<circle cx="102" cy="62" r="11" fill="${PAD}" stroke="none"/><circle cx="102" cy="62" r="3.5" fill="var(--card)" stroke="none"/>` }),
  sleep: (q, at = 0) => ({ s: 6, asleep: 1, back: line([10, 113], [112, 113], 4, PAD), over: [0, 1, 2].map(i => { const f = (at + i / 3) % 1; return `<path d="M${r1(86 + f * 14)} ${r1(78 - f * 44)}h${r1(4 + f * 5)}l${r1(-4 - f * 5)} ${r1(5 + f * 6)}h${r1(4 + f * 5)}" stroke="${INK}" stroke-width="2" opacity="${r1(Math.sin(f * Math.PI) * 10 / 10)}"/>`; }).join(""), round: 1,
    p: [{ h: [44, 103], t: 82, n: -8, L: [-50, -96], A: [100, 78] }, { h: [44, 102], t: 79, n: -5, L: [-50, -96], A: [100, 78] }, { h: [44, 103], t: 82, n: -8, L: [-50, -96], A: [100, 78] }] }),
  /* in his armchair with a bag of crisps: rummage, up to the mouth, crunch, back for more */
  crisps: (q, at = 0) => {
    const ease = (a, b) => { const f = Math.max(0, Math.min(1, (at - a) / (b - a))); return f * f * (3 - 2 * f); }, up = ease(.2, .4) - ease(.62, .8), w = n => Math.sin(at * Math.PI * 2 * n), edge = "var(--frame)";
    const dig = up ? 0 : w(9) * 1.4, hand = [-7 + up * 12, 72 + dig - up * 13], chew = at > .46 ? w(12) : 0, c = [57 + up * 7, hand[1] - 3 - up * 1.5];
    const pose = { h: [60, 91], t: 0, n: chew * 1.6 + up * 3, u: chew * .5, f: [13, 110], a: hand, a2: [16, 83] };
    const box = (x, y, wd, h, r) => `<rect x="${x}" y="${y}" width="${wd}" height="${h}" rx="${r}" fill="var(--tick)" stroke="${edge}" stroke-width="2"/>`;
    const crumb = [0, 1, 2].map(i => { const f = (at - .48 - i * .05) / .22; return f > 0 && f < 1 ? `<circle cx="${r1(58 + i * 4 + f * (i - 1) * 5)}" cy="${r1(59 + f * f * 26)}" r="1.3" fill="#F5B82E"/>` : ""; }).join("");
    return { front: 1, round: 1, s: 5, still: .36, p: [pose, pose], back: box(27, 28, 66, 74, 15) + box(33, 90, 54, 17, 6) + box(15, 66, 20, 44, 9) + box(85, 66, 20, 44, 9),
      over: (at > .2 && at < .5 ? `<ellipse cx="${r1(c[0] - 4)}" cy="${r1(c[1])}" rx="5" ry="3.6" transform="rotate(-25 ${r1(c[0] - 4)} ${r1(c[1])})" fill="#F5B82E" stroke="#B97A14" stroke-width="1"/>` : "") + crumb
        + `<g transform="rotate(-6 52 84)"><path d="M41 70l3 2 3-2 3 2 3-2 3 2 3-2 3 2V97l-3-2-3 2-3-2-3 2-3-2-3 2-3-2Z" fill="#D8412F" stroke="${edge}" stroke-width="1.6"/><circle cx="51.5" cy="84" r="6.4" fill="#FFF3D6"/><ellipse cx="51.5" cy="84" rx="4" ry="2.8" transform="rotate(-25 51.5 84)" fill="#F5B82E"/></g>` + claws([41, 85], [36, 83]) };
  },
  wait: () => ({ front: 1, round: 1, s: 6, back: line([14, 113], [106, 113], 4, PAD), p: [{ h: [60, 98], t: -3, L: [72, -76], A: [38, 8] }, { h: [60, 98], t: 3, L: [72, -76], A: [38, 8] }, { h: [60, 98], t: -3, L: [72, -76], A: [38, 8] }] }),
  wave: () => ({ front: 1, round: 1, s: 1.6, p: [{ h: [60, 77], f: [8, 110], A: [120, 150], A2: [18, 6] }, { h: [60, 77], f: [8, 110], A: [120, 205], A2: [18, 6] }, { h: [60, 77], f: [8, 110], A: [120, 150], A2: [18, 6] }] }),
  reach: () => ({ front: 1, s: 5, p: [{ h: [57, 77], t: -20, A: [168, 188], f: [10, 110] }, { h: [63, 77], t: 20, A: [168, 188], f: [10, 110] }] }),
  fold: () => ({ s: 5, back: line([14, 113], [106, 113], 4, PAD), p: [{ h: [40, 102], t: 2, n: 0, f: [79, 107], A: [120, 140] }, { h: [40, 102], t: 50, n: -22, f: [79, 107], a: [80, 96] }] }),
  yoga: () => ({ round: 1, rest: .45, s: 17, back: line([8, 113], [114, 113], 4, PAD), p: [
    { h: [54, 77], t: -3, n: 0, f: [54, 110], f2: [56, 110], a: [74, 15], a2: [72, 14] },
    { h: [46, 77], t: 112, n: 0, f: [50, 110], f2: [52, 110], a: [66, 110], a2: [66, 110] },
    { h: [52, 91], t: 63, n: -38, f: [22, 106], f2: [24, 106], a: [80, 110], a2: [80, 110] },
    { h: [48, 102], t: 36, n: -30, f: [16, 108], f2: [18, 108], a: [74, 110], a2: [74, 110] },
    { h: [52, 76], t: 108, n: -30, f: [42, 109], f2: [44, 109], a: [106, 110], a2: [106, 110] },
    { h: [54, 88], t: 0, n: 0, f: [79, 110], f2: [28, 109], a: [92, 57], a2: [14, 57] },
    { h: [54, 77], t: -3, n: 0, f: [54, 110], f2: [56, 110], a: [74, 15], a2: [72, 14] }] }),
  calm: () => ({ front: 1, s: 7, back: line([14, 113], [106, 113], 4, PAD), p: [{ h: [60, 98], L: [72, -76], A: [38, 8] }, { h: [60, 97], u: 1, L: [72, -76], A: [100, 110] }, { h: [60, 97], u: 2, L: [72, -76], A: [160, 192] }] }),
  squat: q => ({ p: [mix(stand, { t: 6, r: carryAt(q) }), { h: [46, 96], t: 36, n: -22, f: [58, 110], r: carryAt(q) }], hold: q === "b" ? "back" : q === "m" ? "smithback" : q }),
  wallsit: () => ({ p: [{ h: [44, 92], t: 0, f: [61, 110], r: [16, 22] }, { h: [44, 93], t: 0, f: [61, 110], r: [16, 23] }], back: line([33, 30], [33, 111], 4) }),
  lunge: q => ({ p: [{ h: [56, 79], t: 3, f: [70, 110], f2: [42, 109], r: q === "b" || q === "m" ? [5, 4] : [2, 36] }, { h: [55, 95], t: 5, f: [72, 110], f2: [36, 109], r: q === "b" || q === "m" ? [5, 4] : [2, 36] }], hold: q === "b" ? "back" : q === "m" ? "smithback" : q, both: 1 }),
  stepup: q => ({ p: [{ h: [54, 79], t: 14, f: [74, 95], f2: [52, 110], r: [2, 36] }, { h: [72, 63], t: 2, f: [74, 95], f2: [62, 93], r: [2, 36] }], hold: q, back: `<rect x="62" y="98" width="34" height="13" rx="3" fill="${PAD}" stroke="none"/>` }),
  hinge: q => ({ p: [mix(stand, { r: [5, 36] }), { h: [44, 82], t: 72, n: -45, f: [54, 110], r: [1, q === "k" || q === "d" ? 28 : 26] }], hold: press(q), from: q === "c" ? [8, 104] : 0 }),
  legpress: () => ({ p: [{ h: [48, 93], t: -48, n: 20, f: [76, 74], r: [16, 24] }, { h: [48, 93], t: -48, n: 20, f: [63, 81], r: [16, 24] }], back: pad([39, 99], [17, 75]) + pad([41, 101], [56, 101]) + bent(46, 104), sled: 1 }),
  legext: () => ({ p: [{ h: [46, 84], t: -8, L: [90, -5], r: [8, 26] }, { h: [46, 84], t: -8, L: [90, 82], r: [8, 26] }], back: seat(46, 95), roll: 4 }),
  seatcurl: () => ({ p: [{ h: [46, 84], t: -8, L: [90, 80], r: [8, 26] }, { h: [46, 84], t: -8, L: [90, -25], r: [8, 26] }], back: seat(46, 95), roll: -4 }),
  legcurl: () => ({ p: [{ h: [54, 80], t: 90, n: -30, L: [-90, -88], a: [80, 102] }, { h: [54, 80], t: 90, n: -30, L: [-90, -190], a: [80, 102] }], back: bench(34, 92, 90), roll: 4 }),
  standcurl: () => ({ p: [{ h: [56, 77], t: 10, L: [0, 0], L2: [2, 0], r: [22, 12] }, { h: [56, 77], t: 10, L: [0, -115], L2: [2, 0], r: [22, 12] }], back: bent(84, 46), roll: 4 }),
  nordic: () => ({ p: [{ h: [42, 92], t: 2, n: 0, L: [0, -90], r: [12, 10] }, { h: [54, 98], t: 48, n: -20, L: [-48, -90], r: [14, 14] }], back: pad([20, 101], [28, 101]) }),
  bridge: () => ({ p: [{ h: [58, 104], t: -90, n: 12, f: [80, 110], a: [62, 108] }, { h: [56, 90], t: -119, n: 38, f: [80, 110], a: [56, 108] }] }),
  thrust: q => ({ p: [{ h: [54, 102], t: -56, f: [80, 110], a: [58, 92] }, { h: [60, 83], t: -90, n: 25, f: [80, 110], a: [62, 74] }], back: pad([12, 91], [30, 91]) + bent(20, 94), hold: q === "w" ? "w" : "b" }),
  calf: q => ({ p: [mix(stand, { r: q === "w" ? [14, 14] : q === "d" ? [2, 36] : [6, 4] }), { h: [60, 69], t: 2, f: [60, 102], r: q === "w" ? [14, 14] : q === "d" ? [2, 36] : [6, 4] }], toe: [68, 111], hold: { b: "back", m: "smithback" }[q] || q }),
  seatcalf: () => ({ p: [{ h: [45, 93], t: 0, f: [62, 109], r: [17, 24] }, { h: [45, 93], t: 0, f: [62, 101], r: [17, 24] }], toe: [70, 111], back: bench(32, 54, 104), knee: 1 }),
  bench: q => ({ p: [mix(lie, { r: [4, -12] }), mix(lie, { r: [2, -36] })], hold: press(q), back: bench(12, 74, 92), from: q === "r" ? [36, 92] : 0 }),
  floorpress: q => ({ p: [{ h: [64, 104], t: -90, f: [84, 110], r: [6, -14] }, { h: [64, 104], t: -90, f: [84, 110], r: [2, -36] }], hold: q }),
  incline: q => ({ p: [{ h: [62, 92], t: -52, f: [84, 110], r: [10, -10] }, { h: [62, 92], t: -52, f: [84, 110], r: [9, -36] }], hold: press(q), back: pad([54, 98], [24, 75]) + pad([58, 102], [72, 102]) + bent(48, 98) + bent(68, 104) }),
  chestpress: q => ({ p: [{ h: [44, 86], t: -4, f: [66, 110], r: [9, 8] }, { h: [44, 86], t: -4, f: [66, 110], r: [36, 3] }], hold: q === "m" ? "grip" : q, back: seat(44, 97), from: q === "m" ? [100, 104] : [6, 58], lever: q === "m" }),
  landmine: () => ({ p: [mix(stand, { h: [48, 77], t: 8, r: [12, 4] }), mix(stand, { h: [48, 77], t: 12, r: [28, -24] })], hold: "b", from: [112, 110], lever: 1 }),
  fly: q => ({ front: 1, p: [{ h: [60, 80], A: [88, 96], f: [9, 110] }, { h: [60, 80], a: [4, 48], f: [9, 110] }], hold: q === "m" ? "grip" : q, back: q === "c" ? line([8, 14], [8, 111], 3) + line([112, 14], [112, 111], 3) : q === "r" ? "" : `<rect x="50" y="22" width="20" height="66" rx="8" fill="${PAD}" stroke="none"/>`, from: q === "c" ? [52, 40] : 0, link: q === "r" }),
  pullover: q => ({ p: [mix(lie, { A: [172, 176] }), mix(lie, { A: [250, 262] })], hold: q, back: bench(24, 74, 92) }),
  pushup: q => ({ p: [{ h: [52, 91], t: 63, n: -38, f: [22, 106], a: [80, 110] }, { h: [54, 101], t: 84, n: -42, f: [22, 106], a: [80, 110] }] }),
  pike: () => ({ p: [{ h: [50, 78], t: 112, n: -10, f: [34, 108], a: [100, 110] }, { h: [54, 80], t: 128, n: -20, f: [36, 108], a: [100, 110] }] }),
  climb: () => ({ p: [{ h: [52, 90], t: 62, n: -38, f: [22, 106], f2: [58, 103], a: [80, 110] }, { h: [52, 90], t: 62, n: -38, f: [58, 103], f2: [22, 106], a: [80, 110] }], s: 1.1 }),
  dip: () => ({ p: [{ h: [57, 64], t: 6, L: [8, -70], a: [66, 70] }, { h: [51, 81], t: 24, L: [14, -70], a: [66, 70] }], back: line([46, 74], [100, 74], 4) + bent(96, 74) + bent(88, 74), hold: "w" }),
  ohp: q => ({ p: [mix(stand, { t: -2, r: [9, -3] }), mix(stand, { t: 0, r: [3, -34] })], hold: press(q) }),
  thruster: q => ({ p: [{ h: [46, 96], t: 32, n: -20, f: [58, 110], r: [10, 0] }, mix(stand, { t: 0, r: [9, -3] }), mix(stand, { t: 0, r: [3, -34] })], hold: q }),
  clean: q => ({ p: [{ h: [44, 88], t: 58, n: -35, f: [56, 110], r: [5, 28] }, mix(stand, { r: [8, 30] }), mix(stand, { t: -3, r: [10, -2] }), mix(stand, { t: 0, r: [3, -34] })], hold: q, s: 4 }),
  lateral: q => ({ front: 1, p: [{ h: [60, 77], A: [12, 8], f: [7, 110] }, { h: [60, 77], A: [84, 92], f: [7, 110] }], hold: q === "m" ? "grip" : q, from: q === "c" ? [20, 110] : 0 }),
  frontraise: q => ({ p: [mix(stand, { A: [6, 4] }), mix(stand, { t: -2, A: [88, 94] })], hold: q, from: q === "c" ? [8, 106] : 0 }),
  upright: q => ({ front: 1, p: [{ h: [60, 77], a: [8, 80], f: [7, 110] }, { h: [60, 77], a: [8, 50], f: [7, 110] }], hold: q, bar: q === "b" }),
  shrug: q => ({ front: 1, p: [{ h: [60, 77], u: 0, A: [10, 5], f: [7, 110] }, { h: [60, 77], u: 8, A: [10, 5], f: [7, 110] }], hold: q === "b" ? "d" : q, s: 1.8, bar: q === "b" }),
  extrot: q => ({ front: 1, p: [{ h: [60, 77], A: [6, -70], f: [7, 110] }, { h: [60, 77], A: [6, 80], f: [7, 110] }], hold: q, link: 1 }),
  row: q => ({ p: [{ h: [44, 82], t: 62, n: -30, f: [54, 110], r: [2, q === "b" ? 32 : 34] }, { h: [44, 82], t: 58, n: -30, f: [54, 110], r: [-6, 12] }], hold: press(q), from: q === "r" ? [56, 110] : 0 }),
  seatrow: q => ({ p: [{ h: [36, 94], t: 14, f: [68, 98], r: [33, 12] }, { h: [36, 94], t: -8, f: [68, 98], r: [9, 18] }], hold: q === "m" ? "grip" : q, back: bench(22, 50, 104) + line([72, 86], [72, 111], 4), fore: stack(108, 60), from: [106, 72] }),
  invrow: () => ({ p: [{ h: [62, 101], t: -79, n: 10, f: [95, 108], a: [38, 60] }, { h: [64, 92], t: -62, n: 0, f: [95, 108], a: [40, 60] }], hold: "bar", back: bent(40, 60) }),
  pulldown: q => ({ front: 1, p: [{ h: [60, 86], a: [25, 22], e: -1, f: [13, 109] }, { h: [60, 86], a: [22, 52], e: -1, f: [13, 109] }], hold: "w", bar: 1, hang: 1, back: pad([48, 96], [72, 96]) + bent(60, 98) }),
  pullup: () => ({ front: 1, p: [{ h: [60, 78], a: [20, 14], e: -1, L: [6, -8] }, { h: [60, 56], a: [20, 14], e: -1, L: [6, -8] }], back: line([24, 11], [96, 11], 4) + line([24, 11], [24, 111], 3) + line([96, 11], [96, 111], 3), hold: "w" }),
  straightarm: q => ({ p: [{ h: [50, 78], t: 20, n: -10, f: [52, 110], A: [108, 112] }, { h: [50, 78], t: 14, n: -5, f: [52, 110], A: [14, 18] }], hold: q, fore: stack(112, 8), from: [110, 10] }),
  facepull: q => ({ p: [mix(stand, { h: [44, 77], t: -4, f: [46, 110], r: [35, -2] }), mix(stand, { h: [44, 77], t: -8, f: [46, 110], r: [12, -12], e: 1 })], hold: q, fore: stack(110, 34), from: [108, 38] }),
  curl: q => ({ p: [mix(stand, { A: [2, 8] }), mix(stand, { t: -2, A: [8, 142] })], hold: q === "m" ? "grip" : q, from: q === "c" || q === "m" ? [102, 106] : q === "r" ? [62, 110] : 0 }),
  highcurl: q => ({ front: 1, p: [{ h: [60, 77], A: [92, 94], f: [7, 110] }, { h: [60, 77], A: [92, 225], f: [7, 110] }], hold: q, from: [52, 40], back: line([8, 14], [8, 111], 3) + line([112, 14], [112, 111], 3) }),
  pushdown: q => ({ p: [mix(stand, { h: [54, 78], t: 10, f: [56, 110], A: [4, 112] }), mix(stand, { h: [54, 78], t: 10, f: [56, 110], A: [2, 12] })], hold: q === "m" ? "grip" : q, fore: stack(100, 6), from: [90, 8] }),
  ohext: q => ({ p: [mix(stand, { t: 2, A: [168, 285] }), mix(stand, { t: 2, A: [172, 178] })], hold: q, from: q === "c" ? [14, 100] : 0 }),
  skull: q => ({ p: [mix(lie, { A: [176, 178] }), mix(lie, { A: [182, 275] })], hold: q, back: bench(12, 74, 92) }),
  kickback: q => ({ p: [{ h: [44, 82], t: 62, n: -30, f: [54, 110], A: [-78, 5] }, { h: [44, 82], t: 62, n: -30, f: [54, 110], A: [-78, -84] }], hold: q }),
  wrist: q => ({ p: [{ h: [46, 92], t: 14, f: [64, 110], A: [30, 84] }, { h: [46, 92], t: 14, f: [64, 110], A: [30, 104] }], hold: q, back: bench(34, 56, 103) }),
  plank: () => ({ p: [{ h: [50, 94], t: 75, n: -32, f: [17, 104], A: [4, 88] }, { h: [50, 97], t: 78, n: -32, f: [17, 104], A: [2, 88] }], s: 4 }),
  crunch: q => ({ p: [{ h: [60, 104], t: -89, f: [80, 110], head: 1 }, { h: [60, 104], t: -52, n: 18, f: [80, 110], head: 1 }] }),
  situp: () => ({ p: [{ h: [60, 104], t: -88, f: [82, 110], r: [14, -8] }, { h: [60, 104], t: -6, f: [82, 110], r: [22, 12] }] }),
  vup: () => ({ p: [{ h: [69, 104], t: -88, L: [90, 90], A: [265, 265] }, { h: [69, 104], t: -38, n: 10, L: [138, 138], A: [115, 115] }] }),
  kneelcrunch: q => ({ p: [{ h: [46, 92], t: 12, L: [0, -90], head: 1 }, { h: [42, 94], t: 86, L: [14, -90], head: 1 }], fore: stack(108, 6), from: [84, 8], hold: "c" }),
  sitcrunch: () => ({ p: [{ h: [46, 86], t: -6, f: [66, 110], r: [10, -6] }, { h: [46, 86], t: 44, f: [66, 110], r: [10, -4] }], back: seat(46, 97), hold: "grip" }),
  legraise: () => ({ p: [{ h: [65, 104], t: -90, L: [94, 94], a: [67, 109] }, { h: [65, 104], t: -90, L: [176, 178], a: [67, 109] }] }),
  flutter: () => ({ p: [{ h: [65, 104], t: -80, L: [102, 102], L2: [122, 122], a: [65, 109] }, { h: [65, 104], t: -80, L: [122, 122], L2: [102, 102], a: [65, 109] }], s: 1.2 }),
  hang: () => ({ p: [{ h: [58, 75], t: 0, L: [2, -4], a: [60, 9] }, { h: [54, 74], t: -8, L: [96, 92], a: [60, 9] }], hold: "bar" }),
  deadbug: () => ({ p: [{ h: [60, 104], t: -90, L: [180, 92], L2: [100, 96], A: [180, 180], A2: [262, 262] }, { h: [60, 104], t: -90, L: [100, 96], L2: [180, 92], A: [262, 262], A2: [180, 180] }] }),
  birddog: () => ({ p: [{ h: [38, 92], t: 72, n: -30, L: [0, -90], L2: [2, -90], a: [68, 110], A2: [2, 2] }, { h: [38, 92], t: 78, n: -34, L: [-96, -92], L2: [2, -90], a: [68, 110], A2: [98, 98] }] }),
  donkey: () => ({ p: [{ h: [46, 92], t: 72, n: -30, L: [0, -90], L2: [2, -90], a: [76, 110] }, { h: [46, 92], t: 76, n: -34, L: [-112, -168], L2: [2, -90], a: [76, 110] }] }),
  superman: () => ({ p: [{ h: [46, 106], t: 90, L: [-90, -90], A: [90, 90] }, { h: [46, 105], t: 74, n: -10, L: [-104, -108], A: [106, 112] }] }),
  backext: () => ({ p: [{ h: [54, 72], t: 138, n: 0, f: [30, 96], r: [8, 10] }, { h: [54, 72], t: 46, f: [30, 96], r: [10, 8] }], back: pad([42, 89], [56, 80]) + bent(50, 86) + pad([22, 91], [28, 88]) }),
  revhyper: () => ({ p: [{ h: [48, 74], t: 90, n: -30, L: [4, 0], a: [76, 96] }, { h: [48, 74], t: 90, n: -30, L: [-90, -94], a: [76, 96] }], back: bench(50, 92, 84) }),
  twist: q => ({ front: 1, p: [{ h: [60, 93], both: [36, 86], L: [66, -10], t: -7 }, { h: [60, 93], both: [84, 86], L: [66, -10], t: 7 }], hold: q === "m" ? "w" : "ball" }),
  chop: q => ({ front: 1, p: [{ h: [60, 78], both: [34, 34], f: [10, 110], t: -5 }, { h: [60, 80], both: [84, 86], f: [10, 110], t: 7 }], hold: q, from1: [6, 8], back: line([6, 6], [6, 111], 3) }),
  sideplank: () => ({ p: [{ h: [50, 92], t: 73, n: -30, f: [18, 106], A: [2, 88], A2: [178, 180] }, { h: [50, 97], t: 78, n: -34, f: [18, 106], A: [2, 88], A2: [178, 180] }], s: 4 }),
  sidebend: q => ({ front: 1, p: [{ h: [60, 77], t: -14, A: [6, 4], f: [8, 110] }, { h: [60, 77], t: 14, A: [6, 4], f: [8, 110] }], hold: q }),
  swing: q => ({ p: [{ h: [44, 84], t: 68, n: -40, f: [56, 110], r: [-20, 28] }, mix(stand, { t: -3, r: [36, 2] })], hold: q, s: 2 }),
  abduct: q => ({ front: 1, p: [{ h: [60, 77], a: [13, 72], L: [4, 2], L2: [4, 2] }, { h: [60, 77], t: -4, a: [13, 72], L: [42, 40], L2: [2, 2] }], tie: q === "c" ? [8, 106] : 0, loop: q === "r" }),
  openlegs: q => ({ front: 1, p: [{ h: [60, 86], a: [14, 88], f: [7, 109] }, { h: [60, 86], a: [14, 88], f: [27, 108] }], back: q === "m" ? `<rect x="49" y="36" width="22" height="56" rx="8" fill="${PAD}" stroke="none"/>` + bent(60, 90) : "", loop: q === "r" }),
  kick: q => ({ p: [{ h: [58, 77], t: 14, n: -8, L: [4, 0], L2: [2, 0], r: [24, 12] }, { h: [58, 77], t: 24, n: -16, L: [-50, -58], L2: [2, 0], r: [22, 12] }], back: bent(90, 46), tie: [92, 106] }),
  sled: () => ({ p: [{ h: [42, 84], t: 48, n: -25, L: [44, -20], L2: [-34, -40], r: [26, 10] }, { h: [42, 84], t: 48, n: -25, L: [-34, -40], L2: [44, -20], r: [26, 10] }], back: line([90, 50], [90, 106], 4) + pad([82, 108], [114, 108]) + `<rect x="94" y="84" width="16" height="22" rx="3" fill="${INK}" stroke="none"/>`, s: 1.4 }),
  carry: q => ({ p: [{ h: [60, 78], t: 4, L: [24, 6], L2: [-14, -34], r: [2, 36] }, { h: [60, 78], t: 4, L: [-14, -34], L2: [24, 6], r: [2, 36] }], hold: q, s: 1.6 }),
  jump: () => ({ p: [{ h: [46, 94], t: 42, n: -28, f: [56, 110], A: [-40, -30] }, mix(stand, { A: [90, 95] }), { h: [60, 66], t: 0, L: [6, -8], A: [172, 176] }], s: 1.8 }),
  burpee: () => ({ p: [{ h: [52, 91], t: 63, n: -38, f: [22, 106], a: [80, 110] }, { h: [54, 92], t: 60, n: -30, f: [56, 110], a: [80, 110] }, { h: [60, 70], t: 0, f: [60, 103], a: [66, 8] }], s: 3.4 }),
  slam: () => ({ p: [mix(stand, { t: -4, A: [165, 172] }), { h: [46, 90], t: 58, n: -20, f: [56, 110], A: [22, 14] }], hold: "ball", s: 2 }),
  ropes: () => ({ p: [{ h: [44, 88], t: 26, n: -12, f: [54, 110], r: [24, -8], r2: [24, 22] }, { h: [44, 88], t: 26, n: -12, f: [54, 110], r: [24, 22], r2: [24, -8] }], from: [116, 108], hold: "rope", s: .9 }),
  wheel: () => ({ p: [{ h: [40, 92], t: 54, n: -30, L: [-14, -90], a: [80, 104] }, { h: [50, 97], t: 80, n: -40, L: [-52, -90], a: [112, 104] }], hold: "wheel" })
};

/* Which move suits an exercise: the first line whose words are in its name. This also covers names people make up. */
const MATCH = [
  ["reach", /pre-?workout stretch/], ["fold", /stretch|cool.?down/],
  ["tread", /treadmill|running machine/], ["ellip", /elliptical|cross.?trainer/], ["rower", /rowing machine|\brower|\berg\b/], ["airbike", /air ?bike|assault/], ["bike", /\bbike|spinning/], ["stairs", /\bstair/], ["ski", /\bski\b|ski.?erg/],
  ["wallsit", /wall sit/], ["nordic", /nordic/], ["legpress", /leg press|single-leg press|calf press/], ["seatcurl", /seated leg curl/], ["standcurl", /standing leg curl/], ["legcurl", /leg curl|hamstring|glute-ham/], ["legext", /leg extension|leg ext|knee extension|single-leg extension/],
  ["seatcalf", /seated calf/], ["calf", /calf|calves|tibialis/], ["stepup", /step.?up/], ["skip", /skipping|jump(ing)? rope|skip rope/], ["jump", /jump|jacks|skip/], ["burpee", /burpee/], ["slam", /slam|wall ball/], ["ropes", /rope(s)?$|battle/], ["sled", /sled|prowler/], ["wheel", /wheel|rollout/],
  ["climb", /climber|bear crawl/], ["thruster", /thruster/], ["clean", /clean|snatch|jerk|tyre|tire/], ["swing", /swing/], ["abduct", /cable hip abduction|side walk/], ["carry", /carry|farmer|walk$/], ["lunge", /lunge|split squat/], ["squat", /squat/],
  ["openlegs", /abduct|adduct|clam/], ["donkey", /donkey|fire hydrant/], ["thrust", /hip thrust/], ["bridge", /bridge/], ["revhyper", /reverse hyper/], ["kick", /cable kickback|glute kickback/], ["hinge", /deadlift|good morning|rdl|pull-through|rack pull/],
  ["upright", /upright/], ["shrug", /shrug/], ["facepull", /face pull/], ["extrot", /rotation(?! machine)/], ["fly", /\bfly|flye|pec deck|crossover|rear delt|pull-apart/], ["lateral", /lateral|side raise/], ["frontraise", /front raise/],
  ["straightarm", /straight-arm/], ["pulldown", /pull-?.?down/], ["invrow", /inverted/], ["seatrow", /seated row|wide-grip seated|cable row|row machine/], ["pullup", /pull-?.?up|chin-?.?up|muscle.?up/], ["row", /\brow/], ["pullover", /pullover/],
  ["pike", /pike|handstand/], ["pushup", /push-?.?up|press-?.?up/], ["dip", /\bdips?\b/], ["landmine", /landmine/], ["floorpress", /floor press/], ["incline", /incline.*press/], ["ohp", /overhead press|military|shoulder press|push press|arnold|barbell press|kettlebell press|get-up/], ["chestpress", /chest press|pallof/], ["bench", /bench|dumbbell.*press/],
  ["skull", /skull/], ["ohext", /overhead.*exten|halo|^tricep extensions$/], ["kickback", /kickback/], ["pushdown", /push-?.?down|tricep/], ["highcurl", /overhead cable curl/], ["wrist", /wrist/], ["curl", /curl/],
  ["hang", /hanging|toes to bar|captain/], ["legraise", /leg raise|reverse crunch|knee raise/], ["kneelcrunch", /cable crunch/], ["sitcrunch", /crunch machine/], ["crunch", /crunch/], ["situp", /sit-?.?up/], ["vup", /v-?up|hollow/], ["flutter", /flutter/], ["deadbug", /dead bug/], ["birddog", /bird/],
  ["chop", /chop/], ["twist", /twist|torso/], ["sideplank", /side plank/], ["plank", /plank/], ["sidebend", /side bend/], ["superman", /superman/], ["backext", /back exten|hyperext/], ["ohp", /press/]
];
const USUAL = { Chest: "bench", Back: "row", Shoulders: "ohp", Biceps: "curl", Triceps: "pushdown", Quads: "squat", Hamstrings: "hinge", Glutes: "bridge", Calves: "calf", Core: "crunch", Other: "jump" };
function moveFor(name, muscle) { const n = name.toLowerCase(), m = MATCH.find(([, re]) => re.test(n)); return m ? m[0] : USUAL[muscle] || "jump"; }

/* Sessions without exercises: yoga by its type, the rest by the name. Nothing for an activity we have no move for. */
const actFor = s => s.kind === "yoga" ? (/yin|restor|kundalini/i.test(s.yt || s.title) ? "calm" : "yoga") : /cycl|\bbik(e|ing)|\brid(e|ing)|\bspin|peloton/i.test(s.title) ? "ride" : /walk|hik(e|ing)/i.test(s.title) ? "walk" : s.kind === "cardio" || /\b(run|jog)/i.test(s.title) ? "run" : "";

/* ---------- drawing ---------- */
const rad = d => d * Math.PI / 180, dir = d => [Math.sin(rad(d)), Math.cos(rad(d))], add = (p, d, n) => [p[0] + d[0] * n, p[1] + d[1] * n];
function reach(from, to, len, side) {                          // middle joint and end of a two-part limb
  let dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy) || .01;
  const most = len * 2 - .3; if (d > most) { dx *= most / d; dy *= most / d; d = most; }
  const k = Math.sqrt(Math.max(0, len * len - d * d / 4)) * side / d;
  return [[from[0] + dx / 2 + dy * k, from[1] + dy / 2 - dx * k], [from[0] + dx, from[1] + dy]];
}
const bend = (from, ang, len) => { const m = add(from, dir(ang[0]), len); return [m, add(m, dir(ang[1]), len)]; };
const between = (a, b, t) => typeof a === "number" ? a + (b - a) * t : Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a;
const limb = (a, b, c, w, col) => `<path d="M${a.map(r1)}L${b.map(r1)}L${c.map(r1)}" stroke="${col}" stroke-width="${w}"/>`;
const claws = (at, from, col = CREAM) => {
  const a = Math.atan2(at[1] - from[1], at[0] - from[0]);
  return [-.5, 0, .5].map(o => line(at, [at[0] + Math.cos(a + o) * 6.5, at[1] + Math.sin(a + o) * 6.5], 1.7, col)).join("");
};
/* Mid-brown patches, sleepy eyes, a tuft. x shifts the face to one side for the side view. */
const face = (x, blink) => `<path d="M-3 -10Q-5 -17 -9 -17M0 -11Q0 -19 -3 -20M3 -10Q5 -17 9 -17" stroke="${FUR}" stroke-width="2.4"/><ellipse rx="12.5" ry="11.5" fill="${FUR}" stroke="none"/><g transform="translate(${x})" stroke="none"><ellipse cy="1.2" rx="9.6" ry="8.2" fill="${CREAM}"/>
  <path d="M-1.8 -2Q-6 -5 -9 1Q-10 5 -7.2 5.4Q-3 4 -1.8 -2ZM1.8 -2Q6 -5 9 1Q10 5 7.2 5.4Q3 4 1.8 -2Z" fill="${PATCH}"/>
  ${blink ? `<path d="M-6.4 .6h3.4M3 .6h3.4" stroke="#fff" stroke-width="1.1"/>` : `<circle cx="-4.5" cy=".2" r="1.9" fill="#fff"/><circle cx="4.5" cy=".2" r="1.9" fill="#fff"/><circle cx="-4.2" cy=".5" r="1.15" fill="#221710"/><circle cx="4.8" cy=".5" r="1.15" fill="#221710"/><path d="M-6.7 .1Q-6.4 -2.3 -4.4 -2.3T-2.3 -.5ZM6.7 .1Q6.4 -2.3 4.4 -2.3T2.3 -.5Z" fill="#8A6C50"/>`}
  <ellipse cy="2.6" rx="2.1" ry="1.5" fill="#33231A"/></g><path d="M${x - 3.6} 5.4Q${x} 8.4 ${x + 3.6} 5.4" stroke="#33231A" stroke-width="1.1"/>`;

function kit(hold, p, front) {                                 // what one hand holds
  const [x, y] = p.map(r1), disc = (r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/>`;
  switch (hold) {
    case "b": case "smith": return disc(9.5, PAD) + disc(6, "var(--card)") + disc(4.4, PAD) + disc(1.8, INK);
    case "d": return front ? `<rect x="${x - 3.5}" y="${y - 6}" width="7" height="12" rx="2.4" fill="${PAD}" stroke="none"/>` : line([x - 5, y], [x + 5, y], 2.4) + line([x - 5.5, y - 3.6], [x - 5.5, y + 3.6], 4, PAD) + line([x + 5.5, y - 3.6], [x + 5.5, y + 3.6], 4, PAD);
    case "k": return `<path d="M${x - 3.6} ${y + 5}V${y}Q${x} ${y - 4} ${x + 3.6} ${y}V${y + 5}" stroke="${INK}" stroke-width="2.2"/><circle cx="${x}" cy="${y + 9}" r="6" fill="${PAD}" stroke="none"/>`;
    case "o": return disc(8, PAD) + disc(2, "var(--card)");
    case "ball": return disc(7.5, PAD);
    case "wheel": return disc(7, PAD) + disc(2, INK);
    case "bar": return disc(3, INK);
    case "c": case "grip": case "r": return line([x, y - 3.5], [x, y + 3.5], 3, INK);
  }
  return "";
}

/* One frame. at runs 0 to 1 from the first pose to the last. */
function slothFrame(id, q, at, blink) {
  const M = MOVES[id](q, at); blink = blink || M.asleep;
  const n = M.p.length - 1, i = Math.min(n - 1, Math.floor(at * n)), P = M.p[i], N = M.p[i + 1], pose = {};
  let f = at * n - i; if (M.rest) { f = Math.max(0, (f - M.rest) / (1 - M.rest)); f = f * f * (3 - 2 * f); }
  for (const key in P) pose[key] = key in N ? between(P[key], N[key], f) : P[key];
  /* poses that place a limb in different ways: work both out, then blend the joints */
  const solve = o => {
    const side = M.front, tilt = [Math.sin(rad(o.t || 0)), -Math.cos(rad(o.t || 0))], S0 = add(o.h, tilt, 30 + (o.u || 0)), out = { h: o.h, s: S0, t: o.t || 0, n: o.n || 0 };
    const nod = rad((o.t || 0) + (o.n || 0) * .7), hc = add(S0, side ? tilt : [Math.sin(nod), -Math.cos(nod)], side ? 13 : 14); out.c = hc;
    for (const far of [0, 1]) {
      const sx = side && far ? -1 : 1, two = k => far && o[k + "2"] ? o[k + "2"] : o[k], off = side ? 0 : far ? 2.5 : 0;
      const sh = side ? add(S0, [-tilt[1], tilt[0]], 7.5 * sx) : [S0[0] + off, S0[1]], hp = side ? [o.h[0] + 4.5 * sx, o.h[1]] : [o.h[0] + off, o.h[1]];
      const flip = a => a.map(v => v * sx);
      let arm, leg;
      if (o.head) arm = reach(sh, add(hc, tilt, 3), 19, o.e || -1);
      else if (o.both) arm = reach(sh, [o.both[0] + 3 * sx, o.both[1]], 19, sx);
      else if (two("A")) arm = bend(sh, flip(two("A")), 19);
      else { const r = two("r"), a = two("a"); arm = reach(sh, r ? [sh[0] + r[0] * sx, sh[1] + r[1]] : [side ? 60 + a[0] * sx : a[0] + off, a[1]], 19, (o.e || (side ? 1 : -1)) * sx); }
      if (two("L")) leg = bend(hp, flip(two("L")), 17);
      else { const f = two("f"); leg = reach(hp, side ? [60 + f[0] * sx, f[1]] : [f[0] + (o.f2 ? 0 : off), f[1]], 17, (o.k || 1) * sx); }
      out[far ? "far" : "near"] = { sh, hp, arm, leg };
    }
    return out;
  };
  const same = ["r", "a", "A", "f", "L", "r2", "A2", "L2", "f2"].every(k => (k in P) === (k in N));
  let J;
  if (same) J = solve(pose);
  else { const a = solve(P), b = solve(N), blend = (x, y) => typeof x === "number" ? between(x, y, f) : Array.isArray(x) ? x.map((v, j) => blend(v, y[j])) : Object.fromEntries(Object.keys(x).map(k => [k, blend(x[k], y[k])])); J = blend(a, b); }

  const F = M.front, hold = M.hold || "w", ends = [J.near.arm[1], J.far.arm[1]];
  const foot = (l, hp, col) => {
    const [kn, ft] = l, L = Math.hypot(ft[0] - kn[0], ft[1] - kn[1]) || 1;
    let to = F ? [ft[0] + (ft[0] < J.h[0] ? -5 : 5), ft[1] + 1] : [ft[0] + (ft[1] - kn[1]) / L * 7, ft[1] - (ft[0] - kn[0]) / L * 7];
    if (M.toe) to = M.toe; else if (!F && ft[1] > 107 && Math.abs(to[0] - ft[0]) > 3) to = [to[0], 111];
    to = [to[0], Math.min(to[1], 111)];
    return limb(hp, kn, ft, 6.4, col) + line(ft, to, 5, col);
  };
  const leg = (s, col) => foot(s.leg, s.hp, col), arm = (s, col) => limb(s.sh, s.arm[0], s.arm[1], 5.8, col) + claws(s.arm[1], s.arm[0]);
  const wire = (a, b) => line(a, b, M.lever ? 4 : hold === "rope" ? 3 : 1.6, hold === "r" ? "var(--best)" : INK);
  let back = (M.back || "") + (M.fore || ""), kitBack = "", kitFore = M.over || "";
  const bh = add(J.s, [Math.sin(rad(J.t - 90)), -Math.cos(rad(J.t - 90))], 5);
  if (hold === "smith" || hold === "smithback") { const x = hold === "smith" ? ends[0][0] : bh[0]; back += line([x, 4], [x, 111], 2); }
  if (hold === "back" || hold === "smithback") kitFore += kit("b", bh);
  if (M.from) kitBack += F ? [0, 1].map(k => wire([60 + (k ? -1 : 1) * M.from[0], M.from[1]], ends[k])).join("") : (hold === "rope" || M.both ? ends : [ends[0]]).map(e => wire(M.from, e)).join("");
  if (M.from1) kitBack += wire(M.from1, ends[0]);
  if (M.link) kitFore += line(ends[0], ends[1], 2, "var(--best)");
  if (M.bar) { const y = (ends[0][1] + ends[1][1]) / 2; if (M.hang) kitBack += wire([60, 4], [60, y]); kitFore += line([ends[1][0] - 9, y], [ends[0][0] + 9, y], 3); if (hold !== "w") kitFore += pad([ends[0][0] + 10, y - 6], [ends[0][0] + 10, y + 6]) + pad([ends[1][0] - 10, y - 6], [ends[1][0] - 10, y + 6]); }
  const ank = J.near.leg[1];
  if (M.tie) kitBack += line(M.tie, ank, 1.6);
  if (M.loop) kitFore += line(J.near.leg[0], J.far.leg[0], 3, "var(--best)");
  if (M.roll) { const k = J.near.leg[0], L = 17, d = [(ank[0] - k[0]) / L, (ank[1] - k[1]) / L]; kitFore += `<circle cx="${r1(ank[0] + d[1] * M.roll * 1.4)}" cy="${r1(ank[1] - d[0] * M.roll * 1.4)}" r="4.5" fill="${PAD}" stroke="none"/>`; }
  if (M.sled) { kitFore += pad([ank[0] - 3, ank[1] - 14], [ank[0] + 12, ank[1] + 8]); back += line([118, 50], [70, 90], 3); }
  if (M.knee) kitFore += pad([J.near.leg[0][0] - 4, J.near.leg[0][1] - 6], [J.near.leg[0][0] + 7, J.near.leg[0][1] - 6]);
  const carried = M.bar ? "" : F && ["ball", "o", "b", "r"].includes(hold) && Math.abs(ends[0][0] - ends[1][0]) < 12 ? kit(hold, [(ends[0][0] + ends[1][0]) / 2, ends[0][1]], F) : null;
  const near = carried === null ? kit(hold, ends[0], F) : carried, far = carried === null && (F || hold === "d") ? kit(hold, ends[1], F) : "";

  const belly = F ? line(add(J.h, [0, -1], 3), add(J.s, [0, 1], 9), 8, CREAM) : (() => { const f = [Math.cos(rad(J.t)), Math.sin(rad(J.t))]; return line(add(add(J.h, f, 3.4), [0, 0], 0), add(add(J.s, f, 2.6), [Math.sin(rad(J.t)), -Math.cos(rad(J.t))], -7), 5.5, CREAM); })();
  const body = line(J.h, J.s, F ? 19 : 14, FUR) + belly;
  const neck = line(J.s, J.c, 7, FUR), head = `<g transform="translate(${J.c.map(r1)}) rotate(${r1(J.t + J.n)})">${face(F ? 0 : 3, blink)}</g>`;
  return `<path d="M4 113H116" stroke="var(--line)" stroke-width="2"/>${back}` + (F
    ? leg(J.far, FUR) + leg(J.near, FUR) + kitBack + neck + body + head + arm(J.far, FUR) + arm(J.near, FUR) + far + near + kitFore
    : far + arm(J.far, FAR) + leg(J.far, FAR) + kitBack + neck + body + leg(J.near, FUR) + head + kitFore + (hold === "back" ? "" : near) + arm(J.near, FUR));
}

/* The coach, for a new best. s is seconds: whistle until 1.4, clipboard until 3.2, then a thumbs up. */
function coachFrame(s) {
  const ease = (a, b) => { const f = Math.max(0, Math.min(1, (s - a) / (b - a))); return f * f * (3 - 2 * f); }, wave = n => Math.sin(s * n);
  const page = Math.max(0, Math.min(2.999, (s - 1.75) / .45)), row = Math.floor(page), along = s < 1.75 ? 0 : s > 3.1 ? 1 : page % 1;
  const lip = [70, 52], pen = [36 + along * 14 + row * .8, 66 + row * 5.5 + wave(40) * .8], up = [92, 50 + wave(9) * 1.2 * ease(3.5, 3.7)];
  let hand = between([79, 91], lip, ease(.25, .5)); hand = between(hand, pen, ease(1.35, 1.7)); hand = between(hand, up, ease(3.15, 3.5));
  const blow = s > .55 && s < 1.35, write = s >= 1.5 && s < 3.2, thumb = ease(3.3, 3.55), whistle = between([60, 70], [60, 50.5], Math.min(ease(.25, .5), 1 - ease(1.35, 1.6)));
  const cap = "var(--tick)", ink = "var(--frame)", R = [67.5, 56], L = [52.5, 56], arm = reach(R, hand, 19, -1), far = reach(L, [35, 78], 19, 1), W = whistle.map(r1);
  const leg = x => limb([60 + x * 4.5, 84], [60 + x * 6, 97], [60 + x * 6.5, 110], 6.4, FUR) + line([60 + x * 6.5, 110], [60 + x * 11.5, 111], 5, FUR);
  const notes = [0, 1, 2].map(i => i > row || s < 1.75 ? "" : line([36 + i * .8, 66 + i * 5.5], [36 + i * .8 + 14 * (i < row ? 1 : along), 66 + i * 5.5], 1.8, "#4A4A55")).join("");
  const puff = blow ? [[-1, -.5], [-1, -.05], [-.9, .4], [1, .75]].map(([x, y], i) => { const d = 16 + (s * 26 + i * 3) % 7; return line([60 + x * d, 52 + y * d], [60 + x * (d + 5), 52 + y * (d + 5)], 2, ink); }).join("") : "";
  const toot = `<path d="M${W[0] - 1} ${W[1] - 2.4}h7.5v3.2h-3.4a3.8 3.8 0 1 1 -4.1 -3.2Z" fill="#F5B82E" stroke="${ink}" stroke-width="1.1"/>`;
  return leg(-1) + leg(1) + line([60, 84], [60, 56], 19, FUR) + line([60, 81], [60, 65], 8, CREAM) + line([60, 56], [60, 42], 7, FUR)
    + `<g transform="translate(60 ${r1(39 + (blow ? wave(45) * .4 : 0))}) rotate(${r1(write ? -7 : thumb * 5)}) scale(1.22)">${face(0, s > 3.6 && s < 3.95 || s > 2.3 && s < 2.42)}
      <path d="M-12.6 -4.6Q-12.4 -15 0 -15T12.6 -4.6Q0 -8.4 -12.6 -4.6Z" fill="${cap}" stroke="${ink}" stroke-width="1.2"/><path d="M-13.4 -4.4Q0 -10 13.4 -4.4Q15.6 -2.6 13.6 -2.2Q0 -6.4 -13.6 -2.2Q-15.6 -2.6 -13.4 -4.4Z" fill="${ink}"/><circle cy="-15" r="1.3" fill="${ink}"/></g>`
    + `<path d="M54.5 56L${W}L65.5 56" stroke="${ink}" stroke-width="1.6"/>` + (blow ? "" : toot) + puff
    + limb(L, far[0], far[1], 5.8, FUR)
    + `<g transform="rotate(-6 43 72)"><rect x="29" y="55" width="28" height="34" rx="3" fill="#A9713F" stroke="${ink}" stroke-width="1.6"/><rect x="32" y="60" width="22" height="26" rx="1" fill="#fff"/><rect x="38" y="52.5" width="10" height="5.5" rx="2" fill="${ink}"/></g>` + notes + claws([32, 80], [27, 77])
    + limb(R, arm[0], arm[1], 5.8, FUR) + (thumb > .3
      ? `<g transform="translate(${hand.map(r1)}) scale(${r1(.6 + thumb * .5)})"><path d="M-1.5 -2Q-3 -8 -1.4 -11.5" stroke="${CREAM}" stroke-width="4.4"/><rect x="-6" y="-4.5" width="11.5" height="11" rx="4.5" fill="${CREAM}"/><path d="M1 -1.4h4M1 1.6h4M1 4.4h3.4" stroke="${FAR}" stroke-width="1"/></g>`
      : claws(arm[1], arm[0]) + (write ? line(hand, [hand[0] + 7, hand[1] - 11], 2.6, "#F5B82E") + line(hand, [hand[0] + 1, hand[1] - 1.6], 2, ink) : "")) + (blow ? toot : "");
}

/* ---------- on the page: <span class="slo" data-m="move" data-q="equipment"> fills itself when it comes into view ---------- */
const slo = (x, cls = "", still) => { const e = S.ex[x] || CATALOG[x] || { n: "", m: "" }; return `<span class="slo ${cls}" aria-hidden="true" data-m="${moveFor(e.n, e.m)}" data-q="${esc(equip(x))}"${still ? " data-still" : ""}></span>`; };
const act = s => { const m = actFor(s); return m ? `<span class="slo big-slo act" aria-hidden="true" data-m="${m}" data-q=""></span>` : ""; };
/* the sloth by himself, not doing an exercise */
const pal = (m, cls = "") => `<span class="slo ${cls}" aria-hidden="true" data-m="${m}" data-q=""></span>`;
const idle = text => `<div class="empty">${pal("wait")}<p>${esc(text)}</p></div>`;
const inView = new Set(), calm = matchMedia("(prefers-reduced-motion:reduce)");
function paint(el, now) {
  const m = el.dataset.m, still = "still" in el.dataset || calm.matches, M = MOVES[m](el.dataset.q), secs = (M.s || 2.6) * 1000;
  const at = still ? M.still || .72 : M.round ? now / secs % 1 : (1 - Math.cos(now / secs * Math.PI * 2)) / 2;
  el.innerHTML = `<svg viewBox="-4 -8 128 128" fill="none" stroke-linecap="round" stroke-linejoin="round">${slothFrame(m, el.dataset.q, at, !still && now % 4200 < 160)}</svg>`;
}
const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { if (!e.target.firstChild) paint(e.target, performance.now()); if (!("still" in e.target.dataset)) inView.add(e.target); } else inView.delete(e.target); }, { rootMargin: "80px" });
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.querySelectorAll && n.tagName !== "svg") for (const el of n.matches(".slo") ? [n] : n.querySelectorAll(".slo")) eye.observe(el); }).observe(document.body, { childList: true, subtree: true });
let lastPaint = 0;
const loop = now => {
  requestAnimationFrame(loop);
  if (now - lastPaint < 45 || calm.matches) return;            // about 20 a second is plenty for a sloth
  lastPaint = now;
  for (const el of inView) if (!el.isConnected) { inView.delete(el); eye.unobserve(el); } else if (!sheetEl.open || sheetEl.contains(el)) paint(el, now);
};
addEventListener("DOMContentLoaded", () => requestAnimationFrame(loop));      // app.js has run by then
return { slo, act, pal, idle, MOVES, moveFor, slothFrame, face, coachFrame, calm };
})();
