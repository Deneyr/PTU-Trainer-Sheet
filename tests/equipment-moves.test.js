'use strict';

// The page of Equipment & Moves and of Inventory & Notes. tests/equipment.test.js runs their code.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('index.html','utf8');
const app=require('./helpers/app-source.js');

test('Equipment & Moves is followed by the independent Pokémon & Party tab',()=>{
 assert.match(html,/href="#trainerHud"[\s\S]*href="#equipmentMoves"[\s\S]*href="#partyManagement"[\s\S]*href="#trainerClasses"/);
 assert.match(html,/id="trainerHud" data-tab-panel="trainerHud equipmentMoves trainerClasses skillsAndEdges itemsGear"/);
 assert.match(html,/id="partyManagement" data-tab-panel="partyManagement"/);
 assert.equal((html.match(/id="equipmentMoves"/g)||[]).length,1);
 assert.match(app,/const allowed=\['trainerHud','equipmentMoves','partyManagement','trainerClasses'/);
});

test('equipment silhouettes are bundled, and only offered while the layout is edited',()=>{
 for(const name of ['trainer-silhouette-a.webp','trainer-silhouette-b.webp'])assert.ok(fs.existsSync(`assets/equipment/${name}`),`missing ${name}`);
 assert.match(html,/id="equipmentSilhouette" src="assets\/equipment\/trainer-silhouette-a\.webp"/);
 assert.match(html,/id="equipmentSilhouetteChoices"[^>]*hidden/);
});

test('the gear window and the list of the cards are on the page',()=>{
 for(const id of ['customEquipmentList','equipmentCardDialog','equipmentCardForm','equipmentEditorCategory'])assert.match(html,new RegExp(`id="${id}"`));
 assert.match(html,/data-add-custom-equipment/);
 assert.match(html,/src="equipment-engine\.js"/);
});

test('gear cards stay by the sockets, with the Abilities; the bag and the notes have their own tab',()=>{
 const panel=id=>html.slice(html.indexOf(id),html.indexOf('data-tab-panel',html.indexOf(id)+id.length));
 const main=panel('class="equipment-main-stack" data-tab-panel'),side=panel('class="equipment-side-stack" data-tab-panel'),bag=panel('id="itemsGear" data-tab-panel');
 for(const id of ['equipmentMoves','customEquipmentList'])assert.ok(main.includes(`id="${id}"`),id);
 for(const id of ['trainerMoveList','trainerAbilityList'])assert.ok(side.includes(`id="${id}"`),id);
 for(const id of ['money','inventoryAdd','inventoryItemGrid','trainerNoteList'])assert.ok(bag.includes(`id="${id}"`),id);
 assert.match(html,/href="#itemsGear">\[INVENTORY & NOTES\]/);
});

test('the lines from the cards to the sockets have their own layer',()=>{
 assert.match(html,/class="equipment-connectors" id="equipmentConnectors"/);
});

test('the layout editor has its buttons, hidden until it is opened, and closes with the tab',()=>{
 assert.match(html,/data-toggle-equipment-editor[^>]*aria-pressed="false"/);
 assert.match(html,/data-add-equipment-card[^>]*hidden/);
 assert.match(html,/data-restore-equipment-slots/);
 assert.match(html,/id="equipmentSilhouetteWrap"/);
 assert.match(app,/if\(tab!=='equipmentMoves'&&equipmentLayoutEditing\)\{equipmentLayoutEditing=false;renderEquipment\(\);\}/);
});
