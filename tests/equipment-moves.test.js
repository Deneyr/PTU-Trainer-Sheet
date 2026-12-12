const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('index.html','utf8');
const app=fs.readFileSync('app.js','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('Equipment & Moves is a separate tab and reuses the shared Trainer identity panel',()=>{
 assert.match(html,/href="#trainerHud"[\s\S]*href="#equipmentMoves"[\s\S]*href="#trainerClasses"/);
 assert.match(html,/id="trainerHud" data-tab-panel="trainerHud equipmentMoves trainerClasses skillsAndEdges partyManagement itemsGear"/);
 assert.equal((html.match(/id="equipmentMoves"/g)||[]).length,1);
 assert.match(app,/const allowed=\['trainerHud','equipmentMoves','trainerClasses'/);
});

test('equipment socket locations are centralized and all configured slots render',()=>{
 const slotConfig=app.match(/const EQUIPMENT_SLOTS=\[([\s\S]*?)\n\];/);
 assert.ok(slotConfig,'equipment slots have one central configuration');
 const slots=[...slotConfig[1].matchAll(/\{id:'([^']+)',label:'([^']+)',x:(\d+),y:(\d+),side:'(left|right)',accent:'(#[0-9a-f]+)'\}/gi)];
 assert.deepEqual(slots.map(([,id])=>id),['head','body','mainHand','offHand','accessory','feet']);
 assert.ok(slots.every(([,id,label,x,y,side,accent])=>label&&Number(x)>=0&&Number(x)<=100&&Number(y)>=0&&Number(y)<=100&&accent));
 assert.deepEqual(slots.reduce((counts,[,id,label,x,y,side])=>{counts[side]++;return counts},{left:0,right:0}),{left:3,right:3});
 assert.match(app,/data-equipment-socket="\$\{slot\.id\}"/);
 assert.match(app,/data-focus-equipment-slot="\$\{card\.id\}"/);
});

test('equipment silhouettes are bundled, selectable in edit mode, and persisted',()=>{
 for(const name of ['trainer-silhouette-a.png','trainer-silhouette-b.png'])assert.ok(fs.existsSync(`assets/equipment/${name}`),`missing ${name}`);
 assert.match(html,/id="equipmentSilhouette" src="assets\/equipment\/trainer-silhouette-a\.png"/);
 assert.match(html,/id="equipmentSilhouetteChoices"[^>]*hidden/);
 assert.match(app,/const EQUIPMENT_SILHOUETTES=\[/);
 assert.match(app,/silhouetteId=EQUIPMENT_SILHOUETTES\.some/);
 assert.match(app,/state\.equipmentLayout\.silhouetteId=button\.dataset\.selectEquipmentSilhouette/);
 assert.match(app,/silhouetteChoices\.hidden=!equipmentLayoutEditing/);
 assert.match(app,/data-select-equipment-silhouette="\$\{item\.id\}"/);
 assert.match(css,/\.equipment-silhouette-wrap\{[^}]*aspect-ratio:761 \/ 2067/);
});

test('equipment, trainer moves, and inventory entries are persisted with the Trainer profile',()=>{
 for(const field of ['equipmentSlots','trainerMoves','equipmentInventory'])assert.match(app,new RegExp(`${field}:`));
 for(const handler of ['data-equipment-slot','data-trainer-move-name','data-trainer-move-details','data-inventory-name','data-inventory-quantity'])assert.ok(app.includes(handler),`missing ${handler} editing handler`);
 assert.match(app,/localStorage\.setItem\('ptu-trainer-sheet-v1',JSON\.stringify\(state\)\)/);
 assert.match(html,/id="itemsGear" data-tab-panel="itemsGear"[^>]*>[\s\S]*id="inventory"[\s\S]*id="movesAbilities"/);
});

test('new equipment styles are scoped and include compact layouts',()=>{
 assert.match(css,/\.dashboard\[data-active-tab="equipmentMoves"\]\s*\{/);
 assert.match(css,/@media\(max-width:920px\)\{[\s\S]*?\.dashboard\[data-active-tab="equipmentMoves"\]/);
 assert.match(css,/@media\(max-width:620px\)\{[\s\S]*?\.equipment-board/);
});

test('equipment connector paths follow their cards and sockets when the layout changes',()=>{
 assert.match(html,/class="equipment-connectors" id="equipmentConnectors"/);
 assert.match(app,/function renderEquipmentConnectors\(\)/);
 assert.match(app,/cardBounds=card\.getBoundingClientRect\(\),nodeBounds=node\.getBoundingClientRect\(\)/);
 assert.match(app,/nodeRadius=Math\.min\(nodeBounds\.width,nodeBounds\.height\)\/2/);
 assert.match(app,/nodeCenterX\+\(distanceToNode\?nodeToCardX\/distanceToNode\*nodeRadius:0\)/);
 assert.match(app,/data-equipment-card="\$\{card\.id\}"/);
 assert.match(app,/const linkEdge=Math\.abs\(cardToNodeX\)>=Math\.abs\(cardToNodeY\)\?cardToNodeX>=0\?'right':'left':cardToNodeY>=0\?'bottom':'top'/);
 assert.match(app,/new ResizeObserver\(\(\)=>requestAnimationFrame\(renderEquipmentConnectors\)\)/);
 assert.match(app,/stop-color':slot\.accent/);
 assert.match(app,/stroke:`url\(#\$\{gradientId\}\)`/);
 assert.match(css,/linear-gradient\(135deg,var\(--slot-accent\),#66747d/);
 assert.match(css,/radial-gradient\(ellipse 75% 115% at var\(--slot-glow-position\)/);
 assert.match(css,/\.equipment-slot-card\[data-link-edge="right"\]\{--slot-glow-position:100% 50%/);
 assert.doesNotMatch(app,/equipment-connector-pin/);
 assert.match(css,/\.equipment-connector\.is-equipped \.equipment-connector-line/);
 assert.match(css,/\.equipment-connectors\{[^}]*z-index:3/);
 assert.match(css,/\.equipment-silhouette\{[^}]*z-index:1/);
 assert.match(css,/\.equipment-sockets\{[^}]*z-index:4/);
 assert.doesNotMatch(app,/equipment-connector-ring/);
 assert.match(css,/\.equipment-socket\{[\s\S]*?border-radius:50%!important/);
});

test('Equipment & Moves text stays readable without changing other tabs',()=>{
 assert.match(css,/\.equipment-panel-head \.eyebrow\{[^}]*font-size:10px/);
 assert.match(css,/\.equipment-panel-head h2\{[\s\S]*?font:700 23px/);
 assert.match(css,/\.equipment-slot-label>span\{[^}]*font:700 13px/);
 assert.match(css,/\.equipment-slot-card input,[\s\S]*?font:14px Inter/);
 assert.match(css,/\.equipment-panel-foot\{[^}]*font:700 12px/);
 assert.match(css,/\.inventory-category-tab\{[\s\S]*?font:700 13px var\(--mono\)/);
 assert.match(css,/\.inventory-category-tab small\{[^}]*font:700 11px/);
 assert.match(css,/\.inventory-item input\{[^}]*font-size:13px/);
 assert.match(css,/\.inventory-quantity>span\{[^}]*font:11px/);
 assert.match(css,/\.equipment-empty-state\{[^}]*font:13px/);
 assert.match(css,/\.inventory-item-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:440px\)\{[\s\S]*?\.equipment-panel-head h2\{font-size:20px\}[\s\S]*?\.equipment-slot-label>span\{font-size:12px\}/);
});

test('Equipment layout editor adds persisted cards and repositions every node',()=>{
 assert.match(html,/data-toggle-equipment-editor[^>]*aria-pressed="false"/);
 assert.match(html,/data-add-equipment-card[^>]*hidden/);
 assert.match(html,/id="equipmentSilhouetteWrap"/);
 assert.match(app,/equipmentLayout:\{positions:\{\},customCards:\[\],labels:\{\},hiddenSlots:\[\],cardPositions:\{\},silhouetteId:'trainer-a'\}/);
 assert.match(app,/function getEquipmentCards\(\)/);
 assert.match(app,/function normalizeEquipmentState\(\)/);
 assert.match(app,/function setEquipmentNodePosition\(id,x,y\)/);
 assert.match(app,/data-equipment-card-label/);
 assert.match(app,/data-custom-equipment-item/);
 assert.match(app,/itemField\?\.closest\('label'\)\?\.querySelector\('\.visually-hidden'\)/);
 assert.match(app,/data-remove-equipment-card/);
 assert.match(app,/setPointerCapture\(event\.pointerId\)/);
 assert.match(app,/ArrowLeft:\[-1,0\]/);
 assert.match(app,/state\.equipmentLayout\.positions\[id\]=position/);
 assert.match(app,/customCards\.push\(\{/);
 assert.match(app,/state\.equipmentLayout\.cardPositions\[id\]=position/);
 assert.match(app,/data-drag-equipment-card/);
 assert.match(app,/data-restore-equipment-slots/);
 assert.match(app,/state\.equipmentLayout\.hiddenSlots=\[\.\.\.new Set/);
 assert.match(app,/const isEquipped=!!String\(slot\.item\|\|''\)\.trim\(\)/);
 assert.match(app,/if\(tab!=='equipmentMoves'&&equipmentLayoutEditing\)\{equipmentLayoutEditing=false;renderEquipment\(\);\}/);
 assert.match(css,/\.equipment-slots-panel\.is-layout-editing \.equipment-socket\{[\s\S]*?touch-action:none/);
 assert.match(css,/\.equipment-slot-card\{[\s\S]*?left:var\(--card-x\);top:var\(--card-y\)/);
 assert.match(css,/\.equipment-editor-hint/);
});