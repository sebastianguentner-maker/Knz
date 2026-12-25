// Kennzeichen zerlegen und passende Wörter finden.
// Läuft im Browser und in Node (für Tests).

/**
 * Buchstaben eines Kennzeichens in Kleinschreibung. Ziffern, Leerzeichen und
 * Striche entfallen; ein E (oder H) am Ende zählt als normaler Buchstabe.
 */
export function plateLetters(plate) {
  return (plate.normalize('NFC').toLowerCase().match(/[a-zäöü]/g) || []).join('');
}

/**
 * Stellen in `word`, an denen die Buchstaben der Reihe nach vorkommen,
 * oder null. Umlaute sind eigene Buchstaben: A passt nicht auf Ä.
 */
export function matchPositions(word, letters) {
  const w = word.toLowerCase();
  const pos = [];
  let from = 0;
  for (const l of letters) {
    const i = w.indexOf(l, from);
    if (i < 0) return null;
    pos.push(i);
    from = i + 1;
  }
  return pos;
}

/** Wortliste aus dem Text von data/words.txt (kurz -> lang, gängige zuerst). */
export class WordList {
  constructor(text) {
    this.words = text.split('\n').filter(Boolean);
    this.lower = this.words.map((w) => w.toLowerCase());
  }

  get size() { return this.words.length; }

  /** Alle passenden Wörter in der Reihenfolge der Liste, also kürzeste zuerst. */
  find(letters) {
    if (!letters) return [];
    const result = [];
    outer: for (let i = 0; i < this.lower.length; i++) {
      const w = this.lower[i];
      let from = 0;
      for (const l of letters) {
        from = w.indexOf(l, from) + 1;
        if (!from) continue outer;
      }
      result.push(this.words[i]);
    }
    return result;
  }
}

/** Treffer nach Wortlänge gruppieren: [[Länge, Wörter], ...] aufsteigend. */
export function groupByLength(words) {
  const groups = new Map();
  for (const w of words) {
    if (!groups.has(w.length)) groups.set(w.length, []);
    groups.get(w.length).push(w);
  }
  return [...groups].sort((a, b) => a[0] - b[0]);
}
