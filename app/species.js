// The entry of a species in the Pokédex, its evolutions and the search that opens it.

// ---------- Evolutions

// The entries of the Pokédex that a step of an evolution names: one form, or each of them when the step doesn't say which.
function evolutionEntries(step){
 const all=catalogFor('species').filter(entry=>(entry.species||entry.name)===step.species),exact=all.filter(({name})=>name===stepName(step));
 return step.form||exact.length?exact:all;
}
function stepName({species,form}){return [species,form].filter(Boolean).join(' ');}
// The place of a species in its evolution, or 0 for a form that isn't in it.
function speciesStage(species){return species?.evolution.find(step=>evolutionEntries(step).includes(species))?.stage||0;}
// What a species can evolve into: [{step, species}], one for each form. `variant` marks those that only its evolution has, such as a
// Golurk made from an armor: they come last, and the Game Master says whether they exist.
function nextEvolutions(species){
 const stage=speciesStage(species);
 if(!stage)return [];
 const steps=species.evolution.filter(step=>step.stage===stage+1);
 const usual=steps.flatMap(step=>evolutionEntries(step).map(entry=>({step,species:entry})));
 const ownStep=(entry,of)=>entry.evolution.find(step=>evolutionEntries(step).includes(of));
 const variants=catalogFor('species').filter(entry=>
  entry.variantOf&&usual.some(next=>next.species.id===entry.variantOf)&&ownStep(entry,species));
 return [...usual,...variants.map(entry=>({step:ownStep(entry,entry),species:entry,variant:true}))];
}

// ---------- The entry

// An Ability or a Special Capability of a species, as its entry prints it.
function speciesAbilityLink(entry){
 if(typeof entry==='string')return elementLink('ability',entry);
 if(!entry.options)return elementLink('ability',entry.ability,`(${entry.choice})`);
 return entry.options.map(speciesAbilityLink).join(' / ')+(entry.note?` (${esc(entry.note)})`:'');
}
function specialCapabilityLink(link){
 if(typeof link==='string')return elementLink('capability',link);
 return elementLink('capability',link.capability,link.terrains?`(${link.terrains.join(', ')})`:link.value??`(${link.note})`);
}
// Figures, Capabilities and Skills of a species, or what one of its forms has of its own.
function speciesBodyMarkup(entry){
 const {abilities={},capabilities={},capabilityNotes={},specialCapabilities=[],weightClass}=entry;
 const values=(list={},sign='')=>dotted(...Object.entries(list).map(([name,value])=>`${name} ${value>0?sign:''}${value}`));
 const figure=([id,value])=>elementLink('capability',id,value+(capabilityNotes[id]?` (${capabilityNotes[id]})`:''));
 const tier=([name,entries])=>rulesHtmlLine(`${name.toUpperCase()} ABILITIES`,entries.map(speciesAbilityLink).join(' · '));
 return [
  rulesLines([['TYPE',entry.types?.join(' / ')],['BASE STATS',values(entry.baseStats)],['STAT CHANGES',values(entry.statChanges,'+')]]),
  rulesHtmlLine('ABILITY',entry.ability&&elementLink('ability',entry.ability)),
  ...Object.entries(abilities).map(tier),
  rulesLine('SIZE',dotted(entry.size,entry.height,entry.weight,weightClass&&`Weight Class ${weightClass}`)),
  rulesHtmlLine('CAPABILITIES',[...Object.entries(capabilities).map(figure),...specialCapabilities.map(specialCapabilityLink)].join(' · ')),
  rulesLine('SKILLS',values(entry.skills))
 ].join('');
}
// What a variant has that the usual species doesn’t (GoT pp. 31–36), as [[label, html]].
function variantFacts({variantOf,rule,trainerFeature,livingWeapon}){
 const feature=trainerFeature&&catalogFor('features').find(({id})=>id===trainerFeature);
 const weaponMove=([rank,id])=>`${rank==='adept'?'Adept':'Master'} Move ${elementLink('move',id)}`,link=feature
  &&`<button type="button" class="feature-rules-link" data-feature-rules="${esc(feature.id)}">${esc(feature.name)}</button>`;
 return [
  variantOf&&['Variant of',dotted(elementLink('species',variantOf),rule&&elementLink('rule',rule))],
  feature&&['Trainer Feature',`${link}. “Your Pokémon” means this one only`],
  livingWeapon&&['Living Weapon',Object.entries(livingWeapon).map(weaponMove).join(' · ')]
 ].filter(Boolean);
}
// The entry of a species. Its Abilities, Moves, Capabilities and relatives open their own rules.
function speciesRulesMarkup(species){
 const {genderRatio,hatchDays,forms=[]}=species,nameOf=entry=>entry.species||entry.name;
 const gender=typeof genderRatio==='number'?`${genderRatio}% male · ${100-genderRatio}% female`:genderRatio;
 const relatives=catalogFor('species').filter(entry=>entry!==species&&nameOf(entry)===nameOf(species));
 const list=(title,items,look='')=>items.length?`<h4>${title}</h4><ul class="${classNames('feature-rules-list',look)}">${items.join('')}</ul>`:'';
 return `<dl>${variantFacts(species).map(([label,html])=>rulesHtmlLine(label.toUpperCase(),html)).join('')}${speciesBodyMarkup(species)}
  ${rulesLines([
   ['GENDER RATIO',gender],['EGG GROUPS',species.eggGroups.join(' · ')],['AVERAGE HATCH RATE',hatchDays&&`${hatchDays} days`],
   ['DIET',species.diet.join(' · ')],['HABITAT',species.habitat.join(' · ')],['NOTE',species.note],['SOURCE NOTE',species.dataNote]
  ])}</dl>
  ${list('Evolution',species.evolution.map(step=>evolutionLine(step,species)),'is-steps')}
  ${list('Other forms',relatives.map(({id})=>`<li>${elementLink('species',id)}</li>`))}
  ${forms.length?'<h4>Forms</h4>':''}${forms.map(form=>foldedRules(form.name,'',`<dl>${speciesBodyMarkup(form)}</dl>`)).join('')}
  <h4>Moves</h4>${speciesMoveLists(species)}${sourceLine(species)}`;
}
// A step of the evolution. The species itself, and one that the Pokédex doesn't have, aren't links.
function evolutionLine(step,species){
 const found=evolutionEntries(step),isOwn=found.includes(species),links=found.map(({id})=>elementLink('species',id)).join(' / ');
 return `<li>${step.stage} · ${isOwn||!found.length?`<strong>${esc(stepName(step))}</strong>`:links}
  <small>${esc(dotted(step.minLevel&&`Level ${step.minLevel}`,step.condition))}</small>
  ${step.item?`<small>(${elementLink('item',step.item)})</small>`:''}</li>`;
}
function speciesMoveLists(species){
 const {levelUpMoves={},signatureMoves=[],heartScaleMoves=[]}=species;
 const list=(title,items,open)=>{
  const html=`<ul class="feature-rules-list">${items.join('')}</ul>`;
  return items.length?foldedRules(title,String(items.length),html,{open}):'';
 };
 const line=(id,level,mark)=>`<li>${level?`<small>${esc(level)}</small> `:''}${elementLink('move',id)}
  <small>${esc(dotted(listElement('move',{id}).type,mark))}</small></li>`;
 // The Moves learned on evolution come first.
 const levels=Object.entries(levelUpMoves).sort(([a],[b])=>(b==='Evo')-(a==='Evo'));
 const levelUp=levels.flatMap(([level,ids])=>
  ids.map(id=>line(id,level==='Evo'?'On Evolution':`Level ${level}`,signatureMoves.includes(id)&&'signature')));
 const lists=[['TM/HM','tmMoves'],['Egg','eggMoves'],['Tutor','tutorMoves'],['TM/Tutor','tmTutorMoves']];
 const others=lists.map(([title,field])=>
  list(title,(species[field]||[]).map(id=>line(id,'',heartScaleMoves.includes(id)&&'Heart Scale'))));
 return list('Level Up',levelUp,true)+others.join('');
}

// ---------- The search

function openSpecies(name){
 const found=findSpecies(name);
 if(found)openElementRules('species',found.id);
 return Boolean(found);
}
function renderPokedexSearch(){
 const species=catalogFor('species'),list=$('speciesNames');
 $('pokedexCount').textContent=`${species.length} ENTRIES`;
 // Names only: some browsers show the text of an option instead of its value.
 if(!list.options.length)list.innerHTML=nameOptions([...species].sort((a,b)=>a.name.localeCompare(b.name)));
}
$('pokedexSearch').addEventListener('submit',event=>{
 event.preventDefault();
 const input=$('pokedexName');
 input.setCustomValidity(openSpecies(input.value)?'':'No entry of the Pokédex has this name.');
 input.reportValidity();
});
$('pokedexName').addEventListener('input',({target})=>target.setCustomValidity(''));
