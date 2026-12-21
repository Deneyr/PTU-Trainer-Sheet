// The board of Equipment & Moves: its sockets, the lines to the silhouette, and the place of each one in the save.
const EQUIPMENT_SLOTS=[
 {id:'head',label:'Head',x:50,y:15,side:'left',accent:'#f2c98e'},
 {id:'body',label:'Body',x:50,y:36,side:'right',accent:'#e5b678'},
 {id:'mainHand',label:'Main Hand',x:10,y:50,side:'left',accent:'#d9a66f'},
 {id:'offHand',label:'Off-Hand',x:90,y:50,side:'right',accent:'#efc88e'},
 {id:'accessory',label:'Accessory',x:75,y:50,side:'right',accent:'#d8ae79'},
 {id:'feet',label:'Feet',x:28,y:94,side:'left',accent:'#e9bd7d'}
];
const EQUIPMENT_SILHOUETTES=[
 {id:'trainer-a',label:'Trainer silhouette A',src:'assets/equipment/trainer-silhouette-a.webp'},
 {id:'trainer-b',label:'Trainer silhouette B',src:'assets/equipment/trainer-silhouette-b.webp'}
];
const EQUIPMENT_CARD_ACCENTS=['#f2c98e','#e5b678','#d9a66f','#efc88e','#d8ae79','#e9bd7d'];

let equipmentLayoutEditing=false;
let selectedEquipmentSlotId=null;

// ---------- The sockets and the place of their cards

// The sockets of the book that aren't hidden, then those the player added.
function visibleSlotIds(){
 const hidden=new Set(state.equipmentLayout?.hiddenSlots||[]),custom=state.equipmentLayout?.customCards||[];
 return [...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>slot.id),...custom.map(card=>card.id)];
}
// Places are percentages of the board.
function clampEquipmentCoordinate(value,fallback){
 const coordinate=Number(value);
 return Number.isFinite(coordinate)?Math.max(0,Math.min(100,coordinate)):fallback;
}
// A card may go below the board, which then grows.
const MAX_EQUIPMENT_CARD_Y=10000;
function clampEquipmentCardY(value,fallback){
 const coordinate=Number(value);
 return Number.isFinite(coordinate)?Math.max(0,Math.min(MAX_EQUIPMENT_CARD_Y,coordinate)):fallback;
}
function createEquipmentCardId(){
 let id;
 do{id=`custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
 while(EQUIPMENT_SLOTS.some(slot=>slot.id===id)||state.equipmentLayout.customCards.some(card=>card.id===id));
 return id;
}
function getEquipmentSlotIds(){
 return getEquipmentCards().map(card=>card.id);
}
// Every visible socket, with its label, the gear it holds, and the place of its card.
function getEquipmentCards(){
 const layout=state.equipmentLayout,hidden=new Set(layout.hiddenSlots);
 const equipmentById=new Map(state.equipmentCards.map(item=>[item.id,item]));
 const gearForSlot=id=>equipmentById.get(state.equipmentLoadout[id])||null;
 const bookSocket=slot=>{
  const equippedGear=gearForSlot(slot.id);
  return {...slot,isCustom:false,equippedGear,item:equippedGear?.name||'',
   label:layout.labels[slot.id]||slot.label,
   x:clampEquipmentCoordinate(layout.positions[slot.id]?.x,slot.x),
   y:clampEquipmentCoordinate(layout.positions[slot.id]?.y,slot.y)
  };
 };
 const customSocket=card=>({...card,isCustom:true,equippedGear:gearForSlot(card.id),item:gearForSlot(card.id)?.name||''});
 const cards=[...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(bookSocket),...layout.customCards.map(customSocket)];
 return placeEquipmentCards(cards,layout.cardPositions,window.matchMedia('(max-width:620px)').matches);
}
// A card the player hasn't moved is spread along its side of the board, which is narrower on a phone.
function placeEquipmentCards(cards,saved,isMobile){
 const sideCounts={left:0,right:0},sideIndexes={left:0,right:0};
 cards.forEach(card=>sideCounts[card.side]++);
 return cards.map(card=>{
  const index=sideIndexes[card.side]++,count=sideCounts[card.side],place=saved[card.id];
  const fallbackY=count===1?(isMobile?25:50):isMobile?8+36*index/(count-1):15+70*index/(count-1);
  const fallbackX=isMobile?(card.side==='left'?25:75):(card.side==='left'?17.5:82.5);
  const cardPosition={x:clampEquipmentCoordinate(place?.x,fallbackX),y:clampEquipmentCardY(place?.y,fallbackY)};
  return {...card,cardPosition,isPositioned:!!place};
 });
}
// A socket and its card are highlighted together, with the line between them.
function setSelectedEquipmentSlot(id){
 const availableIds=new Set(getEquipmentCards().map(card=>card.id));
 selectedEquipmentSlotId=availableIds.has(id)?id:null;
 document.querySelectorAll('[data-equipment-card]').forEach(card=>{
  card.classList.toggle('is-selected',card.dataset.equipmentCard===selectedEquipmentSlotId);
 });
 document.querySelectorAll('[data-equipment-socket]').forEach(node=>{
  const selected=node.dataset.equipmentSocket===selectedEquipmentSlotId;
  node.classList.toggle('is-selected',selected);
  node.setAttribute('aria-pressed',String(selected));
 });
 document.querySelectorAll('[data-equipment-link]').forEach(link=>{
  link.classList.toggle('is-selected',link.dataset.equipmentLink===selectedEquipmentSlotId);
 });
 requestAnimationFrame(renderEquipmentConnectors);
}

// ---------- The equipment of a save

// What a save holds where an object is expected: an older or edited file may hold anything.
function plainObject(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
/* Brings the equipment of any save to the current format. Older saves wrote a name in each socket: it becomes a gear card, unless
 * there are already as many cards as allowed. Returns how many names still wait for room. */
function normalizeEquipmentState(){
 const savedLayout=plainObject(state.equipmentLayout),savedLoadout=plainObject(state.equipmentLoadout);
 const slotNames=legacySlotNames(plainObject(state.equipmentSlots)),{customCards,legacyItems}=normalizeCustomSockets(savedLayout.customCards);
 const isSilhouette=EQUIPMENT_SILHOUETTES.some(item=>item.id===savedLayout.silhouetteId);
 state.equipmentLayout={
  positions:normalizeSocketPositions(plainObject(savedLayout.positions)),customCards,
  labels:normalizeSocketLabels(plainObject(savedLayout.labels)),hiddenSlots:normalizeHiddenSlots(savedLayout.hiddenSlots,customCards),
  cardPositions:normalizeCardPositions(plainObject(savedLayout.cardPositions),customCards),
  silhouetteId:isSilhouette?savedLayout.silhouetteId:EQUIPMENT_SILHOUETTES[0].id
 };
 const categoryIds=visibleSlotIds(),{normalizeCards,normalizeLoadout}=window.PTUEquipmentEngine;
 state.equipmentCards=normalizeCards(Array.isArray(state.equipmentCards)?state.equipmentCards:[],categoryIds,categoryIds[0]||null,
  legacyCategories(savedLoadout,categoryIds));
 const loadout={...savedLoadout},waiting=migrateLegacyItems([...slotNames,...legacyItems],loadout,categoryIds);
 state.equipmentLayout.customCards=customCards.map(card=>({...card,item:waiting.get(card.id)||''}));
 state.equipmentLoadout=normalizeLoadout(loadout,state.equipmentCards,categoryIds);
 state.equipmentSlots=Object.fromEntries(EQUIPMENT_SLOTS.map(slot=>[slot.id,waiting.get(slot.id)||'']));
 normalizeTrainerMoves();
 normalizeInventoryItems();
 return waiting.size;
}
// Names that older saves wrote in the sockets of the book: socket id → name.
function legacySlotNames(savedSlots){
 return new Map(EQUIPMENT_SLOTS.map(slot=>{
  const value=savedSlots[slot.id],entry=value&&typeof value==='object'?value.name??value.item??value.label:value;
  return [slot.id,typeof entry==='string'||typeof entry==='number'?String(entry).trim():''];
 }));
}
// A saved place is kept only with both of its coordinates.
function savedPlace(saved,fallback,clampY=clampEquipmentCoordinate){
 if(!saved||typeof saved!=='object')return null;
 const x=Number(saved.x),y=Number(saved.y);
 return Number.isFinite(x)&&Number.isFinite(y)?{x:clampEquipmentCoordinate(x,fallback.x),y:clampY(y,fallback.y)}:null;
}
function normalizeSocketPositions(saved){
 return Object.fromEntries(EQUIPMENT_SLOTS.map(slot=>[slot.id,savedPlace(saved[slot.id],slot)]).filter(([,place])=>place));
}
// Only the labels that differ from the book are kept.
function normalizeSocketLabels(saved){
 return Object.fromEntries(EQUIPMENT_SLOTS.flatMap(slot=>{
  const label=typeof saved[slot.id]==='string'?saved[slot.id].trim().slice(0,40):'';
  return label&&label!==slot.label?[[slot.id,label]]:[];
 }));
}
// Hidden sockets of the book. One stays visible when the player added none.
function normalizeHiddenSlots(saved,customCards){
 const isSlot=id=>EQUIPMENT_SLOTS.some(slot=>slot.id===id),hidden=Array.isArray(saved)?[...new Set(saved.filter(isSlot))]:[];
 if(!customCards.length&&hidden.length===EQUIPMENT_SLOTS.length)hidden.pop();
 return hidden;
}
// The sockets the player added. A name that older saves wrote in one waits in legacyItems: socket id → name.
function normalizeCustomSockets(saved){
 const customCards=[],legacyItems=new Map(),usedIds=new Set(),sides={left:0,right:0};
 (Array.isArray(saved)?saved:[]).filter(card=>card&&typeof card==='object').forEach((card,index)=>{
  const id=uniqueSocketId(card.id,index,usedIds);
  // One without a side goes on the side that has the fewest.
  const side=card.side==='left'||card.side==='right'?card.side:(sides.left<=sides.right?'left':'right');
  sides[side]++;
  const legacyItem=String(card.item||'').trim();
  if(legacyItem)legacyItems.set(id,legacyItem);
  const accent=EQUIPMENT_CARD_ACCENTS.includes(card.accent)?card.accent:EQUIPMENT_CARD_ACCENTS[index%EQUIPMENT_CARD_ACCENTS.length];
  customCards.push({
   id,label:String(card.label||'Equipment').trim().slice(0,40)||'Equipment',
   item:'',
   x:clampEquipmentCoordinate(card.x,50),y:clampEquipmentCoordinate(card.y,50),
   side,accent
  });
 });
 return {customCards,legacyItems};
}
// An id that is invalid, or already taken by another socket, is replaced.
function uniqueSocketId(saved,index,usedIds){
 const baseId=`custom-${index+1}`;
 let id=typeof saved==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(saved)?saved:baseId,suffix=1;
 while(usedIds.has(id)||EQUIPMENT_SLOTS.some(slot=>slot.id===id))id=`${baseId}-${suffix++}`;
 usedIds.add(id);
 return id;
}
function normalizeCardPositions(saved,customCards){
 const ids=new Set([...EQUIPMENT_SLOTS.map(slot=>slot.id),...customCards.map(card=>card.id)]);
 const places=[...ids].map(id=>[id,savedPlace(saved[id],{x:50,y:50},clampEquipmentCardY)]);
 return Object.fromEntries(places.filter(([,place])=>place));
}
// Older saves didn't give a category to their cards: the socket that holds one is its category. Card id → socket id.
function legacyCategories(savedLoadout,categoryIds){
 const categories={};
 Object.entries(savedLoadout).forEach(([slotId,cardId])=>{
  if(categoryIds.includes(slotId)&&typeof cardId==='string')categories[cardId]=slotId;
 });
 return categories;
}
// Names that older saves wrote in a socket become gear cards, in that socket. Returns those that wait for room: socket id → name.
function migrateLegacyItems(names,loadout,categoryIds){
 const waiting=new Map();
 for(const [slotId,name] of names){
  if(!name)continue;
  if(state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){waiting.set(slotId,name);continue;}
  const id=createCustomEquipmentId(),categoryId=categoryIds.includes(slotId)?slotId:categoryIds[0]||null;
  state.equipmentCards.push({
   id,name:name.slice(0,60),description:'',categoryId,bonuses:[]
  });
  if(categoryId===slotId&&!loadout[slotId])loadout[slotId]=id;
 }
 return waiting;
}

// ---------- The lines from the cards to their sockets

function updateEquipmentSummary(){
 const visibleSlots=getEquipmentCards();
 const equipped=visibleSlots.filter(slot=>!!state.equipmentLoadout[slot.id]).length;
 $('equipmentSlotCount').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentSlotSummary').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentCustomCount').textContent=`${state.equipmentLayout.customCards.length} CUSTOM`;
 $('equipmentCustomCount').hidden=state.equipmentLayout.customCards.length===0;
 visibleSlots.forEach(card=>{
  const equipped=!!String(card.item||'').trim();
  const selected=card.id===selectedEquipmentSlotId;
  const node=document.querySelector(`[data-equipment-socket="${card.id}"]`);
  const link=document.querySelector(`[data-equipment-link="${card.id}"]`);
  document.querySelector(`[data-equipment-card="${card.id}"]`)?.classList.toggle('is-selected',selected);
  node?.classList.toggle('is-equipped',equipped);
  node?.classList.toggle('is-selected',selected);
  node?.setAttribute('aria-pressed',String(selected));
  link?.classList.toggle('is-equipped',equipped);
  link?.classList.toggle('is-selected',selected);
 });
 requestAnimationFrame(renderEquipmentConnectors);
}
function svgElement(name,attributes){
 const element=document.createElementNS('http://www.w3.org/2000/svg',name);
 Object.entries(attributes).forEach(([key,value])=>element.setAttribute(key,String(value)));
 return element;
}
// The side of a box that faces a point: the one of the axis where the point is farthest.
function facingSide(fromX,fromY,toX,toY){
 const deltaX=toX-fromX,deltaY=toY-fromY;
 return Math.abs(deltaX)>=Math.abs(deltaY)?deltaX>=0?'right':'left':deltaY>=0?'bottom':'top';
}
/* The curve from a card to its round socket, in the coordinates of the board, whose top left corner is origin. It leaves the side of
 * the card that faces the socket and ends on the edge of the socket, each end going straight out of its side. */
function connectorCurve(card,node,origin){
 const directions={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]};
 const nodeX=node.left+node.width/2,nodeY=node.top+node.height/2,cardX=card.left+card.width/2,cardY=card.top+card.height/2;
 const cardSide=facingSide(cardX,cardY,nodeX,nodeY),nodeSide=facingSide(nodeX,nodeY,cardX,cardY);
 const startX=({right:card.right,left:card.left}[cardSide]??cardX)-origin.left;
 const startY=({bottom:card.bottom,top:card.top}[cardSide]??cardY)-origin.top;
 const radius=Math.min(node.width,node.height)/2,[cardDX,cardDY]=directions[cardSide],[nodeDX,nodeDY]=directions[nodeSide];
 const endX=nodeX+nodeDX*radius-origin.left,endY=nodeY+nodeDY*radius-origin.top;
 const pull=Math.max(18,Math.hypot(endX-startX,endY-startY)*.42);
 const controls=`${startX+cardDX*pull} ${startY+cardDY*pull}, ${endX+nodeDX*pull} ${endY+nodeDY*pull}`;
 return {cardSide,start:[startX,startY],end:[endX,endY],path:`M ${startX} ${startY} C ${controls}, ${endX} ${endY}`};
}
// The line of the selected socket is all teal. The others go from the colour of their card to gold.
function connectorGradient(slot,[x1,y1],[x2,y2]){
 const isSelected=slot.id===selectedEquipmentSlotId,stops=[['0%',slot.accent],['64%','#edc995'],['100%','#f0c382']];
 const gradient=svgElement('linearGradient',{id:`equipment-link-${slot.id}`,gradientUnits:'userSpaceOnUse',x1,y1,x2,y2});
 gradient.append(...stops.map(([offset,colour])=>svgElement('stop',{offset,'stop-color':isSelected?'#83e8df':colour})));
 return gradient;
}
function renderEquipmentConnectors(){
 const svg=$('equipmentConnectors');
 if(!svg)return;
 const bounds=svg.getBoundingClientRect();
 if(!bounds.width||!bounds.height)return;
 svg.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
 const gradients=svgElement('defs',{});
 svg.replaceChildren(gradients);
 getEquipmentCards().forEach(slot=>{
  const card=document.querySelector(`[data-equipment-card="${slot.id}"]`),node=document.querySelector(`[data-equipment-socket="${slot.id}"]`);
  if(!card||!node)return;
  const {cardSide,start,end,path}=connectorCurve(card.getBoundingClientRect(),node.getBoundingClientRect(),bounds);
  card.dataset.linkEdge=cardSide;
  gradients.append(connectorGradient(slot,start,end));
  const group=svgElement('g',{class:'equipment-connector','data-equipment-link':slot.id}),stroke=`url(#equipment-link-${slot.id})`;
  group.classList.toggle('is-equipped',!!String(slot.item||'').trim());
  group.classList.toggle('is-selected',slot.id===selectedEquipmentSlotId);
  group.append(
   svgElement('path',{class:'equipment-connector-halo',d:path,stroke}),
   svgElement('path',{class:'equipment-connector-line',d:path,stroke})
  );
  svg.append(group);
 });
}

// ---------- The board

function renderEquipmentCard(card){
 const isEquipped=String(card.item||'').trim(),isSelected=card.id===selectedEquipmentSlotId;
 const look=classNames('equipment-slot-card',card.isCustom&&'is-custom',card.isPositioned&&'is-positioned',isEquipped&&'is-equipped',
  isSelected&&'is-selected');
 const place=`--slot-accent:${card.accent};--card-x:${card.cardPosition.x}%;--card-y:${card.cardPosition.y}%`;
 return `<article class="${look}" data-equipment-card="${card.id}" data-equipment-drop-slot="${card.id}" style="${place}">
  <div class="equipment-slot-label">${equipmentCardHeading(card)}</div>
  ${card.equippedGear?equippedGearMarkup(card):emptySocketMarkup(card)}
 </article>`;
}
// While the layout is edited, the label can be changed, and the card moved or removed.
function equipmentCardHeading({id,label}){
 if(!equipmentLayoutEditing)return `<span>[${esc(label.toUpperCase())}]</span>`;
 return `<label class="equipment-card-title"><span class="visually-hidden">Equipment card label</span><input type="text"
  value="${esc(label)}" maxlength="40" data-equipment-card-label="${id}" aria-label="Equipment card label"></label><button type="button"
  class="equipment-card-drag-handle" data-drag-equipment-card="${id}"
  aria-label="Move ${esc(label)} card; use arrow keys to position">⠿</button><button
  type="button" class="equipment-card-remove" data-remove-equipment-card="${id}" aria-label="Remove ${esc(label)} card">×</button>`;
}
function equippedGearMarkup({id,label,equippedGear:gear}){
 const labels=gearLabels(gear),isIgnored=equipmentEffects().ignored.includes(gear.id);
 return `<div class="equipment-equipped-gear">
  <strong>${esc(gear.name)}</strong>
  ${gear.description?`<p>${esc(gear.description)}</p>`:''}
  ${labels.length?`<div class="equipment-equipped-bonuses">${labels.map(text=>`<span>${esc(text)}</span>`).join('')}</div>`:''}
  ${isIgnored?`<p>Only one ${esc(gearItem(gear).equipped.unique)} applies.</p>`:''}
  <button type="button" class="equipment-unequip" data-unequip-equipment="${id}" aria-label="Unequip ${esc(gear.name)} from ${esc(label)}"
   title="Unequip equipment">×</button>
 </div>`;
}
// A hand left empty by a Two-Handed item says what uses it.
function emptySocketMarkup({id,label}){
 const otherHand={mainHand:'offHand',offHand:'mainHand'}[id],held=otherHand&&getCustomEquipment(state.equipmentLoadout[otherHand]);
 const bothHands=held&&twoHandedIds().has(held.id);
 return `<div class="equipment-drop-hint" role="status" aria-label="Empty ${esc(label)} socket. Drag and drop equipment here." tabindex="-1">
  <strong>${bothHands?'BOTH HANDS':'EMPTY SOCKET'}</strong>
  <span>${bothHands?`Used by ${esc(held.name)}`:'Drag and drop gear here'}</span>
 </div>`;
}
// A card never covers the header and, outside the layout editor, one that grew pushes down those under it.
function updateEquipmentBoardHeight(cards,baseHeight){
 const gap=8,boardWidth=equipmentBoard.clientWidth,placed=[];
 const drawn=cards.map(card=>({card,element:document.querySelector(`[data-equipment-card="${card.id}"]`)})).filter(({element})=>element);
 drawn.sort((a,b)=>a.card.cardPosition.y-b.card.cardPosition.y).forEach(({card,element})=>{
  const {width,height}=element.getBoundingClientRect(),x=card.cardPosition.x/100*boardWidth;
  let y=Math.max(card.cardPosition.y/100*baseHeight,height/2+gap);
  if(!equipmentLayoutEditing){
   placed.filter(other=>Math.abs(other.x-x)<(other.width+width)/2-1).forEach(other=>{y=Math.max(y,other.bottom+gap+height/2);});
  }
  placed.push({element,x,y,width,bottom:y+height/2});
 });
 const layoutHeight=Math.ceil(Math.max(baseHeight,...placed.map(({bottom})=>bottom+12)));
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${layoutHeight}px`);
 placed.forEach(({element,y})=>element.style.setProperty('--card-y-rendered',`${y/layoutHeight*100}%`));
}
function renderEquipment(){
 if(!$('equipmentLeftSlots'))return;
 const cards=getEquipmentCards();
 if(selectedEquipmentSlotId&&!cards.some(card=>card.id===selectedEquipmentSlotId))selectedEquipmentSlotId=null;
 const baseHeight=setEquipmentBoardHeights(cards);
 renderEquipmentEditorControls();
 $('equipmentLeftSlots').innerHTML=cards.filter(card=>card.side==='left').map(renderEquipmentCard).join('');
 $('equipmentRightSlots').innerHTML=cards.filter(card=>card.side==='right').map(renderEquipmentCard).join('');
 updateEquipmentBoardHeight(cards,baseHeight);
 observeEquipmentBoard();
 $('equipmentSockets').innerHTML=cards.map(socketButton).join('');
 renderTrainerMoves();
 renderTrainerAbilities();
 renderCustomEquipmentInventory();
 updateEquipmentSummary();
}
// The board is as high as the longest side needs, and higher on a phone, where the cards stand under the silhouette. Returns its height.
function setEquipmentBoardHeights(cards){
 const maxSideCount=Math.max(cards.filter(card=>card.side==='left').length,cards.filter(card=>card.side==='right').length);
 const desktopHeight=Math.max(360,110+maxSideCount*82),mobileHeight=Math.max(720,360+maxSideCount*130);
 const baseHeight=equipmentLayoutMobile?mobileHeight:desktopHeight;
 equipmentBoard.style.setProperty('--equipment-board-desktop-height',`${desktopHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-mobile-height',`${mobileHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-base-height',`${baseHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${baseHeight}px`);
 return baseHeight;
}
// The silhouette, and the controls that only the layout editor shows.
function renderEquipmentEditorControls(){
 const silhouette=EQUIPMENT_SILHOUETTES.find(item=>item.id===state.equipmentLayout.silhouetteId)||EQUIPMENT_SILHOUETTES[0];
 const silhouetteImage=$('equipmentSilhouette');
 silhouetteImage.src=silhouette.src;
 silhouetteImage.alt=silhouette.label;
 $('equipmentMoves').classList.toggle('is-layout-editing',equipmentLayoutEditing);
 const editorButton=$('toggleEquipmentEditor');
 editorButton.setAttribute('aria-pressed',String(equipmentLayoutEditing));
 editorButton.textContent=equipmentLayoutEditing?'DONE':'EDIT LAYOUT';
 const silhouetteChoices=$('equipmentSilhouetteChoices');
 silhouetteChoices.hidden=!equipmentLayoutEditing;
 silhouetteChoices.innerHTML=EQUIPMENT_SILHOUETTES.map((item,index)=>silhouetteChoice(item,index,silhouette)).join('');
 $('addEquipmentCard').hidden=!equipmentLayoutEditing;
 $('restoreEquipmentSlots').hidden=!equipmentLayoutEditing||state.equipmentLayout.hiddenSlots.length===0;
 $('equipmentEditorHint').hidden=!equipmentLayoutEditing;
}
function silhouetteChoice(item,index,current){
 return `<button type="button" class="equipment-silhouette-choice" data-select-equipment-silhouette="${item.id}"
  aria-pressed="${item.id===current.id}" aria-label="Use ${esc(item.label)}"><img src="${item.src}"
  alt=""><span>${index===0?'A':'B'}</span></button>`;
}
// A socket on the silhouette. It is moved while the layout is edited, and otherwise leads to its card.
function socketButton(card){
 const isSelected=card.id===selectedEquipmentSlotId,verb=equipmentLayoutEditing?'Move':'Edit';
 return `<button type="button" class="${classNames('equipment-socket',card.isCustom&&'is-custom',isSelected&&'is-selected')}"
  style="--socket-x:${card.x}%;--socket-y:${card.y}%" data-equipment-socket="${card.id}" data-focus-equipment-slot="${card.id}"
  aria-pressed="${isSelected}" aria-label="${verb} ${esc(card.label)} equipment node"
  title="${esc(card.label)}${equipmentLayoutEditing?' · drag to reposition':''}"></button>`;
}

const equipmentBoard=document.querySelector('.equipment-board');
// The board draws its cards in two places on a phone: crossing that width draws it again.
let equipmentLayoutMobile=window.matchMedia('(max-width:620px)').matches;
/* When the board or one of its cards changes size, the cards under it move and the lines follow. A card grows on its own
 * when the font of the page arrives after the first drawing (font-display: swap). */
const equipmentResizeObserver=typeof ResizeObserver==='function'&&new ResizeObserver(()=>{
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
 requestAnimationFrame(renderEquipmentConnectors);
});
// Drawing the board replaces its cards: the new ones are watched instead.
function observeEquipmentBoard(){
 if(!equipmentResizeObserver)return;
 equipmentResizeObserver.disconnect();
 equipmentResizeObserver.observe(equipmentBoard);
 document.querySelectorAll('[data-equipment-card]').forEach(card=>equipmentResizeObserver.observe(card));
}
observeEquipmentBoard();
window.addEventListener('resize',()=>{
 const isMobile=window.matchMedia('(max-width:620px)').matches;
 if(isMobile!==equipmentLayoutMobile){equipmentLayoutMobile=isMobile;renderEquipment();}
 else requestAnimationFrame(renderEquipmentConnectors);
});

// A socket gives the focus to what can be done with its card.
function focusEquipmentSlot(id){
 if(equipmentLayoutEditing)return;
 const card=document.querySelector(`[data-equipment-card="${id}"]`);
 (card?.querySelector('[data-unequip-equipment]')||card?.querySelector('.equipment-drop-hint'))?.focus();
}
onAction('click',{focusEquipmentSlot});
// A click on a socket or on its card highlights both, and a click elsewhere neither.
document.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target:null;
 if(!target)return;
 if(target.closest('[data-unequip-equipment],[data-equip-custom-equipment]'))return;
 const node=target.closest('[data-equipment-socket]');
 const card=target.closest('[data-equipment-card]');
 const slotId=node?.dataset.equipmentSocket||card?.dataset.equipmentCard;
 if(slotId){setSelectedEquipmentSlot(slotId);return;}
 if(selectedEquipmentSlotId!==null)setSelectedEquipmentSlot(null);
});
