# Deutsch Weg

Appli d'apprentissage de l'allemand, style Duolingo, du niveau zéro jusqu'au B1. Pensée d'abord pour le téléphone.

- 114 petites unités (42 A1, 36 A2, 36 B1), 1 378 leçons, 6 à 9 mots nouveaux par unité.
- Chaque unité fait revenir ses mots dans 9 à 14 leçons : découverte, répétition, mémoire, phrases, écoute, histoire, dialogue à jouer, chrono, écriture, maîtrise.
- Les leçons « Rappel » font revenir les mots et les phrases des unités précédentes, à intervalles croissants.
- Onglet Jouer : six jeux (pêche, der/die/das, lettres mêlées, combat de boss, mémoire, chrono) sur les mots appris, au choix : tous, à revoir, les derniers ou une unité. Ces jeux reviennent aussi dans le parcours, et chaque Maîtrise est un combat de boss.
- Kartoffel, la chatte mascotte, réagit aux réponses. Les poissons gagnés servent à la nourrir et à l'habiller. Animations coupées si le téléphone demande moins de mouvement.
- Rythme conseillé : 2 leçons et 1 jeu par jour, soit environ 23 mois.
- Série, cœurs, XP, objectif du jour, pratique des points faibles, liste de vocabulaire, profil et badges.
- Audio : voix allemande (de-DE) du navigateur ou du téléphone.
- Progression enregistrée dans le navigateur (export/import dans Profil).

## Structure

- `index.html` : l'interface (HTML, CSS et JS sans dépendance), généré depuis `tools/ui/src`.
- `content/index.js` : le manifeste des sections et des fichiers d'unités.
- `content/<niveau>-uNN.js` : plusieurs unités par fichier. Fichiers générés : le A1 vient de `tools/a1/*.txt`.
- `docs/SCHEMA.md` : le format des données (types d'exercices).
- `docs/CURRICULUM.md` : le programme unité par unité.

## Lancer en local

Ouvrir `index.html` dans un navigateur, ou servir le dossier : `python3 -m http.server`.

## Modifier

- Contenu A1 : `tools/a1/*.txt`, puis `compile.js`. Interface : `tools/ui/src`, puis `build.js`. `tools/v1` garde les anciennes unités, qui servent de source.
