'use strict';

// The homebrew version, as the sheet reads it. `published` is the base version.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { trainer } = require('./helpers/prerequisites.js');
const { loadCatalog } = require('../scripts/build-catalog.js');
const { catalogAt, startingVersion } = globalThis.PTUVersionEngine;

const published = loadCatalog(), homebrew = catalogAt(published, 'homebrew');
const window = {};
for (const file of ['capability-engine.js', 'trainer-engine.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window });
const find = (kind, id, catalog = homebrew) => catalog[kind].find(item => item.id === id);

test('the homebrew is published after the base version, which an existing save keeps', () => {
  assert.deepEqual(published.versions.map(version => version.id), ['base', 'homebrew']);
  assert.equal(catalogAt(published, 'base'), published);
  assert.equal(startingVersion(published, { name: 'Old save' }, ''), 'base');
});

test('a source without pages shows none', () => {
  const app = require('./helpers/app-source.js');
  const pageReference = vm.runInNewContext(`${require('./helpers/app-functions.js').withCalls(['pageReference'], ['sourceName'])};pageReference`, { sourceName: id => id });
  assert.equal(pageReference({ source: 'homebrew' }), 'homebrew');
  assert.equal(pageReference({ source: 'core', sourcePage: '75' }), 'core · p. 75');
  assert.equal(find('classes', 'backpacker').classFeaturePage, undefined);
  assert.ok(app.includes('pageReference({source:item.source,sourcePage:item.classFeaturePage})'), 'the panel of a Class uses it');
});

test('the homebrew adds and changes Abilities, and removes none', () => {
  const added = homebrew.abilities.filter(item => item.source === 'homebrew'), changed = homebrew.abilities.filter(item => item.changedBy);
  assert.deepEqual([added.length, changed.length, homebrew.abilities.length], [152, 153, published.abilities.length + 152]);
  // Only the Abilities of the Mega Evolutions that the Pokédex adds are named without their rules.
  assert.deepEqual(homebrew.abilities.filter(item => item.placeholder).map(item => item.id),
    ['aura-guard', 'dragonize', 'eelevate', 'fire-mane', 'mega-sol', 'piercing-drill', 'spicy-spray']);
});

test('the second version of the reference corrects Abilities', () => {
  assert.ok(find('abilities', 'corrosion').effect.endsWith('The user may Poison and Badly Poison Steel and Poison-Type Pokémon.'));
  assert.equal(find('abilities', 'corrosion').dataNote, undefined);
  assert.ok(find('abilities', 'quill-and-rock').effect.endsWith('\nQuill & Rock must be chosen as Squawkabilly’s level 20 Ability.'));
});

test('the keywords of a homebrew Ability are the ones printed in its text', () => {
  const moves = new Set(homebrew.moves.map(move => move.name));
  for (const { id, effect, keywords = [], connection } of homebrew.abilities) {
    const move = /Connection [-–] ([^.]+)\./.exec(effect)?.[1];
    // Variable Transmission: the Move depends on the Type chosen.
    assert.equal(connection, move === 'See Below' ? undefined : move, id);
    if (connection) assert.ok(moves.has(connection), id);
    assert.equal(keywords.includes('Defensive'), /\bDefensive(\.|\s*$)/.test(effect), id);
    assert.equal(keywords.includes('Innate'), /\bInnate\.(?=\s|$)/.test(effect), id);
  }
});

test('an Ability that becomes Static loses its Trigger and Target', () => {
  for (const item of homebrew.abilities.filter(ability => ability.activation === 'Static')) assert.ok(!item.trigger && !item.target, item.id);
  // The reference leaves out most Targets: ours stay.
  for (const id of ['healer', 'trace', 'shadow-tag', 'download']) assert.equal(find('abilities', id).target, find('abilities', id, published).target);
});

test('a permanent Evasion bonus is applied', () => {
  for (const { id, activation, effect, evasionBonus } of homebrew.abilities) {
    const bonus = activation === 'Static' && /^The user gains \+(\d) Evasion\./.exec(effect)?.[1];
    if (bonus) assert.equal(evasionBonus, Number(bonus), id);
  }
});

test('Pickup gives Scavenger, which keeps the table of the book', () => {
  assert.deepEqual(find('abilities', 'pickup').capabilities, [{ capability: 'scavenger' }]);
  for (const { name, text } of find('abilityKeywords', 'pickup').items) assert.ok(find('capabilities', 'scavenger').effect.includes(`${name}: ${text}`));
});

test('the homebrew adds and changes Moves, and removes none', () => {
  const added = homebrew.moves.filter(item => item.source === 'homebrew'), changed = homebrew.moves.filter(item => item.changedBy);
  assert.deepEqual([added.length, changed.length, homebrew.moves.length], [239, 185, published.moves.length + 239]);
  // The notes in brackets of the reference ("Mould* [Hex]") aren't part of a name.
  for (const { id, name } of added) assert.doesNotMatch(name, /[*[\]]/, id);
});

test('the second version of the reference adds keywords and Capabilities to Moves', () => {
  for (const id of ['healing', 'full-action']) assert.ok(find('moveKeywords', id).effect && !find('moveKeywords', id, published), id);
  assert.deepEqual(find('moves', 'heal-pulse').keywords, ['Aura', 'Healing']);
  assert.equal(find('moves', 'outrage').range, `${find('moves', 'outrage', published).range}, Reckless`);
  assert.equal(find('moves', 'kinesis').range, '6, 1 Target, Swift Action, Trigger, Interrupt');
  assert.equal(find('moves', 'mat-block').damageClass, 'Status');
  // A Capability the GM may grant is only shown; one that is always granted is linked.
  assert.equal(find('moves', 'aerial-ace').special, '(Optional) Grants Guster');
  assert.equal(find('moves', 'aerial-ace').capabilities, undefined);
  assert.equal(find('moves', 'fly').special, 'Grants Sky +3\n(Optional) Grants Guster');
  assert.deepEqual(find('moves', 'fly').capabilityBonuses, { sky: 3 });
  assert.deepEqual(find('moves', 'acid-spray').capabilities, [{ capability: 'intoxicator' }]);
});

test('the second version of the reference changes a Feature and items', () => {
  assert.equal(find('features', 'rider-cavaliers-reprisal').trigger, 'An adjacent foe hits you or your Mount with an attack');
  assert.equal(find('features', 'rider-cavaliers-reprisal', published).trigger, 'An adjacent foe hits your Mount with an attack');
  assert.ok(find('features', 'researcher-fistful-of-force').effect.endsWith('in place of your Special Attack Stat to Judgment’s Damage.'));
  assert.ok(find('items', 'energy-root').effect.endsWith('Energy Roots can be grown and harvested like Herbs, but are not Snack Items.'));
});

test('the third release of the reference changes rules, names and sizes', () => {
  assert.equal(find('abilities', 'comatose').activation, 'At-Will – Standard Action');
  assert.equal(find('abilities', 'magnet-pull').target, 'A Steel-Type Pokémon within 6 meters');
  assert.equal(find('moves', 'gust').range, '4, 1 Target, Wind');
  // The id of a renamed Move stays, as the saves refer to it.
  assert.equal(find('moves', 'sandstorm-sear').name, 'Sandsear Storm');
  assert.ok(find('moves', 'avalanche').effect.includes('12 (3d12+10 / 30)'));
  assert.ok(find('moves', 'sky-drop').resolutionEffect.includes('3 (1d6+5 / 9)'));
  assert.deepEqual(find('features', 'rune-master-ley-lines').tags, ['+Attack or Special Attack']);
  assert.ok(find('features', 'glitch-bender-i-am-error').effect.includes('10: Suppressed'));
  // Its Trigger takes the place of the Target of the book.
  assert.equal(find('features', 'flexible-preparations-coordinator').target, undefined);
  assert.deepEqual(['latios', 'munchlax', 'stonjourner'].map(id => find('species', id).weightClass), [4, 5, 6]);
  // The entry of Timburr, which it evolves from, still says 20.
  const levels = ['timburr', 'gurdurr'].map(id => find('species', id).evolution[1].minLevel);
  assert.deepEqual(levels, [20, 25]);
});

test('no size of a species has a stray space or a misspelt word', () => {
  for (const { id, height = '', size = 'Small', weight = '' } of homebrew.species) {
    assert.doesNotMatch(height + weight, /\d \.|\. \d|\d,\d|'/, id);
    assert.match(size, /^(Small|Medium|Large|Huge|Gigantic)/, id);
  }
});

test('the text of a homebrew Move has no leftover of its source', () => {
  for (const { id, effect = '', setUpEffect = '', resolutionEffect = '', special = '', note = '', range } of homebrew.moves.filter(item => item.source === 'homebrew')) {
    assert.doesNotMatch([effect, setUpEffect, resolutionEffect, special, note, range].join('\n'), /\[\[|\]\]|»|NOTE:|undefined|Pokemon/, id);
  }
});

test('the dice printed in a homebrew Move are those of its Damage Base', () => {
  for (const { id, effect = '', resolutionEffect = '' } of homebrew.moves.filter(item => item.source === 'homebrew')) {
    for (const [, base, dice, average] of (effect + resolutionEffect).matchAll(/(?:DB|Damage Base|lowered to|Base be|Base of) (\d+)(?: instead)? \((\d+d\d+\+\d+) \/ (\d+)\)/g)) {
      const row = homebrew.damageChart[base];
      assert.ok(JSON.stringify(row).includes(dice) && JSON.stringify(row).includes(average), `${id}: DB ${base} is ${JSON.stringify(row)}`);
    }
  }
});

test('the Moves that Sharpness and Wind Power list have the keyword', () => {
  for (const [ability, label, keyword] of [['sharpness', 'Slice Moves', 'Slice'], ['wind-power', 'Wind Moves', 'Wind']]) {
    const names = new RegExp(`${label}: ([^\n]+)`).exec(find('abilities', ability).effect)[1].split(', ')
      .map(name => name.replace('*', ''));
    assert.deepEqual(homebrew.moves.filter(move => move.keywords?.includes(keyword)).map(move => move.name).sort(), names.sort(), ability);
  }
});

test('a changed Move keeps the keywords of its Range', () => {
  assert.deepEqual(find('moves', 'solar-beam').keywords, ['Set-Up']);
  assert.deepEqual(find('moves', 'seed-flare').keywords, ['Smite', 'Spirit Surge']);
  assert.deepEqual(find('moves', 'secret-sword').keywords, ['Slice']);
  assert.equal(find('moves', 'secret-sword', published).keywords, undefined);
});

test('every Move of Variable Transmission exists', () => {
  const names = [...find('abilities', 'variable-transmission').effect.matchAll(/Move: ([^\n]+)/g)].map(([, name]) => name);
  assert.equal(names.length, 5);
  for (const name of names) assert.ok(homebrew.moves.some(move => move.name === name), name);
});

test('the base version has no space before an apostrophe', () => {
  assert.doesNotMatch(JSON.stringify(published.moves), /\w ’s\b/);
});

test('the homebrew adds 23 Edges and changes Grace', () => {
  const added = homebrew.edges.filter(item => item.source === 'homebrew');
  assert.deepEqual([added.length, homebrew.edges.length], [23, published.edges.length + 23]);
  assert.deepEqual(homebrew.edges.filter(item => item.changedBy).map(item => item.id), ['grace']);
  assert.ok(find('edges', 'grace').effect.startsWith(find('edges', 'grace', published).effect));
  assert.match(find('edges', 'grace').effect, /\nBonus: Once per Scene/);
  for (const { id, effect } of added) {
    assert.ok(homebrew.relations.requires[id]?.length, id);
    assert.doesNotMatch(effect, /\[\[|\]\]|Pokemon|\w\(|\.\(/, id);
  }
});

test('Up To Speed adds a third of the Speed Evasion to Overland, up to 2', () => {
  const overland = speed => window.PTUCapabilityEngine.calculate({}, [find('edges', 'up-to-speed')], { speed }).overland;
  assert.deepEqual([0, 2, 3, 5, 6, 9].map(overland), [5, 5, 6, 6, 7, 7]);
});

test('Bare Necessities crafts at half of the price of the book', () => {
  const crafts = homebrew.relations.crafts['bare-necessities'];
  assert.equal(crafts.length, 9);
  for (const { item, cost } of crafts) {
    const price = find('items', item).cost;
    assert.equal(cost, typeof price === 'number' ? price / 2 : undefined, item);
  }
});

test('Mixed Power replaces Mixed Sweeper, and Basic Ranged Attacks has no Level', () => {
  assert.equal(find('pokeEdges', 'mixed-sweeper'), undefined);
  assert.ok(find('pokeEdges', 'mixed-sweeper', published));
  assert.deepEqual(homebrew.relations.grants['mixed-power-poke-edge'], [{ ability: 'twisted-power', pokemon: true }]);
  assert.deepEqual(homebrew.relations.requires['basic-ranged-attacks'].flatMap(Object.keys), ['capability']);
  assert.deepEqual(homebrew.pokeEdgeRules, published.pokeEdgeRules);
});

test('the homebrew adds Capabilities, and says which ones have no rules', () => {
  const added = homebrew.capabilities.filter(item => item.source === 'homebrew');
  assert.equal(added.length, 13);
  assert.deepEqual(added.filter(item => item.placeholder).map(item => item.name), ['Gravitic Tolerance', 'Psychic Navigator']);
  for (const { id, effect, placeholder } of added) assert.equal(Boolean(effect), !placeholder, id);
});

test('Set-Up and Double Strike are the Move keywords that change', () => {
  assert.deepEqual(homebrew.moveKeywords.filter(item => item.changedBy).map(item => item.id).sort(), ['double-strike', 'set-up']);
});

// A Trainer who follows the homebrew.
const brewer = options => trainer({ ...options, rules: homebrew });

test('the homebrew replaces Strike Again! and adds seven General Features', () => {
  const added = homebrew.features.filter(item => item.source === 'homebrew' && !item.classId).map(item => item.name);
  assert.deepEqual(added, ['Nurse', 'Combat Medic', 'Mixed Power', 'Speed Demon', 'Ow The Edge', 'Natural Selection', 'All-Seeing Eyes']);
  const sheet = brewer({ features: ['ravager-orders'] });
  assert.ok(sheet.owns('strike-there') && sheet.owns('reckless-advance') && !sheet.owns('strike-again'));
  assert.ok(trainer({ features: ['ravager-orders'] }).owns('strike-again'), 'the base version is unchanged');
});

test('a General Feature of the homebrew gives its Edges, Abilities and Moves', () => {
  const sheet = brewer({ features: ['ow-the-edge', 'natural-selection', 'all-seeing-eyes'] });
  assert.deepEqual([...sheet.pickSources()].map(({ feature, allowed }) => [feature.id, allowed]), [['ow-the-edge', 2]]);
  assert.deepEqual([...sheet.trainerMoves().keys()].map(move => move.name).sort(), ['Nature Power', 'Secret Power']);
  assert.deepEqual([...sheet.trainerAbilities().keys()].map(ability => ability.name), ['Perception']);
});

test('the two Edges of Ow The Edge are Edges left to choose, on its card and with the Edges', () => {
  const sheet = brewer({ features: [{ name: 'Ow The Edge', featureId: 'ow-the-edge', statChoice: 'HP' }] });
  const options = () => ({ ...sheet.trainerChoicesLeft().options });
  assert.deepEqual(options(), { edges: 2, features: 0 }, 'they count in the Edges step, not in the Features step');
  assert.ok(sheet.edgeIssues().includes('Ow The Edge: choose 2 more (Edge).'), 'and are reported with the Edges');
  assert.ok(!sheet.featureIssues().some(issue => issue.startsWith('Ow The Edge')));
  const fields = sheet.featurePickControls(homebrew.features.find(item => item.id === 'ow-the-edge'), sheet.state.features[0]);
  assert.equal(fields.match(/data-pick-feature="ow-the-edge"/g)?.length, 2, 'its card has a field for each one');
  const traveler = homebrew.edges.find(item => item.name === 'Traveler').id;
  sheet.setPick('ow-the-edge', 'edge', 0, traveler);
  assert.deepEqual(options(), { edges: 1, features: 0 });
  const [first, second] = sheet.featurePickControls(homebrew.features.find(item => item.id === 'ow-the-edge'), sheet.state.features[0])
    .split('<select').slice(1);
  assert.match(first, new RegExp(`value="${traveler}" selected`));
  assert.doesNotMatch(second, new RegExp(`value="${traveler}"`), 'an Edge already taken is not offered again (decided by the user)');
  assert.doesNotMatch(second, /disabled/, 'what can’t be chosen isn’t shown');
});

test('Juggler gives Quick Switch instead of asking for it', () => {
  const skills = { Acrobatics: 'Novice', Guile: 'Novice' };
  assert.equal(brewer({ skills }).check('juggler').ok, true);
  assert.equal(trainer({ skills }).check('juggler').ok, false);
  assert.ok(brewer({ skills, classes: ['Juggler'] }).owns('quick-switch'));
});

test('Complex Orders only counts Orders that have targets', () => {
  const check = features => brewer({ classes: ['Commander'], features }).check('complex-orders-commander').ok;
  assert.equal(check(['mobilize-commander', 'focused-command']), false);
  assert.equal(check(['mobilize-commander', 'agility-training']), true);
});

test('a Feature that gives an Edge opens it as a pick, whatever its prerequisites', () => {
  for (const [id, cls] of [['leadership-commander', 'Commander'], ['peerless-elegance-coordinator', 'Coordinator']]) {
    const source = [...brewer({ classes: [cls], features: [id] }).pickSources()].find(({ pick }) => pick.id === 'leader');
    assert.deepEqual([...source.pick.edges], ['leader'], id);
    assert.equal(source.pick.waive, 'all', id);
  }
});

test('the tags of a Class and of its Class Feature agree', () => {
  for (const cls of homebrew.classes) assert.deepEqual(homebrew.features.find(item => item.classId === cls.id && item.name === cls.name).tags, cls.tags, cls.id);
  for (const id of ['coordinator', 'enduring-soul', 'juggler']) {
    const tag = find('classes', id).tags[1];
    for (const feature of homebrew.features.filter(item => item.classId === id)) assert.ok(feature.tags.includes(tag), `${feature.id}: ${tag}`);
  }
});

test('the text of a homebrew Feature has no leftover of its source', () => {
  for (const { id, effect = '', trigger = '', target = '', note = '', prerequisites = '' } of [...homebrew.features, ...homebrew.grantedFeatures, ...homebrew.items].filter(item => item.source === 'homebrew' || item.changedBy)) {
    assert.doesNotMatch([effect, trigger, target, note, prerequisites].join('\n'), /\[\[|\]\]|undefined|Pokemon\b|[ﬀﬁﬂ]|\w'\w| {2}/, id);
  }
});

// The options a Researcher can pick for the Feature given by the Class.
const fieldFeatures = (choice, options) => {
  const sheet = brewer({ classes: [{ name: 'Researcher', choice }], ...options }), from = [...sheet.pickSources()].find(({ feature }) => feature.id === 'researcher-researcher');
  return [...sheet.pickChoices(from)].filter(({ blocked }) => !blocked).map(({ item }) => item.id);
};

test('the homebrew adds four Fields of Study to Researcher, with four Features each', () => {
  const fields = find('classes', 'researcher').choice.options.map(option => option.name), before = find('classes', 'researcher', published).choice.options.map(option => option.name);
  assert.deepEqual(fields.filter(name => !before.includes(name)), ['Gadgeteer', 'Engineer', 'Jailbreaker', 'Upgrader'].map(name => `${name} Research Field`));
  for (const field of fields.slice(before.length)) assert.equal(homebrew.features.filter(item => item.classId === 'researcher' && item.specialization === field).length, 4, field);
  assert.deepEqual(fieldFeatures('Gadgeteer Research Field', { skills: { 'Technology Education': 'Novice' } }), ['researcher-improvised-gadgets']);
  assert.deepEqual(fieldFeatures('Upgrader Research Field', { skills: { 'Technology Education': 'Novice' } }), [], 'it also needs Medicine Education');
  assert.deepEqual(fieldFeatures('Engineer Research Field', { edges: ['Pokébot Training'] }), ['researcher-engineer']);
});

test('the Recipes of a homebrew Field open with the Feature they need', () => {
  const recipes = (...features) => { const sheet = brewer({ classes: [{ name: 'Researcher', choice: 'Jailbreaker Research Field' }], features }); return homebrew.grantedFeatures.filter(item => item.className === 'Researcher' && item.category === 'Recipe' && sheet.owns(item.id)).map(item => item.name); };
  assert.deepEqual(recipes('researcher-jailbreaker'), ['Basic Cases']);
  assert.deepEqual(recipes('researcher-jailbreaker', 'researcher-case-specialist'), ['Basic Cases', 'Trick Cases']);
  const added = homebrew.grantedFeatures.filter(item => item.source === 'homebrew' && item.classId === 'researcher');
  assert.equal(added.length, 12);
  for (const { id, category } of added) {
    assert.equal(category, 'Recipe', id);
    assert.ok(homebrew.features.some(item => homebrew.relations.grants[item.id]?.some(link => link.feature === id && link.ifQualified)), `${id} is opened by a Feature`);
    for (const { item, cost } of homebrew.relations.crafts[id]) assert.ok(cost === undefined || !(find('items', item).cost <= cost), `${item} costs less to make than to buy`);
  }
});

test('the items that a homebrew Field makes exist, and say when their rules are missing', () => {
  const made = new Set(['poke-ball-cases', 'pokebots', 'augmentations', 'equipment']);
  const added = homebrew.items.filter(item => item.source === 'homebrew' && made.has(item.section)), named = added.filter(item => item.placeholder);
  assert.deepEqual([...new Set(named.map(item => item.section))].sort(), ['augmentations', 'equipment', 'pokebots']);
  assert.deepEqual(added.filter(item => item.section === 'poke-ball-cases' && !item.effect), []);
  const crafted = new Set(Object.values(homebrew.relations.crafts).flat().map(link => link.item));
  for (const { id } of added) assert.ok(crafted.has(id), id);
});

test('the Features that the homebrew replaces in Researcher leave no link behind', () => {
  for (const id of ['researcher-instant-analysis', 'researcher-live-and-learn', 'researcher-medical-techniques', 'researcher-genetic-memory']) {
    assert.ok(find('features', id, published) && !find('features', id), id);
    assert.ok(!JSON.stringify(homebrew.relations).includes(id), id);
  }
});

test('Witch Hunter gives Psionic Sight and Mindlock, instead of Mental Resistance', () => {
  const sheet = features => brewer({ classes: [{ name: 'Researcher', choice: 'Occultism Research Field' }], features });
  const hunter = sheet(['researcher-witch-hunter']);
  assert.ok(hunter.owns('psionic-sight'));
  assert.deepEqual([...hunter.trainerSpecialCapabilities().keys()].map(capability => capability.id), ['mindlock']);
  assert.ok(![...hunter.pickSources()].some(({ pick }) => pick.id === 'psionic-sight'));
  assert.deepEqual([...sheet(['researcher-psionic-analysis']).trainerAbilities().keys()].map(ability => ability.name), ['Forewarn']);
});

test('Travel Archive gives Keen Eye without a choice', () => {
  const archive = { featureId: 'travel-archive-chronicler', grantedBy: 'chronicler-chronicler', pick: 'archive' }, abilities = sheet => [...sheet.trainerAbilities().keys()].map(ability => ability.name);
  assert.deepEqual(abilities(brewer({ classes: ['Chronicler'], features: [archive] })), ['Keen Eye']);
  assert.deepEqual(abilities(brewer({ classes: ['Chronicler'], features: [{ ...archive, choice: 'Perception' }] })), ['Keen Eye'], 'a choice made under other rules has no effect');
});

test('Design Time needs two Fashionista Skills at Master, and gives Designer', () => {
  const fashionista = rank => brewer({ classes: [{ name: 'Fashionista', choice: 'Charm', choice2: 'Guile' }], skills: { Charm: 'Master', Guile: rank }, features: ['dashing-makeover-fashionista', 'style-is-eternal-fashionista', 'accessorize-fashionista'] });
  assert.equal(fashionista('Master').check('design-time-fashionista').ok, true);
  assert.equal(fashionista('Expert').check('design-time-fashionista').ok, false);
  assert.deepEqual(homebrew.relations.grants['design-time-fashionista'], [{ ability: 'designer' }]);
});

test('Natural Fighter links the two Moves it lists for each terrain', () => {
  const printed = [...find('features', 'survivalist-natural-fighter').effect.matchAll(/^» \w+: (.+) or (.+)$/gm)].flatMap(([, first, second]) => [first, second]);
  assert.equal(printed.length, 18);
  assert.deepEqual(homebrew.relations.grants['survivalist-natural-fighter'].map(link => find('moves', link.move).name).sort(), printed.sort());
});

test('Athlete opens with Adept Athletics alone, and Roughneck no longer needs Athletics', () => {
  assert.equal(brewer({ skills: { Athletics: 'Adept' } }).check('athlete').ok, true);
  assert.equal(trainer({ skills: { Athletics: 'Adept' } }).check('athlete').ok, false);
  assert.equal(brewer({ edges: ['Intimidating Presence'] }).check('roughneck').ok, true);
});

test('Ninja gives Sneak’s Tricks and the Moves of Poison Weapons, and Weightless Step a choice', () => {
  const sheet = brewer({ classes: ['Ninja'], features: ['ninja-poison-weapons', { featureId: 'ninja-weightless-step', choice: 'Quick Feet' }] });
  const source = [...sheet.pickSources()].find(({ pick }) => pick.id === 'sneaks-tricks');
  assert.deepEqual([...source.pick.edges], ['sneak-s-tricks']);
  assert.deepEqual([...sheet.trainerMoves().keys()].map(move => move.name).sort(), ['Cross Poison', 'Double Team', 'Poison Fang', 'Poison Powder']);
  assert.deepEqual([...sheet.trainerAbilities().keys()].map(ability => ability.name), ['Quick Feet']);
  assert.equal(brewer({ skills: { Stealth: 'Novice' } }).check('ninja').ok, true, 'no Combat needed');
});

test('Oracle gives Forewarn, and Two-Second Preview gives a Feature and an Edge at each Rank', () => {
  const abilities = sheet => [...sheet.trainerAbilities().keys()].map(ability => ability.name);
  assert.deepEqual(abilities(brewer({ classes: ['Oracle'] })), ['Forewarn']);
  assert.deepEqual(abilities(trainer({ classes: ['Oracle'] })), ['Pickup']);
  const sheet = brewer({ classes: ['Oracle'], features: [{ featureId: 'oracle-two-second-preview', rank: 2 }] });
  const allowed = Object.fromEntries([...sheet.pickSources()].map(({ pick, allowed }) => [pick.id, allowed]));
  assert.deepEqual(allowed, { sight: 2, reflex: 2 });
  assert.ok(!homebrew.relations.grants['oracle-two-second-preview']);
});

test('Mountain of Faith replaces Lay on Hands, and its Ability teaches its Connected Move', () => {
  assert.ok(find('features', 'sage-lay-on-hands', published) && !find('features', 'sage-lay-on-hands'));
  assert.ok(!JSON.stringify(homebrew.relations).includes('sage-lay-on-hands'));
  const sheet = brewer({ classes: ['Sage'], features: [{ featureId: 'sage-mountain-of-faith', choice: 'Wishmaster' }] });
  assert.deepEqual([...sheet.trainerAbilities().keys()].map(ability => ability.name), ['Wishmaster']);
  assert.ok([...sheet.trainerMoves().keys()].some(move => move.name === 'Wish'));
});

test('Rune Master opens with Basic Runes and teaches Hidden Power itself; its removed Features leave no links', () => {
  assert.equal(brewer({ edges: ['Basic Runes'] }).check('rune-master').ok, true);
  const sheet = brewer({ classes: ['Rune Master'] });
  assert.deepEqual([...sheet.trainerMoves().keys()].map(move => move.name), ['Hidden Power']);
  assert.deepEqual([...sheet.trainerSpecialCapabilities().keys()], [], 'no more Gather Unown');
  for (const id of ['rune-master-hidden-power', 'rune-master-sentry-runes']) {
    assert.ok(find('features', id, published) && !find('features', id));
    assert.ok(!JSON.stringify(homebrew.relations).includes(id));
  }
  const glyph = { classes: ['Rune Master'], skills: { 'Occult Education': 'Master' }, edges: ['Tag Scribe'] };
  assert.equal(brewer({ ...glyph, features: ['rune-master-glyph', 'rune-master-rewrite', 'rune-master-words-of-power'] }).check('rune-master-ley-lines').ok, true);
  assert.equal(brewer({ ...glyph, features: ['rune-master-rewrite', 'rune-master-words-of-power', 'rune-master-alarm-runes'] }).check('rune-master-ley-lines').ok, false, 'Glyph is required');
});

test('the homebrew changes the Moves and Abilities that GoT Classes give', () => {
  const sheet = brewer({ classes: [{ name: 'Stone Warrior', choice: 'Accelerock', choice2: 'Wide Guard' }, { name: 'Earth Shaker', choice: 'Mud-Slap', choice2: 'Bulldoze' }],
    features: ['shade-caller-twisted-soul', 'apparition-silent-assassin', { featureId: 'stone-warrior-rock-power', choice: 'Cave Crasher' }] });
  assert.deepEqual([...sheet.trainerMoves().keys()].map(move => move.name).sort(), ['Accelerock', 'Bulldoze', 'Mud-Slap', 'Wide Guard']);
  assert.deepEqual([...sheet.trainerAbilities().keys()].map(ability => ability.name).sort(), ['Cave Crasher', 'Conqueror']);
  assert.deepEqual([...sheet.trainerSpecialCapabilities().keys()].map(capability => capability.id), ['dead-silent'], 'the Bonus of Silent Assassin lasts');
  assert.equal(brewer({ skills: { 'Occult Education': 'Adept' } }).check('arcanist').ok, true, 'Arcanist no longer needs Arcane Training');
});

test('Backpacker gives its Edges, and Hero’s Journey two Talents at each of its four Ranks', () => {
  assert.equal(brewer({ edges: ['Traveler'] }).check('backpacker').ok, true);
  const sheet = brewer({ classes: ['Backpacker'], features: [{ featureId: 'backpacker-hero-s-journey', rank: 4 }] });
  const allowed = Object.fromEntries([...sheet.pickSources()].map(({ pick, allowed }) => [pick.id, allowed]));
  assert.deepEqual(allowed, { enhancement: 1, stunt: 2, talent: 8 });
  const talents = [...sheet.pickChoices([...sheet.pickSources()].find(({ pick }) => pick.id === 'talent'))];
  assert.deepEqual(talents.filter(({ blocked }) => blocked).map(({ item }) => item.name), ['Wear it Better'], 'it needs Expert Survival');
});

test('Movement Mastery also waives the prerequisites of its Edges when they are taken later', () => {
  const talent = { featureId: 'movement-mastery-backpacker', grantedBy: 'backpacker-hero-s-journey', pick: 'talent' };
  const without = brewer({ classes: ['Backpacker'], features: ['backpacker-hero-s-journey'] });
  const sheet = brewer({ classes: ['Backpacker'], features: ['backpacker-hero-s-journey', talent] });
  assert.equal(without.check('wallrunner').ok, false);
  assert.equal(sheet.check('wallrunner').ok, true);
  assert.equal(sheet.check('virtuoso').ok, false, 'only its own Edges');
});

test('Medic and Glitch Bender give what their Features name', () => {
  assert.equal(brewer({ edges: ['Medic Training'] }).check('medic').ok, true);
  const medic = brewer({ classes: ['Medic'], features: [{ featureId: 'medic-i-m-a-doctor', rank: 2 }] });
  assert.deepEqual(Object.fromEntries([...medic.pickSources()].map(({ pick, allowed }) => [pick.id, allowed])), { clinic: 2, care: 2 });
  const doctor = { classes: ['Medic'], skills: { 'Medicine Education': 'Expert' }, features: ['medic-i-m-a-doctor'] };
  assert.equal(brewer(doctor).check('medic-proper-care').ok, false);
  assert.equal(brewer({ ...doctor, edges: ['Field Clinic'] }).check('medic-proper-care').ok, true);
  const glitch = brewer({ classes: ['Glitch Bender'], features: ['glitch-bender-null-error'] });
  assert.deepEqual([...glitch.trainerAbilities().keys()].map(ability => ability.name), ['Synchronize']);
  assert.deepEqual([...glitch.trainerMoves().keys()].map(move => move.name).sort(), ['Disable', 'Snatch']);
});

test('the homebrew adds Books, Future Drugs, Sci-Fi Gear and Poké Ball Accessories', () => {
  const count = id => homebrew.items.filter(item => item.section === id).length;
  assert.deepEqual(['books', 'future-drugs', 'sci-fi-gear', 'poke-ball-accessories'].map(count), [18, 12, 20, 4]);
  assert.ok(['books', 'future-drugs', 'sci-fi-gear', 'poke-ball-accessories'].every(id => !published.itemSections.some(section => section.id === id)));
  assert.ok(find('items', 'first-aid-manual').effect.includes('Rank 2 – Expert Medicine Education'), 'Medic names it');
  assert.equal(find('items', 'combat-medics-primer').placeholder, undefined, 'its second version gives its rules');
  assert.ok(find('items', 'combat-medics-primer').effect.includes('» Rank 2 – Expert Medicine Education: Once per Scene'));
  assert.deepEqual(['poke-ball-cannon', 'lifting-frame'].map(id => find('items', id).twoHanded), [true, true]);
  assert.equal(find('items', 'master-ball').cost, find('items', 'master-ball', published).cost, 'a price that the reference gets wrong stays as in the book');
  assert.deepEqual([find('items', 'shock-collar').cost, find('items', 'shock-collar', published).cost], [500, 3500]);
});

test('Sci-Fi Gear applies its permanent effects when it is worn', () => {
  const sheet = brewer({ gear: { head: { itemId: 'x-ray-goggles' }, mainHand: { itemId: 'lifting-frame' }, offHand: { itemId: 'handheld-propeller' } } });
  assert.deepEqual([...sheet.trainerSpecialCapabilities().keys()].map(capability => capability.id), ['x-ray-vision']);
  const plain = brewer();
  assert.equal(sheet.trainerCapabilities().power, plain.trainerCapabilities().power + 2);
  assert.equal(sheet.trainerCapabilities().swim, plain.trainerCapabilities().swim + 3);
});

test('Arcane Weapon Moves have the Ranks of the book in the homebrew, and a saved Arcane Weapon keeps its Moves', () => {
  // The homebrew had made them Adept and Master for a time: the Moves chosen then are kept by their place, not by their Rank.
  const weapon = { type: 'Large Melee', arcane: true, moves: ['energy-blast', 'bane'] };
  const moves = (sheet, rank) => [...sheet({ skills: { 'Occult Education': rank }, gear: { mainHand: { weapon } } }).weaponMoves().map(entry => entry.move.name)];
  for (const sheet of [trainer, brewer]) {
    assert.deepEqual(moves(sheet, 'Untrained'), []);
    assert.deepEqual(moves(sheet, 'Novice'), ['Energy Blast']);
    assert.deepEqual(moves(sheet, 'Expert'), ['Energy Blast', 'Bane']);
  }
  assert.ok(find('edges', 'expanded-repertoire').effect.startsWith('Choose one Adept Weapon or Novice Arcane Weapon Move'));
  assert.equal(find('features', 'arcanist-soul-investment').effect, find('features', 'arcanist-soul-investment', published).effect);
});

test('the homebrew adds the species of generations 7 to 9 and of Hisui, in the format of the base version', () => {
  const added = homebrew.species.filter(item => item.source === 'homebrew');
  assert.deepEqual([added.length, homebrew.species.length], [385, published.species.length + 385]);
  const species = id => find('species', id);
  // A regional form is an entry of its species, and its evolution names that form.
  assert.equal(species('raichu-alola').species, 'Raichu');
  assert.deepEqual(species('raichu-alola').evolution[2], { stage: 3, species: 'Raichu', form: 'Alola', minLevel: 20, condition: 'Thunderstone', item: 'thunder-stone' });
  // Evo: a Move learned on evolving.
  assert.deepEqual(species('charjabug').levelUpMoves.Evo, ['charge']);
  // The Pokédex of generation 9 has one list for TM and Tutor Moves.
  assert.ok(species('sprigatito').tmTutorMoves.includes('acrobatics') && !species('sprigatito').tmMoves);
  // "00.0% Male / 00.0% Female" is genderless; "00.0% Male / 100.0% Female" isn't.
  assert.deepEqual([species('gimmighoul').genderRatio, species('tinkatink').genderRatio], ['Genderless', 0]);
  assert.deepEqual(species('darmanitan-galar').forms.map(form => form.name), ['Zen Mode']);
  assert.deepEqual(species('oricorio').forms.map(form => form.types[0]), ['Electric', 'Psychic', 'Ghost']);
  // What a source doesn't print is left out, not made up.
  assert.deepEqual([species('primarina').size, species('primarina').weightClass], ['Medium', 3]);
  assert.deepEqual(species('quaxly').specialCapabilities.find(link => link.capability === 'naturewalk').terrains, ['Beach', 'Ocean']);
  // Its second version: Mega Evolutions, with an Ability it names without its rules; a "Legendary" flag isn't a form.
  assert.deepEqual(species('scovillain').forms, [{ name: 'Mega Evolution', ability: 'spicy-spray', statChanges: { Attack: 3, Defense: 2, 'Special Attack': 3, 'Special Defense': 2 } }]);
  assert.deepEqual(species('magearna').forms.map(form => form.name), ['Mega Evolution']);
  // A stage keeps the later stages that one of them lists through it, and no other branch.
  assert.deepEqual(species('applin').evolution.map(step => step.species), ['Applin', 'Flapple', 'Appletun', 'Dipplin', 'Hydrapple']);
  assert.deepEqual(species('flapple').evolution.map(step => step.species), ['Applin', 'Flapple']);
  assert.deepEqual(species('duraludon').evolution.map(step => step.species), ['Duraludon', 'Archaludon']);
  assert.equal(species('enamorus-therian-forme').species, 'Enamorus');
});

test('the entry of a homebrew species shows its forms, its Moves learned on evolving and its TM/Tutor list', () => {
  const source = require('./helpers/app-functions.js').withCalls(['speciesRulesMarkup'], ['catalogFor']);
  const sheet = vm.runInNewContext(`${source};({ speciesRulesMarkup })`, { catalogFor: type => homebrew[type] || [], esc: value => String(value ?? ''), window: { PTU_CATALOG: homebrew } });
  const entry = id => sheet.speciesRulesMarkup(find('species', id));
  // Pikachu's page links to Raichu alone, Raichu Alola's to itself.
  // The Pichu of the base version, without the step to Raichu Alola that the homebrew gives it.
  const pichu = find('species', 'pichu', published);
  assert.ok(entry('raichu-alola').includes('<strong>Raichu Alola</strong>'));
  assert.ok(sheet.speciesRulesMarkup({ ...pichu, evolution: [...pichu.evolution.slice(0, 2), { stage: 3, species: 'Raichu', form: 'Alola' }] }).includes('data-species-rules="raichu-alola"'));
  assert.ok(!sheet.speciesRulesMarkup(pichu).includes('data-species-rules="raichu-alola"'));
  assert.match(entry('charjabug'), /<li><small>On Evolution<\/small> <button[^>]*data-move-rules="charge"/);
  assert.match(entry('sprigatito'), /TM\/Tutor <small>46<\/small>/);
  for (const item of homebrew.species) assert.doesNotMatch(sheet.speciesRulesMarkup(item), /undefined|\[object|Level Evo/, item.id);
});

test('the build refuses an evolution to a form that no entry has, and a size without all its lines', () => {
  const os = require('node:os'), path = require('node:path'), copy = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-brew-dex-'));
  try {
    fs.cpSync('data', copy, { recursive: true });
    const target = path.join(copy, '04-homebrew', 'species', 'electric.yaml'), text = fs.readFileSync(target, 'utf8');
    fs.writeFileSync(target, text.replace('species: Raichu, form: Alola', 'species: Raichu, form: Kanto').replace('\n  weightClass: 2\n', '\n'));
    assert.throws(() => loadCatalog(copy, { drafts: true }), error => /raichu-alola: invalid "evolution"/.test(error.message) && /invalid "size"/.test(error.message));
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
});

test('Naturewalk names more terrains in the homebrew, and the Survivalist keeps those of the book', () => {
  const book = ['Grassland', 'Forest', 'Wetlands', 'Ocean', 'Tundra', 'Mountain', 'Cave', 'Urban', 'Desert'];
  assert.deepEqual(find('capabilities', 'naturewalk', published).terrains, book);
  assert.deepEqual(find('capabilities', 'naturewalk').terrains, [...book, 'Beach', 'Freshwater', 'Taiga']);
  for (const catalog of [published, homebrew]) assert.deepEqual(find('classes', 'survivalist', catalog).choice.options.map(option => option.name), book);
  // The base version still refuses a terrain that only the homebrew has.
  const os = require('node:os'), path = require('node:path'), copy = fs.mkdtempSync(path.join(os.tmpdir(), 'ptu-terrain-'));
  try {
    fs.cpSync('data', copy, { recursive: true });
    const target = path.join(copy, '03-pokedex', 'species', 'water.yaml'), text = fs.readFileSync(target, 'utf8');
    fs.writeFileSync(target, text.replace('terrains: [Wetlands]', 'terrains: [Beach]'));
    assert.throws(() => loadCatalog(copy), /invalid "specialCapabilities"/);
  } finally { fs.rmSync(copy, { recursive: true, force: true }); }
});

test('the homebrew changes the species of the base version, and keeps the book where the reference only loses something', () => {
  const species = (id, catalog = homebrew) => find('species', id, catalog);
  assert.equal(homebrew.species.filter(item => item.changedBy).length, 733);
  // Its Move lists, as they are.
  assert.deepEqual([species('bulbasaur').levelUpMoves['33'], species('bulbasaur', published).levelUpMoves['33']], [['power-whip'], ['synthesis']]);
  // Its Abilities and Gender Ratios, and those of the core of the site. Its second version keeps the Base Stats of the book.
  assert.deepEqual(species('fletchling').abilities.basic, ['keen-eye', 'gale-wings']);
  assert.deepEqual(species('aegislash').baseStats, species('aegislash', published).baseStats);
  // The Mega Evolutions it adds come after those of the book.
  assert.deepEqual(species('absol').forms.map(form => form.name), ['Mega Evolution', 'Mega Evolution Z']);
  assert.deepEqual(species('absol').forms[0], species('absol', published).forms[0]);
  assert.deepEqual(species('raichu').forms.map(form => [form.name, form.ability]), [['Mega Evolution X', 'electric-surge'], ['Mega Evolution Y', 'no-guard']]);
  assert.deepEqual(species('staraptor').forms[0].types, ['Fighting', 'Flying']);
  // Mew still learns every TM and Tutor Move, as the book says.
  for (const field of ['tmMoves', 'tutorMoves']) assert.deepEqual(species('mew')[field], species('mew', published)[field], field);
  assert.deepEqual([species('tornadus-incarnate-forme').genderRatio, species('meowstic-m').genderRatio, species('staryu').genderRatio], [100, 100, 'Hermaphrodite']);
  // Evolutions to its new species and forms, and the Minimum Level of an evolution by item.
  assert.deepEqual(species('pikachu').evolution.map(step => [step.species, step.form, step.minLevel]), [['Pichu', undefined, undefined], ['Pikachu', undefined, 10], ['Raichu', undefined, 20], ['Raichu', 'Alola', 20]]);
  assert.deepEqual(species('eevee').evolution.find(step => step.species === 'Sylveon'), { stage: 2, species: 'Sylveon', minLevel: 20, condition: 'Moon Stone', item: 'moon-stone' });
  assert.deepEqual(species('girafarig').evolution[1], { stage: 2, species: 'Farigiraf', minLevel: 30 });
  // Two last stages that the book prints as second ones: corrected in the base version too, where the entry says so.
  for (const id of ['litwick', 'lampent', 'chandelure', 'axew', 'fraxure', 'haxorus']) {
    assert.deepEqual(species(id).evolution.map(step => step.stage), [1, 2, 3], id);
    assert.deepEqual(species(id, published).evolution.map(step => step.stage), [1, 2, 3], id);
    assert.match(species(id, published).dataNote, /The Pokédex prints “2 - (Chandelure|Haxorus)”/, id);
  }
  // What the reference loses stays as in the book.
  assert.equal(species('nidoran-f').skills.Combat, '3d6-1');
  assert.deepEqual(species('sandslash').abilities.high, species('sandslash', published).abilities.high);
  assert.ok(species('kyurem-zekrom-fusion-forme').levelUpMoves['43'].includes('fusion-bolt'));
});
