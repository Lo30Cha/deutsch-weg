/* ------------------- unit path: one small set of words, seen many ways ------------------- */
/*
 * A unit teaches at most 8 words (see docs/CURRICULUM.md). Its path is:
 *   Découverte → Répétition (per lesson) → Mémoire → Phrases → Écoute → Histoire → Dialogue
 *   → Rappel mots → Rappel phrases → Chrono → Écriture → Révision (if any) → Maîtrise
 * Every node except lessons, stories and reviews is generated when it starts, weakest words first.
 * "Rappel" nodes only use words and sentences of earlier units, at growing distances.
 */
var MODES = {
  rep: { t: "Répétition", ic: "dumbbell", d: "Les mêmes mots, de plus en plus difficile." },
  memory: { t: "Mémoire", ic: "game", d: "Jeu : retrouve les paires." },
  phrases: { t: "Phrases", ic: "chat", d: "Construis les phrases de l'unité." },
  listen: { t: "Écoute", ic: "speaker", d: "Comprends les mots et les phrases à l'oreille." },
  dialogue: { t: "Dialogue", ic: "chat", d: "Joue l'histoire : c'est toi qui réponds." },
  recall: { t: "Rappel · mots", ic: "loop", d: "Les mots des unités précédentes reviennent." },
  recallS: { t: "Rappel · phrases", ic: "loop", d: "Les phrases des unités précédentes reviennent." },
  fish: { t: "La pêche", ic: "hook", d: "Jeu : attrape le poisson qui porte le bon mot." },
  spell: { t: "Lettres mêlées", ic: "abc", d: "Jeu : remets les lettres dans l'ordre." },
  gender: { t: "Der, die, das", ic: "game", d: "Jeu : lance chaque nom dans le bon panier." },
  chrono: { t: "Défi chrono", ic: "timer", d: "60 secondes, un maximum de mots." },
  write: { t: "Écriture", ic: "pen", d: "Écris les phrases toi-même." },
  mastery: { t: "Maîtrise", ic: "crown", d: "Combat de boss : chaque bonne réponse lui fait mal." }
};
function mkDrill(unit, suffix, mode, focus, pool, title) {
  var d = { id: unit.id + "-" + suffix, title: title || MODES[mode].t, kind: "drill", mode: mode, mastery: mode === "mastery", exercises: [], story: null, unit: unit, focus: focus, pool: pool };
  COURSE.lessonById[d.id] = d;
  return d;
}
function addRepetition(unit) {
  var content = unit.lessons.filter(function (l) { return l.kind === "lesson"; });
  if (!content.length || unit.vocab.length < 4) return;
  var all = unit.vocab.slice(), cum = [], out = [], first = !COURSE.sections.some(function (s) { return s.units.length; });
  content.forEach(function (l, i) {
    l.newWords = l.words ? all.filter(function (w) { return l.words.indexOf(w.de) !== -1; }) : (i === 0 ? all : []);
    cum = cum.concat(l.newWords);
    out.push(l);
    out.push(mkDrill(unit, "r" + (i + 1), "rep", l.newWords, cum.slice(), content.length > 1 ? "Répétition " + (i + 1) : "Répétition"));
  });
  var at = COURSE.sections.reduce(function (n, s) { return n + s.units.length; }, 0);
  var g1 = ["memory", "fish", "spell"][at % 3];
  if (g1 === "spell" && spellable(all).length < 4) g1 = "fish";
  out.push(mkDrill(unit, "mem", g1, all, all));
  if (unit.sentences.length >= 4) out.push(mkDrill(unit, "ph", "phrases", all, all));
  out.push(mkDrill(unit, "li", "listen", all, all));
  var story = unit.lessons.filter(function (l) { return l.kind === "story"; })[0];
  if (story) { out.push(story); out.push(mkDrill(unit, "dlg", "dialogue", all, all)); }
  if (!first) { out.push(mkDrill(unit, "rc", "recall", [], [])); out.push(mkDrill(unit, "rs", "recallS", [], [])); }
  out.push(mkDrill(unit, "ch", at % 2 && nounsOf(all).length >= 5 ? "gender" : "chrono", all, all));
  if (unit.sentences.length >= 4) out.push(mkDrill(unit, "wr", "write", all, all));
  unit.lessons.forEach(function (l) { if (l.kind === "review") out.push(l); });
  out.push(mkDrill(unit, "m", "mastery", all, all));
  unit.lessons = out;
}

/* ---- before a lesson: the key point, then the new words ---- */
function introItems(l) {
  if (state.done[l.id] || l.kind !== "lesson") return [];
  var secs = (l.unit.guide && l.unit.guide.sections) || [];
  var tips = (l.tips || []).map(function (i) { return secs[i]; }).filter(Boolean).map(function (s) { return { tip: s }; });
  var ws = (l.newWords || []).filter(function (w) { return !state.words[w.de]; });
  return tips.concat(ws.map(function (w, i) { return { w: w, n: i + 1, of: ws.length }; }));
}
function genderOf(de) {
  var m = /^(der|die|das) /.exec(de || "");
  return m ? m[1] : "";
}
function showIntro(item) {
  S.phase = "intro";
  var a = $("#exArea");
  a.innerHTML = "";
  $("#lMain").scrollTop = 0;
  resetFoot();
  setMain(S.intro.length ? "Continuer" : "C'est parti !", true);
  if (item.tip) {
    var t = item.tip;
    a.appendChild(el('<div class="intro"><div class="ex-kind"><span class="new">Point clé</span></div>' +
      '<div class="tip-card"><h3>' + esc(t.heading || "") + '</h3><div class="body">' + rich(t.body || "") + "</div>" +
      (t.examples && t.examples.length ? '<div class="ex-list">' + t.examples.slice(0, 2).map(function (x) {
        return '<button class="ex-item" data-say="' + esc(x.de) + '"><span class="spk" aria-hidden="true">' + I.speaker + '</span><span><span class="de">' + esc(x.de) + '</span><br><span class="en">' + esc(x.en || "") + "</span></span></button>";
      }).join("") + "</div>" : "") + "</div></div>"));
    return;
  }
  var w = item.w, g = genderOf(w.de);
  a.appendChild(el(
    '<div class="intro">' +
    '<div class="ex-kind"><span class="new">Nouveau mot</span> ' + item.n + " / " + item.of + "</div>" +
    '<div class="intro-card' + (g ? " g-" + g : "") + '">' +
    (w.emoji ? '<div class="ie" aria-hidden="true">' + esc(w.emoji) + "</div>" : "") +
    '<button class="intro-de" data-say="' + esc(w.de) + '">' + esc(w.de) + '<span class="spk" aria-hidden="true">' + I.speaker + "</span></button>" +
    (w.ipa ? '<div class="ipa">🗣️ ' + esc(w.ipa) + "</div>" : "") +
    (w.pl ? '<div class="pl">Pluriel : <b>' + esc(w.pl) + "</b></div>" : "") +
    '<div class="tr">' + (w.en ? "<div>🇬🇧 " + esc(w.en) + "</div>" : "") + (w.fr ? "<div>🇫🇷 " + esc(w.fr) + "</div>" : "") + "</div>" +
    (g ? '<div class="gtag">' + (g === "der" ? "masculin" : g === "die" ? "féminin" : "neutre") + " · " + g + "</div>" : "") +
    "</div>" +
    '<p class="center muted intro-tip">Touche le mot pour l\'écouter, répète-le à voix haute.</p></div>'
  ));
  learnWord(w.de);
  if (state.settings.autoplay) setTimeout(function () { speak(w.de); }, 200);
}

/* ---- exercises about one word ---- */
function allVocabUpTo(unit) {
  var out = [];
  COURSE.units.forEach(function (u) { if (u.index <= unit.index) out = out.concat(u.vocab); });
  return out;
}
function drillDistract(w, k, field, pools) {
  var used = {}; used[w[field]] = 1;
  var res = [];
  for (var p = 0; p < pools.length && res.length < k; p++) {
    shuffle(pools[p].slice()).forEach(function (o) {
      if (res.length >= k || !o || !o[field] || used[o[field]] || o.de === w.de || (o.en && o.en === w.en)) return;
      used[o[field]] = 1; res.push(o);
    });
  }
  return res;
}
function wordNote(w) { return ((w.fr ? "🇫🇷 " + w.fr : "") + (w.pl ? " · pluriel : " + w.pl : "")) || undefined; }
/* "mein / meine" and "Ich heiße …" cannot be dictated or typed literally */
function isPattern(w) { return /[\/…]/.test(w.de); }
function exRecognise(w, pools) {
  if (w.emoji && Math.random() < 0.6) {
    var ds = drillDistract(w, 3, "emoji", pools);
    if (ds.length >= 2) {
      var ch = shuffle([w].concat(ds));
      return { type: "pick", prompt: "Quelle image correspond à „" + w.de + "“ ?", choices: ch.map(function (o) { return { emoji: o.emoji, label: o.de }; }), answer: ch.indexOf(w) };
    }
  }
  var d2 = drillDistract(w, 3, "en", pools);
  var c2 = shuffle([w].concat(d2));
  return { type: "mc", prompt: "Que veut dire „" + w.de + "“ ?", speak: w.de, choices: c2.map(function (o) { return o.en; }), answer: c2.indexOf(w) };
}
function exArticle(w) {
  var g = genderOf(w.de), noun = w.de.slice(4);
  if (!g || !/^[A-ZÄÖÜ]/.test(noun)) return null;
  var ch = ["der", "die", "das"];
  return { type: "fill", text: "___ " + noun, choices: ch, answer: ch.indexOf(g), en: w.en, note: "Apprends toujours le nom avec son article : " + w.de + (w.pl ? " (pluriel : " + w.pl + ")" : "") + "." };
}
function exProduce(w, pools, level) {
  /* level 0: choose the German word; 1: listen and write; 2: write from English */
  if (level === 1 && !isPattern(w)) return { type: "listen", audio: w.de, answer: w.de, mode: "type", en: w.en || w.fr };
  if (level === 2) {
    return { type: "type", from: "en", text: w.en, answer: w.de, accept: / \/ /.test(w.de) ? w.de.split(" / ") : [], note: wordNote(w) };
  }
  var ch = shuffle([w].concat(drillDistract(w, 3, "de", pools)));
  return { type: "mc", prompt: "Comment dit-on « " + w.en + " » en allemand ?", choices: ch.map(function (o) { return o.de; }), answer: ch.indexOf(w), note: wordNote(w) };
}

/* ---- exercises about one sentence {de, en, alt} ---- */
function wordCount(s) { return tokens(s).length; }
function startHint(s) {
  /* German allows several word orders: say how the expected one starts */
  if (s.alt && s.alt.length) return undefined;
  var m = /^(Am|Im|In|Um|Heute|Morgen|Jetzt|Dann|Leider|Vielleicht|Manchmal|Oft|Immer|Hier|Zu|Nach|Gestern|Letzte\S*|Seit|Wenn|Weil|Als|Obwohl|Bevor|Nachdem|Während|Trotz|Wegen)\b/.exec(s.de);
  return m ? "commence par « " + m[1] + " »" : undefined;
}
function sentenceExtras(s, bank) {
  var used = {};
  [s.de].concat(s.alt || []).forEach(function (x) { norm(x).split(" ").forEach(function (t) { used[t] = 1; }); });
  used.sie = 1;
  var out = [];
  shuffle(bank.slice()).forEach(function (o) {
    shuffle(tokens(o.de)).forEach(function (t) { var n = norm(t); if (out.length < 2 && n && !used[n]) { used[n] = 1; out.push(t); } });
  });
  return out;
}
function exSentence(s, how, bank) {
  if (how === "listen") return { type: "listen", audio: s.de, answer: s.de, mode: "build", extra: sentenceExtras(s, bank), en: s.en };
  if (how === "type" && wordCount(s.de) <= 8) return { type: "type", from: "en", text: s.en, answer: s.de, accept: s.alt || [], hint: startHint(s) };
  return { type: "build", from: "en", text: s.en, answer: s.de, accept: s.alt || [], extra: sentenceExtras(s, bank), hint: startHint(s) };
}

/* ---- node generators ---- */
function byWeak(list) {
  return list.map(function (w) { return { w: w, s: wordEff(state.words[w.de]) + Math.random() * 0.8 }; })
    .sort(function (a, b) { return a.s - b.s; }).map(function (o) { return o.w; });
}
/* earlier units, near ones and far ones, so that words come back at growing intervals */
function recallUnits(unit) {
  var out = [], seen = {};
  [1, 2, 3, 5, 8, 13, 21, 34, 55].forEach(function (d) {
    var u = COURSE.units[unit.index - d];
    if (u && !seen[u.id]) { seen[u.id] = 1; out.push(u); }
  });
  return out;
}
function genDrill(l) {
  var u = l.unit, items = [];
  var pools = [l.pool, u.vocab, allVocabUpTo(u)];
  var add = function (ex, w, unit) { if (!ex) return; if (w) ex._words = [w.de]; items.push({ ex: ex, unit: unit || u }); };
  var matchOf = function (ws) {
    var seen = {};
    ws = ws.filter(function (w) { if (!w.en || seen[w.en]) return false; seen[w.en] = 1; return true; }).slice(0, 5);
    if (ws.length >= 4) items.push({ unit: u, ex: { type: "match", pairs: ws.map(function (w) { return [w.de, w.en]; }), _words: ws.map(function (w) { return w.de; }) } });
  };
  var m = l.mode;
  l.focus.forEach(function (w) { learnWord(w.de); });
  if (m === "rep") {
    var f = byWeak(l.focus).slice(0, 8), older = byWeak(l.pool.filter(function (w) { return l.focus.indexOf(w) === -1; })).slice(0, 2);
    shuffle(f.slice()).forEach(function (w) { add(exRecognise(w, pools), w); });
    matchOf(shuffle(f.concat(older)));
    shuffle(f.concat(older)).forEach(function (w) { add((Math.random() < 0.4 && exArticle(w)) || exProduce(w, pools, 0), w); });
    f.slice(0, 5).forEach(function (w, i) { add(exProduce(w, pools, i % 2 ? 1 : 2), w); });
  } else if (m === "gender") {
    add({ type: "gender", words: l.pool });
  } else if (m === "memory" || m === "fish" || m === "spell") {
    add({ type: m, words: m === "memory" ? shuffle(l.pool.filter(function (w) { return !isPattern(w); })).slice(0, 6) : l.pool });
    shuffle(l.pool.slice()).slice(0, 6).forEach(function (w, i) { add(exProduce(w, pools, i % 2), w); });
  } else if (m === "phrases") {
    var ss = shuffle(u.sentences.slice()).slice(0, 10);
    ss.forEach(function (s, i) { add(exSentence(s, i < 3 ? "listen" : "build", u.sentences)); });
    ss.slice(0, 2).forEach(function (s) { add(exSentence(s, "type", u.sentences)); });
  } else if (m === "listen") {
    shuffle(l.pool.filter(function (w) { return !isPattern(w); })).slice(0, 6).forEach(function (w) {
      var ch = shuffle([w].concat(drillDistract(w, 3, "en", pools)));
      add({ type: "mc", prompt: "🎧 Écoute : que veut dire ce mot ?", hear: w.de, choices: ch.map(function (o) { return o.en; }), answer: ch.indexOf(w), note: w.de }, w);
    });
    shuffle(u.sentences.slice()).slice(0, 5).forEach(function (s) { add(exSentence(s, "listen", u.sentences)); });
    shuffle(l.pool.filter(function (w) { return !isPattern(w); })).slice(0, 3).forEach(function (w) { add(exProduce(w, pools, 1), w); });
  } else if (m === "dialogue") {
    items = genDialogue(u);
  } else if (m === "recall") {
    var ru = recallUnits(u), picks = [], seen = {};
    var push = function (w, un) { if (w && !seen[w.de]) { seen[w.de] = 1; picks.push({ w: w, u: un }); } };
    ru.forEach(function (x) { byWeak(x.vocab).slice(0, 2).forEach(function (w) { push(w, x); }); });
    for (var k = 2; k < 8 && picks.length < 13; k++) ru.forEach(function (x) { if (picks.length < 13) push(byWeak(x.vocab)[k], x); });
    matchOf(picks.map(function (p) { return p.w; }));
    picks.slice(0, 13).forEach(function (p) {
      learnWord(p.w.de);
      var e = wordEff(state.words[p.w.de]);
      add((Math.random() < 0.25 && exArticle(p.w)) || (e <= 0 ? exRecognise(p.w, pools) : exProduce(p.w, pools, e === 1 ? Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2))), p.w, p.u);
    });
  } else if (m === "recallS") {
    var rs = recallUnits(u).filter(function (x) { return x.sentences.length; }), n = Math.max(1, Math.ceil(10 / Math.max(1, rs.length)));
    rs.forEach(function (x) {
      shuffle(x.sentences.slice()).slice(0, n).forEach(function (s, i) { if (items.length < 10) add(exSentence(s, ["build", "listen", "type"][(items.length + i) % 3], x.sentences), null, x); });
    });
  } else if (m === "chrono") {
    var extra = learnedVocab().map(function (x) { return x.w; }).filter(function (w) { return l.pool.indexOf(w) === -1; }).slice(-14);
    add({ type: "blitz", words: l.pool.concat(extra), id: u.id });
  } else if (m === "write") {
    byWeak(l.pool).slice(0, 4).forEach(function (w) { add(exProduce(w, pools, 2), w); });
    shuffle(u.sentences.slice()).slice(0, 7).forEach(function (s) { add(exSentence(s, "type", u.sentences)); });
  } else {
    byWeak(l.pool).slice(0, 8).forEach(function (w, i) { add((i % 3 === 0 && exArticle(w)) || exProduce(w, pools, 1 + i % 2), w); });
    shuffle(u.sentences.slice()).slice(0, 6).forEach(function (s, i) { add(exSentence(s, ["listen", "build", "type"][i % 3], u.sentences)); });
    items = shuffle(items);
  }
  items.forEach(function (x, i) { if (!x.key) x.key = "drill" + i; });
  return items;
}
function genDialogue(u) {
  var st = u.lessons.filter(function (l) { return l.kind === "story"; })[0], out = [], short = [];
  if (!st) return out;
  var L = st.story.lines;
  L.forEach(function (line, i) {
    if (!i || line.speaker === "Kartoffel" || wordCount(line.de) < 2) return;
    var s = { de: line.de, en: line.en }, prev = { speaker: L[i - 1].speaker, de: L[i - 1].de };
    var ex = exSentence(s, "build", L); ex.prev = prev; ex.me = line.speaker;
    out.push({ ex: ex, unit: u });
    if (wordCount(line.de) <= 6) { var t = exSentence(s, "type", L); t.prev = prev; t.me = line.speaker; short.push({ ex: t, unit: u }); }
  });
  return out.slice(0, 9).concat(shuffle(short).slice(0, 3));
}
function replyContext(ex, area) {
  if (ex.prev) {
    area.appendChild(el('<div class="reply">' + faceHtml(ex.prev.speaker) + '<div class="rb"><b>' + esc(ex.prev.speaker) + '</b><div class="speech">' + sayHtml(ex.prev.de) + "</div></div></div>"));
    area.appendChild(el('<div class="reply-me">' + faceHtml(ex.me) + '<span>Tu joues <b>' + esc(ex.me) + "</b>. Réponds :</span></div>"));
    if (state.settings.autoplay) setTimeout(function () { speak(ex.prev.de); }, 200);
  }
}

/* ---- games ---- */
KIND_LABEL.memory = "Mémoire : retrouve les paires";
KIND_LABEL.blitz = "Défi chrono";
RENDER.memory = function (ex, ctx) {
  var cards = [];
  ex.words.forEach(function (w, i) { cards.push({ i: i, de: true, t: w.de }); cards.push({ i: i, de: false, t: w.en, e: w.emoji }); });
  var g = el('<div class="memory"></div>'), open = [], left = ex.words.length, moves = 0, busy = false;
  shuffle(cards).forEach(function (c) {
    var b = el('<button class="mcard" aria-label="Carte cachée"><span class="f"></span></button>');
    b.addEventListener("click", function () {
      if (S.phase !== "answer" || busy || b.classList.contains("up")) return;
      b.classList.add("up"); b.setAttribute("aria-label", c.t);
      b.firstChild.innerHTML = c.de ? "<b>" + esc(c.t) + "</b>" : (c.e ? '<span class="em">' + esc(c.e) + "</span>" : "") + "<span>" + esc(c.t) + "</span>";
      if (c.de) speak(c.t); else SFX.play("tap");
      open.push({ c: c, b: b });
      if (open.length < 2) return;
      moves++;
      var a = open[0], z = open[1]; open = [];
      if (a.c.i === z.c.i) {
        a.b.classList.add("ok"); z.b.classList.add("ok"); buzz(15); left--;
        touchWord(ex.words[a.c.i].de, true);
        if (!left) setTimeout(function () { ctx.auto({ ok: true, noTouch: true, title: "Trouvé en " + moves + " coups !" }); }, 500);
        return;
      }
      busy = true;
      setTimeout(function () { [a, z].forEach(function (x) { x.b.classList.remove("up"); x.b.firstChild.innerHTML = ""; x.b.setAttribute("aria-label", "Carte cachée"); }); busy = false; }, 900);
    });
    g.appendChild(b);
  });
  ctx.area.appendChild(g);
  return { check: function () { return null; } };
};
RENDER.blitz = function (ex, ctx) {
  var session = S, total = window.DW_BLITZ || 60, best = state.chrono[ex.id] || 0, score = 0, started = false, end = 0, cur = null, missed = {}, last = null, over = false;
  var box = el('<div class="blitz"><div class="btop"><span class="bt">' + total + ' s</span><span class="bs">0</span></div><div class="bbar"><i></i></div>' +
    '<div class="bword">Prêt ?</div><p class="center muted">Touche la bonne traduction. Record : ' + best + '</p><div class="bans"></div></div>');
  ctx.area.appendChild(box);
  var ans = $(".bans", box);
  function next() {
    var pool = ex.words.filter(function (w) { return w !== last; });
    cur = last = pool[Math.floor(Math.random() * pool.length)];
    $(".bword", box).textContent = cur.de;
    ans.innerHTML = "";
    shuffle([cur].concat(drillDistract(cur, 1, "en", [ex.words]))).forEach(function (o) {
      var b = el('<button class="choice"></button>'); b.textContent = o.en;
      b.addEventListener("click", function () {
        if (over || S !== session) return;
        var ok = o === cur;
        touchWord(cur.de, ok);
        if (ok) { score++; SFX.play("tap"); } else { missed[cur.de] = cur; SFX.play("bad"); buzz(40); end -= 2000; }
        $(".bs", box).textContent = score;
        next();
      });
      ans.appendChild(b);
    });
  }
  function finish() {
    over = true;
    var rec = score > best;
    if (rec) state.chrono[ex.id] = score;
    Object.keys(missed).slice(0, 5).forEach(function (k, i) {
      var e = exProduce(missed[k], [ex.words], 0); e._words = [k];
      S.queue.push({ ex: e, unit: S.item.unit, key: "bz" + i }); S.total++;
    });
    ans.innerHTML = "";
    ctx.auto({ ok: true, noTouch: true, title: score + " mots" + (rec ? ", nouveau record !" : " !") });
  }
  function tick() {
    if (over || S !== session || !document.body.contains(box)) return;
    var ms = Math.max(0, end - Date.now());
    $(".bt", box).textContent = Math.ceil(ms / 1000) + " s";
    $(".bbar i", box).style.width = (100 * ms / (total * 1000)) + "%";
    if (!ms) finish(); else setTimeout(tick, 100);
  }
  var go1 = el('<button class="btn blue">Lancer le chrono</button>');
  go1.addEventListener("click", function () { if (started) return; started = true; end = Date.now() + total * 1000; next(); tick(); });
  ans.appendChild(go1);
  return { check: function () { return null; } };
};

/* ---- rhythm: two lessons and one practice a day ---- */
var PLAN_LESSONS = 2;
function todayPlan() {
  if (state.plan.d !== dayKey()) state.plan = { d: dayKey(), l: 0, p: 0 };
  return state.plan;
}
function planHtml() {
  var p = todayPlan(), dots = "";
  for (var i = 0; i < PLAN_LESSONS; i++) dots += '<span class="pd' + (p.l > i ? " on" : "") + '">' + (p.l > i ? I.check : "") + "Leçon " + (i + 1) + "</span>";
  var full = p.l >= PLAN_LESSONS && p.p;
  return '<div class="plan"><b>' + (p.l >= PLAN_LESSONS && p.p ? (state.gift === dayKey() ? "Journée complète, bravo !" : "Ton coffre est prêt !") : "Aujourd'hui") + '</b><div class="pds">' + dots +
    '<button class="pd' + (p.p ? " on" : "") + '" data-planp>' + (p.p ? I.check : "") + 'Un jeu</button><button class="gift' + (full && state.gift !== dayKey() ? " ready" : "") + '" data-gift' + (full && state.gift !== dayKey() ? "" : " disabled") + ' aria-label="Coffre du jour">' + chestSvg() + "</button></div></div>";
}
function endEstimate() {
  var left = COURSE.lessons.filter(function (l) { return !isDone(l); }).length;
  if (!left) return "";
  var d = addDays(new Date(), Math.ceil(left / PLAN_LESSONS));
  var M = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  return "À " + PLAN_LESSONS + " leçons par jour, tu termines vers " + M[d.getMonth()] + " " + d.getFullYear() + ".";
}

/* ---- saved progress from the first version of the course ---- */
function migrateContent() {
  if (state.contentV >= 2) return;
  state.contentV = 2;
  var hadA1 = Object.keys(state.done).some(function (k) { return /^a1-u/.test(k); }) || Object.keys(state.skipped).some(function (k) { return /^a1-u/.test(k); });
  var skipped = state.skipped, open = hadA1;
  state.skipped = {};
  COURSE.units.forEach(function (u) {
    if (u.oldId && skipped[u.oldId]) state.skipped[u.id] = true;
    if (u.section.id === "a1") {
      /* a new unit counts as passed when its words were already learned */
      open = open && u.vocab.filter(function (w) { return state.words[w.de]; }).length >= u.vocab.length - 1;
      if (open) state.skipped[u.id] = true;
    }
  });
  save();
}
