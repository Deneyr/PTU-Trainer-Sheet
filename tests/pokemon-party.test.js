const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('index.html','utf8');
const app=fs.readFileSync('app.js','utf8');
const css=fs.readFileSync('styles.css','utf8');
const json=html.match(/<script type="application\/json" id="pokemonPartyData">([\s\S]*?)<\/script>/);
assert.ok(json,'sample Pokémon data is embedded as JSON');
const data=JSON.parse(json[1]);

test('Pokémon & Party navigation follows Equipment & Moves and owns an isolated panel',()=>{
 const equipment=html.indexOf('href="#equipmentMoves"');
 const party=html.indexOf('href="#partyManagement"');
 const classes=html.indexOf('href="#trainerClasses"');
 assert.ok(equipment>=0&&equipment<party&&party<classes);
 assert.match(html,/<section class="pokemon-party-view" id="partyManagement" data-tab-panel="partyManagement"/);
 assert.match(html,/<section class="panel party-panel hud-party-roster" id="hudPartyRoster" data-tab-panel="trainerHud"/);
 assert.doesNotMatch(html,/id="trainerHud" data-tab-panel="[^"]*partyManagement/);
 assert.match(app,/if\(tab==='partyManagement'\)renderPokemonParty\(\)/);
});

test('sample JSON maintains valid active/storage references and dossier data',()=>{
 const pokemonById=new Map(data.pokemon.map(pokemon=>[pokemon.id,pokemon]));
 assert.equal(data.partyLimit,6);
 assert.equal(data.activeParty.length,3);
 assert.equal(data.capturedCount,data.storage.length);
 assert.ok(data.activeParty.every(id=>pokemonById.has(id)));
 assert.ok(data.storage.every(id=>pokemonById.has(id)));
 assert.ok(pokemonById.has(data.selectedPokemonId));
 for(const pokemon of data.pokemon){
  assert.ok(pokemon.stats&&pokemon.types.length&&pokemon.moves.length,pokemon.id);
  assert.ok(Array.isArray(pokemon.capabilities)&&Array.isArray(pokemon.intrinsicCapabilities)&&Array.isArray(pokemon.skills),pokemon.id);
 }
});

test('party deck and storage share a row, with the selected Pokémon ability in its former panel slot',()=>{
 const topRow=html.match(/<div class="pokemon-party-top">([\s\S]*?)<\/div>\s*<div class="pokemon-party-columns">/)?.[1]||'';
 assert.ok(topRow.indexOf('party-deck')>=0&&topRow.indexOf('party-deck')<topRow.indexOf('pokemon-storage'));
 assert.equal((html.match(/class="pokemon-party-card pokemon-storage"/g)||[]).length,1);
 assert.match(html,/<section class="pokemon-party-card pokemon-abilities"[\s\S]*?id="pokemonAbilitiesContent"/);
 assert.match(app,/\$\('pokemonAbilitiesContent'\)\.innerHTML=`<p><strong>Ability:<\/strong> \$\{esc\(selected\.ability\)\}<\/p>`/);
 assert.match(css,/\.pokemon-party-top\{display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\)/);
 assert.match(css,/@media\(max-width:700px\)[\s\S]*?\.pokemon-party-top\{grid-template-columns:minmax\(0,1fr\)\}/);
});

test('radar stat vertices are capped to the outer ring inside its 130-unit view box',()=>{
 assert.match(app,/radius=18\+Math\.max\(0,Math\.min\(1,value\/20\)\)\*33/);
});

test('storage grows by capacity-sized accessible tabs and shows only the selected box',()=>{
 assert.match(html,/<div class="pokemon-storage-tabs" id="pokemonStorageTabs" role="tablist"/);
 assert.match(app,/function pokemonStorageBoxCount\(\)\{return Math\.max\(1,Math\.ceil\(pokemonParty\.storage\.length\/pokemonStorageCapacity\)\);\}/);
 assert.match(app,/pokemonParty\.storage\.slice\(storageStart,storageStart\+pokemonStorageCapacity\)/);
 assert.match(app,/role="tab" id="pokemonStorageTab-\$\{index\}" aria-selected="\$\{selected\}"/);
 assert.match(app,/data-storage-box/);
 assert.match(app,/event\.key==='ArrowRight'[\s\S]*event\.key==='ArrowLeft'/);
 assert.match(app,/const storageIndex=selectedStorageBoxIndex\*pokemonStorageCapacity/);
 assert.match(css,/\.pokemon-storage-tabs\{display:flex/);
});

test('party and storage cards move by drag-and-drop, swapping occupied party slots',()=>{
 assert.match(app,/draggable="true" data-drag-storage-pokemon="\$\{esc\(pokemon\.id\)\}"/);
 assert.match(app,/draggable="true" data-drag-party-pokemon="\$\{esc\(pokemon\.id\)\}"/);
 assert.match(app,/data-party-drop-slot="\$\{index\}"/);
 assert.match(app,/pokemonStorageList'\)\.dataset\.storageDropBox=String\(selectedStorageBoxIndex\)/);
 assert.match(app,/function movePokemonFromStorageToParty\(pokemonId,slotIndex\)/);
 assert.match(app,/pokemonParty\.storage\[storageIndex\]=displacedPokemonId/);
 assert.match(app,/pokemonParty\.activeParty\[slotIndex\]=pokemonId/);
 assert.match(app,/function movePokemonFromPartyToStorage\(pokemonId,boxIndex\)/);
 assert.match(app,/pokemonParty\.activeParty\.splice\(partyIndex,1\)/);
 assert.match(app,/pokemonParty\.storage\.splice\(storageIndex,0,pokemonId\)/);
 assert.match(app,/pokemonPartyView\.addEventListener\('dragstart'/);
 assert.match(app,/pokemonPartyView\.addEventListener\('dragover'/);
 assert.match(app,/pokemonPartyView\.addEventListener\('drop'/);
 assert.match(css,/\.party-deck-slot\.is-pokemon-drop-target/);
 assert.match(css,/\.pokemon-storage-list\.is-pokemon-drop-target/);
});

test('dragging onto another Pokémon in the party or storage swaps their positions',()=>{
 assert.match(app,/data-storage-pokemon-slot="\$\{storageStart\+index\}"/);
 assert.match(app,/function swapPokemonInParty\(pokemonId,slotIndex\)/);
 assert.match(app,/pokemonParty\.activeParty\[sourceIndex\]=targetId;[\s\S]*pokemonParty\.activeParty\[slotIndex\]=pokemonId/);
 assert.match(app,/function swapPokemonInStorage\(pokemonId,storageIndex\)/);
 assert.match(app,/pokemonParty\.storage\[sourceIndex\]=targetId;[\s\S]*pokemonParty\.storage\[storageIndex\]=pokemonId/);
 assert.match(app,/target\.closest\('\[data-storage-drop-box\]'\)/);
 assert.match(app,/swapPokemonInStorage\(activePokemonDrag\.id,Number\(target\.dataset\.storagePokemonSlot\)\)/);
 assert.match(app,/swapPokemonInParty\(activePokemonDrag\.id,Number\(target\.dataset\.partyDropSlot\)\)/);
 assert.match(css,/\.pokemon-storage-entry\.is-pokemon-drop-target/);
});

test('party interactions are scoped to this tab and layout reflows for tablet and mobile widths',()=>{
 assert.match(app,/pokemonPartyView\.addEventListener\('click'/);
 assert.match(app,/const slots=Array\.from\(\{length:capacity\},\(_,index\)=>pokemonById\.get\(pokemonParty\.activeParty\[index\]\)\|\|null\)/);
 assert.match(app,/class="hud-party-card is-empty"[\s\S]*EMPTY SLOT/);
 assert.doesNotMatch(app,/hud-party-active">ACTIVE<\/span>/);
 assert.match(app,/hudPartyList\.addEventListener\('click'/);
 assert.match(app,/function addPartyPokemonFromStorage\(\)/);
 assert.match(app,/data-add-from-storage/);
 assert.match(css,/\.dashboard\[data-active-tab="trainerHud"\] \.hud-party-roster/);
 assert.match(css,/\.dashboard\[data-active-tab="trainerHud"\] \.hud-party-copy>strong\{font-size:14px/);
 assert.match(css,/@media\(max-width:900px\)\{\s*\.dashboard\[data-active-tab="trainerHud"\]\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
 assert.match(css,/@media\(max-width:700px\)\{\s*\.dashboard\[data-active-tab="trainerHud"\]\{grid-template-columns:minmax\(0,1fr\)\}[\s\S]*?\.dashboard\[data-active-tab="trainerHud"\] \.hud-party-roster,[\s\S]*?grid-column:1;grid-row:auto;/);
 assert.match(css,/\.pokemon-move-card small\{font-size:10px/);
 assert.match(css,/\.pokemon-party-columns\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
 assert.match(css,/@media\(max-width:1100px\)[\s\S]*\.pokemon-party-columns\{grid-template-columns:minmax\(0,1fr\)\}/);
 assert.match(css,/@media\(max-width:700px\)[\s\S]*\.pokemon-move-grid\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
});
