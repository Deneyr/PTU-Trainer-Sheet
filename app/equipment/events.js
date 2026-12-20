// Clicks and typing in Equipment & Moves and in Inventory & Notes.
equipmentWorkspace.addEventListener('input',event=>{
 const field=event.target;
 if(field.dataset.equipmentCardLabel!==undefined){
  const id=field.dataset.equipmentCardLabel,customCard=state.equipmentLayout.customCards.find(item=>item.id===id),slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
  if(!customCard&&!slot)return;
  const label=field.value.slice(0,40),displayLabel=label.trim()||(slot?.label||'Equipment');
  if(customCard)customCard.label=label;
  else if(label.trim()&&label.trim()!==slot.label)state.equipmentLayout.labels[id]=label.trim();
  else delete state.equipmentLayout.labels[id];
  const socket=document.querySelector(`[data-equipment-socket="${id}"]`);
  if(socket){socket.setAttribute('aria-label',`Move ${displayLabel} equipment node`);socket.title=`${displayLabel} · drag to reposition`;}
  const cardElement=field.closest('.equipment-slot-card');
  const dropHint=cardElement?.querySelector('.equipment-drop-hint');
  if(dropHint){
   dropHint.setAttribute('aria-label',`Empty ${displayLabel} socket. Drag and drop equipment here.`);
  }
  const unequipButton=cardElement?.querySelector('[data-unequip-equipment]');
  const gearName=cardElement?.querySelector('.equipment-equipped-gear>strong')?.textContent||'equipment';
  if(unequipButton)unequipButton.setAttribute('aria-label',`Unequip ${gearName} from ${displayLabel}`);
  const removeButton=cardElement?.querySelector('[data-remove-equipment-card]');
  if(removeButton)removeButton.setAttribute('aria-label',`Remove ${displayLabel} card`);
  const dragHandle=cardElement?.querySelector('[data-drag-equipment-card]');
  if(dragHandle)dragHandle.setAttribute('aria-label',`Move ${displayLabel} card; use arrow keys to position`);
  renderCustomEquipmentInventory();
  save();return;
 }
 if(field.dataset.trainerMoveName!==undefined||field.dataset.trainerMoveDetails!==undefined){
  const index=Number(field.dataset.trainerMoveName??field.dataset.trainerMoveDetails),move=state.trainerMoves[index];
  if(!move)return;
  if(field.dataset.trainerMoveName!==undefined)move.name=field.value;else move.details=field.value;
  save();return;
 }
 if(field.dataset.inventoryName!==undefined||field.dataset.inventoryQuantity!==undefined){
  const index=Number(field.dataset.inventoryName??field.dataset.inventoryQuantity),item=state.equipmentInventory[index];
  if(!item)return;
  if(field.dataset.inventoryName!==undefined)item.name=field.value;
  else{item.quantity=Math.max(0,Math.min(999,Math.floor(Number(field.value)||0)));renderInventorySummary();}
  save();return;
 }
 if(field.dataset.noteTitle!==undefined||field.dataset.noteText!==undefined){
  const note=state.notes[Number(field.dataset.noteTitle??field.dataset.noteText)];if(!note)return;
  if(field.dataset.noteTitle!==undefined)note.title=field.value;else note.text=field.value;
  save();return;
 }
 if(['inventoryAddName','inventoryAddQuantity','money'].includes(field.id)){if(field.id==='money')state.money=Number(field.value)||0;renderInventoryOffer();}
});

equipmentWorkspace.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if(button.hasAttribute('data-add-custom-equipment')){
  openEquipmentEditor();return;
 }
 if(button.dataset.editCustomEquipment!==undefined){
  openEquipmentEditor(button.dataset.editCustomEquipment);return;
 }
 if(button.dataset.equipCustomEquipment!==undefined){
  const id=button.dataset.equipCustomEquipment,card=getCustomEquipment(id);
  if(card&&equipCustomEquipment(id,card.categoryId))document.querySelector(`[data-drag-custom-equipment="${id}"]`)?.focus({preventScroll:true});
  return;
 }
 if(button.dataset.unequipEquipment!==undefined){
  const slotId=button.dataset.unequipEquipment,cardId=state.equipmentLoadout[slotId];
  if(!cardId)return;
  state.equipmentLoadout[slotId]=null;
  setSelectedEquipmentSlot(null);
  refreshEquipmentEffects();
  document.querySelector(`[data-drag-custom-equipment="${cardId}"]`)?.focus();
  return;
 }
 if(button.dataset.removeCustomEquipment!==undefined){
  const id=button.dataset.removeCustomEquipment;
  state.equipmentCards=state.equipmentCards.filter(card=>card.id!==id);
  Object.keys(state.equipmentLoadout).forEach(slotId=>{
   if(state.equipmentLoadout[slotId]===id)state.equipmentLoadout[slotId]=null;
  });
  refreshEquipmentEffects();return;
 }
 if(button.dataset.inventoryCategory){
  activeInventoryCategory=button.dataset.inventoryCategory;
  renderInventory();return;
 }
 if(button.dataset.focusEquipmentSlot){
  if(!equipmentLayoutEditing){
   const card=document.querySelector(`[data-equipment-card="${button.dataset.focusEquipmentSlot}"]`);
   (card?.querySelector('[data-unequip-equipment]')||card?.querySelector('.equipment-drop-hint'))?.focus();
  }
  return;
 }
 if(button.hasAttribute('data-toggle-equipment-editor')){
  equipmentLayoutEditing=!equipmentLayoutEditing;renderEquipment();return;
 }
 if(button.dataset.selectEquipmentSilhouette){
  if(!EQUIPMENT_SILHOUETTES.some(item=>item.id===button.dataset.selectEquipmentSilhouette))return;
  state.equipmentLayout.silhouetteId=button.dataset.selectEquipmentSilhouette;
  renderEquipment();save();
  document.querySelector(`[data-select-equipment-silhouette="${state.equipmentLayout.silhouetteId}"]`)?.focus();
  return;
 }
 if(button.hasAttribute('data-add-equipment-card')){
  const customCards=state.equipmentLayout.customCards,index=customCards.length;
  const leftCount=getEquipmentCards().filter(card=>card.side==='left').length,rightCount=getEquipmentCards().length-leftCount;
  const column=leftCount<=rightCount?'left':'right';
  const id=createEquipmentCardId();
  customCards.push({
   id,label:'New Gear',item:'',x:index%2===0?38:62,y:Math.min(90,34+Math.floor(index/2)*12),
   side:column,accent:EQUIPMENT_CARD_ACCENTS[index%EQUIPMENT_CARD_ACCENTS.length]
  });
  state.equipmentLoadout[id]=null;
  renderEquipment();save();
  document.querySelector(`[data-equipment-card-label="${id}"]`)?.focus();
  return;
 }
 if(button.hasAttribute('data-restore-equipment-slots')){
  state.equipmentLayout.hiddenSlots=[];
  renderEquipment();save();return;
 }
 if(button.dataset.removeEquipmentCard!==undefined){
  const id=button.dataset.removeEquipmentCard,slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
  const categoryCards=state.equipmentCards.filter(card=>card.categoryId===id);
  const pendingLegacyItem=slot?state.equipmentSlots[id]:state.equipmentLayout.customCards.find(card=>card.id===id)?.item;
  if(pendingLegacyItem){
   alert('This socket contains legacy equipment that is waiting to be migrated. Delete some equipment cards and reload before removing this socket.');
   return;
  }
  if(categoryCards.length){
   alert(`Move or delete all ${categoryCards.length} card${categoryCards.length===1?'':'s'} in ${slot?.label||state.equipmentLayout.customCards.find(card=>card.id===id)?.label||'this'} category before removing this socket.`);
   return;
  }
  if(getEquipmentCards().length<=1){alert('At least one equipment socket must remain visible.');return;}
  if(slot){
   state.equipmentSlots[id]='';
   state.equipmentLayout.hiddenSlots=[...new Set([...state.equipmentLayout.hiddenSlots,id])];
   delete state.equipmentLayout.labels[id];
   delete state.equipmentLayout.positions[id];
  }else state.equipmentLayout.customCards=state.equipmentLayout.customCards.filter(card=>card.id!==id);
  delete state.equipmentLoadout[id];
  delete state.equipmentLayout.cardPositions[id];
  renderEquipment();save();return;
 }
 if(button.hasAttribute('data-add-trainer-move')){
  state.trainerMoves.push({name:'',details:''});renderEquipment();save();
  document.querySelector(`[data-trainer-move-name="${state.trainerMoves.length-1}"]`)?.focus();return;
 }
 if(button.dataset.removeTrainerMove!==undefined){
  state.trainerMoves.splice(Number(button.dataset.removeTrainerMove),1);refreshPrerequisiteViews();save();return;
 }
 if(button.dataset.inventoryStep){
  const index=Number(button.dataset.inventoryIndex),item=state.equipmentInventory[index];if(!item)return;
  item.quantity=Math.max(0,Math.min(999,item.quantity+Number(button.dataset.inventoryStep)));renderInventory();save();
  document.querySelector(`[data-inventory-step="${button.dataset.inventoryStep}"][data-inventory-index="${index}"]`)?.focus();return;
 }
 if(button.hasAttribute('data-add-note')){
  state.notes.push({title:'',text:''});renderNotes();save();
  document.querySelector(`[data-note-title="${state.notes.length-1}"]`)?.focus();return;
 }
 if(button.dataset.removeNote!==undefined){
  const index=Number(button.dataset.removeNote),note=state.notes[index];
  if(!note||note.text.trim()&&!confirm(`Remove the note “${note.title||'Untitled'}”?`))return;
  state.notes.splice(index,1);renderNotes();save();return;
 }
 if(button.dataset.removeInventoryItem!==undefined){
  state.equipmentInventory.splice(Number(button.dataset.removeInventoryItem),1);renderInventory();save();
 }
});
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
