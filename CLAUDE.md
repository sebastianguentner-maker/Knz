# Knz – Arbeitsstand für Claude

Statische Web-App ohne Build-Schritt, geeignet für GitHub Pages. Vorbild: wordcube-solver.
Nutzer spricht Deutsch; UI-Texte und Kommentare auf Deutsch. Regeln stehen in `README.md`.

## Aufbau
- `js/solver.js` – Kennzeichen zerlegen, Teilfolgen-Suche (linear über alle Wörter, ~25 ms)
- `js/app.js` – Oberfläche; `js/wiktionary.js` – Bedeutungen (aus wordcube-solver übernommen)
- `data/words.txt` – erzeugt von `tools/build_wordlist.py`, nie von Hand ändern.
  Die Zeilenreihenfolge (Länge, dann Häufigkeit) ist die Anzeigereihenfolge.

## Offen
- Wiktionary-Abruf nur mit nachgebauter Antwort getestet (Testumgebung ohne Zugriff)
- Nicht übernommen: Passwortschutz und Fotoerkennung
