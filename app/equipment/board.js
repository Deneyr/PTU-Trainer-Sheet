// The board of Equipment & Moves: its sockets, their cards, and the place of each one in the save.
const EQUIPMENT_SLOTS=[
 {id:'head',label:'Head',x:50,y:15,side:'left'},
 {id:'body',label:'Body',x:50,y:36,side:'right'},
 {id:'mainHand',label:'Main Hand',x:10,y:50,side:'left'},
 {id:'offHand',label:'Off-Hand',x:90,y:50,side:'right'},
 {id:'accessory',label:'Accessory',x:75,y:50,side:'right'},
 {id:'feet',label:'Feet',x:28,y:94,side:'left'}
];
const EQUIPMENT_SILHOUETTES=[
 {id:'trainer-a',label:'Trainer silhouette A',src:'assets/equipment/trainer-silhouette-a.webp'},
 {id:'trainer-b',label:'Trainer silhouette B',src:'assets/equipment/trainer-silhouette-b.webp'}
];
function chosenSilhouette(){return EQUIPMENT_SILHOUETTES.find(({id})=>id===state.equipmentLayout.silhouetteId)||EQUIPMENT_SILHOUETTES[0];}
/* The sizes of the board, in pixels. Every card has the same height, whatever its gear gives, so that wearing an item moves nothing.
 * On a phone, the silhouette stands under the cards, in a place of its own. */
const EQUIPMENT_BOARD={cardHeight:112,margin:14,gap:14,phoneGap:10,phoneSilhouette:300,minRows:3};

let equipmentLayoutEditing=false;
let selectedEquipmentSlotId=null;

// ---------- The sockets and the place of their cards

// The sockets of the book that aren't hidden, then those the player added.
function visibleSlotIds(){
 const hidden=new Set(state.equipmentLayout?.hiddenSlots||[]),custom=state.equipmentLayout?.customCards||[];
 return [...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>slot.id),...custom.map(card=>card.id)];
}
/* The category of a socket: its own id for one of the book. One that the player added is in a category of the book, such as a second
 * Accessory, or in one of the player's own, known by the id of its first socket. */
function socketCategory(slotId){
 return state.equipmentLayout?.customCards?.find(({id})=>id===slotId)?.category||slotId;
}
// The categories that have a socket, those of the book first: [{id, label, sockets}].
function gearCategories(){
 const sockets=getEquipmentCards(),{labels,customCards}=state.equipmentLayout;
 const labelOf=id=>labels[id]||[...EQUIPMENT_SLOTS,...customCards].find(slot=>slot.id===id)?.label||'Equipment';
 const ids=new Set([...EQUIPMENT_SLOTS.map(({id})=>id),...sockets.map(({category})=>category)]);
 return [...ids].map(id=>({id,label:labelOf(id),sockets:sockets.filter(({category})=>category===id)})).filter(({sockets})=>sockets.length);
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
  return {...slot,category:slot.id,isCustom:false,equippedGear,item:equippedGear?.name||'',
   label:layout.labels[slot.id]||slot.label,
   x:clampEquipmentCoordinate(layout.positions[slot.id]?.x,slot.x),
   y:clampEquipmentCoordinate(layout.positions[slot.id]?.y,slot.y)
  };
 };
 const customSocket=card=>({...card,isCustom:true,equippedGear:gearForSlot(card.id),item:gearForSlot(card.id)?.name||''});
 const cards=[...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(bookSocket),...layout.customCards.map(customSocket)];
 return placeEquipmentCards(cards,layout.cardPositions,window.matchMedia('(max-width:620px)').matches);
}
// How high the cards of a side stand together (column), and the board around them.
function equipmentBoardSize(cards,isMobile){
 const {cardHeight,margin,phoneGap,phoneSilhouette,minRows}=EQUIPMENT_BOARD,gap=isMobile?phoneGap:EQUIPMENT_BOARD.gap;
 const rows=Math.max(minRows,...['left','right'].map(side=>cards.filter(card=>card.side===side).length));
 const column=rows*cardHeight+(rows-1)*gap;
 return {gap,column,height:column+2*margin+(isMobile?phoneSilhouette:0)};
}
// A card the player hasn't moved is spread along its side of the board. On a phone, they follow each other from the top.
function placeEquipmentCards(cards,saved,isMobile){
 const {cardHeight,margin}=EQUIPMENT_BOARD,{gap,column,height}=equipmentBoardSize(cards,isMobile),indexes={left:0,right:0};
 return cards.map(card=>{
  const index=indexes[card.side]++,count=cards.filter(({side})=>side===card.side).length,place=saved[card.id];
  const spread=count===1?(column-cardHeight)/2:index*(column-cardHeight)/(count-1),top=isMobile?index*(cardHeight+gap):spread;
  const fromSide=isMobile?21.6:17.8,fallbackX=card.side==='left'?fromSide:100-fromSide,fallbackY=(margin+top+cardHeight/2)/height*100;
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
 renderWornEffects();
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
 const slotIds=visibleSlotIds(),categoryIds=[...new Set(slotIds.map(socketCategory))],{normalizeCards,normalizeLoadout}=window.PTUEquipmentEngine;
 state.equipmentCards=normalizeCards(Array.isArray(state.equipmentCards)?state.equipmentCards:[],categoryIds,categoryIds[0]||null,
  legacyCategories(savedLoadout,slotIds));
 const loadout={...savedLoadout},waiting=migrateLegacyItems([...slotNames,...legacyItems],loadout,slotIds);
 state.equipmentLayout.customCards=customCards.map(card=>({...card,item:waiting.get(card.id)||''}));
 state.equipmentLoadout=normalizeLoadout(loadout,state.equipmentCards,slotIds,socketCategory);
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
  customCards.push({
   id,label:String(card.label||'Equipment').trim().slice(0,40)||'Equipment',
   item:'',
   x:clampEquipmentCoordinate(card.x,50),y:clampEquipmentCoordinate(card.y,50),
   side,category:card.category
  });
 });
 const bookIds=EQUIPMENT_SLOTS.map(slot=>slot.id);
 return {customCards:window.PTUEquipmentEngine.normalizeCategories(customCards,bookIds),legacyItems};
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
// Older saves didn't give a category to their cards: the socket that holds one gives it. Card id → category.
function legacyCategories(savedLoadout,slotIds){
 const categories={};
 Object.entries(savedLoadout).forEach(([slotId,cardId])=>{
  if(slotIds.includes(slotId)&&typeof cardId==='string')categories[cardId]=socketCategory(slotId);
 });
 return categories;
}
// Names that older saves wrote in a socket become gear cards, in that socket. Returns those that wait for room: socket id → name.
function migrateLegacyItems(names,loadout,slotIds){
 const waiting=new Map();
 for(const [slotId,name] of names){
  if(!name)continue;
  if(state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){waiting.set(slotId,name);continue;}
  const id=createCustomEquipmentId(),isVisible=slotIds.includes(slotId);
  state.equipmentCards.push({
   id,name:name.slice(0,60),description:'',categoryId:isVisible||slotIds.length?socketCategory(isVisible?slotId:slotIds[0]):null,bonuses:[]
  });
  if(isVisible&&!loadout[slotId])loadout[slotId]=id;
 }
 return waiting;
}

// ---------- The board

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
 renderWornEffects();
 requestAnimationFrame(renderEquipmentConnectors);
}
// A card stands on the left or on the right of the silhouette, where its icon is.
function renderEquipmentCard(card){
 const {id,category,cardPosition:{x,y},equippedGear:gear}=card,isSelected=id===selectedEquipmentSlotId;
 const status=gear?'is-equipped':heldInBothHands(id)?'is-held':'is-empty';
 const look=classNames('equipment-slot-card',`tone-${gearTone(category)}`,x<50?'on-left':'on-right',card.isCustom&&'is-custom',status,
  isSelected&&'is-selected');
 return `<article class="${look}" data-equipment-card="${id}" data-equipment-drop-slot="${id}" style="--card-x:${x}%;--card-y:${y}%">
  ${equipmentLayoutEditing?editedSocketMarkup(card):gear?equippedGearMarkup(card):emptySocketMarkup(card)}
 </article>`;
}
// What is edited is the place of the card: its gear is only named.
function editedSocketMarkup(card){
 return `<div class="socket-edit"><div class="equipment-slot-label">${equipmentCardHeading(card)}</div>${socketCategoryField(card)}
  <p>${esc(card.item||'Empty')}</p></div>`;
}
// While the layout is edited, the label can be changed, and the card moved or removed.
function equipmentCardHeading({id,label}){
 return `<label class="equipment-card-title"><span class="visually-hidden">Equipment card label</span><input type="text"
  value="${esc(label)}" maxlength="40" data-equipment-card-label="${id}" aria-label="Equipment card label"></label><button type="button"
  class="equipment-card-drag-handle" data-drag-equipment-card="${id}"
  aria-label="Move ${esc(label)} card; use arrow keys to position">⠿</button><button
  type="button" class="equipment-card-remove" data-remove-equipment-card="${id}" aria-label="Remove ${esc(label)} card">×</button>`;
}
// A socket that the player added can be one more of a category, or have its own.
function socketCategoryField({id,label,category,isCustom}){
 if(!isCustom)return '';
 const others=gearCategories().filter(other=>other.id!==id&&other.id!==category),current=gearCategories().find(other=>other.id===category);
 const book=EQUIPMENT_SLOTS.filter(slot=>![...others,current].some(other=>other.id===slot.id));
 const listed=category===id?others:[current,...others];
 const options=[...listed,...book].map(other=>optionTag(other.id,other.label,{selected:other.id===category})).join('');
 return `<label class="form-field equipment-socket-category"><span>CATEGORY</span><select data-socket-category="${id}"
  aria-label="Category of ${esc(label)}">${options}${optionTag(id,category===id?`${label} (its own)`:'New category',{selected:category===id})}
  </select></label>`;
}
// The icon, the socket, the name, and one line under them.
function socketFace({label,art,name,foot,attributes='class="socket-face"'}){
 return `<div ${attributes}><span class="deck-medal">${art}</span>
  <div class="socket-copy"><small>${esc(label.toUpperCase())}</small><strong>${esc(name)}</strong></div>${foot}</div>`;
}
// The effects of the gear, or else its text. fitGiftLabels() then keeps those that have room.
function equippedGearMarkup({id,label,equippedGear:gear}){
 const gifts=gearGifts(gear),note=ignoredGearNote(gear),text=note||gear.description||rulesText(gearItem(gear))||'No effect written.';
 const labels=`<span class="gear-labels">${gifts.map(gift=>giftLabel(gift)).join('')}<i hidden></i></span>`;
 const foot=note||!gifts.length?`<p>${esc(text)}</p>`:labels;
 return `${socketFace({label,art:gearArt(gear),name:gear.name,foot})}
  <button type="button" class="equipment-unequip" data-unequip-equipment="${id}" aria-label="Unequip ${esc(gear.name)} from ${esc(label)}"
   title="Unequip equipment">×</button>`;
}
// An item that only counts once, when another one is worn (Focus).
function ignoredGearNote(gear){
 return equipmentEffects().ignored.includes(gear.id)?`Only one ${gearItem(gear).equipped.unique} applies.`:'';
}
// The effects that don't fit in the card of a socket are only counted: the list under the board has all of them.
function fitGiftLabels(){
 for(const list of document.querySelectorAll('.socket-face>.gear-labels')){
  const labels=[...list.querySelectorAll('span')],more=list.querySelector('i'),isFull=()=>list.scrollHeight>list.clientHeight+1;
  labels.forEach(label=>{label.hidden=false;});
  more.hidden=true;
  for(let shown=labels.length-1;shown>0&&isFull();shown--){
   labels[shown].hidden=true;
   more.hidden=false;
   more.textContent=`+${labels.length-shown}`;
  }
 }
}
// The Two-Handed item in the other hand, which uses this one too.
function heldInBothHands(id){
 const otherHand={mainHand:'offHand',offHand:'mainHand'}[id],held=otherHand&&getCustomEquipment(state.equipmentLoadout[otherHand]);
 return held&&twoHandedIds().has(held.id)?held:null;
}
// An empty socket says what could go in it. A hand left empty by a Two-Handed item says what uses it.
function emptySocketMarkup({id,label,category}){
 const held=heldInBothHands(id),worn=Object.values(state.equipmentLoadout);
 const inBag=state.equipmentCards.filter(card=>card.categoryId===category&&!worn.includes(card.id)).length;
 const text=held?`Used by ${held.name}`:inBag?`${inBag} in the bag`:'Drag gear here';
 return socketFace({
  label,art:held?gearArt(held):gameIcon(gearIcon({categoryId:category})),name:held?'Both hands':'Empty',foot:`<p>${esc(text)}</p>`,
  attributes:`class="socket-face equipment-drop-hint" role="status" aria-label="Empty ${esc(label)} socket. ${esc(text)}" tabindex="-1"`
 });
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
 fitGiftLabels();
 updateEquipmentBoardHeight(cards,baseHeight);
 observeEquipmentBoard();
 $('equipmentSockets').innerHTML=cards.map(socketButton).join('');
 renderTrainerMoves();
 renderTrainerAbilities();
 renderCustomEquipmentInventory();
 updateEquipmentSummary();
}
// The height of the board before a card that the player moved makes it grow. Returns it.
function setEquipmentBoardHeights(cards){
 const {height}=equipmentBoardSize(cards,equipmentLayoutMobile);
 equipmentBoard.style.setProperty('--equipment-card-height',`${EQUIPMENT_BOARD.cardHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-base-height',`${height}px`);
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${height}px`);
 return height;
}
// The silhouette, and the controls that only the layout editor shows.
function renderEquipmentEditorControls(){
 const silhouette=chosenSilhouette();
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
 const isSelected=card.id===selectedEquipmentSlotId,verb=equipmentLayoutEditing?'Move':'Edit',tone=`tone-${gearTone(card.category)}`;
 return `<button type="button" class="${classNames('equipment-socket',tone,card.isCustom&&'is-custom',isSelected&&'is-selected')}"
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
 fitGiftLabels();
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
