'use strict';

/* Builds catalog.js and catalog.json from the YAML files in data/.
 *   node scripts/build-catalog.js          writes both files
 *   node scripts/build-catalog.js --check  fails if they are out of date
 * The data format is documented in data/README.md.
 */
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const YAML = require('yaml');

require('../prerequisite-engine.js');
require('../capability-engine.js');
require('../pokemon-engine.js');
require('../version-engine.js');

const root = path.resolve(__dirname, '..');
const { kinds: CONDITION_KINDS, pokemonKinds: POKEMON_KINDS, RANKS } = globalThis.PTUPrerequisiteEngine;
const { CAPABILITIES } = globalThis.PTUCapabilityEngine;
const { CONTEST_STATS } = globalThis.PTUPokemonEngine;
const { applyChanges: applyVersion, diff, isCustom, parentOf } = globalThis.PTUVersionEngine;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Accepted fields, in their canonical order. `!` marks a required field.
const RULE_FIELDS = {
  id: 'string!', name: 'string!', category: 'string!', tags: 'array', activation: 'string', activationStatus: 'string',
  cost: 'string', ingredients: 'string', condition: 'string', trigger: 'string', target: 'string', onPokemon: 'object', experience: 'object', egg: 'object', capture: 'object', stab: 'object', effect: 'string', summary: 'string', note: 'string', specialRules: 'string', details: 'array', repeatable: 'boolean',
  picks: 'array', milestoneStats: 'object', sourcePage: 'string!', sourceSection: 'string',
  capabilityBonuses: 'object', capabilityTotals: 'object', capabilityPerEvasion: 'object', capabilitySkillSubstitute: 'string', swimAtOverland: 'boolean',
  prerequisites: 'string!', relations: 'object'
};
const omit = (fields, ...names) => Object.fromEntries(Object.entries(fields).filter(([name]) => !names.includes(name)));
const FIELDS = {
  version: { id: 'string!', name: 'string!', author: 'string', from: 'string', packs: 'array!', notes: 'string', draft: 'boolean' },
  pack: { id: 'string!', name: 'string!', label: 'string!', scope: 'string!', pages: 'string', classes: 'array' },
  // What a patch does to the elements of the versions before it.
  changeFile: { classFeatures: 'array', grantedFeatures: 'array', items: 'array', changes: 'array' },
  change: {
    type: 'string!', id: 'string!', remove: 'boolean', set: 'object', unset: 'array', requires: 'array', requiresByRank: 'object',
    grants: 'object', crafts: 'object', note: 'string', sourcePage: 'string!'
  },
  edge: {
    ...omit(RULE_FIELDS, 'tags', 'sourceSection', 'picks', 'milestoneStats'),
    skillCheckBonuses: 'object', choice: 'object'
  },
  generalFeature: { ...RULE_FIELDS, tags: 'array!', choice: 'object' },
  grantedFeature: {
    ...RULE_FIELDS, category: 'string', tags: 'array!', prerequisites: 'string', dataNote: 'string', maxTimes: 'number', choice: 'object'
  },
  class: {
    id: 'string!', name: 'string!', group: 'string!', tags: 'array!', roles: 'object!', description: 'string', introduction: 'string', skills: 'array!',
    skillsLabel: 'string!', prerequisites: 'string!', prerequisiteNotes: 'string', relations: 'object',
    featureTreeStatus: 'string!', classDirectoryPages: 'string', classFeaturePage: 'string!',
    classFeaturePages: 'string', featureTreePages: 'string', linkedType: 'string', choice: 'object', features: 'array!', grantedFeatures: 'array'
  },
  classFeature: {
    ...omit(RULE_FIELDS, 'category'), tags: 'array!', prerequisites: 'string',
    specialization: 'string', dataNote: 'string', choice: 'object'
  },
  ability: {
    id: 'string!', name: 'string!', placeholder: 'boolean', rulesSource: 'string', activation: 'string!', keywords: 'array', connection: 'string', range: 'string', trigger: 'string', target: 'string',
    effect: 'string!', evasionBonus: 'number', stab: 'object', capabilityBonuses: 'object', capabilityIncreases: 'object', capabilities: 'array', dataNote: 'string', sourcePage: 'string!'
  },
  move: {
    id: 'string!', name: 'string!', placeholder: 'boolean', rulesSource: 'string', type: 'string', frequency: 'string!', ac: 'number|string', damageBase: 'number|string', damageClass: 'string', range: 'string',
    keywords: 'array', trigger: 'string', setUpEffect: 'string', resolutionEffect: 'string', effect: 'string', special: 'string', capabilityBonuses: 'object', capabilities: 'array', note: 'string',
    contestType: 'string', contestEffect: 'string', weaponRank: 'string', arcane: 'boolean', limitation: 'string', weaponSuggestions: 'string', dataNote: 'string', sourcePage: 'string!'
  },
  capabilityFile: { groups: 'array!', capabilities: 'array!' },
  capability: {
    id: 'string!', name: 'string!', placeholder: 'boolean', rulesSource: 'string', group: 'string!', value: 'string', terrains: 'array', megaWithMove: 'string', effect: 'string', trainer: 'object', details: 'array', dataNote: 'string',
    sourcePage: 'string!'
  },
  // The first pack gives the rules they share. A patch only adds Poké Edges.
  pokeEdgeFile: { effect: 'string', sourcePage: 'string', categories: 'array', pokeEdges: 'array!' },
  pokeEdge: {
    id: 'string!', name: 'string!', category: 'string!', tags: 'array', tutorPoints: 'number!', choice: 'object', applies: 'object', effect: 'string!', note: 'string', repeatable: 'boolean', maxTimes: 'number',
    dataNote: 'string', sourcePage: 'string!', prerequisites: 'string!', relations: 'object'
  },
  keyword: { id: 'string!', name: 'string!', effect: 'string', items: 'array', dataNote: 'string', sourcePage: 'string!' },
  skill: { id: 'string!', name: 'string!', category: 'string!', effect: 'string!', edges: 'array', sourcePage: 'string!' },
  // explains: {tag, frequency or moveFrequency: the regular expression of the values the rule is about}
  rule: { id: 'string!', name: 'string!', group: 'string!', effect: 'string', items: 'array', explains: 'object', sourcePage: 'string!' },
  // pattern: the regular expression that finds it in the Range of a Move.
  rangeKeyword: { id: 'string!', name: 'string!', pattern: 'string!', effect: 'string!', sourcePage: 'string!' },
  itemSection: { id: 'string!', name: 'string!', category: 'string!', effect: 'string', details: 'array', notes: 'object', sourcePage: 'string!', items: 'array!' },
  item: {
    id: 'string!', name: 'string!', placeholder: 'boolean', rulesSource: 'string', group: 'string', category: 'string', cost: 'number', modifier: 'string', capture: 'object', slots: 'array', twoHanded: 'boolean', held: 'boolean',
    weaponType: 'string', arcane: 'boolean', weaponMoves: 'object', equipped: 'object', move: 'string', variants: 'array|string', aliases: 'array', reagents: 'string', effect: 'string',
    note: 'string', baseStat: 'string', tutorPoints: 'number', megaEvolution: 'string', eggCase: 'object', firstInheritance: 'number', also: 'object', dataNote: 'string', sourcePage: 'string!'
  },
  nature: { id: 'string!', name: 'string!', raise: 'string!', lower: 'string!' },
  // species: the name shared by the entries of its other forms or genders, when it isn't its own.
  species: {
    id: 'string!', name: 'string!', species: 'string', types: 'array!', legendary: 'boolean', baseStats: 'object!', abilities: 'object!', evolution: 'array!', height: 'string', size: 'string', weight: 'string',
    weightClass: 'number|string', genderRatio: 'number|string!', eggGroups: 'array!', hatchDays: 'number', diet: 'array!', habitat: 'array!', capabilities: 'object!', capabilityNotes: 'object',
    specialCapabilities: 'array', variantOf: 'string', rule: 'string', trainerFeature: 'string', livingWeapon: 'object', shift: 'object', skills: 'object!', levelUpMoves: 'object', signatureMoves: 'array', tmMoves: 'array', eggMoves: 'array', tutorMoves: 'array', tmTutorMoves: 'array', heartScaleMoves: 'array', forms: 'array',
    note: 'string', dataNote: 'string', sourcePage: 'string!'
  },
  // Species made from others, with what changes: see "Variants" in data/README.md.
  variantFile: { rule: 'string', variants: 'array!' },
  // Every field is optional: a version only gives those it replaces.
  pokemonRules: { outOfBaseRelations: 'array' },
  variant: {
    id: 'string!', name: 'string!', species: 'array!', evolvesFrom: 'string', condition: 'string', types: 'array', swapStats: 'array', abilities: 'object', replaceAbilities: 'object', addAbilities: 'object',
    replaceMoves: 'object', switchMoves: 'object', addMoves: 'object', capabilities: 'object', addCapabilities: 'array', removeCapabilities: 'array', trainerFeature: 'string', livingWeapon: 'object', shift: 'object',
    note: 'string', dataNote: 'string', sourcePage: 'string!'
  },
  speciesForm: {
    name: 'string!', types: 'array', ability: 'string', baseStats: 'object', statChanges: 'object', size: 'string', weightClass: 'number', capabilities: 'object', capabilityNotes: 'object',
    specialCapabilities: 'array', skills: 'object'
  }
};
// What a placeholder must still have. Its rules come with a later version.
// The lists of Moves of a species, beside those of its Levels.
const MOVE_FIELDS = ['tmMoves', 'eggMoves', 'tutorMoves', 'tmTutorMoves'];
const PLACEHOLDER_FIELDS = ['id', 'name', 'group', 'placeholder', 'type', 'sourcePage'];

const SKILLS = [
  'Acrobatics', 'Athletics', 'Combat', 'Intimidate', 'Stealth', 'Survival', 'General Education', 'Medicine Education',
  'Occult Education', 'Pokémon Education', 'Technology Education', 'Guile', 'Perception', 'Charm', 'Command', 'Focus', 'Intuition'
];
const ROLES = ['Active Pokémon Support', 'Passive Pokémon Support', 'Crafting', 'Trainer Combat', 'Travel and Investigation'];
const EXPLAINED = ['tag', 'frequency', 'moveFrequency'];
const TYPES = [
  'Bug', 'Dark', 'Dragon', 'Electric', 'Fairy', 'Fighting', 'Fire', 'Flying', 'Ghost', 'Grass', 'Ground', 'Ice',
  'Normal', 'Poison', 'Psychic', 'Rock', 'Steel', 'Water'
];
const TERRAINS = ['Grassland', 'Forest', 'Wetlands', 'Ocean', 'Tundra', 'Mountain', 'Cave', 'Urban', 'Desert'];
const STATS = ['HP', 'Attack', 'Defense', 'Special Attack', 'Special Defense', 'Speed'];
const FREQUENCY = /^(?:At-Will|EOT|Static|See Text|(?:Scene|Daily)(?: x\d)?)$/;
const DAMAGE_CLASSES = ['Physical', 'Special', 'Status', 'Static', 'Versatile'];
const CONTEST_TYPES = ['Beauty', 'Cool', 'Cute', 'Smart', 'Tough'];
const ITEM_CATEGORIES = ['pokeballs', 'medicine', 'food', 'battle', 'tms', 'resources', 'keyItems'];
const SLOTS = ['Head', 'Main Hand', 'Off-Hand', 'Body', 'Feet', 'Accessory'];
const WEAPON_TYPES = ['Small Melee', 'Large Melee', 'Short Range', 'Long Range'];
const STAT = '(?:HP|Attack|Defense|Special Attack|Special Defense|Speed)';
const TAG = new RegExp(`^(?:Class|Branch|Gift|Orders|Stratagem|Training|Weapon|Special|Ranked [2-9]|\\+(?:Any Stat|${STAT}(?: or ${STAT})?))$`);
// "<frequency> – <action>[, modifier]", as printed in the books.
const ACTION = '(?:(?:Free|Swift|Shift|Standard|Full|Extended) Action|Special)';
const ACTIVATION = new RegExp(`^(?:Static|(?:At-Will|Scene|Daily|Scene x\\d|Daily x\\d|X Daily|(?:Bind |Drain )?(?:\\d|X) AP|One-Time Use(?: x\\d)?|x\\d Uses|Special)(?: – ${ACTION}(?: \\+ ${ACTION})?(?:, (?:Interrupt|Reaction|Special|Priority(?: \\((?:Advanced|Limited)\\))?))?)?)$`);
// Extra fields of each condition kind. `!` marks a required field.
const CONDITION_FIELDS = {
  feature: { rank: 'number' }, edge: { choice: 'string' }, skill: { rank: 'string!', count: 'number' },
  classFeatures: { count: 'number!' }, taggedFeatures: { count: 'number!', except: 'array' }, chosenOption: { is: 'string', rank: 'string', count: 'number' }, stat: { min: 'number!' }, investedStat: { min: 'number!' }, knownMoves: { frequency: 'array', type: 'string' },
  ownedPokemon: { type: 'string', withStat: 'string', withPoffins: 'string', min: 'number', species: 'string', withKeyword: 'string', sameFamily: 'boolean', sameMove: 'boolean' }
};

const sameList = (list, expected) => [...list].sort().join('|') === [...expected].sort().join('|');
const typeOf = value => Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;

// Parsing is most of the work, and the tests load nearly the same data dozens of times: each text is parsed once.
// Callers get their own copy, because loading changes the records.
const parsedTexts = new Map();
function parseYaml(text) {
  if (!parsedTexts.has(text)) {
    const document = YAML.parseDocument(text);
    parsedTexts.set(text, { issues: [...document.errors, ...document.warnings].map(issue => issue.message), value: document.errors.length ? null : document.toJS() });
  }
  return structuredClone(parsedTexts.get(text));
}

// Loads the packs of a version and of those it builds on, and checks the result. Returns the full catalogue and the list of versions.
// index: place of the version in the trunk file.
function loadVersion(dataDir, index) {
  const problems = [];
  let hasPages = true; // false while reading a pack whose source has no pages
  const report = (where, message) => problems.push(`${where}: ${message}`);

  function read(file) {
    const full = path.join(dataDir, file);
    if (!fs.existsSync(full)) { report(file, 'file is missing'); return null; }
    const { issues, value } = parseYaml(fs.readFileSync(full, 'utf8'));
    for (const issue of issues) report(file, issue);
    return value;
  }
  function checkRecord(kind, record, file) {
    const where = `${file} › ${record?.id ?? '(no id)'}`;
    if (typeOf(record) !== 'object') { report(file, `expected a ${kind}, found ${typeOf(record)}`); return false; }
    for (const [field, value] of Object.entries(record)) {
      const expected = FIELDS[kind][field]?.replace('!', '').split('|');
      if (!expected) report(where, `unknown field "${field}"`);
      else if (!expected.includes(typeOf(value))) report(where, `"${field}" must be ${expected.join(' or ')}, found ${typeOf(value)}`);
    }
    for (const [field, type] of Object.entries(FIELDS[kind])) {
      if (type.endsWith('!') && record[field] === undefined && !(['sourcePage', 'classFeaturePage'].includes(field) && !hasPages) && !(record.placeholder && !PLACEHOLDER_FIELDS.includes(field))) report(where, `missing field "${field}"`);
    }
    if (record.rulesSource !== undefined && (record.rulesSource !== 'community' || record.placeholder)) report(where, '"rulesSource" is "community", or left out, and replaces "placeholder"');
    if (record.placeholder !== undefined && (record.placeholder !== true || Object.keys(record).some(field => !PLACEHOLDER_FIELDS.includes(field)))) report(where, 'a placeholder has no rules: remove "placeholder" when they are added');
    if (typeof record.id === 'string' && !ID.test(record.id)) report(where, 'id must be lowercase words joined by hyphens');
    for (const tag of Array.isArray(record.tags) ? record.tags : []) if (!TAG.test(tag)) report(where, `unknown tag "${tag}"`);
    if (typeof record.activation === 'string' && !ACTIVATION.test(record.activation)) report(where, `unreadable activation "${record.activation}"`);
    if ('summary' in FIELDS[kind] && (record.effect === undefined) === (record.summary === undefined)) report(where, 'needs either "effect" (full text) or "summary"');
    return true;
  }
  // For a file that a pack only has when its book needs it.
  function readOptional(kind, file) {
    return fs.existsSync(path.join(dataDir, file)) ? readList(kind, file) : [];
  }
  function readList(kind, file) {
    const list = read(file);
    if (list === null) return [];
    if (!Array.isArray(list)) { report(file, 'must contain a list'); return []; }
    return list.filter(record => checkRecord(kind, record, file)).map(record => ({ record, file }));
  }

  const versions = readList('version', 'trunk.yaml');
  const trunk = versions.map(({ record }) => record), line = [];
  trunk.forEach((version, at) => {
    if (trunk.findIndex(({ id }) => id === version.id) !== at) report('trunk.yaml', `duplicate id "${version.id}"`);
    if (isCustom(version) && !version.author?.trim()) report(`trunk.yaml › ${version.id}`, 'a custom version needs an "author"');
    if (isCustom(version) && !parentOf(trunk, version)) report(`trunk.yaml › ${version.id}`, `"from" must name a version above it that has no "from" itself, not "${version.from}"`);
  });
  for (let version = trunk[index]; version; version = parentOf(trunk, version)) line.unshift(version);
  const packDirs = line.flatMap(version => version.packs || []);
  const sources = [], classes = [], edges = [], features = [], grantedFeatures = [], abilities = [], abilityKeywords = [], moves = [], moveKeywords = [], rangeKeywords = [], skills = [], rules = [], itemSections = [], items = [], pokeEdges = [], pokeEdgeRules = {}, pokemonRules = {}, capabilities = [], capabilityGroups = [], damageChart = {}, natures = [], experienceChart = {}, species = [], variants = [];

  for (const dir of packDirs) {
    const packFile = `${dir}/pack.yaml`, pack = read(packFile);
    if (!pack || !checkRecord('pack', pack, packFile)) continue;
    hasPages = pack.pages !== undefined;
    // A patch only has the files it needs.
    const source = pack.id, patches = patchFiles(dir), isPatch = patches.length > 0, readBasic = isPatch ? readOptional : readList;
    sources.push({ id: source, name: pack.name, scope: pack.scope, pages: pack.pages });

    for (const { record, file } of readBasic('edge', `${dir}/edges.yaml`)) {
      // Edges are always Static (Core p. 52).
      edges.push({ file, record: { activation: 'Static', ...record, source, sourceSection: `${record.category} Edges` } });
    }
    for (const { record, file } of readBasic('generalFeature', `${dir}/general-features.yaml`)) {
      features.push({ file, record: { ...record, source } });
    }
    for (const [kind, name, list] of [['grantedFeature', 'granted-features', grantedFeatures], ['ability', 'abilities', abilities], ['keyword', 'ability-keywords', abilityKeywords], ['keyword', 'move-keywords', moveKeywords], ['rangeKeyword', 'range-keywords', rangeKeywords], ['skill', 'skills', skills], ['rule', 'rules', rules]]) {
      for (const { record, file } of readOptional(kind, `${dir}/${name}.yaml`)) list.push({ file, record: { ...record, source } });
    }
    // One file per Type; in another file, such as the weapon Moves, each Move gives its own.
    const moveDir = path.join(dataDir, dir, 'moves');
    for (const name of fs.existsSync(moveDir) ? fs.readdirSync(moveDir).sort() : []) {
      const type = TYPES.find(value => `${value.toLowerCase()}.yaml` === name);
      for (const { record, file } of readList('move', `${dir}/moves/${name}`)) {
        const { id, name: title, ...rest } = record;
        if (Boolean(type) === (record.type !== undefined)) report(`${file} › ${id}`, type ? 'the Type comes from the file name' : 'missing field "type"');
        moves.push({ file, record: { id, name: title, ...(type && { type }), ...rest, source } });
      }
    }
    // One file per section of the book. An item has the category of its section, unless it gives its own.
    const itemDir = path.join(dataDir, dir, 'items');
    for (const name of fs.existsSync(itemDir) ? fs.readdirSync(itemDir).sort() : []) {
      const file = `${dir}/items/${name}`, section = read(file);
      if (!section || !checkRecord('itemSection', section, file)) continue;
      if (`${section.id}.yaml` !== name) report(file, `id "${section.id}" does not match the file name`);
      const { items: own, notes = {}, ...rest } = section;
      itemSections.push({ file, record: { ...rest, source } });
      for (const record of Array.isArray(own) ? own : []) {
        if (!checkRecord('item', record, file)) continue;
        if (record.note !== undefined && !notes[record.note]) report(`${file} › ${record.id}`, `unknown note "${record.note}"`);
        items.push({ file, record: { ...record, section: section.id, category: record.category || section.category, ...(record.note && { note: notes[record.note] }), source } });
      }
    }
    const capabilityFile = `${dir}/capabilities.yaml`, capabilityData = fs.existsSync(path.join(dataDir, capabilityFile)) ? read(capabilityFile) : null;
    if (capabilityData && checkRecord('capabilityFile', capabilityData, capabilityFile)) {
      capabilityGroups.push(...capabilityData.groups);
      for (const record of capabilityData.capabilities) if (checkRecord('capability', record, capabilityFile)) capabilities.push({ file: capabilityFile, record: { ...record, source } });
    }
    const pokeEdgeFile = `${dir}/poke-edges.yaml`, pokeEdgeData = fs.existsSync(path.join(dataDir, pokeEdgeFile)) ? read(pokeEdgeFile) : null;
    if (pokeEdgeData && checkRecord('pokeEdgeFile', pokeEdgeData, pokeEdgeFile)) {
      const { pokeEdges: own, ...rules } = pokeEdgeData;
      Object.assign(pokeEdgeRules, rules);
      for (const record of own) if (checkRecord('pokeEdge', record, pokeEdgeFile)) pokeEdges.push({ file: pokeEdgeFile, record: { ...record, source } });
    }
    const speciesDir = path.join(dataDir, dir, 'species');
    for (const name of fs.existsSync(speciesDir) ? fs.readdirSync(speciesDir).sort() : []) {
      for (const { record, file } of readList('species', `${dir}/species/${name}`)) species.push({ file, record: { ...record, source } });
    }
    const variantFile = `${dir}/variants.yaml`, variantData = fs.existsSync(path.join(dataDir, variantFile)) ? read(variantFile) : null;
    if (variantData && checkRecord('variantFile', variantData, variantFile)) {
      for (const record of variantData.variants) if (checkRecord('variant', record, variantFile)) variants.push({ file: variantFile, record, source, rule: variantData.rule });
    }
    for (const [name, chart] of [['damage-chart', damageChart], ['experience-chart', experienceChart]]) {
      if (fs.existsSync(path.join(dataDir, dir, `${name}.yaml`))) Object.assign(chart, read(`${dir}/${name}.yaml`));
    }
    const pokemonFile = `${dir}/pokemon-rules.yaml`, ownRules = fs.existsSync(path.join(dataDir, pokemonFile)) ? read(pokemonFile) : null;
    if (ownRules && checkRecord('pokemonRules', ownRules, pokemonFile)) Object.assign(pokemonRules, ownRules);
    natures.push(...readOptional('nature', `${dir}/natures.yaml`));
    const classDir = path.join(dataDir, dir, 'classes'), listed = pack.classes || [];
    for (const name of fs.existsSync(classDir) ? fs.readdirSync(classDir) : []) {
      if (!listed.includes(name.replace(/\.yaml$/, ''))) report(`${dir}/classes/${name}`, 'is not listed in pack.yaml');
    }
    for (const id of listed) {
      const file = `${dir}/classes/${id}.yaml`, entry = read(file);
      if (!entry || !checkRecord('class', entry, file)) continue;
      if (entry.id !== id) report(file, `id "${entry.id}" does not match the file name`);
      const { features: own, grantedFeatures: granted = [], ...item } = entry;
      classes.push({ file, record: { ...item, source, category: pack.label } });
      for (const feature of granted) {
        if (checkRecord('grantedFeature', feature, file)) grantedFeatures.push({ file, record: { ...feature, source, classId: item.id, className: item.name } });
      }
      let hasRoot = false;
      for (const feature of Array.isArray(own) ? own : []) {
        if (!checkRecord('classFeature', feature, file)) continue;
        const inherited = { prerequisites: item.prerequisites, relations: item.relations }, isRoot = feature.name === item.name;
        hasRoot ||= isRoot;
        for (const field of Object.keys(inherited)) {
          if (isRoot && feature[field] !== undefined) report(`${file} › ${feature.id}`, `"${field}" comes from the Class and must not be repeated`);
        }
        if (!isRoot && feature.prerequisites === undefined) report(`${file} › ${feature.id}`, 'missing field "prerequisites"');
        features.push({ file, record: { ...feature, ...(isRoot && inherited), source, category: 'Class Feature', classId: item.id, className: item.name } });
      }
      if (!hasRoot) report(file, 'needs a Class Feature with the same name as the Class');
    }
    for (const file of patches) applyPatch(file, source);
  }
  addVariants();
  hasPages = true;

  // The variants come last, so that they follow every change of the species they are made from.
  function addVariants() {
    const usual = new Map(species.map(entry => [entry.record.id, entry.record])), form = record => `(${record.name})`;
    for (const { file, record, source, rule } of variants) {
      const before = record.species.map(id => usual.get(id));
      record.species.forEach((id, index) => { if (!before[index]) report(`${file} › ${record.id}`, `unknown species "${id}"`); });
      const parents = before.filter(Boolean), added = Object.values(record.addMoves || {}).flat();
      // A Move that only some versions of the list have can be given by addMoves in the others.
      const gone = field => Object.entries(record[field] || {}).filter(([id, by]) => !added.includes(by) && !parents.some(parent => variantMoves(parent, field).includes(id))).map(([id]) => id);
      for (const field of ['replaceMoves', 'switchMoves']) if (gone(field).length) report(`${file} › ${record.id}`, `"${gone(field).join(', ')}" of "${field}" isn't in the Move List of ${record.species.join(', ')}`);
      for (const parent of parents) species.push({ file, record: variantOf(parent, record, source, rule) });
    }
    // The variants of a species that a stage of this one can have: its own, the one it evolves from, or those that evolve from it.
    function related(name, own) {
      const same = variants.filter(({ record }) => record.species.some(id => usual.get(id)?.name === name)).map(({ record }) => record), exact = same.find(record => record.id === own.id) || same.find(record => record.id === own.evolvesFrom);
      return exact ? [exact] : same.filter(record => record.evolvesFrom === own.id);
    }
    function variantEvolution(parent, own) {
      const steps = [];
      for (const step of parent.evolution) {
        const found = related(step.species, own);
        if (!found.length) steps.push(step);
        else if (!step.form) steps.push(...found.map(record => ({ ...step, form: form(record), ...(record.condition && { condition: [step.condition, record.condition].filter(Boolean).join(', ') }) })));
      }
      return steps;
    }
    function variantOf(parent, own, source, rule) {
      const { forms, changedBy, signatureMoves = [], heartScaleMoves = [], note, ...record } = structuredClone(parent), where = `variants › ${own.id}`;
      const matches = (slot, id) => slot === id || slot?.ability === id || Boolean(slot?.options?.some(option => matches(option, id)));
      const abilities = own.abilities || Object.fromEntries(Object.entries(record.abilities).map(([tier, slots]) => [tier, [...slots.map(slot => Object.entries(own.replaceAbilities || {}).find(([id]) => matches(slot, id))?.[1] ?? slot), ...(own.addAbilities?.[tier] || [])]]));
      for (const id of Object.keys(own.replaceAbilities || {})) if (!Object.values(record.abilities).flat().some(slot => matches(slot, id))) report(where, `"${id}" isn't an Ability of ${parent.name}`);
      const replace = (list, moves = {}) => [...new Set(list.flatMap(id => moves[id] ?? id))], levels = { ...record.levelUpMoves };
      for (const [level, ids] of Object.entries(levels)) levels[level] = replace(replace(ids, own.replaceMoves), own.switchMoves);
      for (const [level, ids] of Object.entries(own.addMoves || {})) levels[level] = [...new Set([...(levels[level] || []), ...ids])];
      for (const field of MOVE_FIELDS) if (record[field]) record[field] = replace(record[field], own.switchMoves);
      const learned = new Set([...Object.values(levels), ...MOVE_FIELDS.map(field => record[field] || [])].flat()), kept = list => replace(list, own.switchMoves).filter(id => learned.has(id));
      const baseStats = { ...record.baseStats }, [first, second] = own.swapStats || [];
      if (first) [baseStats[first], baseStats[second]] = [baseStats[second], baseStats[first]];
      const special = (record.specialCapabilities || []).filter(link => !own.removeCapabilities?.includes(link.capability || link)), named = [...new Set([...special, ...(own.addCapabilities || [])])];
      for (const id of own.removeCapabilities || []) if (!record.specialCapabilities?.some(link => (link.capability || link) === id)) report(where, `"${id}" isn't a Capability of ${parent.name}`);
      return {
        ...record, id: `${parent.id}-${own.id}`, name: `${parent.name} ${form(own)}`, species: parent.species || parent.name, variantOf: parent.id, ...(rule && { rule }), types: own.types || record.types, baseStats, abilities, evolution: variantEvolution(parent, own),
        capabilities: { ...record.capabilities, ...own.capabilities }, specialCapabilities: named, levelUpMoves: levels, ...(signatureMoves.length && { signatureMoves: kept(signatureMoves) }), ...(heartScaleMoves.length && { heartScaleMoves: kept(heartScaleMoves) }),
        ...Object.fromEntries(['trainerFeature', 'livingWeapon', 'dataNote'].filter(field => own[field]).map(field => [field, own[field]])), ...(own.shift && { shift: { ...own.shift, to: `${parent.id}-${own.shift.to}` } }),
        ...((note || own.note) && { note: [note, own.note].filter(Boolean).join('\n') }), sourcePage: own.sourcePage, source
      };
    }
    function variantMoves(parent, field) { return [...Object.values(parent.levelUpMoves || {}).flat(), ...(field === 'switchMoves' ? MOVE_FIELDS.flatMap(name => parent[name] || []) : [])]; }
  }

  // changes.yaml, or the files of changes/ for a large patch.
  function patchFiles(dir) {
    const folder = path.join(dataDir, dir, 'changes');
    return [...(fs.existsSync(path.join(dataDir, dir, 'changes.yaml')) ? [`${dir}/changes.yaml`] : []), ...(fs.existsSync(folder) ? fs.readdirSync(folder).sort().map(name => `${dir}/changes/${name}`) : [])];
  }

  // Adds elements to a Class or an item section that exists, then changes or removes elements.
  function applyPatch(file, source) {
    const data = read(file);
    if (!data || !checkRecord('changeFile', data, file)) return;
    const insert = (list, entry, after, isSibling) => {
      const at = after === undefined ? list.findLastIndex(isSibling) : list.findIndex(({ record }) => record.id === after);
      if (at < 0 && after !== undefined) report(`${file} › ${entry.record.id}`, `unknown element "${after}" in "after"`);
      else list.splice(at < 0 ? list.length : at + 1, 0, entry);
    };
    for (const { class: classId, after, ...record } of data.classFeatures || []) {
      if (!checkRecord('classFeature', record, file)) continue;
      const cls = classes.find(entry => entry.record.id === classId)?.record;
      if (!cls) { report(`${file} › ${record.id}`, `unknown class "${classId}"`); continue; }
      if (record.prerequisites === undefined) report(`${file} › ${record.id}`, 'missing field "prerequisites"');
      insert(features, { file, record: { ...record, source, category: 'Class Feature', classId, className: cls.name } }, after, entry => entry.record.classId === classId);
    }
    for (const { class: classId, after, ...record } of data.grantedFeatures || []) {
      if (!checkRecord('grantedFeature', record, file)) continue;
      const cls = classes.find(entry => entry.record.id === classId)?.record;
      if (!cls) { report(`${file} › ${record.id}`, `unknown class "${classId}"`); continue; }
      insert(grantedFeatures, { file, record: { ...record, source, classId, className: cls.name } }, after, entry => entry.record.classId === classId);
    }
    for (const { section: sectionId, after, ...record } of data.items || []) {
      if (!checkRecord('item', record, file)) continue;
      const section = itemSections.find(entry => entry.record.id === sectionId)?.record;
      if (!section) { report(`${file} › ${record.id}`, `unknown item section "${sectionId}"`); continue; }
      insert(items, { file, record: { ...record, section: sectionId, category: record.category || section.category, source } }, after, entry => entry.record.section === sectionId);
    }
    const lists = {
      class: [classes], edge: [edges], feature: [features, grantedFeatures], ability: [abilities], move: [moves], item: [items], itemSection: [itemSections], pokeEdge: [pokeEdges],
      capability: [capabilities], species: [species], skill: [skills], rule: [rules], abilityKeyword: [abilityKeywords], moveKeyword: [moveKeywords], rangeKeyword: [rangeKeywords]
    };
    for (const change of data.changes || []) {
      if (!checkRecord('change', change, file)) continue;
      const where = `${file} › ${change.id}`, list = lists[change.type]?.find(entries => entries.some(({ record }) => record.id === change.id));
      if (!list) { report(where, `unknown ${change.type} "${change.id}"`); continue; }
      const at = list.findIndex(({ record }) => record.id === change.id);
      if (change.remove) {
        if (Object.keys(change).some(field => !['type', 'id', 'remove', 'note', 'sourcePage'].includes(field))) report(where, '"remove" goes alone');
        list.splice(at, 1);
        if (change.type === 'class') for (const own of [features, grantedFeatures]) own.splice(0, own.length, ...own.filter(({ record }) => record.classId !== change.id));
      } else list[at] = { file, record: changedRecord(change, list[at].record, list, where, file, source) };
    }
  }
  function changedRecord(change, before, list, where, file, source) {
    const { type, set = {}, unset = [], requires, requiresByRank } = change, isClassFeature = list === features && before.classId !== undefined;
    const isRoot = isClassFeature && before.name === before.className, linkFields = ['requires', 'requiresByRank', 'grants', 'crafts'].filter(name => change[name]);
    if (isRoot && (linkFields.length || [...Object.keys(set), ...unset].some(field => ['name', 'prerequisites'].includes(field)))) report(where, 'the name, prerequisites and relations of a Class Feature come from its Class: change the Class');
    for (const field of ['id', 'relations', 'features', 'grantedFeatures']) if (field in set || unset.includes(field)) report(where, `"${field}" can't be set`);
    for (const field of unset) if (before[field] === undefined) report(where, `has no "${field}" to unset`);
    const record = { ...structuredClone(before), ...set }, links = { ...record.relations };
    for (const field of unset) delete record[field];
    // The conditions are replaced as a whole. Grants and crafts are added or removed one by one.
    const conditions = { ...(requires && { requires }), ...(requiresByRank && { requiresByRank }) }, hasConditions = Object.keys(conditions).length > 0, needsConditions = !/^none$/i.test(record.prerequisites || 'None');
    if (hasConditions !== (set.prerequisites !== undefined && needsConditions)) report(where, 'the "prerequisites" text and its conditions are changed together');
    if (hasConditions || !needsConditions) { delete links.requires; delete links.requiresByRank; Object.assign(links, conditions); }
    for (const name of ['grants', 'crafts']) if (change[name]) {
      const { add = [], remove = [], ...unknown } = change[name];
      if (Object.keys(unknown).length || !Array.isArray(add) || !Array.isArray(remove)) report(where, `"${name}" only has the lists "add" and "remove"`);
      const matches = (link, wanted) => Object.entries(wanted).every(([field, value]) => JSON.stringify(link[field]) === JSON.stringify(value)), old = links[name] || [];
      for (const wanted of remove) if (!old.some(link => matches(link, wanted))) report(where, `has no link ${JSON.stringify(wanted)} to remove`);
      const kept = [...old.filter(link => !remove.some(wanted => matches(link, wanted))), ...add];
      if (kept.length) links[name] = kept; else delete links[name];
    }
    if (Object.keys(links).length) record.relations = links; else delete record.relations;
    if (type === 'edge') record.sourceSection = `${record.category} Edges`;
    record.changedBy = [...(before.changedBy || []), { source, sourcePage: change.sourcePage, ...(change.note && { note: change.note }) }];
    // Checked like the file it comes from, without what the build added.
    const kind = list === grantedFeatures ? 'grantedFeature' : type === 'feature' ? (isClassFeature ? 'classFeature' : 'generalFeature') : ['abilityKeyword', 'moveKeyword'].includes(type) ? 'keyword' : type;
    const added = ['source', 'changedBy', ...(type === 'edge' ? ['sourceSection'] : []), ...(before.classId ? ['classId', 'className'] : []), ...(isClassFeature || type === 'class' ? ['category'] : []), ...(type === 'item' ? ['section'] : []), ...(isRoot ? ['prerequisites', 'relations'] : [])];
    checkRecord(kind, { ...omit(record, ...added), ...(type === 'class' && { features: [] }), ...(type === 'itemSection' && { items: [] }) }, file);
    if (type === 'class') {
      for (const { record: own } of [...features, ...grantedFeatures].filter(entry => entry.record.classId === record.id)) {
        if (own.name === own.className) {
          own.name = record.name; own.changedBy = record.changedBy;
          for (const field of ['prerequisites', 'relations']) if (record[field] === undefined) delete own[field]; else own[field] = record[field];
        }
        own.className = record.name;
      }
    }
    return record;
  }

  const classFeatureTrees = Object.fromEntries(classes.map(({ record }) => [record.id, []]));
  for (const { record } of features) if (record.classId) classFeatureTrees[record.classId].push(record.id);

  // Links are only checked once every pack is loaded, so they may cross files.
  const everything = [...classes, ...edges, ...features, ...grantedFeatures, ...pokeEdges];
  for (const [key, lists] of [['id', [everything, abilities, abilityKeywords, moves, moveKeywords, rangeKeywords, skills, rules, itemSections, items, capabilities, species, sources.map(record => ({ record, file: 'pack.yaml' }))]], ['name', [classes, edges, [...features, ...grantedFeatures], abilities, abilityKeywords, moves, moveKeywords, rangeKeywords, skills, itemSections, items, pokeEdges, capabilities, species]]]) {
    for (const list of lists) {
      const seen = new Map();
      for (const { record, file } of list) {
        const value = String(record[key]).toLowerCase();
        if (seen.has(value)) report(`${file} › ${record.id}`, `duplicate ${key} "${record[key]}" (also in ${seen.get(value)})`);
        else seen.set(value, file);
      }
    }
  }
  const ids = list => new Set(list.map(({ record }) => record.id));
  const pokeEdgeIds = ids(pokeEdges);
  const featureIds = ids(features), edgeIds = ids(edges), classIds = ids(classes);
  const oneOf = (allowed, label) => value => allowed.includes(value) ? null : `unknown ${label} "${value}"`;
  const linkTo = (known, label) => value => known.has(value) ? null : `unknown ${label} "${value}"`;
  const VALUES = {
    feature: linkTo(new Set([...featureIds, ...ids(grantedFeatures)]), 'feature'), edge: linkTo(edgeIds, 'edge'), classFeatures: linkTo(classIds, 'class'), chosenOption: linkTo(classIds, 'class'),
    skill: value => value === 'any' ? null : [].concat(value).map(oneOf(SKILLS, 'Skill')).find(Boolean) || null,
    specializationSkill: oneOf(RANKS, 'rank'), matchingSpecialization: linkTo(classIds, 'class'), typeLinkedClass: linkTo(edgeIds, 'edge'),
    knownMoves: value => Number.isInteger(value) && value > 0 ? null : 'knownMoves must be a whole number',
    level: value => Number.isInteger(value) ? null : 'level must be a whole number',
    pokemonLevel: value => Number.isInteger(value) ? null : 'pokemonLevel must be a whole number',
    pokeEdge: linkTo(ids(pokeEdges), 'Poké Edge'), investedStat: oneOf(STATS, 'Stat'), abilityKeyword: linkTo(new Set(abilityKeywords.map(({ record }) => record.name)), 'keyword'),
    capability: value => [].concat(value).map(linkTo(new Set(capabilities.map(({ record }) => record.name)), 'Capability')).find(Boolean) || null,
    trainerCapability: value => VALUES.capability(value),
    ownedPokemon: value => Number.isInteger(value) && value > 0 ? null : 'ownedPokemon must be a whole number',
    item: linkTo(ids(items), 'item'), gameMaster: value => typeof value === 'string' ? null : 'gameMaster must be text',
    manual: value => typeof value === 'string' ? null : 'manual must be text'
  };
  function checkCondition(condition, where) {
    const kind = CONDITION_KINDS.find(name => condition?.[name] !== undefined);
    if (!kind) { report(where, `unknown condition ${JSON.stringify(condition)}`); return; }
    if (kind === 'all' || kind === 'any') { checkConditions(condition[kind], where); }
    else { const problem = VALUES[kind]?.(condition[kind]); if (problem) report(where, problem); }
    const fields = CONDITION_FIELDS[kind] || {};
    for (const [field, value] of Object.entries(condition)) {
      if (field === kind) continue;
      if (!fields[field]) report(where, `unknown field "${field}" in a "${kind}" condition`);
      else if (fields[field].replace('!', '') !== typeOf(value)) report(where, `"${field}" must be ${fields[field].replace('!', '')} in a "${kind}" condition`);
    }
    for (const [field, type] of Object.entries(fields)) {
      if (type.endsWith('!') && condition[field] === undefined) report(where, `missing "${field}" in a "${kind}" condition`);
    }
    if (['skill', 'chosenOption'].includes(kind) && condition.rank !== undefined && !RANKS.includes(condition.rank)) report(where, `unknown rank "${condition.rank}"`);
    if (kind === 'chosenOption') checkChosenOption(condition, where);
    if (kind === 'ownedPokemon') {
      const { type, withStat: stat, withPoffins: contest, min, species: speciesId, withKeyword: abilityKeyword } = condition;
      if ((type !== undefined && type !== 'chosen' && !TYPES.includes(type)) || (stat !== undefined && stat !== 'chosen' && !STATS.includes(stat)) || (contest !== undefined && contest !== 'chosen' && !(contest in CONTEST_STATS)) || [stat, contest].filter(value => value !== undefined).length !== (min === undefined ? 0 : 1)) report(where, 'invalid ownedPokemon');
      for (const problem of [speciesId !== undefined && linkTo(ids(species), 'species')(speciesId), abilityKeyword !== undefined && VALUES.abilityKeyword(abilityKeyword)]) if (problem) report(where, problem);
    }
    if (kind === 'taggedFeatures' && [].concat(condition.except || []).some(id => VALUES.feature(id))) report(where, 'unknown Feature in "except"');
    if (kind === 'knownMoves' && ((condition.frequency || []).some(value => !['Scene', 'Daily'].includes(value)) || ![undefined, 'chosen'].includes(condition.type))) report(where, 'invalid knownMoves');
  }
  function checkChosenOption({ chosenOption: classId, is, rank, count = 1 }, where) {
    const choice = classes.find(({ record }) => record.id === classId)?.record.choice, names = (choice?.options || []).map(option => option.name);
    if (is !== undefined && !names.includes(is)) report(where, `"${is}" is not an option of "${classId}"`);
    if (rank !== undefined && !names.some(name => SKILLS.includes(name))) report(where, `the options of "${classId}" are not Skills`);
    if (count > Math.max(choice?.count || 1, ...Object.values(choice?.countByFeatures || {}))) report(where, `"${classId}" never gives ${count} options`);
  }
  function checkConditions(list, where) {
    if (!Array.isArray(list) || !list.length) { report(where, 'conditions must be a non-empty list'); return; }
    list.forEach(condition => checkCondition(condition, where));
  }

  for (const { record, file } of capabilities) if (record.megaWithMove !== undefined && !moves.some(move => move.record.id === record.megaWithMove)) report(`${file} › ${record.id}`, `unknown Move "${record.megaWithMove}"`);

  // What an Edge or a Feature changes in the Experience of Pokémon: see `experience` in data/README.md.
  const isSkill = name => typeof name === 'string' && !VALUES.skill(name), wholeAboveZero = value => Number.isInteger(value) && value > 0;
  const EXPERIENCE = {
    trainingLimit: ({ skill, times = 1, ...unknown }) => isSkill(skill) && wholeAboveZero(times) && !Object.keys(unknown).length,
    trainingSkills: list => Array.isArray(list) && list.length > 0 && list.every(isSkill),
    trainingBonus: wholeAboveZero, percent: wholeAboveZero, under: wholeAboveZero, withAbove: wholeAboveZero
  };
  for (const { record, file } of everything) for (const [key, value] of Object.entries(record.experience || {})) if (!EXPERIENCE[key]?.(value)) report(`${file} › ${record.id} › experience`, `invalid "${key}"`);

  const positive = value => Number.isInteger(value) && value > 0, isTrue = value => value === true, MOVE_SOURCES = ['level', 'later', 'egg', 'heartScale', 'tm', 'tutor', 'tmTutor'];
  const listOf = check => value => Array.isArray(value) && value.length > 0 && value.every(check), knownId = list => { const known = ids(list); return value => known.has(value); };
  // The eggs an Edge or a Feature makes: see `egg` in data/README.md.
  const TRAITS = ['nature', 'ability', 'gender'];
  const EGG = {
    parents: isTrue, from: knownId(items), tool: knownId(items), species: listOf(knownId(species)), level: positive, hatchDays: positive, skill: isSkill,
    choose: (value, { skill }) => Object.entries(value || {}).every(([trait, rank]) => TRAITS.includes(trait) && (rank === true || (Boolean(skill) && RANKS.includes(rank))))
  };
  for (const { record, file } of everything) for (const [key, value] of Object.entries(record.egg || {})) if (!EGG[key]?.(value, record.egg)) report(`${file} › ${record.id} › egg`, `invalid "${key}"`);
  for (const { record, file } of items) {
    const { eggCase, firstInheritance } = record, { places, speed, ...unknown } = eggCase || { places: 1, speed: 1 };
    if (![places, speed, firstInheritance ?? 1].every(positive) || Object.keys(unknown).length) report(`${file} › ${record.id}`, 'invalid "eggCase" or "firstInheritance"');
  }

  // What an item, an Edge or a Feature changes when its owner catches a Pokémon: see `capture` in data/README.md.
  const isText = value => typeof value === 'string' && value.length > 0, onlyKeys = (value, checks) => Object.entries(value || {}).every(([key, entry]) => checks[key]?.(entry));
  const CAPTURE_WHEN = {
    halfLevel: isTrue, mate: isTrue, speciesOwned: isTrue, typeOfVariant: isTrue, eachWeightClassAbove: positive, movementAbove: positive, underLevel: positive, types: listOf(type => TYPES.includes(type)),
    evolvesWith: group => items.some(({ record }) => record.group === group)
  };
  const CAPTURE = {
    modifier: Number.isInteger, accuracy: Number.isInteger, rounds: listOf(Number.isInteger), range: positive, loyalty: positive, injuries: positive, stacks: positive, ask: isText, group: isText,
    heals: isTrue, fainted: isTrue, swapDigits: isTrue, hitPoints: value => value === 'one', highestRank: listOf(isSkill),
    skill: value => isSkill(value?.name) && RANKS.includes(value.rank) && onlyKeys(value, { name: isSkill, rank: isText }),
    when: value => Object.keys(value || {}).length === 1 && onlyKeys(value, CAPTURE_WHEN)
  };
  for (const { record, file } of [...everything, ...items]) if (!onlyKeys(record.capture, CAPTURE)) report(`${file} › ${record.id}`, `invalid "capture" ${JSON.stringify(record.capture)}`);

  // The Moves on which an Edge, a Feature or an Ability gives STAB: see `stab` in data/README.md.
  for (const { record, file } of [...everything, ...abilities]) {
    const options = record.choice?.options || [];
    const STAB = {
      types: value => value === 'chosen' ? options.length > 0 && options.every(({ name }) => TYPES.includes(name)) : listOf(type => TYPES.includes(type))(value),
      moves: listOf(knownId(moves))
    };
    if (record.stab && !(Object.keys(record.stab).length && onlyKeys(record.stab, STAB))) report(`${file} › ${record.id}`, `invalid "stab" ${JSON.stringify(record.stab)}`);
  }

  // What a Feature does to Pokémon: see "Features and Pokémon" in data/README.md.
  const ON_POKEMON = {
    always: isTrue, species: knownId(species), chosenFamily: isTrue,
    tutorPoints: positive, givesTutorPoints: positive, refund: positive, freeFromLevelUp: isTrue, times: positive, lastOnly: isTrue, onlyOne: isTrue,
    choice: 'object', modification: isTrue, natural: value => value === true || listOf(name => MOVE_SOURCES.includes(name))(value), createsMove: isTrue, freesMove: isTrue, changesMoveType: isTrue,
    baseStats: positive, baseStatsAfter: positive, stat: value => value === 'chosen' || STATS.includes(value), statBonus: positive, statPerTenLevels: positive, ignoresRelations: isTrue,
    moveLimit: positive, taughtLimit: positive, vitaminLimit: positive, poffinLimit: positive, contestDice: positive, abilitySlots: positive,
    atHatching: value => everything.some(({ record }) => record.id === value && record.egg)
  };
  const ON_POKEMON_CHOICE = { label: value => typeof value === 'string', of: value => ['grant', 'learn', 'known', 'text', 'type', 'baseStats'].includes(value), from: listOf(name => MOVE_SOURCES.includes(name)), options: listOf(knownId(moves)), aheadByChosenSkills: isTrue, type: value => TYPES.includes(value), damageClass: value => DAMAGE_CLASSES.includes(value), spreads: listOf(listOf(positive)) };
  for (const { record, file } of everything) {
    if (!record.onPokemon) continue;
    const where = `${file} › ${record.id} › onPokemon`, { choice, always } = record.onPokemon;
    for (const [key, value] of Object.entries(record.onPokemon)) if (key === 'choice' ? !value?.label || !value.of : !ON_POKEMON[key]?.(value)) report(where, `invalid "${key}"`);
    for (const [key, value] of Object.entries(choice || {})) if (!ON_POKEMON_CHOICE[key]?.(value)) report(where, `invalid "${key}" in "choice"`);
    if (always && ['tutorPoints', 'givesTutorPoints', 'times', 'choice'].some(key => record.onPokemon[key] !== undefined)) report(where, 'an effect that is always there has no cost, limit or choice');
  }

  const moveNames = new Set(moves.map(({ record }) => record.name));
  for (const { record, file } of pokeEdges) {
    const where = `${file} › ${record.id}`, { category, tutorPoints, maxTimes = 1 } = record;
    if (!(pokeEdgeRules.categories || []).some(({ name }) => name === category)) report(where, `unknown category "${category}"`);
    if (![tutorPoints, maxTimes].every(value => Number.isInteger(value) && value > 0)) report(where, 'invalid "tutorPoints" or "maxTimes"');
    const { choice, applies = {} } = record, capabilityIds = ids(capabilities), groups = new Set(capabilityGroups.map(group => group.name));
    if (choice) {
      const { label, of, options = [], group, minAc, owned, ...unknown } = choice, known = { skill: () => false, connection: () => false, move: () => false, evolutionMove: () => false, stat: option => STATS.includes(option), capability: option => capabilityIds.has(option) }[of];
      if (typeof label !== 'string' || !known || !options.every(known) || Object.keys(unknown).length || (group !== undefined && !groups.has(group)) || (minAc !== undefined && !Number.isInteger(minAc)) || ![undefined, true].includes(owned)) report(where, 'invalid "choice"');
    }
    const whole = value => Number.isInteger(value) && value !== 0, flag = value => value === true;
    const EFFECTS = { skillRanks: whole, freesRelations: flag, statPoints: whole, statPointsIn: value => Array.isArray(value) && value.every(stat => STATS.includes(stat)), baseStats: whole, stopsEvolution: flag, baseStatTotal: whole, abilitySlots: whole, freesConnectedMove: flag, ac: whole, teachesMove: flag, capability: whole };
    for (const [key, value] of Object.entries(applies)) if (!EFFECTS[key]?.(value)) report(where, `invalid effect "${key}" in "applies"`);
  }
  checkCapabilities();
  checkAbilities();
  checkMoves();
  checkReference();
  checkItems();
  checkSpecies();
  checkPokemonCharts();
  // Both are optional, but a chart without a Level or with a Nature the sheet can't read is a mistake.
  function checkPokemonCharts() {
    for (const { record, file } of natures) if (![record.raise, record.lower].every(stat => STATS.includes(stat))) report(`${file} › ${record.id}`, 'unknown Stat');
    const left = pokemonRules.outOfBaseRelations || [];
    if (new Set(left).size !== left.length || !left.every(stat => STATS.includes(stat))) report('pokemon-rules.yaml', `"outOfBaseRelations" must list different Stats among ${STATS.join(', ')}`);
    const needed = Object.values(experienceChart);
    if (needed.length && (!sameList(Object.keys(experienceChart), Array.from({ length: 100 }, (_, index) => String(index + 1))) || needed.some((value, index) => !Number.isInteger(value) || (index ? value <= needed[index - 1] : value !== 0)))) report('experience-chart.yaml', 'must list Levels 1 to 100, with more Experience for each one');
  }
  function checkItems() {
    const sections = ids(itemSections), knownMove = linkTo(ids(moves), 'move');
    for (const { record, file } of itemSections) {
      if (!ITEM_CATEGORIES.includes(record.category)) report(file, `unknown category "${record.category}"`);
      checkDetails(record.details, file);
    }
    for (const { record, file } of items) {
      const where = `${file} › ${record.id}`, { category, slots = [], weaponType, weaponMoves = {}, variants = [], aliases = [], also, twoHanded } = record;
      const checks = [[ITEM_CATEGORIES.includes(category), 'category'], [slots.every(slot => SLOTS.includes(slot)), 'slots'], [!twoHanded || slots.join() === 'Main Hand', 'twoHanded'],
        [weaponType === undefined || WEAPON_TYPES.includes(weaponType), 'weaponType'], [Object.keys(weaponMoves).every(rank => weaponType && RANKS.includes(rank)), 'weaponMoves'],
        [typeof variants === 'string' ? ['Type', 'Stat', 'Contest Stat', 'Species'].includes(variants) : variants.every(variant => typeof (variant?.name ?? variant) === 'string'), 'variants'], [equippedIsValid(record), 'equipped'], [record.baseStat === undefined || STATS.includes(record.baseStat), 'baseStat'], [record.tutorPoints === undefined || (Number.isInteger(record.tutorPoints) && record.tutorPoints > 0), 'tutorPoints'], [record.megaEvolution === undefined || ['ring', 'stone'].includes(record.megaEvolution), 'megaEvolution'], [!record.arcane || weaponType !== undefined, 'arcane'], [aliases.every(alias => typeof alias === 'string'), 'aliases'],
        [also === undefined || (sections.has(also.section) && typeof also.sourcePage === 'string'), 'also'], [[record.effect, record.move, record.dataNote, record.placeholder].some(value => value !== undefined), 'effect']];
      for (const [valid, field] of checks) if (!valid) report(where, `invalid "${field}" ${JSON.stringify(record[field])}`);
      for (const move of [...Object.values(weaponMoves), ...(record.move === undefined ? [] : [record.move])]) { const problem = knownMove(move); if (problem) report(where, problem); }
    }
  }
  // What the sheet applies while a Trainer wears the item. The other effects stay in its text.
  function equippedIsValid({ equipped, slots, variants }) {
    if (equipped === undefined) return true;
    const whole = value => value === undefined || Number.isInteger(value);
    const valid = ({ statBonus, unique, evasionBonus, damageReduction, capabilityBonuses = {}, capabilities: given, skillBonus, skillRanks = {}, abilities: givenAbilities = [], moves: givenMoves = [], edges: givenEdges = [], features: givenFeatures = [], ...unknown }) => !Object.keys(unknown).length && capabilityLinksAreValid(given)
      && gearLinksAreValid('edge', givenEdges) && gearLinksAreValid('feature', givenFeatures)
      && Object.entries(skillRanks).every(([skill, value]) => SKILLS.includes(skill) && Number.isInteger(value) && value > 0)
      && givenAbilities.every(id => ids(abilities).has(id)) && givenMoves.every(id => ids(moves).has(id))
      && [statBonus, evasionBonus, damageReduction].every(whole) && (statBonus === undefined || variants === 'Stat') && [undefined, 'string'].includes(unique && typeof unique)
      && Object.entries(capabilityBonuses).every(([name, value]) => CAPABILITIES.includes(name) && Number.isInteger(value))
      && (!skillBonus || (Object.keys(skillBonus).sort().join() === 'bonus,maxTotal,skills' && skillBonus.skills.every(skill => SKILLS.includes(skill)) && whole(skillBonus.bonus) && whole(skillBonus.maxTotal)));
    const { byVariant = {}, ...always } = equipped;
    return Boolean(slots?.length) && valid(always) && Object.entries(byVariant).every(([name, effects]) => Array.isArray(variants) && variants.some(variant => (variant.name ?? variant) === name) && valid(effects));
  }
  function checkDetails(details, where) {
    const text = value => value === undefined || typeof value === 'string';
    for (const { title, text: body, items: lines = [], ...unknown } of details || []) {
      if (typeof title !== 'string' || !text(body) || Object.keys(unknown).length || lines.some(item => typeof item?.name !== 'string' || typeof item.text !== 'string')) report(where, `invalid details ${JSON.stringify(title)}`);
    }
  }
  function checkCapabilities() {
    for (const { record, file } of capabilities) {
      const where = `${file} › ${record.id}`, group = capabilityGroups.find(({ name }) => name === record.group);
      if (!group || !(record.effect || group.effect || record.placeholder)) report(where, `unknown group "${record.group}", or no effect`);
      if ((record.value === undefined) !== (record.group === 'Special') || (record.value !== undefined && !CAPABILITIES.includes(record.value))) report(where, `invalid "value" ${JSON.stringify(record.value)}`);
      // How a Trainer's figure is worked out, where the book gives it apart from the Capability.
      if (record.trainer) {
        const { text, sourcePage, ...unknown } = record.trainer;
        if (!text || !sourcePage || Object.keys(unknown).length || record.value === undefined) report(where, 'invalid "trainer": {text, sourcePage}, for a Capability with a figure');
      }
      checkDetails(record.details, where);
    }
    // "Grants Threaded" after the "Special" of a Move. Those with a figure are in its capabilityBonuses.
    for (const { record } of moves) {
      const given = capabilities.find(({ record: { name, group } }) => group === 'Special' && record.special === `Grants ${name}`);
      if (given) record.capabilities = [{ capability: given.record.id }, ...(record.capabilities || [])];
    }
    for (const { record, file } of [...abilities, ...moves]) if (!capabilityLinksAreValid(record.capabilities)) report(`${file} › ${record.id}`, 'invalid "capabilities"');
    for (const { record, file } of abilities) {
      const { capabilityBonuses = {}, capabilityIncreases = {} } = record;
      if (Object.keys(capabilityBonuses).some(name => !CAPABILITIES.includes(name))) report(`${file} › ${record.id}`, 'unknown Capability');
      if (Object.entries(capabilityIncreases).some(([name, value]) => !Number.isInteger(value) || capabilityBonuses[name] === undefined)) report(`${file} › ${record.id}`, 'capabilityIncreases goes with capabilityBonuses');
    }
  }
  // Naturewalk always names its terrains (Core p. 306): those its entry lists in this rules version.
  function terrainsAreValid(id, terrains) {
    const known = capabilities.find(({ record }) => record.id === 'naturewalk')?.record.terrains || [];
    return id === 'naturewalk' ? Array.isArray(terrains) && terrains.length > 0 && terrains.every(name => known.includes(name)) : terrains === undefined;
  }
  /* Edges and General Features that an item gives: {edge: id, options: {skillName: Stealth}}. The options are those that an entry of the
   * sheet keeps. The Edges that raise a Skill are written in skillRanks, and what a Feature lets pick is given directly. */
  function gearLinksAreValid(kind, list) {
    const isGivable = kind === 'edge' ? ({ name }) => !['Basic Skills', 'Adept Skills', 'Expert Skills', 'Master Skills'].includes(name)
      : ({ category, picks }) => category !== 'Class Feature' && !picks;
    const givable = ids((kind === 'edge' ? edges : features).filter(({ record }) => isGivable(record)));
    const isOption = ([key, value]) => /^(choice\d?|statChoice|type|skillName[AB]?|skillCategory)$/.test(key) && typeof value === 'string';
    return list.every(({ [kind]: id, options = {}, ...unknown }) => givable.has(id) && Object.entries(options).every(isOption) && !Object.keys(unknown).length);
  }
  // Capabilities given by an Ability, a Move or an item: {capability: id}, with its `terrains`, and `temporary: true` when it depends on the situation.
  function capabilityLinksAreValid(list = []) {
    return list.every(({ capability, terrains, temporary, ...unknown }) => ids(capabilities).has(capability) && terrainsAreValid(capability, terrains) && [undefined, true].includes(temporary) && !Object.keys(unknown).length);
  }
  function checkAbilities() {
    const keywords = abilityKeywords.map(({ record }) => record.name), known = oneOf(keywords, 'keyword');
    for (const { record, file } of abilities) {
      const where = `${file} › ${record.id}`, own = record.keywords || [];
      for (const keyword of own) { const problem = known(keyword); if (problem) report(where, problem); }
      if (own.includes('Connection') !== (record.connection !== undefined)) report(where, 'the keyword Connection goes with the Move of its "connection"');
      if (record.connection !== undefined && !moveNames.has(record.connection)) report(where, `unknown move "${record.connection}"`);
    }
    for (const { record, file } of [...abilityKeywords, ...moveKeywords]) {
      if ((record.items || []).some(item => typeof item?.name !== 'string' || typeof item.text !== 'string')) report(`${file} › ${record.id}`, 'invalid items');
    }
  }
  // Every element a species names must be in the catalogue, if only as a placeholder.
  function checkSpecies() {
    const lists = { ability: ids(abilities), move: ids(moves), item: ids(items), capability: ids(capabilities) }, names = new Set(species.map(({ record }) => record.species || record.name));
    // A step can name one form of a species, such as Raichu Alola.
    const forms = new Set(species.filter(({ record }) => record.species).map(({ record }) => record.name));
    const figures = new Map(capabilities.filter(({ record }) => record.value).map(({ record }) => [record.id, record])), dice = /^\d+d6(?:[+-]\d+)?(?: \(.+\))?$/;
    const whole = value => Number.isInteger(value), strings = list => list === undefined || list.every(value => typeof value === 'string');
    const speciesIds = ids(species), featureList = new Set([...ids(features), ...ids(grantedFeatures)]), ruleIds = ids(rules);
    for (const { record, file } of species) {
      const where = `${file} › ${record.id}`;
      const check = (valid, field, value) => { if (!valid) report(where, `invalid "${field}" ${JSON.stringify(value)}`); };
      const known = (kind, id) => { const problem = linkTo(lists[kind], kind)(id); if (problem) report(where, problem); };
      const only = (value, field, ...fields) => check(value && typeof value === 'object' && Object.keys(value).every(name => fields.includes(name)), field, value);
      const checkAbility = slot => {
        if (typeof slot === 'string') { known('ability', slot); return; }
        only(slot, 'abilities', 'ability', 'choice', 'options', 'note');
        if (slot?.options) slot.options.forEach(checkAbility); else known('ability', slot?.ability);
      };
      const checkBody = ({ types, baseStats, statChanges = {}, capabilities: own = {}, capabilityNotes = {}, specialCapabilities = [], skills: dicePools = {} }) => {
        if (types) check(types.length > 0 && types.length < 3 && types.every(type => TYPES.includes(type)), 'types', types);
        if (baseStats) check(sameList(Object.keys(baseStats), STATS) && Object.values(baseStats).every(whole), 'baseStats', baseStats);
        check(Object.entries(statChanges).every(([stat, value]) => STATS.includes(stat) && whole(value)), 'statChanges', statChanges);
        check(Object.entries(own).every(([id, value]) => figures.has(id) && whole(value)) && Object.keys(capabilityNotes).every(id => own[id] !== undefined), 'capabilities', own);
        check(Object.entries(dicePools).every(([skill, value]) => SKILLS.includes(skill) && dice.test(value)), 'skills', dicePools);
        for (const link of specialCapabilities) {
          const { capability = link, terrains, value, ...rest } = typeof link === 'object' ? link : {};
          only(rest, 'specialCapabilities', 'note');
          known('capability', capability);
          check(!figures.has(capability) && terrainsAreValid(capability, terrains) && (value === undefined || whole(value)), 'specialCapabilities', link);
        }
      };
      checkBody(record);
      for (const [field, known] of [['variantOf', speciesIds], ['trainerFeature', featureList], ['rule', ruleIds]]) check(record[field] === undefined || known.has(record[field]), field, record[field]);
      if (record.shift) { only(record.shift, 'shift', 'ability', 'to'); known('ability', record.shift.ability); check(speciesIds.has(record.shift.to), 'shift', record.shift.to); }
      if (record.livingWeapon) { only(record.livingWeapon, 'livingWeapon', 'adept', 'master'); Object.values(record.livingWeapon).forEach(id => known('move', id)); }
      check(sameList(Object.keys(record.abilities), ['basic', 'advanced', 'high']), 'abilities', record.abilities);
      Object.values(record.abilities).flat().forEach(checkAbility);
      for (const step of record.evolution) {
        only(step, 'evolution', 'stage', 'species', 'form', 'minLevel', 'condition', 'item', 'move');
        check(whole(step.stage) && (step.minLevel === undefined || whole(step.minLevel)) && names.has(step.species) && (step.form === undefined || forms.has(`${step.species} ${step.form}`)), 'evolution', step);
        for (const kind of ['item', 'move']) if (step[kind] !== undefined) known(kind, step[kind]);
      }
      check(record.evolution.some(step => step.species === (record.species || record.name)), 'evolution', record.evolution);
      const { genderRatio, levelUpMoves = {} } = record;
      check(typeof genderRatio === 'number' ? genderRatio >= 0 && genderRatio <= 100 : ['Genderless', 'Hermaphrodite'].includes(genderRatio), 'genderRatio', genderRatio);
      for (const field of ['eggGroups', 'diet', 'habitat']) check(strings(record[field]), field, record[field]);
      // Evo: learned when it evolves into this species.
      check(Object.keys(levelUpMoves).every(level => /^(\d+|Evo)$/.test(level)), 'levelUpMoves', levelUpMoves);
      // Some sources print no size: then it has none of its four lines.
      const size = ['height', 'size', 'weight', 'weightClass'].map(field => record[field] !== undefined);
      check(size.every(Boolean) || !size.some(Boolean), 'size', record.size);
      const learned = new Set([...Object.values(levelUpMoves), record.tmMoves, record.eggMoves, record.tutorMoves, record.tmTutorMoves].flatMap(list => list || []));
      for (const id of learned) known('move', id);
      for (const field of ['signatureMoves', 'heartScaleMoves']) for (const id of record[field] || []) if (!learned.has(id)) report(where, `"${id}" of "${field}" isn't in its Move List`);
      for (const form of record.forms || []) { if (checkRecord('speciesForm', form, `${file} › ${record.id}`)) { checkBody(form); if (form.ability) known('ability', form.ability); } }
    }
  }
  function checkReference() {
    const unknown = skills.filter(({ record }) => !SKILLS.includes(record.name)).concat(skills.length && skills.length !== SKILLS.length ? skills[0] : []);
    for (const { record, file } of unknown) report(`${file} › ${record.id}`, 'the file must list the 17 Skills');
    for (const { record, file } of skills) for (const id of record.edges || []) if (!edgeIds.has(id)) report(`${file} › ${record.id}`, `unknown edge "${id}"`);
    for (const { record, file } of rules) {
      const where = `${file} › ${record.id}`;
      if (record.effect === undefined && !record.items) report(where, 'needs an "effect" or "items"');
      for (const [field, pattern] of Object.entries(record.explains || {})) {
        if (!EXPLAINED.includes(field)) report(where, `unknown field "${field}" in "explains"`);
        try { new RegExp(pattern); } catch { report(where, 'invalid pattern'); }
      }
    }
    // Five points are distributed among the Roles of a Class (Core p. 66).
    for (const { record, file } of classes) {
      const roles = Object.entries(record.roles || {});
      if (roles.some(([name]) => !ROLES.includes(name)) || roles.reduce((total, [, value]) => total + value, 0) !== 5) report(file, '"roles" must share five points among the Roles');
    }
  }
  function checkMoves() {
    const names = moveKeywords.map(({ record }) => record.name), inRange = new RegExp(`(?<![\\w-])(?:${names.join('|')})(?![\\w-])`, 'g');
    const ranges = rangeKeywords.map(({ record: { pattern, ...keyword }, file }) => {
      try { return { name: keyword.name, found: new RegExp(pattern) }; } catch { report(`${file} › ${keyword.id}`, 'invalid pattern'); return { found: /$^/ }; }
    });
    for (const { record, file } of moves) {
      const where = `${file} › ${record.id}`, { keywords = [], damageBase, capabilityBonuses = {} } = record;
      if (record.placeholder) { if (!TYPES.includes(record.type)) report(where, 'invalid "type"'); continue; }
      const checks = [[FREQUENCY.test(record.frequency), 'frequency'], [TYPES.includes(record.type), 'type'], [[undefined, ...DAMAGE_CLASSES].includes(record.damageClass), 'damageClass'],
        [[undefined, ...CONTEST_TYPES].includes(record.contestType), 'contestType'], [typeof damageBase !== 'number' || damageChart[damageBase], 'damageBase'],
        [Object.keys(capabilityBonuses).every(name => CAPABILITIES.includes(name)), 'capabilityBonuses'], [keywords.every(name => names.includes(name)), 'keywords'],
        [record.effect !== undefined || (record.setUpEffect !== undefined && record.resolutionEffect !== undefined), 'effect']];
      for (const [valid, field] of checks) if (!valid) report(where, `invalid "${field}" ${JSON.stringify(record[field])}`);
      // Most keywords are printed in the Range.
      const all = [...new Set([...(names.length ? (record.range || '').match(inRange) || [] : []), ...keywords])];
      if (all.length) record.keywords = all;
      const areas = ranges.filter(({ found }) => found.test(record.range || '')).map(({ name }) => name);
      if (areas.length) record.rangeKeywords = areas;
    }
  }

  // A grant is {feature: id}, with `ifQualified: true` when its prerequisites must be met, or {byChoice: {option: id}}
  // when it depends on the choice made with the Class. {ability: id}, {move: id} and {capability: id} give an Ability, a Move or a Capability to the
  // Trainer: `choice` names the Class option it needs, `rank` the Rank of the Feature, `pokemon: true` gives it to a Pokémon
  // instead, and `temporary: true` only for a time. `detail` is the Type of an Ability such as Type Strategist, or `chosen` for
  // the Class option. {pokeEdge: id} gives a Poké Edge to a Pokémon.
  const grantedIds = ids(grantedFeatures), choices = new Map(classes.map(({ record }) => [record.id, (record.choice?.options || []).map(option => option.name)]));
  const grantable = linkTo(new Set([...featureIds, ...grantedIds]), 'feature');
  const elementIds = { ability: ids(abilities), move: ids(moves), capability: ids(capabilities) }, elementNames = { ability: new Set(abilities.map(({ record }) => record.name)), move: moveNames };
  function checkElementGrant(kind, { [kind]: id, choice, rank = 1, terrains, pokemon, temporary, detail, ...unknown }, where, options, ranks) {
    const problem = linkTo(elementIds[kind], kind)(id) || (!Number.isInteger(rank) || rank < 1 || rank > ranks ? `has no Rank ${rank}` : null) || (choice !== undefined && linkTo(new Set(options), 'choice')(choice));
    if (problem) report(where, problem);
    // terrains: chosen, those chosen with the Class.
    if (!terrainsAreValid(id, terrains === 'chosen' ? options : terrains)) report(where, `invalid terrains of "${id}"`);
    if (Object.keys(unknown).length || [pokemon, temporary].some(flag => ![undefined, true].includes(flag)) || (detail !== undefined && (kind !== 'ability' || !pokemon || (detail === 'chosen' ? !options.length : !TYPES.includes(detail))))) report(where, `invalid grant of "${id}"`);
  }
  // What an element lets its owner make: {item: id}, with its `cost`. `rank` is the Rank of the Feature it needs, `choice` the
  // Class option, and `skill` with `skillRank` a Skill Rank.
  function checkCrafts(list, where, options, ranks) {
    if (!Array.isArray(list) || !list.length) { report(where, 'crafts must be a non-empty list'); return; }
    for (const { item, cost, rank = 1, choice, skill, skillRank, ...unknown } of list) {
      const problem = linkTo(ids(items), 'item')(item) || (!Number.isInteger(rank) || rank < 1 || rank > ranks ? `has no Rank ${rank}` : null) || (choice !== undefined && linkTo(new Set(options), 'choice')(choice)) || (skill !== undefined && VALUES.skill(skill));
      if (problem) report(where, problem);
      if (Object.keys(unknown).length || (cost !== undefined && !(Number.isInteger(cost) && cost > 0)) || (skill !== undefined) !== RANKS.includes(skillRank)) report(where, `invalid craft of "${item}"`);
    }
  }
  function checkGrants(list, where, options, ranks) {
    if (!Array.isArray(list) || !list.length) { report(where, 'grants must be a non-empty list'); return; }
    for (const grant of list) {
      if (grant?.pokeEdge !== undefined) {
        const { pokeEdge, ifQualified, ...unknown } = grant, problem = VALUES.pokeEdge(pokeEdge);
        if (problem || Object.keys(unknown).length || ![undefined, true].includes(ifQualified)) report(where, problem || `invalid grant of "${pokeEdge}"`);
        continue;
      }
      const element = ['ability', 'move', 'capability'].find(kind => grant?.[kind] !== undefined);
      if (element) { checkElementGrant(element, grant, where, options, ranks); continue; }
      const { ifQualified, ...link } = grant || {}, [kind, ...extra] = Object.keys(link);
      if (extra.length || ![undefined, true].includes(ifQualified) || !['feature', 'byChoice'].includes(kind)) { report(where, `unknown grant ${JSON.stringify(grant)}`); continue; }
      if (kind === 'byChoice' && !sameList(Object.keys(grant.byChoice), options)) report(where, 'byChoice must list every option of the Class choice');
      for (const id of kind === 'byChoice' ? Object.values(grant.byChoice) : [grant.feature]) { const problem = grantable(id); if (problem) report(where, problem); }
    }
  }
  for (const { record, file } of everything) {
    // The choice of a Poké Edge depends on the Pokémon, and is checked with it.
    if (!record.choice || pokeEdgeIds.has(record.id)) continue;
    const where = classIds.has(record.id) ? `${file} › choice` : `${file} › ${record.id} › choice`, ranks = Number((record.tags || []).find(tag => /^Ranked /.test(tag))?.slice(7) || 1), { label, of, plural = '', options, text, count = 1, countByFeatures = {}, skillRank, ...unknown } = record.choice;
    // Until what it names is in the catalogue, a choice can be free text.
    if (text !== undefined) {
      if (text !== true || typeof label !== 'string' || typeof plural !== 'string' || !Number.isInteger(count) || count < 1 || ![undefined, 'move'].includes(of) || options || skillRank || Object.keys(countByFeatures).length || Object.keys(unknown).length || ranks > 1) report(where, 'a text choice only has a "label", a "plural" and a "count", and can\'t be Ranked');
      continue;
    }
    if (typeof label !== 'string' || typeof plural !== 'string' || !Array.isArray(options) || options.length < 2 || Object.keys(unknown).length) report(where, 'needs a "label" and at least two "options"');
    if (![undefined, 'ability', 'move'].includes(of)) report(where, `unknown kind of option "${of}"`);
    if (!Number.isInteger(count) || count < 1 || (skillRank && !RANKS.includes(skillRank))) report(where, 'has an invalid "count" or "skillRank"');
    if (Object.entries(countByFeatures).some(([needed, total], index, list) => !(Number(needed) > 0) || !Number.isInteger(total) || total <= (index ? list[index - 1][1] : count) || total > options?.length)) report(where, '"countByFeatures" must give more options each time');
    for (const { name, ability, matches, rank, classChoice, skills = [], tags = [], ...other } of Array.isArray(options) ? options : []) {
      if (typeof name !== 'string' || [ability, matches].some(value => value !== undefined && typeof value !== 'string') || VALUES.skill(skills) || Object.keys(other).length) report(where, `invalid option ${JSON.stringify(name)}`);
      if (rank !== undefined && !(Number.isInteger(rank) && rank >= 1 && rank <= ranks && ranks > 1)) report(where, `"${name}" has no Rank ${rank}`);
      for (const tag of tags) if (!TAG.test(tag)) report(where, `unknown tag "${tag}"`);
      for (const [kind, given] of [[of, of && name], ['ability', ability]]) if (given !== undefined && elementNames[kind] && !elementNames[kind].has(given)) report(where, `unknown ${kind} "${given}"`);
    }
    // Each Rank must find enough options that it may choose and that are still free, whatever was chosen with the Class.
    const classOptions = classIds.has(record.id) ? [] : choices.get(record.classId) || [];
    for (const { name, classChoice } of options || []) if (classChoice !== undefined && !classOptions.includes(classChoice)) report(where, `"${name}" needs an unknown Class choice "${classChoice}"`);
    for (const own of classOptions.length ? classOptions : [undefined]) {
      for (let at = 1; at <= ranks; at++) if (options?.filter(option => (option.rank || 1) <= at && (!option.classChoice || option.classChoice === own)).length < count * at) report(where, `has too few options for Rank ${at}${own ? ` with ${own}` : ''}`);
    }
  }
  // The choice of a Feature is stored on its entry: a Feature that is only derived can't have one, and that of a Class Feature goes on its Class.
  const derived = new Set(everything.flatMap(({ record }) => record.relations?.grants || []).flatMap(grant => grant.byChoice ? Object.values(grant.byChoice) : [grant.feature]));
  for (const { record, file } of [...features, ...grantedFeatures]) {
    if (record.choice && (record.tags.includes('Class') || derived.has(record.id) || record.choice.countByFeatures)) report(`${file} › ${record.id}`, 'only an acquired Feature can have a choice, without "countByFeatures": the choice of a Class Feature belongs to its Class');
  }
  // The Type a Class is linked to, or the one chosen with it.
  for (const { record, file } of classes) {
    const { linkedType, choice, relations = {} } = record, connection = (relations.requires || []).find(condition => condition?.edge === 'elemental-connection' && condition.choice);
    if (linkedType === 'chosen' ? !choice?.options?.length || choice.options.some(option => !TYPES.includes(option.name)) : linkedType !== undefined && !TYPES.includes(linkedType)) report(file, `unknown linkedType "${linkedType}"`);
    if (connection && linkedType !== connection.choice) report(file, `linkedType must be "${connection.choice}", its Elemental Connection`);
  }
  checkSpecializations();
  const categories = { edges: new Set(edges.map(({ record }) => record.category)), features: new Set(features.map(({ record }) => record.category)) };
  // A [Branch] Class is taken once for each of its options, and each of its Features says which ones it follows.
  function checkSpecializations() {
    const branch = record => (record.tags || []).includes('Branch'), byId = new Map(classes.map(({ record }) => [record.id, record]));
    const uses = (value, kind) => value && typeof value === 'object' ? [...(value[kind] === undefined ? [] : [value[kind]]), ...Object.values(value).flatMap(child => uses(child, kind))] : [];
    for (const { record, file } of classes) if (branch(record) && !record.choice) report(file, 'a [Branch] Class needs a "choice"');
    for (const { record, file } of everything) {
      const cls = byId.get(record.classId || record.id), where = `${file} › ${record.id}`, options = cls && branch(cls) ? cls.choice?.options || [] : [], names = options.map(option => option.name);
      const own = record.specialization, isRoot = (record.tags || []).includes('Class');
      if (own !== undefined && !names.includes(own)) report(where, `unknown specialization "${own}"`);
      if (record.classId && !grantedIds.has(record.id) && !isRoot && names.length && Boolean(own) === branch(record)) report(where, 'needs either the tag "Branch" or a "specialization"');
      const relations = record.relations || {};
      for (const name of uses(relations, 'specialization')) if (name !== own) report(where, `requires the specialization "${name}", but belongs to "${own}"`);
      if ((uses(relations, 'specializationSkill').length || uses(relations, 'choice').includes('specialization')) && !options.length) report(where, 'has no specialization to check');
      if (uses(relations, 'specializationSkill').length && options.some(option => !option.skills?.length)) report(where, 'every option of the Class needs "skills"');
      for (const id of uses(relations, 'matchingSpecialization')) {
        if (!(byId.get(id)?.choice?.options || []).some(option => names.includes(option.matches))) report(where, `no option of "${id}" matches one of this Class`);
      }
    }
  }
  function checkPick(pick, where, branchRoot) {
    const { id, label, count = 1, per, waive, fallback = false, lasting = false, skills = [], edges: edgeOptions, features: featureOptions, ...unknown } = pick || {};
    if (!ID.test(id) || typeof label !== 'string' || !Number.isInteger(count) || count < 1 || typeof fallback !== 'boolean' || typeof lasting !== 'boolean' || (lasting && !waive) || Object.keys(unknown).length
      || ![undefined, 'statMilestone'].includes(per) || ![undefined, 'all', 'skills'].includes(waive)) report(where, `invalid pick ${JSON.stringify(id)}`);
    for (const skill of skills) { const problem = VALUES.skill(skill); if (problem) report(where, problem); }
    const options = edgeOptions || featureOptions, type = edgeOptions ? 'edges' : 'features';
    if (!Array.isArray(options) || !options.length || Boolean(edgeOptions) === Boolean(featureOptions)) { report(where, `pick "${id}" needs either "edges" or "features"`); return; }
    for (const option of options) {
      if (option?.category) { if (option.category !== 'any' && !categories[type].has(option.category)) report(where, `unknown category "${option.category}"`); continue; }
      if (option?.prerequisiteSkill && type === 'edges') { const problem = VALUES.skill(option.prerequisiteSkill); if (problem) report(where, problem); continue; }
      if (option?.specialization) { if (option.specialization !== 'chosen' || type !== 'features' || !branchRoot) report(where, 'only a [Branch] Class Feature can pick in its "chosen" specialization'); continue; }
      const { feature = option, requires, ...extra } = typeof option === 'object' ? option : {};
      const problem = Object.keys(extra).length ? `invalid option ${JSON.stringify(option)}` : type === 'edges' ? VALUES.edge(option) : grantable(feature);
      if (problem) report(where, problem);
      if (requires) checkConditions(requires, where);
    }
  }
  for (const { record, file } of everything) {
    const where = `${file} › ${record.id}`;
    for (const pick of record.picks || []) checkPick(pick, where, ['Class', 'Branch'].every(tag => (record.tags || []).includes(tag)));
    checkDetails(record.details, where);
    if (Object.keys({ ...record.capabilityBonuses, ...record.capabilityTotals, ...record.capabilityPerEvasion }).some(name => !CAPABILITIES.includes(name))) report(where, 'unknown Capability');
    if (Object.values(record.capabilityTotals || {}).some(({ base, halfRank }) => !Number.isInteger(base) || !Array.isArray(halfRank) || VALUES.skill(halfRank))) report(where, 'invalid capabilityTotals');
    if (Object.values(record.capabilityPerEvasion || {}).some(({ evasion, divisor, max }) => !['physical', 'special', 'speed'].includes(evasion) || ![divisor, max].every(value => Number.isInteger(value) && value > 0))) report(where, 'invalid capabilityPerEvasion');
    const stats = record.milestoneStats;
    if (stats && (!Number.isInteger(stats.amount) || !Array.isArray(stats.options) || stats.options.some(stat => !TAG.test(`+${stat}`)))) report(where, 'invalid milestoneStats');
  }

  // The conditions of a Poké Edge are about a Pokémon, and the others about the Trainer.
  const kindsIn = value => value && typeof value === 'object' ? [...(Array.isArray(value) ? [] : CONDITION_KINDS.filter(kind => value[kind] !== undefined)), ...Object.values(value).flatMap(kindsIn)] : [];
  // Objects and relations are edited together but published apart.
  const relations = { requires: {}, requiresByRank: {}, grants: {}, crafts: {} };
  for (const { record, file } of everything) {
    const where = `${file} › ${record.id}`, own = record.relations || {};
    delete record.relations;
    const expected = !/^none$/i.test(record.prerequisites || 'None'), structured = Boolean(own.requires || own.requiresByRank);
    // The printed prerequisites of a granted Feature may only restate how it is gained.
    if (expected !== structured && !(expected && grantedIds.has(record.id))) report(where, expected ? 'prerequisites text has no matching relations' : 'relations need a prerequisites text');
    if (own.requires && own.requiresByRank) report(where, 'use either requires or requiresByRank');
    const ownRanks = Number((record.tags || []).find(tag => /^Ranked /.test(tag))?.slice(7) || 1), ownOptions = choices.get(record.classId || record.id) || [];
    for (const kind of kindsIn([own.requires, own.requiresByRank])) if (!['all', 'any', 'manual'].includes(kind) && POKEMON_KINDS.includes(kind) !== pokeEdgeIds.has(record.id)) report(where, `a "${kind}" condition can't be used here`);
    // The player answers it on the card of the entry, which a Class and its Features don't have.
    if (kindsIn([own.requires, own.requiresByRank]).includes('gameMaster') && (record.classId || classIds.has(record.id))) report(where, 'only an Edge or a General Feature can have a "gameMaster" condition');
    for (const [name, value] of Object.entries(own)) {
      if (!relations[name]) { report(where, `unknown relation "${name}"`); continue; }
      if (name === 'requires') checkConditions(value, where);
      else if (name === 'grants') checkGrants(value, where, ownOptions, ownRanks);
      else if (name === 'crafts') checkCrafts(value, where, ownOptions, ownRanks);
      else {
        const ranks = Number((record.tags || []).find(tag => /^Ranked /.test(tag))?.slice(7) || 0), listed = Object.keys(value || {});
        if (listed.join() !== Array.from({ length: ranks }, (_, index) => index + 1).join()) report(where, `requiresByRank must list ranks 1 to ${ranks} (tag "Ranked ${ranks}")`);
        Object.values(value || {}).forEach(list => checkConditions(list, where));
      }
      relations[name][record.id] = value;
    }
  }

  if (problems.length) throw new Error(`${problems.length} problem(s) in data/:\n- ${problems.join('\n- ')}`);
  const records = list => list.map(({ record }) => record);
  return { versions: records(versions), catalog: {
    schemaVersion: 1, game: 'Pokémon Tabletop United', edition: '1.05', sources,
    classes: records(classes), edges: records(edges), features: records(features), grantedFeatures: records(grantedFeatures),
    abilities: records(abilities), abilityKeywords: records(abilityKeywords), moves: records(moves), moveKeywords: records(moveKeywords), rangeKeywords: records(rangeKeywords).map(({ pattern, ...keyword }) => keyword), skills: records(skills), rules: records(rules), itemSections: records(itemSections), items: records(items), pokeEdges: records(pokeEdges), pokeEdgeRules, pokemonRules, capabilities: records(capabilities), capabilityGroups, damageChart, natures: records(natures), experienceChart, species: records(species), relations, classFeatureTrees
  } };
}

// Characters refer to elements by id, so two versions that don't follow each other can't give the same id to two new elements.
function checkNewIds(versions, catalogs) {
  const owners = new Map();
  for (const version of versions.slice(1)) {
    const before = catalogs.get(parentOf(versions, version));
    for (const [type, list] of Object.entries(catalogs.get(version))) {
      if (!Array.isArray(list)) continue;
      const known = new Set(before[type].map(element => element.id));
      for (const { id } of list) {
        if (!id || known.has(id)) continue;
        const key = `${type} ${id}`, owner = owners.get(key);
        if (owner && (isCustom(owner) || isCustom(version))) throw new Error(`"${owner.id}" and "${version.id}" both add "${id}" to ${type}: start the ids of a custom version with its own id.`);
        owners.set(key, version);
      }
    }
  }
}

// The pictures of the items: each one is the name of a file of their source, or an address.
function areItemPictures({ source, ids, names = {}, kinds = {}, discs = {}, categories = {}, ...unknown }, isAddress) {
  const pictures = [names, discs, categories, ...Object.values(kinds)].flatMap(map => Object.values(map));
  const isName = value => /^[a-z0-9-]+$/.test(value);
  return isAddress(source) && Array.isArray(ids) && ids.every(isName) && pictures.every(value => isName(value) || isAddress(value)) && !Object.keys(unknown).length;
}

// The large illustrations: those named apart, and those left out, are of a picture that the species or their forms use.
function isArtwork({ source, except = [], names = {}, ...unknown }, isAddress, numbers) {
  const isName = name => typeof name === 'string' && /^\d{4}(-[A-Za-z0-9]+)+$/.test(name);
  return isAddress(source) && [...except.map(String), ...Object.keys(names)].every(number => numbers.has(number)) && Object.values(names).every(isName) && !Object.keys(unknown).length;
}

// Pictures of the species and the items, shared by every version: see data/sprites.yaml.
function loadSprites(dataDir) {
  const file = path.join(dataDir, 'sprites.yaml');
  if (!fs.existsSync(file)) return null;
  const { source, species, forms = {}, frames = {}, types, items, artwork, ...unknown } = YAML.parse(fs.readFileSync(file, 'utf8')), isAddress = value => /^https:\/\/\S+$/.test(value);
  const pictures = [...Object.entries(species || {}), ...Object.entries(forms).flatMap(([id, list]) => Object.entries(list).map(([name, picture]) => [`${id} ${name}`, picture]))];
  const wrong = pictures.filter(([, picture]) => !(Number.isInteger(picture) ? picture > 0 : isAddress(picture))).map(([id]) => id);
  const numbers = new Set(pictures.map(([, picture]) => String(picture))), inside = (start, size) => [start, size].every(Number.isInteger) && start >= 0 && size > 0 && start + size <= 96;
  wrong.push(...Object.entries(frames).filter(([number, [left, top, width, height, ...more]]) => !numbers.has(number) || more.length || !inside(left, width) || !inside(top, height)).map(([number]) => `frame ${number}`));
  if (types && !(isAddress(types.source) && Object.values(types.numbers || {}).every(number => Number.isInteger(number) && number > 0))) wrong.push('types');
  if (items && !areItemPictures(items, isAddress)) wrong.push('items');
  if (artwork && !isArtwork(artwork, isAddress, numbers)) wrong.push('artwork');
  if (!isAddress(source) || Object.keys(unknown).length || wrong.length) throw new Error(`sprites.yaml: invalid ${wrong.join(', ') || 'source or field'}`);
  return { source, species, forms, frames, ...(types && { types }), ...(items && { items }), ...(artwork && { artwork }) };
}

// The first version in full, then what each other one changes. Every version is checked as a whole, but a draft isn't published.
function loadCatalog(dataDir = path.join(root, 'data'), { drafts = false } = {}) {
  const { catalog, versions } = loadVersion(dataDir, 0), catalogs = new Map([[versions[0], catalog]]), changes = new Map();
  versions.slice(1).forEach((version, index) => {
    const before = catalogs.get(parentOf(versions, version)), { catalog: after } = loadVersion(dataDir, index + 1), step = diff(before, after);
    // The order of the keys of a map has no meaning.
    if (!isDeepStrictEqual(applyVersion(before, step), after)) throw new Error(`The changes of "${version.id}" don't lead to its catalogue.`);
    catalogs.set(version, after);
    changes.set(version, step);
  });
  checkNewIds(versions, catalogs);
  if (versions[0].draft || versions.some(version => !version.draft && parentOf(versions, version)?.draft)) throw new Error('A version that follows a draft is a draft too.');
  const published = versions.filter(version => drafts || !version.draft);
  // A variant has the picture of the species it is made from, unless it has its own.
  const sprites = loadSprites(dataDir);
  if (sprites) for (const { species } of catalogs.values()) for (const { id, variantOf } of species) if (variantOf && sprites.species[variantOf]) sprites.species[id] ??= sprites.species[variantOf];
  return { ...catalog, ...(sprites && { sprites }), versions: published.map(version => { const { packs, draft, ...shown } = version; return { ...shown, ...(changes.has(version) && { changes: changes.get(version) }) }; }) };
}

// One record per line, so a data change gives a readable Git diff.
function serialize(catalog) {
  const line = value => JSON.stringify(value);
  return `{\n${Object.entries(catalog).map(([key, value]) => {
    if (Array.isArray(value)) return `${line(key)}:[\n${value.map(line).join(',\n')}\n]`;
    if (typeof value === 'object') return `${line(key)}:{\n${Object.entries(value).map(([id, item]) => `${line(id)}:${line(item)}`).join(',\n')}\n}`;
    return `${line(key)}:${line(value)}`;
  }).join(',\n')}\n}`;
}

function outputs(catalog) {
  const json = serialize(catalog);
  return {
    'catalog.js': `/* Generated from data/ by scripts/build-catalog.js. Do not edit. */\nwindow.PTU_CATALOG = ${json};\n`,
    'catalog.json': `${json}\n`
  };
}

function main() {
  const catalog = loadCatalog(), check = process.argv.includes('--check');
  for (const [file, content] of Object.entries(outputs(catalog))) {
    const target = path.join(root, file);
    if (!check) fs.writeFileSync(target, content);
    else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) {
      throw new Error(`${file} is out of date. Run "npm run build:data".`);
    }
  }
  console.log(`Catalogue ${check ? 'is up to date' : 'written'}: ${catalog.classes.length} classes, ${catalog.edges.length} edges, ${catalog.features.length} features, ${catalog.grantedFeatures.length} granted features, ${catalog.abilities.length} abilities, ${catalog.moves.length} moves, ${catalog.items.length} items, ${catalog.pokeEdges.length} Poké Edges, ${catalog.capabilities.length} Capabilities, ${catalog.species.length} species.`);
}

if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { loadCatalog, outputs, FIELDS };
