// Eggs: those that wait to hatch, how a new one is made and its hatching (Core pp. 213, 216). What makes eggs is data (`egg` on an Edge or a
// Feature). `draft` is the egg being prepared, and `hatching` the id of the one that hatches.
const nurseryDialog=$('nurseryDialog');
const nursery={draft:null,hatching:''};
function eggSources(){return [...catalogFor('edges'),...catalogFor('features')].filter(element=>element.egg);}
function eggSource(id){return eggSources().find(element=>element.id===id);}
function eggCase(){const item=catalogFor('items').find(entry=>entry.eggCase);return {places:0,speed:1,...item?.eggCase,item};}
function ownedCount(item){return state.equipmentInventory.reduce((sum,entry)=>sum+(item&&window.PTUItemEngine.findItem(catalogFor('items'),entry.name)?.item===item?Number(entry.quantity)||0:0),0);}
function eggSpecies({speciesId:id,speciesName:name}){return listElement('species',{id,name})||window.PTUVersionEngine.findElement(rulesCatalog,['species'],{id,name});}
// The lowest forms of an evolutionary line: what hatches from its eggs (Pokédex p. 8).
function hatchlings(species){const first=species?.evolution.find(step=>step.stage===1);return first?evolutionEntries(first):species?[species]:[];}
// A parent of the egg being prepared: a Pokémon of the sheet, or the species of another one, whose Moves aren't known.
function eggParentFacts(role,draft){
 const pokemon=pokemonById(draft[role]),view=pokemon&&pokemonView(pokemon),species=view?view.species:draft[role]==='other'?findSpecies(draft[`${role}Species`]):undefined;
 return species&&{species,gender:pokemon?pokemon.gender:role==='mother'?'Female':'Male',name:pokemon?.nickname||species.name,moves:view?pokemonLearning(view).moves.entries.filter(({outOfRules})=>!outOfRules).map(({id})=>id):[]};
}
// What an egg of this kind asks for, as [{label, met}]. met is null when the sheet can't tell. Nothing is blocked.
function eggNeeds(element,parents){
 if(!element)return [];
 const {tool,parents:breeding}=element.egg,machine=tool&&listElement('item',{id:tool}),[mother,father]=parents,found=mother&&father?pokemonEngine.breedingNeeds(mother,father):{genders:null,groups:null};
 return [
  {label:`${element.name} known`,met:ownedWith('egg').includes(element)},
  ...(machine?[{label:`${machine.name} in the inventory`,met:ownedCount(machine)>0}]:[]),
  ...(breeding?[{label:'A female and a male, or the Ditto Egg Group',met:found.genders},{label:'An Egg Group in common',met:found.groups}]:[])
 ];
}
function needsMarkup(needs){return needs.map(({label,met})=>`<span class="${met?'is-met':met===null?'is-review':'is-unmet'}">${met?'✓':met===null?'?':'✗'} ${esc(label)}</span>`).join(' ');}
// The species an egg can be of, or null when the player types it.
function eggChoices(element,parents){
 if(element?.egg.parents)return [...new Set(parents.flatMap(parent=>hatchlings(parent?.species)))];
 return element?.egg.species?.map(id=>listElement('species',{id})).filter(Boolean)||null;
}
// The first Fossil of the inventory that names a species.
function fossilSpecies(item){
 const names=state.equipmentInventory.map(({name})=>name).filter(name=>item&&window.PTUItemEngine.findItem(catalogFor('items'),name)?.item.id===item).map(name=>/\(([^()]*)\)\s*$/.exec(name)?.[1]);
 return names.map(name=>name&&findSpecies(name)).find(Boolean);
}
// Changes the egg being prepared. What depends on its parents or its species is worked out again.
function changeDraft(changes){
 const before=nursery.draft,draft={mother:'',father:'',motherSpecies:'',fatherSpecies:'',speciesId:'',hatchDays:'',inheritance:[],roll:'',...before,...changes},element=eggSource(draft.source),parents=['mother','father'].map(role=>element?.egg.parents&&eggParentFacts(role,draft)),choices=eggChoices(element,parents);
 if(draft.source!==before?.source&&!changes.speciesId)draft.speciesId=fossilSpecies(element?.egg.from)?.id||'';
 if(choices&&!choices.some(({id})=>id===draft.speciesId))draft.speciesId=choices[0]?.id||'';
 const species=listElement('species',{id:draft.speciesId});
 if(draft.speciesId!==before?.speciesId||draft.source!==before?.source)draft.hatchDays=element?.egg.hatchDays??species?.hatchDays??'';
 if(['source','mother','father','motherSpecies','fatherSpecies','speciesId'].some(key=>draft[key]!==before?.[key]))draft.inheritance=pokemonEngine.inheritanceList(species,parents.flatMap(parent=>parent?.moves||[])).map(id=>({id,name:listElement('move',{id}).name}));
 nursery.draft=draft;
}
function parentFieldMarkup(role,draft){
 const unfit=role==='mother'?'Male':'Female',own=state.pokemon.filter(pokemon=>pokemon.gender!==unfit),value=draft[role];
 return `<div class="form-field"><label for="egg-${role}">${role==='mother'?'FEMALE':'MALE'}, OR THE ONE IN ITS ROLE</label><select id="egg-${role}" data-draft="${role}" data-focus-key="egg-${role}"><option value="">Choose…</option>${own.map(pokemon=>{const view=pokemonView(pokemon),mark={Female:' ♀',Male:' ♂'}[pokemon.gender]||'';return `<option value="${esc(pokemon.id)}" ${pokemon.id===value?'selected':''}>${esc(pokemon.nickname?`${pokemon.nickname} (${view.name})`:view.name)}${mark}</option>`;}).join('')}<option value="other" ${value==='other'?'selected':''}>Another Pokémon…</option></select>${value==='other'?`<input type="text" list="speciesNames" autocomplete="off" data-draft="${role}Species" data-focus-key="egg-${role}-species" value="${esc(draft[`${role}Species`])}" placeholder="Its species" aria-label="Species of the other Pokémon">`:''}</div>`;
}
function newEggMarkup(draft){
 const element=eggSource(draft.source),breeding=element?.egg.parents,parents=['mother','father'].map(role=>breeding&&eggParentFacts(role,draft)),choices=eggChoices(element,parents),species=listElement('species',{id:draft.speciesId});
 const speciesField=choices?`<div class="form-field"><label for="egg-species">SPECIES OF THE EGG</label><span class="field-with-button"><select id="egg-species" data-draft="speciesId" data-focus-key="egg-species" ${choices.length?'':'disabled'}>${choices.map(({id,name})=>`<option value="${esc(id)}" ${id===draft.speciesId?'selected':''}>${esc(name)}</option>`).join('')||'<option value="">Parents first</option>'}</select>${breeding?`<button type="button" class="pokemon-action" data-roll-egg data-focus-key="egg-roll" ${parents.every(Boolean)?'':'disabled'}>ROLL 1D20</button>`:''}</span>${draft.roll?`<small role="status">${esc(draft.roll)}</small>`:''}</div>`
  :`<label class="form-field"><span>SPECIES OF THE EGG</span><input type="text" list="speciesNames" autocomplete="off" data-draft="species" data-focus-key="egg-species" value="${esc(species?.name||'')}" placeholder="Search a species…"></label>`;
 return `<section><h3>NEW EGG ${element?elementRuleLink(element):''}</h3>
  <label class="form-field"><span>WHERE IT COMES FROM</span><select data-draft="source" data-focus-key="egg-source">${eggSources().map(({id,name,egg})=>`<option value="${esc(id)}" ${id===draft.source?'selected':''}>${esc(egg.parents?`Two Pokémon (${name})`:egg.from?`A ${listElement('item',{id:egg.from}).name} (${name})`:name)}</option>`).join('')}<option value="" ${draft.source?'':'selected'}>Found, given or any other way</option></select></label>
  ${element?`<p class="egg-needs">${needsMarkup(eggNeeds(element,parents))}</p>`:''}
  <div class="form-grid">${breeding?parentFieldMarkup('mother',draft)+parentFieldMarkup('father',draft):''}${speciesField}<label class="form-field"><span>DAYS TO HATCH, ON AVERAGE</span><input type="number" inputmode="decimal" min="0" step="any" name="hatchDays" value="${esc(draft.hatchDays)}" placeholder="Ask the Game Master"></label></div>
  <details class="rules-entry" data-egg-inheritance ${draft.inheritance.length?'open':''}><summary>Inheritance Move List <small>${draft.inheritance.length}</small></summary><div class="inheritance-field">${breeding?'<p class="training-note">The Egg Moves of the child, and those a TM teaches it, that either parent knows. Add those of a parent that isn’t on this sheet.</p>':''}${inheritanceMarkup(species,draft.inheritance)}</div></details>
  <div class="training-actions"><button type="button" class="pokemon-action is-primary" data-add-egg data-focus-key="egg-add" ${species?'':'disabled'}>ADD THE EGG</button></div></section>`;
}
// A button that opens the rules of what makes the egg.
function elementRuleLink({egg,id,name}){const rule=egg.parents?'breeding-pokemon':egg.from&&'pokemon-fossils';return rule?ruleLink(rule):`<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}" aria-label="Read the rules: ${esc(name)}">Rules</button>`;}
function eggMarkup(egg){
 const species=eggSpecies(egg),name=species?.name||egg.speciesName,ready=egg.hatchDays>0&&egg.days>=egg.hatchDays,type=species?.types[0],left=Math.round((egg.hatchDays-egg.days)*100)/100,warmer=eggCase().item;
 const field=(key,label)=>`<label><span>${label}</span><input type="number" inputmode="decimal" min="0" step="any" data-egg="${esc(egg.id)}" data-egg-value="${key}" data-focus-key="${key}-${esc(egg.id)}" value="${egg[key]||(key==='days'?0:'')}"></label>`;
 return `<li class="learn-row egg-row ${typeClass(type)} ${ready?'is-known':''}"><span class="storage-mon-mark ${typeClass(type)}">${speciesArt(species?.id,type,{small:true})}</span>
  <div><p><strong>${species?elementLinkOrName(species):esc(name)}</strong> ${ready?'Ready to hatch':egg.hatchDays?`${left} day${left===1?'':'s'} left`:'Hatch Rate unknown: ask the Game Master'}</p>${egg.parents?`<small>${esc(egg.parents)}</small>`:''}${egg.inheritance.length?`<small>Inheritance: ${esc(egg.inheritance.map(move=>move.name).join(', '))}</small>`:''}
   <div class="egg-days">${field('days','DAY')}${field('hatchDays','OF')}${warmer?`<label class="check-field"><input type="checkbox" data-egg="${esc(egg.id)}" data-egg-value="warmer" data-focus-key="warmer-${esc(egg.id)}" ${egg.warmer?'checked':''}> ${esc(warmer.name)}</label>`:''}</div></div>
  <span class="egg-actions"><button type="button" class="pokemon-action ${ready?'is-primary':''}" data-hatch="${esc(egg.id)}" data-focus-key="hatch-${esc(egg.id)}">HATCH…</button><button type="button" class="pokemon-action is-danger" data-remove-egg="${esc(egg.id)}" aria-label="Remove the egg of ${esc(name)}">REMOVE</button></span></li>`;
}
function elementLinkOrName(species){return listElement('species',{id:species.id})?elementLink('species',species.id):esc(species.name);}
function nurseryMarkup(){
 const {item,places}=eggCase(),warm=state.eggs.filter(egg=>egg.warmer).length,room=places*ownedCount(item);
 return `<section><h3>YOUR EGGS <small>${state.eggs.length}</small></h3>${state.eggs.length?`<ul class="learn-rows">${state.eggs.map(eggMarkup).join('')}</ul>`:'<p class="pokemon-panel-empty">No egg is waiting to hatch.</p>'}
  ${warm>room?`<p class="is-review">${warm} egg${warm>1?'s':''} in an ${esc(item.name)}, and room for ${room} in those of the inventory.</p>`:''}
  ${state.eggs.length?'<div class="training-actions"><button type="button" class="pokemon-action" data-new-day data-focus-key="new-day" title="The eggs are one day older, and every Pokémon can be trained again">NEW DAY</button></div>':''}</section>
 ${newEggMarkup(nursery.draft)}`;
}
// Who decides a trait of the hatchling: {yours, text}.
function traitRule(element,trait){
 const wanted=element?.egg.choose?.[trait],skill=element?.egg.skill,yours=wanted===true||Boolean(wanted)&&rank(skill)>=RANKS.indexOf(wanted)+1;
 return {yours,text:yours?`Yours to choose${wanted===true?'':` (${wanted} ${skill})`}`:wanted?`The Game Master decides, or roll. Yours to choose at ${wanted} ${skill}.`:'The Game Master decides, or roll.'};
}
// A trait that is chosen or rolled. text: who decides, and yours when it is the player. none: what it says without any option.
function traitField(id,name,label,options,roll,{yours=false,text='',none='',value=''}={}){
 return `<div class="form-field"><label for="${id}">${label}</label><span class="field-with-button"><select id="${id}" name="${name}" ${options.length?'':'disabled'}><option value="">${options.length?'Choose…':esc(none||'—')}</option>${options.map(([key,label])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`).join('')}</select>${options.length?`<button type="button" class="pokemon-action" data-roll-trait="${name}">${roll}</button>`:''}</span><small class="${yours?'is-met':''}" data-trait-note="${name}">${esc(options.length?text:'')}</small></div>`;
}
function natureOptions(){return catalogFor('natures').map(nature=>[nature.id,natureLabel(nature)]);}
function abilityOption(option){return [`${option.id}|${option.choice}`,abilityName({...option,element:listElement('ability',option)})];}
function hatchMarkup(egg){
 const species=eggSpecies(egg),element=eggSource(egg.source),genders=pokemonEngine.genders(species?.genderRatio),abilities=pokemonEngine.abilityOptions({basic:species?.abilities.basic}),atHatching=ownedWith('onPokemon').filter(({onPokemon})=>onPokemon.atHatching&&onPokemon.atHatching===egg.source);
 const trait=(name,label,options,roll)=>traitField(`hatch-${name}`,name,label,options,roll,{...traitRule(element,name),none:species?.genderRatio});
 return `<form class="growth-form" data-hatching>
 <div class="form-grid">
  <label class="form-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  <label class="form-field"><span>LEVEL ON HATCHING</span><input name="level" type="number" inputmode="numeric" min="1" max="100" value="${egg.level}" required></label>
  ${trait('nature','NATURE',natureOptions(),'ROLL 2D6')}
  ${trait('ability','ABILITY',abilities.map(abilityOption),'ROLL')}
  ${trait('gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100')}
  <label class="form-field"><span>LOYALTY · 0 TO 6</span><input name="loyalty" type="number" inputmode="numeric" min="0" max="6" value="${pokemonEngine.LOYALTY.hatched}"><small>Most hatchlings begin at ${pokemonEngine.LOYALTY.hatched} (Core p. 211).</small></label>
 </div>
 <div class="hatch-shiny"><label class="check-field is-shiny"><input name="shiny" type="checkbox"> Shiny</label><button type="button" class="pokemon-action" data-roll-trait="shiny">ROLL 1D100</button><small data-trait-note="shiny">On 1 or 100, it is special in some way: the Game Master decides.</small></div>
 ${newSpeciesField(species)}
 ${atHatching.map(({id,name,onPokemon})=>`<label class="check-field"><input name="feature" type="checkbox" value="${esc(id)}"> Use ${esc(name)} <small>${onPokemon.tutorPoints||0} Tutor Points</small></label>`).join('')}
 <details class="rules-entry" ${egg.inheritance.length?'open':''}><summary>Inheritance Move List <small>${egg.inheritance.length}</small></summary><div class="inheritance-field">${inheritanceMarkup(species,egg.inheritance)}${earlyInheritanceMarkup()}</div></details>
 <footer class="window-actions"><button type="button" data-nursery-back>BACK</button><button type="submit" class="is-primary">HATCH</button></footer></form>`;
}
function renderNurseryDialog(){
 const key=document.activeElement?.dataset?.focusKey,egg=state.eggs.find(({id})=>id===nursery.hatching);
 $('nurseryTitle').textContent=egg?`Hatching: ${eggSpecies(egg)?.name||egg.speciesName}`:'Eggs';
 $('nurseryContent').innerHTML=egg?hatchMarkup(egg):nurseryMarkup();$('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 if(key)$('nurseryContent').querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
function openNurseryDialog(){nursery.hatching='';nursery.draft=null;changeDraft({source:eggSources().find(({egg})=>egg.parents)?.id||''});renderNurseryDialog();nurseryDialog.showModal();}
// What is typed in the draft and doesn't draw it again.
function keepDraft(){const content=$('nurseryContent'),days=content.querySelector('[name=hatchDays]');if(days&&!nursery.hatching)Object.assign(nursery.draft,{hatchDays:days.value,inheritance:readInheritance(content)});}
function setEggs(eggs){state.eggs=pokemonEngine.normalizeEggs(eggs);save();renderNurseryDialog();}
function addEgg(){
 keepDraft();const {draft}=nursery,species=listElement('species',{id:draft.speciesId}),element=eggSource(draft.source);if(!species)return;
 const names=element?.egg.parents?['mother','father'].map(role=>eggParentFacts(role,draft)?.name).filter(Boolean):[];
 nursery.draft=null;changeDraft({source:draft.source});
 setEggs([...state.eggs,{speciesId:species.id,speciesName:species.name,source:draft.source,parents:names.join(' × ')||element?.name||'',inheritance:draft.inheritance,level:element?.egg.level||1,hatchDays:draft.hatchDays}]);
 nurseryDialog.scrollTop=0;
}
// The Pokémon that comes out. values: what its form says. A Feature used on it may give its second Basic Ability (Core p. 146).
function hatchEgg(egg,{ability,features=[],level,...values}){
 const species=eggSpecies(egg),options=pokemonEngine.abilityOptions({basic:species?.abilities.basic}),uses=features.map(listFeature),extra=uses.some(({onPokemon})=>onPokemon.abilitySlots)&&options.length===2?options:options.filter(({id,choice})=>`${id}|${choice}`===ability);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{...values,speciesId:egg.speciesId,speciesName:egg.speciesName,experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),
  abilities:extra.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name})),features:uses.map(({id,name})=>({id,name,choice:'',choice2:''}))}));
 state.eggs=state.eggs.filter(({id})=>id!==egg.id);selectedPokemonId=state.pokemon.at(-1).id;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
// Rolls a trait of a Pokémon that hatches or is caught, and says what came out.
function rollTrait(form,name,species){
 const field=form.elements[name],note=form.querySelector(`[data-trait-note="${name}"]`),roll=pokemonEngine.rollDie(100);
 if(name==='nature')field.value=pokemonEngine.rollNature(catalogFor('natures')).id;
 else if(name==='gender')field.value=pokemonEngine.rolledGender(species.genderRatio,roll);
 else if(name==='shiny')field.checked=pokemonEngine.rolledShiny(roll);
 else{
  // An Ability: not the one of another slot, while there is a choice.
  const taken=[...form.elements].filter(other=>other!==field&&/^ability/.test(other.name)).map(({value})=>value),all=[...field.options].filter(({value})=>value),free=all.filter(({value})=>!taken.includes(value)),from=free.length?free:all;
  field.value=from[pokemonEngine.rollDie(from.length)-1].value;
 }
 note.classList.remove('is-met');note.textContent=name==='gender'?`Rolled ${roll}: female on ${100-species.genderRatio} or less.`:name==='shiny'?`Rolled ${roll}: ${field.checked?'special in some way, the Game Master decides.':'not Shiny.'}`:`Rolled: ${field.selectedOptions[0].textContent}.`;
}
nurseryDialog.addEventListener('change',({target})=>{
 const {draft:key,egg:id,eggValue}=target.dataset;
 if('addInheritance' in target.dataset)addInheritance(target);
 else if(key){keepDraft();changeDraft({roll:'',...(key==='species'?{speciesId:findSpecies(target.value)?.id||''}:{[key]:target.value})});renderNurseryDialog();}
 else if(id){keepDraft();setEggs(state.eggs.map(egg=>egg.id===id?{...egg,[eggValue]:eggValue==='warmer'?target.checked:target.value}:egg));}
});
nurseryDialog.addEventListener('click',event=>{
 const button=event.target.closest('button'),egg=state.eggs.find(({id})=>id===(button?.dataset.hatch||button?.dataset.removeEgg||nursery.hatching));
 if(event.target===nurseryDialog||button?.matches('[data-close-nursery]'))nurseryDialog.close();
 else if(!button)return;
 else if('rollEgg' in button.dataset){
  const roll=pokemonEngine.rollDie(20),role=pokemonEngine.eggParent(roll);keepDraft();
  changeDraft({speciesId:hatchlings(eggParentFacts(role,nursery.draft).species)[0].id,roll:`Rolled ${roll}: the species of the ${role==='mother'?'female':'male'}.`});renderNurseryDialog();
 }
 else if('addEgg' in button.dataset)addEgg();
 else if('newDay' in button.dataset){keepDraft();newDay();renderNurseryDialog();}
 else if(button.dataset.hatch||'nurseryBack' in button.dataset){keepDraft();nursery.hatching=button.dataset.hatch||'';renderNurseryDialog();nurseryDialog.scrollTop=0;$('nurseryContent').querySelector('input,button')?.focus({preventScroll:true});}
 else if(button.dataset.removeEgg){if(confirm(`Remove the egg of ${egg.speciesName}?`)){keepDraft();setEggs(state.eggs.filter(other=>other!==egg));}}
 else if(button.dataset.rollTrait)rollTrait(button.form,button.dataset.rollTrait,eggSpecies(egg));
});
nurseryDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target,fields=form.elements,data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 hatchEgg(state.eggs.find(({id})=>id===nursery.hatching),{...Object.fromEntries(['nickname','nature','ability','gender','loyalty','level'].map(name=>[name,value(name)])),shiny:fields.shiny.checked,features:data.getAll('feature'),inheritance:readInheritance(form),firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:undefined});
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 nurseryDialog.close();
});
