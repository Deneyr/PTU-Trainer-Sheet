// The Pokémons & Party tab: the party, the storage, the dossier of the selected Pokémon, and the party on the Trainer tab.
function pokemonStorageBoxCount(){return Math.max(1,Math.ceil(state.pokemonStorage.length/STORAGE_BOX_SIZE));}
function renderPokemonStorage(){
 const boxCount=pokemonStorageBoxCount();
 selectedStorageBoxIndex=Math.min(selectedStorageBoxIndex,boxCount-1);
 const label=`BOX ${selectedStorageBoxIndex+1}`,start=selectedStorageBoxIndex*STORAGE_BOX_SIZE,box=state.pokemonStorage.slice(start,start+STORAGE_BOX_SIZE),selectedId=selectedPokemon()?.id;
 $('pokemonStorageTabs').hidden=boxCount<2;
 $('pokemonStorageTabs').innerHTML=Array.from({length:boxCount},(_,index)=>{
  const selected=index===selectedStorageBoxIndex;
  return `<button class="pokemon-storage-tab ${selected?'is-active':''}" type="button" role="tab" id="pokemonStorageTab-${index}" aria-selected="${selected}" aria-controls="pokemonStorageList" tabindex="${selected?'0':'-1'}" data-storage-box="${index}">BOX ${index+1}</button>`;
 }).join('');
 $('pokemonStorageList').setAttribute('aria-labelledby',`pokemonStorageTab-${selectedStorageBoxIndex}`);
 $('storageBoxName').textContent=label;
 $('storageSummary').textContent=`${box.length} / ${STORAGE_BOX_SIZE}`;
 $('storageCount').textContent=`${box.length} / ${STORAGE_BOX_SIZE} (${label})`;
 $('pokemonStorageList').innerHTML=box.map((id,index)=>{
  const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name;
  return `<button class="pokemon-storage-entry ${id===selectedId?'is-selected':''}" type="button" draggable="true" data-drag-pokemon="${esc(id)}" data-storage-slot="${start+index}" data-select-pokemon="${esc(id)}" data-focus-key="storage-${esc(id)}" aria-pressed="${id===selectedId}" aria-label="Select ${esc(name)}, ${esc(view.name)}, level ${view.level}">${panelScenery(view.types)}<span class="storage-mon-mark ${typeClass(view.types[0])}">${pokemonArt(view,true)}</span><strong>${esc(name)}${shinyMark(view.pokemon)}</strong><small>Lv.${view.level}</small></button>`;
 }).join('')||'<p class="pokemon-storage-empty">No Pokémon in this box. Drop one here to store it.</p>';
}
function renderHudParty(){
 const selectedId=selectedPokemon()?.id;
 $('hudPartyCount').textContent=String(state.pokemonParty.length);
 $('hudPartyList').innerHTML=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>{
  const pokemon=pokemonById(state.pokemonParty[index]);
  if(!pokemon)return `<button class="hud-party-card is-empty" type="button" ${emptySlotAction()} aria-label="Add a Pokémon to party slot ${index+1}"><span class="hud-party-art is-empty" aria-hidden="true">＋</span><span class="hud-party-copy"><strong>EMPTY SLOT</strong><small>${state.pokemonStorage.length?'ADD FROM STORAGE':'NEW POKÉMON'}</small></span></button>`;
  const view=pokemonView(pokemon),{name,level,types,hp,hpLimit}=view,label=pokemon.nickname||name,selected=pokemon.id===selectedId;
  return `<button class="hud-party-card ${selected?'is-selected':''}" type="button" data-select-pokemon="${esc(pokemon.id)}" aria-pressed="${selected}" aria-label="Select ${esc(label)}, level ${level}"><span class="hud-party-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}</span><span class="hud-party-copy"><strong>${esc(label)}</strong><small>Lv. ${level} · HP ${hp}/${hpLimit}</small><span class="hud-party-tags">${types.map(pokemonTypeTag).join('')}</span></span></button>`;
 }).join('');
}
// An empty place takes the first Pokémon of the box shown, or opens the creation of a new one.
function emptySlotAction(){return state.pokemonStorage.length?'data-add-from-storage':'data-new-pokemon';}
function addPartyPokemonFromStorage(){movePokemon(state.pokemonStorage[selectedStorageBoxIndex*STORAGE_BOX_SIZE]||state.pokemonStorage[0],'party',state.pokemonParty.length);}
function movePokemon(id,list,index){
 const roster=pokemonEngine.move(pokemonRoster(),id,list,index);if(!roster)return false;
 setPokemonRoster(roster);selectedPokemonId=id;
 const stored=state.pokemonStorage.indexOf(id);if(stored>=0)selectedStorageBoxIndex=Math.floor(stored/STORAGE_BOX_SIZE);
 renderPokemonParty();refreshPrerequisiteViews();save();return true;
}
// The Tutor Points paid for TM Moves stay paid once a Move is forgotten or becomes natural. Trying Moves in the open list costs nothing more.
function updatePokemon(id,changes){
 const current=pokemonById(id),tmPoints=learnDialog.open?learnPaid:pokemonLearning(pokemonView(current)).tutor.tm;
 // A form belongs to one species: evolving or choosing another one ends it.
 changes={tmPoints,...(changes.speciesId&&changes.speciesId!==current.speciesId&&{form:'',formAbility:''}),...changes};
 state.pokemon=pokemonEngine.normalizeRoster({...pokemonRoster(),pokemon:state.pokemon.map(pokemon=>pokemon.id===id?{...pokemon,...changes}:pokemon)}).pokemon;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
function selectPokemon(id){if(pokemonById(id)){selectedPokemonId=id;renderPokemonParty();}}
// A click replaces the controls of the tab: the one in use keeps the focus.
function renderPokemonParty(){
 const key=document.activeElement?.dataset?.focusKey,selected=selectedPokemon(),view=selected&&pokemonView(selected),learning=view&&pokemonLearning(view),lasting=view&&lastingView(view),kept=lasting===view?learning:pokemonLearning(lasting);
 selectedPokemonId=selected?.id||'';
 const title=view?(selected.nickname||view.name).toUpperCase():'NONE',count=`${state.pokemonParty.length} / ${pokemonEngine.PARTY_LIMIT}`;
 $('partyCount').textContent=`${count} POKÉMON`;$('partyDeckCount').textContent=`(${count})`;$('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 $('selectedPokemonName').textContent=title;$('dossierPokemonName').textContent=view?title:'';
 $('partyDeckSlots').innerHTML=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>partySlotMarkup(pokemonById(state.pokemonParty[index]),index)).join('');
 $('partyManagement').classList.toggle('has-pokemon',Boolean(view));
 $('pokemonDossier').innerHTML=view?dossierMarkup(view,learning):'<div class="pokemon-empty"><strong>No Pokémon yet</strong><p>Choose a species in the Pokédex search, or start from an empty form.</p><button type="button" class="pokemon-action is-primary" data-new-pokemon>＋ NEW POKÉMON</button></div>';
 $('pokemonMoveGrid').innerHTML=view?pokemonMovesMarkup(view,learning):'';$('pokemonMovesNote').textContent=view?`${learning.moves.count} / ${learning.moves.limit} · TM/TUTOR ${learning.moves.taught} / ${learning.moves.taughtLimit}`:'';
 $('pokemonAbilitiesContent').innerHTML=view?pokemonAbilitiesMarkup(view,learning):'';
 $('pokemonSkillsContent').innerHTML=view?pokemonSkillsMarkup(view,learning):'';
 $('pokeEdgesContent').innerHTML=view?pokeEdgesMarkup(lasting,kept):'';$('pokeEdgesNote').textContent=view?`${learning.tutor.left} / ${learning.tutor.total} TUTOR POINTS LEFT`:'';
 $('pokemonFeaturesContent').innerHTML=view?featureUsesMarkup(lasting,kept):'';
 renderPokemonStorage();renderHudParty();
 if(key)document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
function partySlotMarkup(pokemon,index){
 if(!pokemon)return `<button class="party-deck-slot is-empty" type="button" data-party-slot="${index}" ${emptySlotAction()} aria-label="Add a Pokémon to party slot ${index+1}, or drop one here"><span class="party-empty-plus" aria-hidden="true">＋</span><span class="party-empty-copy">[${state.pokemonStorage.length?'+ ADD FROM STORAGE':'+ NEW POKÉMON'}]</span></button>`;
 const view=pokemonView(pokemon),{name,level,types,hp,hpLimit,progress}=view,selected=pokemon.id===selectedPokemon().id,experience=progress.next===null?'MAX':`${pokemon.experience}/${progress.next}`;
 return `<button class="party-deck-slot ${selected?'is-selected':''}" type="button" draggable="true" data-drag-pokemon="${esc(pokemon.id)}" data-party-slot="${index}" data-select-pokemon="${esc(pokemon.id)}" data-focus-key="party-${esc(pokemon.id)}" aria-pressed="${selected}" aria-label="Select ${esc(pokemon.nickname||name)}, ${esc(name)}, level ${level}">${panelScenery(types)}<span class="party-slot-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}${formMark(view)}</span><span class="party-slot-copy"><strong>${esc(name)}</strong><small class="party-slot-level">Lv. ${level}${genderMark(pokemon)}${shinyMark(pokemon)}</small>${pokemon.nickname?`<small>${esc(pokemon.nickname)}</small>`:''}<small>HP ${hp}/${hpLimit}</small><small>Exp ${experience}</small></span><span class="party-slot-foot"><span class="party-slot-tags">${types.map(pokemonTypeTag).join('')}</span><small>Held: ${esc(pokemon.heldItem||'None')}</small></span><span class="party-capture-mark" aria-hidden="true"></span></button>`;
}
// A value kept between two limits, with its marks and its buttons.
function pokemonCounterMarkup(key,label,value,max){
 const step=(delta,text)=>`<button type="button" data-pokemon-counter="${key}" data-delta="${delta}" data-focus-key="${key}${delta}" aria-label="${text} ${label}" ${value+delta<0||value+delta>max?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 return `<div class="pokemon-counter is-${key}"><span>${key==='loyalty'?elementLink('rule','loyalty'):label}: <strong>${value} / ${max}</strong></span><span class="counter-pips" aria-hidden="true">${Array.from({length:max},(_,index)=>`<i class="${index<value?'is-on':''}"></i>`).join('')}</span><span class="counter-steps">${step(-1,'Lower')}${step(1,'Raise')}</span></div>`;
}
function dossierMarkup(view,learning){
 const {pokemon,species,name,types,nature,progress,level,hp,maxHp,hpLimit,stats,evasion}=view,held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem),inParty=state.pokemonParty.includes(pokemon.id),lasting=lastingView(view);
 const percent=value=>`${Math.max(0,Math.min(100,value*100)).toFixed(1)}%`,fact=(label,html)=>`<span>${label}: ${html}</span>`,note=text=>`<div class="validation-item">${text}</div>`;
 const size=species?[species.size,species.height,species.weight].filter(Boolean).join(' · '):'',highest=Math.max(15,...STAT_NAMES.map(stat=>stats[stat].total)),flavors=pokemonEngine.flavors(nature);
 const statRow=stat=>{
  const {base,added,changed,total}=stats[stat],change=pokemonEngine.natureChanges(nature)[stat]||0,key=stat.toLowerCase().replace(' ','-'),label=stat.toUpperCase().replace('SPECIAL','SP.');
  const step=(delta,verb,disabled)=>`<button type="button" data-pokemon-stat="${stat}" data-delta="${delta}" data-focus-key="${key}${delta}" aria-label="${verb} one point ${delta>0?'to':'from'} ${stat}" ${disabled?'disabled':''}>${delta<0?'−':'＋'}</button>`;
  return `<div class="pokemon-stat-row stat-${key}"><strong>${label}${change?`<i class="nature-mark ${change>0?'is-up':'is-down'}" role="img" aria-label="${change>0?'Raised':'Lowered'} by its Nature">${change>0?'▲':'▼'}</i>`:''}</strong>${step(-1,'Remove',!added)}<span class="pokemon-stat-bar" aria-hidden="true"><i style="width:${percent(Math.min(base,total)/highest)}"></i><i class="is-added" style="width:${percent(Math.min(added,total-base)/highest)}"></i>${changed>0?`<i class="is-changed" style="width:${percent(changed/highest)}"></i>`:''}</span>${step(1,'Add',view.used>=view.points)}<b>${total}</b><small>${base}${added?` + ${added}`:''}${changed?` ${changed>0?'+':'−'} ${Math.abs(changed)}`:''}</small></div>`;
 };
 return `${panelScenery(types)}<div class="pokemon-profile ${typeClass(types[0])}">
 <div class="pokemon-art" role="img" aria-label="${esc(name)}, ${esc(types.join(' and '))} Type">${typeScenery(types)}${pokemonArt(view)}${types[1]?`<span class="pokemon-art-second ${typeClass(types[1])}">${typeIcon(types[1])}</span>`:''}${pokemon.shiny?'<span class="pokemon-art-shiny">✦ SHINY</span>':''}<small>${esc(name)}</small></div>
 <div class="pokemon-profile-info">
  <div class="pokemon-profile-head"><div><h3>${esc(name)}${genderMark(pokemon)} ${formMark(view)}</h3><strong class="pokemon-profile-subtitle">${pokemon.nickname?`(${esc(pokemon.nickname)}) · `:''}LV. ${level}</strong>${size?`<span class="pokemon-species-line">${esc(size)}</span>`:''}</div>
  <div class="pokemon-actions">${species?`<button type="button" class="pokemon-action" data-pokemon-entry>ENTRY</button>`:''}<button type="button" class="pokemon-action" data-edit-pokemon data-focus-key="edit">EDIT</button><button type="button" class="pokemon-action ${!view.effects.stopsEvolution&&nextEvolutions(species).some(({step})=>step.minLevel<=level&&!step.condition)?'is-primary':''}" data-grow data-focus-key="grow">EXP & EVOLUTION</button><button type="button" class="pokemon-action" data-store-pokemon data-focus-key="store" ${!inParty&&state.pokemonParty.length>=pokemonEngine.PARTY_LIMIT?'disabled':''}>${inParty?'TO STORAGE':'TO PARTY'}</button><button type="button" class="pokemon-action is-danger" data-release-pokemon>RELEASE</button></div></div>
  <div class="pokemon-profile-facts">${fact('Type',types.map(pokemonTypeTag).join(' ')||'—')}${fact(view.abilities.length>1?'Abilities':'Ability',`<strong>${view.abilities.map(ability=>learnedLink('ability',ability)).join(', ')||'—'}</strong>`)}${fact('Nature',`<strong>${nature?esc(natureLabel(nature)):'—'}</strong>`)}${flavors?fact('Flavor',`<strong>likes ${flavors.likes}, dislikes ${flavors.dislikes}</strong>`):''}${fact('Held Item',held?`<button type="button" class="feature-rules-link" data-item-rules="${esc(pokemon.heldItem)}">${esc(pokemon.heldItem)}</button>`:`<strong>${esc(pokemon.heldItem||'None')}</strong>`)}</div>
  ${sceneFormMarkup(view)}${shiftMarkup(view)}
  <div class="pokemon-vitals">
   <label class="pokemon-vital is-hp"><span>HP <span class="vital-value"><input type="number" inputmode="numeric" data-pokemon-value="hp" data-focus-key="hp" value="${hp}" max="${hpLimit}" aria-label="Current Hit Points"> / ${hpLimit}${hpLimit<maxHp?` <small>of ${maxHp}</small>`:''}</span></span><span class="pokemon-vital-track" aria-hidden="true"><i style="width:${percent(hp/maxHp)}"></i><i class="is-injury" style="width:${percent(1-hpLimit/maxHp)}"></i></span></label>
   <label class="pokemon-vital is-experience"><span>EXP <span class="vital-value"><input type="number" inputmode="numeric" min="0" data-pokemon-value="experience" data-focus-key="experience" value="${pokemon.experience}" aria-label="Total Experience">${progress.next===null?' MAX':` / ${progress.next}`}</span></span><span class="pokemon-vital-track" aria-hidden="true"><i style="width:${percent(progress.ratio)}"></i></span></label>
   ${pokemonCounterMarkup('injuries','Injuries',pokemon.injuries,pokemonEngine.MAX_INJURIES)}${pokemonCounterMarkup('loyalty','Loyalty',pokemon.loyalty,pokemonEngine.LOYALTY.max)}
  </div>
 </div>
 <div class="pokemon-stat-visual">${radarMarkup(STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:stats[stat].total})),`Stats of ${name}`)}</div>
 <div class="pokemon-stat-bars">${STAT_NAMES.map(statRow).join('')}<p class="pokemon-stat-points ${view.used>view.points?'is-over':''}">STAT POINTS <strong>${view.used} / ${view.points}</strong></p></div>
 </div>
 <div class="validation">${pokemonProblems(lasting,lasting===view?learning:pokemonLearning(lasting)).map(text=>note(esc(text))).join('')}</div>
 ${species?`<div class="pokemon-derived"><h4>DERIVED CAPABILITIES</h4><p>${[...Object.entries(learning.capabilities.figures).map(([id,value])=>`${elementLink('capability',id)}: <strong>${esc(value)}${species.capabilityNotes?.[id]?` (${esc(species.capabilityNotes[id])})`:''}</strong>`),...(species.weightClass?[`${elementLink('moveKeyword','weight-class')}: <strong>${esc(species.weightClass)}</strong>`]:[]),...Object.entries({Physical:evasion.physical,Special:evasion.special,Speed:evasion.speed}).map(([label,value])=>`${label} Evasion: <strong>+${value}</strong>`)].map(text=>`<span>${text}</span>`).join('')}</p></div>`:''}
 ${species?.variantOf?`<div class="pokemon-derived"><h4>VARIANT</h4><p>${variantFacts(species).map(([label,html])=>`<span>${label}: ${html}</span>`).join('')}${species.note?`<span>${esc(species.note)}</span>`:''}</p></div>`:''}
 ${pokemon.notes?`<div class="pokemon-derived"><h4>NOTES</h4><p class="pokemon-notes">${esc(pokemon.notes)}</p></div>`:''}`;
}
// What a Mega Evolution asks for (Core p. 206), as [{label, met}]. form: the one wanted, or any of them.
function megaNeeds({pokemon,species},form){
 const held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem)?.item,kind=/\(([^()]*)\)\s*$/.exec(pokemon.heldItem)?.[1].trim()||'',wanted=form?[form]:pokemonEngine.sceneForms(species);
 const stone=held?.megaEvolution==='stone'&&wanted.some(one=>pokemonEngine.stoneFits(kind,species,one));
 const move=(species.specialCapabilities||[]).map(link=>listElement('capability',{id:link.capability||link})?.megaWithMove).find(Boolean),knows=pokemon.moves.some(({id})=>id===move);
 const other=state.pokemon.find(one=>{const form=one.id!==pokemon.id&&one.form&&pokemonView(one).form;return form&&pokemonEngine.isMega(form);});
 return [
  {label:'Mega Ring worn',met:equippedGear().some(({item})=>item?.megaEvolution==='ring')},
  {label:`Mega Stone of this species held${move?`, or ${listElement('move',{id:move}).name} known`:''}`,met:stone||knows},
  {label:other?`${other.nickname||other.speciesName} has already Mega Evolved in this Scene`:'No other Mega Evolution in this Scene',met:!other}
 ];
}
// The forms that last until the end of the Scene: what they need, and the way back. Nothing is blocked.
function sceneFormMarkup(view){
 const {species,form,formAbility}=view,forms=pokemonEngine.sceneForms(species);if(!forms.length)return '';
 const mega=pokemonEngine.isMega(form||forms[0]),needs=mega?megaNeeds(view,form):[];
 const ready=one=>megaNeeds(view,one).every(({met})=>met),label=one=>pokemonEngine.isMega(one)?one.name.replace('Mega Evolution','Mega Evolve'):one.name;
 const buttons=form?'<button type="button" class="pokemon-action is-primary" data-end-form data-focus-key="form">END OF THE SCENE</button>':forms.map(one=>`<button type="button" class="pokemon-action ${mega&&ready(one)?'is-primary':''}" data-scene-form="${esc(one.name)}" data-focus-key="form">${esc(label(one).toUpperCase())}</button>`).join('');
 const choice=formAbility?.options.length?`<label>${elementLink('ability',form.ability)} is already known. Choose another natural Ability: <select data-form-ability data-focus-key="form-ability"><option value="">Choose…</option>${formAbility.options.map(option=>{const value=`${option.id}|${option.choice}`;return `<option value="${esc(value)}" ${value===view.pokemon.formAbility?'selected':''}>${esc(listElement('ability',option).name+(option.choice?` (${option.choice})`:''))}</option>`;}).join('')}</select></label>`:'';
 return `<div class="scene-form ${form?'is-active':''}"><p><strong>${mega?elementLink('rule','mega-evolution'):esc((form||forms[0]).name)}</strong> ${mega?needs.map(({label:text,met})=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(text)}</span>`).join(' '):'<span>The rules don’t say what it needs: ask the Game Master.</span>'}</p><div class="pokemon-actions">${buttons}</div>${choice}</div>`;
}
// An Ability that turns the Pokémon into another entry of its species, and back (Phase Shift, GoT p. 35).
function shiftMarkup({species}){
 const next=species?.shift&&listElement('species',{id:species.shift.to});if(!next)return '';
 return `<div class="scene-form"><p><strong>${elementLink('ability',species.shift.ability)}</strong> <span>${esc(listElement('ability',{id:species.shift.ability}).activation)}</span></p><div class="pokemon-actions"><button type="button" class="pokemon-action" data-shift-species="${esc(next.id)}" data-focus-key="shift">SHIFT TO ${esc(next.types.join(' / ').toUpperCase())}</button></div></div>`;
}
// What doesn't follow the rules. The sheet reports it and changes nothing.
function pokemonProblems(view,learning){
 const {pokemon,name,species,outOfRules,stats,points,used,level,effects,edges,applied,uses}=view,{moves,abilities,skills,tutor,inherited}=learning;
 const background=pokemonEngine.backgroundProblem(pokemon.background,skills.map(skill=>skill.name)),misplaced=pokemonEngine.misplacedPoints(points,pokemon.statPoints,effects.restricted);
 const missing=[...uses,...edges,...abilities.entries,...moves.entries].filter(entry=>entry.outOfRules).map(entry=>entry.element?.name||entry.name),tooEarly=moves.entries.filter(({group,feature})=>group==='later'&&!feature),vitamins=Object.values(pokemon.vitamins).reduce((sum,count)=>sum+count,0);
 return [
  outOfRules&&(species?`${name} isn't in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}). Its entry comes from another version.`:`${name} isn't in any rules version of this site: its Base Stats are unknown.`),
  species&&!pokemon.nature&&'Choose a Nature with EDIT.',
  used>points?`${used-points} Stat point(s) over budget.`:used<points&&`${points-used} Stat point(s) to spend.`,
  ...pokemonEngine.relationProblems(stats,effects.freed,applied.inflated).map(({higher,lower})=>`Base Relations: ${higher} must stay higher than ${lower} (Core p. 198).`),
  misplaced>0&&`${misplaced} Stat point(s) too many outside ${effects.restricted.stats.join(', ')}: those of Mixed Sweeper only go there (Core p. 204).`,
  background&&`Skill Background: ${background} (Core p. 201).`,
  tutor.left<0&&`${-tutor.left} Tutor Point(s) over budget.`,
  ...pokeEdgeProblems(view,learning),
  ...featureUseProblems(view),
  ...catalogFor('items').filter(item=>item.tutorPoints&&pokemon.vitamins[item.id]>1).map(item=>`${item.name}: use only one per Pokémon (Core p. ${item.sourcePage}).`),
  vitamins>pokemonEngine.VITAMIN_LIMIT+applied.vitaminLimit&&`${vitamins} Vitamins used. Only ${pokemonEngine.VITAMIN_LIMIT+applied.vitaminLimit} have an effect (Core p. 299).`,
  species&&abilities.open.length>0&&`${abilities.open.length} ${abilities.open.length>1?'Abilities':'Ability'} to choose at Level ${level}.`,
  ...abilities.entries.filter(({fits})=>!fits).map(entry=>`${abilityName(entry)} has no free Ability slot at Level ${level}: the first is Basic, the one of Level 20 can be Advanced, and the one of Level 40 can be High (Core p. 200). It must come from a Feature or another effect.`),
  moves.count>moves.limit&&`${moves.count} Moves known: the limit is ${moves.limit}, unless an Ability or a Feature raises it (Core p. 200).`,
  moves.taught>moves.taughtLimit&&`${moves.taught} Moves from TMs and Tutors: the limit is ${moves.taughtLimit}, unless a Feature raises it (Core p. 200).`,
  ...moves.entries.filter(({group,feature})=>group==='egg'&&!feature).map(({id,element,name:moveName})=>pokemon.inheritance.some(move=>move.id===id)?`${element?.name||moveName}: ${inherited.limit?`only ${inherited.limit} Inheritance Move(s) at Level ${level}, one`:'Inheritance Moves are learned one'} at Level ${pokemon.firstInheritance} and every 10 Levels (Core p. 213).`:`${element?.name||moveName} is an Egg Move: it must be in its Inheritance Move List, in EDIT, or come from a Feature or another effect (Core p. 213).`),
  ...tooEarly.map(({element,at})=>`${element.name} is learned at Level ${at}: it must come from another effect.`),
  missing.length>0&&`Not in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}): ${missing.join(', ')}.`
 ].filter(Boolean);
}
function abilityName({element,name,choice}){return (element?.name||name)+(choice?` (${choice})`:'');}
// The name of an Ability or a Move, with its rules when this Trainer has them.
function learnedLink(kind,entry){return entry.outOfRules?esc(abilityName(entry)):elementLink(kind,entry.element.id,entry.choice?`(${entry.choice})`:'');}
function forgetButton(kind,entry){const name=abilityName(entry);return `<button type="button" class="pokemon-forget" data-forget="${kind}" data-learn-id="${esc(entry.id)}" data-learn-name="${esc(entry.name)}" data-learn-choice="${esc(entry.choice||'')}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button>`;}
function pokemonMovesMarkup(view,{moves,sources}){
 const cards=moves.entries.map(entry=>{
  const {element}=entry;
  return `<article class="pokemon-move-card ${typeClass(element?.type)}">${typeIcon(element?.type)}<div><p><strong>${learnedLink('move',entry)}</strong> ${esc([element?.type,element?.damageClass,element?.frequency].filter(Boolean).join(' · '))}</p><small>${esc(element?pokemonMoveLine(element,view):'')}</small><small class="pokemon-move-origin">${esc(moveOrigin(entry,view))}</small></div>${entry.ability?'':forgetButton('move',entry)}</article>`;
 });
 const free=moves.limit-moves.count,slot=index=>`<button type="button" class="pokemon-learn-slot" data-learn="move" data-focus-key="learn-move-${index}"><span aria-hidden="true">＋</span> EMPTY MOVE SLOT</button>`;
 const latest=!pokemonEngine.latestMoves(sources,1).length||moves.entries.length?'':'<button type="button" class="pokemon-action pokemon-learn-latest" data-learn-latest>＋ ADD THE LAST MOVES LEARNED BY LEVEL</button>';
 cards.push(...moves.created.map(({choice,element})=>`<article class="pokemon-move-card"><div><p><strong>${esc(choice)}</strong></p><small class="pokemon-move-origin">By ${esc(element.name)}</small></div></article>`));
 return latest+cards.join('')+Array.from({length:Math.max(0,free)},(_,index)=>slot(index)).join('');
}
function pokemonAbilitiesMarkup(view,{abilities}){
 const tier={basic:'Basic',advanced:'Advanced',high:'High'},opened={basic:'Basic',advanced:'Basic or Advanced',high:'Basic, Advanced or High'};
 return abilities.entries.map(entry=>`<article class="pokemon-ability-card"><p><strong>${learnedLink('ability',entry)}</strong> ${esc([tier[entry.tier]||(entry.source?`By ${entry.source}`:'Other source'),entry.element?.activation].filter(Boolean).join(' · '))}</p><small>${esc(entry.element?.effect||'')}</small>${entry.source?'':forgetButton('ability',entry)}</article>`).join('')
  +abilities.open.map((slot,index)=>`<button type="button" class="pokemon-learn-slot" data-learn="ability" data-focus-key="learn-ability-${index}"><span aria-hidden="true">＋</span> CHOOSE AN ABILITY <small>${opened[slot]}</small></button>`).join('');
}
// The Special Capabilities of the species, then those that its Abilities, Moves and Poké Edges add for good, and its Skills.
function pokemonSkillsMarkup({pokemon},{capabilities,skills}){
 const links=[...capabilities.special.map(specialCapabilityLink),...[...capabilities.added].map(([id,names])=>elementLink('capability',id,`(${names.join(', ')})`))],mark=change=>change?`<i class="nature-mark ${change>0?'is-up':'is-down'}" role="img" aria-label="${change>0?'Raised':'Lowered'}">${change>0?'▲':'▼'}</i>`:'';
 return `${links.length?`<p><span>CAPABILITIES</span> ${links.join(' · ')}</p>`:''}${pokemon.background.name?`<p><span>SKILL BACKGROUND</span> ${esc(pokemon.background.name)}</p>`:''}${skills.length?`<div class="pokemon-skill-list">${skills.map(({name,roll,change})=>`<div><span>${esc(name)}${mark(change)}</span><b>${esc(roll)}</b></div>`).join('')}</div>`:''}`;
}
function selectPokemonStorageBox(index){
 if(!Number.isInteger(index)||index<0||index>=pokemonStorageBoxCount())return false;
 selectedStorageBoxIndex=index;renderPokemonStorage();return true;
}

// Where a dragged Pokémon would go. One of the party dropped on a box joins its end; inside the storage, two Pokémon swap.
let draggedPokemonId=null;
function pokemonDropTarget(element){
 const target=element instanceof Element?element.closest('[data-party-slot],[data-storage-slot],[data-storage-drop-box],[data-storage-box]'):null;
 if(!target||!draggedPokemonId)return null;
 if(target.dataset.partySlot!==undefined)return {target,list:'party',index:Number(target.dataset.partySlot)};
 if(target.dataset.storageSlot!==undefined&&state.pokemonStorage.includes(draggedPokemonId))return {target,list:'storage',index:Number(target.dataset.storageSlot)};
 return {target:target.closest('[data-storage-drop-box]')||target,list:'storage',index:state.pokemonStorage.length};
}
function allowedPokemonDrop(element){const place=pokemonDropTarget(element);return place&&pokemonEngine.move(pokemonRoster(),draggedPokemonId,place.list,place.index)?place:null;}
function markPokemonDropTarget(target){
 pokemonPartyView.querySelectorAll('.is-pokemon-drop-target').forEach(other=>{if(other!==target)other.classList.remove('is-pokemon-drop-target');});
 target?.classList.add('is-pokemon-drop-target');
}
const pokemonPartyView=$('partyManagement');
for(const view of [pokemonPartyView,$('hudPartyList')])view.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('button'):null,pokemon=selectedPokemon();
 if(!button)return;
 const {dataset}=button;
 if(dataset.selectPokemon)selectPokemon(dataset.selectPokemon);
 else if('addFromStorage' in dataset)addPartyPokemonFromStorage();
 else if('newPokemon' in dataset)openPokemonForm(null,findSpecies($('pokedexName').value)?.name||'');
 else if(dataset.storageBox!==undefined){if(selectPokemonStorageBox(Number(dataset.storageBox)))$(`pokemonStorageTab-${selectedStorageBoxIndex}`).focus();}
 else if('pokemonEntry' in dataset)openRules(`<section class="feature-rules"><h3>${esc(pokemonView(pokemon).name)}</h3>${speciesRulesMarkup(pokemonView(pokemon).species)}</section>`);
 else if(clickPokeEdge(button,pokemon)||clickFeatureUse(button,pokemon))return;
 else if('openTraining' in dataset)openTrainingDialog();
 else if('openNursery' in dataset)openNurseryDialog();
 else if('openCapture' in dataset)openCaptureDialog();
 else if(dataset.sceneForm)updatePokemon(pokemon.id,{form:dataset.sceneForm,formAbility:''});
 else if(dataset.shiftSpecies)evolvePokemon(pokemon,{species:listElement('species',{id:dataset.shiftSpecies})},{restat:false,abilityPlaces:[],moves:[]});
 else if('endForm' in dataset)updatePokemon(pokemon.id,{form:'',formAbility:''});
 else if('grow' in dataset)openGrowthDialog();
 else if(dataset.learn)openLearnDialog(dataset.learn);
 else if('learnLatest' in dataset)learnLatestMoves(pokemon);
 else if(dataset.forget)toggleLearned(pokemon,dataset.forget,{id:dataset.learnId,name:dataset.learnName,choice:dataset.learnChoice});
 else if('editPokemon' in dataset)openPokemonForm(pokemon);
 else if('storePokemon' in dataset){const list=state.pokemonParty.includes(pokemon.id)?'storage':'party';movePokemon(pokemon.id,list,pokemonRoster()[list].length);}
 else if('releasePokemon' in dataset){if(confirm(`Release ${pokemon.nickname||pokemonView(pokemon).name}? Its record is deleted.`)){setPokemonRoster(pokemonEngine.release(pokemonRoster(),pokemon.id));renderPokemonParty();refreshPrerequisiteViews();save();}}
 else if(dataset.pokemonStat){
  const stat=dataset.pokemonStat,{used,points}=pokemonView(pokemon),delta=Number(dataset.delta),added=(pokemon.statPoints[stat]||0)+delta;
  if(added>=0&&(delta<0||used<points))updatePokemon(pokemon.id,{statPoints:{...pokemon.statPoints,[stat]:added}});
 }else if(dataset.pokemonCounter)changePokemonCounter(pokemon,dataset.pokemonCounter,Number(dataset.delta));
});
// An Injury lowers the Hit Points to its new limit, and healing it doesn't give them back (Core p. 250).
function changePokemonCounter(pokemon,key,delta){
 const value=pokemon[key]+delta,{maxHp}=pokemonView(pokemon);
 updatePokemon(pokemon.id,{[key]:value,...(key==='injuries'&&{damage:Math.max(pokemon.damage,maxHp-pokemonEngine.injuredHitPoints(maxHp,Math.max(pokemon.injuries,value)))})});
}
pokemonPartyView.addEventListener('change',event=>{
 if(changePokeEdge(event.target)||changeFeatureUse(event.target))return;
 if('formAbility' in event.target.dataset){updatePokemon(selectedPokemon().id,{formAbility:event.target.value});return;}
 const key=event.target.dataset.pokemonValue,pokemon=selectedPokemon(),value=Number(event.target.value);if(!key)return;
 if(event.target.value===''||!Number.isFinite(value)){renderPokemonParty();return;}
 if(key==='experience')gainExperience(pokemon,value-pokemon.experience);
 else{const {maxHp,hpLimit}=pokemonView(pokemon);updatePokemon(pokemon.id,{damage:maxHp-Math.min(hpLimit,Math.floor(value))});}
});
pokemonPartyView.addEventListener('keydown',event=>{
 const target=event.target instanceof Element?event.target.closest('[data-storage-box]'):null;
 if(!target)return;
 const count=pokemonStorageBoxCount(),current=Number(target.dataset.storageBox),next={ArrowRight:(current+1)%count,ArrowLeft:(current-1+count)%count,Home:0,End:count-1}[event.key];
 if(next===undefined)return;
 event.preventDefault();selectPokemonStorageBox(next);$(`pokemonStorageTab-${next}`).focus();
});
pokemonPartyView.addEventListener('dragstart',event=>{
 const source=event.target instanceof Element?event.target.closest('[data-drag-pokemon]'):null;
 if(!source)return;
 draggedPokemonId=source.dataset.dragPokemon;
 event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedPokemonId);
 source.classList.add('is-dragging');
});
pokemonPartyView.addEventListener('dragend',()=>{
 draggedPokemonId=null;markPokemonDropTarget(null);
 pokemonPartyView.querySelectorAll('.is-dragging').forEach(source=>source.classList.remove('is-dragging'));
});
pokemonPartyView.addEventListener('dragover',event=>{
 const place=allowedPokemonDrop(event.target);markPokemonDropTarget(place?.target);
 if(place){event.preventDefault();event.dataTransfer.dropEffect='move';}
});
pokemonPartyView.addEventListener('dragleave',event=>{if(!pokemonPartyView.contains(event.relatedTarget))markPokemonDropTarget(null);});
pokemonPartyView.addEventListener('drop',event=>{
 const place=allowedPokemonDrop(event.target);if(!place)return;
 event.preventDefault();movePokemon(draggedPokemonId,place.list,place.index);
});
