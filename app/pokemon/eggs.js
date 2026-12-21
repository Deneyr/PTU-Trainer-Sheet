// Eggs: those that wait to hatch, how a new one is made and its hatching (Core pp. 213, 216). What makes eggs is data (`egg` on an Edge or a
// Feature). `draft` is the egg being prepared, and `hatching` the id of the one that hatches.
const nurseryDialog=$('nurseryDialog');
const nursery={draft:null,hatching:''};
function eggSources(){return [...catalogFor('edges'),...catalogFor('features')].filter(element=>element.egg);}
function eggSource(id){return eggSources().find(element=>element.id===id);}
// The item that keeps eggs warm, with its places and the speed it gives them.
function eggCase(){
 const item=catalogFor('items').find(entry=>entry.eggCase);
 return {places:0,speed:1,...item?.eggCase,item};
}
// How many of an item the inventory holds, whatever the name typed for it.
function ownedCount(item){
 const isIt=entry=>item&&window.PTUItemEngine.findItem(catalogFor('items'),entry.name)?.item===item;
 return state.equipmentInventory.reduce((sum,entry)=>sum+(isIt(entry)?Number(entry.quantity)||0:0),0);
}
// The species of an egg. One that only another rules version has is still found.
function eggSpecies({speciesId:id,speciesName:name}){
 return listElement('species',{id,name})||window.PTUVersionEngine.findElement(rulesCatalog,['species'],{id,name});
}
// The lowest forms of an evolutionary line: what hatches from its eggs (Pokédex p. 8).
function hatchlings(species){
 const first=species?.evolution.find(step=>step.stage===1);
 return first?evolutionEntries(first):species?[species]:[];
}

// ---------- The egg being prepared

// A parent of the egg being prepared: a Pokémon of the sheet, or the species of another one, whose Moves aren't known.
function eggParentFacts(role,draft){
 const pokemon=pokemonById(draft[role]),view=pokemon&&pokemonView(pokemon);
 const species=view?view.species:draft[role]==='other'?findSpecies(draft[`${role}Species`]):undefined;
 const moves=view?pokemonLearning(view).moves.entries.filter(({outOfRules})=>!outOfRules).map(({id})=>id):[];
 return species&&{species,gender:pokemon?pokemon.gender:role==='mother'?'Female':'Male',name:pokemon?.nickname||species.name,moves};
}
// What an egg of this kind asks for, as [{label, met}]. met is null when the sheet can't tell. Nothing is blocked.
function eggNeeds(element,parents){
 if(!element)return [];
 const {tool,parents:breeding}=element.egg,machine=tool&&listElement('item',{id:tool}),[mother,father]=parents;
 const found=mother&&father?pokemonEngine.breedingNeeds(mother,father):{genders:null,groups:null};
 return [
  {label:`${element.name} known`,met:ownedWith('egg').includes(element)},
  ...(machine?[{label:`${machine.name} in the inventory`,met:ownedCount(machine)>0}]:[]),
  ...(breeding?[{label:'A female and a male, or the Ditto Egg Group',met:found.genders},{label:'An Egg Group in common',met:found.groups}]:[])
 ];
}
function needsMarkup(needs){
 const mark=met=>met?['is-met','✓']:met===null?['is-review','?']:['is-unmet','✗'];
 return needs.map(({label,met})=>`<span class="${mark(met)[0]}">${mark(met)[1]} ${esc(label)}</span>`).join(' ');
}
// The species an egg can be of, or null when the player types it.
function eggChoices(element,parents){
 if(element?.egg.parents)return [...new Set(parents.flatMap(parent=>hatchlings(parent?.species)))];
 return element?.egg.species?.map(id=>listElement('species',{id})).filter(Boolean)||null;
}
// The first Fossil of the inventory that names a species.
function fossilSpecies(item){
 const isFossil=name=>item&&window.PTUItemEngine.findItem(catalogFor('items'),name)?.item.id===item;
 const names=state.equipmentInventory.map(({name})=>name).filter(isFossil).map(name=>/\(([^()]*)\)\s*$/.exec(name)?.[1]);
 return names.map(name=>name&&findSpecies(name)).find(Boolean);
}
// Changes the egg being prepared. What depends on its parents or its species is worked out again.
function changeDraft(changes){
 const before=nursery.draft;
 const draft={mother:'',father:'',motherSpecies:'',fatherSpecies:'',speciesId:'',hatchDays:'',inheritance:[],roll:'',...before,...changes};
 const element=eggSource(draft.source),parents=['mother','father'].map(role=>element?.egg.parents&&eggParentFacts(role,draft));
 const choices=eggChoices(element,parents),changed=key=>draft[key]!==before?.[key];
 // Another source proposes the Fossil of the inventory; a species that its parents can't have is replaced.
 if(changed('source')&&!changes.speciesId)draft.speciesId=fossilSpecies(element?.egg.from)?.id||'';
 if(choices&&!choices.some(({id})=>id===draft.speciesId))draft.speciesId=choices[0]?.id||'';
 const species=listElement('species',{id:draft.speciesId});
 if(changed('speciesId')||changed('source'))draft.hatchDays=element?.egg.hatchDays??species?.hatchDays??'';
 if(['source','mother','father','motherSpecies','fatherSpecies','speciesId'].some(changed)){
  const ids=pokemonEngine.inheritanceList(species,parents.flatMap(parent=>parent?.moves||[]));
  draft.inheritance=ids.map(id=>({id,name:listElement('move',{id}).name}));
 }
 nursery.draft=draft;
}
// A parent: a Pokémon of the sheet that can take this role, or another one, whose species is typed.
function parentFieldMarkup(role,draft){
 const unfit=role==='mother'?'Male':'Female',value=draft[role];
 const options=state.pokemon.filter(pokemon=>pokemon.gender!==unfit).map(pokemon=>parentOption(pokemon,value)).join('');
 const other=value==='other'?'<input type="text" list="speciesNames" autocomplete="off" '
  +`data-draft="${role}Species" data-focus-key="egg-${role}-species" `
  +`value="${esc(draft[`${role}Species`])}" placeholder="Its species" aria-label="Species of the other Pokémon">`:'';
 return `<div class="form-field"><label for="egg-${role}">${role==='mother'?'FEMALE':'MALE'}, OR THE ONE IN ITS ROLE</label>`
  +`<select id="egg-${role}" data-draft="${role}" data-focus-key="egg-${role}"><option value="">Choose…</option>${options}`
  +`<option value="other" ${value==='other'?'selected':''}>Another Pokémon…</option></select>${other}</div>`;
}
function parentOption(pokemon,value){
 const {name}=pokemonView(pokemon),mark={Female:' ♀',Male:' ♂'}[pokemon.gender]||'';
 const label=pokemon.nickname?`${pokemon.nickname} (${name})`:name;
 return `<option value="${esc(pokemon.id)}" ${pokemon.id===value?'selected':''}>${esc(label)}${mark}</option>`;
}
function newEggMarkup(draft){
 const element=eggSource(draft.source),breeding=element?.egg.parents,species=listElement('species',{id:draft.speciesId});
 const parents=['mother','father'].map(role=>breeding&&eggParentFacts(role,draft)),choices=eggChoices(element,parents);
 const sources=eggSources().map(({id,name,egg})=>{
  const label=egg.parents?`Two Pokémon (${name})`:egg.from?`A ${listElement('item',{id:egg.from}).name} (${name})`:name;
  return `<option value="${esc(id)}" ${id===draft.source?'selected':''}>${esc(label)}</option>`;
 }).join('');
 const sourceField=`<label class="form-field"><span>WHERE IT COMES FROM</span><select data-draft="source" data-focus-key="egg-source">${sources}`
  +`<option value="" ${draft.source?'':'selected'}>Found, given or any other way</option></select></label>`;
 const parentFields=breeding?parentFieldMarkup('mother',draft)+parentFieldMarkup('father',draft):'';
 const daysField='<label class="form-field"><span>DAYS TO HATCH, ON AVERAGE</span>'
  +'<input type="number" inputmode="decimal" min="0" step="any" name="hatchDays" '
  +`value="${esc(draft.hatchDays)}" placeholder="Ask the Game Master"></label>`;
 const note=breeding?'<p class="training-note">The Egg Moves of the child, and those a TM teaches it, that either parent knows. '
  +'Add those of a parent that isn’t on this sheet.</p>':'';
 const inheritance=`<details class="rules-entry" data-egg-inheritance ${draft.inheritance.length?'open':''}>`
  +`<summary>Inheritance Move List <small>${draft.inheritance.length}</small></summary>`
  +`<div class="inheritance-field">${note}${inheritanceMarkup(species,draft.inheritance)}</div></details>`;
 const add=`<button type="button" class="pokemon-action is-primary" data-add-egg data-focus-key="egg-add" ${species?'':'disabled'}>`
  +'ADD THE EGG</button>';
 return `<section><h3>NEW EGG ${element?elementRuleLink(element):''}</h3>
  ${sourceField}
  ${element?`<p class="egg-needs">${needsMarkup(eggNeeds(element,parents))}</p>`:''}
  <div class="form-grid">${parentFields}${eggSpeciesField(draft,choices,parents,species)}${daysField}</div>
  ${inheritance}
  <div class="training-actions">${add}</div></section>`;
}
// The species of the egg: one of those it can be, with a roll between those of its parents (Core p. 216), or typed.
function eggSpeciesField(draft,choices,parents,species){
 if(!choices){
  return '<label class="form-field"><span>SPECIES OF THE EGG</span><input type="text" list="speciesNames" autocomplete="off" data-draft="species" '
   +`data-focus-key="egg-species" value="${esc(species?.name||'')}" placeholder="Search a species…"></label>`;
 }
 const breeding=eggSource(draft.source)?.egg.parents;
 const options=optionTags(choices.map(({id,name})=>({value:id,label:name})),draft.speciesId)||'<option value="">Parents first</option>';
 const roll=breeding?'<button type="button" class="pokemon-action" data-roll-egg data-focus-key="egg-roll" '
  +`${parents.every(Boolean)?'':'disabled'}>ROLL 1D20</button>`:'';
 return `<div class="form-field"><label for="egg-species">SPECIES OF THE EGG</label><span class="field-with-button">`
  +`<select id="egg-species" data-draft="speciesId" data-focus-key="egg-species" ${choices.length?'':'disabled'}>${options}</select>${roll}</span>`
  +`${draft.roll?`<small role="status">${esc(draft.roll)}</small>`:''}</div>`;
}
// A button that opens the rules of what makes the egg.
function elementRuleLink({egg,id,name}){
 const rule=egg.parents?'breeding-pokemon':egg.from&&'pokemon-fossils';
 if(rule)return ruleLink(rule);
 return `<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}" aria-label="Read the rules: ${esc(name)}">Rules</button>`;
}

// ---------- The eggs waiting

// An egg, its days and its warmer. It can be hatched at any time: the Game Master decides.
function eggMarkup(egg){
 const species=eggSpecies(egg),name=species?.name||egg.speciesName,ready=egg.hatchDays>0&&egg.days>=egg.hatchDays,type=species?.types[0];
 const left=Math.round((egg.hatchDays-egg.days)*100)/100,warmer=eggCase().item;
 const field=(key,label)=>`<label><span>${label}</span>`
  +`<input type="number" inputmode="decimal" min="0" step="any" data-egg="${esc(egg.id)}" data-egg-value="${key}" `
  +`data-focus-key="${key}-${esc(egg.id)}" value="${egg[key]||(key==='days'?0:'')}"></label>`;
 const time=ready?'Ready to hatch':egg.hatchDays?`${left} day${left===1?'':'s'} left`:'Hatch Rate unknown: ask the Game Master';
 const parents=egg.parents?`<small>${esc(egg.parents)}</small>`:'';
 const inheritance=egg.inheritance.length?`<small>Inheritance: ${esc(egg.inheritance.map(move=>move.name).join(', '))}</small>`:'';
 const warmerField=warmer?`<label class="check-field">`
  +`<input type="checkbox" data-egg="${esc(egg.id)}" data-egg-value="warmer" data-focus-key="warmer-${esc(egg.id)}" `
  +`${egg.warmer?'checked':''}> ${esc(warmer.name)}</label>`:'';
 const hatch=`<button type="button" class="pokemon-action ${ready?'is-primary':''}" data-hatch="${esc(egg.id)}" `
  +`data-focus-key="hatch-${esc(egg.id)}">HATCH…</button>`;
 const remove=`<button type="button" class="pokemon-action is-danger" data-remove-egg="${esc(egg.id)}" aria-label="Remove the egg of ${esc(name)}">`
  +'REMOVE</button>';
 const art=`<span class="storage-mon-mark ${typeClass(type)}">${speciesArt(species?.id,type,{small:true})}</span>`;
 return `<li class="learn-row egg-row ${typeClass(type)} ${ready?'is-known':''}">${art}
  <div><p><strong>${species?elementLinkOrName(species):esc(name)}</strong> ${time}</p>${parents}${inheritance}
   <div class="egg-days">${field('days','DAY')}${field('hatchDays','OF')}${warmerField}</div></div>
  <span class="egg-actions">${hatch}${remove}</span></li>`;
}
function elementLinkOrName(species){return listElement('species',{id:species.id})?elementLink('species',species.id):esc(species.name);}
// The eggs, a warning when the warmers of the inventory have too few places, then the new egg.
function nurseryMarkup(){
 const {item,places}=eggCase(),warm=state.eggs.filter(egg=>egg.warmer).length,room=places*ownedCount(item),count=state.eggs.length;
 const eggs=count?`<ul class="learn-rows">${state.eggs.map(eggMarkup).join('')}</ul>`
  :'<p class="pokemon-panel-empty">No egg is waiting to hatch.</p>';
 const full=warm>room
  ?`<p class="is-review">${warm} egg${warm>1?'s':''} in an ${esc(item.name)}, and room for ${room} in those of the inventory.</p>`:'';
 const newDayButton=count?'<div class="training-actions"><button type="button" class="pokemon-action" data-new-day data-focus-key="new-day" '
  +'title="The eggs are one day older, and every Pokémon can be trained again">NEW DAY</button></div>':'';
 return `<section><h3>YOUR EGGS <small>${count}</small></h3>${eggs}
  ${full}
  ${newDayButton}</section>
 ${newEggMarkup(nursery.draft)}`;
}

// ---------- Hatching

// Who decides a trait of the hatchling: {yours, text}.
function traitRule(element,trait){
 const wanted=element?.egg.choose?.[trait],skill=element?.egg.skill,yours=wanted===true||Boolean(wanted)&&rank(skill)>=RANKS.indexOf(wanted)+1;
 const text=yours?`Yours to choose${wanted===true?'':` (${wanted} ${skill})`}`
  :wanted?`The Game Master decides, or roll. Yours to choose at ${wanted} ${skill}.`:'The Game Master decides, or roll.';
 return {yours,text};
}
// A trait that is chosen or rolled. text: who decides, and yours when it is the player. none: what it says without any option.
function traitField(id,name,label,options,roll,{yours=false,text='',none='',value=''}={}){
 const choices=options.map(([key,label])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`).join('');
 const select=`<select id="${id}" name="${name}" ${options.length?'':'disabled'}>`
  +`<option value="">${options.length?'Choose…':esc(none||'—')}</option>${choices}</select>`;
 const button=options.length?`<button type="button" class="pokemon-action" data-roll-trait="${name}">${roll}</button>`:'';
 return `<div class="form-field"><label for="${id}">${label}</label><span class="field-with-button">${select}${button}</span>`
  +`<small class="${yours?'is-met':''}" data-trait-note="${name}">${esc(options.length?text:'')}</small></div>`;
}
function natureOptions(){return catalogFor('natures').map(nature=>[nature.id,natureLabel(nature)]);}
function abilityOption(option){return [`${option.id}|${option.choice}`,abilityName({...option,element:listElement('ability',option)})];}
// The form of the hatchling. A Feature used at hatching (Fossil Restoration) can be ticked.
function hatchMarkup(egg){
 const species=eggSpecies(egg),element=eggSource(egg.source),genders=pokemonEngine.genders(species?.genderRatio);
 const abilities=pokemonEngine.abilityOptions({basic:species?.abilities.basic});
 const atHatching=ownedWith('onPokemon').filter(({onPokemon})=>onPokemon.atHatching&&onPokemon.atHatching===egg.source);
 const trait=(name,label,options,roll)=>traitField(`hatch-${name}`,name,label,options,roll,{...traitRule(element,name),none:species?.genderRatio});
 const level='<label class="form-field"><span>LEVEL ON HATCHING</span><input name="level" type="number" inputmode="numeric" min="1" max="100" '
  +`value="${egg.level}" required></label>`;
 const {hatched}=pokemonEngine.LOYALTY;
 const loyalty=`<label class="form-field"><span>LOYALTY · 0 TO 6</span>`
  +`<input name="loyalty" type="number" inputmode="numeric" min="0" max="6" value="${hatched}">`
  +`<small>Most hatchlings begin at ${hatched} (Core p. 211).</small></label>`;
 const shiny='<div class="hatch-shiny"><label class="check-field is-shiny"><input name="shiny" type="checkbox"> Shiny</label>'
  +'<button type="button" class="pokemon-action" data-roll-trait="shiny">ROLL 1D100</button>'
  +'<small data-trait-note="shiny">On 1 or 100, it is special in some way: the Game Master decides.</small></div>';
 const features=atHatching.map(({id,name,onPokemon})=>`<label class="check-field">`
  +`<input name="feature" type="checkbox" value="${esc(id)}"> Use ${esc(name)} `
  +`<small>${onPokemon.tutorPoints||0} Tutor Points</small></label>`).join('');
 const inheritance=`<details class="rules-entry" ${egg.inheritance.length?'open':''}>`
  +`<summary>Inheritance Move List <small>${egg.inheritance.length}</small></summary>`
  +`<div class="inheritance-field">${inheritanceMarkup(species,egg.inheritance)}${earlyInheritanceMarkup()}</div></details>`;
 return `<form class="growth-form" data-hatching>
 <div class="form-grid">
  <label class="form-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  ${level}
  ${trait('nature','NATURE',natureOptions(),'ROLL 2D6')}
  ${trait('ability','ABILITY',abilities.map(abilityOption),'ROLL')}
  ${trait('gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100')}
  ${loyalty}
 </div>
 ${shiny}
 ${newSpeciesField(species)}
 ${features}
 ${inheritance}
 ${windowFooter('data-nursery-back','HATCH')}</form>`;
}
// The control in use keeps the focus once the window is drawn again.
function renderNurseryDialog(){
 const key=document.activeElement?.dataset?.focusKey,egg=state.eggs.find(({id})=>id===nursery.hatching);
 $('nurseryTitle').textContent=egg?`Hatching: ${eggSpecies(egg)?.name||egg.speciesName}`:'Eggs';
 $('nurseryContent').innerHTML=egg?hatchMarkup(egg):nurseryMarkup();
 $('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 if(key)$('nurseryContent').querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
// The window opens on a new egg of two Pokémon, when the rules have Breeding.
function openNurseryDialog(){
 nursery.hatching='';
 nursery.draft=null;
 changeDraft({source:eggSources().find(({egg})=>egg.parents)?.id||''});
 renderNurseryDialog();
 nurseryDialog.showModal();
}
// What is typed in the draft and doesn't draw it again.
function keepDraft(){
 const content=$('nurseryContent'),days=content.querySelector('[name=hatchDays]');
 if(days&&!nursery.hatching)Object.assign(nursery.draft,{hatchDays:days.value,inheritance:readInheritance(content)});
}
function setEggs(eggs){
 state.eggs=pokemonEngine.normalizeEggs(eggs);
 save();
 renderNurseryDialog();
}
// The egg prepared joins the others, and a new draft of the same source starts.
function addEgg(){
 keepDraft();
 const {draft}=nursery,species=listElement('species',{id:draft.speciesId}),element=eggSource(draft.source);
 if(!species)return;
 const names=element?.egg.parents?['mother','father'].map(role=>eggParentFacts(role,draft)?.name).filter(Boolean):[];
 nursery.draft=null;
 changeDraft({source:draft.source});
 setEggs([...state.eggs,{
  speciesId:species.id,speciesName:species.name,source:draft.source,parents:names.join(' × ')||element?.name||'',inheritance:draft.inheritance,
  level:element?.egg.level||1,hatchDays:draft.hatchDays
 }]);
 nurseryDialog.scrollTop=0;
}
// The Pokémon that comes out. values: what its form says. A Feature used on it may give its second Basic Ability (Core p. 146).
function hatchEgg(egg,{ability,features=[],level,...values}){
 const species=eggSpecies(egg),options=pokemonEngine.abilityOptions({basic:species?.abilities.basic}),uses=features.map(listFeature);
 const extra=uses.some(({onPokemon})=>onPokemon.abilitySlots)&&options.length===2?options:options.filter(({id,choice})=>`${id}|${choice}`===ability);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{
  ...values,speciesId:egg.speciesId,speciesName:egg.speciesName,experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),
  abilities:extra.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name})),
  features:uses.map(({id,name})=>({id,name,choice:'',choice2:''}))
 }));
 state.eggs=state.eggs.filter(({id})=>id!==egg.id);
 selectedPokemonId=state.pokemon.at(-1).id;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
// Rolls a trait of a Pokémon that hatches or is caught, and says what came out.
function rollTrait(form,name,species){
 const field=form.elements[name],note=form.querySelector(`[data-trait-note="${name}"]`),roll=pokemonEngine.rollDie(100);
 if(name==='nature')field.value=pokemonEngine.rollNature(catalogFor('natures')).id;
 else if(name==='gender')field.value=pokemonEngine.rolledGender(species.genderRatio,roll);
 else if(name==='shiny')field.checked=pokemonEngine.rolledShiny(roll);
 else field.value=rolledAbility(form,field);
 note.classList.remove('is-met');
 if(name==='gender')note.textContent=`Rolled ${roll}: female on ${100-species.genderRatio} or less.`;
 else if(name==='shiny')note.textContent=`Rolled ${roll}: ${field.checked?'special in some way, the Game Master decides.':'not Shiny.'}`;
 else note.textContent=`Rolled: ${field.selectedOptions[0].textContent}.`;
}
// An Ability: not the one of another slot, while there is a choice.
function rolledAbility(form,field){
 const taken=[...form.elements].filter(other=>other!==field&&/^ability/.test(other.name)).map(({value})=>value);
 const all=[...field.options].filter(({value})=>value),free=all.filter(({value})=>!taken.includes(value)),from=free.length?free:all;
 return from[pokemonEngine.rollDie(from.length)-1].value;
}

// ---------- Listeners

// A field of the draft draws the window again; a field of an egg saves it.
function changeNurseryField(target){
 const {draft:key,egg:id,eggValue}=target.dataset;
 if('addInheritance' in target.dataset)addInheritance(target);
 else if(key){
  keepDraft();
  changeDraft({roll:'',...(key==='species'?{speciesId:findSpecies(target.value)?.id||''}:{[key]:target.value})});
  renderNurseryDialog();
 }else if(id){
  keepDraft();
  setEggs(state.eggs.map(egg=>egg.id===id?{...egg,[eggValue]:eggValue==='warmer'?target.checked:target.value}:egg));
 }
}
// The species of the egg is that of one of its parents, by a roll (Core p. 216).
function rollEggSpecies(){
 const roll=pokemonEngine.rollDie(20),role=pokemonEngine.eggParent(roll);
 keepDraft();
 const speciesId=hatchlings(eggParentFacts(role,nursery.draft).species)[0].id;
 changeDraft({speciesId,roll:`Rolled ${roll}: the species of the ${role==='mother'?'female':'male'}.`});
 renderNurseryDialog();
}
// id: the egg that hatches, or '' for the list of the eggs.
function showHatching(id){
 keepDraft();
 nursery.hatching=id;
 renderNurseryDialog();
 nurseryDialog.scrollTop=0;
 $('nurseryContent').querySelector('input,button')?.focus({preventScroll:true});
}
function removeEgg(egg){
 if(!confirm(`Remove the egg of ${egg.speciesName}?`))return;
 keepDraft();
 setEggs(state.eggs.filter(other=>other!==egg));
}
function clickNurseryButton(button){
 const egg=state.eggs.find(({id})=>id===(button.dataset.hatch||button.dataset.removeEgg||nursery.hatching));
 if('rollEgg' in button.dataset)rollEggSpecies();
 else if('addEgg' in button.dataset)addEgg();
 else if('newDay' in button.dataset){
  keepDraft();
  newDay();
  renderNurseryDialog();
 }else if(button.dataset.hatch||'nurseryBack' in button.dataset)showHatching(button.dataset.hatch||'');
 else if(button.dataset.removeEgg)removeEgg(egg);
 else if(button.dataset.rollTrait)rollTrait(button.form,button.dataset.rollTrait,eggSpecies(egg));
}
function hatchFromForm(form){
 const fields=form.elements,data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 hatchEgg(state.eggs.find(({id})=>id===nursery.hatching),{
  ...Object.fromEntries(['nickname','nature','ability','gender','loyalty','level'].map(name=>[name,value(name)])),shiny:fields.shiny.checked,
  features:data.getAll('feature'),inheritance:readInheritance(form),
  firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:undefined
 });
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 nurseryDialog.close();
}
nurseryDialog.addEventListener('change',({target})=>changeNurseryField(target));
nurseryDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===nurseryDialog||button?.matches('[data-close-nursery]'))nurseryDialog.close();
 else if(button)clickNurseryButton(button);
});
nurseryDialog.addEventListener('submit',event=>{
 event.preventDefault();
 hatchFromForm(event.target);
});
