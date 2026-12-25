"use strict";
/* The app's looks. Loaded in the <head>, so the right one is on before anything is drawn. Colours are in app.css, pictures in skins/. */
const SKINS = { blobski: "Blobski", glacier: "Glacier", fern: "Fern" };
const MODES = [["light", "Light"], ["dark", "Dark"], ["auto", "Match phone"]];
const nightTime = matchMedia("(prefers-color-scheme: dark)");
/* No skin saved means a log from before skins, which keeps Blobski. New logs start with Glacier (starter in core.js). */
const skinOf = set => SKINS[set.skin] ? set.skin : "blobski", modeOf = set => MODES.some(m => m[0] === set.mode) ? set.mode : "light";
const shade = set => modeOf(set) === "auto" ? nightTime.matches ? "dark" : "light" : modeOf(set);
function wear(set) {
  const h = document.documentElement, k = skinOf(set), m = shade(set);
  if (h.dataset.skin === k && h.dataset.mode === m) return;
  h.dataset.skin = k; h.dataset.mode = m;
  document.querySelector("[name=theme-color]").content = getComputedStyle(h).getPropertyValue("--bar").trim() || "#CFE0F2";
  document.querySelector("[rel=apple-touch-icon]").href = `icons/${k}-180.png`;      // used when the app is added to a home screen
}
try { wear(JSON.parse(localStorage.getItem("training-log.v1")).set); } catch (e) { wear({ skin: "glacier" }); }
