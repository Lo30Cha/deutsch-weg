
/* ------------------------------ shell ------------------------------ */
var UI = { tab: "learn", vocabQuery: "", open: {} };
var TABS = [
  { id: "learn", label: "Apprendre", icon: I.path },
  { id: "practice", label: "Jouer", icon: I.pad },
  { id: "vocab", label: "Mots", icon: I.vocab },
  { id: "profile", label: "Profil", icon: I.profile }
];

function applyTheme() {
  var t = state.settings.theme;
  if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t);
  else document.documentElement.removeAttribute("data-theme");
}

function renderTopbar() {
  refillHearts();
  var st = currentStreak();
  var goal = state.settings.goal || 20, tx = todayXp();
  var r = 13, circ = 2 * Math.PI * r, frac = clamp(tx / goal, 0, 1);
  var activeToday = state.lastDay === dayKey();
  $("#topbar").innerHTML =
    '<button class="stat" data-act="course" aria-label="Cours"><span class="flag">🇩🇪</span></button>' +
    '<button class="stat fire' + (activeToday ? "" : " off") + '" data-act="streak" aria-label="Série : ' + st + ' jours"><span class="e">🔥</span>' + st + "</button>" +
    '<button class="stat heart' + (state.hearts ? "" : " off") + '" data-act="hearts" aria-label="Cœurs : ' + state.hearts + '"><span class="e">❤️</span>' + state.hearts + "</button>" +
    '<button class="stat fishes" data-act="fish" aria-label="Chez Kartoffel, ' + state.fish + ' poissons">' + I.fish + state.fish + "</button>" +
    '<button class="stat" data-act="goal" aria-label="Objectif du jour : ' + tx + " sur " + goal + ' XP">' +
    '<svg class="ring" viewBox="0 0 34 34"><circle class="bgc" cx="17" cy="17" r="' + r + '"/><circle class="fgc" cx="17" cy="17" r="' + r +
    '" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + (circ * (1 - frac)).toFixed(1) + '"/>' +
    (frac >= 1 ? '<text x="17" y="22" text-anchor="middle" font-size="14">⭐</text>' : "") + "</svg></button>";
}
function renderTabbar() {
  $("#tabbar").innerHTML = TABS.map(function (t) {
    return '<button class="tab' + (UI.tab === t.id ? " on" : "") + '" data-tab="' + t.id + '"' + (UI.tab === t.id ? ' aria-current="page"' : "") + ">" + t.icon + "<span>" + t.label + "</span></button>";
  }).join("");
}
function go(tab, opts) {
  UI.tab = tab;
  renderTabbar();
  renderTopbar();
  renderView(opts);
}
function renderView(opts) {
  var v = $("#view");
  var jb = $(".jumpbtn"); if (jb) jb.remove();
  try {
    drawScene();
    v.className = "view v-" + UI.tab;
    if (UI.tab === "learn") renderPath(v, opts);
    else if (UI.tab === "practice") renderPlay(v);
    else if (UI.tab === "vocab") renderVocab(v);
    else renderProfile(v);
  } catch (e) {
    reportError(e);
    v.innerHTML = '<div class="empty-msg">Impossible d\'afficher cette page.</div>';
  }
  if (!opts || !opts.keepScroll) {
    if (UI.tab !== "learn") window.scrollTo(0, 0);
  }
}

/* ------------------------------ toast ------------------------------ */
var toastTimer = null;
function toast(msg, ms) {
  var old = $(".toast"); if (old) old.remove();
  var t = el('<div class="toast" role="status"></div>');
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { if (t.parentNode) t.remove(); }, ms || 2600);
}

/* --------------------------- sheets & dialogs --------------------------- */
/* openSheet(html, {center, onClose}) → returns {root, close} */
var sheetStack = [];
function openSheet(html, opts) {
  opts = opts || {};
  var ov = el('<div class="overlay' + (opts.center ? " center" : "") + '"><div class="sheet" role="dialog" aria-modal="true"></div></div>');
  var sh = ov.firstChild;
  sh.innerHTML = html;
  var api = {
    root: sh,
    close: function () {
      if (!ov.parentNode) return;
      ov.remove();
      sheetStack = sheetStack.filter(function (x) { return x !== api; });
      if (opts.onClose) opts.onClose();
    }
  };
  ov.addEventListener("click", function (e) {
    if (e.target === ov && !opts.modal) api.close();
    var b = e.target.closest("[data-close]");
    if (b && sh.contains(b)) api.close();
  });
  $("#layer").appendChild(ov);
  sheetStack.push(api);
  var f = sh.querySelector("[autofocus]"); if (f) { try { f.focus(); } catch (x) {} }
  return api;
}
/* In-page confirm: confirmBox({title, text, ok, cancel, danger, emoji}) → Promise<boolean> */
function confirmBox(o) {
  return new Promise(function (resolve) {
    var done = false;
    var s = openSheet(
      (o.emoji ? '<div class="big-emoji">' + o.emoji + "</div>" : "") +
      '<h3 class="center">' + esc(o.title) + "</h3>" + (o.text ? '<p class="center muted">' + esc(o.text) + "</p>" : "") +
      '<div class="btns"><button class="btn ' + (o.danger ? "red" : "") + '" data-yes>' + esc(o.ok || "OK") + "</button>" +
      '<button class="btn ghost" data-no>' + esc(o.cancel || "Annuler") + "</button></div>",
      { center: true, onClose: function () { if (!done) { done = true; resolve(false); } } }
    );
    s.root.querySelector("[data-yes]").addEventListener("click", function () { done = true; s.close(); resolve(true); });
    s.root.querySelector("[data-no]").addEventListener("click", function () { done = true; s.close(); resolve(false); });
  });
}

function showHeartsSheet() {
  refillHearts();
  var full = state.hearts >= HEART_MAX;
  var hearts = "";
  for (var i = 0; i < HEART_MAX; i++) hearts += '<span style="font-size:34px;' + (i < state.hearts ? "" : "filter:grayscale(1);opacity:.3") + '">❤️</span>';
  var s = openSheet(
    '<h3 class="center">Cœurs</h3><div class="center" style="margin:6px 0 10px">' + hearts + "</div>" +
    '<p class="center muted">' + (full ? "Tu as tous tes cœurs. Chaque erreur en leçon coûte un cœur." :
      "Prochain cœur dans <b>" + Math.ceil(nextHeartIn() / 60000) + " min</b>. Un cœur revient toutes les 30 minutes.") + "</p>" +
    '<div class="btns">' + (full ? "" : '<button class="btn blue" data-practice>🏋️ Pratiquer pour regagner des cœurs</button>') +
    '<button class="btn ghost" data-close>Fermer</button></div>'
  );
  var p = s.root.querySelector("[data-practice]");
  if (p) p.addEventListener("click", function () { s.close(); startPractice(); });
}
function showStreakSheet() {
  var st = currentStreak();
  var active = state.lastDay === dayKey();
  openSheet(
    '<div class="big-emoji">🔥</div><h3 class="center">' + st + " jour" + (st > 1 ? "s" : "") + " d'affilée</h3>" +
    '<p class="center muted">' + (active ? "Bravo, ta série est assurée pour aujourd'hui !" :
      "Termine une leçon aujourd'hui pour " + (st ? "prolonger" : "démarrer") + " ta série.") +
    "<br>Record : <b>" + state.bestStreak + "</b> jour" + (state.bestStreak > 1 ? "s" : "") + ".</p>" +
    '<div class="btns"><button class="btn ghost" data-close>OK</button></div>'
  );
}
function showGoalSheet() {
  var goals = [[10, "Détente"], [20, "Normal"], [30, "Sérieux"], [50, "Intense"]];
  var s = openSheet(
    '<h3 class="center">Objectif du jour</h3><p class="center muted">Aujourd\'hui : <b>' + todayXp() + " / " + state.settings.goal + " XP</b></p>" +
    '<div class="goal-opts">' + goals.map(function (g) {
      return '<button class="choice' + (state.settings.goal === g[0] ? " sel" : "") + '" data-goal="' + g[0] + '"><span style="flex:1">' + g[1] + "</span><b>" + g[0] + " XP / jour</b></button>";
    }).join("") + "</div>" + '<div class="btns"><button class="btn ghost" data-close>Fermer</button></div>'
  );
  $$("[data-goal]", s.root).forEach(function (b) {
    b.addEventListener("click", function () { state.settings.goal = +b.getAttribute("data-goal"); save(); s.close(); renderTopbar(); if (UI.tab === "profile") renderView({ keepScroll: true }); });
  });
}
function showCourseSheet() {
  var done = COURSE.lessons.filter(isDone).length;
  openSheet(
    '<div class="big-emoji">🇩🇪</div><h3 class="center">Allemand · de zéro à B1</h3><p class="center muted">' +
    done + " / " + COURSE.lessons.length + " leçons terminées · " + COURSE.units.length + " unités</p><p class=\"center\"><b>" + esc(endEstimate()) + "</b></p>" +
    COURSE.sections.map(function (s) {
      var n = 0, t = 0; s.units.forEach(function (u) { u.lessons.forEach(function (l) { t++; if (isDone(l)) n++; }); });
      return '<div class="setting"><div class="lbl"><b>' + esc(s.title) + "</b><span>" + s.units.length + " unités</span></div><b>" + Math.round(100 * n / Math.max(1, t)) + "%</b></div>";
    }).join("") +
    (COURSE.failed.length ? '<p class="muted" style="font-size:14px">Unités pas encore disponibles : ' + COURSE.failed.length + "</p>" : "") +
    '<div class="btns"><button class="btn ghost" data-close>Fermer</button></div>'
  );
}

/* ------------------------------ guide ------------------------------ */
function openPage(title, bodyHtml, color) {
  var pg = el('<div class="page" role="dialog" aria-modal="true"><div class="page-head"><div class="in">' +
    '<button class="iconbtn" data-back aria-label="Retour">' + I.back + "</button><h2></h2></div></div>" +
    '<div class="page-body"></div></div>');
  pg.querySelector("h2").textContent = title;
  pg.querySelector(".page-body").innerHTML = bodyHtml;
  if (color) pg.style.setProperty("--uc", color);
  pg.querySelector("[data-back]").addEventListener("click", function () { pg.remove(); });
  $("#layer").appendChild(pg);
  return pg;
}
function openGuide(unit) {
  var g = unit.guide && Array.isArray(unit.guide.sections) ? unit.guide.sections : [];
  var html = '<p class="muted" style="margin-top:0;font-weight:700">' + esc(unit.description) + "</p>";
  if (!g.length) html += '<div class="empty-msg">Pas encore de guide pour cette unité.</div>';
  g.forEach(function (sec) {
    html += '<section class="guide-sec"><h3>' + esc(sec.heading || "") + '</h3><div class="body">' + rich(sec.body || "") + "</div>";
    if (Array.isArray(sec.examples) && sec.examples.length) {
      html += '<div class="ex-list">' + sec.examples.map(function (x) {
        return '<button class="ex-item" data-say="' + esc(x.de) + '"><span class="spk" aria-hidden="true">' + I.speaker + '</span><span><span class="de">' +
          esc(x.de) + '</span><br><span class="en">' + esc(x.en || "") + "</span></span></button>";
      }).join("") + "</div>";
    }
    html += "</section>";
  });
  if (unit.vocab.length) {
    html += '<section class="guide-sec"><h3>Mots de l\'unité</h3><div class="vlist">' + unit.vocab.map(vocabRowHtml).join("") + "</div></section>";
  }
  openPage(unit.title, html, unitColor(unit));
}

/* ------------------------------ path ------------------------------ */
var ZIG = [0, 1, 2, 1, 0, -1, -2, -1];
function nodeIcon(l) { return l.kind === "story" ? I.book : l.kind === "review" ? I.trophy : l.kind === "drill" ? I[MODES[l.mode].ic] : I.star; }
/* each unit has its own colour, so the path keeps changing as you climb */
var UNIT_COLORS = ["#e2572b", "#0d86c9", "#8f4ad1", "#d63f72", "#0f9169", "#b87400"];
function unitColor(u) { return UNIT_COLORS[u.index % UNIT_COLORS.length]; }
function renderPath(v, opts) {
  if (!COURSE.units.length) {
    v.innerHTML = '<div class="empty-msg"><div style="font-size:56px">📦</div>Aucune unité n\'a pu être chargée pour le moment.<br>Réessaie un peu plus tard.</div>';
    return;
  }
  var cur = currentLesson();
  var curUnitIdx = cur ? cur.unit.index : COURSE.units.length;
  var h = "";
  PATH = null; PATH = { max: maxDoneIndex(), cur: cur };
  var step = Math.min(44, Math.max(30, (Math.min(window.innerWidth, 560) - 120) / 5));
  COURSE.sections.forEach(function (sec) {
    h += '<div class="section-head">' + esc(sec.title) + "</div>";
    sec.units.forEach(function (u) {
      var locked = u.index > curUnitIdx && !unitComplete(u);
      var unitNo = sec.units.indexOf(u) + 1;
      var isCur = cur && cur.unit === u, openU = UI.open[u.id] === undefined ? isCur : UI.open[u.id];
      var nDone = u.lessons.filter(isDone).length;
      if (isCur) h += planHtml();
      h += '<div class="unit-banner' + (locked ? " locked" : "") + (openU ? "" : " mini") + '" role="button" tabindex="0" aria-expanded="' + openU + '" data-unit="' + esc(u.id) + '" style="--uc:' + unitColor(u) + '" id="u-' + esc(u.id) + '">' +
        '<div class="txt"><div class="k">' + esc(sec.cefr || sec.id.toUpperCase()) + " · Unité " + unitNo + (locked ? "" : " · " + nDone + "/" + u.lessons.length) + "</div><h3>" + esc(u.title) + "</h3><p>" + esc(u.description) + "</p></div>" +
        '<button class="gbtn" data-guide="' + esc(u.id) + '" aria-label="Guide de l\'unité">' + I.guide + "<span>Guide</span></button></div>";
      if (!openU) return;
      if (locked) h += '<button class="skipbtn" data-skip="' + esc(u.id) + '">🔑 Tester pour sauter ici</button>';
      h += '<div class="path">';
      var mid = Math.floor(u.lessons.length / 2), chestAt = Math.max(2, Math.round(u.lessons.length * 0.6));
      var decoEmoji = (u.vocab.filter(function (w) { return w.emoji; })[0] || {}).emoji || "⭐";
      u.lessons.forEach(function (l, i) {
        var st = lessonState(l);
        var off = ZIG[(i + u.index * 2) % ZIG.length] * step;
        if (i === chestAt) {
          var cs = state.chest[u.id] ? "taken" : isDone(u.lessons[i - 1]) ? "ready" : "shut";
          h += '<div class="node-wrap chestrow"><button class="chest ' + cs + '" data-chest="' + esc(u.id) + '" aria-label="Coffre (' + (cs === "ready" ? "à ouvrir" : cs === "taken" ? "déjà ouvert" : "fermé") + ')">' + chestSvg() + "</button></div>";
        }
        h += '<div class="node-wrap' + (st === "current" && i > 0 ? " cur" : "") + (l.mastery ? " bossrow" : "") + '" style="--i:' + i + '">' +
          '<button class="node ' + st + '" data-lesson="' + esc(l.id) + '" style="left:' + off.toFixed(0) + 'px;--sc:' + unitColor(u) + '" aria-label="' + esc(l.title || "Leçon") + " (" + st + ')">' +
          (st === "current" ? '<span class="bubble">' + (l.pos === 0 && !state.stats.lessons ? "Commencer" : "Commencer") + "</span>" : "") +
          (st === "locked" ? (l.kind === "lesson" ? I.lock : nodeIcon(l)) : nodeIcon(l)) +
          (st === "done" ? '<span class="chk">' + I.check + "</span>" : "") + "</button>";
        if (st === "current") {
          h += '<span class="pathcat" style="left:calc(50% + ' + (off > 0 ? off - 128 : off + 48).toFixed(0) + 'px)">' + catSvg("idle") + "</span>";
        } else if (i === mid && !(cur && cur.unit === u && Math.abs(cur.pos - i) < 2)) {
          var side = off >= 0 ? -1 : 1;
          var dx = side * Math.min(125, step * 2 + 45);
          h += '<span class="deco' + (locked ? " locked" : "") + '" style="left:calc(50% + ' + dx.toFixed(0) + 'px - 27px);top:10px" aria-hidden="true">' + esc(decoEmoji) + "</span>";
        }
        h += "</div>";
      });
      h += "</div>";
    });
  });
  if (!cur) h += '<div class="empty-msg"><div style="font-size:56px">🏆</div>Tu as terminé tout le cours disponible. Félicitations !</div>';
  if (COURSE.failed.length) h += '<p class="foot-note">' + COURSE.failed.length + " unité(s) pas encore disponible(s).</p>";
  v.innerHTML = h;
  PATH = null;

  /* floating "back to current" button */
  if (cur) {
    var jb = el('<button class="jumpbtn hidden" aria-label="Aller à la leçon actuelle">' + I.down + "</button>");
    document.body.appendChild(jb);
    jb.addEventListener("click", function () { scrollToCurrent(true); });
    var node = v.querySelector(".node.current");
    if (node && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (!document.body.contains(jb)) { io.disconnect(); return; }
          jb.classList.toggle("hidden", en.isIntersecting);
          if (!en.isIntersecting) jb.innerHTML = en.boundingClientRect.top < 0 ? I.up : I.down;
        });
      });
      io.observe(node);
    }
  }
  if (!opts || !opts.keepScroll) setTimeout(function () {
    scrollToCurrent(false);
    if (UI.celebrate) { UI.celebrate = false; setTimeout(function () { var n = $("#view .node.current"); if (n) { n.classList.add("fresh"); FX.at(n, 26, { v: 360 }); } }, 250); }
  }, 30);
}
function scrollToCurrent(smooth) {
  var n = $("#view .node.current");
  if (!n) return;
  var r = n.getBoundingClientRect();
  var y = window.scrollY + r.top - window.innerHeight * 0.45;
  try { window.scrollTo({ top: Math.max(0, y), behavior: smooth && !reducedMotion() ? "smooth" : "auto" }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
}
function onNodeTap(lessonId) {
  var l = COURSE.lessonById[lessonId]; if (!l) return;
  var st = lessonState(l);
  var u = l.unit;
  var kindLabel = l.kind === "story" ? "Histoire" : l.kind === "review" ? "Révision" : l.kind === "drill" ? MODES[l.mode].t : "Leçon";
  var head = '<div class="center" style="color:' + unitColor(u) + ';font-weight:900;font-size:13px;text-transform:uppercase;letter-spacing:.8px">' +
    esc(u.title) + "</div><h3 class=\"center\">" + esc(l.title || kindLabel) + '</h3><p class="center muted">' + kindLabel + " " + (l.pos + 1) + " sur " + u.lessons.length +
    (l.exercises.length ? " · " + l.exercises.length + " exercices" : "") + "</p>" +
    '<p class="center muted" style="margin-top:0">' + (l.kind === "drill" ? esc(MODES[l.mode].d) :
      l.newWords && l.newWords.length ? "Nouveaux mots : " + esc(l.newWords.map(function (w) { return w.de; }).join(", ")) : l.kind === "story" ? "Lis, écoute, puis réponds aux questions." : "") + "</p>";
  var btns = "";
  if (st === "current" || st === "open") btns = '<button class="btn" data-start>Commencer · +' + xpBase(l) + " XP</button>";
  else if (st === "done" || st === "passed") btns = '<button class="btn gold" data-start>' + (st === "done" ? "Revoir" : "Faire") + " · +" + xpBase(l) + " XP</button>";
  else btns = '<p class="center muted" style="margin:0">🔒 Termine les leçons précédentes pour débloquer celle-ci.</p>' +
    (u.index > (currentLesson() ? currentLesson().unit.index : 0) ? '<div class="btns"><button class="btn ghost" data-skipu>🔑 Tester pour sauter ici</button></div>' : "");
  var s = openSheet(head + '<div class="btns">' + btns + '<button class="btn ghost" data-guide2>📖 Guide de l\'unité</button></div>');
  var b = s.root.querySelector("[data-start]");
  if (b) b.addEventListener("click", function () { s.close(); startLesson(l); });
  var g = s.root.querySelector("[data-guide2]");
  if (g) g.addEventListener("click", function () { s.close(); openGuide(u); });
  var k = s.root.querySelector("[data-skipu]");
  if (k) k.addEventListener("click", function () { s.close(); offerSkipTest(u); });
}
function xpBase(l) { return l.kind === "story" ? 15 : 10; }
