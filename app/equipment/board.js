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

function visibleSlotIds(){const hidden=new Set(state.equipmentLayout?.hiddenSlots||[]),custom=state.equipmentLayout?.customCards||[];return [...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>slot.id),...custom.map(card=>card.id)];}

function clampEquipmentCoordinate(value,fallback){
 const coordinate=Number(value);
 return Number.isFinite(coordinate)?Math.max(0,Math.min(100,coordinate)):fallback;
}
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
function getEquipmentCards(){
 const layout=state.equipmentLayout,hidden=new Set(layout.hiddenSlots);
 const equipmentById=new Map(state.equipmentCards.map(item=>[item.id,item]));
 const gearForSlot=id=>equipmentById.get(state.equipmentLoadout[id])||null;
 const cards=[
  ...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>{
   const equippedGear=gearForSlot(slot.id);
   return {...slot,isCustom:false,equippedGear,item:equippedGear?.name||'',
   label:layout.labels[slot.id]||slot.label,
   x:clampEquipmentCoordinate(layout.positions[slot.id]?.x,slot.x),
   y:clampEquipmentCoordinate(layout.positions[slot.id]?.y,slot.y)
   };
  }),
  ...layout.customCards.map(card=>({...card,isCustom:true,equippedGear:gearForSlot(card.id),item:gearForSlot(card.id)?.name||''}))
 ];
 const sideCounts={left:0,right:0},sideIndexes={left:0,right:0};
 cards.forEach(card=>sideCounts[card.side]++);
 const isMobile=window.matchMedia('(max-width:620px)').matches;
 return cards.map(card=>{
  const index=sideIndexes[card.side]++,count=sideCounts[card.side],saved=layout.cardPositions[card.id];
  const fallbackY=count===1?(isMobile?25:50):isMobile?8+36*index/(count-1):15+70*index/(count-1);
  const fallbackX=isMobile?(card.side==='left'?25:75):(card.side==='left'?17.5:82.5);
  return {...card,cardPosition:{x:clampEquipmentCoordinate(saved?.x,fallbackX),y:clampEquipmentCardY(saved?.y,fallbackY)},isPositioned:!!saved};
 });
}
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
function normalizeEquipmentState(){
 const savedSlots=state.equipmentSlots&&typeof state.equipmentSlots==='object'&&!Array.isArray(state.equipmentSlots)?state.equipmentSlots:{};
 const legacySlotNames=new Map(EQUIPMENT_SLOTS.map(slot=>{
  const value=savedSlots[slot.id];
  const entry=value&&typeof value==='object'?value.name??value.item??value.label:value;
  return [slot.id,typeof entry==='string'||typeof entry==='number'?String(entry).trim():''];
 }));
 const savedLoadout=state.equipmentLoadout&&typeof state.equipmentLoadout==='object'&&!Array.isArray(state.equipmentLoadout)?state.equipmentLoadout:{};
 const savedEquipmentCards=Array.isArray(state.equipmentCards)?state.equipmentCards:[];
 const savedLayout=state.equipmentLayout&&typeof state.equipmentLayout==='object'&&!Array.isArray(state.equipmentLayout)?state.equipmentLayout:{};
 const silhouetteId=EQUIPMENT_SILHOUETTES.some(item=>item.id===savedLayout.silhouetteId)?savedLayout.silhouetteId:EQUIPMENT_SILHOUETTES[0].id;
 const savedPositions=savedLayout.positions&&typeof savedLayout.positions==='object'&&!Array.isArray(savedLayout.positions)?savedLayout.positions:{};
 const positions={};
 EQUIPMENT_SLOTS.forEach(slot=>{
  const saved=savedPositions[slot.id];
  if(saved&&typeof saved==='object'){
   const x=Number(saved.x),y=Number(saved.y);
   if(Number.isFinite(x)&&Number.isFinite(y))positions[slot.id]={x:clampEquipmentCoordinate(x,slot.x),y:clampEquipmentCoordinate(y,slot.y)};
  }
 });
 const savedLabels=savedLayout.labels&&typeof savedLayout.labels==='object'&&!Array.isArray(savedLayout.labels)?savedLayout.labels:{};
 const labels=Object.fromEntries(EQUIPMENT_SLOTS.flatMap(slot=>{
  const label=typeof savedLabels[slot.id]==='string'?savedLabels[slot.id].trim().slice(0,40):'';
  return label&&label!==slot.label?[[slot.id,label]]:[];
 }));
 const hiddenSlots=Array.isArray(savedLayout.hiddenSlots)?[...new Set(savedLayout.hiddenSlots.filter(id=>EQUIPMENT_SLOTS.some(slot=>slot.id===id)))]:[];
 const customCards=[],legacyCustomItems=new Map(),usedIds=new Set();
 let leftCustomCount=0,rightCustomCount=0;
 const savedCards=Array.isArray(savedLayout.customCards)?savedLayout.customCards:[];
 savedCards.filter(card=>card&&typeof card==='object').forEach((card,index)=>{
  const baseId=`custom-${index+1}`;
  let id=typeof card.id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(card.id)?card.id:baseId,suffix=1;
  while(usedIds.has(id)||EQUIPMENT_SLOTS.some(slot=>slot.id===id))id=`${baseId}-${suffix++}`;
  usedIds.add(id);
  const side=card.side==='left'||card.side==='right'?card.side:(leftCustomCount<=rightCustomCount?'left':'right');
  if(side==='left')leftCustomCount++;else rightCustomCount++;
  const legacyItem=String(card.item||'').trim();
  if(legacyItem)legacyCustomItems.set(id,legacyItem);
  customCards.push({
   id,label:String(card.label||'Equipment').trim().slice(0,40)||'Equipment',
   item:'',
   x:clampEquipmentCoordinate(card.x,50),y:clampEquipmentCoordinate(card.y,50),
   side,accent:EQUIPMENT_CARD_ACCENTS.includes(card.accent)?card.accent:EQUIPMENT_CARD_ACCENTS[index%EQUIPMENT_CARD_ACCENTS.length]
  });
 });
 if(!customCards.length&&hiddenSlots.length===EQUIPMENT_SLOTS.length)hiddenSlots.pop();
 const savedCardPositions=savedLayout.cardPositions&&typeof savedLayout.cardPositions==='object'&&!Array.isArray(savedLayout.cardPositions)?savedLayout.cardPositions:{};
 const validCardIds=new Set([...EQUIPMENT_SLOTS.map(slot=>slot.id),...customCards.map(card=>card.id)]);
 const cardPositions={};
 validCardIds.forEach(id=>{
  const saved=savedCardPositions[id];
  if(saved&&typeof saved==='object'){
   const x=Number(saved.x),y=Number(saved.y);
   if(Number.isFinite(x)&&Number.isFinite(y))cardPositions[id]={x:clampEquipmentCoordinate(x,50),y:clampEquipmentCardY(y,50)};
  }
 });
 state.equipmentLayout={positions,customCards,labels,hiddenSlots,cardPositions,silhouetteId};
 const categoryIds=[
  ...EQUIPMENT_SLOTS.filter(slot=>!hiddenSlots.includes(slot.id)).map(slot=>slot.id),
  ...customCards.map(card=>card.id)
 ];
 const validCategoryIds=new Set(categoryIds),fallbackCategoryId=categoryIds[0]||null,legacyCategories={};
 Object.entries(savedLoadout).forEach(([slotId,cardId])=>{
  if(validCategoryIds.has(slotId)&&typeof cardId==='string')legacyCategories[cardId]=slotId;
 });
 state.equipmentCards=window.PTUEquipmentEngine.normalizeCards(savedEquipmentCards,categoryIds,fallbackCategoryId,legacyCategories);
 const migratedLoadout={...savedLoadout},pendingLegacySlotItems={},pendingLegacyCustomItems=new Map();
 const legacySocketItems=[
  ...legacySlotNames,
  ...legacyCustomItems
 ];
 legacySocketItems.forEach(([slotId,name])=>{
  if(!name)return;
  if(state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){
   if(EQUIPMENT_SLOTS.some(slot=>slot.id===slotId))pendingLegacySlotItems[slotId]=name;
   else pendingLegacyCustomItems.set(slotId,name);
   return;
  }
  const id=createCustomEquipmentId();
  const categoryId=validCategoryIds.has(slotId)?slotId:fallbackCategoryId;
  state.equipmentCards.push({
   id,name:name.slice(0,60),description:'',categoryId,bonuses:[]
  });
  if(categoryId===slotId&&!migratedLoadout[slotId])migratedLoadout[slotId]=id;
 });
 state.equipmentLayout.customCards=state.equipmentLayout.customCards.map(card=>({
  ...card,item:pendingLegacyCustomItems.get(card.id)||''
 }));
 state.equipmentLoadout=window.PTUEquipmentEngine.normalizeLoadout(
  migratedLoadout,
  state.equipmentCards,
  categoryIds
 );
 state.equipmentSlots=Object.fromEntries(EQUIPMENT_SLOTS.map(slot=>[slot.id,pendingLegacySlotItems[slot.id]||'']));
 state.trainerMoves=Array.isArray(state.trainerMoves)?state.trainerMoves.filter(move=>move&&typeof move==='object').map(move=>({name:String(move.name||''),details:String(move.details||'')})):[];
 state.equipmentInventory=Array.isArray(state.equipmentInventory)?state.equipmentInventory.filter(item=>item&&typeof item==='object').map(item=>({
  name:String(item.name||''),category:INVENTORY_CATEGORIES.some(category=>category.id===item.category)?item.category:INVENTORY_CATEGORIES[0].id,
  quantity:Math.max(0,Math.min(999,Math.floor(Number(item.quantity)||0)))
 })):[];
 return Object.keys(pendingLegacySlotItems).length+pendingLegacyCustomItems.size;
}
function updateEquipmentSummary(){
 const visibleSlots=getEquipmentCards();
 const equipped=visibleSlots.filter(slot=>!!state.equipmentLoadout[slot.id]).length;
 $('equipmentSlotCount').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentSlotSummary').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentCustomCount').textContent=`${state.equipmentLayout.customCards.length} CUSTOM`;
 $('equipmentCustomCount').hidden=state.equipmentLayout.customCards.length===0;
 getEquipmentCards().forEach(card=>{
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
function renderEquipmentConnectors(){
 const svg=$('equipmentConnectors');
 if(!svg)return;
 const bounds=svg.getBoundingClientRect();
 if(!bounds.width||!bounds.height)return;
 const svgNS='http://www.w3.org/2000/svg';
 svg.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
 svg.replaceChildren();
 const makeSvgElement=(name,attributes)=>{
  const element=document.createElementNS(svgNS,name);
  Object.entries(attributes).forEach(([key,value])=>element.setAttribute(key,String(value)));
  return element;
 };
 svg.append(makeSvgElement('defs',{}));
 getEquipmentCards().forEach(slot=>{
  const card=document.querySelector(`[data-equipment-card="${slot.id}"]`);
  const node=document.querySelector(`[data-equipment-socket="${slot.id}"]`);
  if(!card||!node)return;
  const cardBounds=card.getBoundingClientRect(),nodeBounds=node.getBoundingClientRect();
  const nodeCenterX=nodeBounds.left+nodeBounds.width/2,nodeCenterY=nodeBounds.top+nodeBounds.height/2;
  const cardX=cardBounds.left+cardBounds.width/2,cardY=cardBounds.top+cardBounds.height/2;
  let startX=cardX,startY=cardY;
  const cardToNodeX=nodeCenterX-cardX,cardToNodeY=nodeCenterY-cardY;
  const linkEdge=Math.abs(cardToNodeX)>=Math.abs(cardToNodeY)?cardToNodeX>=0?'right':'left':cardToNodeY>=0?'bottom':'top';
  const nodeToCardX=cardX-nodeCenterX,nodeToCardY=cardY-nodeCenterY;
  const nodeSide=Math.abs(nodeToCardX)>=Math.abs(nodeToCardY)?nodeToCardX>=0?'right':'left':nodeToCardY>=0?'bottom':'top';
  card.dataset.linkEdge=linkEdge;
  if(linkEdge==='right')startX=cardBounds.right;
  else if(linkEdge==='left')startX=cardBounds.left;
  else if(linkEdge==='bottom')startY=cardBounds.bottom;
  else startY=cardBounds.top;
  startX-=bounds.left;startY-=bounds.top;
  const nodeRadius=Math.min(nodeBounds.width,nodeBounds.height)/2;
  let endX=nodeCenterX,endY=nodeCenterY;
  if(nodeSide==='right')endX+=nodeRadius;
  else if(nodeSide==='left')endX-=nodeRadius;
  else if(nodeSide==='bottom')endY+=nodeRadius;
  else endY-=nodeRadius;
  endX-=bounds.left;endY-=bounds.top;
  const deltaX=endX-startX,deltaY=endY-startY;
  const controlDistance=Math.max(18,Math.hypot(deltaX,deltaY)*.42);
  const cardDirection={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]}[linkEdge];
  const nodeDirection={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]}[nodeSide];
  const control1X=startX+cardDirection[0]*controlDistance,control1Y=startY+cardDirection[1]*controlDistance;
  const control2X=endX+nodeDirection[0]*controlDistance,control2Y=endY+nodeDirection[1]*controlDistance;
  const path=`M ${startX} ${startY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${endX} ${endY}`;
  const gradientId=`equipment-link-${slot.id}`;
  const isEquipped=!!String(slot.item||'').trim();
  const isSelected=slot.id===selectedEquipmentSlotId;
  const isActive=isSelected;
  const activeColor='#83e8df';
  const gradient=makeSvgElement('linearGradient',{id:gradientId,gradientUnits:'userSpaceOnUse',x1:startX,y1:startY,x2:endX,y2:endY});
  gradient.append(
   makeSvgElement('stop',{offset:'0%','stop-color':isActive?activeColor:slot.accent}),
   makeSvgElement('stop',{offset:'64%','stop-color':isActive?activeColor:'#edc995'}),
   makeSvgElement('stop',{offset:'100%','stop-color':isActive?activeColor:'#f0c382'})
  );
  svg.querySelector('defs').append(gradient);
  const group=makeSvgElement('g',{class:'equipment-connector','data-equipment-link':slot.id});
  group.classList.toggle('is-equipped',isEquipped);
  group.classList.toggle('is-selected',isSelected);
  group.append(
   makeSvgElement('path',{class:'equipment-connector-halo',d:path,stroke:`url(#${gradientId})`}),
   makeSvgElement('path',{class:'equipment-connector-line',d:path,stroke:`url(#${gradientId})`})
  );
  svg.append(group);
 });
}

function renderEquipmentCard(card){
 const classes=`equipment-slot-card${card.isCustom?' is-custom':''}${card.isPositioned?' is-positioned':''}${String(card.item||'').trim()?' is-equipped':''}${card.id===selectedEquipmentSlotId?' is-selected':''}`;
 const heading=equipmentLayoutEditing
  ?`<label class="equipment-card-title"><span class="visually-hidden">Equipment card label</span><input type="text" value="${esc(card.label)}" maxlength="40" data-equipment-card-label="${card.id}" aria-label="Equipment card label"></label><button type="button" class="equipment-card-drag-handle" data-drag-equipment-card="${card.id}" aria-label="Move ${esc(card.label)} card; use arrow keys to position">⠿</button><button type="button" class="equipment-card-remove" data-remove-equipment-card="${card.id}" aria-label="Remove ${esc(card.label)} card">×</button>`
  :`<span>[${esc(card.label.toUpperCase())}]</span>`;
 const labels=card.equippedGear?gearLabels(card.equippedGear):[],ignored=card.equippedGear&&equipmentEffects().ignored.includes(card.equippedGear.id);
 const otherHand={mainHand:'offHand',offHand:'mainHand'}[card.id],held=otherHand&&getCustomEquipment(state.equipmentLoadout[otherHand]),bothHands=held&&twoHandedIds().has(held.id);
 const equippedGearMarkup=card.equippedGear?`<div class="equipment-equipped-gear">
  <strong>${esc(card.equippedGear.name)}</strong>
  ${card.equippedGear.description?`<p>${esc(card.equippedGear.description)}</p>`:''}
  ${labels.length?`<div class="equipment-equipped-bonuses">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`:''}
  ${ignored?`<p>Only one ${esc(gearItem(card.equippedGear).equipped.unique)} applies.</p>`:''}
  <button type="button" class="equipment-unequip" data-unequip-equipment="${card.id}" aria-label="Unequip ${esc(card.equippedGear.name)} from ${esc(card.label)}" title="Unequip equipment">×</button>
 </div>`:`<div class="equipment-drop-hint" role="status" aria-label="Empty ${esc(card.label)} socket. Drag and drop equipment here." tabindex="-1">
  <strong>${bothHands?'BOTH HANDS':'EMPTY SOCKET'}</strong>
  <span>${bothHands?`Used by ${esc(held.name)}`:'Drag and drop gear here'}</span>
 </div>`;
 return `<article class="${classes}" data-equipment-card="${card.id}" data-equipment-drop-slot="${card.id}" style="--slot-accent:${card.accent};--card-x:${card.cardPosition.x}%;--card-y:${card.cardPosition.y}%">
  <div class="equipment-slot-label">${heading}</div>
  ${equippedGearMarkup}
 </article>`;
}
// A card never covers the header and, outside the layout editor, one that grew pushes down those under it.
function updateEquipmentBoardHeight(cards,baseHeight){
 const gap=8,boardWidth=equipmentBoard.clientWidth,placed=[];
 cards.map(card=>({card,element:document.querySelector(`[data-equipment-card="${card.id}"]`)})).filter(({element})=>element).sort((a,b)=>a.card.cardPosition.y-b.card.cardPosition.y).forEach(({card,element})=>{
  const {width,height}=element.getBoundingClientRect(),x=card.cardPosition.x/100*boardWidth;
  let y=Math.max(card.cardPosition.y/100*baseHeight,height/2+gap);
  if(!equipmentLayoutEditing)placed.filter(other=>Math.abs(other.x-x)<(other.width+width)/2-1).forEach(other=>{y=Math.max(y,other.bottom+gap+height/2);});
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
 const maxSideCount=Math.max(cards.filter(card=>card.side==='left').length,cards.filter(card=>card.side==='right').length);
 const desktopHeight=Math.max(360,110+maxSideCount*82),mobileHeight=Math.max(720,360+maxSideCount*130);
 const baseHeight=equipmentLayoutMobile?mobileHeight:desktopHeight;
 equipmentBoard.style.setProperty('--equipment-board-desktop-height',`${desktopHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-mobile-height',`${mobileHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-base-height',`${baseHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${baseHeight}px`);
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
 silhouetteChoices.innerHTML=EQUIPMENT_SILHOUETTES.map((item,index)=>`<button type="button" class="equipment-silhouette-choice" data-select-equipment-silhouette="${item.id}" aria-pressed="${item.id===silhouette.id}" aria-label="Use ${esc(item.label)}"><img src="${item.src}" alt=""><span>${index===0?'A':'B'}</span></button>`).join('');
 $('addEquipmentCard').hidden=!equipmentLayoutEditing;
 $('restoreEquipmentSlots').hidden=!equipmentLayoutEditing||state.equipmentLayout.hiddenSlots.length===0;
 $('equipmentEditorHint').hidden=!equipmentLayoutEditing;
 $('equipmentLeftSlots').innerHTML=cards.filter(card=>card.side==='left').map(renderEquipmentCard).join('');
 $('equipmentRightSlots').innerHTML=cards.filter(card=>card.side==='right').map(renderEquipmentCard).join('');
 updateEquipmentBoardHeight(cards,baseHeight);
 $('equipmentSockets').innerHTML=cards.map(card=>`<button type="button" class="equipment-socket${card.isCustom?' is-custom':''}${card.id===selectedEquipmentSlotId?' is-selected':''}" style="--socket-x:${card.x}%;--socket-y:${card.y}%" data-equipment-socket="${card.id}" data-focus-equipment-slot="${card.id}" aria-pressed="${card.id===selectedEquipmentSlotId}" aria-label="${equipmentLayoutEditing?'Move':'Edit'} ${esc(card.label)} equipment node" title="${esc(card.label)}${equipmentLayoutEditing?' · drag to reposition':''}"></button>`).join('');
 renderTrainerMoves();
 renderTrainerAbilities();
 renderCustomEquipmentInventory();
 updateEquipmentSummary();
}

const equipmentBoard=document.querySelector('.equipment-board');
let equipmentLayoutMobile=window.matchMedia('(max-width:620px)').matches;
if(typeof ResizeObserver==='function'){
 const equipmentResizeObserver=new ResizeObserver(()=>{
  const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
  if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
  requestAnimationFrame(renderEquipmentConnectors);
 });
 equipmentResizeObserver.observe(equipmentBoard);
}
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
