#!/usr/bin/env python3
"""Baut data/words.txt, die Wortliste der App.

Quellen (werden nach tools/.cache heruntergeladen):
  1. drunkbit/wortschatz  (MIT)  - ~590.000 Wortformen inkl. Beugungen
  2. Hunspell de_DE (igerman98, GPL) via npm-Paket dictionary-de,
     mit `unmunch` zu allen Formen erweitert und mit `hunspell` geprüft
  3. gambolputty/german-nouns (Wiktionary, CC BY-SA) - alle Deklinationsformen
     der Substantive; liefert außerdem die Liste der Eigennamen
     (Vornamen, Nachnamen, Orte, ...), die herausgefiltert werden.

Benötigt: curl, npm, unmunch und hunspell (apt-get install hunspell hunspell-tools).

  4. hermitdave/FrequencyWords (CC BY-SA) - Häufigkeit in Filmuntertiteln,
     nur für die Reihenfolge

Ausgabe: eine Zeile pro Wort in Originalschreibweise, 2 bis 20 Buchstaben,
sortiert nach Länge, dann Häufigkeit. Die App zeigt die Treffer in genau
dieser Reihenfolge.

Auswahl:
  - 2-3 Buchstaben: nur die handgeprüfte Liste tools/kurzwoerter.txt
  - 4-6 Buchstaben: Hunspell (kleingeschrieben) oder Wiktionary-Substantiv
  - ab 7 Buchstaben: alle Quellen
  - alte Rechtschreibung (Schloß, mußte) und ss statt ß (Strasse) entfallen
"""
import csv, glob, os, re, subprocess, sys, tarfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", ".cache")
OUT = os.path.join(ROOT, "data", "words.txt")
os.makedirs(CACHE, exist_ok=True)
ENV = dict(os.environ, LANG="C.UTF-8", LC_ALL="C.UTF-8")

WORTSCHATZ = "https://raw.githubusercontent.com/drunkbit/wortschatz/main/wortliste/original/_alle.txt"
NOUNS = "https://raw.githubusercontent.com/gambolputty/german-nouns/main/german_nouns/nouns.csv"
NAME_POS = {"Toponym", "Vorname", "Nachname", "Eigenname", "Straßenname", "Abkürzung"}
FREQ = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_full.txt"
SHORT = os.path.join(ROOT, "tools", "kurzwoerter.txt")
# Gültig, aber Hunspell unbekannt
EXTRA = set("""rauf rein runter rüber raus moin sorry hüpf hepp hoppla autsch servus hopp naja oha igitt
stehn gehn sehn läuft lässt""".split())
# Abkürzungen und Technikkürzel, die Hunspell kennt, sowie rassistische Schimpfwörter
BLOCK = set("nsec msec cmos ctrl http xoff unkt fibu ecus bzgl evtl inkl exkl esther".split())
BLOCK_PARTS = ("nigger",)
OLD_RE = re.compile("schluß|fluß|schuß|prozeß|kongreß|haß|häßlich|nuß|nüß|kuß|küß|(?<!s)paß(?!en)|faß(?!en)|(?<!ge)fäß"
                    "|riß|biß(?!en)|bißchen|schloß|(?<!g)roß(?=$|haar)|gewiß|bewußt|mußt|müßt|wußt|wüßt|laß(?!en)|läßt|guß|freßt|(?<![a-zäöü])eßt|meß"
                    "|preß|eßbar|streß|imbiß|ausschuß|verlaß|anlaß|einlaß|erlaß|abriß|beeinflußbar|mißt|miß")
WORD_RE = re.compile(r"^[A-Za-zÄÖÜäöüß]+$")


def fetch(url, name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        print("lade", url, file=sys.stderr)
        subprocess.run(["curl", "-sfL", "-o", path, url], check=True)
    return path


def hunspell_ok(words, dic):
    """Gibt die Wörter zurück, die hunspell als korrekt akzeptiert (parallel)."""
    words = list(words)

    def run(chunk):
        p = subprocess.run(["hunspell", "-d", dic, "-i", "utf-8", "-G"], input="\n".join(chunk),
                           capture_output=True, text=True, env=ENV, check=True)
        return p.stdout.split()

    n = os.cpu_count() or 1
    with ThreadPoolExecutor(n) as pool:
        return {w for part in pool.map(run, [words[i::n] for i in range(n)]) for w in part}


def hunspell_forms():
    d = os.path.join(CACHE, "dictionary-de")
    if not os.path.exists(os.path.join(d, "de.dic")):
        os.makedirs(d, exist_ok=True)
        subprocess.run(["npm", "pack", "dictionary-de@3", "--silent", "--pack-destination", d], check=True)
        tgz = glob.glob(os.path.join(d, "dictionary-de-*.tgz"))[0]
        with tarfile.open(tgz) as t:
            for m in ("package/index.dic", "package/index.aff"):
                t.extract(m, d, filter="data")
        os.rename(os.path.join(d, "package/index.dic"), os.path.join(d, "de.dic"))
        os.rename(os.path.join(d, "package/index.aff"), os.path.join(d, "de.aff"))
    dic = os.path.join(d, "de")
    raw = subprocess.run(["unmunch", dic + ".dic", dic + ".aff"], capture_output=True, env=ENV).stdout
    cand = {w for w in raw.decode("utf-8", "ignore").split() if WORD_RE.match(w)}
    ok = hunspell_ok(sorted(cand), dic)
    # Kleingeschriebene Substantive prüfen wir noch einmal großgeschrieben
    rest = [w[0].upper() + w[1:] for w in cand - ok if w[0].islower()]
    ok |= hunspell_ok(rest, dic)
    return ok


def noun_data():
    common, names = set(), set()
    with open(fetch(NOUNS, "nouns.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            pos = set(row["pos"].split(","))
            forms = {v for k, v in row.items() if k not in ("lemma", "pos") and not k.startswith("genus") and v}
            forms.add(row["lemma"])
            forms = {w for w in forms if WORD_RE.match(w)}
            (names if pos & NAME_POS else common).update(forms)
    return common, names


def wrong_spelling(words, known):
    """Wörter mit falschem ß/ss (alte bzw. Schweizer Schreibung): nicht in
    `known` (Hunspell), wohl aber die Variante mit getauschtem ß/ss."""
    bad = set()
    for w in words:
        if w in known or not ("ß" in w or "ss" in w):
            continue
        parts = re.split("ß|ss", w)
        variants = {""}
        for i, part in enumerate(parts):
            variants = {v + sep + part for v in variants for sep in (("ß", "ss") if i else ("",))}
        if (variants - {w}) & known:
            bad.add(w)
        # Seit 1996 steht nach kurzem Vokal nie ß: diese Stämme sind immer alt
        elif OLD_RE.search(w):
            bad.add(w)
    return bad


def main():
    with open(fetch(WORTSCHATZ, "wortschatz.txt"), encoding="utf-8") as f:
        ws = {l.strip() for l in f if WORD_RE.match(l.strip())}
    hs = hunspell_forms()
    common, names = noun_data()
    dic = os.path.join(CACHE, "dictionary-de", "de")
    # Abkürzungen mit Großbuchstaben im Wort (ABC, UStG, eBay ...) raus
    plain = lambda words: {w for w in words if not any(c.isupper() for c in w[1:])}
    ws, hs, common = plain(ws), plain(hs), plain(common)
    nouns = {w.lower() for w in common if w[0].isupper()}

    words = {w.lower() for w in ws | hs | common} | EXTRA
    words = {w for w in words if 4 <= len(w) <= 20}
    # Eigennamen raus, außer es gibt auch ein normales Wort dieser Form (Rose)
    words -= {w.lower() for w in names} - nouns - {w for w in hs if w[0].islower()}
    # Kurze Wörter strenger prüfen
    short = {w for w in words if len(w) <= 6}
    lower_ok = hunspell_ok(sorted(short), dic)
    words -= {w for w in short if w not in lower_ok and w not in nouns and w not in EXTRA}
    words -= wrong_spelling(words, {w.lower() for w in hs})
    words = {w for w in words if w not in BLOCK and not any(p in w for p in BLOCK_PARTS)}

    # Schreibweise: groß, wenn Substantiv oder nur großgeschrieben bekannt
    small = {w for w in ws | hs if w[0].islower()} | EXTRA
    out = {w.capitalize() if w in nouns or w not in small else w for w in words}
    with open(SHORT, encoding="utf-8") as f:
        out |= {w for l in f if not l.startswith("#") for w in l.split()}

    freq = {}
    with open(fetch(FREQ, "freq.txt"), encoding="utf-8") as f:
        for l in f:
            w, _, n = l.rpartition(" ")
            freq[w] = int(n)
    lines = sorted(out, key=lambda w: (len(w), -freq.get(w.lower(), 0), w.lower()))
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("wörter:", len(lines), "->", OUT, file=sys.stderr)


if __name__ == "__main__":
    main()
