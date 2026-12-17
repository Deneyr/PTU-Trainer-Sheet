'use strict';

// Lists what the homebrew of the reference site changes from its core, and from our own base.
//   node scripts/compare-reference.js [--version=id] [data directory] [output directory]
// With --version, the base is replaced by that rules version, drafts included: what still differs is left to transcribe.
// Both directories are under documentation/ by default, which is never committed.
const fs = require('node:fs');
const path = require('node:path');
const { compareEntries, pair, possibleRenames, signature, keyOf, plain } = require('./reference/compare.js');
const { KINDS, readFiles } = require('./reference/read-reference.js');
const { readCatalog, findOurs, compareWithOurs } = require('./reference/read-catalog.js');
const { kindPage, summaryPage, summaryColumns } = require('./reference/report.js');
const { loadCatalog } = require('./build-catalog.js');

const root = path.resolve(__dirname, '..');

// Marks each difference with our base that the core of the site already had: only the rest comes from the homebrew.
function withOrigin(changes, coreChanges) {
  return changes.flatMap(change => {
    const core = coreChanges.find(item => item.field === change.field);
    if (change.from !== undefined) return [{ ...change, origin: core && core.from !== undefined && signature(core.to) === signature(change.to) ? 'core' : 'homebrew' }];
    const known = side => new Set((core?.[side] || []).map(signature)), old = { removed: known('removed'), added: known('added') };
    const part = isCore => ({ field: change.field, removed: change.removed.filter(item => old.removed.has(signature(item)) === isCore), added: change.added.filter(item => old.added.has(signature(item)) === isCore) });
    return [['homebrew', part(false)], ['core', part(true)]].filter(([, { removed, added }]) => removed.length || added.length).map(([origin, item]) => ({ ...item, origin }));
  });
}

function compareWithBase(ours, entry, core) {
  const found = findOurs(ours, entry);
  if (!ours[entry.kind]) return { status: 'untracked', changes: [] };
  if (!found) return { status: 'new', changes: [] };
  const { entry: own, shared } = found, base = { id: own.id, name: own.name, page: own.page, ...(shared && { shared }), changes: [] };
  if (own.placeholder) return { ...base, status: 'placeholder' };
  const { status, changes } = compareWithOurs(own, entry);
  return { ...base, status, changes: withOrigin(changes, core ? compareWithOurs(own, core).changes : []) };
}

// One Feature of ours is printed once for each option of a [Branch] Class. Those that only differ by the name of the option are one row.
function mergeOptions(rows) {
  const groups = new Map(), neutral = row => signature(Object.entries(row.fields).filter(([name]) => !/Prerequisites/.test(name)).map(([, value]) => [value].flat().join(' ')).join(' ').split(row.option).join('option')).replace(/\ban /g, 'a ');
  for (const row of rows) {
    const key = row.base.shared && row.base.status === 'changed' ? `${row.base.id} ${row.change} ${neutral(row)}` : row.key;
    groups.set(key, [...groups.get(key) || [], row]);
  }
  return [...groups.values()].map(list => list.length === 1 ? list[0] : { ...list[0], base: { ...list[0].base, options: list.map(row => row.option) } });
}

function compareKind(directory, definition, ours) {
  const { kind, title } = definition, core = readFiles(directory, kind, definition.core), homebrew = definition.homebrew ? readFiles(directory, kind, definition.homebrew) : core;
  let rows = pair(core, homebrew).map(({ key, before, after }) => {
    const entry = after || before, { status, changes } = !before ? { status: 'added', changes: [] } : !after ? { status: 'removed', changes: [] } : compareEntries(before, after);
    const { name, group, option, parent, source, model, fields } = entry;
    // The core of the site keeps the version of a Class from before an erratum next to the corrected one.
    const superseded = status === 'removed' && / \(old\)/.test(`${group} ${option} ${name}`);
    return { kind, key, name, group, option, parent, source, model, superseded, change: status, changes, base: compareWithBase(ours, entry, before), fields, entry };
  });
  const matched = new Set(rows.filter(row => row.change !== 'removed').map(row => row.base.id).filter(Boolean));
  const missing = (ours[kind] || []).filter(own => !matched.has(own.id)).map(own => ({
    kind, key: `ours:${own.id}`, name: own.name, group: own.group || '', option: own.option, source: '', change: 'same', changes: [], base: { status: 'missing', id: own.id, page: own.page, changes: [] },
    fields: { ...own.fields, ...(own.texts[0] && { Effect: own.texts[0] }) }
  }));
  // An entry that disappears on one side and one that appears on the other may be the same under two names.
  const asEntry = row => ({ ...row, group: row.group || '' }), appeared = rows.filter(row => row.change === 'added' || (row.base.status === 'new' && row.change !== 'removed')).map(asEntry);
  for (const { fromKey, toKey, similarity } of possibleRenames([...rows.filter(row => row.change === 'removed' && !row.superseded), ...missing].map(asEntry), appeared)) {
    const from = [...rows, ...missing].find(row => row.key === fromKey), to = rows.find(row => row.key === toKey);
    from.renamed = { name: to.name, key: to.key, similarity };
    if (!(to.renamed?.similarity > similarity)) to.renamed = { name: from.name, key: from.key, similarity };
  }
  rows = mergeOptions(rows).concat(missing).map(({ entry, ...row }) => row);
  const other = definition.other ? readFiles(directory, kind, definition.other).filter(entry => !core.some(item => item.key === entry.key)) : [];
  const note = definition.homebrew ? '' : `The site has no homebrew file for this kind: its core stands for both versions.${other.length ? ` Its third version also has: ${other.map(entry => entry.name).join(', ')}.` : ''}`;
  return { kind, title, note, rows, homebrew, other: other.map(entry => entry.key) };
}

// Abilities, Moves, Capabilities and keywords the homebrew names but doesn't define: typing errors, or elements left out.
function undefinedNames(kinds) {
  const entries = Object.fromEntries(kinds.map(item => [item.kind, item])), used = new Map();
  const use = (kind, name, by) => {
    const key = keyOf(name.replace(/\*$/, ''));
    if (!key || entries[kind].homebrew.some(entry => entry.key === key)) return;
    const id = `${kind} ${key}`, link = used.get(id) || used.set(id, { kind: entries[kind].title, name: plain(name), count: 0, examples: [], other: entries[kind].other.includes(key) }).get(id);
    if (!link.examples.includes(by)) { link.count++; if (link.examples.length < 4) link.examples.push(by); }
  };
  for (const { name, fields } of entries.species.homebrew) {
    for (const tier of ['Basic Abilities', 'Advanced Abilities', 'High Abilities']) for (const ability of fields[tier]) use('ability', ability.replace(/ \(.*\)$/, ''), name);
    for (const [field, list] of Object.entries(fields)) if (/ Moves$/.test(field)) for (const move of list) use('move', move.replace(/^(\d+|Evo) /, ''), name);
    for (const capability of fields.Capabilities) use('capability', capability.replace(/ \(.*\)$/, '').replace(/ \d.*$/, '').replace(/^Mountable$/, 'Mountable X').replace(/^(Jump|Power)$/, 'Overland'), name);
  }
  for (const list of Object.values(entries)) for (const entry of list.homebrew) for (const value of Object.values(entry.fields).flat()) {
    for (const [, kind, name] of String(value).matchAll(/\[\[(\w+):([^\]]+)\]\]/g)) if (entries[kind]) use(kind, name, entry.name);
  }
  return [...used.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.count - a.count);
}

function compareReference(directory, catalog) {
  const ours = readCatalog(catalog), kinds = KINDS.map(definition => compareKind(directory, definition, ours));
  return { kinds, links: undefinedNames(kinds) };
}

function main(args) {
  const version = args.find(arg => arg.startsWith('--version='))?.slice('--version='.length);
  const [directory = path.join(root, 'documentation', 'data'), output = path.join(root, 'documentation', version ? `comparison-${version}` : 'comparison')] = args.filter(arg => !arg.startsWith('--'));
  if (!fs.existsSync(directory)) { console.error(`No reference data in ${directory}`); process.exitCode = 1; return; }
  const catalog = loadCatalog(undefined, { drafts: true }), { findVersion, catalogAt } = globalThis.PTUVersionEngine;
  if (version && !findVersion(catalog, version)) { console.error(`Unknown rules version "${version}"`); process.exitCode = 1; return; }
  const { kinds, links } = compareReference(directory, version ? catalogAt(catalog, version) : catalog);
  fs.mkdirSync(output, { recursive: true });
  for (const kind of kinds) {
    fs.writeFileSync(path.join(output, `${kind.kind}.html`), kindPage(kind));
    fs.writeFileSync(path.join(output, `${kind.kind}.json`), `${JSON.stringify(kind.rows, null, 1)}\n`);
  }
  fs.writeFileSync(path.join(output, 'index.html'), summaryPage(kinds, links));
  console.table(Object.fromEntries(kinds.map(({ title, rows }) => [title, Object.fromEntries(summaryColumns.map(([label, test]) => [label, rows.filter(test).length]))])));
  console.log(`${links.length} names used without a definition. Report: ${path.join(output, 'index.html')}`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { compareReference, withOrigin };
