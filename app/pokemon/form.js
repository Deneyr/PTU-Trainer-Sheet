// The form that creates a Pokémon, or changes the one whose id it holds.
let editedPokemonId=null;
const pokemonDialog=$('pokemonDialog');
const pokemonForm=$('pokemonForm');
// A species is found by the name of its entry, or by the one its forms share.
function findSpecies(name){
 const list=catalogFor('species');
 return list.find(entry=>sameName(entry.name,name))||list.find(entry=>sameName(entry.species,name));
}
// The species of the form. One that only another rules version has keeps its name in the field.
function editedSpecies(){
 const kept=pokemonById(editedPokemonId),name=pokemonForm.elements.species.value;
 return findSpecies(name)||(kept&&sameName(name,kept.speciesName)?pokemonView(kept).species:undefined);
}

// ---------- Filling the form

function openPokemonForm(pokemon,speciesName=''){
 editedPokemonId=pokemon?.id??null;
 pokemonForm.reset();
 const fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart,experience=pokemon?.experience??0;
 $('pokemonDialogTitle').textContent=pokemon?`Edit ${pokemon.nickname||pokemonView(pokemon).name}`:'New Pokémon';
 const natures=catalogFor('natures').map(nature=>`<option value="${esc(nature.id)}">${esc(natureLabel(nature))}</option>`).join('');
 fields.nature.innerHTML=`<option value="">Choose a Nature…</option>${natures}`;
 $('pokemonVitamins').innerHTML=catalogFor('items').filter(item=>item.baseStat||item.tutorPoints).map(item=>vitaminField(item,pokemon)).join('');
 $('pokemonSuppressants').innerHTML=STAT_NAMES.map(stat=>suppressantField(stat,pokemon)).join('');
 const values={
  species:pokemon?pokemonView(pokemon).name:speciesName,nickname:pokemon?.nickname??'',level:pokemonEngine.levelFor(chart,experience),experience,
  nature:pokemon?.nature??'',loyalty:pokemon?.loyalty??pokemonEngine.LOYALTY.start,heldItem:pokemon?.heldItem??'',image:pokemon?.image??'',
  notes:pokemon?.notes??''
 };
 Object.entries(values).forEach(([name,value])=>{fields[name].value=value;});
 fillPokemonSkills(pokemon);
 fillInheritance(pokemon);
 fields.shiny.checked=Boolean(pokemon?.shiny);
 renderPokemonGenders(pokemon?.gender);
 fields.species.setCustomValidity('');
 pokemonDialog.showModal();
 (pokemon||speciesName?fields.nickname:fields.species).focus();
}
// Vitamins raise a Base Stat, and Heart Booster gives Tutor Points (Core p. 299).
function vitaminField(item,pokemon){
 const gives=item.baseStat?esc(STAT_LABELS[item.baseStat]):`${item.tutorPoints} TP`;
 return usedCountField(`${esc(item.name)} · ${gives}`,`data-vitamin="${esc(item.id)}"`,pokemon?.vitamins[item.id]);
}
function suppressantField(stat,pokemon){
 return usedCountField(`${esc(STAT_LABELS[stat])} −1`,`data-suppressant="${esc(stat)}"`,pokemon?.suppressants[stat]);
}
// How many of something were used. data: the attribute that says of what.
function usedCountField(label,data,count){
 return `<label class="form-field"><span>${label}</span><input type="number" inputmode="numeric" min="0" max="99"
  ${data} value="${Number(count)||0}"></label>`;
}
// Skill Background, and the Skills the Game Master assigns (Core p. 201).
function fillPokemonSkills(pokemon){
 const names=SKILLS.map(([name])=>name),background=pokemon?.background,printed=pokemon&&pokemonView(pokemon).species?.skills||{};
 const select=(kind,index)=>{
  const options=names.map(name=>`<option ${background?.[kind][index]===name?'selected':''}>${name}</option>`).join('');
  return `<select name="${kind}" aria-label="Skill ${kind} ${index+1}"><option value="">—</option>${options}</select>`;
 };
 pokemonForm.elements.backgroundName.value=background?.name||'';
 $('pokemonBackground').innerHTML=[['raised','RAISED BY ONE RANK'],['lowered','LOWERED BY ONE RANK']].map(([kind,label])=>
  `<div class="form-field"><span>${label}</span>${[0,1,2].map(index=>select(kind,index)).join('')}</div>`).join('');
 // The species prints these Skills itself.
 const printedSkills=['Athletics','Acrobatics','Combat','Stealth','Perception','Focus'];
 $('pokemonAssignedSkills').innerHTML=names.filter(name=>!printedSkills.includes(name)).map(name=>assignedSkillField(name,pokemon,printed)).join('');
 $('pokemonAssigned').open=Boolean(pokemon&&Object.keys(pokemon.skills).length);
}
function assignedSkillField(name,pokemon,printed){
 return `<label class="form-field"><span>${name}</span><input type="text" data-assigned-skill="${name}" maxlength="6" pattern="[1-6]d6([+\\-]\\d+)?"
  title="A roll such as 3d6+2" placeholder="${esc(printed[name]||'—')}" value="${esc(pokemon?.skills[name]||'')}"></label>`;
}
// Only the genders the species can have.
function renderPokemonGenders(chosen=pokemonForm.elements.gender.value){
 const ratio=editedSpecies()?.genderRatio,genders=pokemonEngine.genders(ratio),field=pokemonForm.elements.gender;
 const options=genders.map(gender=>`<option ${gender===chosen?'selected':''}>${gender}</option>`).join('');
 field.innerHTML=`<option value="">${genders.length?'Unknown':esc(ratio)}</option>${options}`;
 field.disabled=!genders.length;
}

// ---------- The Inheritance Move List (Core p. 213)

// Each Move is ticked, and one is added from the lists of the species.
function inheritanceChip({id,name}){
 const box=`<input type="checkbox" name="inheritance" value="${esc(id)}" data-move-name="${esc(name)}" checked>`;
 return `<label class="inheritance-move">${box} ${esc(name)}</label>`;
}
// A species of another rules version may list Moves that the rules of the Trainer don't have: they aren't offered.
function inheritanceMarkup(species,moves){
 const family=lineage(species);
 const named=ids=>[...new Set(ids)].map(id=>listElement('move',{id})).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name));
 const group=([label,list])=>{
  const entries=named(family.flatMap(entry=>entry[list]||[]));
  const options=entries.map(({id,name})=>`<option value="${esc(id)}">${esc(name)}</option>`).join('');
  return entries.length?`<optgroup label="${label}">${options}</optgroup>`:'';
 };
 const groups=[['Egg Moves','eggMoves'],['TM Moves','tmMoves'],['TM/Tutor Moves','tmTutorMoves'],['Tutor Moves','tutorMoves']].map(group).join('');
 const chips=`<div class="inheritance-moves" data-inheritance-list>${moves.map(inheritanceChip).join('')}</div>`;
 const choice=`<option value="">${groups?'Choose…':'Choose a species first'}</option>${groups}`;
 return `${chips}<label class="form-field"><span>ADD A MOVE</span><select data-add-inheritance ${groups?'':'disabled'}>${choice}</select></label>`;
}
function readInheritance(root){
 return [...root.querySelectorAll('[name=inheritance]:checked')].map(({value,dataset})=>({id:value,name:dataset.moveName}));
}
function addInheritance(select){
 const list=select.closest('label').previousElementSibling,id=select.value,own=[...list.querySelectorAll('input')].find(({value})=>value===id);
 if(own)own.checked=true;
 else if(id)list.insertAdjacentHTML('beforeend',inheritanceChip(listElement('move',{id})));
 select.value='';
}
// The book that brings the first Inheritance Move forward, in the rules versions that have one.
function earlyInheritance(){return catalogFor('items').find(item=>item.firstInheritance);}
function earlyInheritanceMarkup(level=pokemonEngine.FIRST_INHERITANCE){
 const book=earlyInheritance(),early=level<pokemonEngine.FIRST_INHERITANCE;
 if(!book&&!early)return '';
 const at=early?level:book.firstInheritance,source=book?` <small>${esc(book.name)}</small>`:'';
 const box=`<input type="checkbox" name="firstInheritance" value="${at}" ${early?'checked':''}>`;
 return `<label class="check-field">${box} First one at Level ${at}${source}</label>`;
}
function fillInheritance(pokemon,moves=pokemon?.inheritance||[]){
 $('pokemonInheritance').innerHTML=inheritanceMarkup(editedSpecies(),moves)+earlyInheritanceMarkup(pokemon?.firstInheritance);
 $('pokemonInheritanceSection').open=moves.length>0;
}

// ---------- Saving it

// The Level and the Experience follow each other. Another species changes the genders and the Moves to inherit.
function typePokemonForm({name,value}){
 const fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart;
 if(name==='level'&&value)fields.experience.value=pokemonEngine.experienceFor(chart,value);
 if(name==='experience')fields.level.value=pokemonEngine.levelFor(chart,Number(value)||0);
 if(name==='species'){
  fields.species.setCustomValidity('');
  renderPokemonGenders();
  fillInheritance(pokemonById(editedPokemonId),readInheritance(pokemonForm));
 }
}
// What the form holds, or null after showing what is wrong.
function pokemonFormValues(){
 const fields=pokemonForm.elements,species=editedSpecies();
 if(!species){
  fields.species.setCustomValidity('No entry of the Pokédex has this name.');
  fields.species.reportValidity();
  return null;
 }
 if(!fields.image.reportValidity())return null;
 const assigned=[...pokemonForm.querySelectorAll('[data-assigned-skill]')],wrong=assigned.find(field=>!field.checkValidity());
 if(wrong){$('pokemonAssigned').open=true;wrong.reportValidity();return null;}
 const chosen=name=>[...pokemonForm.querySelectorAll(`[name=${name}]`)].map(field=>field.value).filter(Boolean);
 const used=kind=>Object.fromEntries([...pokemonForm.querySelectorAll(`[data-${kind}]`)].map(field=>[field.dataset[kind],field.value]));
 return {
  skills:Object.fromEntries(assigned.filter(field=>field.value).map(field=>[field.dataset.assignedSkill,field.value])),
  background:{name:fields.backgroundName.value.trim(),raised:chosen('raised'),lowered:chosen('lowered')},
  speciesId:species.id,speciesName:species.name,gender:fields.gender.value,shiny:fields.shiny.checked,
  inheritance:readInheritance(pokemonForm),
  firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:pokemonEngine.FIRST_INHERITANCE,
  ...Object.fromEntries(['nickname','nature','experience','loyalty','heldItem','image','notes'].map(name=>[name,fields[name].value.trim()])),
  vitamins:used('vitamin'),suppressants:used('suppressant')
 };
}
function savePokemonForm(){
 const values=pokemonFormValues();
 if(!values)return;
 if(editedPokemonId){
  // Vitamins that don't raise a Base Stat aren't in the form. Experience typed here is a correction: it leaves no Level to see.
  const {id,vitamins,experience}=pokemonById(editedPokemonId),corrected=Number(values.experience)!==experience;
  updatePokemon(id,{...values,vitamins:{...vitamins,...values.vitamins},...(corrected&&{seenLevel:0})});
 }else{
  setPokemonRoster(pokemonEngine.add(pokemonRoster(),values));
  selectedPokemonId=state.pokemon.at(-1).id;
  renderPokemonParty();refreshPrerequisiteViews();save();
 }
 pokemonDialog.close();
}

pokemonForm.addEventListener('input',event=>typePokemonForm(event.target));
pokemonForm.addEventListener('change',({target})=>{if('addInheritance' in target.dataset)addInheritance(target);});
pokemonForm.addEventListener('submit',event=>{
 event.preventDefault();
 savePokemonForm();
});
pokemonDialog.addEventListener('click',event=>{
 if(event.target===pokemonDialog||event.target.closest('[data-close-pokemon-form]'))pokemonDialog.close();
 if(event.target.closest('[data-roll-nature]'))pokemonForm.elements.nature.value=pokemonEngine.rollNature(catalogFor('natures')).id;
});
