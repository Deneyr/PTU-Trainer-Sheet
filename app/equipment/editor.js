// The window that creates or changes a gear card.
let equipmentEditorCardId=null;
let equipmentEditorBonuses=[];
let equipmentEditorWeapon=null;

function editorItem(){return window.PTUItemEngine.findItem(catalogFor('items').filter(item=>item.slots),$('equipmentEditorItem').value);}
function renderEquipmentEditorVariant(selected=''){
 const found=editorItem(),item=found?.item,names=item?window.PTUItemEngine.variantsOf(item).map(variant=>variant.name):[];
 $('equipmentEditorVariantField').hidden=!names.length;
 $('equipmentEditorVariantLabel').textContent=typeof item?.variants==='string'?item.variants.toUpperCase():'VARIETY';
 $('equipmentEditorVariant').innerHTML=`<option value="">CHOOSE…</option>${names.map(name=>`<option value="${esc(name)}" ${name===(selected||found?.variant?.name)?'selected':''}>${esc(name)}</option>`).join('')}`;
}
function renderEquipmentEditorWeapon(){
 const {WEAPON_TYPES,weaponRanks}=window.PTUEquipmentEngine,weapon=equipmentEditorWeapon,{skill,ranks}=weaponRanks(weapon,catalogFor('moves'));
 const moveField=(rank,index)=>`<label class="form-field"><span>${rank.toUpperCase()} MOVE</span><select data-editor-weapon-move="${index}"><option value="">NONE</option>${catalogFor('moves').filter(move=>move.weaponRank===rank&&Boolean(move.arcane)===weapon.arcane).map(move=>`<option value="${esc(move.id)}" ${weapon.moves[index]===move.id?'selected':''}>${esc(move.name)}${move.limitation&&move.limitation!=='None'?` · ${esc(move.limitation)}`:''}</option>`).join('')}</select></label>`;
 $('equipmentEditorWeapon').innerHTML=`<label class="form-field"><span>WEAPON TYPE</span><select data-editor-weapon-type><option value="">NOT A WEAPON</option>${WEAPON_TYPES.map(type=>`<option value="${type}" ${weapon?.type===type?'selected':''}>${type}</option>`).join('')}</select></label>${weapon?`<label class="form-field"><span>KIND</span><select data-editor-weapon-kind><option value="">Weapon</option><option value="arcane" ${weapon.arcane?'selected':''}>Arcane Weapon</option></select></label>${ranks.map(moveField).join('')}<p>A Simple Weapon grants one Move, at ${ranks[0]} ${skill}, and a Fine Weapon a second one, at ${ranks[1]}.${weapon.arcane?' Wielding it requires the Feature Arcane Training (GoT p. 44).':''}</p>`:''}`;
}
// Starts the card from the item: whatever the player already wrote is kept.
function fillEquipmentEditor(){
 const item=editorItem()?.item;renderEquipmentEditorVariant();if(!item)return;
 if(!$('equipmentEditorName').value.trim())$('equipmentEditorName').value=item.name;
 const category=$('equipmentEditorCategory'),open=item.slots.map(label=>EQUIPMENT_SLOTS.find(slot=>slot.label===label).id).filter(id=>getEquipmentSlotIds().includes(id));
 if(!category.value&&open.length)category.value=open[0];
 if(item.weaponType&&!equipmentEditorWeapon){equipmentEditorWeapon={type:item.weaponType,arcane:!!item.arcane,moves:window.PTUEquipmentEngine.weaponMoveList(item.weaponMoves)};renderEquipmentEditorWeapon();}
}
function renderEquipmentEditorBonuses(){
 const container=$('equipmentEditorBonuses');
 const addButton=document.querySelector('[data-add-editor-bonus]');
 if(addButton)addButton.disabled=equipmentEditorBonuses.length>=STAT_NAMES.length;
 if(!equipmentEditorBonuses.length){
  container.innerHTML='<p class="equipment-editor-no-bonuses">No Stat increases added.</p>';
  return;
 }
 container.innerHTML=equipmentEditorBonuses.map((bonus,index)=>{
  const usedStats=new Set(equipmentEditorBonuses.filter((_,otherIndex)=>otherIndex!==index).map(item=>item.stat));
  const options=STAT_NAMES.map(stat=>`<option value="${esc(stat)}" ${bonus.stat===stat?'selected':''} ${usedStats.has(stat)?'disabled':''}>${esc(stat)}</option>`).join('');
  return `<div class="equipment-editor-bonus-row" data-editor-bonus-row="${index}">
   <label><span>STAT</span><select data-equipment-editor-stat="${index}" aria-label="Stat increased">${options}</select></label>
   <label><span>INCREASE</span><input type="number" min="1" max="100" step="1" value="${bonus.value}" data-equipment-editor-value="${index}" aria-label="Increase value"></label>
   <button class="inventory-remove" type="button" data-remove-editor-bonus="${index}" aria-label="Remove Stat increase">×</button>
  </div>`;
 }).join('');
}
function openEquipmentEditor(cardId=null){
 const card=cardId?getCustomEquipment(cardId):null;
 if(cardId&&!card)return;
 if(!card&&state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){
  alert(`A maximum of ${window.PTUEquipmentEngine.MAX_CARDS} equipment cards is supported.`);
  return;
 }
 const categories=getEquipmentCards();
 if(!categories.length){
  alert('Add or restore an equipment socket before creating a categorized card.');
  return;
 }
 equipmentEditorCardId=card?.id||null;
 equipmentEditorBonuses=card?card.bonuses.map(bonus=>({...bonus})):[];
 equipmentEditorWeapon=card?.weapon?structuredClone(card.weapon):null;
 if(!$('gearNames').options.length)$('gearNames').innerHTML=catalogFor('items').filter(item=>item.slots).map(item=>`<option value="${esc(item.name)}"></option>`).join('');
 $('equipmentEditorItem').value=gearItem(card)?.name||'';renderEquipmentEditorVariant(card?.itemVariant);renderEquipmentEditorWeapon();
 $('equipmentCardDialogTitle').textContent=card?'Edit Equipment':'Create Equipment';
 $('equipmentEditorName').value=card?.name||'';
 $('equipmentEditorDescription').value=card?.description||'';
 const categorySelect=$('equipmentEditorCategory');
 categorySelect.innerHTML=`<option value="">CHOOSE CATEGORY…</option>${categories.map(category=>`<option value="${category.id}">${esc(category.label)}</option>`).join('')}`;
 categorySelect.value=card?.categoryId||'';
 const equipped=!!card&&getEquipmentSlotIds().some(id=>state.equipmentLoadout[id]===card.id);
 categorySelect.disabled=equipped;
 $('equipmentEditorCategoryNote').textContent=equipped?'Unequip this card before changing its category.':'Categories follow the sockets currently on the Trainer.';
 $('equipmentEditorError').hidden=true;
 $('equipmentCardForm').querySelector('[type=submit]').textContent=card?'SAVE CHANGES':'SAVE EQUIPMENT';
 renderEquipmentEditorBonuses();
 $('equipmentCardDialog').showModal();
 $('equipmentEditorName').focus();
}
const equipmentCardDialog=$('equipmentCardDialog');
equipmentCardDialog.addEventListener('click',event=>{
 if(event.target===equipmentCardDialog||event.target.closest('[data-close-equipment-editor]'))equipmentCardDialog.close();
});
equipmentCardDialog.addEventListener('close',()=>{equipmentEditorCardId=null;});
equipmentCardDialog.addEventListener('click',event=>{
 const button=event.target.closest('[data-add-editor-bonus],[data-remove-editor-bonus]');
 if(!button)return;
 if(button.hasAttribute('data-add-editor-bonus')){
  const stat=STAT_NAMES.find(name=>!equipmentEditorBonuses.some(bonus=>bonus.stat===name));
  if(stat)equipmentEditorBonuses.push({stat,value:1});
 }else{
  equipmentEditorBonuses.splice(Number(button.dataset.removeEditorBonus),1);
 }
 renderEquipmentEditorBonuses();
});
equipmentCardDialog.addEventListener('change',event=>{
 const field=event.target;
 if(field.id==='equipmentEditorItem'){fillEquipmentEditor();return;}
 if(field.dataset.editorWeaponMove!==undefined){equipmentEditorWeapon.moves[Number(field.dataset.editorWeaponMove)]=field.value||null;return;}
 if(field.dataset.editorWeaponType!==undefined||field.dataset.editorWeaponKind!==undefined){
  // The Moves of the other kind of Weapon are not the same.
  if(field.dataset.editorWeaponKind!==undefined)equipmentEditorWeapon={...equipmentEditorWeapon,arcane:field.value==='arcane',moves:[null,null]};
  else equipmentEditorWeapon=field.value?{arcane:false,moves:[null,null],...equipmentEditorWeapon,type:field.value}:null;
  renderEquipmentEditorWeapon();return;
 }
 if(field.dataset.equipmentEditorStat!==undefined){
  const index=Number(field.dataset.equipmentEditorStat),bonus=equipmentEditorBonuses[index];
  if(!bonus)return;
  if(!STAT_NAMES.includes(field.value)||equipmentEditorBonuses.some((item,otherIndex)=>otherIndex!==index&&item.stat===field.value)){
   field.value=bonus.stat;return;
  }
  bonus.stat=field.value;
  renderEquipmentEditorBonuses();
  document.querySelector(`[data-equipment-editor-stat="${index}"]`)?.focus();
  return;
 }
 if(field.dataset.equipmentEditorValue!==undefined){
  const bonus=equipmentEditorBonuses[Number(field.dataset.equipmentEditorValue)],value=Number(field.value);
  if(!bonus)return;
  if(!Number.isInteger(value)||value<1||value>100){field.value=String(bonus.value);return;}
  bonus.value=value;
 }
});
$('equipmentCardForm').addEventListener('submit',event=>{
 event.preventDefault();
 const name=$('equipmentEditorName').value.trim(),description=$('equipmentEditorDescription').value.trim(),categoryId=$('equipmentEditorCategory').value;
 const error=$('equipmentEditorError');
 if(!name){error.textContent='Enter a name for this equipment.';error.hidden=false;$('equipmentEditorName').focus();return;}
 if(!getEquipmentSlotIds().includes(categoryId)){error.textContent='Choose a category that still has a visible socket.';error.hidden=false;$('equipmentEditorCategory').focus();return;}
 const found=editorItem(),variant=$('equipmentEditorVariant');
 if($('equipmentEditorItem').value.trim()&&!found){error.textContent='This item is not in the books. Leave the field empty for your own design.';error.hidden=false;$('equipmentEditorItem').focus();return;}
 if(found?.item.equipped?.statBonus&&!variant.value){error.textContent=`Choose the Stat of the ${found.item.name}.`;error.hidden=false;variant.focus();return;}
 const current=equipmentEditorCardId?getCustomEquipment(equipmentEditorCardId):null;
 const equippedSlot=current&&getEquipmentSlotIds().find(id=>state.equipmentLoadout[id]===current.id);
 if(equippedSlot&&categoryId!==current.categoryId){error.textContent='Unequip this card before changing its category.';error.hidden=false;return;}
 const id=current?.id||createCustomEquipmentId();
 const normalized=window.PTUEquipmentEngine.normalizeCards([{
  id,name,description,categoryId,bonuses:equipmentEditorBonuses,itemId:found?.item.id,itemVariant:found?variant.value:'',weapon:equipmentEditorWeapon
 }],getEquipmentSlotIds(),getEquipmentSlotIds()[0])[0];
 if(current)state.equipmentCards[state.equipmentCards.indexOf(current)]=normalized;
 else state.equipmentCards.push(normalized);
 if(equippedSlot)state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,equippedSlot,id,twoHandedIds());
 refreshEquipmentEffects();
 equipmentCardDialog.close();
 requestAnimationFrame(()=>document.querySelector(`[data-edit-custom-equipment="${id}"]`)?.focus());
});
