import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WordList, plateLetters, matchPositions, groupByLength } from '../js/solver.js';

// Kennzeichen zerlegen
assert.equal(plateLetters('S - TH 631'), 'sth');
assert.equal(plateLetters('s-th631'), 'sth');
assert.equal(plateLetters('S-TH 631E'), 'sthe'); // E-Auto: E zählt mit
assert.equal(plateLetters('TÜ-AB 1'), 'tüab');
assert.equal(plateLetters('TU\u0308-A 1'), 'tüa'); // zerlegter Umlaut (iOS/macOS)
assert.equal(plateLetters(' 123 - '), '');

// Reihenfolge und Abstände
assert.deepEqual(matchPositions('Strich', 'sth'), [0, 1, 5]);
assert.deepEqual(matchPositions('Osterhase', 'sth'), [1, 2, 5]);
assert.equal(matchPositions('Hast', 'sth'), null);
assert.equal(matchPositions('Bett', 'ttt'), null); // jeder Buchstabe nur einmal
assert.equal(matchPositions('Tür', 'tur'), null);  // Umlaut ist eigener Buchstabe

// Echte Wortliste
const list = new WordList(readFileSync(new URL('../data/words.txt', import.meta.url), 'utf8'));
assert.ok(list.size > 600000);
const has = new Set(list.words);
for (const w of ['Strich', 'Stroh', 'Osterhase', 'Estrich', 'Ei', 'Uhu', 'Haus', 'gegangen', 'Straße', 'Spaßvogel']) assert.ok(has.has(w), w);
for (const w of ['daß', 'Schloß', 'mußte', 'Strasse', 'km', 'Jim', 'Rita']) assert.ok(!has.has(w) && !has.has(w.toLowerCase()), w);
assert.equal(new Set(list.lower).size, list.size, 'Dubletten');
assert.ok(list.words.every((w, i) => /^[a-zäöüß]{2,20}$/i.test(w) && (!i || list.words[i - 1].length <= w.length)));

const sth = list.find('sth');
for (const w of ['Strich', 'Stroh', 'Osterhase', 'Estrich']) assert.ok(sth.includes(w), w);
assert.ok(sth.every((w) => /s.*t.*h/i.test(w)));
assert.equal(sth.length, list.words.filter((w) => /s.*t.*h/i.test(w)).length);
assert.equal(sth[0].length, 4);
assert.ok(list.find('sthe').every((w) => /s.*t.*h.*e/i.test(w)));
assert.deepEqual(list.find(''), []);
assert.deepEqual(groupByLength(['ab', 'zu', 'Uhr']), [[2, ['ab', 'zu']], [3, ['Uhr']]]);
console.log('OK');
