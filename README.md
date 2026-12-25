# Knz – Wörter aus Kennzeichen

Kennzeichen eintippen, möglichst kurze deutsche Wörter bekommen.
**S-TH 631** → steh, Stuhl, Stroh, Strich, Estrich, Osterhase …

## Regeln
- Die Buchstaben des Kennzeichens müssen in dieser Reihenfolge im Wort vorkommen.
  Davor, dazwischen und danach dürfen beliebig viele andere stehen.
- Zahlen werden ignoriert.
- Ein E am Schluss (Elektroauto) zählt als normaler Buchstabe, ein H (Oldtimer) ebenso.
- Umlaute sind eigene Buchstaben: Ü passt nur auf ü, U nicht auf ü.
- Gebeugte Formen zählen (steht, Stühle). Eigennamen, Abkürzungen und alte
  Rechtschreibung sind so weit wie möglich ausgeschlossen.
- Kürzeste Wörter zuerst, bei gleicher Länge die gängigeren.

Wort antippen zeigt Bedeutung und Beispiele aus dem Wiktionary.

## Lokal starten und testen
```bash
npm start   # http://localhost:8000
npm test
```

## Wortliste neu bauen
```bash
apt-get install hunspell hunspell-tools
python3 tools/build_wordlist.py
```
Wörter mit 2 und 3 Buchstaben stehen handgeprüft in `tools/kurzwoerter.txt`,
Ausnahmen in `EXTRA` und `BLOCK` in `tools/build_wordlist.py`.

Quellen: [drunkbit/wortschatz](https://github.com/drunkbit/wortschatz) (MIT),
Hunspell de_DE / igerman98 (GPL),
[gambolputty/german-nouns](https://github.com/gambolputty/german-nouns) (Wiktionary, CC BY-SA),
Reihenfolge nach [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA).
Bedeutungen: [Wiktionary](https://de.wiktionary.org) (CC BY-SA).
