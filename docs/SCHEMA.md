# Deutsch Weg — shared contract between the interface and the content

A Duolingo-style German course, zero → B1, for a French-speaking learner whose base language
for exercises is **English** (tips may add a short French note "🇫🇷 ..." when clearer).
Mobile-first single page (used almost only on a phone). Files:

```
index.html              # interface (UI agent)
content/index.js        # manifest (written by the lead): sections + list of unit files
content/a1-u01.js ...   # one file per unit (content agents)
```

content/index.js:
```js
window.COURSE_SECTIONS = [
  { id:"a1", title:"A1 · Débutant", cefr:"A1", color:"#58cc02",
    files:["a1-u01.js","a1-u02.js", ...] },
  { id:"a2", ... }, { id:"b1", ... }
];
```
index.html loads `content/index.js` with a plain `<script src>`, then loads every unit file
sequentially by creating `<script src="content/<file>">` elements (onload/onerror → next),
showing a progress bar. A missing/broken file is skipped; the UI shows what loaded.
Units are displayed in manifest order.

Each unit file is a plain script:
```js
(window.COURSE_UNITS = window.COURSE_UNITS || []).push({ section:"a1", /* ...Unit fields */ });
```

## Unit
```js
{
  id: "a1-u01",                       // globally unique, stable (progress is saved by id)
  title: "Hallo! Greetings",
  description: "Say hello, goodbye and your name",
  guide: {                            // the unit "Guidebook" (tips screen)
    sections: [
      { heading: "Du vs Sie", body: "Plain text, may contain **bold**. Use \n for new lines." ,
        examples: [ { de: "Wie heißt du?", en: "What's your name? (informal)" } ] }
    ]
  },
  vocab: [                            // 10–25 words per unit; UI also auto-builds practice from it
    { de: "Hallo", en: "hello", fr: "bonjour", ipa: "HA-lo" , emoji: "👋" },
    { de: "der Apfel", en: "the apple", fr: "la pomme", ipa: "dair AP-fel", emoji: "🍎" }
  ],
  lessons: [Lesson, ...]              // 4–6 lessons per unit; last lesson of a unit often kind "review"
}
```
Nouns in vocab ALWAYS carry their article (der/die/das) and, from A1 unit ~6, a plural hint
in `pl` if useful: `{ de: "der Tisch", pl: "die Tische", ... }`. `ipa` = approximate
pronunciation readable by a French/English speaker (not real IPA), e.g. "ikh HAI-se".
`emoji` optional.

## Lesson
```js
{
  id: "a1-u01-l1",          // globally unique, stable
  title: "Basics",
  kind: "lesson",           // "lesson" | "story" | "review"  (UI shows different node icons)
  exercises: [Exercise, ...] // 8–14 exercises
}
```
A `story` lesson is a short dialogue: it has `story` then exercises:
```js
{ id, title, kind: "story",
  story: { title: "Im Café", lines: [ { speaker: "Anna", de: "Hallo! Was möchtest du?", en: "Hi! What would you like?" } ] },
  exercises: [ ...comprehension questions about the story... ] }
```

## Exercise types (exact field names)

All exercises may have an optional `note` (short explanation shown after answering, correct or not).
German text in any field can be spoken by the UI with the browser's de-DE voice.

1. **mc** — multiple choice
   `{ type:"mc", prompt:"What does „Danke“ mean?", choices:["thanks","please","sorry"], answer:0 }`
   (`answer` = index into choices). Optional `speak:"Danke"` = German to read aloud on show.

2. **pick** — picture/emoji choice (Duolingo's 3-4 cards with images)
   `{ type:"pick", prompt:"Which one is „der Apfel“?", choices:[{emoji:"🍎",label:"der Apfel"},{emoji:"🍌",label:"die Banane"},{emoji:"🥛",label:"die Milch"}], answer:0 }`

3. **build** — tap words from a word bank to build the translation
   `{ type:"build", from:"en", text:"I am Anna.", answer:"Ich bin Anna", accept:["Ich heiße Anna"], extra:["du","bist"] }`
   `from:"en"` → learner builds German; `from:"de"` → text is German, learner builds English.
   The bank = words of `answer` + `extra` distractors (UI shuffles). `accept` = other correct
   sentences (UI also accepts them, comparison is case/punctuation-insensitive).

4. **type** — free typing translation
   `{ type:"type", from:"en", text:"Good morning", answer:"Guten Morgen", accept:["Morgen"] }`
   Comparison ignores case, punctuation, extra spaces; accepts ae/oe/ue/ss for ä/ö/ü/ß. UI shows
   an ä ö ü ß keyboard row.

5. **fill** — choose the missing word in a German sentence
   `{ type:"fill", text:"Ich ___ aus Frankreich.", choices:["komme","kommst","kommt"], answer:0, en:"I come from France." }`

6. **match** — tap pairs
   `{ type:"match", pairs:[["Hallo","hello"],["Tschüss","bye"],["Danke","thanks"],["Bitte","please"]] }`  (4–5 pairs)

7. **listen** — hear German (TTS), build/type what was said
   `{ type:"listen", audio:"Ich heiße Paul.", answer:"Ich heiße Paul", mode:"build", extra:["bin","du"] }`
   `mode:"build"` (word bank) or `mode:"type"`. Optional `en` translation shown after.

8. **order** — put a German sentence's words in order (word order drills: V2, verb at end...)
   `{ type:"order", words:["Ich","heute","gehe","ins Kino"], answer:"Heute gehe ich ins Kino", accept:["Ich gehe heute ins Kino"], en:"Today I'm going to the cinema." }`
   `words` may contain chunks of several words. answer uses exactly those chunks.

9. **truefalse** — for stories/reading
   `{ type:"truefalse", statement:"Anna trinkt Kaffee.", answer:true, en:"Anna drinks coffee." }`

Content writers: mix types in every lesson (at least 4 different types per lesson), progress
from recognition (pick, mc, match) to production (build, type, listen). Every new word appears
in the unit vocab. Keep sentences natural, correct German; correct umlauts and ß.

## Ajouts de décembre 2026

- Un fichier peut contenir plusieurs unités.
- Unité : `sentences: [{de, en, alt?}]` (phrases réutilisées par les leçons générées), `oldId` (ancienne unité, pour garder la progression).
- Leçon : `words` (mots introduits), `tips` (numéros des sections du guide montrées en « Point clé »).
- Les autres leçons (répétition, mémoire, dialogue, rappel…) sont générées par `tools/ui/src/app5.js`.
