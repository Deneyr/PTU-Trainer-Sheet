'use strict';

// Compares entries of rules data. An entry is {kind, key, name, group, fields}: a field is a text, or a list whose order doesn't matter.

const FRACTIONS = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' };
const NOTHING = new Set(['', 'none', '-', 'n/a']);

// Text without the markup of the reference site: [[status:Rage]](Enraged) reads "Enraged".
function plain(text) {
  return String(text).replace(/\[\[\w+:([^\]]+)\]\](?:\(([^)]+)\))?/g, (_, name, shown) => shown || name).replace(/<[^>]+>|\{\{[^}]+\}\}/g, '').replace(/\r/g, '').trim();
}

// What a text says, without its presentation: case, quotes, dashes, bullets and punctuation. Signs and figures are kept.
function tokens(text) {
  return plain(text).replace(/[½¼¾⅓⅔⅛]/g, sign => FRACTIONS[sign]).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[‐‑‒–—−]/g, '-').replace(/[’‘`]/g, "'").replace(/×/g, 'x').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(^|[^\d.])\.(?=\d)/g, '$10.').replace(/(\d\.\d*?)0+(?!\d)/g, '$1').replace(/(\d)\.(?=%)/g, '$1').replace(/(\d)\.(?!\d)/g, '$1 ').replace(/([a-z])-(?=[a-z])/g, '$1 ')
    .match(/\d+d\d+|[+-]?\d+(?:[./]\d+)*(?:%|\+(?!\d))?|[a-z]+(?:'[a-z]+)*/g)?.map(token => token.replace(/^([+-]?)0+(?=\d)/, '$1')) || [];
}
const signature = text => tokens(text).join(' ');
const keyOf = text => signature(text).replace(/[^a-z0-9+ ]/g, '').replace(/ /g, '-');

const isEmpty = value => value === undefined || (Array.isArray(value) ? !value.length : NOTHING.has(plain(value).toLowerCase()));
const figures = text => tokens(text).filter(token => /\d/.test(token)).sort().join(' ');

// Share of the words two texts have in common, from 0 to 1.
function similarity(first, second) {
  const count = new Map(), a = tokens(first), b = tokens(second);
  if (!a.length && !b.length) return 1;
  for (const token of a) count.set(token, (count.get(token) || 0) + 1);
  let shared = 0;
  for (const token of b) if (count.get(token) > 0) { shared++; count.set(token, count.get(token) - 1); }
  return 2 * shared / (a.length + b.length);
}

function compareList(before = [], after = []) {
  const index = list => new Map(list.map(item => [signature(item), item])), old = index(before), now = index(after);
  return { removed: [...old].filter(([key]) => !now.has(key)).map(([, item]) => item), added: [...now].filter(([key]) => !old.has(key)).map(([, item]) => item) };
}

// Differences between two entries, field by field. `only` limits the comparison to some fields.
// presentation: the same words, written differently.
function compareEntries(before, after, only) {
  const changes = [];
  let presentation = false;
  for (const field of only || new Set([...Object.keys(before.fields), ...Object.keys(after.fields)])) {
    const from = before.fields[field], to = after.fields[field];
    if (isEmpty(from) && isEmpty(to)) continue;
    if (Array.isArray(from) || Array.isArray(to)) {
      const { removed, added } = compareList([from || []].flat(), [to || []].flat());
      if (removed.length || added.length) changes.push({ field, removed, added });
    } else if (signature(from ?? '') !== signature(to ?? '')) {
      changes.push({ field, from: plain(from ?? ''), to: plain(to ?? ''), figures: figures(from ?? '') !== figures(to ?? '') });
    } else if (plain(from ?? '') !== plain(to ?? '')) presentation = true;
  }
  return { status: changes.length ? 'changed' : presentation ? 'presentation' : 'same', changes };
}

// The rules of an entry as one text, for a source that spreads them over other fields.
const rulesText = ({ fields }) => Object.values(fields).flat().join(' ');

// Pairs each entry of a side with the one of the same key on the other. A key used twice is an error: an entry would be lost.
function pair(before, after) {
  const index = entries => {
    const map = new Map();
    for (const entry of entries) {
      if (map.has(entry.key)) throw new Error(`Two entries have the key "${entry.key}"`);
      map.set(entry.key, entry);
    }
    return map;
  };
  const old = index(before), now = index(after);
  return [...new Set([...old.keys(), ...now.keys()])].map(key => ({ key, before: old.get(key), after: now.get(key) }));
}

// Entries that may be the same one under another name: a removed and an added one of the same group, close by their text.
function possibleRenames(removed, added, minimum = 0.6) {
  return removed.flatMap(from => {
    const [best] = added.filter(to => to.kind === from.kind && to.group === from.group).map(to => ({ from: from.name, to: to.name, fromKey: from.key, toKey: to.key, similarity: similarity(rulesText(from), rulesText(to)) }))
      .sort((a, b) => b.similarity - a.similarity);
    return best && best.similarity >= minimum ? [best] : [];
  });
}

module.exports = { plain, tokens, signature, keyOf, isEmpty, similarity, compareEntries, rulesText, pair, possibleRenames };
