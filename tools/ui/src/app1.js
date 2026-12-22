"use strict";
/* =====================================================================
   Deutsch Weg — app script (plain JS, no framework)
   Sections: utils · state · audio · content loader · course model ·
             shell · path · sheets · lesson engine · exercises ·
             practice · vocabulary · profile · boot
   ===================================================================== */

var CONTENT_BASE = window.DW_CONTENT_BASE || "content/";
var STORAGE_KEY = window.DW_STORAGE_KEY || "deutschweg.v1";

/* ------------------------------ utils ------------------------------ */
var $ = function (sel, root) { return (root || document).querySelector(sel); };
var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/* Escaped text with **bold**, \n line breaks, and German quoted in „…“ made tappable. */
function rich(s, opts) {
  opts = opts || {};
  var h = esc(s);
  h = h.replace(/\*\*([^*]+?)\*\*/g, "<b>$1</b>");
  h = h.replace(/„([^“”"]{1,120})[“”"]/g, function (m, inner) {
    var plain = inner.replace(/<\/?b>/g, "");
    if (!looksGerman(plain.replace(/&amp;/g, "&").replace(/&#39;/g, "'"))) return m;
    return '„<span class="say" data-say="' + plain + '">' + inner + "</span>“";
  });
  h = h.replace(/\\n|\n/g, "<br>");
  return h;
}
/* Is a quoted phrase German? (content quotes both German and English in „…“) */
var LEX = { de: {}, en: {} };
function addLex(set, s) { norm(s).split(" ").forEach(function (w) { if (w) set[w] = (set[w] || 0) + 1; }); }
function looksGerman(s) {
  if (/[äöüßÄÖÜ]/.test(s)) return true;
  var ws = norm(s).split(" ").filter(Boolean);
  if (!ws.length) return false;
  var known = ws.filter(function (w) { return LEX.de[w]; }).length;
  if (known < ws.length / 2) return false;
  var score = 0;
  ws.forEach(function (w) { score += Math.log((LEX.de[w] || 0) + 1) - Math.log((LEX.en[w] || 0) + 1); });
  return score > 0;
}
/* Whole German string, tappable to hear. */
function sayHtml(de, cls) {
  return '<span class="say ' + (cls || "") + '" data-say="' + esc(de) + '">' + esc(de) + "</span>";
}
function shuffle(a) {
  a = a.slice();
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function pickN(a, n) { return shuffle(a).slice(0, n); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function pad2(n) { return (n < 10 ? "0" : "") + n; }
function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
function dayFromKey(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
function daysBetween(k1, k2) { return Math.round((dayFromKey(k2) - dayFromKey(k1)) / 86400000); }
function fmtTime(ms) { var s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + pad2(s % 60); }
function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function reducedMotion() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
function safe(fn) {
  return function () {
    try { return fn.apply(this, arguments); }
    catch (e) { reportError(e); }
  };
}
function reportError(e) {
  try { console.error(e); } catch (x) {}
  try { toast("Oups, un petit souci technique. On continue !"); } catch (x) {}
}

/* Text normalisation for tolerant comparison */
function norm(s) {
  s = String(s == null ? "" : s).toLowerCase();
  s = s.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  s = s.replace(/[’‘`´]/g, "'");
  try { s = s.replace(/[^\p{L}\p{N}\s']/gu, " "); } catch (e) { s = s.replace(/[.,!?;:"„“”«»()\-–—…\/]/g, " "); }
  s = s.replace(/'/g, "");
  return s.replace(/\s+/g, " ").trim();
}
function stripArticle(n) { return n.replace(/^(der|die|das|ein|eine|the|a|an) /, ""); }
function lev(a, b) {
  if (a === b) return 0;
  var m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur = [i];
    for (j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
/* Compare free text against a list of correct answers.
   returns {ok, almost, msg} — almost counts as correct. */
function compareText(input, targets) {
  var ni = norm(input);
  if (!ni) return { ok: false };
  var i, nt;
  for (i = 0; i < targets.length; i++) { if (ni === norm(targets[i])) return { ok: true }; }
  for (i = 0; i < targets.length; i++) {
    nt = norm(targets[i]);
    if (stripArticle(nt) !== nt && ni === stripArticle(nt)) return { ok: true, almost: true, msg: "Presque ! N'oublie pas l'article." };
  }
  for (i = 0; i < targets.length; i++) {
    nt = norm(targets[i]);
    if (nt.length >= 5 && lev(ni, nt) <= 1) return { ok: true, almost: true, msg: "Presque ! Attention aux fautes." };
    if (nt.length >= 14 && lev(ni, nt) <= 2) return { ok: true, almost: true, msg: "Presque ! Attention aux fautes." };
  }
  return { ok: false };
}
/* Split a sentence into word-bank tokens (punctuation at the edges removed). */
function tokens(s) {
  return String(s || "").split(/\s+/).map(function (w) {
    return w.replace(/^[.,!?;:„“”"«»()¿¡…]+/, "").replace(/[.,!?;:„“”"«»()…]+$/, "");
  }).filter(Boolean);
}

/* ------------------------------ icons ------------------------------ */
var I = {
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4.5C4 3.7 4.7 3 5.5 3H11v16H5.5c-.8 0-1.5.5-1.5 1.2zM20 4.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5.5 1.5 1.2z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V18h3v3H8v-3h3v-3.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3zm0 4H6v1a2 2 0 0 0 1 1.7zm10 0v2.7A2 2 0 0 0 18 8V7z"/></svg>',
  dumbbell: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 10h2V7h3v10H4v-3H2zm20 0h-2V7h-3v10h3v-3h2zM8 11h8v2H8z"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5zM5 19.5h14V21H5z"/></svg>',
  fish: '<svg class="fic" viewBox="0 0 32 24"><path d="M20 12l11-8v16z" fill="#ff8a3c"/><ellipse cx="13" cy="12" rx="12" ry="8.500" fill="#ffa94d"/><circle cx="7" cy="10" r="1.800" fill="#25323b"/></svg>',
  pad: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M8.500 7h11a7 7 0 0 1 6.900 5.900l1 6.300a3.600 3.600 0 0 1-6.300 2.900L18.500 19h-9l-2.600 3.100a3.600 3.600 0 0 1-6.300-2.900l1-6.300A7 7 0 0 1 8.500 7z"/><path d="M9 10.500v5M6.500 13h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="18" cy="14.500" r="1.500" fill="#fff"/><circle cx="21" cy="11.500" r="1.500" fill="#fff"/></svg>',
  hook: '<svg viewBox="0 0 24 24"><path d="M16 12l7-6v12z" fill="currentColor"/><ellipse cx="10" cy="12" rx="9" ry="6.500" fill="currentColor"/></svg>',
  abc: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8h8v8H3zm10-4h8v8h-8zm0 11h7v6h-7z"/></svg>',
  game: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h7v8H4zm9 0h7v8h-7zM4 13h7v8H4zm9 0h7v8h-7z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4.5V17H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"/></svg>',
  loop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-3.5M4 13a8 8 0 0 0 14.5 3.5M5 3v5h5M19 21v-5h-5"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 3.5l5 5L9 20l-6 1 1-6z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  speaker: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9.5v5h4l5 4.5v-14L7 9.5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  path: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M14 3.5l10 8.2V24a1.5 1.5 0 0 1-1.5 1.5H17v-7h-6v7H5.5A1.5 1.5 0 0 1 4 24V11.7z"/></svg>',
  practice: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M2.5 11.5H5V8h3.5v12H5v-3.5H2.5zm23 0H23V8h-3.5v12H23v-3.5h2.5zM10 12.5h8v3h-8z"/></svg>',
  vocab: '<svg viewBox="0 0 28 28" fill="currentColor"><path d="M6 4h12a3 3 0 0 1 3 3v15H8.5A2.5 2.5 0 0 0 6 24.5zm2.5 20H22v1.5H8.5a.75.75 0 0 1 0-1.5z"/><path d="M10 9h7M10 13h5" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/></svg>',
  profile: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="14" cy="9.5" r="5.5"/><path d="M3.5 25c.8-5.6 5-9 10.5-9s9.7 3.4 10.5 9z"/></svg>'
};
var LOGO = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="6" y="10" width="88" height="84" rx="26" fill="#1d9159"/><rect x="6" y="6" width="88" height="84" rx="26" fill="#2bb673"/>' +
  '<path d="M22 68 C34 30, 44 30, 50 52 S66 74, 78 34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>' +
  '<circle cx="78" cy="34" r="8" fill="#ffc23d"/><rect x="18" y="74" width="20" height="5" rx="2.5" fill="#222"/><rect x="40" y="74" width="20" height="5" rx="2.5" fill="#f0524f"/><rect x="62" y="74" width="20" height="5" rx="2.5" fill="#ffc23d"/></svg>';

/* ------------------------------ state ------------------------------ */
var HEART_MAX = 5, HEART_MS = 30 * 60 * 1000;
function defaultState() {
  return {
    v: 1, xp: 0, hearts: HEART_MAX, heartsTs: Date.now(),
    streak: 0, bestStreak: 0, lastDay: "", days: {},
    done: {}, skipped: {}, words: {}, missed: {}, badges: {}, chrono: {}, fish: 0, chest: {}, wear: {}, owned: {}, best: {}, gift: "", plan: { d: "", l: 0, p: 0 }, contentV: 2,
    stats: { lessons: 0, perfect: 0, practice: 0, stories: 0, tests: 0, seconds: 0 },
    settings: { goal: 20, sfx: true, autoplay: true, rate: 0.9, theme: "auto" },
    created: Date.now()
  };
}
function fixState(s) {
  var d = defaultState();
  if (!s || typeof s !== "object") return d;
  if (!s.contentV) s.contentV = 1; /* saved before the small-unit course */
  for (var k in d) { if (!(k in s) || s[k] === null || typeof s[k] !== typeof d[k]) s[k] = d[k]; }
  for (var k2 in d.settings) { if (!(k2 in s.settings)) s.settings[k2] = d.settings[k2]; }
  for (var k3 in d.stats) { if (typeof s.stats[k3] !== "number") s.stats[k3] = 0; }
  if (typeof s.xp !== "number" || isNaN(s.xp)) s.xp = 0;
  s.hearts = clamp(+s.hearts || 0, 0, HEART_MAX);
  return s;
}
var state = defaultState();
function loadLocal() {
  try { var raw = window.localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
var saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 150);
}
function saveNow() {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable: ok */ }
}

function refillHearts() {
  var now = Date.now();
  if (state.hearts >= HEART_MAX) { state.heartsTs = now; return; }
  var gained = Math.floor((now - state.heartsTs) / HEART_MS);
  if (gained > 0) {
    state.hearts = Math.min(HEART_MAX, state.hearts + gained);
    state.heartsTs = state.hearts >= HEART_MAX ? now : state.heartsTs + gained * HEART_MS;
    save();
  }
}
function nextHeartIn() { return Math.max(0, HEART_MS - (Date.now() - state.heartsTs)); }
function loseHeart() {
  refillHearts();
  if (state.hearts >= HEART_MAX) state.heartsTs = Date.now();
  state.hearts = Math.max(0, state.hearts - 1);
  save();
}
function currentStreak() {
  if (!state.lastDay) return 0;
  var diff = daysBetween(state.lastDay, dayKey());
  return diff <= 1 ? state.streak : 0;
}
function todayXp() { return state.days[dayKey()] || 0; }
function addXp(n) {
  var today = dayKey();
  state.xp += n;
  state.days[today] = (state.days[today] || 0) + n;
  if (state.lastDay !== today) {
    var diff = state.lastDay ? daysBetween(state.lastDay, today) : 99;
    state.streak = diff === 1 ? state.streak + 1 : 1;
    state.lastDay = today;
  }
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  save();
}

/* word strength (spaced repetition lite): s 0..4, decays with time */
var INTERVAL_DAYS = [0.5, 1, 2, 4, 8];
function wordEff(rec) {
  if (!rec) return 0;
  var days = (Date.now() - (rec.t || 0)) / 86400000;
  var s = rec.s || 0, iv = INTERVAL_DAYS[s] || 8;
  var lost = Math.floor(days / (iv * 2));
  return clamp(s - lost, 0, 4);
}
function touchWord(de, ok) {
  var rec = state.words[de];
  if (!rec) return;
  var eff = wordEff(rec);
  var days = (Date.now() - (rec.t || 0)) / 86400000;
  if (ok) {
    if (eff < 1 || days >= (INTERVAL_DAYS[eff] || 8) / 2) rec.s = Math.min(4, eff + 1);
    else rec.s = Math.max(eff, rec.s);
    rec.ok = (rec.ok || 0) + 1;
  } else {
    rec.s = Math.max(0, eff - 1);
    rec.ko = (rec.ko || 0) + 1;
  }
  rec.t = Date.now();
}
function learnWord(de) {
  if (!state.words[de]) state.words[de] = { s: 1, t: Date.now(), ok: 0, ko: 0 };
}

/* ------------------------------ audio ------------------------------ */
var TTS = {
  voice: null, ok: !!(window.speechSynthesis && window.SpeechSynthesisUtterance), warned: false,
  pick: function () {
    if (!TTS.ok) return;
    try {
      var vs = window.speechSynthesis.getVoices() || [];
      var de = vs.filter(function (v) { return /^de([-_]|$)/i.test(v.lang || ""); });
      if (!de.length) { TTS.voice = null; return; }
      var score = function (v) {
        var n = (v.name || "") + " " + (v.lang || "");
        return (/de[-_]DE/i.test(v.lang) ? 4 : 0) + (/premium|enhanced|neural|natural|online/i.test(n) ? 3 : 0) +
          (/google/i.test(n) ? 2 : 0) + (/anna|petra|helena|katja|marlene|vicki/i.test(n) ? 1 : 0) + (v.localService ? 0.5 : 0);
      };
      de.sort(function (a, b) { return score(b) - score(a); });
      TTS.voice = de[0];
    } catch (e) { TTS.voice = null; }
  },
  speak: function (text, slow) {
    if (!text) return;
    if (!TTS.ok) {
      if (!TTS.warned) { TTS.warned = true; toast("🔇 La synthèse vocale n'est pas disponible sur ce navigateur."); }
      return;
    }
    try {
      var ss = window.speechSynthesis;
      ss.cancel();
      if (!TTS.voice) TTS.pick();
      var u = new SpeechSynthesisUtterance(String(text).replace(/_{2,}/g, " … "));
      u.lang = TTS.voice ? TTS.voice.lang : "de-DE";
      if (TTS.voice) u.voice = TTS.voice;
      u.rate = slow ? 0.6 : (state.settings.rate || 0.9);
      u.onerror = function () {};
      ss.speak(u);
      if (!TTS.voice && !TTS.warned && !state.voiceTip) {
        TTS.warned = true; state.voiceTip = 1; save();
        setTimeout(function () { if (!TTS.voice) toast("Astuce : installe une voix allemande (de-DE) dans les réglages du téléphone.", 4000); }, 800);
      }
    } catch (e) { /* ignore */ }
  }
};
if (TTS.ok) {
  TTS.pick();
  try { window.speechSynthesis.addEventListener("voiceschanged", TTS.pick); } catch (e) { try { window.speechSynthesis.onvoiceschanged = TTS.pick; } catch (x) {} }
}
function speak(t, slow) { TTS.speak(t, slow); }

var SFX = {
  ctx: null,
  get: function () {
    if (!SFX.ctx) { try { var C = window.AudioContext || window.webkitAudioContext; if (C) SFX.ctx = new C(); } catch (e) {} }
    if (SFX.ctx && SFX.ctx.state === "suspended") { try { SFX.ctx.resume(); } catch (e) {} }
    return SFX.ctx;
  },
  tone: function (freq, start, dur, type, vol) {
    var c = SFX.get(); if (!c) return;
    try {
      var o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + start;
      o.type = type || "sine"; o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) {}
  },
  tap: function (n) { if (state.settings.sfx) SFX.tone(440 * Math.pow(1.0595, n * 2), 0, 0.09, "triangle", 0.12); },
  play: function (kind) {
    if (!state.settings.sfx) return;
    if (kind === "ok") { var up = Math.pow(1.0595, Math.min(10, S ? S.combo || 0 : 0)); SFX.tone(660 * up, 0, 0.12); SFX.tone(990 * up, 0.09, 0.2); }
    else if (kind === "bad") { SFX.tone(220, 0, 0.18, "square", 0.08); SFX.tone(165, 0.12, 0.25, "square", 0.08); }
    else if (kind === "tap") { SFX.tone(520, 0, 0.05, "sine", 0.06); }
    else if (kind === "done") { [523, 659, 784, 1047].forEach(function (f, i) { SFX.tone(f, i * 0.11, 0.25, "triangle", 0.15); }); }
  }
};
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

/* --------------------------- content loader --------------------------- */
var COURSE = { sections: [], units: [], lessons: [], unitById: {}, lessonById: {}, failed: [] };

function loadScript(src) {
  return new Promise(function (resolve) {
    var s = document.createElement("script");
    s.src = src; s.async = false;
    s.onload = function () { resolve(true); };
    s.onerror = function () { resolve(false); };
    document.head.appendChild(s);
  });
}
function setLoad(p, text) {
  var f = $("#loadFill"); if (f) f.style.width = Math.round(p * 100) + "%";
  var t = $("#loadText"); if (t && text) t.textContent = text;
}
function loadCourse() {
  setLoad(0.03, "Chargement du programme…");
  return loadScript(CONTENT_BASE + "index.js").then(function () {
    var secs = Array.isArray(window.COURSE_SECTIONS) ? window.COURSE_SECTIONS : [];
    var jobs = [];
    secs.forEach(function (sec) { (sec.files || []).forEach(function (f) { jobs.push({ sec: sec, file: f }); }); });
    window.COURSE_UNITS = window.COURSE_UNITS || [];
    var loaded = [];
    var i = 0;
    function next() {
      if (i >= jobs.length) return Promise.resolve();
      var job = jobs[i];
      setLoad(0.05 + 0.95 * (i / Math.max(1, jobs.length)), "Chargement des unités… " + (i + 1) + "/" + jobs.length);
      var before = window.COURSE_UNITS.length;
      return loadScript(CONTENT_BASE + job.file).then(function (ok) {
        var after = (window.COURSE_UNITS || []).length;
        if (!ok || after === before) COURSE.failed.push(job.file);
        for (var k = before; k < after; k++) loaded.push({ unit: window.COURSE_UNITS[k], sec: job.sec });
        i++;
        return next();
      });
    }
    return next().then(function () {
      setLoad(1, "Prêt !");
      buildCourse(secs, loaded);
    });
  });
}
var KNOWN_TYPES = { mc: 1, pick: 1, build: 1, type: 1, fill: 1, match: 1, listen: 1, order: 1, truefalse: 1 };
function validExercise(ex) {
  if (!ex || !KNOWN_TYPES[ex.type]) return false;
  try {
    switch (ex.type) {
      case "mc": return Array.isArray(ex.choices) && ex.choices.length > 1 && ex.choices[ex.answer] != null;
      case "pick": return Array.isArray(ex.choices) && ex.choices.length > 1 && ex.choices[ex.answer] != null;
      case "build": return typeof ex.answer === "string" && ex.answer.trim() !== "";
      case "type": return typeof ex.answer === "string" && ex.answer.trim() !== "";
      case "fill": return typeof ex.text === "string" && Array.isArray(ex.choices) && ex.choices[ex.answer] != null;
      case "match": return Array.isArray(ex.pairs) && ex.pairs.length >= 2 && ex.pairs.every(function (p) { return Array.isArray(p) && p.length >= 2; });
      case "listen": return typeof ex.audio === "string" && typeof ex.answer === "string";
      case "order": return Array.isArray(ex.words) && ex.words.length > 1 && typeof ex.answer === "string";
      case "truefalse": return typeof ex.statement === "string" && typeof ex.answer === "boolean";
    }
  } catch (e) {}
  return false;
}
function buildCourse(secs, loaded) {
  var seen = {};
  secs.forEach(function (sec) {
    var s = { id: sec.id, title: sec.title || sec.id, cefr: sec.cefr || "", color: sec.color || "#2bb673", units: [] };
    COURSE.sections.push(s);
  });
  var secById = {};
  COURSE.sections.forEach(function (s) { secById[s.id] = s; });
  loaded.forEach(function (it) {
    var u = it.unit;
    if (!u || !u.id || seen[u.id] || !Array.isArray(u.lessons)) return;
    seen[u.id] = true;
    var sec = secById[u.section] || secById[it.sec.id];
    if (!sec) return;
    var unit = {
      id: String(u.id), title: u.title || u.id, description: u.description || "", guide: u.guide || null,
      vocab: (Array.isArray(u.vocab) ? u.vocab : []).filter(function (w) { return w && w.de; }),
      section: sec, lessons: [], oldId: u.oldId || null,
      sentences: (Array.isArray(u.sentences) ? u.sentences : []).filter(function (s) { return s && s.de && s.en; })
    };
    u.lessons.forEach(function (l) {
      if (!l || !l.id || COURSE.lessonById[l.id]) return;
      var exs = (Array.isArray(l.exercises) ? l.exercises : []).filter(validExercise);
      var story = l.kind === "story" && l.story && Array.isArray(l.story.lines) ? l.story : null;
      if (!exs.length && !story) return;
      var lesson = { id: String(l.id), title: l.title || "", kind: (l.kind === "story" || l.kind === "review") ? l.kind : "lesson", exercises: exs, story: story, unit: unit, words: Array.isArray(l.words) ? l.words : null, tips: Array.isArray(l.tips) ? l.tips : null };
      unit.lessons.push(lesson);
      COURSE.lessonById[lesson.id] = lesson;
    });
    if (!unit.lessons.length) return;
    unit.vocab.forEach(function (w) { w._stem = stripArticle(norm(w.de)); addLex(LEX.de, w.de); if (w.pl) addLex(LEX.de, w.pl); addLex(LEX.en, w.en || ""); });
    unit.lessons.forEach(function (l) {
      if (l.story) l.story.lines.forEach(function (x) { addLex(LEX.de, x.de || ""); addLex(LEX.en, x.en || ""); });
      l.exercises.forEach(function (ex) {
        var deF = [ex.audio, ex.statement, ex.speak], enF = [ex.en];
        if (ex.type === "build" || ex.type === "type") { (ex.from === "de" ? deF : enF).push(ex.text); (ex.from === "de" ? enF : deF).push(ex.answer); }
        if (ex.type === "order") deF.push(ex.answer);
        if (ex.type === "match") ex.pairs.forEach(function (p) { deF.push(p[0]); enF.push(p[1]); });
        deF.forEach(function (x) { if (typeof x === "string") addLex(LEX.de, x); });
        enF.forEach(function (x) { if (typeof x === "string") addLex(LEX.en, x); });
      });
    });
    addRepetition(unit);
    sec.units.push(unit);
  });
  COURSE.sections = COURSE.sections.filter(function (s) { return s.units.length; });
  COURSE.sections.forEach(function (s) {
    s.units.forEach(function (u) {
      u.index = COURSE.units.length;
      COURSE.units.push(u); COURSE.unitById[u.id] = u;
      u.lessons.forEach(function (l, i) { l.index = COURSE.lessons.length; l.pos = i; COURSE.lessons.push(l); });
    });
  });
}

/* --------------------------- course model --------------------------- */
function isDone(l) { return !!(state.done[l.id] || state.skipped[l.unit.id]); }
/* lessons left behind (e.g. repetition nodes added after the learner went further) stay open, not blocking */
var PATH = null; /* set while the path is drawn, so each node does not rescan the course */
function maxDoneIndex() {
  if (PATH) return PATH.max;
  var m = -1;
  for (var i = 0; i < COURSE.lessons.length; i++) if (state.done[COURSE.lessons[i].id]) m = i;
  return m;
}
function currentLesson() {
  if (PATH) return PATH.cur;
  var m = maxDoneIndex();
  for (var i = 0; i < COURSE.lessons.length; i++) if (!isDone(COURSE.lessons[i]) && i > m) return COURSE.lessons[i];
  return null;
}
function lessonState(l) {
  if (state.done[l.id]) return "done";
  if (state.skipped[l.unit.id]) return "passed";
  var c = currentLesson();
  if (c === l) return "current";
  return l.index < maxDoneIndex() ? "open" : "locked";
}
function unitStarted(u) { return u.lessons.some(function (l) { return isDone(l); }) || currentLesson() && currentLesson().unit === u; }
function unitComplete(u) { return u.lessons.every(isDone); }
/* words of unit u found in an exercise / lesson text */
function exText(ex) {
  var parts = [ex.text, ex.answer, ex.audio, ex.statement, ex.prompt, ex.speak];
  if (Array.isArray(ex.accept)) parts = parts.concat(ex.accept);
  if (Array.isArray(ex.words)) parts = parts.concat(ex.words);
  if (Array.isArray(ex.choices)) ex.choices.forEach(function (c) { parts.push(typeof c === "string" ? c : c && c.label); });
  if (Array.isArray(ex.pairs)) ex.pairs.forEach(function (p) { parts.push(p[0]); });
  if (ex.type === "fill" && ex.choices) parts.push(String(ex.text || "").replace(/_{2,}/, ex.choices[ex.answer]));
  return " " + norm(parts.filter(Boolean).join(" ")) + " ";
}
function wordsIn(unit, text) {
  if (!unit) return [];
  return unit.vocab.filter(function (w) { return w._stem && w._stem.length >= 2 && text.indexOf(" " + w._stem) !== -1; }).map(function (w) { return w.de; });
}
function learnedVocab() {
  var out = [], seen = {};
  COURSE.units.forEach(function (u) {
    u.vocab.forEach(function (w) {
      if (state.words[w.de] && !seen[w.de]) { seen[w.de] = 1; out.push({ w: w, unit: u }); }
    });
  });
  return out;
}
