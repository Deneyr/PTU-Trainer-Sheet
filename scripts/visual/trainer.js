'use strict';

/* A Trainer with something in every panel, as the sheet would save it: prerequisites unmet or unknown, long names, full party, storage,
 * eggs, gear, bag and notes. The screenshots and the layout tests start from it, so changing it changes every screenshot. */
const catalog = require('../../catalog.json');

const LEVEL = 20;
const classEntry = (classId, choices = {}) => ({ name: catalog.classes.find(({ id }) => id === classId).name, classId, level: 1, ...choices });
const feature = (featureId, choices = {}) => ({ name: catalog.features.find(({ id }) => id === featureId).name, featureId, level: 1, ...choices });
const edge = (edgeId, choices = {}) => ({ name: catalog.edges.find(({ id }) => id === edgeId).name, ...choices });
const link = (list, id) => ({ id, name: catalog[list].find(entry => entry.id === id).name });

function pokemon(number, speciesId, level, { abilities = [], moves = [], ...traits } = {}) {
  return {
    id: `pokemon-${number}`, speciesId, speciesName: catalog.species.find(({ id }) => id === speciesId).name, experience: catalog.experienceChart[level] + 3,
    abilities: abilities.map(id => link('abilities', id)), moves: moves.map(id => link('moves', id)), ...traits
  };
}

const PARTY = [
  pokemon(1, 'charizard', 42, {
    nickname: 'Ignis', gender: 'Male', nature: 'brave', heldItem: 'Mega Stone (Charizard X)', injuries: 2, damage: 30, abilities: ['blaze', 'solar-power'], moves: ['flamethrower', 'dragon-claw', 'wing-attack', 'ember'],
    statPoints: { HP: 8, Attack: 12, 'Special Attack': 14, Speed: 10 }, vitamins: { protein: 1 }, notes: 'Hatched from an egg of the Day Care.\nAfraid of the rain.'
  }),
  pokemon(2, 'kabutops-outsider-ghost', 40, { abilities: ['phase-shift'], moves: ['shadow-sneak'] }),
  pokemon(3, 'lampent', 36, { nickname: 'A very long nickname for a lamp', gender: 'Female', nature: 'modest', shiny: true, loyalty: 4,
    // Two Levels gained and not seen yet: its window is a LEVEL UP.
    seenLevel: 34 }),
  pokemon(4, 'eevee', 18, { gender: 'Female', nature: 'hardy' }),
  pokemon(5, 'reuniclus-homunculus-power', 36),
  pokemon(6, 'unown', 10)
];
const STORAGE = ['rattata', 'zubat', 'caterpie', 'sandshrew', 'spearow', 'poliwag', 'weedle', 'pidgey'].map((id, index) => pokemon(index + 7, id, 5 + index));

const trainer = {
  rulesVersion: 'homebrew', level: LEVEL, experience: 4, money: 12345, injuries: 1, hp: 60,
  name: 'Alexandra Montgomery', trainerId: '#PTU-00042', region: 'HOENN', sex: 'Female', age: '24', height: '1.72 m', weight: '63 kg',
  background: 'Grew up on a boat between the islands, and learned to fish before learning to read.',
  skills: { Athletics: 'Novice', Survival: 'Adept', Charm: 'Pathetic', Guile: 'Pathetic', 'Technology Education': 'Pathetic' },
  stats: { HP: 18, Attack: 14, Defense: 9, 'Special Attack': 5, 'Special Defense': 8, Speed: 12 }, statLog: [{ stat: 'Speed', level: LEVEL }],
  classes: [
    classEntry('ace-trainer'), classEntry('survivalist', { choice: 'Forest', choice2: 'Cave' }),
    classEntry('researcher', { choice: 'General Research Field', choice2: 'Occultism Research Field' }), classEntry('druid', { choice: 'Wood Oath' })
  ],
  features: [
    feature('perseverance-ace-trainer'), feature('elite-trainer-ace-trainer'), feature('survivalist-natural-fighter'), feature('survivalist-wilderness-guide'), feature('researcher-breadth-of-knowledge'),
    feature('agility-training'), feature('commander-s-voice'), feature('type-expertise', { rank: 2, statChoice: 'HP', statChoice2: 'Speed' }), feature('walk-it-off'), feature('multi-tasking'),
    // The last choices were made while their Level was guided: they can be retrained (app/retraining.js).
    feature('arcane-training', { takenAt: LEVEL - 1 })
  ],
  edges: [
    edge('basic-skills', { skillName: 'Focus' }), edge('adept-skills', { skillName: 'Athletics' }), edge('expert-skills', { skillName: 'Survival' }), edge('master-skills', { skillName: 'Command' }),
    edge('skill-stunt'), edge('categoric-inclination', { skillCategory: 'Body' }), edge('skill-enhancement', { skillNameA: 'Focus', skillNameB: 'Perception' }), edge('basic-balls'), edge('breeder'),
    edge('groomer'), edge('acrobat'), edge('power-boost'), edge('elemental-connection', { type: 'Fire' }), edge('kip-up', { takenAt: LEVEL })
  ],
  equipmentCards: [
    { id: 'gear-1', name: 'Dark Vision Goggles', description: 'Found in the ruins under the lighthouse.', categoryId: 'head', bonuses: [],
      gives: [
        { kind: 'edge', id: 'wallrunner', name: 'Wallrunner' },
        { kind: 'edge', id: 'skill-enhancement', name: 'Skill Enhancement', options: { skillNameA: 'Stealth', skillNameB: 'Acrobatics' } },
        { kind: 'feature', id: 'fighter-s-versatility', name: 'Fighter’s Versatility', options: { statChoice: 'Attack' } }
      ] },
    { id: 'gear-2', name: 'Light Armor', description: '', categoryId: 'body', bonuses: [{ stat: 'Defense', value: 2 }], itemId: 'light-armor' },
    { id: 'gear-3', name: 'Hunting Bow of the Long Forest', description: 'Carved by its owner.', categoryId: 'mainHand', bonuses: [], weapon: { type: 'Long-Ranged Weapon', arcane: false, moves: [] } },
    { id: 'gear-4', name: 'Focus (Speed)', description: '', categoryId: 'accessory', bonuses: [{ stat: 'Speed', value: 5 }],
      gives: [
        { kind: 'skill', name: 'Stealth', value: 2 }, { kind: 'capability', id: 'naturewalk', name: 'Naturewalk', terrains: ['Tundra'] },
        { kind: 'ability', id: 'infiltrator', name: 'Infiltrator' }, { kind: 'move', id: 'shadow-sneak', name: 'Shadow Sneak' }
      ] },
    { id: 'gear-5', name: 'Running Shoes', description: 'Waiting in the bag.', categoryId: 'feet', bonuses: [] }
  ],
  equipmentLoadout: { head: 'gear-1', body: 'gear-2', mainHand: 'gear-3', accessory: 'gear-4' },
  trainerMoves: [{ name: 'Tackle' }],
  equipmentInventory: [
    { name: 'Great Ball', category: 'pokeballs', quantity: 5 }, { name: 'Potion', category: 'medicine', quantity: 3 }, { name: 'Type Booster (Fire)', category: 'battle', quantity: 1 },
    { name: 'Revive', category: 'medicine', quantity: 0 }, { name: 'Bandages', category: 'medicine', quantity: 4 }, { name: 'TM 35', category: 'tms', quantity: 1 },
    { name: 'Old Rod', category: 'keyItems', quantity: 1 }, { name: 'A strange stone that nobody could identify', category: 'resources', quantity: 1 }
  ],
  notes: [
    { title: 'Session 12', text: 'Meet the professor at the harbor.\nBring the fossil.', category: 'sessions' }, { title: '', text: 'Ask about the missing boat.', category: 'quests' },
    { title: 'A ghost in the lighthouse of the old harbor', text: 'Two sailors swear that they saw a light move by itself, the night of the storm, and that nobody has the key.', category: 'own-1' }
  ],
  noteCategories: [{ id: 'own-1', label: 'Rumours' }],
  pokemon: [...PARTY, ...STORAGE], pokemonParty: PARTY.map(({ id }) => id), pokemonStorage: STORAGE.map(({ id }) => id),
  eggs: [{ speciesId: 'ponyta', speciesName: 'Ponyta', source: 'breeder', parents: 'Rapidash × Rapidash', inheritance: [], level: 1, hatchDays: 10, days: 4 }]
};

module.exports = { trainer };
