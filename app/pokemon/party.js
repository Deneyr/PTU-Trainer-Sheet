// The Pokémons & Party tab: the party, the storage and the party on the Trainer tab. The dossier of the selected Pokémon is in dossier.js.

// ---------- The storage

function pokemonStorageBoxCount(){return Math.max(1,Math.ceil(state.pokemonStorage.length/STORAGE_BOX_SIZE));}
function renderPokemonStorage(){
 const boxCount=pokemonStorageBoxCount();
 selectedStorageBoxIndex=Math.min(selectedStorageBoxIndex,boxCount-1);
 const label=`BOX ${selectedStorageBoxIndex+1}`,start=selectedStorageBoxIndex*STORAGE_BOX_SIZE;
 const box=state.pokemonStorage.slice(start,start+STORAGE_BOX_SIZE),selectedId=selectedPokemon()?.id;
 $('pokemonStorageTabs').hidden=boxCount<2;
 $('pokemonStorageTabs').innerHTML=Array.from({length:boxCount},(_,index)=>storageTabMarkup(index)).join('');
 $('pokemonStorageList').setAttribute('aria-labelledby',`pokemonStorageTab-${selectedStorageBoxIndex}`);
 $('storageBoxName').textContent=label;
 $('storageSummary').textContent=`${box.length} / ${STORAGE_BOX_SIZE}`;
 $('storageCount').textContent=`${box.length} / ${STORAGE_BOX_SIZE} (${label})`;
 $('pokemonStorageList').innerHTML=box.map((id,index)=>storageEntryMarkup(id,start+index,id===selectedId)).join('')
  ||'<p class="pokemon-storage-empty">No Pokémon in this box. Drop one here to store it.</p>';
}
// The tabs of the boxes follow the keyboard pattern of a tab list: only the active one is in the tab order.
function storageTabMarkup(index){
 const selected=index===selectedStorageBoxIndex;
 return `<button class="pokemon-storage-tab ${selected?'is-active':''}" type="button" role="tab" id="pokemonStorageTab-${index}" `
  +`aria-selected="${selected}" aria-controls="pokemonStorageList" tabindex="${selected?'0':'-1'}" data-storage-box="${index}">`
  +`BOX ${index+1}</button>`;
}
// slot: the place of the Pokémon in the whole storage.
function storageEntryMarkup(id,slot,selected){
 const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name;
 const attributes=`draggable="true" data-drag-pokemon="${esc(id)}" data-storage-slot="${slot}" data-select-pokemon="${esc(id)}" `
  +`data-focus-key="storage-${esc(id)}" aria-pressed="${selected}" aria-label="Select ${esc(name)}, ${esc(view.name)}, level ${view.level}"`;
 const mark=`<span class="storage-mon-mark ${typeClass(view.types[0])}">${pokemonArt(view,true)}</span>`;
 return `<button class="pokemon-storage-entry ${selected?'is-selected':''}" type="button" ${attributes}>${panelScenery(view.types)}${mark}`
  +`<strong>${esc(name)}${shinyMark(view.pokemon)}</strong><small>Lv.${view.level}</small></button>`;
}
// A click on the tab of a box keeps the focus on it.
function chooseStorageBox(index){
 if(selectPokemonStorageBox(index))$(`pokemonStorageTab-${selectedStorageBoxIndex}`).focus();
}
function selectPokemonStorageBox(index){
 if(!Number.isInteger(index)||index<0||index>=pokemonStorageBoxCount())return false;
 selectedStorageBoxIndex=index;
 renderPokemonStorage();
 return true;
}

// ---------- The party on the Trainer tab

function renderHudParty(){
 const selectedId=selectedPokemon()?.id;
 $('hudPartyCount').textContent=String(state.pokemonParty.length);
 $('hudPartyList').innerHTML=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>{
  const pokemon=pokemonById(state.pokemonParty[index]);
  return pokemon?hudPartyCard(pokemon,pokemon.id===selectedId):hudEmptyCard(index);
 }).join('');
}
function hudEmptyCard(index){
 const copy=`<strong>EMPTY SLOT</strong><small>${state.pokemonStorage.length?'ADD FROM STORAGE':'NEW POKÉMON'}</small>`;
 return `<button class="hud-party-card is-empty" type="button" ${emptySlotAction()} aria-label="Add a Pokémon to party slot ${index+1}">`
  +`<span class="hud-party-art is-empty" aria-hidden="true">＋</span><span class="hud-party-copy">${copy}</span></button>`;
}
function hudPartyCard(pokemon,selected){
 const view=pokemonView(pokemon),{name,level,types,hp,hpLimit}=view,label=pokemon.nickname||name;
 const art=`<span class="hud-party-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}</span>`;
 const tags=`<span class="hud-party-tags">${types.map(pokemonTypeTag).join('')}</span>`;
 const copy=`<span class="hud-party-copy"><strong>${esc(label)}</strong><small>Lv. ${level} · HP ${hp}/${hpLimit}</small>${tags}</span>`;
 return `<button class="hud-party-card ${selected?'is-selected':''}" type="button" data-select-pokemon="${esc(pokemon.id)}" `
  +`aria-pressed="${selected}" aria-label="Select ${esc(label)}, level ${level}">${art}${copy}</button>`;
}
// An empty place takes the first Pokémon of the box shown, or opens the creation of a new one.
function emptySlotAction(){return state.pokemonStorage.length?'data-add-from-storage':'data-new-pokemon';}

// ---------- Moving and changing a Pokémon

function addPartyPokemonFromStorage(){
 const first=state.pokemonStorage[selectedStorageBoxIndex*STORAGE_BOX_SIZE]||state.pokemonStorage[0];
 movePokemon(first,'party',state.pokemonParty.length);
}
function movePokemon(id,list,index){
 const roster=pokemonEngine.move(pokemonRoster(),id,list,index);
 if(!roster)return false;
 setPokemonRoster(roster);
 selectedPokemonId=id;
 const stored=state.pokemonStorage.indexOf(id);
 if(stored>=0)selectedStorageBoxIndex=Math.floor(stored/STORAGE_BOX_SIZE);
 renderPokemonParty();refreshPrerequisiteViews();save();
 return true;
}
// The Tutor Points paid for TM Moves stay paid once a Move is forgotten or becomes natural. Trying Moves in the open list costs nothing more.
function updatePokemon(id,changes){
 const current=pokemonById(id),tmPoints=learnDialog.open?learnPaid:pokemonLearning(pokemonView(current)).tutor.tm;
 // A form belongs to one species: evolving or choosing another one ends it.
 changes={tmPoints,...(changes.speciesId&&changes.speciesId!==current.speciesId&&{form:'',formAbility:''}),...changes};
 const pokemon=state.pokemon.map(pokemon=>pokemon.id===id?{...pokemon,...changes}:pokemon);
 state.pokemon=pokemonEngine.normalizeRoster({...pokemonRoster(),pokemon}).pokemon;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
function selectPokemon(id){
 if(!pokemonById(id))return;
 selectedPokemonId=id;
 renderPokemonParty();
}
// TO STORAGE or TO PARTY: the Pokémon goes at the end of the other list.
function switchPokemonPlace(pokemon){
 const list=state.pokemonParty.includes(pokemon.id)?'storage':'party';
 movePokemon(pokemon.id,list,pokemonRoster()[list].length);
}
function releasePokemon(pokemon){
 if(!confirm(`Release ${pokemon.nickname||pokemonView(pokemon).name}? Its record is deleted.`))return;
 setPokemonRoster(pokemonEngine.release(pokemonRoster(),pokemon.id));
 renderPokemonParty();refreshPrerequisiteViews();save();
}
// A Stat point is added only while some are left to spend.
function stepPokemonStat(pokemon,stat,delta){
 const {used,points}=pokemonView(pokemon),added=(pokemon.statPoints[stat]||0)+delta;
 if(added>=0&&(delta<0||used<points))updatePokemon(pokemon.id,{statPoints:{...pokemon.statPoints,[stat]:added}});
}
// An Injury lowers the Hit Points to its new limit, and healing it doesn't give them back (Core p. 250).
function changePokemonCounter(pokemon,key,delta){
 const value=pokemon[key]+delta,{maxHp}=pokemonView(pokemon);
 const damage=Math.max(pokemon.damage,maxHp-pokemonEngine.injuredHitPoints(maxHp,Math.max(pokemon.injuries,value)));
 updatePokemon(pokemon.id,{[key]:value,...(key==='injuries'&&{damage})});
}
// The Hit Points or the Experience typed on the dossier. An empty or wrong value puts back the one before.
function changePokemonValue(field){
 const key=field.dataset.pokemonValue,pokemon=selectedPokemon(),value=Number(field.value);
 if(field.value===''||!Number.isFinite(value)){renderPokemonParty();return;}
 if(key==='experience')gainExperience(pokemon,value-pokemon.experience);
 else{
  const {maxHp,hpLimit}=pokemonView(pokemon);
  updatePokemon(pokemon.id,{damage:maxHp-Math.min(hpLimit,Math.floor(value))});
 }
}
// Phase Shift changes the species as an evolution would, but keeps the Stats, Abilities and Moves.
function shiftPokemon(pokemon,speciesId){
 evolvePokemon(pokemon,{species:listElement('species',{id:speciesId})},{restat:false,abilityPlaces:[],moves:[]});
}
function openPokemonEntry(pokemon){
 const {name,species}=pokemonView(pokemon);
 openRules(`<section class="feature-rules"><h3>${esc(name)}</h3>${speciesRulesMarkup(species)}</section>`);
}

// ---------- Drawing the tab

// A click replaces the controls of the tab: the one in use keeps the focus.
function renderPokemonParty(){
 const key=document.activeElement?.dataset?.focusKey,selected=selectedPokemon(),view=selected&&pokemonView(selected);
 selectedPokemonId=selected?.id||'';
 renderPartyCounts(view?(selected.nickname||view.name).toUpperCase():null);
 const slots=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>partySlotMarkup(pokemonById(state.pokemonParty[index]),index));
 $('partyDeckSlots').innerHTML=slots.join('');
 $('partyManagement').classList.toggle('has-pokemon',Boolean(view));
 if(view)renderPokemonPanels(view);
 else clearPokemonPanels();
 renderPokemonStorage();renderHudParty();
 if(key)document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
// title: the name of the selected Pokémon, or null when there is none.
function renderPartyCounts(title){
 const count=`${state.pokemonParty.length} / ${pokemonEngine.PARTY_LIMIT}`;
 $('partyCount').textContent=`${count} POKÉMON`;
 $('partyDeckCount').textContent=`(${count})`;
 $('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 $('selectedPokemonName').textContent=title??'NONE';
 $('dossierPokemonName').textContent=title??'';
}
// Poké Edges and Features are bought for good: they are judged without the form of the Scene.
function renderPokemonPanels(view){
 const learning=pokemonLearning(view),lasting=lastingView(view),kept=lasting===view?learning:pokemonLearning(lasting);
 const {moves,tutor}=learning;
 $('pokemonDossier').innerHTML=dossierMarkup(view,learning);
 $('pokemonContest').innerHTML=contestMarkup(view);
 $('pokemonMoveGrid').innerHTML=pokemonMovesMarkup(view,learning);
 $('pokemonMovesNote').textContent=`${moves.count} / ${moves.limit} · TM/TUTOR ${moves.taught} / ${moves.taughtLimit}`;
 $('pokemonAbilitiesContent').innerHTML=pokemonAbilitiesMarkup(view,learning);
 $('pokemonSkillsContent').innerHTML=pokemonSkillsMarkup(view,learning);
 $('pokeEdgesContent').innerHTML=pokeEdgesMarkup(lasting,kept);
 $('pokeEdgesNote').textContent=`${tutor.left} / ${tutor.total} TUTOR POINTS LEFT`;
 $('pokemonFeaturesContent').innerHTML=featureUsesMarkup(lasting,kept);
}
function clearPokemonPanels(){
 $('pokemonDossier').innerHTML='<div class="pokemon-empty"><strong>No Pokémon yet</strong>'
  +'<p>Choose a species in the Pokédex search, or start from an empty form.</p>'
  +'<button type="button" class="pokemon-action is-primary" data-new-pokemon>＋ NEW POKÉMON</button></div>';
 const panels=['pokemonContest','pokemonMoveGrid','pokemonAbilitiesContent','pokemonSkillsContent','pokeEdgesContent','pokemonFeaturesContent'];
 for(const id of panels)$(id).innerHTML='';
 for(const id of ['pokemonMovesNote','pokeEdgesNote'])$(id).textContent='';
}
function partySlotMarkup(pokemon,index){
 if(!pokemon)return emptyPartySlotMarkup(index);
 const view=pokemonView(pokemon),{name,level,types,hp,hpLimit,progress}=view,selected=pokemon.id===selectedPokemon().id;
 const experience=progress.next===null?'MAX':`${pokemon.experience}/${progress.next}`;
 const attributes=`draggable="true" data-drag-pokemon="${esc(pokemon.id)}" data-party-slot="${index}" data-select-pokemon="${esc(pokemon.id)}" `
  +`data-focus-key="party-${esc(pokemon.id)}" aria-pressed="${selected}" `
  +`aria-label="Select ${esc(pokemon.nickname||name)}, ${esc(name)}, level ${level}"`;
 const art=`<span class="party-slot-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}${formMark(view)}</span>`;
 const nickname=pokemon.nickname?`<small>${esc(pokemon.nickname)}</small>`:'';
 const marks=`${genderMark(pokemon)}${shinyMark(pokemon)}`;
 const copy=`<span class="party-slot-copy"><strong>${esc(name)}</strong><small class="party-slot-level">Lv. ${level}${marks}</small>`
  +`${nickname}<small>HP ${hp}/${hpLimit}</small><small>Exp ${experience}</small></span>`;
 const foot=`<span class="party-slot-foot"><span class="party-slot-tags">${types.map(pokemonTypeTag).join('')}</span>`
  +`<small>Held: ${esc(pokemon.heldItem||'None')}</small></span>`;
 return `<button class="party-deck-slot ${selected?'is-selected':''}" type="button" ${attributes}>${panelScenery(types)}${art}${copy}${foot}`
  +'<span class="party-capture-mark" aria-hidden="true"></span></button>';
}
function emptyPartySlotMarkup(index){
 const label=state.pokemonStorage.length?'+ ADD FROM STORAGE':'+ NEW POKÉMON';
 return `<button class="party-deck-slot is-empty" type="button" data-party-slot="${index}" ${emptySlotAction()} `
  +`aria-label="Add a Pokémon to party slot ${index+1}, or drop one here"><span class="party-empty-plus" aria-hidden="true">＋</span>`
  +`<span class="party-empty-copy">[${label}]</span></button>`;
}

// ---------- Dragging a Pokémon

// Where a dragged Pokémon would go. One of the party dropped on a box joins its end; inside the storage, two Pokémon swap.
let draggedPokemonId=null;
function pokemonDropTarget(element){
 const places='[data-party-slot],[data-storage-slot],[data-storage-drop-box],[data-storage-box]';
 const target=element instanceof Element?element.closest(places):null;
 if(!target||!draggedPokemonId)return null;
 if(target.dataset.partySlot!==undefined)return {target,list:'party',index:Number(target.dataset.partySlot)};
 if(target.dataset.storageSlot!==undefined&&state.pokemonStorage.includes(draggedPokemonId)){
  return {target,list:'storage',index:Number(target.dataset.storageSlot)};
 }
 return {target:target.closest('[data-storage-drop-box]')||target,list:'storage',index:state.pokemonStorage.length};
}
function allowedPokemonDrop(element){
 const place=pokemonDropTarget(element);
 return place&&pokemonEngine.move(pokemonRoster(),draggedPokemonId,place.list,place.index)?place:null;
}
function markPokemonDropTarget(target){
 pokemonPartyView.querySelectorAll('.is-pokemon-drop-target').forEach(other=>{if(other!==target)other.classList.remove('is-pokemon-drop-target');});
 target?.classList.add('is-pokemon-drop-target');
}

// ---------- Listeners

// The buttons of the tab and of the party on the Trainer tab. Those of the Poké Edges and Features are handled by their own files.
function clickPartyButton(button){
 const {dataset}=button,pokemon=selectedPokemon();
 if(dataset.selectPokemon)selectPokemon(dataset.selectPokemon);
 else if('addFromStorage' in dataset)addPartyPokemonFromStorage();
 else if('newPokemon' in dataset)openPokemonForm(null,findSpecies($('pokedexName').value)?.name||'');
 else if(dataset.storageBox!==undefined)chooseStorageBox(Number(dataset.storageBox));
 else if('pokemonEntry' in dataset)openPokemonEntry(pokemon);
 else if(clickPokeEdge(button,pokemon)||clickFeatureUse(button,pokemon))return;
 else if('openTraining' in dataset)openTrainingDialog();
 else if('openNursery' in dataset)openNurseryDialog();
 else if('openCapture' in dataset)openCaptureDialog();
 else if(dataset.sceneForm)updatePokemon(pokemon.id,{form:dataset.sceneForm,formAbility:''});
 else if(dataset.shiftSpecies)shiftPokemon(pokemon,dataset.shiftSpecies);
 else if('endForm' in dataset)updatePokemon(pokemon.id,{form:'',formAbility:''});
 else if('grow' in dataset)openGrowthDialog();
 else if(dataset.learn)openLearnDialog(dataset.learn);
 else if('learnLatest' in dataset)learnLatestMoves(pokemon);
 else if(dataset.forget)toggleLearned(pokemon,dataset.forget,{id:dataset.learnId,name:dataset.learnName,choice:dataset.learnChoice});
 else if('editPokemon' in dataset)openPokemonForm(pokemon);
 else if('storePokemon' in dataset)switchPokemonPlace(pokemon);
 else if('releasePokemon' in dataset)releasePokemon(pokemon);
 else if(dataset.pokemonStat)stepPokemonStat(pokemon,dataset.pokemonStat,Number(dataset.delta));
 else if(dataset.pokemonCounter)changePokemonCounter(pokemon,dataset.pokemonCounter,Number(dataset.delta));
}
const pokemonPartyView=$('partyManagement');
for(const view of [pokemonPartyView,$('hudPartyList')])view.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('button'):null;
 if(button)clickPartyButton(button);
});
pokemonPartyView.addEventListener('change',({target})=>{
 if(changePokeEdge(target)||changeFeatureUse(target))return;
 if('formAbility' in target.dataset)updatePokemon(selectedPokemon().id,{formAbility:target.value});
 else if(target.dataset.pokemonValue)changePokemonValue(target);
});
// The arrows, Home and End move between the boxes.
pokemonPartyView.addEventListener('keydown',event=>{
 const target=event.target instanceof Element?event.target.closest('[data-storage-box]'):null;
 if(!target)return;
 const count=pokemonStorageBoxCount(),current=Number(target.dataset.storageBox);
 const next={ArrowRight:(current+1)%count,ArrowLeft:(current-1+count)%count,Home:0,End:count-1}[event.key];
 if(next===undefined)return;
 event.preventDefault();
 selectPokemonStorageBox(next);
 $(`pokemonStorageTab-${next}`).focus();
});
pokemonPartyView.addEventListener('dragstart',event=>{
 const source=event.target instanceof Element?event.target.closest('[data-drag-pokemon]'):null;
 if(!source)return;
 draggedPokemonId=source.dataset.dragPokemon;
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',draggedPokemonId);
 source.classList.add('is-dragging');
});
pokemonPartyView.addEventListener('dragend',()=>{
 draggedPokemonId=null;
 markPokemonDropTarget(null);
 pokemonPartyView.querySelectorAll('.is-dragging').forEach(source=>source.classList.remove('is-dragging'));
});
pokemonPartyView.addEventListener('dragover',event=>{
 const place=allowedPokemonDrop(event.target);
 markPokemonDropTarget(place?.target);
 if(!place)return;
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
});
pokemonPartyView.addEventListener('dragleave',event=>{if(!pokemonPartyView.contains(event.relatedTarget))markPokemonDropTarget(null);});
pokemonPartyView.addEventListener('drop',event=>{
 const place=allowedPokemonDrop(event.target);
 if(!place)return;
 event.preventDefault();
 movePokemon(draggedPokemonId,place.list,place.index);
});
