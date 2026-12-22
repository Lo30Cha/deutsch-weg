
/* ------------------------------ practice ------------------------------ */
function practicePool() {
  var learned = learnedVocab();
  if (learned.length < 4) {
    /* not much learned yet: borrow from the current unit (or the first one) */
    var cur = currentLesson(); var u = cur ? cur.unit : COURSE.units[0];
    var have = {}; learned.forEach(function (x) { have[x.w.de] = 1; });
    if (u) u.vocab.forEach(function (w) { if (!have[w.de]) learned.push({ w: w, unit: u, borrowed: true }); });
  }
  return learned;
}
function genVocabExercises(pool, n) {
  /* weakest words first */
  var scored = pool.map(function (x) { return { x: x, s: wordEff(state.words[x.w.de]) + Math.random() * 0.9 }; });
  scored.sort(function (a, b) { return a.s - b.s; });
  var weak = scored.map(function (o) { return o.x; });
  var focus = weak.slice(0, Math.max(6, Math.min(10, weak.length)));
  var out = [];
  var allW = pool.map(function (x) { return x.w; });
  function distract(w, k, field) {
    return pickN(allW.filter(function (o) { return o.de !== w.de && o[field] && o[field] !== w[field]; }), k);
  }
  if (focus.length >= 4) {
    var mp = pickN(focus, Math.min(5, focus.length));
    out.push({ ex: { type: "match", pairs: mp.map(function (x) { return [x.w.de, x.w.en || x.w.fr]; }), _words: mp.map(function (x) { return x.w.de; }) }, unit: mp[0].unit });
  }
  var gens = ["pick", "mc", "type", "listen", "mc", "type", "listen", "pick"];
  var gi = 0;
  focus.forEach(function (x) {
    if (out.length >= n) return;
    var w = x.w, ex = null, tries = 0;
    while (!ex && tries < gens.length) {
      var kind = gens[(gi++) % gens.length]; tries++;
      if (kind === "pick" && w.emoji) {
        var ds = distract(w, 3, "emoji");
        if (ds.length >= 2) {
          var ch = shuffle([w].concat(ds));
          ex = { type: "pick", prompt: "Quelle image correspond à „" + w.de + "“ ?", choices: ch.map(function (o) { return { emoji: o.emoji, label: o.de }; }), answer: ch.indexOf(w) };
        }
      } else if (kind === "mc" && w.en) {
        var d2 = distract(w, 3, "en");
        if (d2.length >= 2) {
          var c2 = shuffle([w].concat(d2));
          ex = { type: "mc", prompt: "Que veut dire „" + w.de + "“ ?", speak: w.de, choices: c2.map(function (o) { return o.en; }), answer: c2.indexOf(w) };
        }
      } else if (kind === "type" && w.en) {
        ex = { type: "type", from: "en", text: w.en, answer: w.de, note: (w.fr ? "🇫🇷 " + w.fr : "") + (w.pl ? " · pluriel : " + w.pl : "") || undefined };
      } else if (kind === "listen") {
        ex = { type: "listen", audio: w.de, answer: w.de, mode: "type", en: w.en || w.fr };
      }
    }
    if (ex) { ex._words = [w.de]; out.push({ ex: ex, unit: x.unit }); }
  });
  return out;
}
function startPractice(opts) {
  opts = opts || {};
  if (!COURSE.units.length) { toast("Aucun contenu chargé."); return; }
  var items = [];
  if (!opts.wordsOnly) {
    /* missed exercises from earlier lessons */
    var keys = Object.keys(state.missed).filter(function (k) {
      var l = COURSE.lessonById[k.split("#")[0]];
      return l && (state.done[l.id] || state.skipped[l.unit.id]) && l.exercises[+k.split("#")[1]];
    });
    keys.sort(function (a, b) { return state.missed[b] - state.missed[a] + (Math.random() - 0.5); });
    keys.slice(0, 4).forEach(function (k) {
      var l = COURSE.lessonById[k.split("#")[0]];
      items.push({ ex: l.exercises[+k.split("#")[1]], unit: l.unit, key: k, fromMissed: true });
    });
    /* random exercises from completed lessons (non-story) */
    var doneL = COURSE.lessons.filter(function (l) { return state.done[l.id] && l.kind !== "story" && l.exercises.length; });
    if (doneL.length && items.length < 4) {
      for (var t = 0; t < 3; t++) {
        var l = doneL[Math.floor(Math.random() * doneL.length)];
        var i = Math.floor(Math.random() * l.exercises.length);
        var key = l.id + "#" + i;
        if (!items.some(function (x) { return x.key === key; })) items.push({ ex: l.exercises[i], unit: l.unit, key: key });
      }
    }
  }
  var gen = genVocabExercises(practicePool(), 12 - items.length);
  gen.forEach(function (g, i) { g.key = "gen" + i; });
  items = items.concat(gen);
  if (!items.length) { toast("Termine une leçon pour débloquer la pratique."); return; }
  var first = items[0] && items[0].ex.type === "match" ? [items.shift()] : [];
  items = first.concat(shuffle(items)).slice(0, 12);
  runSession({ kind: "practice", items: items, useHearts: false, requeue: true });
}
function startLessonPractice(onlyWeak) { startPractice({ wordsOnly: !!onlyWeak }); }

/* ---- skip-ahead test ---- */
function offerSkipTest(target) {
  var s = openSheet(
    '<div class="big-emoji">🔑</div><h3 class="center">Sauter jusqu\'à « ' + esc(target.title) + " » ?</h3>" +
    '<p class="center muted">12 questions sur les unités précédentes. Réussis-en au moins 80 % pour débloquer cette unité directement. Pas de cœurs perdus.</p>' +
    '<div class="btns"><button class="btn" data-go>Commencer le test</button><button class="btn ghost" data-close>Annuler</button></div>'
  );
  s.root.querySelector("[data-go]").addEventListener("click", function () { s.close(); startSkipTest(target); });
}
function startSkipTest(target) {
  var cur = currentLesson();
  var fromIdx = cur ? cur.unit.index : 0;
  var units = COURSE.units.filter(function (u) { return u.index >= fromIdx && u.index < target.index; });
  if (!units.length) units = COURSE.units.filter(function (u) { return u.index < target.index; });
  var pool = [];
  units.forEach(function (u, ui) {
    u.lessons.forEach(function (l) {
      if (l.kind === "story") return;
      l.exercises.forEach(function (ex, i) {
        if (ex.type === "truefalse") return;
        pool.push({ ex: ex, unit: u, key: "t:" + l.id + "#" + i, w: 1 + ui / Math.max(1, units.length) });
      });
    });
  });
  if (!pool.length) { toast("Pas assez d'exercices pour ce test."); return; }
  /* favour later units a bit, keep variety */
  pool.forEach(function (p) { p.r = Math.random() * p.w; });
  pool.sort(function (a, b) { return b.r - a.r; });
  var items = [], perUnit = {};
  var cap = Math.max(2, Math.ceil(12 / units.length) + 1);
  pool.forEach(function (p) { if (items.length < 12 && (perUnit[p.unit.id] || 0) < cap) { items.push(p); perUnit[p.unit.id] = (perUnit[p.unit.id] || 0) + 1; } });
  pool.forEach(function (p) { if (items.length < 12 && items.indexOf(p) === -1) items.push(p); });
  runSession({ kind: "test", target: target, items: shuffle(items), useHearts: false, requeue: false });
}

function renderPractice(v) {
  var learned = learnedVocab();
  var weak = learned.filter(function (x) { return wordEff(state.words[x.w.de]) <= 1; }).length;
  var missed = Object.keys(state.missed).length;
  refillHearts();
  v.innerHTML =
    '<h2 class="title">Pratique</h2>' +
    '<div class="hero"><h3>🏋️ Entraînement intelligent</h3><p>Révise tes mots les plus faibles et tes erreurs passées. Une séance recharge tous tes cœurs ' +
    (state.hearts < HEART_MAX ? "(" + state.hearts + "/5 ❤️)" : "❤️") + ".</p>" +
    '<button class="btn" data-pr="smart">Commencer · +10 XP</button></div>' +
    '<div class="tiles">' +
    '<button class="tile" data-pr="words"><span class="e">🧠</span><b>Mots faibles</b><span>' + weak + " mot" + (weak > 1 ? "s" : "") + " à renforcer</span></button>" +
    '<button class="tile" data-pr="mistakes"' + (missed ? "" : " disabled") + '><span class="e">🔁</span><b>Mes erreurs</b><span>' + missed + " exercice" + (missed > 1 ? "s" : "") + " ratés</span></button>" +
    '<button class="tile" data-pr="listen"><span class="e">🎧</span><b>Écoute</b><span>Entends et écris</span></button>' +
    '<button class="tile" data-pr="stories"><span class="e">📖</span><b>Histoires</b><span>' + COURSE.lessons.filter(function (l) { return l.kind === "story" && isDone(l); }).length + " à relire</span></button>" +
    "</div>" +
    '<p class="foot-note">Les mots appris : ' + learned.length + ". Ils s'affaiblissent avec le temps — pratique un peu chaque jour !</p>";
  $$("[data-pr]", v).forEach(function (b) {
    b.addEventListener("click", safe(function () {
      var k = b.getAttribute("data-pr");
      if (k === "smart") startPractice();
      else if (k === "words") startPractice({ wordsOnly: true });
      else if (k === "mistakes") startMistakes();
      else if (k === "listen") startListening();
      else if (k === "stories") showStoriesList();
    }));
  });
}
function startMistakes() {
  var keys = Object.keys(state.missed).filter(function (k) { var l = COURSE.lessonById[k.split("#")[0]]; return l && l.exercises[+k.split("#")[1]]; });
  if (!keys.length) { toast("Aucune erreur à revoir. Bravo !"); return; }
  var items = shuffle(keys).slice(0, 12).map(function (k) {
    var l = COURSE.lessonById[k.split("#")[0]];
    return { ex: l.exercises[+k.split("#")[1]], unit: l.unit, key: k, fromMissed: true };
  });
  runSession({ kind: "practice", items: items, useHearts: false, requeue: true });
}
function startListening() {
  var pool = practicePool();
  var items = pickN(pool, 8).map(function (x, i) { return { ex: { type: "listen", audio: x.w.de, answer: x.w.de, mode: "type", en: x.w.en, _words: [x.w.de] }, unit: x.unit, key: "gl" + i }; });
  COURSE.lessons.filter(function (l) { return state.done[l.id]; }).forEach(function (l) {
    l.exercises.forEach(function (ex, i) { if (ex.type === "listen") items.push({ ex: ex, unit: l.unit, key: l.id + "#" + i }); });
  });
  items = shuffle(items).slice(0, 10);
  if (!items.length) { toast("Pas encore de mots à écouter."); return; }
  runSession({ kind: "practice", items: items, useHearts: false, requeue: true });
}
function showStoriesList() {
  var st = COURSE.lessons.filter(function (l) { return l.kind === "story" && isDone(l); });
  if (!st.length) { toast("Termine une histoire sur le chemin pour la relire ici."); return; }
  var s = openSheet('<h3 class="center">Histoires</h3><div class="goal-opts" style="margin-top:12px">' + st.map(function (l) {
    return '<button class="choice" data-st="' + esc(l.id) + '"><span class="num">📖</span><span style="flex:1">' + esc((l.story && l.story.title) || l.title) + '<br><small class="muted">' + esc(l.unit.title) + "</small></span></button>";
  }).join("") + '</div><div class="btns"><button class="btn ghost" data-close>Fermer</button></div>');
  $$("[data-st]", s.root).forEach(function (b) { b.addEventListener("click", function () { s.close(); startLesson(COURSE.lessonById[b.getAttribute("data-st")]); }); });
}

/* ------------------------------ vocabulary ------------------------------ */
function barsHtml(n) {
  var h = '<span class="bars" aria-label="Force ' + n + ' sur 4">';
  for (var i = 1; i <= 4; i++) h += "<i" + (i <= n ? ' class="on"' : "") + "></i>";
  return h + "</span>";
}
function vocabRowHtml(w) {
  var rec = state.words[w.de];
  return '<div class="vrow"><span class="em" aria-hidden="true">' + esc(w.emoji || "•") + '</span><div class="main">' +
    '<div class="de">' + sayHtml(w.de) + (w.pl ? ' <span class="pl">· ' + esc(w.pl) + "</span>" : "") + "</div>" +
    '<div class="tr">' + esc(w.en || "") + (w.fr ? ' <span class="muted">· 🇫🇷 ' + esc(w.fr) + "</span>" : "") + "</div>" +
    (w.ipa ? '<div class="ipa">[' + esc(w.ipa) + "]</div>" : "") + "</div>" +
    (rec ? barsHtml(wordEff(rec)) : "") +
    '<button class="spk" data-say="' + esc(w.de) + '" aria-label="Écouter ' + esc(w.de) + '">' + I.speaker + "</button></div>";
}
function renderVocab(v) {
  var learned = learnedVocab();
  v.innerHTML = '<h2 class="title">Vocabulaire <span class="muted" style="font-size:17px">· ' + learned.length + " mots</span></h2>" +
    '<input class="search" type="search" placeholder="Rechercher un mot…" aria-label="Rechercher un mot" enterkeyhint="search">' +
    (learned.length ? '<div class="row2" style="margin-top:12px"><button class="btn blue small" data-pw>🧠 Pratiquer mes mots</button></div>' : "") +
    '<div class="vlist" id="vlist"></div>';
  var inp = v.querySelector(".search");
  inp.value = UI.vocabQuery;
  var list = v.querySelector("#vlist");
  function draw() {
    var q = norm(UI.vocabQuery);
    if (!learned.length) {
      list.innerHTML = '<div class="empty-msg"><div style="font-size:48px">📚</div>Les mots apparaissent ici au fil de tes leçons.</div>';
      return;
    }
    var h = "", lastU = null, count = 0;
    learned.forEach(function (x) {
      var w = x.w;
      if (q && (" " + norm(w.de + " " + (w.en || "") + " " + (w.fr || "") + " " + (w.pl || ""))).indexOf(q) === -1) return;
      if (x.unit !== lastU) { h += '<div class="vgroup">' + esc(x.unit.title) + "</div>"; lastU = x.unit; }
      h += vocabRowHtml(w); count++;
    });
    list.innerHTML = count ? h : '<div class="empty-msg">Aucun mot trouvé.</div>';
  }
  inp.addEventListener("input", function () { UI.vocabQuery = inp.value; draw(); });
  var pw = v.querySelector("[data-pw]");
  if (pw) pw.addEventListener("click", function () { startPractice({ wordsOnly: true }); });
  draw();
}

/* ------------------------------ badges ------------------------------ */
var BADGES = [
  { id: "first", e: "🐣", t: "Premiers pas", d: "Termine ta 1re leçon", f: function () { return state.stats.lessons >= 1; } },
  { id: "l10", e: "📘", t: "Studieux", d: "10 leçons", f: function () { return state.stats.lessons >= 10; } },
  { id: "l50", e: "📚", t: "Rat de bibliothèque", d: "50 leçons", f: function () { return state.stats.lessons >= 50; } },
  { id: "l150", e: "🎓", t: "Érudit", d: "150 leçons", f: function () { return state.stats.lessons >= 150; } },
  { id: "perfect", e: "💎", t: "Sans faute", d: "Une leçon parfaite", f: function () { return state.stats.perfect >= 1; } },
  { id: "perfect10", e: "👑", t: "Perfectionniste", d: "10 leçons parfaites", f: function () { return state.stats.perfect >= 10; } },
  { id: "s3", e: "🔥", t: "En feu", d: "Série de 3 jours", f: function () { return state.bestStreak >= 3; } },
  { id: "s7", e: "🌋", t: "Une semaine", d: "Série de 7 jours", f: function () { return state.bestStreak >= 7; } },
  { id: "s30", e: "☄️", t: "Inarrêtable", d: "Série de 30 jours", f: function () { return state.bestStreak >= 30; } },
  { id: "xp100", e: "⚡", t: "100 XP", d: "Gagne 100 XP", f: function () { return state.xp >= 100; } },
  { id: "xp1000", e: "🌩️", t: "1 000 XP", d: "Gagne 1 000 XP", f: function () { return state.xp >= 1000; } },
  { id: "xp5000", e: "🚀", t: "5 000 XP", d: "Gagne 5 000 XP", f: function () { return state.xp >= 5000; } },
  { id: "w50", e: "🧠", t: "50 mots", d: "Apprends 50 mots", f: function () { return Object.keys(state.words).length >= 50; } },
  { id: "w300", e: "🗣️", t: "300 mots", d: "Apprends 300 mots", f: function () { return Object.keys(state.words).length >= 300; } },
  { id: "story", e: "📖", t: "Conteur", d: "Termine une histoire", f: function () { return state.stats.stories >= 1; } },
  { id: "practice", e: "🏋️", t: "Athlète", d: "10 séances de pratique", f: function () { return state.stats.practice >= 10; } },
  { id: "a1", e: "🥉", t: "A1 validé", d: "Termine la section A1", f: function () { return sectionDone("a1"); } },
  { id: "a2", e: "🥈", t: "A2 validé", d: "Termine la section A2", f: function () { return sectionDone("a2"); } },
  { id: "b1", e: "🥇", t: "B1 validé", d: "Termine la section B1", f: function () { return sectionDone("b1"); } }
];
function sectionDone(id) {
  var s = COURSE.sections.filter(function (x) { return x.id === id; })[0];
  return !!s && s.units.every(unitComplete);
}
function checkBadges() {
  var out = [];
  BADGES.forEach(function (b) {
    try { if (!state.badges[b.id] && b.f()) { state.badges[b.id] = Date.now(); out.push(b); } } catch (e) {}
  });
  if (out.length) save();
  return out;
}

/* ------------------------------ profile ------------------------------ */
var DOW = ["D", "L", "M", "M", "J", "V", "S"];
function renderProfile(v) {
  var st = currentStreak();
  var words = Object.keys(state.words).length;
  var doneL = COURSE.lessons.filter(function (l) { return state.done[l.id]; }).length;
  var h = '<h2 class="title">Profil</h2>';
  h += '<div class="statgrid">' +
    '<div class="sbox"><span class="e">🔥</span><div><b>' + st + "</b><span>Série (record " + state.bestStreak + ")</span></div></div>" +
    '<div class="sbox"><span class="e">⚡</span><div><b>' + state.xp + "</b><span>XP au total</span></div></div>" +
    '<div class="sbox"><span class="e">✅</span><div><b>' + doneL + "</b><span>Leçons terminées</span></div></div>" +
    '<div class="sbox"><span class="e">🧠</span><div><b>' + words + "</b><span>Mots appris</span></div></div></div>";
  /* XP chart last 7 days */
  var today = new Date(), days = [], max = state.settings.goal;
  for (var i = 6; i >= 0; i--) { var d = addDays(today, -i); var k = dayKey(d); var x = state.days[k] || 0; max = Math.max(max, x); days.push({ d: d, x: x, today: i === 0 }); }
  h += '<div class="ptitle">XP des 7 derniers jours</div><div class="card"><div class="chart">' + days.map(function (o) {
    return '<div class="c' + (o.today ? " today" : "") + '"><span class="v">' + (o.x || "") + '</span><i style="height:' + Math.max(3, Math.round(100 * o.x / max)) + '%"></i><span class="d">' + DOW[o.d.getDay()] + "</span></div>";
  }).join("") + '</div><p class="muted" style="margin:8px 0 0;font-size:14px;text-align:center">Objectif : ' + state.settings.goal + " XP / jour</p></div>";
  /* streak calendar: current month */
  var first = new Date(today.getFullYear(), today.getMonth(), 1);
  var nDays = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  var offset = (first.getDay() + 6) % 7;
  var months = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  h += '<div class="ptitle">Calendrier · ' + months[today.getMonth()] + " " + today.getFullYear() + '</div><div class="card"><div class="cal">' +
    ["L", "M", "M", "J", "V", "S", "D"].map(function (x) { return '<div class="h">' + x + "</div>"; }).join("");
  for (var o = 0; o < offset; o++) h += '<div class="d out"></div>';
  for (var dd = 1; dd <= nDays; dd++) {
    var key = dayKey(new Date(today.getFullYear(), today.getMonth(), dd));
    h += '<div class="d' + (state.days[key] ? " on" : "") + (dd === today.getDate() ? " today" : "") + '">' + dd + "</div>";
  }
  h += "</div></div>";
  /* badges */
  var got = BADGES.filter(function (b) { return state.badges[b.id]; }).length;
  h += '<div class="ptitle">Badges · ' + got + "/" + BADGES.length + '</div><div class="badges">' + BADGES.map(function (b) {
    return '<div class="badge' + (state.badges[b.id] ? "" : " off") + '"><div class="e">' + b.e + "</div><b>" + esc(b.t) + "</b><span>" + esc(b.d) + "</span></div>";
  }).join("") + "</div>";
  /* settings */
  var S_ = state.settings;
  h += '<div class="ptitle">Réglages</div><div class="card" style="padding-top:4px;padding-bottom:4px">' +
    '<div class="setting col"><div class="lbl"><b>Objectif quotidien</b><span>XP à gagner chaque jour</span></div><div class="seg" style="align-self:flex-start">' +
    [10, 20, 30, 50].map(function (g) { return '<button data-set-goal="' + g + '" class="' + (S_.goal === g ? "on" : "") + '">' + g + "</button>"; }).join("") + "</div></div>" +
    '<div class="setting"><div class="lbl"><b>Effets sonores</b><span>Bips de réussite / erreur</span></div><button class="sw' + (S_.sfx ? " on" : "") + '" data-tog="sfx" role="switch" aria-checked="' + S_.sfx + '" aria-label="Effets sonores"></button></div>' +
    '<div class="setting"><div class="lbl"><b>Lecture auto</b><span>Lire l\'allemand automatiquement</span></div><button class="sw' + (S_.autoplay ? " on" : "") + '" data-tog="autoplay" role="switch" aria-checked="' + S_.autoplay + '" aria-label="Lecture automatique"></button></div>' +
    '<div class="setting col"><div class="lbl"><b>Vitesse de la voix</b><span>' + (TTS.voice ? "Voix : " + esc(TTS.voice.name) : TTS.ok ? "Aucune voix allemande trouvée (voix par défaut)" : "Synthèse vocale indisponible") + '</span></div><div class="seg" style="align-self:flex-start">' +
    [[0.7, "Lente"], [0.9, "Normale"], [1.05, "Rapide"]].map(function (r) { return '<button data-rate="' + r[0] + '" class="' + (Math.abs(S_.rate - r[0]) < 0.01 ? "on" : "") + '">' + r[1] + "</button>"; }).join("") +
    '</div><button class="btn ghost small" style="align-self:flex-start;margin-top:10px" data-say="Hallo! Ich lerne Deutsch.">🔊 Tester la voix</button></div>' +
    '<div class="setting col"><div class="lbl"><b>Thème</b></div><div class="seg" style="align-self:flex-start">' +
    [["auto", "Auto"], ["light", "Clair"], ["dark", "Sombre"]].map(function (t) { return '<button data-theme-set="' + t[0] + '" class="' + (S_.theme === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + "</div></div>" +
    '<div class="setting col"><div class="lbl"><b>Sauvegarde</b><span>La progression est stockée dans ce navigateur. Exporte-la pour la transférer.</span></div>' +
    '<div class="row2"><button class="btn ghost small" data-export>📤 Exporter</button><button class="btn ghost small" data-import>📥 Importer</button></div></div>' +
    '<div class="setting col"><button class="btn ghost small" data-restart>↩️ Reprendre le cours depuis le début</button><span class="muted">Tu gardes tes XP, ta série et tes mots.</span></div>' +
    '<div class="setting col"><button class="btn ghost danger small" data-reset>🗑️ Réinitialiser ma progression</button></div>' +
    "</div>" +
    '<p class="foot-note">Deutsch Weg · ' + COURSE.units.length + " unités · " + COURSE.lessons.length + " leçons<br>Temps d'étude : " + Math.round(state.stats.seconds / 60) + " min</p>";
  v.innerHTML = h;

  $$("[data-set-goal]", v).forEach(function (b) { b.addEventListener("click", function () { state.settings.goal = +b.getAttribute("data-set-goal"); save(); renderTopbar(); renderView({ keepScroll: true }); }); });
  $$("[data-tog]", v).forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.getAttribute("data-tog"); state.settings[k] = !state.settings[k]; save();
      b.classList.toggle("on", state.settings[k]); b.setAttribute("aria-checked", state.settings[k]);
      if (k === "sfx" && state.settings.sfx) SFX.play("ok");
    });
  });
  $$("[data-rate]", v).forEach(function (b) { b.addEventListener("click", function () { state.settings.rate = +b.getAttribute("data-rate"); save(); renderView({ keepScroll: true }); speak("Guten Tag! Wie geht es dir?"); }); });
  $$("[data-theme-set]", v).forEach(function (b) { b.addEventListener("click", function () { state.settings.theme = b.getAttribute("data-theme-set"); save(); applyTheme(); renderView({ keepScroll: true }); }); });
  v.querySelector("[data-export]").addEventListener("click", showExport);
  v.querySelector("[data-import]").addEventListener("click", showImport);
  v.querySelector("[data-restart]").addEventListener("click", function () {
    confirmBox({ title: "Reprendre depuis l'unité 1 ?", text: "Toutes les leçons redeviennent à faire. Tes XP, ta série et tes mots restent.", ok: "Reprendre" }).then(function (ok) {
      if (!ok) return;
      state.done = {}; state.skipped = {}; state.missed = {}; save(); go("learn");
    });
  });
  v.querySelector("[data-reset]").addEventListener("click", function () {
    confirmBox({ emoji: "⚠️", title: "Tout réinitialiser ?", text: "XP, série, leçons et mots appris seront effacés définitivement. Pense à exporter ta progression avant.", ok: "Oui, tout effacer", cancel: "Annuler", danger: true })
      .then(function (yes) {
        if (!yes) return;
        var keepSettings = state.settings;
        state = defaultState(); state.settings = keepSettings;
        saveNow(); toast("Progression réinitialisée."); go("learn");
      });
  });
}

/* ------------------------------ export / import ------------------------------ */
function encodeState() {
  var json = JSON.stringify(state);
  try { return "DW1:" + btoa(unescape(encodeURIComponent(json))); } catch (e) { return ""; }
}
function decodeState(code) {
  code = String(code || "").trim().replace(/\s+/g, "");
  if (code.indexOf("DW1:") === 0) code = code.slice(4);
  var json = decodeURIComponent(escape(atob(code)));
  var obj = JSON.parse(json);
  if (!obj || typeof obj !== "object" || typeof obj.xp !== "number") throw new Error("bad");
  return obj;
}
function copyText(text, ta) {
  var fallback = function () {
    try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); var ok = document.execCommand && document.execCommand("copy"); toast(ok ? "Code copié ✅" : "Sélectionné : copie-le avec ton téléphone."); }
    catch (e) { toast("Sélectionne le texte et copie-le manuellement."); }
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast("Code copié ✅"); }, fallback);
    else fallback();
  } catch (e) { fallback(); }
}
function showExport() {
  var code = encodeState();
  var s = openSheet('<h3>📤 Exporter ma progression</h3><p class="muted">Copie ce code et garde-le (notes, e-mail…). Colle-le dans « Importer » sur un autre appareil.</p>' +
    '<textarea class="codebox" readonly></textarea><div class="btns"><button class="btn blue" data-copy>Copier le code</button><button class="btn ghost" data-close>Fermer</button></div>');
  var ta = s.root.querySelector("textarea"); ta.value = code;
  ta.addEventListener("focus", function () { ta.select(); });
  s.root.querySelector("[data-copy]").addEventListener("click", function () { copyText(code, ta); });
}
function showImport() {
  var s = openSheet('<h3>📥 Importer une progression</h3><p class="muted">Colle ici un code exporté. Ta progression actuelle sera remplacée.</p>' +
    '<textarea class="codebox" placeholder="DW1:…" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>' +
    '<div class="btns"><button class="btn" data-imp>Importer</button><button class="btn ghost" data-close>Annuler</button></div>');
  var ta = s.root.querySelector("textarea");
  s.root.querySelector("[data-imp]").addEventListener("click", function () {
    var obj;
    try { obj = decodeState(ta.value); } catch (e) { toast("Code invalide. Vérifie qu'il est complet."); return; }
    s.close();
    confirmBox({ emoji: "📥", title: "Remplacer ta progression ?", text: "Le code contient " + obj.xp + " XP. Ta progression actuelle (" + state.xp + " XP) sera remplacée.", ok: "Importer", cancel: "Annuler" })
      .then(function (yes) {
        if (!yes) return;
        state = fixState(obj); saveNow(); applyTheme(); toast("Progression importée ✅"); go("learn");
      });
  });
}

/* ------------------------------ global events ------------------------------ */
document.addEventListener("click", function (e) {
  try {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var say = t.closest("[data-say]");
    if (say) speak(say.getAttribute("data-say"));
    var tab = t.closest("[data-tab]");
    if (tab) { go(tab.getAttribute("data-tab")); return; }
    var act = t.closest("[data-act]");
    if (act) {
      var a = act.getAttribute("data-act");
      if (a === "hearts") showHeartsSheet();
      else if (a === "streak") showStreakSheet();
      else if (a === "goal") showGoalSheet();
      else if (a === "xp") showGoalSheet();
      else if (a === "course") showCourseSheet();
      return;
    }
    var node = t.closest("[data-lesson]");
    if (node) { onNodeTap(node.getAttribute("data-lesson")); return; }
    var g = t.closest("[data-guide]");
    if (g) { var u = COURSE.unitById[g.getAttribute("data-guide")]; if (u) openGuide(u); return; }
    if (t.closest("[data-planp]")) { startPractice(); return; }
    var ub = t.closest("[data-unit]");
    if (ub) {
      var bid = ub.getAttribute("data-unit");
      UI.open[bid] = ub.classList.contains("mini");
      renderView({ keepScroll: true });
      var nb = document.getElementById("u-" + bid); if (nb) nb.focus({ preventScroll: true });
      return;
    }
    var sk = t.closest("[data-skip]");
    if (sk) { var u2 = COURSE.unitById[sk.getAttribute("data-skip")]; if (u2) offerSkipTest(u2); return; }
  } catch (err) { reportError(err); }
});
document.addEventListener("keydown", function (e) {
  try {
    if (!S || sheetStack.length) return;
    var tag = (e.target && e.target.tagName) || "";
    if (e.key === "Enter" && tag !== "TEXTAREA" && tag !== "BUTTON") { var b = $("#mainBtn"); if (b && !b.disabled) { e.preventDefault(); b.click(); } }
    if (/^[1-9]$/.test(e.key) && tag !== "TEXTAREA" && tag !== "INPUT" && S.phase === "answer") {
      var opts = $$("#exArea .choice, #exArea .pickc, #exArea .chips-row .chip");
      var o = opts[+e.key - 1]; if (o) o.click();
    }
  } catch (err) {}
});
/* keep the lesson footer above the on-screen keyboard */
function syncViewport() {
  var vv = window.visualViewport;
  if (!vv) return;
  document.documentElement.style.setProperty("--vvh", vv.height + "px");
  document.documentElement.style.setProperty("--vvt", vv.offsetTop + "px");
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncViewport);
  window.visualViewport.addEventListener("scroll", syncViewport);
  syncViewport();
}
window.addEventListener("error", function (e) { try { console.error(e.error || e.message); } catch (x) {} });
window.addEventListener("unhandledrejection", function (e) { try { console.error(e.reason); } catch (x) {} });
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") saveNow(); else if (!S && $("#app") && !$("#app").classList.contains("hidden")) renderTopbar(); });
window.addEventListener("pagehide", saveNow);
setInterval(function () { try { if (!S && $("#app") && !$("#app").classList.contains("hidden")) { var h = state.hearts; refillHearts(); if (h !== state.hearts) renderTopbar(); } } catch (e) {} }, 60000);

/* ------------------------------ boot ------------------------------ */
if (window.DW_TEST) window.__dw = { S: function () { return S; }, state: function () { return state; }, course: COURSE, go: go, startLesson: startLesson, genDrill: genDrill, valid: validExercise, migrate: migrateContent, render: function () { renderTopbar(); renderView(); }, looksGerman: looksGerman };
var booted = false;
function start(hotData) {
  if (booted) return; booted = true;
  try {
    var local = loadLocal();
    var hot = hotData && typeof hotData === "object" && typeof hotData.xp === "number" ? hotData : null;
    var chosen = local;
    if (hot && (!local || (hot.xp || 0) > (local.xp || 0))) chosen = hot;
    state = fixState(chosen ? JSON.parse(JSON.stringify(chosen)) : null);
  } catch (e) { state = defaultState(); }
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(function () { return state; }); } catch (e) {}
  applyTheme();
  var ls = $("#logoSlot"); if (ls) ls.innerHTML = LOGO;
  loadCourse().catch(function (e) { reportError(e); }).then(function () {
    if (COURSE.units.length) migrateContent();
    refillHearts();
    $("#app").classList.remove("hidden");
    var ld = $("#loading");
    setTimeout(function () { if (ld) ld.remove(); }, 150);
    go("learn");
  });
}
function boot() {
  try {
    var hot = window.claude && window.claude.hot;
    if (hot && hot.ready) {
      hot.ready(start);
      setTimeout(function () { start((hot && hot.data) || {}); }, 4000);
    }
    else start((hot && hot.data) || {});
  } catch (e) { start({}); }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
