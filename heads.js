"use strict";
/* Little cartoon heads for the group. Each person picks one, or a photo of their own, which goes
   to their account and the group's board only. Never add photos here: this code is public. */
const HEADS = (() => {
  const c = (d, f, more = "") => `<path d="${d}" fill="${f}" ${more}/>`;
  const FACE = "M13 20Q13 9.5 24 9.5T35 20V26Q35 32 31 36Q27.5 39.5 24 39.5T17 36Q13 32 13 26Z";
  /* back is drawn behind the face, front over it */
  const HAIR = {
    short: h => ["", c("M12 21Q10 12 15 8Q19 3.5 26 4.5Q35 4.5 36.5 11Q37.5 15 36 21L34.6 21Q34.8 16 32.5 13.5Q27 15.5 22 12.5Q17 13.5 14.5 15.5Q13.6 18 13.4 21Z", h)],
    long: h => [c("M10.5 21Q9 5 24 5T37.5 21Q38 30 41 38Q42 44 39 47H9Q6 44 7 38Q10 30 10.5 21Z", h), c("M24 7.500Q12.5 8 12 23Q11.6 31 9 37Q14 34 14.5 27Q15 17 24 9.500Q33 17 33.5 27Q34 34 39 37Q36.4 31 36 23Q35.5 8 24 7.500Z", h)],
    bob: h => [c("M10 22Q8 5 24 5T38 22V32Q38 36 34 36H14Q10 36 10 32Z", h), c("M12.5 22Q12 9 24 8T35.5 22Q31 20 29 14.500Q22 20 12.5 22Z", h)],
    curly: h => [[[12, 15], [11, 23], [36, 15], [37, 23], [13, 30], [35, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${h}"/>`).join(""), [[14, 12], [19, 8], [25, 7], [31, 9], [34, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${h}"/>`).join("")],
    bun: h => [`<circle cx="24" cy="5.5" r="5" fill="${h}"/>`, c("M12.5 22Q11 7.5 24 7.500T35.5 22Q34 14 24 13T12.5 22Z", h)],
    bald: () => ["", ""]
  };
  const person = ({ skin, hair, style, beard, hoops, glasses, eye = "#4A3728" }) => {
    const [back, front] = HAIR[style](hair);
    return back + c("M19 35H29V42Q36 43 38 48H10Q12 43 19 42Z", skin) + c("M9.5 48Q11 43.5 17.5 42.800Q24 47 30.5 42.800Q37 43.5 38.5 48Z", beard ? "#2B2735" : "#4F8A86") +
      `<ellipse cx="12.8" cy="24.5" rx="2.2" ry="3" fill="${skin}"/><ellipse cx="35.2" cy="24.5" rx="2.2" ry="3" fill="${skin}"/>` + c(FACE, skin) +
      (beard ? c("M13 25Q14.5 29 18 29.500Q24 26.8 30 29.500Q33.5 29 35 25V26Q35 32 31 36Q27.5 39.5 24 39.500T17 36Q13 32 13 26Z", hair, 'opacity=".62"') : `<g fill="#E8836F" opacity=".3"><circle cx="16.8" cy="28.5" r="2.3"/><circle cx="31.2" cy="28.5" r="2.3"/></g>`) + front +
      `<g fill="none" stroke="${hair}" stroke-width="1.5" stroke-linecap="round"><path d="M17 19.300Q19 17.9 21.3 18.900M26.7 18.900Q29 17.9 31 19.3"/></g>` +
      `<g fill="#fff"><ellipse cx="19.3" cy="22.8" rx="2.3" ry="1.9"/><ellipse cx="28.7" cy="22.8" rx="2.3" ry="1.9"/></g><g fill="${eye}"><circle cx="19.4" cy="22.9" r="1.45"/><circle cx="28.6" cy="22.9" r="1.45"/></g><path d="M24 23.500Q23 27 24.6 27" fill="none" stroke="#000" opacity=".28" stroke-width="1.2" stroke-linecap="round"/>` +
      (beard ? c("M19.5 30.600H28.500Q27.6 34.3 24 34.300T19.5 30.600Z", "#fff", 'stroke="#7A3B34" stroke-width=".8"') : `<path d="M20 31.300Q24 34.6 28 31.3" fill="none" stroke="#B4524C" stroke-width="1.7" stroke-linecap="round"/>`) +
      (hoops ? `<g fill="none" stroke="#E2B23C" stroke-width="1.4"><circle cx="12.6" cy="30" r="2.3"/><circle cx="35.4" cy="30" r="2.3"/></g>` : "") +
      (glasses ? `<g fill="none" stroke="#2B2735" stroke-width="1.2"><circle cx="19.3" cy="22.8" r="3.9"/><circle cx="28.7" cy="22.8" r="3.9"/><path d="M23.2 22.500h1.6"/></g>` : "");
  };
  const fair = "#F3C9A9", light = "#F0BD98", tan = "#D79B6C", deep = "#8A5636";
  return {
    a: ["Short brown hair and stubble", person({ skin: light, hair: "#5A3D2B", style: "short", beard: 1, eye: "#5F7F95" })],
    b: ["Long light brown hair and gold hoops", person({ skin: fair, hair: "#9A6B43", style: "long", hoops: 1, eye: "#5E6B4A" })],
    c: ["Short black hair", person({ skin: tan, hair: "#231A1A", style: "short" })],
    d: ["Black curly hair", person({ skin: deep, hair: "#231A1A", style: "curly" })],
    e: ["Blonde bob", person({ skin: fair, hair: "#DDB25C", style: "bob", eye: "#4F7FA8" })],
    f: ["Dark hair in a bun", person({ skin: tan, hair: "#3A2620", style: "bun", hoops: 1 })],
    g: ["Red hair and glasses", person({ skin: fair, hair: "#B4532A", style: "short", glasses: 1, eye: "#4E7A54" })],
    h: ["Bald with a beard", person({ skin: deep, hair: "#231A1A", style: "bald", beard: 1 })],
    s: ["Sloth", `<g transform="translate(24 29) scale(1.5)" fill="none" stroke-linecap="round" stroke-linejoin="round">${face(0)}</g>`]
  };
})();
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,30000}$/;             // a small square, made by cropSheet
const headOf = k => PHOTO.test(k) || Object.hasOwn(HEADS, String(k)) ? String(k) : "s";      // no choice yet: a sloth
const headPic = k => PHOTO.test(k) ? `<img class="head-pic" src="${k}" alt="">` : `<svg class="head-pic" viewBox="0 0 48 48" aria-hidden="true">${HEADS[headOf(k)][1]}</svg>`;
function setHead(k) { S.set.face = k; commit(); cloudNow(); shut(); render(); }
function headSheet() {
  sheet(`<h2>Choose your head</h2><p class="mut">Your group sees it next to your name.</p><label class="btn filebtn">Use a photo of you<input type="file" id="hp" accept="image/*"></label><div class="heads">${Object.keys(HEADS).map(k => `<button data-a="head" data-v="${k}" aria-label="${HEADS[k][0]}" aria-pressed="${S.set.face === k}">${headPic(k)}</button>`).join("")}</div><button class="btn sec" data-a="no">Cancel</button>`,
    { no: shut, head(b) { setHead(b.dataset.v); } });
  $("#hp").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { URL.revokeObjectURL(url); if (sheetEl.open) cropSheet(img); };
    img.onerror = () => { URL.revokeObjectURL(url); toast("That photo couldn't be opened. Try another."); };
    img.src = url;
  };
}
/* Drag and zoom until the face fills the circle. Only the 160 px square is kept: redrawing it drops the location and other details a photo carries. */
function cropSheet(img) {
  const N = 160, fit = N / Math.min(img.naturalWidth, img.naturalHeight); let zoom = 1, x = img.naturalWidth / 2, y = img.naturalHeight / 2, at = null;
  sheet(`<h2>Fit your face in the circle</h2><canvas id="crop" width="${N}" height="${N}" role="img" aria-label="Your photo. Drag to move it"></canvas><label class="f">Zoom<input type="range" id="cz" min="1" max="8" step="0.02" value="1"></label><p class="mut">Only people in your group can see it, and you can change it at any time.</p><button class="btn" data-a="use">Use this photo</button><button class="btn sec" data-a="back">Back</button>`, {
    back: headSheet,
    use() {
      let out = ""; for (const q of [.85, .7, .5, .3]) { out = c.toDataURL("image/jpeg", q); if (PHOTO.test(out)) return setHead(out); }
      toast("That photo couldn't be used. Try another.");
    }
  });
  const c = $("#crop"), g = c.getContext("2d");
  const paint = () => {
    const k = fit * zoom, h = N / k / 2;
    x = Math.min(img.naturalWidth - h, Math.max(h, x)); y = Math.min(img.naturalHeight - h, Math.max(h, y));
    g.fillStyle = "#fff"; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = "high";
    g.drawImage(img, x - h, y - h, h * 2, h * 2, 0, 0, N, N);
  };
  $("#cz").oninput = e => { zoom = +e.target.value; paint(); };
  c.onpointerdown = e => { at = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!at) return; const k = fit * zoom * c.clientWidth / N; x -= (e.clientX - at[0]) / k; y -= (e.clientY - at[1]) / k; at = [e.clientX, e.clientY]; paint(); };
  c.onpointerup = c.onpointercancel = () => { at = null; };
  paint();
}
