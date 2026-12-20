// The window that creates or changes a gear card.
let equipmentEditorCardId=null;
let equipmentEditorBonuses=[];
let equipmentEditorWeapon=null;

// ---------- Its fields

// The item of the books named in the window: only those that are worn.
function editorItem(){return window.PTUItemEngine.findItem(catalogFor('items').filter(item=>item.slots),$('equipmentEditorItem').value);}
// The variety of the item, such as the Stat of a Focus, when it has some.
function renderEquipmentEditorVariant(selected=''){
 const found=editorItem(),item=found?.item,names=item?window.PTUItemEngine.variantsOf(item).map(variant=>variant.name):[];
 const current=selected||found?.variant?.name;
 $('equipmentEditorVariantField').hidden=!names.length;
 $('equipmentEditorVariantLabel').textContent=typeof item?.variants==='string'?item.variants.toUpperCase():'VARIETY';
 $('equipmentEditorVariant').innerHTML=`<option value="">CHOOSE…</option>${names.map(name=>optionTag(name,name,{selected:name===current})).join('')}`;
}
// A Weapon grants a Move at each of its Ranks (Core p. 287), and an Arcane one has Moves of its own (GoT p. 44).
function renderEquipmentEditorWeapon(){
 const {WEAPON_TYPES,weaponRanks}=window.PTUEquipmentEngine,weapon=equipmentEditorWeapon,{skill,ranks}=weaponRanks(weapon,catalogFor('moves'));
 const types=WEAPON_TYPES.map(type=>optionTag(type,type,{selected:weapon?.type===type})).join('');
 const typeField=`<label class="form-field"><span>WEAPON TYPE</span><select
  data-editor-weapon-type><option value="">NOT A WEAPON</option>${types}</select></label>`;
 if(!weapon){$('equipmentEditorWeapon').innerHTML=typeField;return;}
 const kindField=`<label class="form-field"><span>KIND</span><select data-editor-weapon-kind><option
  value="">Weapon</option>${optionTag('arcane','Arcane Weapon',{selected:weapon.arcane})}</select></label>`;
 const moveFields=ranks.map((rank,index)=>weaponMoveField(weapon,rank,index)).join('');
 const arcane=weapon.arcane?' Wielding it requires the Feature Arcane Training (GoT p. 44).':'';
 const note=`<p>A Simple Weapon grants one Move, at ${ranks[0]} ${skill}, and a Fine Weapon a second one, at ${ranks[1]}.${arcane}</p>`;
 $('equipmentEditorWeapon').innerHTML=typeField+kindField+moveFields+note;
}
function weaponMoveField(weapon,rank,index){
 const moves=catalogFor('moves').filter(move=>move.weaponRank===rank&&Boolean(move.arcane)===weapon.arcane);
 const option=move=>{
  const limit=move.limitation&&move.limitation!=='None'?` · ${move.limitation}`:'';
  return optionTag(move.id,move.name+limit,{selected:weapon.moves[index]===move.id});
 };
 return `<label class="form-field"><span>${rank.toUpperCase()} MOVE</span><select data-editor-weapon-move="${index}"><option
  value="">NONE</option>${moves.map(option).join('')}</select></label>`;
}
// Starts the card from the item: whatever the player already wrote is kept.
function fillEquipmentEditor(){
 const item=editorItem()?.item;
 renderEquipmentEditorVariant();
 if(!item)return;
 if(!$('equipmentEditorName').value.trim())$('equipmentEditorName').value=item.name;
 const category=$('equipmentEditorCategory'),slotIds=getEquipmentSlotIds();
 const open=item.slots.map(label=>EQUIPMENT_SLOTS.find(slot=>slot.label===label).id).filter(id=>slotIds.includes(id));
 if(!category.value&&open.length)category.value=open[0];
 if(item.weaponType&&!equipmentEditorWeapon){
  equipmentEditorWeapon={type:item.weaponType,arcane:!!item.arcane,moves:window.PTUEquipmentEngine.weaponMoveList(item.weaponMoves)};
  renderEquipmentEditorWeapon();
 }
}
// Each Stat can be raised once.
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
  const options=STAT_NAMES.map(stat=>optionTag(stat,stat,{selected:bonus.stat===stat,disabled:usedStats.has(stat)})).join('');
  return `<div class="equipment-editor-bonus-row" data-editor-bonus-row="${index}">
   <label><span>STAT</span><select data-equipment-editor-stat="${index}" aria-label="Stat increased">${options}</select></label>
   <label><span>INCREASE</span><input type="number" min="1" max="100" step="1" value="${bonus.value}" data-equipment-editor-value="${index}"
    aria-label="Increase value"></label>
   <button class="inventory-remove" type="button" data-remove-editor-bonus="${index}" aria-label="Remove Stat increase">×</button>
  </div>`;
 }).join('');
}

// ---------- Opening and saving it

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
 if(!$('gearNames').options.length)$('gearNames').innerHTML=nameOptions(catalogFor('items').filter(item=>item.slots));
 $('equipmentEditorItem').value=gearItem(card)?.name||'';
 renderEquipmentEditorVariant(card?.itemVariant);
 renderEquipmentEditorWeapon();
 $('equipmentCardDialogTitle').textContent=card?'Edit Equipment':'Create Equipment';
 $('equipmentEditorName').value=card?.name||'';
 $('equipmentEditorDescription').value=card?.description||'';
 fillEditorCategory(card,categories);
 $('equipmentEditorError').hidden=true;
 $('equipmentCardForm').querySelector('[type=submit]').textContent=card?'SAVE CHANGES':'SAVE EQUIPMENT';
 renderEquipmentEditorBonuses();
 $('equipmentCardDialog').showModal();
 $('equipmentEditorName').focus();
}
// The categories are the sockets of the Trainer. An equipped card keeps its own.
function fillEditorCategory(card,categories){
 const select=$('equipmentEditorCategory');
 select.innerHTML=`<option value="">CHOOSE CATEGORY…</option>${categories.map(category=>
  `<option value="${category.id}">${esc(category.label)}</option>`).join('')}`;
 select.value=card?.categoryId||'';
 const equipped=!!card&&getEquipmentSlotIds().some(id=>state.equipmentLoadout[id]===card.id);
 select.disabled=equipped;
 $('equipmentEditorCategoryNote').textContent=equipped
  ?'Unequip this card before changing its category.'
  :'Categories follow the sockets currently on the Trainer.';
}
// What prevents saving the card: [message, id of the field to focus], or null.
function equipmentEditorProblem({name,categoryId,found,current,equippedSlot}){
 if(!name)return ['Enter a name for this equipment.','equipmentEditorName'];
 if(!getEquipmentSlotIds().includes(categoryId))return ['Choose a category that still has a visible socket.','equipmentEditorCategory'];
 if($('equipmentEditorItem').value.trim()&&!found){
  return ['This item is not in the books. Leave the field empty for your own design.','equipmentEditorItem'];
 }
 const needsStat=found?.item.equipped?.statBonus&&!$('equipmentEditorVariant').value;
 if(needsStat)return [`Choose the Stat of the ${found.item.name}.`,'equipmentEditorVariant'];
 if(equippedSlot&&categoryId!==current.categoryId)return ['Unequip this card before changing its category.',null];
 return null;
}
function saveEquipmentEditor(){
 const name=$('equipmentEditorName').value.trim(),description=$('equipmentEditorDescription').value.trim();
 const categoryId=$('equipmentEditorCategory').value,found=editorItem();
 const current=equipmentEditorCardId?getCustomEquipment(equipmentEditorCardId):null;
 const equippedSlot=current&&getEquipmentSlotIds().find(id=>state.equipmentLoadout[id]===current.id);
 const problem=equipmentEditorProblem({name,categoryId,found,current,equippedSlot});
 if(problem){
  const [message,fieldId]=problem,error=$('equipmentEditorError');
  error.textContent=message;
  error.hidden=false;
  if(fieldId)$(fieldId).focus();
  return;
 }
 const id=current?.id||createCustomEquipmentId(),slotIds=getEquipmentSlotIds();
 const card={
  id,name,description,categoryId,bonuses:equipmentEditorBonuses,itemId:found?.item.id,
  itemVariant:found?$('equipmentEditorVariant').value:'',weapon:equipmentEditorWeapon
 };
 const normalized=window.PTUEquipmentEngine.normalizeCards([card],slotIds,slotIds[0])[0];
 if(current)state.equipmentCards[state.equipmentCards.indexOf(current)]=normalized;
 else state.equipmentCards.push(normalized);
 if(equippedSlot)state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,equippedSlot,id,twoHandedIds());
 refreshEquipmentEffects();
 equipmentCardDialog.close();
 requestAnimationFrame(()=>document.querySelector(`[data-edit-custom-equipment="${id}"]`)?.focus());
}

// ---------- What its fields do

// The Moves of the other kind of Weapon are not the same.
function changeEditorWeapon({dataset,value}){
 if(dataset.editorWeaponKind!==undefined)equipmentEditorWeapon={...equipmentEditorWeapon,arcane:value==='arcane',moves:[null,null]};
 else equipmentEditorWeapon=value?{arcane:false,moves:[null,null],...equipmentEditorWeapon,type:value}:null;
 renderEquipmentEditorWeapon();
}
// A Stat already raised by another line is refused.
function changeEditorStat(field){
 const index=Number(field.dataset.equipmentEditorStat),bonus=equipmentEditorBonuses[index];
 if(!bonus)return;
 const isTaken=equipmentEditorBonuses.some((item,otherIndex)=>otherIndex!==index&&item.stat===field.value);
 if(!STAT_NAMES.includes(field.value)||isTaken){field.value=bonus.stat;return;}
 bonus.stat=field.value;
 renderEquipmentEditorBonuses();
 document.querySelector(`[data-equipment-editor-stat="${index}"]`)?.focus();
}
// An increase goes from 1 to 100.
function changeEditorValue(field){
 const bonus=equipmentEditorBonuses[Number(field.dataset.equipmentEditorValue)],value=Number(field.value);
 if(!bonus)return;
 if(!Number.isInteger(value)||value<1||value>100){field.value=String(bonus.value);return;}
 bonus.value=value;
}
function changeEquipmentEditor(field){
 const {dataset}=field;
 if(field.id==='equipmentEditorItem')fillEquipmentEditor();
 else if(dataset.editorWeaponMove!==undefined)equipmentEditorWeapon.moves[Number(dataset.editorWeaponMove)]=field.value||null;
 else if(dataset.editorWeaponType!==undefined||dataset.editorWeaponKind!==undefined)changeEditorWeapon(field);
 else if(dataset.equipmentEditorStat!==undefined)changeEditorStat(field);
 else if(dataset.equipmentEditorValue!==undefined)changeEditorValue(field);
}
// Each Stat can only be raised once: a new line takes the first one left.
function changeEditorBonuses(button){
 if(button.hasAttribute('data-add-editor-bonus')){
  const stat=STAT_NAMES.find(name=>!equipmentEditorBonuses.some(bonus=>bonus.stat===name));
  if(stat)equipmentEditorBonuses.push({stat,value:1});
 }else{
  equipmentEditorBonuses.splice(Number(button.dataset.removeEditorBonus),1);
 }
 renderEquipmentEditorBonuses();
}

const equipmentCardDialog=$('equipmentCardDialog');
equipmentCardDialog.addEventListener('click',event=>{
 if(event.target===equipmentCardDialog||event.target.closest('[data-close-equipment-editor]'))equipmentCardDialog.close();
});
equipmentCardDialog.addEventListener('close',()=>{equipmentEditorCardId=null;});
equipmentCardDialog.addEventListener('click',event=>{
 const button=event.target.closest('[data-add-editor-bonus],[data-remove-editor-bonus]');
 if(button)changeEditorBonuses(button);
});
equipmentCardDialog.addEventListener('change',event=>changeEquipmentEditor(event.target));
$('equipmentCardForm').addEventListener('submit',event=>{
 event.preventDefault();
 saveEquipmentEditor();
});
