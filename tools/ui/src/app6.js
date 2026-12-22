/* ------------------- Kartoffel, effects, games and rewards ------------------- */

/* ---- effects: one canvas over the page, drawn only while something moves ---- */
var FX = {
  cv: null, ps: [], on: false, last: 0,
  init: function () {
    if (FX.cv) return;
    FX.cv = el('<canvas class="fx" aria-hidden="true"></canvas>');
    document.body.appendChild(FX.cv);
  },
  start: function () {
    var c = FX.cv, r = Math.min(2, window.devicePixelRatio || 1);
    if (FX.on) return;
    c.width = window.innerWidth * r; c.height = window.innerHeight * r;
    FX.g = c.getContext("2d"); FX.g.setTransform(r, 0, 0, r, 0, 0);
    FX.on = true; FX.last = performance.now();
    requestAnimationFrame(FX.step);
  },
  step: function (now) {
    var dt = Math.min(0.04, (now - FX.last) / 1000), g = FX.g;
    FX.last = now;
    g.clearRect(0, 0, window.innerWidth, window.innerHeight);
    FX.ps = FX.ps.filter(function (p) {
      p.life -= dt; if (p.life <= 0 || p.y > window.innerHeight + 40) return false;
      p.vy += p.g * dt; p.vx *= 1 - p.drag * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      g.save(); g.globalAlpha = Math.min(1, p.life * 2.5); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c;
      if (p.s === "star") {
        g.beginPath();
        for (var i = 0; i < 10; i++) { var R = i % 2 ? p.r * 0.45 : p.r, an = i * Math.PI / 5; g.lineTo(Math.sin(an) * R, -Math.cos(an) * R); }
        g.fill();
      } else if (p.s === "fish") {
        g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(-p.r * 0.8, 0); g.lineTo(-p.r * 1.6, -p.r * 0.55); g.lineTo(-p.r * 1.6, p.r * 0.55); g.fill();
        g.fillStyle = "#14323f"; g.beginPath(); g.arc(p.r * 0.5, -p.r * 0.12, p.r * 0.13, 0, 7); g.fill();
      } else if (p.s === "dot") { g.beginPath(); g.arc(0, 0, p.r, 0, 7); g.fill(); }
      else { g.scale(1, Math.cos(p.a * 2)); g.fillRect(-p.r * 0.6, -p.r, p.r * 1.2, p.r * 2); }
      g.restore();
      return true;
    });
    if (FX.ps.length) requestAnimationFrame(FX.step);
    else { g.clearRect(0, 0, window.innerWidth, window.innerHeight); FX.on = false; }
  },
  add: function (x, y, n, o) {
    if (reducedMotion()) return;
    FX.init();
    var cols = o.colors || ["#ffc23d", "#ff7a59", "#1fa2ec", "#2bb673", "#c77dff"];
    for (var i = 0; i < n && FX.ps.length < 260; i++) {
      var an = o.up ? -Math.PI / 2 + (Math.random() - 0.5) * o.up : Math.random() * Math.PI * 2, v = (o.v || 320) * (0.35 + Math.random() * 0.75);
      var shapes = o.shapes || ["dot", "star"];
      FX.ps.push({ x: x + (o.spread ? (Math.random() - 0.5) * o.spread : 0), y: y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: o.g === undefined ? 700 : o.g, drag: o.drag || 1.2,
        a: Math.random() * 6, va: (Math.random() - 0.5) * 9, r: (o.r || 6) * (0.6 + Math.random() * 0.8), c: cols[i % cols.length], s: shapes[i % shapes.length], life: (o.life || 0.9) * (0.7 + Math.random() * 0.5) });
    }
    FX.start();
  },
  at: function (node, n, o) {
    if (!node) return;
    var r = node.getBoundingClientRect();
    FX.add(r.left + r.width / 2, r.top + r.height / 2, n, o || {});
  },
  clear: function () { FX.ps = []; $$(".floaty").forEach(function (t) { t.remove(); }); },
  confetti: function () {
    var w = window.innerWidth, h = window.innerHeight, s = { shapes: ["paper", "star", "paper"], v: 900, g: 620, up: 0.9, life: 2.6, r: 7, drag: 0.9 };
    FX.add(w * 0.12, h * 0.75, 45, s); FX.add(w * 0.88, h * 0.75, 45, s);
  },
  text: function (node, txt, cls) {
    if (!node) return;
    var r = node.getBoundingClientRect(), t = el('<div class="floaty ' + (cls || "") + '" aria-hidden="true"></div>');
    t.textContent = txt; t.style.left = (r.left + r.width / 2) + "px"; t.style.top = r.top + "px";
    document.body.appendChild(t);
    var half = t.offsetWidth * 0.62 + 8; t.style.left = clamp(r.left + r.width / 2, half, Math.max(half, window.innerWidth - half)) + "px";
    setTimeout(function () { t.remove(); }, 1000);
  },
  shake: function (node) {
    if (!node || reducedMotion()) return;
    node.classList.remove("quake"); void node.offsetWidth; node.classList.add("quake");
    setTimeout(function () { node.classList.remove("quake"); }, 450);
  }
};
function countUp(node, to, pre, post) {
  if (!node) return;
  if (reducedMotion() || !to) { node.textContent = pre + to + post; return; }
  var t0 = performance.now();
  (function f(now) {
    var k = clamp((now - t0) / 800, 0, 1);
    node.textContent = pre + Math.round(to * (1 - Math.pow(1 - k, 3))) + post;
    if (k < 1) requestAnimationFrame(f);
  })(t0);
}

/* ---- Kartoffel the cat ---- */
var WEAR = [
  { id: "beret", slot: "head", de: "die Baskenmütze", fr: "le béret", p: 30, svg: '<path d="M30 16C28 2 52-6 72-2 92 2 94 14 88 18 70 12 48 12 30 16z" fill="#d8443f"/><path d="M62-3l2-7" stroke="#d8443f" stroke-width="4" stroke-linecap="round"/>' },
  { id: "party", slot: "head", de: "der Partyhut", fr: "le chapeau de fête", p: 40, svg: '<path d="M60-22L42 18q18 7 36 0z" fill="#ffc23d"/><path d="M52-3l19 10M47 8l26 10" stroke="#ff7a59" stroke-width="5"/><circle cx="60" cy="-20" r="5" fill="#1fa2ec"/>' },
  { id: "cook", slot: "head", de: "die Kochmütze", fr: "la toque", p: 60, svg: '<path d="M40 18V4C26 2 30-16 46-12 50-24 72-24 75-12 91-16 94 2 80 4v14q-20 5-40 0z" fill="#fff" stroke="#cfd6da" stroke-width="2"/>' },
  { id: "tirol", slot: "head", de: "der Tirolerhut", fr: "le chapeau tyrolien", p: 90, svg: '<path d="M22 18q38-14 76 0-38 8-76 0z" fill="#1d6b46"/><path d="M40 14L46-10q14-9 28 0l6 24q-20-5-40 0z" fill="#248557"/><path d="M41 9q19-6 38 0l1 5q-20-5-40 0z" fill="#ffc23d"/><path d="M78 8Q92-4 84-20 74-6 76 8z" fill="#fff"/>' },
  { id: "crown", slot: "head", de: "die Krone", fr: "la couronne", p: 200, svg: '<path d="M36 18L32-8l15 12L60-16 73 4 88-8l-4 26q-24 6-48 0z" fill="#ffc23d" stroke="#df9b00" stroke-width="2"/><circle cx="60" cy="8" r="4" fill="#e5484d"/>' },
  { id: "glasses", slot: "face", de: "die Sonnenbrille", fr: "les lunettes de soleil", p: 70, svg: '<path d="M28 37h64" stroke="#1b2a33" stroke-width="4"/><path d="M32 37h24v7a11 11 0 0 1-24 0zM64 37h24v7a11 11 0 0 1-24 0z" fill="#1b2a33"/><path d="M38 41l6 6M70 41l6 6" stroke="#5d7685" stroke-width="3" stroke-linecap="round"/>' },
  { id: "bow", slot: "neck", de: "die Fliege", fr: "le nœud papillon", p: 30, svg: '<path d="M60 78L42 70v17zM60 78l18-8v17z" fill="#e5484d"/><circle cx="60" cy="78" r="5" fill="#b8302f"/>' },
  { id: "scarf", slot: "neck", de: "der Schal", fr: "l'écharpe", p: 50, svg: '<path d="M34 72q26 14 52 0l3 9q-29 14-58 0z" fill="#1fa2ec"/><path d="M70 80l12 24-11 4-9-24z" fill="#1781c0"/>' },
  { id: "bell", slot: "neck", de: "das Glöckchen", fr: "le grelot", p: 80, svg: '<path d="M36 73q24 12 48 0" fill="none" stroke="#c77dff" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="83" r="8" fill="#ffc23d" stroke="#df9b00" stroke-width="2"/><path d="M60 84v6" stroke="#8a5f00" stroke-width="3"/>' }
];
function catSvg(mood, plain) {
  var eyes = {
    happy: '<path d="M39 45q7-10 14 0M67 45q7-10 14 0" fill="none" stroke="#25323b" stroke-width="4" stroke-linecap="round"/>',
    sleep: '<path d="M39 43q7 6 14 0M67 43q7 6 14 0" fill="none" stroke="#25323b" stroke-width="4" stroke-linecap="round"/>',
    sad: '<g fill="#25323b"><circle cx="46" cy="44" r="5.5"/><circle cx="74" cy="44" r="5.5"/></g><path d="M37 34l14-4M83 34l-14-4" stroke="#6f7b89" stroke-width="4" stroke-linecap="round"/><path class="tear" d="M80 50q-6 9 0 11 6-2 0-11z" fill="#4fb8f5"/>',
    idle: '<g class="eyes"><ellipse cx="46" cy="43" rx="7" ry="8.5" fill="#ffe17d"/><ellipse cx="74" cy="43" rx="7" ry="8.5" fill="#ffe17d"/><ellipse cx="46" cy="43" rx="3.6" ry="7" fill="#25323b"/><ellipse cx="74" cy="43" rx="3.6" ry="7" fill="#25323b"/><circle cx="48" cy="40" r="1.8" fill="#fff"/><circle cx="76" cy="40" r="1.8" fill="#fff"/></g>'
  };
  var mouth = { happy: '<path d="M51 58q9 12 18 0z" fill="#9c3142"/><path d="M56 62q4 4 8 0" fill="#ff9aa8"/>', sad: '<path d="M54 64q6-6 12 0" fill="none" stroke="#25323b" stroke-width="3" stroke-linecap="round"/>' };
  var worn = plain ? "" : WEAR.filter(function (w) { return state.wear[w.slot] === w.id; });
  var slot = function (s) { return plain ? "" : worn.filter(function (w) { return w.slot === s; }).map(function (w) { return w.svg; }).join(""); };
  return '<svg class="cat m-' + mood + '" viewBox="0 -28 120 148" aria-hidden="true">' +
    '<path class="tail" d="M84 104c30 4 30-26 17-34" fill="none" stroke="#7c8896" stroke-width="11" stroke-linecap="round"/>' +
    '<path d="M32 116c-5-34 10-48 28-48s33 14 28 48q-28 6-56 0z" fill="#9aa6b4"/><path d="M46 116c-3-20 4-30 14-30s17 10 14 30q-14 3-28 0z" fill="#fff"/>' +
    '<ellipse cx="45" cy="115" rx="11" ry="6" fill="#fff" stroke="#d7dee4"/><ellipse cx="75" cy="115" rx="11" ry="6" fill="#fff" stroke="#d7dee4"/>' + slot("neck") +
    '<g class="head"><path d="M25 38L27 5l24 17zM95 38L93 5 69 22z" fill="#9aa6b4"/><path d="M31 29l1-14 11 8zM89 29l-1-14-11 8z" fill="#ffb3b8"/><ellipse cx="60" cy="45" rx="38" ry="31" fill="#9aa6b4"/>' +
    '<path d="M60 16v12M50 18l2 9M70 18l-2 9" stroke="#7c8896" stroke-width="4" stroke-linecap="round"/><ellipse cx="60" cy="59" rx="20" ry="13" fill="#fff"/>' +
    '<path d="M55 51h10l-5 6z" fill="#ff8c98"/>' + (mouth[mood] || '<path d="M52 60q4 5 8 0 4 5 8 0" fill="none" stroke="#25323b" stroke-width="3" stroke-linecap="round"/>') +
    '<path d="M20 52l16 3M19 63l17-3M100 52l-16 3M101 63l-17-3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' + (eyes[mood] || eyes.idle) + slot("face") + slot("head") + "</g></svg>";
}
/* story characters */
var FACES = {
  Luc: ["#f2c9a5", '<path d="M8 20C6 4 34 4 32 20 26 12 14 12 8 20z" fill="#5a3a22"/><path d="M13 31q7 6 14 0" fill="none" stroke="#5a3a22" stroke-width="3"/>', "#1fa2ec"],
  Lena: ["#f7d3b5", '<path d="M7 34C2 4 38 4 33 34l-4-1V19q-9-1-13-6-2 5-5 6v14z" fill="#f0b429"/>', "#ff7a59"],
  Paul: ["#d9a47a", '<path d="M8 20l2-10 5 3 5-6 5 6 5-3 2 10Q20 11 8 20z" fill="#2b2320"/>', "#2bb673"],
  Helga: ["#f5cdb0", '<circle cx="20" cy="6" r="5" fill="#d5dbe0"/><path d="M7 23C5 6 35 6 33 23 27 13 13 13 7 23z" fill="#d5dbe0"/><g fill="none" stroke="#8a4bc9" stroke-width="2"><circle cx="15" cy="22" r="4.5"/><circle cx="25" cy="22" r="4.5"/></g>', "#c77dff"],
  "Frau Weber": ["#f1c6a0", '<path d="M6 30C2 4 38 4 34 30l-5-2V18q-9 0-18-2v12z" fill="#a33b2b"/>', "#ffc23d"],
  "Herr Weber": ["#eec19c", '<path d="M8 19q1-5 3-6M32 19q-1-5-3-6" stroke="#777" stroke-width="4" stroke-linecap="round"/><path d="M13 28q7-4 14 0" stroke="#777" stroke-width="4" stroke-linecap="round"/>', "#7a8790"]
};
function faceHtml(name) {
  if (name === "Kartoffel") return '<span class="avatar art">' + catSvg("idle", true) + "</span>";
  var f = FACES[name];
  if (!f) return "";
  return '<span class="avatar art" style="background:' + f[2] + '"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 42q14-14 28 0z" fill="#fff" opacity=".85"/><ellipse cx="20" cy="22" rx="11.5" ry="13" fill="' + f[0] + '"/><circle cx="15.5" cy="22" r="1.7" fill="#25323b"/><circle cx="24.5" cy="22" r="1.7" fill="#25323b"/><path d="M16.5 28q3.500 3 7 0" fill="none" stroke="#25323b" stroke-width="1.7" stroke-linecap="round"/>' + f[1] + "</svg></span>";
}

/* ---- the three villains every cat knows ---- */
var BOSSES = [
  { n: "die Riesengurke", fr: "le concombre géant", svg: '<rect x="34" y="6" width="52" height="106" rx="26" fill="#3f9b4b"/><path d="M46 20v76M60 14v90M74 20v76" stroke="#2f7d3a" stroke-width="4" stroke-dasharray="9 12" stroke-linecap="round"/><path d="M60 7q2-10 12-9" stroke="#2f7d3a" stroke-width="6" fill="none" stroke-linecap="round"/>' },
  { n: "der Wecker", fr: "le réveil", svg: '<path d="M24 34a16 16 0 0 1 26-18zM96 34a16 16 0 0 0-26-18z" fill="#ffc23d"/><path d="M34 104l-10 12M86 104l10 12" stroke="#8f2b2a" stroke-width="8" stroke-linecap="round"/><circle cx="60" cy="66" r="44" fill="#e5484d"/><circle cx="60" cy="66" r="34" fill="#fff"/>' },
  { n: "der Staubsauger", fr: "l'aspirateur", svg: '<path d="M88 44c26-30 30 10 24 64" fill="none" stroke="#4a5a66" stroke-width="9" stroke-linecap="round"/><path d="M100 108h20v8h-24z" fill="#33404a"/><path d="M18 106V62a40 34 0 0 1 80 0v44z" fill="#8a4bc9"/><path d="M18 90h80v16H18z" fill="#6a35a1"/><circle cx="34" cy="110" r="9" fill="#33404a"/><circle cx="82" cy="110" r="9" fill="#33404a"/>' }
];
function bossSvg(i) {
  return '<svg class="bossart" viewBox="0 -6 124 126" aria-hidden="true">' + BOSSES[i].svg +
    '<g transform="translate(' + (i === 2 ? -2 : 0) + ' 0)"><path d="M40 48l14 7M80 48l-14 7" stroke="#1b2a33" stroke-width="5" stroke-linecap="round"/><circle cx="49" cy="61" r="5" fill="#1b2a33"/><circle cx="71" cy="61" r="5" fill="#1b2a33"/><path d="M48 80q12-9 24 0" fill="none" stroke="#1b2a33" stroke-width="5" stroke-linecap="round"/></g></svg>';
}
/* a boss fight over a whole "Maîtrise" lesson */
function bossStrip() {
  var i = S.lesson.unit.index % BOSSES.length;
  S.boss = { i: i, el: el('<div class="bstrip"><div class="in"><div class="bcat">' + catSvg("idle") + '</div><div class="bhp"><b>' + esc(BOSSES[i].n) + '</b><div class="hp"><i style="width:100%"></i></div></div><div class="bfoe">' + bossSvg(i) + "</div></div></div>") };
  S.root.insertBefore(S.boss.el, $("#lMain"));
}
function bossReact(ok) {
  if (!S.boss) return;
  var b = S.boss.el;
  $(".hp i", b).style.width = Math.max(0, 100 * (1 - S.progress / S.total)) + "%";
  var who = $(ok ? ".bfoe" : ".bcat", b);
  FX.shake(who); if (ok) FX.at(who, 14, { v: 260 });
  $(".bcat", b).innerHTML = catSvg(ok ? "happy" : "sad");
  FX.text(who, ok ? "−1" : "Aua!", ok ? "gold" : "red");
}

/* ---- games ---- */
var GAMES = {
  fish: { t: "La pêche", d: "Attrape le poisson qui porte le bon mot", c: "#1c9bd8", c2: "#1273a5" },
  gender: { t: "Der, die, das", d: "Lance chaque nom dans le bon panier", c: "#ff8a3c", c2: "#cf6114" },
  spell: { t: "Lettres mêlées", d: "Remets les lettres dans l'ordre", c: "#2bb673", c2: "#1d9159" },
  boss: { t: "Combat de boss", d: "Réponds vite, avant qu'il attaque", c: "#8a4bc9", c2: "#6a35a1" },
  memory: { t: "Mémoire", d: "Retrouve les paires cachées", c: "#ef5b86", c2: "#c23a63" },
  blitz: { t: "Défi chrono", d: "60 secondes, un maximum de mots", c: "#e9a800", c2: "#b98400" }
};
KIND_LABEL.fish = "La pêche"; KIND_LABEL.gender = "Der, die ou das ?"; KIND_LABEL.spell = "Lettres mêlées"; KIND_LABEL.boss = "Combat de boss";
function gameArt(k) {
  if (k === "fish") return '<svg viewBox="0 0 80 64"><path d="M54 32L76 14v36z" fill="#ffb02e"/><ellipse cx="34" cy="32" rx="30" ry="20" fill="#ffc94d"/><circle cx="20" cy="27" r="4" fill="#25323b"/><path d="M34 22q10 10 0 20" stroke="#df9b00" stroke-width="4" fill="none"/></svg>';
  if (k === "gender") return '<svg viewBox="0 0 80 64"><g font-family="Fredoka,sans-serif" font-weight="700" font-size="13" fill="#fff" text-anchor="middle"><rect x="2" y="26" width="24" height="32" rx="6" fill="#1f8fe0"/><text x="14" y="46">der</text><rect x="28" y="10" width="24" height="32" rx="6" fill="#e5484d"/><text x="40" y="30">die</text><rect x="54" y="26" width="24" height="32" rx="6" fill="#1b8a55"/><text x="66" y="46">das</text></g></svg>';
  if (k === "spell") return '<svg viewBox="0 0 80 64"><g font-family="Fredoka,sans-serif" font-weight="700" font-size="18" fill="#1d6b46" text-anchor="middle"><g transform="rotate(-10 18 34)"><rect x="5" y="20" width="26" height="28" rx="6" fill="#fff"/><text x="18" y="41">T</text></g><g transform="rotate(7 42 28)"><rect x="29" y="12" width="26" height="28" rx="6" fill="#fff"/><text x="42" y="33">A</text></g><g transform="rotate(-5 64 38)"><rect x="51" y="25" width="26" height="28" rx="6" fill="#fff"/><text x="64" y="46">K</text></g></g></svg>';
  if (k === "boss") return bossSvg(1);
  if (k === "memory") return '<svg viewBox="0 0 80 64"><rect x="8" y="8" width="30" height="42" rx="7" fill="#fff" transform="rotate(-9 23 29)"/><rect x="42" y="12" width="30" height="42" rx="7" fill="#ffd3e0" transform="rotate(8 57 33)"/><path d="M23 38l-8-8a5 5 0 0 1 8-6 5 5 0 0 1 8 6z" fill="#ef5b86"/></svg>';
  return '<svg viewBox="0 0 80 64"><rect x="35" y="2" width="10" height="8" rx="3" fill="#fff"/><circle cx="40" cy="36" r="25" fill="#fff"/><path d="M40 36V18a18 18 0 0 1 16 26z" fill="#ff7a59"/><circle cx="40" cy="36" r="3" fill="#25323b"/></svg>';
}
function gLives(n) { return "❤️".repeat(n) + '<span class="off">' + "❤️".repeat(3 - n) + "</span>"; }
function gameOver(ctx, session, id, score, unitName, missed) {
  if (S !== session) return;
  var best = state.best[id] || 0, rec = score > best;
  if (rec) state.best[id] = score;
  S.score = (S.score || 0) + score; S.record = S.record || rec;
  if (S.kind !== "game") Object.keys(missed || {}).slice(0, 4).forEach(function (k, i) {
    var e = exProduce(missed[k], [S.item.ex.words], 0); e._words = [k];
    S.queue.push({ ex: e, unit: S.item.unit, key: "gm" + i }); S.total++;
  });
  if (rec && score > 2) FX.confetti();
  ctx.auto({ ok: true, noTouch: true, title: score + " " + unitName + (rec && best ? ", nouveau record !" : " !") });
}

RENDER.fish = function (ex, ctx) {
  var session = S, lives = 3, score = 0, round = 0, target = null, fishes = [], missed = {}, over = false, lastT = 0, pause = 0, prev = null;
  var words = ex.words.filter(function (w) { return w.en; });
  var box = el('<div class="game pond"><div class="ghead"><span class="glives"></span><b class="gscore">0</b></div><div class="gask"></div><div class="water"><div class="ripples"></div></div><div class="shore">' + catSvg("idle") + "</div></div>");
  ctx.area.appendChild(box);
  var water = $(".water", box), cols = ["#ff8a3c", "#ffc23d", "#ef5b86", "#5fd0a0"];
  function hud() { $(".glives", box).innerHTML = gLives(lives); $(".gscore", box).textContent = score + " / 12"; }
  function lose(w) {
    missed[w.de] = w; touchWord(w.de, false); lives--; SFX.play("bad"); buzz(60); FX.shake(box); hud();
    $(".shore", box).innerHTML = catSvg("sad");
  }
  function next() {
    fishes.forEach(function (f) { f.el.remove(); }); fishes = [];
    if (lives <= 0 || score >= 12 || round >= 16) { over = true; gameOver(ctx, session, "fish", score, score > 1 ? "poissons" : "poisson", missed); return; }
    round++;
    var pool = words.filter(function (w) { return w !== prev; });
    target = prev = pool[Math.floor(Math.random() * pool.length)];
    $(".gask", box).innerHTML = (target.emoji ? '<span aria-hidden="true">' + esc(target.emoji) + "</span> " : "") + esc(target.en);
    var set = shuffle([target].concat(drillDistract(target, 3, "de", [words, allVocabUpTo(S.item.unit)])));
    var H = water.clientHeight, W = water.clientWidth, lane = H / set.length, secs = Math.max(4.5, 9 - score * 0.35);
    set.forEach(function (w, i) {
      var dir = Math.random() < 0.5 ? 1 : -1;
      var b = el('<button class="fishy ' + (dir < 0 ? "left" : "") + '" style="--fc:' + cols[i % 4] + ";top:" + (lane * i + lane / 2 - 25).toFixed(0) + 'px"><span></span></button>');
      b.firstChild.textContent = w.de; water.appendChild(b);
      var bw = b.offsetWidth, f = { w: w, el: b, dir: dir, x: dir > 0 ? -bw - Math.random() * 60 : W + Math.random() * 60, v: (W + bw + 60) / secs, bw: bw, ph: Math.random() * 6 };
      b.style.transform = "translateX(" + f.x + "px)";
      b.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        if (over || pause || f.out) return;
        if (w === target) {
          score++; touchWord(w.de, true); SFX.play("ok"); buzz(20); speak(w.de);
          FX.at(b, 22, { shapes: ["fish", "dot"], v: 340 }); FX.text(b, "+1", "gold"); b.classList.add("caught");
          $(".shore", box).innerHTML = catSvg("happy"); hud(); pause = 650;
        } else { f.out = true; b.classList.add("nope"); lose(target); if (lives <= 0) { reveal(); } }
      });
      fishes.push(f);
    });
  }
  function reveal() { fishes.forEach(function (f) { if (f.w === target) f.el.classList.add("this"); }); pause = 1300; }
  function tick(now) {
    if (over || S !== session || !document.body.contains(box)) return;
    var dt = Math.min(60, now - lastT || 16); lastT = now;
    if (pause) { pause -= dt; if (pause <= 0) { pause = 0; next(); } }
    else {
      var W = water.clientWidth;
      fishes.forEach(function (f) {
        f.x += f.dir * f.v * dt / 1000;
        f.el.style.transform = "translate(" + f.x.toFixed(1) + "px," + (Math.sin(now / 380 + f.ph) * 5).toFixed(1) + "px)";
        if (!f.gone && (f.dir > 0 ? f.x > W : f.x < -f.bw)) { f.gone = true; if (f.w === target && !pause) { lose(target); f.x = W / 2 - f.bw / 2; f.el.style.transform = "translateX(" + f.x + "px)"; reveal(); } }
      });
    }
    requestAnimationFrame(tick);
  }
  hud();
  setTimeout(function () { if (S === session) { next(); requestAnimationFrame(tick); } }, 350);
  return { check: function () { return null; } };
};

function nounsOf(list) { return list.filter(function (w) { return genderOf(w.de) && /^[A-ZÄÖÜ]/.test(w.de.slice(4)); }); }
RENDER.gender = function (ex, ctx) {
  var session = S, words = shuffle(nounsOf(ex.words)), i = 0, score = 0, streak = 0, lives = 3, missed = {}, busy = false, n = Math.min(14, Math.max(8, words.length));
  var box = el('<div class="game sorter"><div class="ghead"><span class="glives"></span><b class="gscore"></b></div><div class="stage"></div>' +
    '<div class="baskets"><button data-g="der" class="g-der">der</button><button data-g="die" class="g-die">die</button><button data-g="das" class="g-das">das</button></div></div>');
  ctx.area.appendChild(box);
  var stage = $(".stage", box), card = null, w = null;
  function hud() { $(".glives", box).innerHTML = gLives(lives); $(".gscore", box).textContent = Math.min(i + 1, n) + " / " + n; }
  function next() {
    if (S !== session) return;
    if (i >= n || lives <= 0) { gameOver(ctx, session, "gender", score, score > 1 ? "bons paniers" : "bon panier", missed); return; }
    w = words[i % words.length]; busy = false; hud();
    stage.innerHTML = "";
    card = el('<div class="ncard">' + (w.emoji ? '<span class="em" aria-hidden="true">' + esc(w.emoji) + "</span>" : "") + "<b>" + esc(w.de.slice(4)) + "</b><small>" + esc(w.en) + "</small></div>");
    stage.appendChild(card);
    var sx = 0, sy = 0, drag = false;
    card.addEventListener("pointerdown", function (e) { if (busy) return; drag = true; sx = e.clientX; sy = e.clientY; try { card.setPointerCapture(e.pointerId); } catch (x) {} });
    card.addEventListener("pointermove", function (e) { if (drag && !busy) card.style.transform = "translate(" + (e.clientX - sx) + "px," + (e.clientY - sy) + "px) rotate(" + ((e.clientX - sx) / 14) + "deg)"; });
    var end = function (e) {
      if (!drag || busy) return; drag = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (dy > 40 || Math.abs(dx) > 70) throwIn(dx < -55 ? "der" : dx > 55 ? "das" : "die"); else card.style.transform = "";
    };
    card.addEventListener("pointerup", end); card.addEventListener("pointercancel", function () { drag = false; card.style.transform = ""; });
  }
  function throwIn(g) {
    if (busy) return; busy = true;
    var right = genderOf(w.de), ok = g === right, bk = $('[data-g="' + g + '"]', box), cr = card.getBoundingClientRect(), br = bk.getBoundingClientRect(), base = stage.getBoundingClientRect();
    card.style.transition = "transform .28s ease-in, opacity .28s";
    touchWord(w.de, ok); i++;
    if (ok) {
      card.style.transform = "translate(" + (br.left + br.width / 2 - base.left - base.width / 2) + "px," + (br.top - base.top - 20) + "px) scale(.25)";
      card.style.opacity = "0";
      score++; streak++; SFX.play("ok"); buzz(20); speak(w.de);
      setTimeout(function () { FX.at(bk, 18, { v: 300, up: 2 }); FX.text(bk, streak >= 3 ? streak + " de suite !" : "+1", "gold"); bk.classList.add("gulp"); setTimeout(function () { bk.classList.remove("gulp"); }, 300); }, 200);
      setTimeout(next, 560);
    } else {
      streak = 0; lives--; missed[w.de] = w; SFX.play("bad"); buzz(60); FX.shake(box); hud();
      card.style.transform = ""; card.classList.add("no"); card.querySelector("b").textContent = w.de;
      $('[data-g="' + right + '"]', box).classList.add("show");
      setTimeout(function () { $$("[data-g]", box).forEach(function (x) { x.classList.remove("show"); }); next(); }, 1500);
    }
  }
  $$("[data-g]", box).forEach(function (b) { b.addEventListener("click", function () { throwIn(b.getAttribute("data-g")); }); });
  next();
  return { check: function () { return null; } };
};

function spellable(list) { return list.filter(function (w) { return /^[A-Za-zÄÖÜäöüß]{3,11}$/.test(w.de.replace(/^(der|die|das) /, "")) && w.en; }); }
function upper(c) { return c === "ß" ? "ß" : c.toUpperCase(); }
RENDER.spell = function (ex, ctx) {
  var session = S, words = shuffle(spellable(ex.words)).slice(0, 7), i = 0, score = 0, missed = {};
  var box = el('<div class="game speller"><div class="ghead"><span class="muted">Sans erreur : <b class="gok">0</b></span><b class="gscore"></b></div><div class="clue"></div><div class="slots"></div><div class="letters"></div></div>');
  ctx.area.appendChild(box);
  function next() {
    if (S !== session) return;
    if (i >= words.length) { gameOver(ctx, session, "spell", score, score > 1 ? "mots sans erreur" : "mot sans erreur", missed); return; }
    var w = words[i], art = genderOf(w.de), L = w.de.slice(art ? 4 : 0).split("").map(upper), pos = 0, errs = 0, mix = shuffle(L.slice());
    if (mix.join("") === L.join("")) mix.reverse();
    $(".gscore", box).textContent = (i + 1) + " / " + words.length;
    $(".clue", box).innerHTML = (w.emoji ? '<span class="em" aria-hidden="true">' + esc(w.emoji) + "</span>" : "") + "<b>" + esc(w.en) + "</b>";
    var sl = $(".slots", box), le = $(".letters", box);
    sl.innerHTML = (art ? '<span class="art g-' + art + '">' + art + "</span>" : "") + L.map(function () { return '<i class="sl"></i>'; }).join("");
    le.innerHTML = "";
    var slots = $$(".sl", sl);
    mix.forEach(function (c) {
      var b = el('<button class="lt"></button>'); b.textContent = c;
      b.addEventListener("click", function () {
        if (b.disabled || pos >= L.length) return;
        if (c === L[pos]) {
          b.disabled = true; slots[pos].textContent = c; slots[pos].classList.add("set"); pos++; SFX.tap(pos);
          if (pos === L.length) {
            var ok = errs < 2; touchWord(w.de, ok);
            if (!errs) { score++; $(".gok", box).textContent = score; } if (!ok) missed[w.de] = w;
            slots.forEach(function (x, k) { setTimeout(function () { x.classList.add("jump"); }, k * 50); });
            FX.at(sl, 26, { spread: 200 }); SFX.play("ok"); speak(w.de); i++; setTimeout(next, 1250);
          }
        } else {
          errs++; SFX.play("bad"); buzz(40); FX.shake(b);
          if (errs % 3 === 0) { var h = $$(".lt", le).filter(function (x) { return !x.disabled && x.textContent === L[pos]; })[0]; if (h) { h.classList.add("tip"); setTimeout(function () { h.classList.remove("tip"); }, 1200); } }
        }
      });
      le.appendChild(b);
    });
  }
  next();
  return { check: function () { return null; } };
};

RENDER.boss = function (ex, ctx) {
  var session = S, hp = 12, max = 12, lives = 3, score = 0, missed = {}, cur = null, last = null, t0 = 0, span = 9000, locked = true, over = false, bi = Math.floor(Math.random() * BOSSES.length);
  var words = ex.words.filter(function (w) { return w.en; });
  var box = el('<div class="game arena"><div class="ghead"><span class="glives"></span><b class="gscore">' + esc(BOSSES[bi].n) + '</b></div><div class="hp"><i style="width:100%"></i></div>' +
    '<div class="ring2"><div class="hero2">' + catSvg("idle") + '</div><div class="foe">' + bossSvg(bi) + '</div></div><div class="charge" aria-label="Attaque du boss"><i></i></div><div class="bword"></div><div class="bans"></div></div>');
  ctx.area.appendChild(box);
  var foe = $(".foe", box), hero = $(".hero2", box), ans = $(".bans", box);
  function hud() { $(".glives", box).innerHTML = gLives(lives); $(".hp i", box).style.width = (100 * hp / max) + "%"; }
  function next() {
    if (S !== session || over) return;
    if (hp <= 0 || lives <= 0) {
      over = true;
      if (hp <= 0) { foe.classList.add("ko"); FX.at(foe, 60, { v: 520 }); FX.confetti(); }
      setTimeout(function () { gameOver(ctx, session, "boss", max - hp + lives * 4, hp <= 0 ? "points, boss vaincu" : "points", missed); }, 700);
      return;
    }
    var pool = words.filter(function (w) { return w !== last; }); cur = last = pool[Math.floor(Math.random() * pool.length)];
    var toDe = score % 2 === 1, f = toDe ? "de" : "en";
    $(".bword", box).textContent = toDe ? cur.en : cur.de;
    ans.innerHTML = "";
    shuffle([cur].concat(drillDistract(cur, 2, f, [words, allVocabUpTo(S.item.unit)]))).forEach(function (o) {
      var b = el('<button class="choice"></button>'); b.textContent = o[f];
      b.addEventListener("click", function () { if (!locked) act(o === cur, b); });
      ans.appendChild(b);
    });
    hero.innerHTML = catSvg("idle"); t0 = performance.now(); locked = false;
  }
  function act(ok, b) {
    locked = true; touchWord(cur.de, ok);
    if (ok) {
      var crit = performance.now() - t0 < 2500 ? 2 : 1;
      hp = Math.max(0, hp - crit); score++; span = Math.max(5000, span - 250);
      b.classList.add("right"); SFX.play("ok"); buzz(20); hero.innerHTML = catSvg("happy"); hero.classList.add("strike"); setTimeout(function () { hero.classList.remove("strike"); }, 350);
      setTimeout(function () { FX.shake(foe); FX.at(foe, 18 * crit, { v: 330 }); FX.text(foe, crit > 1 ? "Critique ! −2" : "−1", "gold"); }, 160);
    } else {
      lives--; missed[cur.de] = cur; SFX.play("bad"); buzz([50, 50, 80]); if (b) b.classList.add("wrong");
      $$(".choice", ans).forEach(function (x) { if (x.textContent === cur.de || x.textContent === cur.en) x.classList.add("right"); });
      hero.innerHTML = catSvg("sad"); foe.classList.add("strike2"); setTimeout(function () { foe.classList.remove("strike2"); }, 350); FX.shake(box); FX.text(hero, "Aua!", "red");
    }
    hud(); setTimeout(next, ok ? 620 : 1400);
  }
  function tick() {
    if (over || S !== session || !document.body.contains(box)) return;
    if (!locked) {
      var k = (performance.now() - t0) / span;
      $(".charge i", box).style.width = Math.min(100, 100 * k) + "%";
      if (k >= 1) act(false, null);
    }
    setTimeout(tick, 60);
  }
  hud(); setTimeout(function () { next(); tick(); }, 400);
  return { check: function () { return null; } };
};

/* ---- "Jouer" tab ---- */
var SETS = [["all", "Tous mes mots"], ["weak", "À revoir"], ["recent", "Les derniers"], ["unit", "Une unité"]];
function wordSet() {
  var all = practicePool(), k = UI.set || "all", out = all;
  if (k === "weak") out = all.slice().sort(function (a, b) { return wordEff(state.words[a.w.de]) - wordEff(state.words[b.w.de]); }).slice(0, 20);
  else if (k === "recent") out = all.slice(-16);
  else if (k === "unit" && COURSE.unitById[UI.setUnit]) out = COURSE.unitById[UI.setUnit].vocab.map(function (w) { return { w: w, unit: COURSE.unitById[UI.setUnit] }; });
  return out;
}
function gameWords(k, list) { return k === "gender" ? nounsOf(list) : k === "spell" ? spellable(list) : k === "memory" ? list.filter(function (w) { return !isPattern(w); }) : list; }
function startGame(k) {
  var pool = wordSet(), ws = gameWords(k, pool.map(function (x) { return x.w; }));
  if (ws.length < 4) { toast("Il faut au moins 4 mots pour ce jeu. Choisis plus de mots."); return; }
  if (k === "memory") ws = shuffle(ws.slice()).slice(0, 6);
  ws.forEach(function (w) { learnWord(w.de); });
  var last = pool[pool.length - 1].unit;
  runSession({ kind: "game", game: k, items: [{ ex: { type: k, words: ws, id: "arcade" }, unit: last, key: "game" }], useHearts: false, requeue: false });
}
function chooseSetUnit() {
  var us = COURSE.units.filter(function (u) { return u.vocab.some(function (w) { return state.words[w.de]; }); });
  if (!us.length) us = COURSE.units.slice(0, 1);
  var s = openSheet('<h3 class="center">Quelle unité ?</h3><div class="ulist">' + us.map(function (u) {
    return '<button class="choice" data-su="' + esc(u.id) + '"><span>' + esc(u.title) + '<br><small class="muted">' + esc(u.vocab.slice(0, 4).map(function (w) { return w.de; }).join(", ")) + "…</small></span></button>";
  }).join("") + "</div>");
  $$("[data-su]", s.root).forEach(function (b) { b.addEventListener("click", function () { UI.set = "unit"; UI.setUnit = b.getAttribute("data-su"); s.close(); renderView({ keepScroll: true }); }); });
}
function renderPlay(v) {
  refillHearts();
  var pool = wordSet(), list = pool.map(function (x) { return x.w; }), learned = learnedVocab().length, missed = Object.keys(state.missed).length, k = UI.set || "all";
  v.innerHTML = '<div class="play-top"><div><h2>On joue ?</h2><p>' + (learned >= 4 ? learned + " mots appris, tous jouables." : "Quelques mots pour t'échauffer.") + '</p></div><div class="pcat">' + catSvg("happy") + "</div></div>" +
    '<div class="sets" role="group" aria-label="Mots à travailler">' + SETS.map(function (s) {
      var u = s[0] === "unit" && k === "unit" && COURSE.unitById[UI.setUnit];
      return '<button data-set="' + s[0] + '" aria-pressed="' + (k === s[0]) + '" class="' + (k === s[0] ? "on" : "") + '">' + esc(u ? u.title : s[1]) + "</button>";
    }).join("") + "</div>" +
    '<div class="games">' + Object.keys(GAMES).map(function (g) {
      var m = GAMES[g], ok = gameWords(g, list).length >= 4, b = g === "blitz" ? state.chrono.arcade : state.best[g];
      return '<button class="gcard" data-game="' + g + '" style="--gc:' + m.c + ";--gd:" + m.c2 + '"' + (ok ? "" : " disabled") + '><span class="ga">' + gameArt(g) + "</span><b>" + esc(m.t) + "</b><span>" + esc(ok ? m.d : g === "gender" ? "Il te faut 4 noms avec article" : "Pas assez de mots ici") + "</span>" + (b ? '<em>Record ' + b + "</em>" : "") + "</button>";
    }).join("") + "</div>" +
    '<h2 class="title">S\'entraîner</h2><div class="tiles">' +
    '<button class="tile" data-pr="smart"><span class="e">🧠</span><b>Séance sur mesure</b><span>Tes points faibles, et tous tes cœurs rechargés</span></button>' +
    '<button class="tile" data-pr="mistakes"' + (missed ? "" : " disabled") + '><span class="e">🔁</span><b>Mes erreurs</b><span>' + missed + " à refaire</span></button>" +
    '<button class="tile" data-pr="listen"><span class="e">🎧</span><b>Écoute</b><span>Entends et écris</span></button>' +
    '<button class="tile" data-pr="stories"><span class="e">📖</span><b>Histoires</b><span>' + COURSE.lessons.filter(function (l) { return l.kind === "story" && isDone(l); }).length + " à relire</span></button></div>";
  $$("[data-set]", v).forEach(function (b) { b.addEventListener("click", function () { var s = b.getAttribute("data-set"); if (s === "unit") chooseSetUnit(); else { UI.set = s; renderView({ keepScroll: true }); } }); });
  $$("[data-game]", v).forEach(function (b) { b.addEventListener("click", safe(function () { startGame(b.getAttribute("data-game")); })); });
  $$("[data-pr]", v).forEach(function (b) { b.addEventListener("click", safe(function () { ({ smart: startPractice, mistakes: startMistakes, listen: startListening, stories: showStoriesList })[b.getAttribute("data-pr")](); })); });
}

/* ---- fish, chests, wardrobe ---- */
function addFish(n) { state.fish = Math.max(0, state.fish + n); save(); }
function openChest(title, n, done) {
  var s = openSheet('<div class="chestbox"><h3 class="center">' + esc(title) + '</h3><button class="chest big" aria-label="Ouvrir le coffre">' + chestSvg() + '</button><p class="center muted" aria-live="polite">Touche le coffre !</p><div class="btns hidden"><button class="btn gold" data-close>Merci !</button></div></div>', { center: true });
  var c = $(".chest", s.root), opened = false;
  c.addEventListener("click", function () {
    if (opened) return; opened = true;
    c.classList.add("open"); done(); addFish(n); SFX.play("done"); buzz([20, 40, 60]);
    setTimeout(function () { FX.at(c, 46, { shapes: ["fish", "star"], up: 1.8, v: 620, r: 9, life: 1.6, colors: ["#ffc23d", "#ff8a3c", "#5fc9f8"] }); $("p", s.root).innerHTML = '<b class="won">+' + n + " poissons</b>"; $(".btns", s.root).classList.remove("hidden"); renderTopbar(); if (UI.tab === "learn") renderView({ keepScroll: true }); }, 260);
  });
}
function chestSvg() {
  return '<svg viewBox="0 0 100 86" aria-hidden="true"><g class="lid"><path d="M8 40V30A22 22 0 0 1 30 8h40a22 22 0 0 1 22 22v10z" fill="#e58a2b"/><path d="M22 10v30M78 10v30" stroke="#ffc23d" stroke-width="7"/></g><path d="M8 42h84v32a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z" fill="#c76f17"/><path d="M22 42v40M78 42v40" stroke="#ffc23d" stroke-width="7"/><rect x="40" y="36" width="20" height="20" rx="5" fill="#ffc23d"/><path d="M50 43v6" stroke="#8a5f00" stroke-width="5" stroke-linecap="round"/></svg>';
}
function openWardrobe() {
  function body() {
    return '<div class="room"><div class="rcat">' + catSvg("idle") + '</div></div><div class="wallet">' + I.fish + "<b>" + state.fish + '</b> poissons<button class="btn blue small" data-feed' + (state.fish < 2 ? " disabled" : "") + '>Nourrir · 2</button></div>' +
      '<div class="shop">' + WEAR.map(function (w) {
        var on = state.wear[w.slot] === w.id, own = state.owned[w.id];
        return '<button class="ware' + (on ? " on" : "") + '" data-ware="' + w.id + '"' + (!own && state.fish < w.p ? " disabled" : "") + '><svg viewBox="' + (w.slot === "neck" ? "28 62 64 50" : w.slot === "face" ? "24 26 72 36" : "18 -28 84 52") + '" aria-hidden="true">' + w.svg + "</svg><b>" + esc(w.de) + "</b><span>" + esc(w.fr) + "</span><em>" + (on ? "Porté" : own ? "Mettre" : I.fish + w.p) + "</em></button>";
      }).join("") + '</div><p class="muted center">Tu gagnes des poissons avec les leçons, les jeux et les coffres.</p>';
  }
  var pg = openPage("Chez Kartoffel", '<div class="wardrobe"></div>'), root = $(".wardrobe", pg);
  function draw() {
    root.innerHTML = body();
    $("[data-feed]", root).addEventListener("click", function () {
      if (state.fish < 2) return; addFish(-2); draw(); renderTopbar();
      var c = $(".rcat", root); c.innerHTML = catSvg("happy"); c.classList.add("hop"); FX.at(c, 20, { shapes: ["fish"], up: 2, v: 380, r: 9 }); FX.text(c, "Lecker!", "gold"); SFX.play("ok"); speak("Lecker!");
      setTimeout(function () { if (document.body.contains(c)) { c.classList.remove("hop"); c.innerHTML = catSvg("idle"); } }, 1600);
    });
    $$("[data-ware]", root).forEach(function (b) {
      b.addEventListener("click", function () {
        var w = WEAR.filter(function (x) { return x.id === b.getAttribute("data-ware"); })[0], bought = false;
        if (!state.owned[w.id]) { if (state.fish < w.p) return; addFish(-w.p); state.owned[w.id] = 1; bought = true; }
        if (state.wear[w.slot] === w.id) delete state.wear[w.slot]; else state.wear[w.slot] = w.id;
        save(); draw(); renderTopbar(); if (UI.tab !== "profile") renderView({ keepScroll: true });
        speak(w.de);
        if (bought) { SFX.play("done"); FX.at($(".rcat", root), 34, { v: 420 }); }
      });
    });
  }
  draw();
  return pg;
}

/* ---- scenery behind the path ---- */
function drawScene() {
  var s = $("#scene"), on = UI.tab === "learn", cur = on && currentLesson(), w = cur ? cur.unit.section.id : "a1";
  if (!s) { s = el('<div id="scene" aria-hidden="true"></div>'); document.body.insertBefore(s, document.body.firstChild); }
  s.className = on ? "w-" + w : "off";
  if (s.getAttribute("data-w") === w) return;
  s.setAttribute("data-w", w);
  var land = w === "a2"
    ? '<path class="h1" d="M0 120q50-26 100 0t100 0 100 0 100 0v180H0z"/><path class="h2" d="M0 170q50-22 100 0t100 0 100 0 100 0v130H0z"/><path class="h3" d="M0 226q50-20 100 0t100 0 100 0 100 0v80H0z"/><g class="boat"><path d="M262 148h64l-12 20h-40z" fill="#e5484d"/><path d="M292 144V92l28 48z" fill="#fff"/><path d="M286 144v-40l-20 36z" fill="#ffc23d"/></g>'
    : w === "b1"
      ? '<path class="h1" d="M0 190L70 70l50 78 60-110 80 130 50-60 90 90v110H0z"/><path d="M180 38l-24 44 16-8 10 12 12-10 14 8z" fill="#fff" opacity=".8"/><path class="h2" d="M0 210q90-60 190-10t210-20v130H0z"/><path class="h3" d="M0 250q120-40 230 0t170-10v70H0z"/>'
      : '<path class="h1" d="M0 150q90-80 200-20t200-30v210H0z"/><path class="h2" d="M0 200q110-60 220 0t180-20v130H0z"/><g fill="#c76f17"><path d="M296 150h34v30h-34z" fill="#fff3dd"/><path d="M288 152l25-24 25 24z" fill="#e5484d"/><path d="M308 164h10v16h-10z"/></g><path class="h3" d="M0 246q100-34 200 0t200-8v70H0z"/>';
  s.innerHTML = '<div class="sun"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div><svg class="land" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice">' + land + "</svg>";
}
