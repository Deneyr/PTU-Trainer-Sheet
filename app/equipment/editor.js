// The window that creates or changes a gear card.
let equipmentEditorCardId=null;
// What the card gives, a line each: {kind, name, id, value, terrains, options}. name: the Stat, the Skill, or the text typed for an element.
let equipmentEditorGifts=[];
/* The kinds of these lines. options: the names to choose from, once each. names: the id of the list of names to search in.
 * max: the highest value. called: what an element is, in a message. type: the list of an Edge or a Feature, which can ask for options. */
const GIFT_FIELDS={
 stat:{options:()=>STAT_NAMES,max:100},
 skill:{options:()=>SKILLS.map(([name])=>name),max:RANKS.length-1},
 capability:{names:'gearCapabilityNames',called:'a Capability',max:100},
 edge:{names:'gearEdgeNames',called:'an Edge',type:'edges'},
 feature:{names:'gearFeatureNames',called:'a General Feature',type:'features'},
 ability:{names:'gearAbilityNames',called:'an Ability'},
 move:{names:'moveNames',called:'a Move'}
};
let equipmentEditorWeapon=null;
// How the card looks: the icon or the picture the player chose, and whether the gallery is open.
let equipmentEditorLook={icon:'',image:'',isOpen:false};
// A picture is made this small, in pixels: a card shows it far smaller.
const GEAR_PICTURE_SIZE=160;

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
// The card as it will look, and the three ways to choose it. The automatic one follows the item, the Weapon and the category.
function renderEquipmentEditorLook(){
 const {icon,image,isOpen}=equipmentEditorLook,categoryId=$('equipmentEditorCategory').value,art=$('equipmentEditorArt');
 const draft={icon,image,categoryId,itemId:editorItem()?.item.id,weapon:equipmentEditorWeapon},used=image?'picture':icon||isOpen?'gallery':'auto';
 art.className=`deck-medal tone-${gearTone(categoryId)}`;
 art.innerHTML=gearArt(draft);
 document.querySelectorAll('[data-editor-look]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.editorLook===used)));
 const choice=name=>`<button type="button" data-editor-icon="${name}" aria-pressed="${name===icon}" aria-label="${name.replaceAll('-',' ')}"
  title="${name.replaceAll('-',' ')}">${gameIcon(name)}</button>`;
 $('equipmentEditorGallery').innerHTML=isOpen?window.PTU_ICONS.gallery.map(choice).join(''):'';
}
function changeEditorLook({dataset}){
 const {editorLook:look,editorIcon:icon}=dataset;
 if(look==='picture'){$('equipmentEditorPicture').click();return;}
 if(icon)equipmentEditorLook={icon,image:'',isOpen:true};
 else if(look==='gallery')equipmentEditorLook={...equipmentEditorLook,isOpen:!equipmentEditorLook.isOpen};
 else equipmentEditorLook={icon:'',image:'',isOpen:false};
 renderEquipmentEditorLook();
 if(icon)document.querySelector(`[data-editor-icon="${icon}"]`).focus();
}
async function readGearPicture(field){
 const image=await compressImage(field.files?.[0],GEAR_PICTURE_SIZE,GEAR_PICTURE_SIZE,{fallback:'image/png'});
 field.value='';
 if(!image)return;
 equipmentEditorLook={icon:'',image,isOpen:false};
 renderEquipmentEditorLook();
}
// Starts the card from the item: whatever the player already wrote is kept.
function fillEquipmentEditor(){
 const item=editorItem()?.item;
 renderEquipmentEditorVariant();
 if(!item)return;
 if(!$('equipmentEditorName').value.trim())$('equipmentEditorName').value=item.name;
 const category=$('equipmentEditorCategory'),ids=gearCategories().map(({id})=>id);
 const open=item.slots.map(label=>EQUIPMENT_SLOTS.find(slot=>slot.label===label).id).filter(id=>ids.includes(id));
 if(!category.value&&open.length)category.value=open[0];
 if(item.weaponType&&!equipmentEditorWeapon){
  equipmentEditorWeapon={type:item.weaponType,arcane:!!item.arcane,moves:window.PTUEquipmentEngine.weaponMoveList(item.weaponMoves)};
  renderEquipmentEditorWeapon();
 }
}
function giftElement({kind,name}){
 const {names,type}=GIFT_FIELDS[kind];
 if(type)return gearChoices(type).find(item=>sameName(item.name,name));
 return names?listElement(kind,{name}):undefined;
}
// The options that an Edge or a Feature asks for: optionFields().
function giftOptionFields(gift){
 const {type}=GIFT_FIELDS[gift.kind],element=type&&giftElement(gift);
 return element?optionFields(type,element):[];
}
// A Stat, a Skill and a Capability with a figure have a value.
function giftHasValue(gift){return Boolean(GIFT_FIELDS[gift.kind].options||giftElement(gift)?.value);}
function renderEquipmentEditorGifts(){
 $('equipmentEditorGifts').innerHTML=equipmentEditorGifts.map(giftRow).join('')
  ||'<p class="equipment-editor-no-gifts">Nothing added yet.</p>';
 for(const [kind,{options}] of Object.entries(GIFT_FIELDS)){
  if(options)document.querySelector(`[data-add-gift="${kind}"]`).disabled=!unusedGiftNames(kind).length;
 }
}
// The Stats or Skills that no other line has.
function unusedGiftNames(kind,own){
 const used=equipmentEditorGifts.filter(gift=>gift.kind===kind&&gift!==own).map(({name})=>name);
 return GIFT_FIELDS[kind].options().filter(name=>!used.includes(name));
}
function giftRow(gift,index){
 const {kind,name,value}=gift,{options,names,max}=GIFT_FIELDS[kind],label=kind.toUpperCase(),hasValue=giftHasValue(gift);
 const place=`id="equipmentEditorGift${index}" data-gift-name="${index}" aria-label="${label}"`;
 const field=options?`<select ${place}>${unusedGiftNames(kind,gift).map(option=>optionTag(option,option,{selected:option===name})).join('')}</select>`
  :`<input type="text" list="${names}" autocomplete="off" placeholder="Search…" value="${esc(name)}" ${place}>`;
 const valueField=`<input type="number" min="1" max="${max}" step="1" value="${value}" data-gift-value="${index}"
  aria-label="Increase of ${esc(name)}">`,remove=`<button class="inventory-remove" type="button" data-remove-gift="${index}"
  aria-label="Remove ${esc(name||label)}">×</button>`;
 const look=classNames('equipment-gift-row',!hasValue&&'is-wide');
 return `<div class="${look}"><span class="equipment-gift-kind" aria-hidden="true">${label}</span>${field}${hasValue?valueField:''}`
  +`${remove}${giftTerrains(gift,index)}${giftOptions(gift,index)}</div>`;
}
// Naturewalk always names its terrains (Core p. 306).
function giftTerrains(gift,index){
 const box=terrain=>`<label class="check-field"><input type="checkbox" value="${esc(terrain)}" data-gift-terrain="${index}"
  ${gift.terrains.includes(terrain)?'checked':''}> ${esc(terrain)}</label>`;
 const terrains=giftElement(gift)?.terrains;
 return terrains?`<div class="equipment-gift-terrains">${terrains.map(box).join('')}</div>`:'';
}
// The options of an Edge or a Feature are chosen for the card, once for all.
function giftOptions(gift,index){
 const field=({key,caption,names,list},place)=>{
  const id=giftOptionId(index,place),data=`id="${id}" data-gift-option="${index}" data-option-key="${key}"`,value=gift.options[key]||'';
  const choices=()=>names.map(name=>optionTag(name,name,{selected:name===value})).join('');
  const select=()=>`<select ${data}><option value="">CHOOSE…</option>${choices()}</select>`;
  const text=()=>`<input type="text" maxlength="60" autocomplete="off" ${list?`list="${list}"`:''} ${data} value="${esc(value)}">`;
  return `<label class="form-field"><span>${esc(caption)}</span>${names?select():text()}</label>`;
 };
 const fields=giftOptionFields(gift);
 return fields.length?`<div class="equipment-gift-options">${fields.map(field).join('')}</div>`:'';
}
function giftOptionId(index,place){return `equipmentEditorGift${index}Option${place}`;}
// The lines of a saved card. An element renamed since has its new name.
function giftLines(card){
 const stats=(card?.bonuses||[]).map(({stat,value})=>({kind:'stat',name:stat,value,terrains:[],options:{}}));
 const nameOf=({kind,id,name})=>id&&listElement(kind,{id})?.name||name;
 return [...stats,...(card?.gives||[]).map(gift=>({value:1,...gift,name:nameOf(gift),terrains:[...(gift.terrains||[])],options:{...gift.options}}))];
}
/* The lines, as the card keeps them. An element that only another rules version has is kept while its line isn't changed. */
function savedGifts(){
 const stats=equipmentEditorGifts.filter(({kind})=>kind==='stat').map(({name,value})=>({stat:name,value}));
 const gives=equipmentEditorGifts.filter(({kind})=>kind!=='stat').map(gift=>{
  const {kind,name,id,value,terrains,options}=gift,element=giftElement(gift);
  if(kind==='skill')return {kind,name,value};
  if(!element)return {kind,name,id,value,terrains,options};
  if(GIFT_FIELDS[kind].type)return {kind,id:element.id,name:element.name,options};
  return {kind,id:element.id,name:element.name,...(element.value&&{value}),...(element.terrains&&{terrains})};
 });
 return {bonuses:stats,gives};
}
// What is wrong in a line: [message, id of its field], or null.
function giftProblem(gift,index){
 const {kind,name,id,terrains,options:chosen}=gift,fieldId=`equipmentEditorGift${index}`,element=giftElement(gift);
 const {options,called,type}=GIFT_FIELDS[kind];
 if(options)return null;
 if(!element&&type&&listElement(kind,{name}))return [`${name} can’t be given by gear: add what it gives instead.`,fieldId];
 if(!element&&!id)return [name?`“${name}” is not ${called} of these rules.`:`Choose ${called}, or remove its line.`,fieldId];
 if(element?.terrains&&!terrains.length)return [`Choose the terrains of ${element.name}.`,fieldId];
 const missing=giftOptionFields(gift).findIndex(({key})=>!chosen[key]);
 if(missing>=0)return [`Choose what ${element.name} asks for.`,giftOptionId(index,missing)];
 const values=Object.values(chosen);
 if(new Set(values).size<values.length)return [`Choose different options for ${element.name}.`,giftOptionId(index,0)];
 // What can be taken several times is given again with other options.
 const isSame=other=>sameName(other.name,name)&&!(element?.repeatable&&JSON.stringify(other.options)!==JSON.stringify(chosen));
 const isTwice=equipmentEditorGifts.some((other,place)=>place<index&&other.kind===kind&&isSame(other));
 return isTwice?[`${name} is already given by another line.`,fieldId]:null;
}

// ---------- Opening and saving it

function openEquipmentEditor(cardId=null){
 const card=cardId?getCustomEquipment(cardId):null;
 if(cardId&&!card)return;
 if(!card&&state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){
  alert(`A maximum of ${window.PTUEquipmentEngine.MAX_CARDS} equipment cards is supported.`);
  return;
 }
 const categories=gearCategories();
 if(!categories.length){
  alert('Add or restore an equipment socket before creating a categorized card.');
  return;
 }
 equipmentEditorCardId=card?.id||null;
 equipmentEditorGifts=giftLines(card);
 equipmentEditorWeapon=card?.weapon?structuredClone(card.weapon):null;
 if(!$('gearNames').options.length)$('gearNames').innerHTML=nameOptions(catalogFor('items').filter(item=>item.slots));
 fillGiftNames();
 $('equipmentEditorItem').value=gearItem(card)?.name||'';
 renderEquipmentEditorVariant(card?.itemVariant);
 renderEquipmentEditorWeapon();
 $('equipmentCardDialogTitle').textContent=card?'Edit Equipment':'Create Equipment';
 $('equipmentEditorName').value=card?.name||'';
 $('equipmentEditorDescription').value=card?.description||'';
 fillEditorCategory(card,categories);
 equipmentEditorLook={icon:card?.icon||'',image:card?.image||'',isOpen:Boolean(card?.icon)};
 renderEquipmentEditorLook();
 $('equipmentEditorError').hidden=true;
 $('equipmentCardForm').querySelector('[type=submit]').textContent=card?'SAVE CHANGES':'SAVE EQUIPMENT';
 renderEquipmentEditorGifts();
 $('equipmentCardDialog').showModal();
 $('equipmentEditorName').focus();
}
// The names to search in, once for each rules version: useRules() empties these lists.
function fillGiftNames(){
 const lists={
  gearAbilityNames:()=>catalogFor('abilities'),gearCapabilityNames:()=>catalogFor('capabilities'),
  gearEdgeNames:()=>gearChoices('edges'),gearFeatureNames:()=>gearChoices('features')
 };
 for(const [id,elements] of Object.entries(lists)){
  if(!$(id).options.length)$(id).innerHTML=nameOptions(elements().filter(element=>!element.placeholder));
 }
}
// The categories are those of the sockets of the Trainer. An equipped card keeps its own.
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
 if(!gearCategories().some(({id})=>id===categoryId))return ['Choose a category that still has a visible socket.','equipmentEditorCategory'];
 if($('equipmentEditorItem').value.trim()&&!found){
  return ['This item is not in the books. Leave the field empty for your own design.','equipmentEditorItem'];
 }
 const needsStat=found?.item.equipped?.statBonus&&!$('equipmentEditorVariant').value;
 if(needsStat)return [`Choose the Stat of the ${found.item.name}.`,'equipmentEditorVariant'];
 if(equippedSlot&&categoryId!==current.categoryId)return ['Unequip this card before changing its category.',null];
 return equipmentEditorGifts.map(giftProblem).find(Boolean)||null;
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
 const id=current?.id||createCustomEquipmentId(),{icon,image}=equipmentEditorLook,ids=gearCategories().map(category=>category.id);
 const card={
  id,name,description,categoryId,...savedGifts(),itemId:found?.item.id,
  itemVariant:found?$('equipmentEditorVariant').value:'',weapon:equipmentEditorWeapon,icon,image
 };
 const normalized=window.PTUEquipmentEngine.normalizeCards([card],ids,ids[0])[0];
 if(current)state.equipmentCards[state.equipmentCards.indexOf(current)]=normalized;
 else state.equipmentCards.push(normalized);
 if(equippedSlot)state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,equippedSlot,id,twoHandedIds());
 refreshEquipmentEffects();
 equipmentCardDialog.close();
 // The card can be edited from the tab of what it gives too.
 const isShown=button=>button.getClientRects().length>0;
 requestAnimationFrame(()=>{
  const edit=[...document.querySelectorAll(`[data-edit-custom-equipment="${id}"]`)].find(isShown);
  // A card that was just created is folded.
  if(edit)edit.focus();
  else focusGearCard(id);
 });
}

// ---------- What its fields do

// The Moves of the other kind of Weapon are not the same.
function changeEditorWeapon({dataset,value}){
 if(dataset.editorWeaponKind!==undefined)equipmentEditorWeapon={...equipmentEditorWeapon,arcane:value==='arcane',moves:[null,null]};
 else equipmentEditorWeapon=value?{arcane:false,moves:[null,null],...equipmentEditorWeapon,type:value}:null;
 renderEquipmentEditorWeapon();
}
// Another element can ask for a value, terrains or options: its line is then drawn again.
function changeGiftName({value,id,dataset}){
 const gift=equipmentEditorGifts[Number(dataset.giftName)],{options}=GIFT_FIELDS[gift.kind];
 const fields=()=>`${giftHasValue(gift)} ${giftElement(gift)?.terrains}`,before=fields();
 const hadOptions=giftOptionFields(gift).length>0;
 Object.assign(gift,{name:value.trim(),id:undefined,options:{}});
 if(!options&&fields()===before&&!hadOptions&&!giftOptionFields(gift).length)return;
 renderEquipmentEditorGifts();
 $(id).focus();
}
// A value out of its limits is refused.
function changeGiftValue(field){
 const gift=equipmentEditorGifts[Number(field.dataset.giftValue)],value=Number(field.value);
 if(Number.isInteger(value)&&value>=1&&value<=GIFT_FIELDS[gift.kind].max)gift.value=value;
 else field.value=String(gift.value);
}
function changeGiftTerrain({value,checked,dataset}){
 const gift=equipmentEditorGifts[Number(dataset.giftTerrain)];
 gift.terrains=checked?[...gift.terrains,value]:gift.terrains.filter(terrain=>terrain!==value);
}
function changeGiftOption({value,dataset}){
 const {options}=equipmentEditorGifts[Number(dataset.giftOption)],text=value.trim();
 if(text)options[dataset.optionKey]=text;
 else delete options[dataset.optionKey];
}
function changeEquipmentEditor(field){
 const {dataset}=field;
 if(field.id==='equipmentEditorPicture'){readGearPicture(field);return;}
 if(field.id==='equipmentEditorItem')fillEquipmentEditor();
 else if(dataset.editorWeaponMove!==undefined)equipmentEditorWeapon.moves[Number(dataset.editorWeaponMove)]=field.value||null;
 else if(dataset.editorWeaponType!==undefined||dataset.editorWeaponKind!==undefined)changeEditorWeapon(field);
 else if(dataset.giftName!==undefined)changeGiftName(field);
 else if(dataset.giftValue!==undefined)changeGiftValue(field);
 else if(dataset.giftTerrain!==undefined)changeGiftTerrain(field);
 else if(dataset.giftOption!==undefined)changeGiftOption(field);
 if(field.id.startsWith('equipmentEditor')||dataset.editorWeaponType!==undefined)renderEquipmentEditorLook();
}
// A new line takes the first Stat or Skill left, or waits for the name of an element.
function changeEditorGifts({dataset}){
 const {addGift:kind,removeGift}=dataset;
 if(kind)equipmentEditorGifts.push({kind,name:GIFT_FIELDS[kind].options?unusedGiftNames(kind)[0]:'',value:1,terrains:[],options:{}});
 else equipmentEditorGifts.splice(Number(removeGift),1);
 renderEquipmentEditorGifts();
 if(kind)$(`equipmentEditorGift${equipmentEditorGifts.length-1}`).focus();
}

const equipmentCardDialog=$('equipmentCardDialog');
equipmentCardDialog.addEventListener('click',event=>{
 if(event.target===equipmentCardDialog||event.target.closest('[data-close-equipment-editor]'))equipmentCardDialog.close();
});
equipmentCardDialog.addEventListener('close',()=>{equipmentEditorCardId=null;});
equipmentCardDialog.addEventListener('click',event=>{
 const button=event.target.closest('[data-add-gift],[data-remove-gift]');
 if(button)changeEditorGifts(button);
 const look=event.target.closest('[data-editor-look],[data-editor-icon]');
 if(look)changeEditorLook(look);
});
equipmentCardDialog.addEventListener('change',event=>changeEquipmentEditor(event.target));
$('equipmentCardForm').addEventListener('submit',event=>{
 event.preventDefault();
 saveEquipmentEditor();
});
