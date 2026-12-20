// The gear cards of the Trainer, what they give once equipped, and how they are dragged to a socket.
// Item of the books linked to a gear card, if any.
function gearItem(card){return card?.itemId?listElement('item',{id:card.itemId}):undefined;}
function equippedGear(){return visibleSlotIds().map(slotId=>({slotId,card:state.equipmentCards.find(card=>card.id===state.equipmentLoadout[slotId])})).filter(entry=>entry.card).map(entry=>({...entry,item:gearItem(entry.card)}));}
function equipmentEffects(){return window.PTUEquipmentEngine.equipmentEffects(equippedGear());}
function equipmentStatBonuses(){const own=window.PTUEquipmentEngine.calculateBonuses(state.equipmentCards,state.equipmentLoadout,visibleSlotIds()),effects=equipmentEffects();return Object.fromEntries(STAT_NAMES.map(name=>[name,own[name]+effects.stats[name]]));}

function createCustomEquipmentId(){
 let id;
 do{id=`gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
 while(state.equipmentCards.some(card=>card.id===id));
 return id;
}
function getCustomEquipment(id){
 return state.equipmentCards.find(card=>card.id===id)||null;
}
// Labels of what a card gives: its own Stat increases, then its book item and Weapon.
function gearLabels(card){
 const weapon=card.weapon&&`${card.weapon.type}${card.weapon.arcane?' Arcane':''} Weapon`;
 return [...card.bonuses.map(bonus=>`+${bonus.value} ${bonus.stat}`),...window.PTUEquipmentEngine.effectLabels(card,gearItem(card)),...(gearItem(card)?.equipped?.capabilities||[]).map(({capability,terrains})=>capabilityLabel(listElement('capability',{id:capability}),terrains)),weapon].filter(Boolean);
}
function gearRulesMarkup(card){
 const item=gearItem(card);if(!item)return '';
 const name=card.itemVariant?`${item.name} (${card.itemVariant})`:item.name;
 return `<span class="equipment-card-rules">${sameName(card.name,item.name)?'':`${esc(name)} · `}<button type="button" class="feature-rules-link" data-item-rules="${esc(name)}" aria-label="Read the rules of ${esc(item.name)}">Full rules</button></span>`;
}

function twoHandedIds(){return new Set(state.equipmentCards.filter(card=>window.PTUEquipmentEngine.isTwoHanded(card,gearItem(card))).map(card=>card.id));}
function refreshEquipmentEffects(){
 renderEquipment();
 refreshPrerequisiteViews();
 save();
}
function equipCustomEquipment(cardId,slotId){
 const card=getCustomEquipment(cardId);
 const slot=getEquipmentCards().find(item=>item.id===slotId);
 if(!card||!card.name.trim()||!slot||card.categoryId!==slotId)return false;
 state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,slotId,cardId,twoHandedIds());
 setSelectedEquipmentSlot(slotId);
 refreshEquipmentEffects();
 return true;
}
function renderCustomEquipmentInventory(){
 const list=$('customEquipmentList');
 if(!list)return;
 const createButton=document.querySelector('[data-add-custom-equipment]');
 if(createButton)createButton.disabled=state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS;
 const categories=getEquipmentCards();
 if(!categories.length){
  list.innerHTML='<div class="custom-equipment-empty"><span aria-hidden="true">✦</span><div><strong>NO EQUIPMENT SOCKETS</strong><small>Add or restore a socket before creating categorized equipment.</small></div></div>';
  return;
 }
 list.innerHTML=categories.map(category=>{
  const cards=state.equipmentCards.filter(card=>card.categoryId===category.id);
  return !cards.length?'':`<section class="custom-equipment-category" data-equipment-category="${category.id}">
   <header class="custom-equipment-category-head"><span class="custom-equipment-category-icon" aria-hidden="true">✦</span><h3>${esc(category.label)}</h3><span>${cards.length} ${cards.length===1?'CARD':'CARDS'}</span></header>
   <div class="custom-equipment-category-cards">${cards.map(card=>renderCustomEquipmentCard(card,categories)).join('')}</div>
  </section>`;
 }).join('')||'<div class="custom-equipment-empty"><span aria-hidden="true">✦</span><div><strong>NO EQUIPMENT YET</strong><small>Add a card, then drag it onto its socket or press EQUIP.</small></div></div>';
}
function renderCustomEquipmentCard(card,categories){
 const category=categories.find(slot=>slot.id===card.categoryId);
 const equippedSlot=categories.find(slot=>state.equipmentLoadout[slot.id]===card.id);
 const canEquip=!!card.name.trim();
 const labels=gearLabels(card),bonusContent=labels.length
  ?`<div class="custom-equipment-bonuses">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`
  :'<span class="custom-equipment-no-bonuses">NO STAT INCREASES</span>';
 return `<article class="custom-equipment-card${equippedSlot?' is-equipped':''}" data-custom-equipment-card="${card.id}" data-drag-custom-equipment="${card.id}" draggable="${canEquip}" tabindex="${canEquip?'0':'-1'}" aria-label="Drag ${esc(card.name||'equipment')} onto its ${esc(category?.label||'equipment')} socket">
  <header class="custom-equipment-card-head">
   <span class="custom-equipment-emblem" aria-hidden="true">✦</span>
   <h4>${esc(card.name||'Unnamed equipment')}</h4>
   <button class="inventory-remove" type="button" data-remove-custom-equipment="${card.id}" aria-label="Delete ${esc(card.name||'equipment')}">×</button>
  </header>
  ${card.description?`<p class="custom-equipment-description">${esc(card.description)}</p>`:''}
  ${gearRulesMarkup(card)}
  <footer class="custom-equipment-card-foot">
   ${bonusContent}
   <span class="custom-equipment-location${equippedSlot?' is-equipped':''}">${equippedSlot?`EQUIPPED · ${esc(equippedSlot.label.toUpperCase())}`:'NOT EQUIPPED'}</span>
   <span class="custom-equipment-actions">${equippedSlot?`<button type="button" class="custom-equipment-edit" data-unequip-equipment="${equippedSlot.id}" aria-label="Unequip ${esc(card.name)}">UNEQUIP</button>`:canEquip?`<button type="button" class="custom-equipment-edit" data-equip-custom-equipment="${card.id}" aria-label="Equip ${esc(card.name)}">EQUIP</button>`:''}<button type="button" class="custom-equipment-edit" data-edit-custom-equipment="${card.id}">EDIT</button></span>
  </footer>
 </article>`;
}

const customEquipmentList=$('customEquipmentList');
let activeCustomEquipmentDragId=null;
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
equipmentBoard.addEventListener('dragover',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 const item=getCustomEquipment(activeCustomEquipmentDragId);
 if(!item||!target||item.categoryId!==target.dataset.equipmentDropSlot)return;
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
 target.classList.add('is-drop-target');
});
equipmentBoard.addEventListener('dragleave',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 if(target&&!target.contains(event.relatedTarget))target.classList.remove('is-drop-target');
});
equipmentBoard.addEventListener('drop',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 const item=getCustomEquipment(activeCustomEquipmentDragId);
 if(!item||!target||item.categoryId!==target.dataset.equipmentDropSlot)return;
 event.preventDefault();
 target.classList.remove('is-drop-target');
 equipCustomEquipment(activeCustomEquipmentDragId,target.dataset.equipmentDropSlot);
});

const focusGearCard=(id,options)=>document.querySelector(`[data-drag-custom-equipment="${id}"]`)?.focus(options);
function unequipSlot(slotId){
 const cardId=state.equipmentLoadout[slotId];
 if(!cardId)return;
 state.equipmentLoadout[slotId]=null;
 setSelectedEquipmentSlot(null);
 refreshEquipmentEffects();
 focusGearCard(cardId);
}
function removeGearCard(id){
 state.equipmentCards=state.equipmentCards.filter(card=>card.id!==id);
 for(const [slotId,cardId] of Object.entries(state.equipmentLoadout))if(cardId===id)state.equipmentLoadout[slotId]=null;
 refreshEquipmentEffects();
}
onAction('click',{
 addCustomEquipment:()=>openEquipmentEditor(),
 editCustomEquipment:id=>openEquipmentEditor(id),
 equipCustomEquipment:id=>{const card=getCustomEquipment(id);if(card&&equipCustomEquipment(id,card.categoryId))focusGearCard(id,{preventScroll:true});},
 unequipEquipment:unequipSlot,
 removeCustomEquipment:removeGearCard
});
