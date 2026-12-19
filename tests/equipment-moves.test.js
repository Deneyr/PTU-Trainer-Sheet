const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const html=fs.readFileSync('index.html','utf8');
const app=fs.readFileSync('app.js','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('Equipment & Moves is followed by the independent Pokémon & Party tab',()=>{
 assert.match(html,/href="#trainerHud"[\s\S]*href="#equipmentMoves"[\s\S]*href="#partyManagement"[\s\S]*href="#trainerClasses"/);
 assert.match(html,/id="trainerHud" data-tab-panel="trainerHud equipmentMoves trainerClasses skillsAndEdges itemsGear"/);
 assert.match(html,/id="partyManagement" data-tab-panel="partyManagement"/);
 assert.equal((html.match(/id="equipmentMoves"/g)||[]).length,1);
 assert.match(app,/const allowed=\['trainerHud','equipmentMoves','partyManagement','trainerClasses'/);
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
 for(const name of ['trainer-silhouette-a.webp','trainer-silhouette-b.webp'])assert.ok(fs.existsSync(`assets/equipment/${name}`),`missing ${name}`);
 assert.match(html,/id="equipmentSilhouette" src="assets\/equipment\/trainer-silhouette-a\.webp"/);
 assert.match(html,/id="equipmentSilhouetteChoices"[^>]*hidden/);
 assert.match(app,/const EQUIPMENT_SILHOUETTES=\[/);
 assert.match(app,/silhouetteId=EQUIPMENT_SILHOUETTES\.some/);
 assert.match(app,/state\.equipmentLayout\.silhouetteId=button\.dataset\.selectEquipmentSilhouette/);
 assert.match(app,/silhouetteChoices\.hidden=!equipmentLayoutEditing/);
 assert.match(app,/data-select-equipment-silhouette="\$\{item\.id\}"/);
 assert.match(css,/\.equipment-silhouette-wrap\{[^}]*aspect-ratio:39 \/ 97/);
});

test('equipment, trainer moves, and inventory entries are persisted with the Trainer profile',()=>{
 for(const field of ['equipmentSlots','equipmentCards','equipmentLoadout','trainerMoves','equipmentInventory'])assert.match(app,new RegExp(`${field}:`));
 for(const handler of ['data-unequip-equipment','data-trainer-move-name','data-trainer-move-details','data-inventory-name','data-inventory-quantity'])assert.ok(app.includes(handler),`missing ${handler} editing handler`);
 assert.match(app,/localStorage\.setItem\(TRAINER_KEY,JSON\.stringify\(state\)\)/);
});

test('custom equipment can be created, assigned to sockets, and contributes stat increases',()=>{
 assert.match(html,/id="customEquipmentList"/);
 assert.match(html,/id="equipmentCardDialog"/);
 assert.match(html,/id="equipmentCardForm"/);
 assert.match(html,/id="equipmentEditorCategory"/);
 assert.match(html,/data-add-custom-equipment/);
 assert.match(html,/src="equipment-engine\.js"/);
 assert.match(app,/window\.PTUEquipmentEngine\.normalizeCards\(savedEquipmentCards,categoryIds,fallbackCategoryId,legacyCategories\)/);
 assert.match(app,/window\.PTUEquipmentEngine\.normalizeLoadout/);
 assert.match(app,/window\.PTUEquipmentEngine\.calculateBonuses\(state\.equipmentCards,state\.equipmentLoadout/);
 assert.match(app,/data-equipment-editor-stat/);
 assert.match(app,/data-equipment-editor-value/);
 assert.match(app,/data-edit-custom-equipment/);
 assert.match(app,/data-equipment-category="\$\{category\.id\}"/);
 assert.match(app,/card\.categoryId===category\.id/);
 assert.match(app,/legacySocketItems/);
 assert.match(app,/pendingLegacySlotItems\[slot\.id\]\|\|''/);
 assert.match(app,/pendingLegacyCustomItems\.set\(slotId,name\)/);
 assert.match(app,/legacy equipment entr/);
 assert.match(app,/card\.categoryId!==slotId/);
 assert.match(app,/data-unequip-equipment/);
 assert.match(app,/class="equipment-drop-hint"/);
 assert.match(app,/Drag and drop gear here/);
 assert.doesNotMatch(app,/data-equipment-slot-choice/);
 const socketRenderer=app.slice(app.indexOf('function renderEquipmentCard'),app.indexOf('function updateEquipmentBoardHeight'));
 assert.doesNotMatch(socketRenderer,/<small>/);
 assert.match(app,/categoryCards\.length/);
 assert.match(app,/data-drag-custom-equipment/);
 assert.match(app,/data-custom-equipment-card="\$\{card\.id\}" data-drag-custom-equipment="\$\{card\.id\}" draggable="\$\{canEquip\}" tabindex="\$\{canEquip\?'0':'-1'\}"/);
 assert.doesNotMatch(app,/button class="custom-equipment-drag"/);
 assert.match(app,/customEquipmentList\.addEventListener\('pointerdown'/);
 assert.match(app,/customEquipmentDragSource\?\.closest\('button,input,textarea,select,a,\[contenteditable="true"\]'\)/);
 assert.match(app,/equipmentBoard\.addEventListener\('drop'/);
 assert.match(app,/data-equipment-drop-slot/);
 assert.match(app,/item\.categoryId!==target\.dataset\.equipmentDropSlot/);
 assert.match(app,/Move or delete all \$\{categoryCards\.length\}/);
 assert.match(app,/stat-equipment-fill/);
 assert.match(css,/\.custom-equipment-card\{/);
 assert.match(css,/\.custom-equipment-card\[draggable="true"\]\{cursor:grab\}/);
 assert.doesNotMatch(css,/\.custom-equipment-drag/);
 assert.match(css,/\.custom-equipment-category\{/);
 assert.match(app,/custom-equipment-card\$\{equippedSlot\?' is-equipped':''\}/);
 assert.match(app,/NO STAT INCREASES/);
 assert.match(css,/\.custom-equipment-card-foot\{display:grid;grid-template-columns:minmax\(0,1fr\) auto auto/);
 assert.match(css,/\.custom-equipment-card\.is-equipped/);
 assert.match(css,/\.custom-equipment-location\.is-equipped/);
 assert.match(css,/\.equipment-card-dialog\{/);
 assert.match(css,/\.equipment-slot-card\.is-drop-target/);
 assert.match(css,/\.stat-track \.stat-equipment-fill/);
});

test('gear cards stay by the sockets, with the Abilities; the bag and the notes have their own tab',()=>{
 const panel=id=>html.slice(html.indexOf(id),html.indexOf('data-tab-panel',html.indexOf(id)+id.length));
 const main=panel('class="equipment-main-stack" data-tab-panel'),side=panel('class="equipment-side-stack" data-tab-panel'),bag=panel('id="itemsGear" data-tab-panel');
 for(const id of ['equipmentMoves','customEquipmentList'])assert.ok(main.includes(`id="${id}"`),id);
 for(const id of ['trainerMoveList','trainerAbilityList'])assert.ok(side.includes(`id="${id}"`),id);
 for(const id of ['money','inventoryAdd','inventoryItemGrid','trainerNoteList'])assert.ok(bag.includes(`id="${id}"`),id);
 assert.match(html,/href="#itemsGear">\[INVENTORY & NOTES\]/);
 assert.match(app,/data-equip-custom-equipment/,'gear can be equipped without dragging it');
});

test('new equipment styles are scoped and include compact layouts',()=>{
 assert.match(css,/\.dashboard\[data-active-tab="equipmentMoves"\]\s*\{/);
 assert.match(css,/@media\(max-width:760px\)\{[\s\S]*?\.dashboard\[data-active-tab="equipmentMoves"\]/);
 assert.match(css,/@media\(max-width:620px\)\{[\s\S]*?\.equipment-board/);
});

test('equipment connector paths follow their cards and sockets when the layout changes',()=>{
 assert.match(html,/class="equipment-connectors" id="equipmentConnectors"/);
 assert.match(app,/function renderEquipmentConnectors\(\)/);
 assert.match(app,/cardBounds=card\.getBoundingClientRect\(\),nodeBounds=node\.getBoundingClientRect\(\)/);
 assert.match(app,/nodeRadius=Math\.min\(nodeBounds\.width,nodeBounds\.height\)\/2/);
 assert.match(app,/nodeSide=Math\.abs\(nodeToCardX\)>=Math\.abs\(nodeToCardY\)\?nodeToCardX>=0\?'right':'left':nodeToCardY>=0\?'bottom':'top'/);
 for(const side of ['right','left','bottom'])assert.ok(app.includes(`if(nodeSide==='${side}')`),`missing cardinal connector endpoint for ${side}`);
 assert.match(app,/else endY-=nodeRadius/);
 assert.match(app,/data-equipment-card="\$\{card\.id\}"/);
 assert.match(app,/const linkEdge=Math\.abs\(cardToNodeX\)>=Math\.abs\(cardToNodeY\)\?cardToNodeX>=0\?'right':'left':cardToNodeY>=0\?'bottom':'top'/);
 assert.match(app,/nodeDirection=\{right:\[1,0\],left:\[-1,0\],bottom:\[0,1\],top:\[0,-1\]\}\[nodeSide\]/);
 assert.match(app,/new ResizeObserver\(\(\)=>\{[\s\S]*?requestAnimationFrame\(renderEquipmentConnectors\);[\s\S]*?\}\)/);
 assert.match(app,/stop-color':isActive\?activeColor:slot\.accent/);
 assert.match(app,/const isActive=isSelected/);
 assert.match(app,/stroke:`url\(#\$\{gradientId\}\)`/);
 assert.match(css,/linear-gradient\(135deg,var\(--slot-color\),#66747d/);
 assert.match(css,/radial-gradient\(ellipse 75% 115% at var\(--slot-glow-position\)/);
 assert.match(css,/\.equipment-slot-card\[data-link-edge="right"\]\{--slot-glow-position:100% 50%/);
 assert.doesNotMatch(app,/equipment-connector-pin/);
 assert.match(css,/\.equipment-connector\.is-selected \.equipment-connector-line/);
 assert.match(css,/\.equipment-connectors\{[^}]*z-index:3/);
 assert.match(css,/\.equipment-silhouette\{[^}]*z-index:1/);
 assert.match(css,/\.equipment-sockets\{[^}]*z-index:4/);
 assert.doesNotMatch(app,/equipment-connector-ring/);
 assert.match(css,/\.equipment-socket\{[\s\S]*?border-radius:50%!important/);
});

test('selection highlights one matching card, connector, and node independently of equipped status',()=>{
 assert.match(app,/let selectedEquipmentSlotId=null/);
 assert.match(app,/function setSelectedEquipmentSlot\(id\)/);
 assert.match(app,/card\.classList\.toggle\('is-selected',card\.dataset\.equipmentCard===selectedEquipmentSlotId\)/);
 assert.match(app,/node\.classList\.toggle\('is-selected',selected\)/);
 assert.match(app,/link\.classList\.toggle\('is-selected',link\.dataset\.equipmentLink===selectedEquipmentSlotId\)/);
 assert.match(app,/document\.addEventListener\('click',event=>[\s\S]*if\(selectedEquipmentSlotId!==null\)setSelectedEquipmentSlot\(null\)/);
 assert.match(app,/aria-pressed="\$\{card\.id===selectedEquipmentSlotId\}"/);
 assert.match(app,/PTUEquipmentEngine\.equip\(state\.equipmentLoadout,slotId,cardId,twoHandedIds\(\)\);\s*setSelectedEquipmentSlot\(slotId\)/);
 assert.match(css,/\.equipment-slot-card\.is-selected\{--slot-color:#83e8df/);
 assert.match(css,/\.equipment-socket\.is-selected\{background:#83e8df/);
 assert.match(css,/\.equipment-connector\.is-selected \.equipment-connector-line/);
 assert.doesNotMatch(css,/\.equipment-slot-card\.is-equipped[,{]/);
 assert.doesNotMatch(css,/\.equipment-socket\.is-equipped[,{]/);
 assert.doesNotMatch(css,/\.equipment-connector\.is-equipped[ \.{]/);
});

test('equipment board height expands to contain cards moved lower in the layout',()=>{
 assert.match(app,/function updateEquipmentBoardHeight\(cards,baseHeight\)/);
 const run=(heights,editing)=>{
  const values={},set=id=>(name,value)=>{values[id]=value;},cards=Object.keys(heights).map((id,index)=>({id,cardPosition:{x:20,y:[15,50,85][index]}}));
  const source=app.slice(app.indexOf('function updateEquipmentBoardHeight('),app.indexOf('function renderEquipment(){'));
  new Function('equipmentBoard','equipmentLayoutEditing','document',`${source};return updateEquipmentBoardHeight;`)({clientWidth:500,style:{setProperty:set('board')}},editing,{querySelector:selector=>{const id=/"(.*)"/.exec(selector)[1];return {getBoundingClientRect:()=>({width:160,height:heights[id]}),style:{setProperty:set(id)}};}})(cards,360);
  const total=parseFloat(values.board);return [total,...cards.map(({id})=>Math.round(parseFloat(values[id])/100*total))];
 };
 assert.deepEqual(run({a:80,b:80,c:80},false),[360,54,180,306],'small cards stay where they are');
 assert.deepEqual(run({a:200,b:80,c:80},false),[396,108,256,344],'a tall one stays under the header and pushes the others');
 assert.equal(run({a:200,b:80,c:80},true)[2],180,'a card follows the pointer while the layout is edited');
 assert.match(app,/equipmentBoard\.style\.setProperty\('--equipment-board-layout-height',`\$\{layoutHeight\}px`\)/);
 assert.match(app,/updateEquipmentBoardHeight\(getEquipmentCards\(\),baseHeight\)/);
 assert.match(app,/function clampEquipmentCardY\(value,fallback\)/);
 assert.match(app,/Math\.min\(MAX_EQUIPMENT_CARD_Y,coordinate\)/);
 assert.match(app,/const y=Math\.max\(minY,\(event\.clientY-boardBounds\.top-drag\.offsetY\)\/baseHeight\*100\)/);
 assert.doesNotMatch(app,/const y=Math\.max\(minY,Math\.min\(100-minY,\(event\.clientY-boardBounds\.top-drag\.offsetY\)/);
 assert.match(css,/height:var\(--equipment-board-layout-height,var\(--equipment-board-desktop-height,360px\)\)/);
 assert.match(css,/top:var\(--card-y-rendered,var\(--card-y\)\)/);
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
 assert.match(css,/\.equipment-empty-state\{[^}]*font:13px/);
 assert.match(css,/\.inventory-item-grid\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(min\(100%,260px\),1fr\)\)/);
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
 assert.match(app,/data-unequip-equipment/);
 assert.match(app,/card\?\.querySelector\('\.equipment-drop-hint'\)/);
 assert.doesNotMatch(app,/data-equipment-slot-choice/);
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
 assert.match(css,/\.equipment-slot-card\{[\s\S]*?left:var\(--card-x\);top:var\(--card-y-rendered,var\(--card-y\)\)/);
 assert.match(css,/\.equipment-editor-hint/);
});