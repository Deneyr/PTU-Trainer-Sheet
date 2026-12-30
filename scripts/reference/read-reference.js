'use strict';

// Reads the rules data of the reference site (documentation/data) as entries for compare.js.
const fs = require('node:fs');
const path = require('node:path');
const { plain, keyOf, isEmpty } = require('./compare.js');

// A kind without a homebrew file has no homebrew version: its core file is used for both. What a third file adds is only listed.
const KINDS = [
  { kind: 'ability', title: 'Abilities', core: ['abilities/abilities_core.json'], homebrew: ['abilities/abilities_homebrew.json'] },
  { kind: 'move', title: 'Moves', core: ['moves/moves_core.json'], homebrew: ['moves/moves_homebrew.json'] },
  { kind: 'class', title: 'Classes', core: ['features/features_core.json'], homebrew: ['features/features_homebrew.json'] },
  { kind: 'feature', title: 'Features', core: ['features/features_core.json'], homebrew: ['features/features_homebrew.json'] },
  { kind: 'edge', title: 'Edges', core: ['edges/edges_core.json'], homebrew: ['edges/edges_homebrew.json'] },
  { kind: 'pokeEdge', title: 'Poké Edges', core: ['pokeedges/pokeedges_core.json'] },
  { kind: 'capability', title: 'Capabilities', core: ['capabilities/capabilities_core.json'], other: ['capabilities/capabilities_community.json'] },
  { kind: 'keyword', title: 'Move keywords', core: ['moves/keywords_core.json'], other: ['moves/keywords_community.json'] },
  { kind: 'status', title: 'Status Afflictions', core: ['statuses/statuses_core.json'], homebrew: ['statuses/statuses_homebrew.json'] },
  { kind: 'item', title: 'Items', core: ['items/items_core.json'], other: ['items/items_community.json'] },
  { kind: 'species', title: 'Species',
    core: ['pokedex/core/pokedex_core.json', 'pokedex/core/pokedex_7g.json', 'pokedex/core/pokedex_8g.json', 'pokedex/core/pokedex_8g_hisui.json'],
    homebrew: ['pokedex/homebrew/pokedex_core.json', 'pokedex/homebrew/pokedex_7g.json', 'pokedex/homebrew/pokedex_8g.json', 'pokedex/homebrew/pokedex_8g_hisui.json', 'pokedex/homebrew/pokedex_9g.json'] }
];

// Fields spelled differently from one entry to the other.
const FIELD_NAMES = { 'Contests Effect': 'Contest Effect', plumage: 'Plumage', sliceMoves: 'Slice Moves', windMoves: 'Wind Moves', 'Note:': 'Note', 'Forme Effects': 'Forme Effect' };
const NOT_RULES = new Set(['Name', 'Source', '_display', 'Icon']);
const STATS = ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'];

// Tables and rows as text, one line for each row.
function asText(value) {
  if (Array.isArray(value)) return value.map(asText).join('\n');
  if (value && typeof value === 'object') {
    if (value.rows) return value.rows.map(row => row.map(cell => plain(cell.text ?? cell)).join(' | ')).join('\n');
    if ('text' in value) return plain(value.text);
    return Object.entries(value).map(([name, item]) => `${name}: ${asText(item)}`).join(' | ');
  }
  return plain(value ?? '');
}

function fieldsOf(record) {
  const fields = {};
  for (const [label, value] of Object.entries(record)) {
    if (NOT_RULES.has(label) || value === null) continue;
    const name = FIELD_NAMES[label] || label;
    fields[name] = name === 'Tags' ? [...asText(value).matchAll(/\[([^\]]+)\]/g)].map(match => match[1]) : asText(value);
  }
  // Some entries call their only text a Description.
  if (fields.Description && !fields.Effect) { fields.Effect = fields.Description; delete fields.Description; }
  return fields;
}

const named = (kind, records, group = () => '') => records.map(([name, record]) => ({ kind, key: keyOf(name), name: plain(name), group: group(record), source: record.Source || '', fields: fieldsOf(record) }));

const READERS = {
  ability: data => named('ability', data.map(record => [record.Name, record])),
  edge: data => named('edge', Object.entries(data), record => record.Category).map(withoutCategory),
  pokeEdge: data => named('pokeEdge', Object.entries(data), record => record.Category).map(withoutCategory),
  capability: data => named('capability', Object.entries(data).map(([name, Effect]) => [name, { Effect }])),
  keyword: data => named('keyword', Object.entries(data)),
  status: data => Object.entries(data).flatMap(([group, list]) => named('status', Object.entries(list).map(([name, Effect]) => [name, { Effect }]), () => group)),
  move: data => Object.entries(data).map(([label, record]) => {
    const { name, original, model } = readMoveName(label);
    return { kind: 'move', key: keyOf(name), name, group: record.Type, source: original ? 'Homebrew original' : '', ...(model && { model }), fields: fieldsOf(record) };
  }),
  class: data => Object.entries(data).filter(([name]) => name !== 'General').map(([name, { category, source, Stats = {} }]) => ({
    kind: 'class', key: keyOf(name), name, group: category, source, fields: { Category: category, Roles: Object.entries(Stats).map(([role, points]) => `${role} ${points}`) }
  })),
  // A title that only holds other entries isn't one. The key leaves out the Feature an entry is printed under, unless two have the same name.
  feature: data => {
    const entries = Object.entries(data).flatMap(([className, { source, branches }]) => branches.flatMap(branch => branch.features.flatMap(record => readFeature(record, { className, source: branch.Source || source, branch: branch.Name })))).filter(entry => Object.values(entry.fields).some(value => !isEmpty(value)));
    const count = new Map();
    for (const { key } of entries) count.set(key, (count.get(key) || 0) + 1);
    return entries.map(entry => count.get(entry.key) > 1 && entry.parent ? { ...entry, key: `${entry.key}/${keyOf(entry.parent)}` } : entry);
  },
  item: data => Object.entries(data).flatMap(([category, groups]) => Object.entries(groups).filter(([group]) => group !== '_display').flatMap(([group, list]) => list.map(record => {
    const name = plain(String(record.Name ?? record['Plant Type']));
    return { kind: 'item', key: keyOf(`${group} ${name}`), name, group, source: category, fields: fieldsOf(record) };
  }))),
  species: data => data.map(readSpecies)
};

function withoutCategory(entry) { const { Category, ...fields } = entry.fields; return { ...entry, fields }; }

// "Crush* [Dizzy Punch]" is a Move made for the homebrew, after Dizzy Punch. "[New]" has no model, and "+" makes it stronger.
function readMoveName(label) {
  const [, name, original, model] = plain(label).match(/^(.+?)(\*)?(?:\s*\[(.+)\])?$/);
  return { name, original: Boolean(original), model: model === 'New' ? undefined : model };
}

// Orders, techniques, recipes or lessons printed inside a Feature are entries of their own, under its name.
function readFeature(record, { className, source, branch, parent }) {
  // The Class Feature of one Class has lost its name in the source.
  const name = plain(record.Name ?? className), inside = [], own = {};
  for (const [label, value] of Object.entries(record)) {
    const list = [value].flat();
    if (value && typeof value === 'object' && list.length && list.every(item => item && typeof item === 'object' && item.Name)) inside.push(...list);
    else if (label !== 'Category') own[label] = value;
  }
  const option = branch === 'Default' ? '' : branch, names = [className, option, name].filter(Boolean);
  return [
    { kind: 'feature', key: names.map(keyOf).join('/'), name, group: className, option, parent, source: record.Source || source, fields: fieldsOf(own) },
    ...inside.flatMap(item => readFeature(item, { className, source: record.Source || source, branch, parent: parent ? `${parent} ${name}` : name }))
  ];
}

const statList = stats => STATS.filter(name => stats[name] !== undefined).map(name => `${name} ${stats[name]}`);
// A text to cut, or a list in the latest releases of the site. A place in a list may hold the options of several forms.
const split = (value, separator) => [value ?? []].flat(3).flatMap(text => String(text).split(separator)).map(item => plain(item).replace(/\.$/, '')).filter(item => item && item !== 'None');
// A comma is missing in some lists: "Power 2 Tracker".
const capabilityList = list => list.flatMap(item => plain(item).replace(/^(Power \d+) (?=[A-Z])/, '$1, ').split(/, (?![^(]*\))/));

function readSpecies(record) {
  const info = record['Basic Information'], other = record['Other Information'], size = other['Size Information'] || {}, name = [record.Species, record.Form].filter(Boolean).map(part => part.trim()).join(' ');
  // The Abilities have a field for each tier, or for each Ability in the older releases: "Adv Ability 2".
  const tiers = Object.entries(info.Abilities || info), tier = pattern => tiers.filter(([label]) => pattern.test(label)).flatMap(([, value]) => split(value, /[,/]/));
  const stats = record['Base Stats'], bySize = typeof Object.values(stats)[0] === 'object';
  const fields = {
    Type: info.Type.map(plain).join(' / '), 'Base Stats': statList(bySize ? stats.Average || {} : stats),
    'Basic Abilities': tier(/^Basic/), 'Advanced Abilities': tier(/^Ad[vb]/), 'High Abilities': tier(/^High/),
    Evolution: record.Evolution.map(step => [step.Stage ?? step.Stade, step.Species, step.Form, step['Minimum Level'] && `Level ${step['Minimum Level']}`, step.Condition].filter(Boolean).join(' ')),
    Height: plain(size.Height ?? ''), Weight: plain(size.Weight ?? ''), 'Gender Ratio': plain(other.Genders), Diet: split(other.Diet, ','), Habitat: split(other.Habitat, ','), 'Egg Groups': split(other['Egg Groups'], /\/|,| and /),
    Capabilities: capabilityList(record.Capabilities), Skills: Object.entries(record.Skills).map(([skill, dice]) => `${skill.replace(/^(Tech Edu|Edu: Tech)$/, 'Technology Education')} ${dice}`)
  };
  if (bySize) for (const [label, values] of Object.entries(stats)) if (label !== 'Average') fields[`Form: ${label.replace(/ Size$/, '')}`] = statList(values).join(', ');
  for (const [label, form] of Object.entries(record['Battle-Only Forms'] || {})) fields[`Form: ${label}`] = formText({ types: (form.Type || []).map(plain).filter(type => type !== 'Unchanged'), ability: form.Ability, stats: form.Stats });
  for (const [label, list] of Object.entries(record.Moves)) Object.assign(fields, moveLists(label.replace(/ Moves? List$/, ''), list));
  for (const label of ['Multiform', 'Origin Forme', 'Confined', 'Forme Change', 'Therian Forme', 'Note']) if (record[label]) fields[label] = asText(record[label]);
  return { kind: 'species', key: keyOf(name), name, group: '', source: '', number: record.Number, fields };
}

// A Move a species only had in older games is marked Legacy: those make a list of their own.
function moveLists(title, list) {
  // A Move is learned at a Level, or on evolution ("Evo").
  // A row is a Move, or only its name: "Brick Break (N)".
  const rows = [list || []].flat().map(row => typeof row === 'string' ? { Move: row } : row), isLegacy = row => row.Tags?.includes('Legacy');
  const label = row => [row.Level, readMoveName(row.Move).name.replace(/ \(N\)$/, '')].filter(value => value !== undefined).join(' ');
  const games = row => row.Tags.filter(tag => !['Legacy', 'Stab', 'N'].includes(tag)).join(', '), heart = rows.filter(row => row.Tags?.includes('N') || / \(N\)$/.test(row.Move));
  return {
    [`${title} Moves`]: rows.map(label),
    ...(rows.some(isLegacy) && { [`${title}: Legacy`]: rows.filter(isLegacy).map(row => `${label(row)} (${games(row)})`) }),
    ...(heart.length && { 'Heart Scale Moves': heart.map(row => label({ Move: row.Move })) })
  };
}
const formText = ({ types = [], ability, stats = {} }) => [types.join(' / '), ability && plain(ability), STATS.filter(name => stats[name]).map(name => `${name} ${stats[name] > 0 ? '+' : ''}${stats[name]}`).join(', ')].filter(Boolean).join('; ');

function readFiles(directory, kind, files = []) {
  return files.flatMap(file => {
    const entries = READERS[kind](JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8').replace(/^﻿/, '')));
    return kind === 'species' ? entries.map(entry => ({ ...entry, source: path.basename(file, '.json').replace('pokedex_', '') })) : entries;
  });
}

module.exports = { KINDS, STATS, READERS, readFiles, statList, formText };
