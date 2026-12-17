'use strict';

// Species of the Pokédex Playtest 1.05+, and the elements it names without their rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { loadCatalog } = require('../scripts/build-catalog.js');
const catalog = require('../catalog.json');

const app = fs.readFileSync('app.js', 'utf8');
const species = name => catalog.species.find(item => item.name === name);
const LISTS = ['abilities', 'moves', 'capabilities', 'items'];
const ids = Object.fromEntries(LISTS.map(list => [list, new Set(catalog[list].map(item => item.id))]));

test('every page of a species has its entry', () => {
  const pages = catalog.species.flatMap(item => item.sourcePage.split('–').map(Number));
  // Page 682 introduces the Legendary Pokémon. Meowstic has one entry for each gender on page 511.
  const expected = Array.from({ length: 736 }, (_, index) => 12 + index).filter(page => page !== 682);
  assert.deepEqual([...new Set(pages)].sort((a, b) => a - b), expected);
  assert.deepEqual(catalog.species.filter(item => item.sourcePage === '511').map(item => item.name), ['Meowstic (F)', 'Meowstic (M)']);
  assert.equal(catalog.species.length, 735);
});

test('an entry has what its page prints', () => {
  const charizard = species('Charizard');   // p. 32
  assert.deepEqual(charizard.baseStats, { HP: 8, Attack: 8, Defense: 8, 'Special Attack': 11, 'Special Defense': 9, Speed: 10 });
  assert.deepEqual(charizard.abilities, { basic: ['blaze', 'intimidate'], advanced: ['solar-power', 'prime-fury'], high: ['white-flame'] });
  assert.deepEqual(charizard.evolution.map(step => [step.species, step.minLevel]), [['Charmander', undefined], ['Charmeleon', 15], ['Charizard', 30]]);
  assert.deepEqual(charizard.levelUpMoves['47'], ['flamethrower']);
  assert.deepEqual(charizard.forms.map(form => [form.name, form.ability]), [['Mega Evolution X', 'tough-claws'], ['Mega Evolution Y', 'drought']]);
  assert.deepEqual(species('Aegislash').evolution[2], { stage: 3, species: 'Aegislash', minLevel: 40, condition: 'Dusk Stone', item: 'dusk-stone' });   // p. 226
  assert.equal(species('Darmanitan').forms[0].capabilities.levitate, 6);   // p. 418
  assert.deepEqual(catalog.species.filter(item => item.species === 'Wormadam').map(item => item.types[1]), ['Grass', 'Ground', 'Steel']);   // pp. 286-288
  assert.equal(species('Rotom Normal Form').forms.length, 5);   // p. 608
});

test('what a species names is in the catalogue', () => {
  for (const item of catalog.species) {
    const moves = [...Object.values(item.levelUpMoves || {}).flat(), ...['tmMoves', 'eggMoves', 'tutorMoves'].flatMap(field => item[field] || [])];
    const slots = [...Object.values(item.abilities).flat(), ...(item.forms || []).flatMap(form => form.ability || [])].flatMap(slot => slot.options || [slot]);
    const links = { moves, abilities: slots.map(slot => slot.ability || slot), capabilities: (item.specialCapabilities || []).map(link => link.capability || link), items: item.evolution.flatMap(step => step.item || []) };
    for (const [list, named] of Object.entries(links)) for (const id of named) assert.ok(ids[list].has(id), `${item.id}: ${id}`);
  }
});

test('placeholders have no rules, and PENDING.md lists them for the next version', () => {
  const section = fs.readFileSync('PENDING.md', 'utf8').split(/^## /m).find(part => part.startsWith('Placeholders'));
  const listed = [...section.matchAll(/^- \*\*.+?\*\*: (.+)\.$/gm)].flatMap(match => match[1].split(', ')).sort();
  const found = LISTS.flatMap(list => catalog[list].filter(item => item.placeholder));
  assert.deepEqual(listed, found.map(item => `${item.name} (p. ${item.sourcePage})`).sort());
  for (const item of found) for (const field of ['effect', 'summary', 'details', 'activation', 'frequency']) assert.equal(item[field], undefined, item.id);
});

test('the Capability Sticky Hold has the rules of the Ability (Core p. 331)', () => {
  const effect = list => catalog[list].find(item => item.id === 'sticky-hold').effect;
  assert.ok(effect('capabilities'));
  assert.equal(effect('capabilities'), effect('abilities'));
});

test('the build refuses a broken link, and a placeholder with rules', () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-dex-'));
  try {
    fs.cpSync('data', copy, { recursive: true });
    const change = (file, from, to) => { const target = path.join(copy, '03-pokedex', file), text = fs.readFileSync(target, 'utf8'); assert.ok(text.includes(from), from); fs.writeFileSync(target, text.replace(from, to)); };
    change('species/fire.yaml', 'basic: [blaze', 'basic: [blazing');
    change('abilities.yaml', '\n  placeholder: true', '\n  placeholder: true\n  effect: Invented');
    assert.throws(() => loadCatalog(copy), error => /fire\.yaml.*blazing/.test(error.message) && /a placeholder has no rules/.test(error.message));
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
});

test('the entry of a species links to the rules of what it names', () => {
  const line = name => app.split('\n').find(text => text.startsWith(`function ${name}(`));
  const source = [line('sameName'), line('listElement'), app.slice(app.indexOf('function rulesLine('), app.indexOf('// What each kind of linked element is called'))].join('\n');
  const sheet = vm.runInNewContext(`${source};({ speciesRulesMarkup, abilityRulesMarkup })`, { catalogFor: type => catalog[type] || [], esc: value => String(value ?? ''), window: { PTU_CATALOG: catalog } });
  const charizard = sheet.speciesRulesMarkup(species('Charizard'));
  for (const link of ['data-ability-rules="blaze"', 'data-move-rules="flamethrower"', 'data-capability-rules="overland"', 'data-species-rules="charmander"']) assert.ok(charizard.includes(link), link);
  assert.ok(charizard.includes('87.5% male · 12.5% female') && charizard.includes('Pokédex Playtest 1.05+ · p. 32'));
  assert.ok(sheet.speciesRulesMarkup(species('Wormadam Plant Cloak Form')).includes('data-species-rules="wormadam-sandy-cloak-form"'), 'its other forms');
  for (const item of catalog.species) assert.doesNotMatch(sheet.speciesRulesMarkup(item), /undefined|\[object/, item.id);
  assert.match(sheet.abilityRulesMarkup(catalog.abilities.find(item => item.placeholder)), /names it without giving its rules/);
});
