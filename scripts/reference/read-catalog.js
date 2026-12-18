'use strict';

// Reads our catalogue as entries for compare.js, and finds the one that matches an entry of the reference site.
const { keyOf, plain, tokens, similarity, compareEntries, isEmpty } = require('./compare.js');
const { statList, formText } = require('./read-reference.js');

// Names that differ only by how each side writes them.
const ALIASES = {
  species: {
    'meowstic-male': 'meowstic-m', 'meowstic-female': 'meowstic-f', shaymin: 'shaymin-land-forme', 'zygarde-old': 'zygarde', 'darmanitan-zen-mode': 'darmanitan-zen-mode',
    'rotom-heat-form': 'rotom-heat-rotom', 'rotom-wash-form': 'rotom-wash-rotom', 'rotom-frost-form': 'rotom-frost-rotom', 'rotom-fan-form': 'rotom-fan-rotom', 'rotom-mow-form': 'rotom-mow-rotom'
  }
};
// Fields compared one by one. Everything else a source prints is compared as one text, since each side splits it differently.
const HEADERS = { ability: ['Frequency', 'Trigger', 'Target'], feature: ['Tags', 'Prerequisites', 'Frequency', 'Trigger', 'Target'], edge: ['Prerequisites', 'Frequency'], pokeEdge: ['Prerequisites', 'Cost'], item: ['Price', 'Modifier'] };
// The site prints tables our catalogue keeps as structured data: they are shown, not compared.
const TABLES = new Set(['table', 'moveTable', 'dataTable', 'Moves by Rank']);
// The text of these Capabilities is on the page of a species, and in our list of Capabilities.
const DESCRIBED = new Set(['Multiform', 'Origin Forme', 'Confined', 'Forme Change', 'Therian Forme', 'Note']);
const EGG_GROUPS = { Ground: 'Field', 'Human-Like': 'Humanshape', Amorphous: 'Indeterminate', Grass: 'Plant' };
const UNLABELLED = new Set(['Effect', 'Description', 'Note', 'Note 2', 'Special']);
const WHOLE = new Set(['move', 'species', 'class', 'capability', 'keyword']);

function readCatalog(catalog) {
  const linked = new Map(catalog.classes.map(item => [item.id, new Map((item.choice?.options || []).filter(option => option.skills).map(option => [option.name, option.skills]))]));
  // The site writes the choice of a [Branch] Class in its prerequisites: "Type Ace (Fire)", "Expert Focus or Intimidate".
  const prerequisites = item => {
    const skills = linked.get(item.classId)?.get(item.specialization);
    const text = item.prerequisites?.replace(/, ([\w ]+) as Chosen \w+/g, ' ($1)');
    return skills ? text.replace(/Type-Linked Skill\*? at (\w+)/g, (_, rank) => `${rank} ${skills.join(' or ')}`) : text;
  };
  const nameOf = Object.fromEntries(['abilities', 'moves', 'capabilities', 'items'].map(list => [list, new Map(catalog[list].map(item => [item.id, item.name]))]));
  const details = item => (item.details || []).map(({ title, text = '', items = [] }) => [title, text, ...items.flatMap(entry => [entry.name, entry.text])].join(' ')).join(' ');
  const entry = (kind, item, fields, texts = [item.effect]) => ({ kind, key: keyOf(item.name), name: item.name, id: item.id, placeholder: Boolean(item.placeholder), page: item.sourcePage, source: item.source, fields, texts: [...new Set(texts.map(text => text || ''))] });
  // Our texts of an element, from the effect alone to everything printed around it: the site keeps more or less of it.
  const withNotes = item => {
    const lines = ['cost', 'ingredients', 'condition'].filter(name => item[name] && item.effect).map(name => `${name[0].toUpperCase()}${name.slice(1)}: ${item[name]}`).join(' ');
    const parts = [item.effect, item.note, item.specialRules, details(item)].filter(Boolean), texts = parts.map((_, index) => parts.slice(0, index + 1).join(' '));
    return lines && typeof item.cost !== 'number' ? texts.map(text => `${lines} ${text}`) : texts;
  };
  const entries = {
    ability: catalog.abilities.map(item => entry('ability', item, { Frequency: item.activation, Trigger: item.trigger, Target: item.target }, withNotes(item))),
    move: catalog.moves.map(item => entry('move', item, {
      Type: item.type, Frequency: item.frequency, AC: String(item.ac ?? ''), 'Damage Base': String(item.damageBase ?? ''), Class: item.damageClass, Range: item.range, Trigger: item.trigger, 'Set-Up Effect': item.setUpEffect,
      'Resolution Effect': item.resolutionEffect, Effect: item.effect, Special: item.special, Note: item.note, 'Contest Type': item.contestType, 'Contest Effect': item.contestEffect
    })),
    class: catalog.classes.map(item => entry('class', item, { Roles: Object.entries(item.roles).map(([role, points]) => `${role} ${points}`) })),
    feature: [...catalog.features, ...catalog.grantedFeatures].map(item => ({
      ...entry('feature', item, { Tags: item.tags, Prerequisites: prerequisites(item), Frequency: item.activation, Trigger: item.trigger, Target: item.target }, withNotes(item)), group: item.className || 'General', option: (item.specialization || '').replace(/ Research Field$/, '')
    })),
    edge: catalog.edges.map(item => entry('edge', item, { Prerequisites: item.prerequisites, Frequency: item.activation }, withNotes(item))),
    pokeEdge: catalog.pokeEdges.map(item => entry('pokeEdge', item, { Prerequisites: item.prerequisites, Cost: `${item.tutorPoints} Tutor Point${item.tutorPoints > 1 ? 's' : ''}` }, withNotes(item))),
    capability: catalog.capabilities.map(item => entry('capability', item, { Effect: [item.effect, details(item)].filter(Boolean).join(' ') })),
    keyword: catalog.moveKeywords.map(item => entry('keyword', item, { Effect: item.effect })),
    item: catalog.items.map(item => entry('item', item, { Price: String(item.cost ?? ''), Modifier: item.modifier }, withNotes(item))),
    species: catalog.species.flatMap(item => readSpecies(item, nameOf))
  };
  for (const list of Object.values(entries)) for (const item of list) for (const [field, value] of Object.entries(item.fields)) if (isEmpty(value)) delete item.fields[field];
  return entries;
}

function readSpecies(item, names) {
  const slot = entry => typeof entry === 'string' ? [names.abilities.get(entry)] : entry.options ? entry.options.flatMap(slot) : [`${names.abilities.get(entry.ability)} (${entry.choice})`];
  const special = link => typeof link === 'string' ? names.capabilities.get(link) : `${names.capabilities.get(link.capability).replace(/ X$/, '')}${link.terrains ? ` (${link.terrains.join(', ')})` : link.value ? ` ${link.value}` : ''}`;
  const capabilities = ({ capabilities: own = {}, specialCapabilities = [] }) => {
    const { 'high-jump': high, 'long-jump': long, ...rest } = own;
    return [...Object.entries(rest).map(([id, value]) => `${names.capabilities.get(id)} ${value}`), ...(high === undefined ? [] : [`Jump ${high}/${long}`]), ...specialCapabilities.map(special)];
  };
  const dice = skills => Object.entries(skills || {}).map(([skill, value]) => `${skill} ${value}`), moves = list => (list || []).map(id => names.moves.get(id));
  const base = { kind: 'species', id: item.id, placeholder: false, page: item.sourcePage, source: item.source, texts: [] };
  const own = {
    ...base, key: keyOf(item.name), name: item.name, fields: {
      Type: item.types.join(' / '), 'Base Stats': statList(item.baseStats), 'Basic Abilities': item.abilities.basic.flatMap(slot), 'Advanced Abilities': item.abilities.advanced.flatMap(slot), 'High Abilities': item.abilities.high.flatMap(slot),
      Evolution: item.evolution.map(step => [step.stage, step.species, step.form, step.minLevel && `Level ${step.minLevel}`, step.condition].filter(Boolean).join(' ')),
      Height: item.size && `${item.height} (${item.size})`, Weight: item.size && `${item.weight} (Weight Class ${item.weightClass})`, 'Gender Ratio': typeof item.genderRatio === 'number' ? `${item.genderRatio}% Male / ${100 - item.genderRatio}% Female` : item.genderRatio,
      Diet: item.diet, Habitat: item.habitat, 'Egg Groups': item.eggGroups, Capabilities: capabilities(item), Skills: dice(item.skills),
      'Level Up Moves': Object.entries(item.levelUpMoves || {}).flatMap(([level, ids]) => moves(ids).map(name => `${level} ${name}`)), 'TM/HM Moves': moves(item.tmMoves), 'Egg Moves': moves(item.eggMoves), 'Tutor Moves': moves(item.tutorMoves), 'TM/Tutor Moves': moves(item.tmTutorMoves), 'Heart Scale Moves': moves(item.heartScaleMoves)
    }
  };
  // A form with its own Base Stats is an entry of its own on the reference site.
  const forms = [];
  for (const form of item.forms || []) {
    if (!form.baseStats) own.fields[`Form: ${form.name}`] = formText({ types: form.types, ability: names.abilities.get(form.ability), stats: form.statChanges });
    else if (!form.capabilities) own.fields[`Form: ${form.name.replace(/ Size$/, '')}`] = statList(form.baseStats).join(', ');
    else forms.push({ ...base, key: keyOf(`${item.species || item.name} ${form.name}`), name: `${item.species || item.name}: ${form.name}`, fields: { Type: (form.types || item.types).join(' / '), 'Base Stats': statList(form.baseStats), Capabilities: capabilities(form), ...(form.skills && { Skills: dice(form.skills) }) } });
  }
  return [own, ...forms];
}

// Our entry for one of the reference site. shared: our single Feature stands for one printed there with each option of its [Branch] Class.
function findOurs(ours, entry) {
  const list = ours[entry.kind];
  if (!list) return null;
  if (entry.kind === 'feature') {
    const names = [keyOf(entry.name), keyOf(entry.name.split(/ [–—-] /)[0])], group = keyOf(entry.group), option = keyOf(entry.option);
    const found = list.filter(item => names.includes(item.key) && keyOf(item.group) === group);
    const own = found.find(item => keyOf(item.option) === option) || found.find(item => !item.option) || list.find(item => names.includes(item.key) && item.group === 'General' && entry.parent);
    return own ? { entry: own, shared: Boolean(option) && !own.option } : null;
  }
  const key = ALIASES[entry.kind]?.[entry.key] || (entry.kind === 'item' ? keyOf(entry.name.replace(/^(\d+) - /, 'TM$1 ').replace(/^(A\d) - /, 'HM$1 ')) : entry.key);
  // The site writes some items in the plural.
  const own = list.find(item => item.key === key) || (entry.kind === 'item' && list.find(item => `${item.key}s` === key));
  return own ? { entry: own, shared: false } : null;
}

// "Expert Charm or Expert Focus" is "Expert Charm or Focus".
const RANKS = new Set(['Pathetic', 'Untrained', 'Novice', 'Adept', 'Expert', 'Master']);
function shortPrerequisites(text) {
  let last = '';
  return text?.split(/(\s+)/).filter(word => { if (!RANKS.has(word)) return true; const repeated = word === last; last = word; return !repeated; }).join('');
}
const rankPrerequisites = fields => {
  const ranks = Object.keys(fields).filter(name => /^Rank \d Prerequisites$/.test(name)), texts = ranks.map(name => fields[name]);
  return !ranks.length ? fields.Prerequisites : new Set(texts).size === 1 ? texts[0] : ranks.map((name, index) => `${name.slice(0, 6)}: ${texts[index]}`).join('; ');
};

// What changes from our entry to the one of the reference site.
function compareWithOurs(own, entry) {
  if (WHOLE.has(entry.kind)) {
    const fields = Object.keys(entry.fields).filter(name => !/: Legacy$/.test(name) && name !== 'Category' && !(entry.kind === 'species' && DESCRIBED.has(name)));
    // A form only has some of the fields on our side.
    const readings = { ...entry, fields: { ...entry.fields, ...(/^(Unknown|No Gender)$/.test(entry.fields['Gender Ratio']) && { 'Gender Ratio': 'Genderless' }), ...(entry.fields['Egg Groups'] && { 'Egg Groups': entry.fields['Egg Groups'].map(group => EGG_GROUPS[group] || group) }) } };
    return compareEntries(own, readings, entry.kind === 'species' && own.name.includes(': ') ? Object.keys(own.fields) : new Set([...Object.keys(own.fields), ...fields].filter(name => !TABLES.has(name))));
  }
  const headers = HEADERS[entry.kind] || [], isHeader = name => headers.includes(name) || /^Rank \d Prerequisites$/.test(name);
  const text = Object.entries(entry.fields).filter(([name]) => !isHeader(name) && !TABLES.has(name)).map(([name, value]) => UNLABELLED.has(name) ? value : `${name}: ${value}`).join(' ');
  const closest = own.texts.map(candidate => ({ candidate, score: similarity(candidate, text) })).sort((a, b) => b.score - a.score)[0];
  const theirs = Object.fromEntries(headers.map(name => [name, entry.fields[name]])), mine = { ...own.fields };
  theirs.Prerequisites = shortPrerequisites(rankPrerequisites(entry.fields));
  mine.Prerequisites = shortPrerequisites(mine.Prerequisites);
  // A Rank in the prerequisites implies the tag, and no Frequency means Static.
  const ranks = Object.keys(entry.fields).filter(name => /^Rank \d Prerequisites$/.test(name)).length;
  if (ranks && !theirs.Tags?.some(tag => /^Ranked/.test(tag))) theirs.Tags = [...theirs.Tags || [], `Ranked ${ranks}`];
  for (const fields of [mine, theirs]) if (fields.Frequency === 'Static') delete fields.Frequency;
  if (theirs.Modifier) theirs.Modifier = theirs.Modifier.split(' / ')[0];
  for (const fields of [mine, theirs]) if (/^[+-]?0$/.test(fields.Modifier)) delete fields.Modifier;
  for (const fields of [mine, theirs]) if (fields.Cost) fields.Cost = fields.Cost.replace(/Points?.*$/, 'Point');
  const sameWords = [...tokens(closest?.candidate || '')].sort().join(' ') === [...tokens(text)].sort().join(' ');
  return compareEntries({ fields: { ...mine, Rules: closest?.candidate } }, { fields: { ...theirs, Rules: sameWords ? closest?.candidate : plain(text) } });
}

module.exports = { readCatalog, findOurs, compareWithOurs };
