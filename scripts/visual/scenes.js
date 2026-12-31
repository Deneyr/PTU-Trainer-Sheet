'use strict';

/* What is photographed. Each scene has a name, the widths it is seen at, and:
 * - save: the Trainer to load, or null for a new one
 * - open: the expression that shows it, run in the page
 * - full: the whole page, or only the window
 * - state: a CSS state put on every control, such as hover */
const { trainer } = require('./trainer.js');

const WIDTHS = [1920, 1440, 1250, 1100, 1000, 900, 800, 700, 620, 390, 320];
const FEW_WIDTHS = [1440, 390];
const TABS = { trainer: 'trainerHud', equipment: 'equipmentMoves', party: 'partyManagement', classes: 'trainerClasses', edges: 'skillsAndEdges', inventory: 'itemsGear' };
const show = tab => `activateTab('${tab}')`;
const inParty = open => `${show('partyManagement')};${open}`;

/* The report of an import, from a file of another site and a refused one. It is shown on the first Pokémon of the party, without
 * adding one, so that the scenes after it see the same Trainer. */
const IMPORTED = JSON.stringify({
  name: 'Sneasel', level: 16, nickname: 'Frost', gender: 'Male', nature: { name: 'Relaxed' }, item: 'Never-Melt Ice',
  abilities: [{ name: 'Inner Focus' }], moves: [{ name: 'Icy Wind' }, { name: 'Feint Attack', db: 8 }, { name: 'Quick Attack' }],
  baseWithNature: { HP: 6, atk: 10, def: 8, spA: 4, spD: 8, spe: 10 }, stats: { HP: 11, atk: 15, def: 13, spA: 6, spD: 12, spe: 15 },
  hitPoints: 35, hitPointsMax: 59, pokeEdges: [{ name: 'Advanced Mobility' }]
});
const IMPORT_REPORT = `pokemonImportReport={rows:[{...PTUPokemonImportEngine.pokemonFromFile(${IMPORTED},PTU_CATALOG),id:state.pokemonParty[0]}],`
  + "refused:[refusalText('ghost.json',{refusal:'its species, Spectrier, isn\\'t in the rules of this Trainer',rules:true})]};"
  + 'openImportReport()';

// The first Pokémon with a Stat freed from the Base Relations.
// The first Pokémon of the party ate Poffins, one too many, and its Trainer has Grace and Style Expert.
const CONTEST = {
  ...trainer, edges: [...trainer.edges, { name: 'Grace' }], classes: [...trainer.classes.slice(1), { name: 'Style Expert', classId: 'style-expert', choice: 'Beauty' }],
  pokemon: trainer.pokemon.map((pokemon, index) => index ? pokemon : { ...pokemon, poffins: { Beauty: 4, Cool: 3, Tough: 2 } })
};
const FREED = { ...trainer, pokemon: trainer.pokemon.map((pokemon, index) => index ? pokemon
  : { ...pokemon, pokeEdges: [{ id: 'attack-conflict', name: 'Attack Conflict', choice: 'Special Attack' }] }) };

/* The saves of the Trainer and its folder, without writing on the disk nor in the browser. The bar shows them until the page is
 * loaded again. */
const SAVES = `if(!trainerSaves.length){const trainer=trainerCopy();
  trainerSaves=[{at:'2026-12-27T22:41:00Z',trainer:{...trainer,money:9000,injuries:0}},{at:'2026-12-20T22:58:00Z',trainer:{...trainer,level:19,edges:trainer.edges.slice(1),
    pokemon:trainer.pokemon.map((one,index)=>index?one:{...one,experience:30000,moves:one.moves.slice(1)}),notes:trainer.notes.slice(1),equipmentInventory:trainer.equipmentInventory.slice(2)}},
    {at:'2026-12-13T22:20:00Z',trainer:{...trainer,level:18}}];
  trainerFile.name='Alexandra.json';Object.assign(saveFolder,{handle:{name:'PTU Trainers'},access:''});renderSaveBar();}
  folderTrainers=['Alexandra','Bastien'].map(name=>({file:{name:name+'.json'},trainer:{...state,name},saves:trainerSaves}))`;

// Each window of the site, with the expression that opens it.
const DIALOGS = {
  'pokemon-form': inParty('openPokemonForm(selectedPokemon())'),
  'learn-ability': inParty("openLearnDialog('ability')"),
  'learn-move': inParty("openLearnDialog('move')"),
  evolution: inParty("selectPokemon('pokemon-3');openGrowthDialog()"),
  training: inParty('openTrainingDialog()'),
  eggs: inParty('openNurseryDialog()'),
  capture: inParty('openCaptureDialog()'),
  import: inParty(IMPORT_REPORT),
  gear: `${show('equipmentMoves')};openEquipmentEditor('gear-3')`,
  rules: `${show('trainerHud')};openRules(referenceMarkup())`,
  'feature-rules': `${show('trainerClasses')};openFeatureRules('elite-trainer-ace-trainer')`,
  'species-entry': inParty("openSpecies('Charizard')"),
  wallpaper: `${show('trainerHud')};$('wallpaperBtn').click()`,
  saves: `${show('trainerHud')};${SAVES};openSaves()`,
  pdf: `${show('trainerHud')};openPdf()`,
  load: `${show('trainerHud')};${SAVES};renderLoad();loadDialog.showModal()`,
  // After Level 1, the window of the Level up. Its step of Features has the longest lists.
  creation: `${show('trainerHud')};openAdvance();showAdvanceStep(2)`,
  level: `${show('trainerHud')};openLevel()`,
  // The Retraining of the first dated choice that can be retrained, a replacement chosen.
  retrain: `${show('trainerHud')};openRetrain(retrainChoices().findIndex(choice=>!retrainStatus(choice).blockers.length));`
    + 'retraining.pick=0;retraining.confirmed=true;renderRetrainDialog()'
};
// Goes back to the start between two scenes: no window open, the first Class and the first Pokémon selected.
const RESET = "for(const type of Object.keys(DECK_VIEWS)){Object.assign(DECK_VIEWS[type],{category:'All',search:'',open:new Set()});redrawDeck(type);}if(selectedClassIndex){selectedClassIndex=0;renderEntries('classes');}document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());contestFolds.clear();if(state.pokemonParty[0])selectPokemon(state.pokemonParty[0])";

const tabs = Object.entries(TABS);
const scenes = [
  ...tabs.map(([name, tab]) => ({ name, save: trainer, open: show(tab), full: true, widths: WIDTHS })),
  ...tabs.flatMap(([name, tab]) => ['hover', 'focus'].map(state => ({ name: `${name}-${state}`, save: trainer, open: show(tab), full: true, widths: [1440], state }))),
  ...[1, 2, 3].map(index => ({ name: `class-${index + 1}`, save: trainer, open: `${show('trainerClasses')};selectedClassIndex=${index};renderEntries('classes')`, full: true, widths: FEW_WIDTHS })),
  // The Ranks of each Skill, and a card unfolded.
  { name: 'features-open', save: trainer, open: `${show('trainerClasses')};showDeckCategory('features','Combat');state.features.forEach((entry,index)=>entry.name==='Type Expertise'&&unfoldCard(String(index),{dataset:{deck:'features'}}))`, full: true, widths: FEW_WIDTHS },
  { name: 'edges-skill', save: trainer, open: `${show('skillsAndEdges')};showDeckCategory('edges','Skill')`, full: true, widths: FEW_WIDTHS },
  { name: 'edges-open', save: trainer, open: `${show('skillsAndEdges')};unfoldCard('12',{dataset:{deck:'edges'}});unfoldCard('skill Focus',{dataset:{deck:'edges'}})`, full: true, widths: FEW_WIDTHS },
  { name: 'gear-open', save: trainer, open: `${show('equipmentMoves')};showDeckCategory('gear','accessory');unfoldCard('gear-4',{dataset:{deck:'gear'}})`, full: true, widths: FEW_WIDTHS },
  // One category of the bag, an item unfolded, then an item of the player.
  { name: 'inventory-open', save: trainer, open: `${show('itemsGear')};showDeckCategory('equipmentInventory','medicine');unfoldCard('1',{dataset:{deck:'equipmentInventory'}})`, full: true, widths: FEW_WIDTHS },
  { name: 'inventory-own', save: trainer, open: `${show('itemsGear')};showDeckCategory('equipmentInventory','resources');unfoldCard('7',{dataset:{deck:'equipmentInventory'}})`, full: true, widths: FEW_WIDTHS },
  { name: 'notes-open', save: trainer, open: `${show('itemsGear')};showDeckCategory('notes','own-1');unfoldCard('2',{dataset:{deck:'notes'}})`, full: true, widths: FEW_WIDTHS },
  ...Object.entries(DIALOGS).map(([name, open]) => ({ name: `dialog-${name}`, save: trainer, open, full: false, widths: [1440, 700, 390] })),
  ...tabs.map(([name, tab]) => ({ name: `new-${name}`, save: null, open: show(tab), full: true, widths: FEW_WIDTHS })),
  { name: 'party-contest', save: CONTEST, open: show('partyManagement'), full: true, widths: FEW_WIDTHS },
  { name: 'party-relations', save: FREED, open: show('partyManagement'), full: true, widths: FEW_WIDTHS },
  // A new Trainer opens the CREATION window on its first step.
  { name: 'new-creation', save: null, open: `${show('trainerHud')};openAdvance()`, full: false, widths: FEW_WIDTHS },
  // The tree of a Class taken, in the same window.
  {
    name: 'new-creation-class', save: null, full: false, widths: FEW_WIDTHS,
    open: `${show('trainerHud')};openAdvance();state.classes=[{name:'Ace Trainer'},{name:'Musician'}];showAdvanceStep(2);advance.tab=0;renderAdvanceDialog()`
  }
];

module.exports = { scenes, WIDTHS, TABS, DIALOGS, RESET, show };
