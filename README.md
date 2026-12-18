# Deutsch Weg

Appli d'apprentissage de l'allemand, style Duolingo, du niveau zéro jusqu'au B1. Pensée d'abord pour le téléphone.

- 38 unités (14 A1, 12 A2, 12 B1), 190 leçons, environ 2 050 exercices et 870 mots.
- Chaque unité : 3 leçons (avec cartes « Nouveau mot »), une répétition après chaque leçon, une histoire en dialogue, une révision, une leçon « Maîtrise » et un guide de grammaire.
- Les répétitions sont générées à partir des mots de l'unité, en priorité ceux que tu connais le moins.
- Série, cœurs, XP, objectif du jour, pratique des points faibles, liste de vocabulaire, profil et badges.
- Audio : voix allemande (de-DE) du navigateur ou du téléphone.
- Progression enregistrée dans le navigateur (export/import dans Profil).

## Structure

- `index.html` : l'interface (HTML, CSS et JS sans dépendance ni build).
- `content/index.js` : le manifeste des sections et des fichiers d'unités.
- `content/<niveau>-uNN.js` : une unité par fichier.
- `docs/SCHEMA.md` : le format des données (types d'exercices).
- `docs/CURRICULUM.md` : le programme unité par unité.

## Lancer en local

Ouvrir `index.html` dans un navigateur, ou servir le dossier : `python3 -m http.server`.
