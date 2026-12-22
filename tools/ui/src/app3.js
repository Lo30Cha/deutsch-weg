
/* --------------------------- lesson engine --------------------------- */
var S = null; /* the running session */

function startLesson(l) {
  refillHearts();
  if (state.hearts <= 0) { outOfHearts(false); return; }
  var items = l.kind === "drill" ? genDrill(l) : l.exercises.map(function (ex, i) { return { ex: ex, unit: l.unit, key: l.id + "#" + i }; });
  if (!items.length) { toast("Pas assez de mots pour cette répétition."); return; }
  runSession({ kind: "lesson", lesson: l, items: items, useHearts: true, requeue: true, story: l.story, intro: introItems(l) });
}

function outOfHearts(inLesson) {
  var mins = Math.ceil(nextHeartIn() / 60000);
  var s = openSheet(
    '<div class="big-emoji">💔</div><h3 class="center">Plus de cœurs !</h3>' +
    '<p class="center muted">Prochain cœur dans ' + mins + " min. Fais une session de pratique pour récupérer tous tes cœurs.</p>" +
    '<div class="btns"><button class="btn blue" data-p>🏋️ Pratiquer pour regagner des cœurs</button>' +
    '<button class="btn ghost" data-q>' + (inLesson ? "Quitter la leçon" : "Plus tard") + "</button></div>",
    { center: true, modal: true }
  );
  s.root.querySelector("[data-p]").addEventListener("click", function () { s.close(); closeSession(); startPractice(); });
  s.root.querySelector("[data-q]").addEventListener("click", function () { s.close(); if (inLesson) { closeSession(); go("learn"); } });
}

function runSession(o) {
  closeSession();
  S = o;
  S.queue = o.items.slice();
  S.total = o.items.length;
  S.progress = 0; S.firstOk = 0; S.mistakes = 0; S.combo = 0; S.maxCombo = 0;
  S.failed = {}; S.start = Date.now(); S.phase = "idle"; S.noListen = false;
  var heartHtml = o.useHearts ? '<div class="l-hearts" id="lHearts">❤️ <span>' + state.hearts + "</span></div>" : '<div class="l-hearts inf">' + (o.kind === "test" ? "🔑" : "🏋️") + "</div>";
  var root = el(
    '<div class="lesson" role="dialog" aria-modal="true" aria-label="Leçon">' +
    '<div class="l-head"><div class="in"><button class="iconbtn" data-quit aria-label="Quitter">' + I.x + "</button>" +
    (o.story ? '<button class="iconbtn" data-reread aria-label="Relire l\'histoire">' + I.guide + "</button>" : "") +
    '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="lBar"></i></div>' + heartHtml + '<span id="comboSlot"></span></div></div>' +
    '<div class="l-main" id="lMain"><div class="in" id="exArea"></div></div>' +
    '<div class="l-foot" id="lFoot"><div class="in"><div class="fb" id="fb" aria-live="polite"></div><button class="btn" id="mainBtn" disabled>Vérifier</button></div></div>' +
    "</div>"
  );
  S.root = root;
  $("#layer").appendChild(root);
  document.documentElement.style.overflow = "hidden";
  root.querySelector("[data-quit]").addEventListener("click", safe(askQuit));
  var rr = root.querySelector("[data-reread]");
  if (rr) rr.addEventListener("click", safe(function () { showStorySheet(S.story); }));
  $("#mainBtn").addEventListener("click", safe(onMain));
  FX.clear();
  S.root.classList.add("k-" + o.kind);
  if (o.lesson && o.lesson.mastery) bossStrip();
  updateBar();
  S.intro = (o.intro || []).slice();
  if (S.intro.length) nextIntro(); else if (o.story) showStory(); else nextItem();
}
function closeSession() {
  if (S && S.root && S.root.parentNode) S.root.remove();
  var e = $(".end"); if (e) e.remove();
  document.documentElement.style.overflow = "";
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (x) {}
  S = null;
}
function askQuit() {
  var s = openSheet(
    '<div class="big-emoji">🥺</div><h3 class="center">Quitter ' + (S && S.kind === "lesson" ? "la leçon" : "la session") + " ?</h3>" +
    '<p class="center muted">Ta progression dans cette session sera perdue.</p>' +
    '<div class="btns"><button class="btn" data-close>Continuer à apprendre</button><button class="btn ghost danger" data-q>Quitter</button></div>',
    { center: true }
  );
  s.root.querySelector("[data-q]").addEventListener("click", function () { s.close(); closeSession(); go("learn", { keepScroll: false }); });
}
function updateBar() {
  if (!S) return;
  var p = S.total ? S.progress / S.total : 0;
  var b = $("#lBar"); if (b) b.style.width = (p * 100).toFixed(1) + "%";
  var pb = S.root.querySelector(".pbar"); if (pb) pb.setAttribute("aria-valuenow", Math.round(p * 100));
  var h = $("#lHearts span"); if (h) h.textContent = state.hearts;
}
function showCombo() {
  var slot = $("#comboSlot"); if (!slot) return;
  slot.innerHTML = "";
  if (S.combo >= 3) {
    var c = el('<span class="combo">🔥 ' + S.combo + " d'affilée !</span>");
    slot.appendChild(c);
    setTimeout(function () { if (c.parentNode) c.remove(); }, 1800);
  }
}
function setMain(text, enabled, cls) {
  var b = $("#mainBtn"); if (!b) return;
  b.textContent = text; b.disabled = !enabled;
  b.className = "btn" + (cls ? " " + cls : "");
}
function resetFoot() {
  var f = $("#lFoot"); f.classList.remove("ok", "bad");
  $("#fb").innerHTML = "";
}
function onMain() {
  if (!S) return;
  if (S.phase === "answer") doCheck();
  else if (S.phase === "feedback") afterFeedback();
  else if (S.phase === "story") storyStep();
  else if (S.phase === "intro") { if (S.intro.length) nextIntro(); else if (S.story) showStory(); else nextItem(); }
}
function nextIntro() {
  showIntro(S.intro.shift());
}

/* ---- story intro ---- */
function speakerColor(name) {
  var cols = ["#1fa2ec", "#ff9600", "#ce82ff", "#f0524f", "#2bb673", "#00b8b0", "#e85d9b"];
  var h = 0; name = String(name || "?");
  for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return cols[h % cols.length];
}
function storyLineHtml(line, speakers) {
  var si = speakers.indexOf(line.speaker);
  var right = si % 2 === 1;
  var name = line.speaker || "";
  var cols = ["#ff9600", "#1fa2ec", "#ce82ff", "#2bb673", "#f0524f", "#00b8b0", "#e85d9b"];
  return '<div class="line' + (right ? " right" : "") + '">' + (faceHtml(name) || '<span class="avatar" style="background:' + (si >= 0 ? cols[si % cols.length] : speakerColor(name)) + '">' + esc(name.charAt(0) || "•") + "</span>") +
    '<div class="bub">' + (name ? '<div class="who">' + esc(name) + "</div>" : "") +
    '<div class="de"><span class="t say" data-say="' + esc(line.de) + '">' + esc(line.de) + '</span><button class="mini" data-say="' + esc(line.de) + '" aria-label="Écouter">' + I.speaker + "</button></div>" +
    (line.en ? '<div class="en">' + esc(line.en) + "</div>" : "") + "</div></div>";
}
function storySpeakers(story) {
  var sp = [];
  story.lines.forEach(function (l) { if (sp.indexOf(l.speaker) === -1) sp.push(l.speaker); });
  return sp;
}
function showStory() {
  var st = S.story;
  S.phase = "story"; S.storyPos = 0; S.storyEn = false;
  var a = $("#exArea");
  a.innerHTML = '<div class="ex-kind">📖 Histoire</div><div class="story-title">' + esc(st.title || S.lesson.title) + "</div>" +
    '<div class="story-tools"><button class="toggle-pill" data-en>🇬🇧 Afficher l\'anglais</button><button class="toggle-pill" data-all>🔊 Tout réécouter</button></div>' +
    '<div class="lines noen" id="lines"></div>';
  a.querySelector("[data-en]").addEventListener("click", function (e) {
    S.storyEn = !S.storyEn; e.currentTarget.classList.toggle("on", S.storyEn);
    $("#lines").classList.toggle("noen", !S.storyEn);
  });
  a.querySelector("[data-all]").addEventListener("click", function () {
    speak(st.lines.slice(0, S.storyPos).map(function (l) { return l.de; }).join(" "));
  });
  storyStep();
}
function storyStep() {
  var st = S.story, lines = $("#lines");
  if (S.storyPos < st.lines.length) {
    var line = st.lines[S.storyPos++];
    lines.insertAdjacentHTML("beforeend", storyLineHtml(line, storySpeakers(st)));
    if (state.settings.autoplay) speak(line.de);
    var m = $("#lMain"); setTimeout(function () { try { m.scrollTo({ top: m.scrollHeight, behavior: reducedMotion() ? "auto" : "smooth" }); } catch (e) { m.scrollTop = m.scrollHeight; } }, 30);
    S.progress = 0; updateBar();
    setMain(S.storyPos < st.lines.length ? "Continuer" : (S.queue.length ? "Aux questions !" : "Terminer"), true);
  } else {
    if (S.queue.length) nextItem(); else finishSession();
  }
}
function showStorySheet(story) {
  if (!story) return;
  var sp = storySpeakers(story);
  openSheet('<h3 class="center">' + esc(story.title || "Histoire") + '</h3><div class="lines" style="margin-top:10px">' +
    story.lines.map(function (l) { return storyLineHtml(l, sp); }).join("") + '</div><div class="btns"><button class="btn ghost" data-close>Fermer</button></div>');
}

/* ---- exercise flow ---- */
var KIND_LABEL = {
  mc: "Choisis la bonne réponse", pick: "Choisis la bonne image", build: "Traduis cette phrase", type: "Écris la traduction",
  fill: "Complète la phrase", match: "Associe les paires", listen: "Écris ce que tu entends", order: "Remets les mots dans l'ordre",
  truefalse: "Vrai ou faux ?"
};
function nextItem() {
  if (!S) return;
  resetFoot();
  if ($("#exArea")) $("#exArea").classList.toggle("isgame", !!(S.queue[0] && GAMES[S.queue[0].ex.type]));
  if (!S.queue.length) { finishSession(); return; }
  var item = S.queue.shift();
  if (S.noListen && item.ex.type === "listen") { S.progress++; updateBar(); nextItem(); return; }
  S.item = item; S.phase = "answer"; S.r = null;
  var a = $("#exArea");
  a.innerHTML = "";
  $("#lMain").scrollTop = 0;
  setMain("Vérifier", false);
  $("#lFoot").classList.toggle("nobtn", !!GAMES[item.ex.type]);
  var ctx = {
    area: a,
    ready: function (on) { if (S && S.phase === "answer") setMain("Vérifier", !!on); },
    submit: function () { var b = $("#mainBtn"); if (b && !b.disabled && S.phase === "answer") doCheck(); },
    auto: function (result) { if (S && S.phase === "answer") showFeedback(result); },
    mistake: function () { registerMistake(false); },
    autoplay: state.settings.autoplay
  };
  try {
    var kind = item.ex.type === "listen" && item.ex.mode !== "type" ? "Touche ce que tu entends" : KIND_LABEL[item.ex.type];
    if (item.ex.type === "type" && item.ex.from === "de") kind = "Écris en anglais";
    else if (item.ex.type === "type") kind = "Écris en allemand";
    if (item.ex.prev) kind = "À toi de répondre";
    a.appendChild(el('<div class="ex-kind">' + (item.fromMissed ? "🔁 " : "") + esc(kind) + "</div>"));
    S.r = RENDER[item.ex.type](item.ex, ctx);
  } catch (e) {
    reportError(e);
    S.progress++; updateBar();
    setTimeout(nextItem, 0);
  }
}
function doCheck() {
  if (!S || !S.r || S.phase !== "answer") return;
  var res;
  try { res = S.r.check(); } catch (e) { reportError(e); res = { ok: true }; }
  if (!res) return;
  if (!res.ok) registerMistake(true);
  showFeedback(res);
}
function registerMistake(requeue) {
  var item = S.item;
  S.mistakes++; S.combo = 0;
  if (!S.failed[item.key]) S.failed[item.key] = 1;
  if (S.useHearts) { loseHeart(); updateBar(); }
  if (item.key && item.key.indexOf("#") > 0 && S.kind !== "test") state.missed[item.key] = (state.missed[item.key] || 0) + 1;
  SFX.play("bad"); buzz([40, 60, 40]);
  if (requeue && S.requeue) S.queue.push(item);
  touchItemWords(item, false);
}
function touchItemWords(item, ok) {
  var ws = item.ex._words || wordsIn(item.unit, exText(item.ex));
  ws.forEach(function (w) { touchWord(w, ok); });
}
var PRAISE = ["Super!", "Toll!", "Klasse!", "Perfekt!", "Wunderbar!", "Sehr gut!", "Genau!"];
function showFeedback(res) {
  S.phase = "feedback";
  $("#lFoot").classList.remove("nobtn");
  var item = S.item;
  if (res.ok) {
    if (!S.failed[item.key]) S.firstOk++;
    S.progress++;
    if (!res.noCombo) { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); }
    if (item.fromMissed && state.missed[item.key]) { state.missed[item.key]--; if (state.missed[item.key] <= 0) delete state.missed[item.key]; }
    if (!res.noTouch) touchItemWords(item, true);
    SFX.play("ok"); buzz(20);
    showCombo();
    if (!GAMES[item.ex.type]) {
      var src = $("#exArea .sel, #exArea .right") || $("#mainBtn");
      FX.at(src, 14 + Math.min(20, S.combo * 2), { v: 300 + S.combo * 12 });
      bossReact(true);
    }
  } else if (!S.requeue) {
    S.progress++;
  }
  if (!res.ok) { FX.shake($("#exArea")); bossReact(false); }
  S.root.classList.toggle("hot", S.combo >= 5);
  updateBar();
  if (S.r && S.r.lock) { try { S.r.lock(res); } catch (e) {} }
  var f = $("#lFoot");
  f.classList.add(res.ok ? "ok" : "bad");
  var title = res.ok ? (res.almost ? res.msg : (res.title || PRAISE[Math.floor(Math.random() * PRAISE.length)])) : "Réponse correcte :";
  var showAns = !res.ok || res.almost || res.showAnswer;
  var h = '<div class="t"><span class="ic">' + (res.ok ? I.check : I.x) + "</span><span>" + esc(title) + "</span></div>" + '<span class="fbcat">' + catSvg(res.ok ? "happy" : "sad") + "</span>";
  if (showAns && res.answer) {
    h += '<div class="ans">' + (res.say ? '<button class="spk" data-say="' + esc(res.say) + '" aria-label="Écouter">' + I.speaker + "</button>" : "") +
      "<span>" + (res.say ? sayHtml(res.answer) : esc(res.answer)) + "</span></div>";
  }
  if (res.en && (showAns || res.alwaysEn)) h += '<div class="note">🇬🇧 ' + esc(res.en) + "</div>";
  if (item.ex.note) h += '<div class="note">💡 ' + rich(item.ex.note) + "</div>";
  $("#fb").innerHTML = h;
  setMain("Continuer", true);
  if (res.say && state.settings.autoplay) setTimeout(function () { speak(res.say); }, res.ok ? 250 : 400);
  try { $("#mainBtn").focus({ preventScroll: true }); } catch (e) {}
  save();
}
function afterFeedback() {
  if (S.useHearts && state.hearts <= 0 && (S.queue.length)) { outOfHearts(true); return; }
  nextItem();
}

/* ---- end of session ---- */
function finishSession() {
  if (!S) return;
  var s = S;
  var ms = Date.now() - s.start;
  var acc = s.total ? Math.round(100 * s.firstOk / s.total) : 100;
  var perfect = s.mistakes === 0;
  var xp = 0, title = "", sub = "", emoji = "🏆", fail = false, fish = 5;
  state.stats.seconds += Math.round(ms / 1000);
  if (s.kind === "lesson") {
    var l = s.lesson;
    xp = xpBase(l) + (perfect ? 5 : 0) + Math.min(5, Math.floor(s.maxCombo / 4));
    var prev = state.done[l.id];
    var firstTime = !prev;
    state.done[l.id] = { n: (prev ? prev.n : 0) + 1, best: Math.max(prev ? prev.best : 0, acc), ts: Date.now() };
    state.stats.lessons++;
    if (perfect) state.stats.perfect++;
    if (l.kind === "story") state.stats.stories++;
    todayPlan().l++;
    var text = l.exercises.map(exText).join(" ") + (l.story ? " " + norm(l.story.lines.map(function (x) { return x.de; }).join(" ")) + " " : "");
    var ws = l.kind === "drill" ? l.pool.map(function (w) { return w.de; }) : wordsIn(l.unit, text).concat((l.newWords || []).map(function (w) { return w.de; }));
    if (l.pos === l.unit.lessons.length - 1 || unitComplete(l.unit)) ws = l.unit.vocab.map(function (w) { return w.de; });
    ws.forEach(learnWord);
    title = l.kind === "story" ? "Histoire terminée !" : l.kind === "drill" ? (l.mastery ? "Unité maîtrisée !" : MODES[l.mode].t + " : terminé !") : "Leçon terminée !";
    sub = perfect ? "Sans aucune faute, impressionnant ! (+5 XP bonus)" : firstTime ? "Une leçon de plus sur ton chemin." : "Bonne révision !";
    emoji = l.kind === "story" ? "📖" : perfect ? "🌟" : "🏆";
    if (firstTime && unitComplete(l.unit)) { sub = "Unité « " + l.unit.title + " » terminée ! 🎉"; emoji = "🥇"; }
  } else if (s.kind === "game") {
    var sc = s.score || 0;
    xp = clamp(3 + Math.floor(sc / 2), 3, 15); fish = clamp(Math.ceil(sc / 2), 1, 10);
    if (state.hearts < HEART_MAX) state.hearts++;
    todayPlan().p++;
    title = s.record && sc > 2 ? "Nouveau record !" : "Bien joué !"; sub = GAMES[s.game].t;
  } else if (s.kind === "practice") {
    xp = 10 + (perfect ? 5 : 0);
    state.hearts = HEART_MAX; state.heartsTs = Date.now();
    state.stats.practice++;
    todayPlan().p++;
    title = "Pratique terminée !"; sub = "Tes cœurs sont rechargés ❤️ et tes mots renforcés."; emoji = "💪";
  } else if (s.kind === "test") {
    var pass = acc >= 80;
    state.stats.tests++;
    if (pass) {
      xp = 10;
      COURSE.units.forEach(function (u) { if (u.index < s.target.index && !unitComplete(u)) { state.skipped[u.id] = true; u.vocab.forEach(function (w) { learnWord(w.de); }); } });
      title = "Test réussi !"; sub = "Tu passes directement à « " + s.target.title + " »."; emoji = "🔑";
    } else {
      fail = true; title = "Pas encore…"; sub = "Il faut 80 % de bonnes réponses (" + s.firstOk + "/" + s.total + "). Continue à t'entraîner !"; emoji = "💪";
    }
  }
  var goal = state.settings.goal, before = todayXp(), streakBefore = currentStreak(), activeBefore = state.lastDay === dayKey();
  if (s.kind === "lesson" && perfect) fish += 3;
  if (s.kind === "lesson" && s.lesson.mastery) fish += 10;
  if (fail) fish = 0;
  addFish(fish);
  UI.celebrate = s.kind === "lesson";
  if (xp) addXp(xp);
  var extra = [];
  if (xp && !activeBefore && state.lastDay === dayKey()) extra.push("🔥 Série : " + state.streak + " jour" + (state.streak > 1 ? "s" : "") + (state.streak > streakBefore ? " (+1)" : ""));
  if (before < goal && todayXp() >= goal) extra.push("🎯 Objectif du jour atteint !");
  save();
  var newBadges = checkBadges();
  if (s.root && s.root.parentNode) s.root.remove();
  S = null;
  showEnd({ title: title, sub: sub, emoji: emoji, xp: xp, acc: acc, time: fmtTime(ms), fail: fail, badges: newBadges, kind: s.kind, extra: extra, fish: fish, game: s.game, score: s.score || 0,
    say: s.lesson && s.lesson.mastery ? shuffle(s.lesson.unit.sentences.slice()).slice(0, 4) : [] });
}
function showEnd(o) {
  if (!o.fail) SFX.play("done");
  var e = el('<div class="end' + (o.fail ? " fail" : "") + '" role="dialog" aria-modal="true"><div class="rays" aria-hidden="true"></div><div class="in">' +
    '<div class="trophy">' + catSvg(o.fail ? "sad" : "happy") + "</div><h2>" + esc(o.title) + '</h2><p class="sub">' + esc(o.sub) + "</p>" +
    '<div class="end-stats">' +
    '<div class="es" style="--c:var(--gold)"><div class="k">XP gagnés</div><div class="v" data-n="' + o.xp + '">0</div></div>' +
    '<div class="es" style="--c:#ff8a3c"><div class="k">Poissons</div><div class="v">' + I.fish + '<span data-n="' + o.fish + '">0</span></div></div>' +
    (o.game ? '<div class="es" style="--c:var(--blue)"><div class="k">Score</div><div class="v" data-n="' + o.score + '">0</div></div></div>' :
    '<div class="es" style="--c:var(--pri)"><div class="k">Précision</div><div class="v" data-n="' + o.acc + '" data-post="%">0</div></div></div>') +
    (o.extra && o.extra.length ? '<p class="sub" style="margin-top:18px;color:var(--text)">' + o.extra.map(esc).join("<br>") + "</p>" : "") +
    (o.say.length ? '<div class="cando"><b>Tu sais maintenant dire</b>' + o.say.map(function (x) {
      return '<button class="ex-item" data-say="' + esc(x.de) + '"><span class="spk" aria-hidden="true">' + I.speaker + '</span><span><span class="de">' + esc(x.de) + '</span><br><span class="en">' + esc(x.en) + "</span></span></button>";
    }).join("") + "</div>" : "") +
    (o.badges.length ? '<p class="sub" style="margin-top:18px">Nouveau badge : <b>' + o.badges.map(function (b) { return esc(b.e + " " + b.t); }).join(", ") + "</b></p>" : "") +
    '</div><div class="foot">' + (o.game ? '<button class="btn blue" data-again>Rejouer</button>' : "") + '<button class="btn" data-cont>Continuer</button></div></div>');
  $("#layer").appendChild(e);
  document.documentElement.style.overflow = "hidden";
  $$("[data-n]", e).forEach(function (n, i) { setTimeout(function () { countUp(n, +n.getAttribute("data-n"), "", n.getAttribute("data-post") || ""); }, 250 + i * 200); });
  if (!o.fail) setTimeout(FX.confetti, 200);
  if (o.game) e.querySelector("[data-again]").addEventListener("click", safe(function () { e.remove(); startGame(o.game); }));
  e.querySelector("[data-cont]").addEventListener("click", safe(function () {
    e.remove(); document.documentElement.style.overflow = "";
    go(o.kind === "practice" || o.kind === "game" ? "practice" : "learn");
  }));
}

/* --------------------------- exercise renderers --------------------------- */
var RENDER = {};

function promptBubble(deText, opts) {
  /* speaker button + speech bubble. deText German (tappable) or English (plain) */
  opts = opts || {};
  var isDe = opts.de !== false;
  return '<div class="prompt-row">' + (isDe ? '<button class="spk" data-say="' + esc(deText) + '" aria-label="Écouter">' + I.speaker + "</button>" : "") +
    '<div class="speech">' + (isDe ? sayHtml(deText) : esc(deText)) + (opts.hint ? '<span class="en-hint">' + esc(opts.hint) + "</span>" : "") + "</div></div>";
}
function choiceList(ctx, labels, opts) {
  opts = opts || {};
  var wrap = el('<div class="choices"></div>');
  var sel = -1;
  labels.forEach(function (lab, i) {
    var b = el('<button class="choice"><span class="num">' + (i + 1) + "</span><span></span></button>");
    b.lastChild.textContent = lab;
    b.addEventListener("click", function () {
      if (S.phase !== "answer") return;
      sel = i; $$(".choice", wrap).forEach(function (x, j) { x.classList.toggle("sel", j === i); });
      SFX.play("tap");
      if (opts.onSelect) opts.onSelect(i);
      ctx.ready(true);
    });
    wrap.appendChild(b);
  });
  return { el: wrap, get: function () { return sel; }, lock: function (ans) { $$(".choice", wrap).forEach(function (x, j) { x.disabled = true; if (j === ans) x.classList.add("right"); else if (j === sel) x.classList.add("wrong"); }); } };
}

RENDER.mc = function (ex, ctx) {
  var a = ctx.area;
  a.appendChild(el('<div class="prompt">' + rich(ex.prompt || "Choisis la bonne réponse") + "</div>"));
  if (ex.hear) {
    a.appendChild(el('<div class="hear"><button class="spk" data-say="' + esc(ex.hear) + '" aria-label="Écouter le mot">' + I.speaker + "</button></div>"));
    setTimeout(function () { speak(ex.hear); }, 200);
  }
  if (ex.speak) {
    a.appendChild(el(promptBubble(ex.speak)));
    if (ctx.autoplay) setTimeout(function () { speak(ex.speak); }, 200);
  }
  var cl = choiceList(ctx, ex.choices.map(String));
  a.appendChild(cl.el);
  return {
    check: function () { var ok = cl.get() === ex.answer; return { ok: ok, answer: String(ex.choices[ex.answer]), say: ex.hear || (/^Comment dit-on/.test(ex.prompt) ? String(ex.choices[ex.answer]) : null) }; },
    lock: function () { cl.lock(ex.answer); }
  };
};

RENDER.pick = function (ex, ctx) {
  var a = ctx.area;
  a.appendChild(el('<div class="prompt">' + rich(ex.prompt || "Choisis la bonne image") + "</div>"));
  var g = el('<div class="picks n' + ex.choices.length + '"></div>');
  var sel = -1;
  ex.choices.forEach(function (c, i) {
    c = c || {};
    var b = el('<button class="pickc"><span class="em" aria-hidden="true"></span><span class="lb"></span></button>');
    b.firstChild.textContent = c.emoji || "❔";
    b.lastChild.textContent = c.label || "";
    b.addEventListener("click", function () {
      if (S.phase !== "answer") return;
      sel = i; $$(".pickc", g).forEach(function (x, j) { x.classList.toggle("sel", j === i); });
      if (c.label) speak(c.label);
      ctx.ready(true);
    });
    g.appendChild(b);
  });
  a.appendChild(g);
  var right = ex.choices[ex.answer] || {};
  return {
    check: function () { return { ok: sel === ex.answer, answer: (right.emoji ? right.emoji + " " : "") + (right.label || ""), say: null }; },
    lock: function () { $$(".pickc", g).forEach(function (x) { x.disabled = true; }); }
  };
};

/* word bank used by build / listen / order */
function wordBank(ctx, words, opts) {
  opts = opts || {};
  var a = ctx.area;
  var zone = el('<div class="answer-zone" aria-label="Ta réponse"></div>');
  var bank = el('<div class="bank"></div>');
  var order = words.map(function (w, i) { return i; });
  for (var t = 0; t < 6; t++) {
    order = shuffle(order);
    if (words.length < 2 || order.some(function (v, i) { return v !== i; })) break;
  }
  var picked = [];
  order.forEach(function (i) {
    var c = el('<button class="chip"></button>');
    c.textContent = words[i]; c.setAttribute("data-i", i);
    c.addEventListener("click", function () {
      if (S.phase !== "answer" || c.classList.contains("used")) return;
      c.classList.add("used");
      var ac = el('<button class="chip"></button>');
      ac.textContent = words[i]; ac.setAttribute("data-i", i);
      ac.addEventListener("click", function () {
        if (S.phase !== "answer") return;
        ac.remove(); c.classList.remove("used");
        picked = picked.filter(function (x) { return x !== i; });
        ctx.ready(picked.length > 0);
      });
      zone.appendChild(ac);
      picked.push(i);
      fly(c, ac);
      if (opts.speak) speak(words[i]); else SFX.play("tap");
      ctx.ready(true);
    });
    bank.appendChild(c);
  });
  a.appendChild(zone); a.appendChild(bank);
  return {
    text: function () { return $$(".chip", zone).map(function (c) { return words[+c.getAttribute("data-i")]; }).join(" "); },
    lock: function () { $$(".chip", zone).concat($$(".chip", bank)).forEach(function (c) { c.disabled = true; }); }
  };
}
function fly(from, to) {
  if (reducedMotion()) return;
  try {
    var r1 = from.getBoundingClientRect(), r2 = to.getBoundingClientRect();
    if (!r1.width || !r2.width) return;
    var cl = from.cloneNode(true);
    cl.classList.remove("used"); cl.classList.add("chip-fly");
    cl.style.left = r1.left + "px"; cl.style.top = r1.top + "px"; cl.style.width = r1.width + "px";
    document.body.appendChild(cl);
    to.classList.add("ghosting");
    void cl.offsetWidth;
    cl.style.transform = "translate(" + (r2.left - r1.left) + "px," + (r2.top - r1.top) + "px)";
    var done = function () { if (cl.parentNode) cl.remove(); to.classList.remove("ghosting"); };
    cl.addEventListener("transitionend", done);
    setTimeout(done, 350);
  } catch (e) { to.classList.remove("ghosting"); }
}
function exactMatch(text, targets) {
  var n = norm(text);
  return targets.some(function (t) { return norm(t) === n; });
}

RENDER.build = function (ex, ctx) {
  var a = ctx.area, fromDe = ex.from === "de";
  replyContext(ex, a);
  a.appendChild(el(promptBubble(ex.text || "", { de: fromDe, hint: ex.hint })));
  if (fromDe && ctx.autoplay) setTimeout(function () { speak(ex.text); }, 200);
  var words = tokens(ex.answer).concat(Array.isArray(ex.extra) ? ex.extra.map(String) : []);
  var wb = wordBank(ctx, words, { speak: !fromDe });
  var targets = [ex.answer].concat(ex.accept || []);
  return {
    check: function () { return { ok: exactMatch(wb.text(), targets), answer: ex.answer, say: fromDe ? null : ex.answer }; },
    lock: wb.lock
  };
};

RENDER.order = function (ex, ctx) {
  var a = ctx.area;
  if (ex.en) a.appendChild(el('<div class="prompt-row"><div class="speech">' + esc(ex.en) + '<span class="en-hint">Construis la phrase allemande</span></div></div>'));
  var wb = wordBank(ctx, ex.words.map(String), { speak: true });
  var targets = [ex.answer].concat(ex.accept || []);
  return {
    check: function () { return { ok: exactMatch(wb.text(), targets), answer: ex.answer, say: ex.answer }; },
    lock: wb.lock
  };
};

function typeBox(ctx, german, placeholder) {
  var a = ctx.area;
  var ta = el('<textarea class="typebox" rows="3" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false"></textarea>');
  ta.setAttribute("placeholder", placeholder);
  ta.setAttribute("lang", german ? "de" : "en");
  ta.addEventListener("input", function () { ctx.ready(ta.value.trim().length > 0); });
  ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ctx.submit(); } });
  a.appendChild(ta);
  if (german) {
    var row = el('<div class="umlauts"></div>');
    ["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"].forEach(function (ch) {
      var b = el('<button type="button"></button>'); b.textContent = ch;
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); });
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });
      b.addEventListener("click", function () {
        var s = ta.selectionStart != null ? ta.selectionStart : ta.value.length, en = ta.selectionEnd != null ? ta.selectionEnd : s;
        ta.value = ta.value.slice(0, s) + ch + ta.value.slice(en);
        try { ta.focus({ preventScroll: true }); ta.setSelectionRange(s + 1, s + 1); } catch (x) {}
        ctx.ready(true);
      });
      row.appendChild(b);
    });
    a.appendChild(row);
  }
  if (!("ontouchstart" in window)) setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 60);
  return ta;
}

RENDER.type = function (ex, ctx) {
  var a = ctx.area, fromDe = ex.from === "de";
  replyContext(ex, a);
  a.appendChild(el(promptBubble(ex.text || "", { de: fromDe, hint: ex.hint })));
  if (fromDe && ctx.autoplay) setTimeout(function () { speak(ex.text); }, 200);
  var ta = typeBox(ctx, !fromDe, fromDe ? "Écris en anglais…" : "Écris en allemand…");
  var targets = [ex.answer].concat(ex.accept || []);
  return {
    check: function () {
      var r = compareText(ta.value, targets);
      return { ok: r.ok, almost: r.almost, msg: r.msg, answer: ex.answer, say: fromDe ? null : ex.answer };
    },
    lock: function () { ta.readOnly = true; ta.blur(); }
  };
};

RENDER.fill = function (ex, ctx) {
  var a = ctx.area;
  var parts = String(ex.text).split(/_{2,}/);
  if (parts.length < 2) parts = [ex.text + " ", ""];
  var sent = el('<div class="fill-sent"></div>');
  sent.innerHTML = esc(parts[0]) + '<span class="blank">&nbsp;</span>' + esc(parts.slice(1).join("___"));
  a.appendChild(sent);
  if (ex.en) a.appendChild(el('<div class="en-under">🇬🇧 ' + esc(ex.en) + "</div>"));
  var blank = sent.querySelector(".blank");
  var row = el('<div class="chips-row"></div>');
  var sel = -1;
  ex.choices.forEach(function (c, i) {
    var b = el('<button class="chip"></button>'); b.textContent = String(c);
    b.addEventListener("click", function () {
      if (S.phase !== "answer") return;
      sel = i; $$(".chip", row).forEach(function (x, j) { x.classList.toggle("sel", j === i); });
      blank.textContent = String(c); blank.classList.add("filled");
      speak(parts[0] + c + parts.slice(1).join(" "));
      ctx.ready(true);
    });
    row.appendChild(b);
  });
  a.appendChild(row);
  var full = parts[0] + ex.choices[ex.answer] + parts.slice(1).join(String(ex.choices[ex.answer]));
  return {
    check: function () { return { ok: sel === ex.answer, answer: full, say: full, en: ex.en }; },
    lock: function () {
      $$(".chip", row).forEach(function (x) { x.disabled = true; });
      blank.textContent = String(ex.choices[ex.answer]);
      sent.setAttribute("data-say", full); sent.classList.add("say");
    }
  };
};

RENDER.truefalse = function (ex, ctx) {
  var a = ctx.area;
  a.appendChild(el('<div class="prompt">Cette phrase est-elle vraie ?</div>'));
  a.appendChild(el(promptBubble(ex.statement)));
  if (ctx.autoplay) setTimeout(function () { speak(ex.statement); }, 200);
  var g = el('<div class="tf"><button class="choice" data-v="1"><span class="e">👍</span>Vrai</button><button class="choice" data-v="0"><span class="e">👎</span>Faux</button></div>');
  var sel = null;
  $$(".choice", g).forEach(function (b) {
    b.addEventListener("click", function () {
      if (S.phase !== "answer") return;
      sel = b.getAttribute("data-v") === "1";
      $$(".choice", g).forEach(function (x) { x.classList.toggle("sel", x === b); });
      SFX.play("tap");
      ctx.ready(true);
    });
  });
  a.appendChild(g);
  return {
    check: function () { return { ok: sel === ex.answer, answer: ex.answer ? "Vrai" : "Faux", en: ex.en, alwaysEn: true }; },
    lock: function () { $$(".choice", g).forEach(function (x) { x.disabled = true; }); }
  };
};

RENDER.listen = function (ex, ctx) {
  var a = ctx.area;
  var box = el('<div class="listen-box"><button class="listen-big" aria-label="Écouter">' + I.speaker + '</button><button class="listen-slow" aria-label="Écouter lentement">🐢</button></div>');
  box.firstChild.addEventListener("click", function () { speak(ex.audio); });
  box.lastChild.addEventListener("click", function () { speak(ex.audio, true); });
  a.appendChild(box);
  setTimeout(function () { speak(ex.audio); }, 250);
  var getText, lock;
  if (ex.mode === "type") {
    var ta = typeBox(ctx, true, "Écris en allemand ce que tu entends…");
    getText = function () { return ta.value; };
    lock = function () { ta.readOnly = true; ta.blur(); };
  } else {
    var wb = wordBank(ctx, tokens(ex.answer).concat(Array.isArray(ex.extra) ? ex.extra.map(String) : []), { speak: false });
    getText = wb.text; lock = wb.lock;
  }
  var skip = el('<button class="toggle-pill" style="align-self:center;margin-top:14px">🎧 Je ne peux pas écouter maintenant</button>');
  skip.addEventListener("click", function () {
    if (S.phase !== "answer") return;
    S.noListen = true;
    S.queue = S.queue.filter(function (it) { return it.ex.type !== "listen"; });
    S.total = S.progress + S.queue.length + 1;
    toast("D'accord, plus d'exercices d'écoute pour cette session.");
    ctx.auto({ ok: true, title: "Exercice passé", answer: ex.audio, say: ex.audio, en: ex.en, showAnswer: true, noCombo: true, noTouch: true });
  });
  a.appendChild(skip);
  var targets = [ex.answer, ex.audio].concat(ex.accept || []);
  return {
    check: function () {
      var t = getText();
      var r = ex.mode === "type" ? compareText(t, targets) : { ok: exactMatch(t, targets) };
      return { ok: r.ok, almost: r.almost, msg: r.msg, answer: ex.audio, say: ex.audio, en: ex.en, alwaysEn: true };
    },
    lock: function () { lock(); skip.disabled = true; }
  };
};

RENDER.match = function (ex, ctx) {
  var a = ctx.area;
  var pairs = ex.pairs.slice(0, 6);
  a.appendChild(el('<div class="prompt">Touche les paires correspondantes</div>'));
  var g = el('<div class="match"><div class="col" data-side="0"></div><div class="col" data-side="1"></div></div>');
  var cols = $$(".col", g);
  var selL = null, selR = null, left = pairs.length, hadWrong = false;
  function mk(side, i) {
    var c = el('<button class="chip"></button>');
    c.textContent = String(pairs[i][side]);
    c.setAttribute("data-i", i);
    c.addEventListener("click", function () {
      if (S.phase !== "answer" || c.classList.contains("gone")) return;
      if (side === 0) { speak(pairs[i][0]); selL = selL === c ? null : c; }
      else { SFX.play("tap"); selR = selR === c ? null : c; }
      $$(".chip", cols[side]).forEach(function (x) { x.classList.toggle("sel", x === (side === 0 ? selL : selR)); });
      if (selL && selR) {
        var L = selL, R = selR; selL = selR = null;
        L.classList.remove("sel"); R.classList.remove("sel");
        if (L.getAttribute("data-i") === R.getAttribute("data-i") || String(pairs[+L.getAttribute("data-i")][1]) === R.textContent) {
          L.classList.add("ok"); R.classList.add("ok");
          SFX.play("tap"); buzz(15);
          setTimeout(function () { L.classList.add("gone"); R.classList.add("gone"); }, 280);
          left--;
          if (!left) setTimeout(function () { ctx.auto({ ok: true, title: hadWrong ? "Bien joué !" : "Parfait !" }); }, 380);
        } else {
          L.classList.add("bad", "shake"); R.classList.add("bad", "shake");
          setTimeout(function () { L.classList.remove("bad", "shake"); R.classList.remove("bad", "shake"); }, 450);
          if (!hadWrong) { hadWrong = true; ctx.mistake(); } else { SFX.play("bad"); buzz(40); }
        }
      }
    });
    return c;
  }
  shuffle(pairs.map(function (p, i) { return i; })).forEach(function (i) { cols[0].appendChild(mk(0, i)); });
  shuffle(pairs.map(function (p, i) { return i; })).forEach(function (i) { cols[1].appendChild(mk(1, i)); });
  a.appendChild(g);
  setMain("Vérifier", false);
  return { check: function () { return null; }, lock: function () {} };
};
