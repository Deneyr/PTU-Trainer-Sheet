// The gear cards of the Trainer, what they give once equipped, and how they are dragged to a socket.

// ---------- What the gear gives

// Item of the books linked to a gear card, if any. A name alone never links a card.
function gearItem(card){return card?.itemId?listElement('item',{id:card.itemId}):undefined;}
// The cards in a visible socket: [{slotId, category, card, item}].
function equippedGear(){
 const cardIn=slotId=>state.equipmentCards.find(({id})=>id===state.equipmentLoadout[slotId]);
 return visibleSlotIds().map(slotId=>({slotId,card:cardIn(slotId)})).filter(({card})=>card)
  .map(({slotId,card})=>({slotId,category:socketCategory(slotId),card,item:gearItem(card)}));
}
// A render reads it hundreds of times: it is worked out again only when the cards worn or the rules version change. Its result is
// shared: never change it. The picture of a card is long, and changes nothing.
function equipmentEffects(){
 const worn=equippedGear(),rules=window.PTU_CATALOG,key=JSON.stringify(worn.map(({card:{image,...card}})=>card)),last=equipmentEffects.last;
 if(last?.key===key&&last.rules===rules)return last.effects;
 const effects=window.PTUEquipmentEngine.equipmentEffects(worn,id=>listElement('capability',{id})?.value);
 equipmentEffects.last={key,rules,effects};
 return effects;
}
// The Stat increases the player wrote on the cards, with those of the linked items and of the Features that the gear gives.
function equipmentStatBonuses(){
 const own=window.PTUEquipmentEngine.calculateBonuses(state.equipmentCards,state.equipmentLoadout,visibleSlotIds());
 const {stats}=equipmentEffects(),features=gearFeatureStats();
 return Object.fromEntries(STAT_NAMES.map(name=>[name,own[name]+stats[name]+features[name]]));
}

function createCustomEquipmentId(){
 let id;
 do{id=`gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
 while(state.equipmentCards.some(card=>card.id===id));
 return id;
}
function getCustomEquipment(id){
 return state.equipmentCards.find(card=>card.id===id)||null;
}
const GIFT_GROUPS={skill:'SKILLS',edge:'EDGES',feature:'FEATURES',ability:'ABILITIES',move:'MOVES',capability:'CAPABILITIES'};
/* What a card gives, sorted by group: [{group, text, kind, element}]. First what the player wrote, then its book item and its Weapon.
 * kind and element: those of an element whose rules can be read. An Edge opens in the same window as a Feature. */
function gearGifts(card){
 const {effectLabels,itemElements}=window.PTUEquipmentEngine,item=gearItem(card),weapon=card.weapon;
 const gifts=[
  ...card.bonuses.map(({stat,value})=>({group:'STATS',text:`+${value} ${stat}`})),...(card.gives||[]).map(elementGift),
  ...effectLabels(card,item),...itemElements(card,item).map(elementGift)
 ];
 if(weapon)gifts.push({group:'ATTACKS',text:`${weapon.type}${weapon.arcane?' Arcane':''} Weapon`});
 return sortGifts(gifts);
}
function sortGifts(gifts){
 const groups=['STATS','SKILLS','DEFENSE','CAPABILITIES','EDGES','FEATURES','ABILITIES','MOVES','ATTACKS'];
 return groups.flatMap(group=>gifts.filter(gift=>gift.group===group));
}
function giftLabel({group,text},look=''){return `<span class="${classNames(group==='STATS'&&'is-stat',look)}">${esc(text)}</span>`;}
/* Everything that the gear worn gives, under the board. Each effect has the colour of its socket, and those of the selected socket stand
 * out from the others. */
function renderWornEffects(){
 const worn=equippedGear(),effects=worn.flatMap(({slotId,category,card})=>gearGifts(card).map(gift=>({...gift,slotId,category})));
 const selected=effects.some(({slotId})=>slotId===selectedEquipmentSlotId)&&worn.find(({slotId})=>slotId===selectedEquipmentSlotId);
 const label=gift=>giftLabel(gift,classNames(`tone-${gearTone(gift.category)}`,selected&&(gift.slotId===selected.slotId?'is-lit':'is-dim')));
 const count=`${effects.length} EFFECT${effects.length===1?'':'S'}`;
 $('wornEffects').hidden=!effects.length;
 $('wornEffects').innerHTML=`<div class="worn-effects-head"><strong>WHILE WORN</strong><span>${selected?esc(selected.card.name):count}</span></div>
  <div class="gear-labels">${sortGifts(effects).map(label).join('')}</div>`;
}
// An element that only another rules version has keeps its name, and gives nothing.
function elementGift({kind,id,name,value,terrains,options}){
 const group=GIFT_GROUPS[kind];
 if(kind==='skill')return {group,text:window.PTUEquipmentEngine.ranksText(name,value)};
 const element=listElement(kind,{id});
 if(!element)return {group,text:`${name||id} (not in these rules)`};
 const type=Object.keys(GEAR_ENTRY_KINDS).find(key=>GEAR_ENTRY_KINDS[key]===kind),chosen=type&&chosenOptionsText(type,element,options);
 if(type)return {group,kind:'feature',element,text:element.name+(chosen?` (${chosen})`:'')};
 return {group,kind,element,text:`${element.value?`+${value||0} `:''}${capabilityLabel(element,terrains)}`};
}
// A line for each group: its name, then what the card gives, with a link to the rules of each element.
function gearGiftLines(gifts){
 const content=({text,kind,element})=>!element?esc(text):`<button type="button" class="feature-rules-link" data-${kind}-rules="${esc(element.id)}"
  aria-label="Read the rules of ${esc(element.name)}">${esc(text)}</button>`;
 const line=group=>`<dt>${group}</dt><dd>${gifts.filter(gift=>gift.group===group).map(content).join(', ')}</dd>`;
 return `<dl class="custom-equipment-gifts">${[...new Set(gifts.map(({group})=>group))].map(line).join('')}</dl>`;
}
// The link to the rules of the item, named when the card has another name.
function gearRulesMarkup(card){
 const item=gearItem(card);
 if(!item)return '';
 const name=card.itemVariant?`${item.name} (${card.itemVariant})`:item.name;
 const link=`<button type="button" class="feature-rules-link" data-item-rules="${esc(name)}"
  aria-label="Read the rules of ${esc(item.name)}">Full rules</button>`;
 return `<span class="equipment-card-rules">${sameName(card.name,item.name)?'':`${esc(name)} · `}${link}</span>`;
}

function twoHandedIds(){
 return new Set(state.equipmentCards.filter(card=>window.PTUEquipmentEngine.isTwoHanded(card,gearItem(card))).map(card=>card.id));
}
function refreshEquipmentEffects(){
 renderEquipment();
 refreshPrerequisiteViews();
 save();
}
// A card only goes to the sockets of its category.
function equipCustomEquipment(cardId,slotId){
 const card=getCustomEquipment(cardId);
 const slot=getEquipmentCards().find(item=>item.id===slotId);
 if(!card||!card.name.trim()||!slot||card.categoryId!==slot.category)return false;
 state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,slotId,cardId,twoHandedIds());
 setSelectedEquipmentSlot(slotId);
 refreshEquipmentEffects();
 return true;
}

// ---------- How a card looks

// The icon the player chose, or else that of the item, of its kind of Weapon or of its category.
function gearIcon({icon,itemId,weapon,categoryId}){
 if(window.PTU_ICONS.drawings[icon])return icon;
 return iconName('gear',itemId)||iconName('weapons',weapon?.type)||iconName('gearCategories',categoryId)||iconName('gearCategories','Own');
}
// The picture of the player or of the item, over the icon, which shows when it can't be loaded.
function gearArt(card){
 const {pictureUrl}=window.PTUItemEngine,url=card.image||(!card.icon&&pictureUrl(rulesCatalog.sprites,card.itemId));
 const look=classNames('gear-picture',card.image&&'is-own'),attributes='alt="" decoding="sync" draggable="false" referrerpolicy="no-referrer"';
 return (url&&!missingPictures.has(url)?`<img class="${look}" src="${esc(url)}" ${attributes}>`:'')+gameIcon(gearIcon(card));
}

// ---------- The list of the cards: a deck (app/build-deck.js), with a tab for each category

// The colours of the categories of the book: none is orange, the colour of what is worn. Those of the player share one.
const GEAR_TONES={head:'training',body:'pokemon',mainHand:'combat',offHand:'other',feet:'gear',accessory:'accessory'};
function gearTone(categoryId){return GEAR_TONES[categoryId]||'own';}
// How many effects a folded card shows.
const GEAR_LABELS=4;

function renderCustomEquipmentInventory(){
 const list=$('customEquipmentList');
 if(!list)return;
 const createButton=document.querySelector('[data-add-custom-equipment]');
 if(createButton)createButton.disabled=state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS;
 const view=DECK_VIEWS.gear,own=gearCategories().map(({id,label})=>{
  const entries=state.equipmentCards.filter(card=>card.categoryId===id);
  return {category:id,label:label.toUpperCase(),tone:gearTone(id),icon:gearIcon({categoryId:id}),entries};
 });
 const tabs=[{category:'All',label:'ALL',tone:'all',icon:iconName('gearCategories','All'),entries:own.flatMap(({entries})=>entries)},...own];
 // The category of a socket that was removed.
 if(!tabs.some(({category})=>category===view.category))view.category='All';
 const shown=tabs.find(({category})=>category===view.category);
 $('gearTabs').innerHTML=deckTabs('gear',tabs,'ITEM');
 list.innerHTML=deckCards(wornFirst(shown.entries.filter(matchesGearSearch)).map(renderCustomEquipmentCard))||noGear(shown);
}
function noGear({category,label}){
 if(DECK_VIEWS.gear.search.trim())return deckEmpty('NONE OF YOUR ITEMS MATCHES','The search looks in their names and in what they give.');
 return deckEmpty(`NO ${category==='All'?'EQUIPMENT':label} YET`,'Add an item, then drag it onto its socket or press EQUIP.');
}
// In each category, what is worn comes first.
function wornFirst(cards){
 const isWorn=card=>Object.values(state.equipmentLoadout).includes(card.id),order=[...new Set(cards.map(({categoryId})=>categoryId))];
 return order.flatMap(id=>cards.filter(({categoryId})=>categoryId===id).sort((a,b)=>isWorn(b)-isWorn(a)));
}
function matchesGearSearch(card){
 const search=DECK_VIEWS.gear.search.trim().toLowerCase();
 return !search||[card.name,card.description,gearItem(card)?.name,...gearGifts(card).map(({text})=>text)].join(' ').toLowerCase().includes(search);
}
// A card that has a name can be equipped, or dragged onto a socket of its category.
function renderCustomEquipmentCard(card){
 const category=gearCategories().find(({id})=>id===card.categoryId),slot=category?.sockets.find(({id})=>state.equipmentLoadout[id]===card.id);
 const gifts=gearGifts(card),{weapon}=card,item=gearItem(card),name=card.name.trim()||'Unnamed equipment';
 const text=card.description||rulesText(item)||'No effect written.';
 return deckCard({
  type:'gear',address:card.id,key:card.id,tone:gearTone(card.categoryId),art:gearArt(card),name,status:slot?'worn':'stored',
  kicker:dotted(category?.label.toUpperCase(),weapon&&`${weapon.type}${weapon.arcane?' Arcane':''} Weapon`.toUpperCase()),
  line:gearLabels(gifts)||`<span class="deck-line">${esc(text)}</span>`,
  aside:gearCardActions(card,slot,category),drag:card.name.trim()&&`data-drag-custom-equipment="${card.id}"`,
  details:()=>gearDetails(card,gifts,item)
 });
}
// The first effects, each on a label. The kind of a Weapon is already above the name.
function gearLabels(gifts){
 const shown=gifts.filter(({group})=>group!=='ATTACKS'),more=shown.length-GEAR_LABELS;
 const labels=shown.slice(0,GEAR_LABELS).map(gift=>giftLabel(gift)).join('');
 return shown.length?`<span class="gear-labels">${labels}${more>0?`<i>+${more} MORE</i>`:''}</span>`:'';
}
function gearDetails(card,gifts,item){
 const text=content=>content?`<p class="deck-text">${esc(content)}</p>`:'';
 return `${text(card.description)}${gifts.length?gearGiftLines(gifts):''}${text(rulesText(item))}${gearRulesMarkup(card)}
  ${card.description||gifts.length||item?'':text('No effect written.')}
  <div class="deck-actions">
   <button type="button" data-edit-custom-equipment="${card.id}">EDIT</button>
   <button type="button" class="deck-remove" data-remove-custom-equipment="${card.id}">DELETE</button>
  </div>`;
}
// Always in sight: where the card is, and the button that equips it without dragging it. The socket is named when it isn't the first one
// of its category.
function gearCardActions(card,slot,category){
 const place=slot?dotted('EQUIPPED',slot.label!==category.label&&slot.label.toUpperCase()):'IN BAG';
 const action=slot?`data-unequip-equipment="${slot.id}"`:`data-equip-custom-equipment="${card.id}"`,verb=slot?'Unequip':'Equip';
 const button=card.name.trim()?`<button type="button" ${action} data-focus-key="gear-wear-${card.id}"
  aria-label="${verb} ${esc(card.name)}">${verb.toUpperCase()}</button>`:'';
 return `<div class="gear-side"><span class="gear-place">${esc(place)}</span>${button}</div>`;
}

// ---------- Dragging a card to its socket

const customEquipmentList=$('customEquipmentList');
let activeCustomEquipmentDragId=null;
// What the pointer pressed: a drag that starts on a button or a field is not a drag of the card.
let customEquipmentDragSource=null;
customEquipmentList.addEventListener('pointerdown',event=>{
 customEquipmentDragSource=event.target instanceof Element?event.target:null;
});
customEquipmentList.addEventListener('pointerup',()=>{customEquipmentDragSource=null;});
customEquipmentList.addEventListener('pointercancel',()=>{customEquipmentDragSource=null;});
customEquipmentList.addEventListener('dragstart',event=>{
 const card=event.target.closest('[data-drag-custom-equipment]');
 const startedOnControl=customEquipmentDragSource?.closest('button,input,textarea,select,a,[contenteditable="true"]');
 customEquipmentDragSource=null;
 if(!card||startedOnControl){event.preventDefault();return;}
 const item=getCustomEquipment(card.dataset.dragCustomEquipment);
 if(!item?.name.trim()){event.preventDefault();return;}
 activeCustomEquipmentDragId=item.id;
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',item.id);
 card.classList.add('is-dragging');
});
customEquipmentList.addEventListener('dragend',()=>{
 activeCustomEquipmentDragId=null;
 customEquipmentDragSource=null;
 customEquipmentList.querySelectorAll('.is-dragging').forEach(card=>card.classList.remove('is-dragging'));
 equipmentBoard.querySelectorAll('.is-drop-target').forEach(card=>card.classList.remove('is-drop-target'));
});
// The socket under the dragged card, when it is one of its category.
function dropSocket(event){
 const target=event.target.closest('[data-equipment-drop-slot]'),item=getCustomEquipment(activeCustomEquipmentDragId);
 return item&&target&&item.categoryId===socketCategory(target.dataset.equipmentDropSlot)?target:null;
}
equipmentBoard.addEventListener('dragover',event=>{
 const target=dropSocket(event);
 if(!target)return;
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
 target.classList.add('is-drop-target');
});
equipmentBoard.addEventListener('dragleave',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 if(target&&!target.contains(event.relatedTarget))target.classList.remove('is-drop-target');
});
equipmentBoard.addEventListener('drop',event=>{
 const target=dropSocket(event);
 if(!target)return;
 event.preventDefault();
 target.classList.remove('is-drop-target');
 equipCustomEquipment(activeCustomEquipmentDragId,target.dataset.equipmentDropSlot);
});

// ---------- What the buttons of the cards do

const focusGearCard=(id,options)=>document.querySelector(`[data-focus-key="gear-wear-${id}"]`)?.focus(options);
function unequipSlot(slotId){
 const cardId=state.equipmentLoadout[slotId];
 if(!cardId)return;
 state.equipmentLoadout[slotId]=null;
 setSelectedEquipmentSlot(null);
 refreshEquipmentEffects();
 focusGearCard(cardId);
}
function equipGearCard(id){
 const card=getCustomEquipment(id);
 const sockets=getEquipmentCards().filter(({category})=>category===card?.categoryId),free=sockets.find(slot=>!state.equipmentLoadout[slot.id]);
 // Once every socket of its category is taken, it replaces the gear of the first one.
 if(sockets.length&&equipCustomEquipment(id,(free||sockets[0]).id))focusGearCard(id,{preventScroll:true});
}
function removeGearCard(id){
 state.equipmentCards=state.equipmentCards.filter(card=>card.id!==id);
 for(const [slotId,cardId] of Object.entries(state.equipmentLoadout))if(cardId===id)state.equipmentLoadout[slotId]=null;
 refreshEquipmentEffects();
}
onAction('click',{
 addCustomEquipment:()=>openEquipmentEditor(),
 editCustomEquipment:id=>openEquipmentEditor(id),
 equipCustomEquipment:equipGearCard,
 unequipEquipment:unequipSlot,
 removeCustomEquipment:removeGearCard
});
