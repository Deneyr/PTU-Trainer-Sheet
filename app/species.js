// The entry of a species in the Pokédex, its evolutions and the search that opens it.
// An Ability or a Special Capability of a species, as its entry prints it.
function speciesAbilityLink(entry){return typeof entry==='string'?elementLink('ability',entry):entry.options?entry.options.map(speciesAbilityLink).join(' / ')+(entry.note?` (${esc(entry.note)})`:''):elementLink('ability',entry.ability,`(${entry.choice})`);}
function specialCapabilityLink(link){return typeof link==='string'?elementLink('capability',link):elementLink('capability',link.capability,link.terrains?`(${link.terrains.join(', ')})`:link.value??`(${link.note})`);}
// Figures, Capabilities and Skills of a species, or what one of its forms has of its own.
function speciesBodyMarkup({types,baseStats,statChanges,ability,abilities,size,height,weight,weightClass,capabilities={},capabilityNotes={},specialCapabilities=[],skills}){
 const line=(label,html)=>html?`<div class="feature-rules-line"><dt>${label}</dt><dd>${html}</dd></div>`:'',list=(label,values={},signed=false)=>rulesLine(label,Object.entries(values).map(([name,value])=>`${name} ${signed&&value>0?'+':''}${value}`).join(' · '));
 const figures=Object.entries(capabilities).map(([id,value])=>elementLink('capability',id,value+(capabilityNotes[id]?` (${capabilityNotes[id]})`:'')));
 return rulesLine('TYPE',types?.join(' / '))+list('BASE STATS',baseStats)+list('STAT CHANGES',statChanges,true)+line('ABILITY',ability&&elementLink('ability',ability))
  +Object.entries(abilities||{}).map(([tier,entries])=>line(`${tier.toUpperCase()} ABILITIES`,entries.map(speciesAbilityLink).join(' · '))).join('')
  +rulesLine('SIZE',[size,height,weight,weightClass&&`Weight Class ${weightClass}`].filter(Boolean).join(' · '))+line('CAPABILITIES',[...figures,...specialCapabilities.map(specialCapabilityLink)].join(' · '))+list('SKILLS',skills);
}
// The entries of the Pokédex that a step of an evolution names: one form, or each of them when the step doesn't say which.
function evolutionEntries(step){const all=catalogFor('species').filter(entry=>(entry.species||entry.name)===step.species),exact=all.filter(entry=>entry.name===[step.species,step.form].filter(Boolean).join(' '));return step.form||exact.length?exact:all;}
// The place of a species in its evolution, or 0 for a form that isn't in it.
function speciesStage(species){return species?.evolution.find(step=>evolutionEntries(step).includes(species))?.stage||0;}
// What a species can evolve into: [{step, species}], one for each form. `variant` marks those that only its evolution has, such as a Golurk made
// from an armor: they come last, and the Game Master says whether they exist.
function nextEvolutions(species){const stage=speciesStage(species),usual=stage?species.evolution.filter(step=>step.stage===stage+1).flatMap(step=>evolutionEntries(step).map(entry=>({step,species:entry}))):[],comesFrom=entry=>entry.evolution.some(step=>evolutionEntries(step).includes(species));return [...usual,...catalogFor('species').filter(({variantOf})=>variantOf&&usual.some(next=>next.species.id===variantOf)).filter(comesFrom).map(entry=>({step:entry.evolution.find(step=>evolutionEntries(step).includes(entry)),species:entry,variant:true}))];}
// What a variant has that the usual species doesn’t (GoT pp. 31–36), as [[label, html]].
function variantFacts({variantOf,rule,trainerFeature,livingWeapon}){
 const feature=trainerFeature&&catalogFor('features').find(({id})=>id===trainerFeature);
 return [
  variantOf&&['Variant of',[elementLink('species',variantOf),rule&&elementLink('rule',rule)].filter(Boolean).join(' · ')],
  feature&&['Trainer Feature',`<button type="button" class="feature-rules-link" data-feature-rules="${esc(feature.id)}">${esc(feature.name)}</button>. “Your Pokémon” means this one only`],
  livingWeapon&&['Living Weapon',Object.entries(livingWeapon).map(([rank,id])=>`${rank==='adept'?'Adept':'Master'} Move ${elementLink('move',id)}`).join(' · ')]
 ].filter(Boolean);
}
// The entry of a species. Its Abilities, Moves, Capabilities and relatives open their own rules.
function speciesRulesMarkup(species){
 const {genderRatio,levelUpMoves={},signatureMoves=[],heartScaleMoves=[],forms=[]}=species,nameOf=entry=>entry.species||entry.name,others=name=>catalogFor('species').filter(entry=>nameOf(entry)===name&&entry!==species);
 const moveEntry=(id,level)=>`<li>${level?`<small>${level==='Evo'?'On Evolution':`Level ${esc(level)}`}</small> `:''}${elementLink('move',id)} <small>${esc([listElement('move',{id}).type,level?signatureMoves.includes(id)&&'signature':heartScaleMoves.includes(id)&&'Heart Scale'].filter(Boolean).join(' · '))}</small></li>`;
 const moveList=(title,items,open='')=>items.length?`<details class="rules-entry" ${open}><summary>${title} <small>${items.length}</small></summary><ul class="feature-rules-list">${items.join('')}</ul></details>`:'';
 const relatives=others(nameOf(species)),evolution=species.evolution.map(step=>{const named=[step.species,step.form].filter(Boolean).join(' '),found=evolutionEntries(step),own=found.includes(species)||(!found.length&&step.species===nameOf(species));return `<li>${step.stage} · ${own||!found.length?`<strong>${esc(named)}</strong>`:found.map(entry=>elementLink('species',entry.id)).join(' / ')} <small>${esc([step.minLevel&&`Level ${step.minLevel}`,step.condition].filter(Boolean).join(' · '))}</small>${step.item?` <small>(${elementLink('item',step.item)})</small>`:''}</li>`;}).join('');
 const gender=typeof genderRatio==='number'?`${genderRatio}% male · ${100-genderRatio}% female`:genderRatio;
 return `<dl>${variantFacts(species).map(([label,html])=>`<div class="feature-rules-line"><dt>${label.toUpperCase()}</dt><dd>${html}</dd></div>`).join('')}${speciesBodyMarkup(species)}${rulesLine('GENDER RATIO',gender)}${rulesLine('EGG GROUPS',species.eggGroups.join(' · '))}${rulesLine('AVERAGE HATCH RATE',species.hatchDays&&`${species.hatchDays} days`)}${rulesLine('DIET',species.diet.join(' · '))}${rulesLine('HABITAT',species.habitat.join(' · '))}${rulesLine('NOTE',species.note)}${rulesLine('SOURCE NOTE',species.dataNote)}</dl>
 <h4>Evolution</h4><ul class="feature-rules-list is-steps">${evolution}</ul>${relatives.length?`<h4>Other forms</h4><ul class="feature-rules-list">${relatives.map(entry=>`<li>${elementLink('species',entry.id)}</li>`).join('')}</ul>`:''}
 ${forms.length?`<h4>Forms</h4>${forms.map(form=>`<details class="rules-entry"><summary>${esc(form.name)}</summary><dl>${speciesBodyMarkup(form)}</dl></details>`).join('')}`:''}
 <h4>Moves</h4>${moveList('Level Up',Object.entries(levelUpMoves).sort(([a],[b])=>(b==='Evo')-(a==='Evo')).flatMap(([level,ids])=>ids.map(id=>moveEntry(id,level))),'open')}${[['TM/HM','tmMoves'],['Egg','eggMoves'],['Tutor','tutorMoves'],['TM/Tutor','tmTutorMoves']].map(([title,field])=>moveList(title,(species[field]||[]).map(id=>moveEntry(id)))).join('')}${sourceLine(species)}`;
}

function openSpecies(name){const found=findSpecies(name);if(found)openElementRules('species',found.id);return Boolean(found);}
function renderPokedexSearch(){
 const species=catalogFor('species');$('pokedexCount').textContent=`${species.length} ENTRIES`;
 // Names only: some browsers show the text of an option instead of its value.
 if(!$('speciesNames').options.length)$('speciesNames').innerHTML=species.map(({name})=>name).sort((a,b)=>a.localeCompare(b)).map(name=>`<option value="${esc(name)}"></option>`).join('');
}

$('pokedexSearch').addEventListener('submit',e=>{
 e.preventDefault();const input=$('pokedexName');
 input.setCustomValidity(openSpecies(input.value)?'':'No entry of the Pokédex has this name.');input.reportValidity();
});
$('pokedexName').addEventListener('input',e=>e.target.setCustomValidity(''));
