// The gear cards of the Trainer, what they give once equipped, and how they are dragged to a socket.

// ---------- What the gear gives

// Item of the books linked to a gear card, if any. A name alone never links a card.
function gearItem(card){return card?.itemId?listElement('item',{id:card.itemId}):undefined;}
// The cards in a visible socket: [{slotId, card, item}].
function equippedGear(){
 return visibleSlotIds().map(slotId=>({slotId,card:state.equipmentCards.find(card=>card.id===state.equipmentLoadout[slotId])}))
  .filter(entry=>entry.card).map(entry=>({...entry,item:gearItem(entry.card)}));
}
function equipmentEffects(){return window.PTUEquipmentEngine.equipmentEffects(equippedGear());}
// The Stat increases the player wrote on the cards, with those of the linked items.
function equipmentStatBonuses(){
 const own=window.PTUEquipmentEngine.calculateBonuses(state.equipmentCards,state.equipmentLoadout,visibleSlotIds()),effects=equipmentEffects();
 return Object.fromEntries(STAT_NAMES.map(name=>[name,own[name]+effects.stats[name]]));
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
// Labels of what a card gives: its own Stat increases, then what its book item gives, and its Weapon.
function gearLabels(card){
 const item=gearItem(card),weapon=card.weapon&&`${card.weapon.type}${card.weapon.arcane?' Arcane':''} Weapon`;
 const capabilities=(item?.equipped?.capabilities||[]).map(({capability,terrains})=>
  capabilityLabel(listElement('capability',{id:capability}),terrains));
 const bonuses=card.bonuses.map(bonus=>`+${bonus.value} ${bonus.stat}`);
 return [...bonuses,...window.PTUEquipmentEngine.effectLabels(card,item),...capabilities,weapon].filter(Boolean);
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
// A card only goes to the socket of its category.
function equipCustomEquipment(cardId,slotId){
 const card=getCustomEquipment(cardId);
 const slot=getEquipmentCards().find(item=>item.id===slotId);
 if(!card||!card.name.trim()||!slot||card.categoryId!==slotId)return false;
 state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,slotId,cardId,twoHandedIds());
 setSelectedEquipmentSlot(slotId);
 refreshEquipmentEffects();
 return true;
}

// ---------- The list of the cards, by category

function emptyGearList(title,text){
 return `<div class="custom-equipment-empty"><span aria-hidden="true">✦</span><div><strong>${title}</strong><small>${text}</small></div></div>`;
}
function renderCustomEquipmentInventory(){
 const list=$('customEquipmentList');
 if(!list)return;
 const createButton=document.querySelector('[data-add-custom-equipment]');
 if(createButton)createButton.disabled=state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS;
 const categories=getEquipmentCards();
 if(!categories.length){
  list.innerHTML=emptyGearList('NO EQUIPMENT SOCKETS','Add or restore a socket before creating categorized equipment.');
  return;
 }
 const section=category=>{
  const cards=state.equipmentCards.filter(card=>card.categoryId===category.id),count=`${cards.length} ${cards.length===1?'CARD':'CARDS'}`;
  return !cards.length?'':`<section class="custom-equipment-category" data-equipment-category="${category.id}">
   <header class="custom-equipment-category-head"><span class="custom-equipment-category-icon"
    aria-hidden="true">✦</span><h3>${esc(category.label)}</h3><span>${count}</span></header>
   <div class="custom-equipment-category-cards">${cards.map(card=>renderCustomEquipmentCard(card,categories)).join('')}</div>
  </section>`;
 };
 list.innerHTML=categories.map(section).join('')||emptyGearList('NO EQUIPMENT YET','Add a card, then drag it onto its socket or press EQUIP.');
}
// A card that has a name can be dragged onto its socket.
function renderCustomEquipmentCard(card,categories){
 const category=categories.find(slot=>slot.id===card.categoryId);
 const equippedSlot=categories.find(slot=>state.equipmentLoadout[slot.id]===card.id);
 const canEquip=!!card.name.trim();
 const labels=gearLabels(card),bonusContent=labels.length
  ?`<div class="custom-equipment-bonuses">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`
  :'<span class="custom-equipment-no-bonuses">NO STAT INCREASES</span>';
 const place=equippedSlot?`EQUIPPED · ${esc(equippedSlot.label.toUpperCase())}`:'NOT EQUIPPED';
 return `<article class="${classNames('custom-equipment-card',equippedSlot&&'is-equipped')}" data-custom-equipment-card="${card.id}"
  data-drag-custom-equipment="${card.id}" draggable="${canEquip}" tabindex="${canEquip?'0':'-1'}"
  aria-label="Drag ${esc(card.name||'equipment')} onto its ${esc(category?.label||'equipment')} socket">
  <header class="custom-equipment-card-head">
   <span class="custom-equipment-emblem" aria-hidden="true">✦</span>
   <h4>${esc(card.name||'Unnamed equipment')}</h4>
   <button class="inventory-remove" type="button" data-remove-custom-equipment="${card.id}"
    aria-label="Delete ${esc(card.name||'equipment')}">×</button>
  </header>
  ${card.description?`<p class="custom-equipment-description">${esc(card.description)}</p>`:''}
  ${gearRulesMarkup(card)}
  <footer class="custom-equipment-card-foot">
   ${bonusContent}
   <span class="${classNames('custom-equipment-location',equippedSlot&&'is-equipped')}">${place}</span>
   <span class="custom-equipment-actions">${gearCardActions(card,equippedSlot,canEquip)}</span>
  </footer>
 </article>`;
}
// The card is equipped or unequipped without dragging it.
function gearCardActions(card,equippedSlot,canEquip){
 const action=(data,label,text)=>
  `<button type="button" class="custom-equipment-edit" ${data} aria-label="${label} ${esc(card.name)}">${text}</button>`;
 const wear=equippedSlot?action(`data-unequip-equipment="${equippedSlot.id}"`,'Unequip','UNEQUIP')
  :canEquip?action(`data-equip-custom-equipment="${card.id}"`,'Equip','EQUIP'):'';
 return `${wear}<button type="button" class="custom-equipment-edit" data-edit-custom-equipment="${card.id}">EDIT</button>`;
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
// The socket under the dragged card, when it is the one of its category.
function dropSocket(event){
 const target=event.target.closest('[data-equipment-drop-slot]'),item=getCustomEquipment(activeCustomEquipmentDragId);
 return item&&target&&item.categoryId===target.dataset.equipmentDropSlot?target:null;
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

const focusGearCard=(id,options)=>document.querySelector(`[data-drag-custom-equipment="${id}"]`)?.focus(options);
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
 if(card&&equipCustomEquipment(id,card.categoryId))focusGearCard(id,{preventScroll:true});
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
