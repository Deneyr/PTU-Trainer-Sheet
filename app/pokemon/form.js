// The form that creates a Pokémon, or changes the one whose id it holds.
let editedPokemonId=null;
const pokemonDialog=$('pokemonDialog');
const pokemonForm=$('pokemonForm');
// A species is found by the name of its entry, or by the one its forms share.
function findSpecies(name){const list=catalogFor('species');return list.find(entry=>sameName(entry.name,name))||list.find(entry=>sameName(entry.species,name));}
// The species of the form. One that only another rules version has keeps its name in the field.
function editedSpecies(){const kept=pokemonById(editedPokemonId),name=pokemonForm.elements.species.value;return findSpecies(name)||(kept&&sameName(name,kept.speciesName)?pokemonView(kept).species:undefined);}
function openPokemonForm(pokemon,speciesName=''){
 editedPokemonId=pokemon?.id??null;pokemonForm.reset();
 const fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart,experience=pokemon?.experience??0;
 $('pokemonDialogTitle').textContent=pokemon?`Edit ${pokemon.nickname||pokemonView(pokemon).name}`:'New Pokémon';
 fields.nature.innerHTML=`<option value="">Choose a Nature…</option>${catalogFor('natures').map(nature=>`<option value="${esc(nature.id)}">${esc(natureLabel(nature))}</option>`).join('')}`;
 $('pokemonVitamins').innerHTML=catalogFor('items').filter(item=>item.baseStat||item.tutorPoints).map(item=>`<label class="form-field"><span>${esc(item.name)} · ${item.baseStat?esc(STAT_LABELS[item.baseStat]):`${item.tutorPoints} TP`}</span><input type="number" inputmode="numeric" min="0" max="99" data-vitamin="${esc(item.id)}" value="${Number(pokemon?.vitamins[item.id])||0}"></label>`).join('');
 Object.entries({species:pokemon?pokemonView(pokemon).name:speciesName,nickname:pokemon?.nickname??'',level:pokemonEngine.levelFor(chart,experience),experience,nature:pokemon?.nature??'',loyalty:pokemon?.loyalty??pokemonEngine.LOYALTY.start,heldItem:pokemon?.heldItem??'',image:pokemon?.image??'',notes:pokemon?.notes??''}).forEach(([name,value])=>{fields[name].value=value;});
 fillPokemonSkills(pokemon);fillInheritance(pokemon);fields.shiny.checked=Boolean(pokemon?.shiny);renderPokemonGenders(pokemon?.gender);fields.species.setCustomValidity('');
 pokemonDialog.showModal();(pokemon||speciesName?fields.nickname:fields.species).focus();
}
// Skill Background, and the Skills the Game Master assigns (Core p. 201).
function fillPokemonSkills(pokemon){
 const names=SKILLS.map(([name])=>name),background=pokemon?.background,printed=pokemon&&pokemonView(pokemon).species?.skills||{};
 const select=(kind,index)=>`<select name="${kind}" aria-label="Skill ${kind} ${index+1}"><option value="">—</option>${names.map(name=>`<option ${background?.[kind][index]===name?'selected':''}>${name}</option>`).join('')}</select>`;
 pokemonForm.elements.backgroundName.value=background?.name||'';
 $('pokemonBackground').innerHTML=[['raised','RAISED BY ONE RANK'],['lowered','LOWERED BY ONE RANK']].map(([kind,label])=>`<div class="form-field"><span>${label}</span>${[0,1,2].map(index=>select(kind,index)).join('')}</div>`).join('');
 $('pokemonAssignedSkills').innerHTML=names.filter(name=>!['Athletics','Acrobatics','Combat','Stealth','Perception','Focus'].includes(name)).map(name=>`<label class="form-field"><span>${name}</span><input type="text" data-assigned-skill="${name}" maxlength="6" pattern="[1-6]d6([+\\-]\\d+)?" title="A roll such as 3d6+2" placeholder="${esc(printed[name]||'—')}" value="${esc(pokemon?.skills[name]||'')}"></label>`).join('');
 $('pokemonAssigned').open=Boolean(pokemon&&Object.keys(pokemon.skills).length);
}
// The Inheritance Move List of a Pokémon (Core p. 213). Each Move is ticked, and one is added from the lists of the species.
function inheritanceChip({id,name}){return `<label class="inheritance-move"><input type="checkbox" name="inheritance" value="${esc(id)}" data-move-name="${esc(name)}" checked> ${esc(name)}</label>`;}
function inheritanceMarkup(species,moves){
 const family=lineage(species),named=ids=>[...new Set(ids)].map(id=>listElement('move',{id})).sort((a,b)=>a.name.localeCompare(b.name));
 const groups=[['Egg Moves','eggMoves'],['TM Moves','tmMoves'],['TM/Tutor Moves','tmTutorMoves'],['Tutor Moves','tutorMoves']].map(([label,list])=>{const entries=named(family.flatMap(entry=>entry[list]||[]));return entries.length?`<optgroup label="${label}">${entries.map(({id,name})=>`<option value="${esc(id)}">${esc(name)}</option>`).join('')}</optgroup>`:'';}).join('');
 return `<div class="inheritance-moves" data-inheritance-list>${moves.map(inheritanceChip).join('')}</div><label class="form-field"><span>ADD A MOVE</span><select data-add-inheritance ${groups?'':'disabled'}><option value="">${groups?'Choose…':'Choose a species first'}</option>${groups}</select></label>`;
}
function readInheritance(root){return [...root.querySelectorAll('[name=inheritance]:checked')].map(({value,dataset})=>({id:value,name:dataset.moveName}));}
function addInheritance(select){
 const list=select.closest('label').previousElementSibling,id=select.value,own=[...list.querySelectorAll('input')].find(({value})=>value===id);
 if(own)own.checked=true;else if(id)list.insertAdjacentHTML('beforeend',inheritanceChip(listElement('move',{id})));
 select.value='';
}
// The book that brings the first Inheritance Move forward, in the rules versions that have one.
function earlyInheritance(){return catalogFor('items').find(item=>item.firstInheritance);}
function earlyInheritanceMarkup(level=pokemonEngine.FIRST_INHERITANCE){
 const book=earlyInheritance(),early=level<pokemonEngine.FIRST_INHERITANCE;
 return book||early?`<label class="check-field"><input type="checkbox" name="firstInheritance" value="${early?level:book.firstInheritance}" ${early?'checked':''}> First one at Level ${early?level:book.firstInheritance}${book?` <small>${esc(book.name)}</small>`:''}</label>`:'';
}
function fillInheritance(pokemon,moves=pokemon?.inheritance||[]){
 $('pokemonInheritance').innerHTML=inheritanceMarkup(editedSpecies(),moves)+earlyInheritanceMarkup(pokemon?.firstInheritance);
 $('pokemonInheritanceSection').open=moves.length>0;
}
// Only the genders the species can have.
function renderPokemonGenders(chosen=pokemonForm.elements.gender.value){
 const ratio=editedSpecies()?.genderRatio,genders=pokemonEngine.genders(ratio),field=pokemonForm.elements.gender;
 field.innerHTML=`<option value="">${genders.length?'Unknown':esc(ratio)}</option>${genders.map(gender=>`<option ${gender===chosen?'selected':''}>${gender}</option>`).join('')}`;
 field.disabled=!genders.length;
}
pokemonForm.addEventListener('input',event=>{
 const {name,value}=event.target,fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart;
 if(name==='level'&&value)fields.experience.value=pokemonEngine.experienceFor(chart,value);
 if(name==='experience')fields.level.value=pokemonEngine.levelFor(chart,Number(value)||0);
 if(name==='species'){fields.species.setCustomValidity('');renderPokemonGenders();fillInheritance(pokemonById(editedPokemonId),readInheritance(pokemonForm));}
});
pokemonForm.addEventListener('change',({target})=>{if('addInheritance' in target.dataset)addInheritance(target);});
pokemonForm.addEventListener('submit',event=>{
 event.preventDefault();
 const fields=pokemonForm.elements,species=editedSpecies();
 if(!species){fields.species.setCustomValidity('No entry of the Pokédex has this name.');fields.species.reportValidity();return;}
 if(!fields.image.reportValidity())return;
 const assigned=[...pokemonForm.querySelectorAll('[data-assigned-skill]')],wrong=assigned.find(field=>!field.checkValidity()),chosen=name=>[...pokemonForm.querySelectorAll(`[name=${name}]`)].map(field=>field.value).filter(Boolean);
 if(wrong){$('pokemonAssigned').open=true;wrong.reportValidity();return;}
 const values={
  skills:Object.fromEntries(assigned.filter(field=>field.value).map(field=>[field.dataset.assignedSkill,field.value])),background:{name:fields.backgroundName.value.trim(),raised:chosen('raised'),lowered:chosen('lowered')},
  speciesId:species.id,speciesName:species.name,gender:fields.gender.value,shiny:fields.shiny.checked,
  inheritance:readInheritance(pokemonForm),firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:pokemonEngine.FIRST_INHERITANCE,
  ...Object.fromEntries(['nickname','nature','experience','loyalty','heldItem','image','notes'].map(name=>[name,fields[name].value.trim()])),
  vitamins:Object.fromEntries([...pokemonForm.querySelectorAll('[data-vitamin]')].map(field=>[field.dataset.vitamin,field.value]))
 };
 if(editedPokemonId){
  // Vitamins that don't raise a Base Stat aren't in the form.
  const {id,vitamins}=pokemonById(editedPokemonId);updatePokemon(id,{...values,vitamins:{...vitamins,...values.vitamins}});
 }else{setPokemonRoster(pokemonEngine.add(pokemonRoster(),values));selectedPokemonId=state.pokemon.at(-1).id;renderPokemonParty();refreshPrerequisiteViews();save();}
 pokemonDialog.close();
});
pokemonDialog.addEventListener('click',event=>{
 if(event.target===pokemonDialog||event.target.closest('[data-close-pokemon-form]'))pokemonDialog.close();
 if(event.target.closest('[data-roll-nature]'))pokemonForm.elements.nature.value=pokemonEngine.rollNature(catalogFor('natures')).id;
});
