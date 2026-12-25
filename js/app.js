import { WordList, plateLetters, matchPositions, groupByLength } from './solver.js';
import { lookupWord, externalLinks } from './wiktionary.js';

const $ = (id) => document.getElementById(id);
const PLATE_KEY = 'knz-plate';
const PAGE = 60;        // Wörter je Länge, bevor "mehr" erscheint
const OPEN_GROUPS = 3;  // so viele Längen sind anfangs aufgeklappt

let list = null;
let letters = '';
let selected = null;

/* ---------------- Wortliste ---------------- */

async function loadWords() {
  $('retry').hidden = true;
  $('status').textContent = 'Wörter werden geladen …';
  try {
    const res = await fetch('data/words.txt');
    if (!res.ok) throw new Error('Status ' + res.status);
    list = new WordList(await res.text());
    $('status').textContent = `${list.size.toLocaleString('de-DE')} Wörter`;
    update();
  } catch (err) {
    $('status').textContent = `Wortliste konnte nicht geladen werden (${err.message}).`;
    $('retry').hidden = false;
  }
}

/* ---------------- Suche ---------------- */

function update() {
  letters = plateLetters($('plate').value);
  $('letters').textContent = letters
    ? 'Gesucht: ' + [...letters.toUpperCase()].join(' … ')
    : 'Zahlen werden ignoriert, die Reihenfolge der Buchstaben bleibt.';
  $('results-card').hidden = !letters || !list;
  if (!letters || !list) return;

  const words = list.find(letters);
  $('results').replaceChildren();
  $('best').replaceChildren();
  if (!words.length) {
    $('summary').textContent = 'Kein Wort gefunden.';
    return;
  }
  const groups = groupByLength(words);
  $('summary').textContent = `${words.length.toLocaleString('de-DE')} ${words.length === 1 ? 'Wort' : 'Wörter'} gefunden. Am kürzesten:`;
  $('best').append(wordButton(words[0], 'best-word'));
  groups.forEach(([len, items], i) => $('results').append(groupElement(len, items, i < OPEN_GROUPS)));
}

/** Wort mit hervorgehobenen Kennzeichen-Buchstaben. */
function marked(word) {
  const hits = new Set(matchPositions(word, letters));
  const frag = document.createDocumentFragment();
  [...word].forEach((c, i) => {
    if (!hits.has(i)) return frag.append(c);
    const m = document.createElement('mark');
    m.textContent = c;
    frag.append(m);
  });
  return frag;
}

function wordButton(word, className) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.append(marked(word));
  b.addEventListener('click', () => openDetail(word));
  return b;
}

function groupElement(len, items, open) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = `${len} Buchstaben `;
  const count = document.createElement('span');
  count.className = 'muted';
  count.textContent = `(${items.length.toLocaleString('de-DE')})`;
  summary.append(count);
  const chips = document.createElement('div');
  chips.className = 'chips';
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'more';
  let shown = 0;
  const showMore = () => {
    chips.append(...items.slice(shown, shown + PAGE).map((w) => wordButton(w, 'chip')));
    shown = Math.min(shown + PAGE, items.length);
    more.hidden = shown >= items.length;
    more.textContent = `Mehr anzeigen (noch ${(items.length - shown).toLocaleString('de-DE')})`;
  };
  more.addEventListener('click', showMore);
  // Zugeklappte Gruppen erst beim Öffnen füllen
  details.addEventListener('toggle', () => { if (details.open && !shown) showMore(); });
  if (open) { showMore(); details.open = true; }
  details.append(summary, chips, more);
  return details;
}

/* ---------------- Wort-Details ---------------- */

async function openDetail(word) {
  selected = word;
  $('detail-title').replaceChildren(marked(word));
  $('detail-sub').textContent = `${word.length} Buchstaben`;
  $('detail-links').innerHTML = 'Nachschlagen: ' + externalLinks(word)
    .map((l) => `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`).join('');
  const def = $('detail-def');
  def.innerHTML = '<p class="muted">Bedeutung wird geladen …</p>';
  if (!$('detail').open) $('detail').showModal();
  let html;
  try {
    const entries = await lookupWord([word]);
    html = entries.length ? entries.map(renderEntry).join('')
      : '<p class="muted">Keine Bedeutung im Wiktionary gefunden. Probiere die Links unten.</p>';
  } catch (err) {
    html = `<p class="muted">Bedeutung konnte nicht geladen werden (${escapeHtml(err.message)}). Bist du online?</p>`;
  }
  if (selected === word) def.innerHTML = html;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderEntry(e) {
  const from = e.inflectedFrom ? `<p class="muted">„${escapeHtml(e.inflectedFrom)}“ ist eine Form von <strong>${escapeHtml(e.title)}</strong>.</p>` : '';
  const types = e.types.length ? `<p class="muted">${escapeHtml(e.types.join(' · '))}</p>` : '';
  const items = (xs) => xs.map((m) => `<li>${m.num ? `<span class="muted">[${escapeHtml(m.num)}]</span> ` : ''}${escapeHtml(m.text)}</li>`).join('');
  const examples = e.examples.length ? `<h4>Beispiele</h4><ul class="examples">${items(e.examples.slice(0, 4))}</ul>` : '';
  return `<div class="entry"><h3>${escapeHtml(e.title)}</h3>${from}${types}<h4>Bedeutung</h4><ul>${items(e.meanings.slice(0, 8))}</ul>${examples}</div>`;
}

/* ---------------- Start ---------------- */

let timer = 0;
$('plate').value = localStorage.getItem(PLATE_KEY) || '';
$('plate').addEventListener('input', () => {
  localStorage.setItem(PLATE_KEY, $('plate').value);
  clearTimeout(timer);
  timer = setTimeout(update, 150);
});
$('plate-form').addEventListener('submit', (e) => {
  e.preventDefault();
  $('plate').blur(); // Handy-Tastatur schließen
});
$('clear').addEventListener('click', () => {
  $('plate').value = '';
  localStorage.removeItem(PLATE_KEY);
  update();
  $('plate').focus();
});
$('retry').addEventListener('click', loadWords);
$('detail').addEventListener('click', (e) => {
  if (e.target === $('detail') || e.target.closest('[data-close]')) $('detail').close();
});
update();
loadWords();
