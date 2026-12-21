// Experience and evolution of the selected Pokémon. `from` is its Level before the Experience just gained, and `evolution` the index of
// the evolution being prepared, or null.
const growthDialog=$('growthDialog');
const growth={from:1,evolution:null};
function openGrowthDialog(from=pokemonView(selectedPokemon()).level){
 Object.assign(growth,{from,evolution:null});
 renderGrowthDialog();
 growthDialog.showModal();
}
function renderGrowthDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),evolution=nextEvolutions(view.species)[growth.evolution];
 $('growthTitle').textContent=evolution?`${view.name} → ${evolution.species.name}`:pokemon.nickname||view.name;
 $('growthContent').innerHTML=evolution?evolutionMarkup(view,learning,evolution):growthMarkup(view,learning,growth.from);
}
// Level gained by a Pokémon: the window lists what it brings.
function gainExperience(pokemon,amount){
 const {level}=pokemonView(pokemon);
 updatePokemon(pokemon.id,{experience:Math.max(0,pokemon.experience+amount)});
 if(growthDialog.open)renderGrowthDialog();
 else if(pokemonView(selectedPokemon()).level>level)openGrowthDialog(level);
}

// ---------- Experience

// The Experience to add, what the Levels gained since `from` bring, and the evolutions of the species.
function growthMarkup(view,learning,from){
 const {pokemon,level,progress}=view,next=progress.next===null?' MAX':` / ${progress.next}`;
 const form='<form class="growth-experience" data-growth-experience>'
  +`<p>LEVEL <strong>${level}</strong> · EXP <strong>${pokemon.experience}${next}</strong></p>`
  +'<label class="form-field"><span>EXPERIENCE GAINED</span><input name="amount" type="number" inputmode="numeric" step="1" required></label>'
  +'<button type="submit" class="pokemon-action is-primary">ADD</button></form>';
 return `${form}${level<=from?'':levelGainsMarkup(view,learning,from)}
 ${evolutionsMarkup(view,learning.moves.entries)}`;
}
// Stat Points, Tutor Points, Ability slots and Inheritance Moves gained, and the Moves learned by Level, to learn at once.
function levelGainsMarkup(view,learning,from){
 const {pokemon,level,species}=view,gains=pokemonEngine.levelGains(species,from,level),plural=(count,name)=>`+${count} ${name}${count>1?'s':''}`;
 const moves=learnedElements('move',gains.moves),known=learning.moves.entries;
 const inheriting=pokemon.inheritance.length?learning.inherited.limit-pokemonEngine.inheritanceLimit(from,pokemon.firstInheritance):0;
 const counts=[plural(gains.statPoints,'Stat Point'),gains.tutorPoints&&plural(gains.tutorPoints,'Tutor Point'),
  gains.abilities.length&&plural(gains.abilities.length,'Ability slot'),inheriting&&plural(inheriting,'Inheritance Move')];
 const ability=learning.abilities.open.length?'<button type="button" class="pokemon-action" data-learn="ability">CHOOSE AN ABILITY</button>':'';
 const inherit=inheriting?'<button type="button" class="pokemon-action" data-learn="move">CHOOSE AN INHERITANCE MOVE</button>':'';
 const rows=moves.map(entry=>learnRowMarkup('move',entry,view,known)).join('');
 const learned=moves.length?`<h4>Moves learned by Level <small>${learning.moves.count} / ${learning.moves.limit} known</small></h4>`
  +`<ul class="learn-rows">${rows}</ul>`:'';
 return `<section class="growth-gains"><h3>LEVEL ${from} → ${level}</h3><p>${counts.filter(Boolean).map(text=>`<strong>${text}</strong>`).join(' ')}`
  +`${ability}${inherit}</p>${learned}</section>`;
}
// Each evolution of the species, with what it needs. The sheet never blocks one.
function evolutionsMarkup(view,known){
 const evolutions=nextEvolutions(view.species),{stopsEvolution}=view.effects;
 const stopped=stopsEvolution&&evolutions.length
  ?`<p class="growth-stopped">With ${esc(stopsEvolution)}, it may no longer undergo Evolution (Core p. 204).</p>`:'';
 const cards=evolutions.map((evolution,index)=>evolutionCard(evolution,index,view,known)).join('');
 return `<section><h3>EVOLUTION</h3>${stopped}${cards||'<p class="pokemon-panel-empty">This species has no further evolution.</p>'}</section>`;
}
// EVOLVE… stands out when the Level and the Move it needs are there. A variant of GoT exists only if the Game Master allows it.
function evolutionCard({step,species:next,variant},index,view,known){
 const {minLevel=0,move}=step,ready=!view.effects.stopsEvolution&&minLevel<=view.level&&(!move||known.some(({id})=>id===move));
 const allowed=variant&&`${elementLink('rule',next.rule)}: if the Game Master allows it`;
 const needs=[...evolutionNeeds(step,view,known),allowed].filter(Boolean).join(' · ');
 const text=`<div><p><strong>${elementLink('species',next.id)}</strong> ${next.types.map(pokemonTypeTag).join(' ')}</p>`
  +`<small>${needs||'No condition'}</small></div>`;
 const art=speciesArt(next.id,next.types[0],{shiny:view.pokemon.shiny,small:true});
 return `<article class="growth-evolution ${typeClass(next.types[0])}">${art}${text}`
  +`<button type="button" class="pokemon-action ${ready?'is-primary':''}" data-evolve="${index}" aria-label="Evolve into ${esc(next.name)}">`
  +'EVOLVE…</button></article>';
}
// The only automatic Experience of a Trainer: catching, hatching or evolving a species they did not own before (Core p. 461).
function ownsSpecies(species){
 return state.pokemon.some(pokemon=>{
  const own=pokemonView(pokemon).species;
  return own&&(own.species||own.name)===(species?.species||species?.name);
 });
}
function newSpeciesField(species){
 return `<label class="check-field"><input name="newSpecies" type="checkbox" ${ownsSpecies(species)?'':'checked'}> +1 Trainer Experience `
  +'<small>For a species you did not own before (Core p. 461)</small></label>';
}
function gainTrainerExperience(amount){
 state.experience=(Number(state.experience)||0)+amount;
 normalizeTrainerProgression();
 render();renderDerived();refreshPrerequisiteViews();save();
}

// ---------- Evolution


// Conditions of an evolution. The sheet checks the Level and the Move; the rest is for the Game Master. An item is named once.
function evolutionNeeds(step,{level},known){
 const plain=text=>String(text||'').toLowerCase().replace(/[^a-z]/g,'');
 const isItem=step.item&&plain(step.condition)===plain(listElement('item',{id:step.item}).name);
 const checked=(text,met)=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(text)}</span>`;
 const condition=step.condition&&(step.move?checked(step.condition,known.some(({id})=>id===step.move)):!isItem&&esc(step.condition));
 return [step.minLevel&&checked(`Level ${step.minLevel}`,level>=step.minLevel),condition,step.item&&elementLink('item',step.item)].filter(Boolean);
}
// What an evolution changes: Base Stats, Abilities and the Moves it can learn at once.
function evolutionMarkup(view,{moves},{step,species:next}){
 const {pokemon,species,level,stats}=view,after=pokemonView({...pokemon,speciesId:next.id,speciesName:next.name});
 const changes=evolutionAbilityRows(species,next,pokemon.abilities);
 const statRows=STAT_NAMES.map(stat=>`<div><dt>${STAT_LABELS[stat]}</dt><dd>${stats[stat].base} → <strong>${after.stats[stat].base}</strong></dd>`
  +`</div>`).join('');
 const restat=view.used?`<label class="check-field">`
  +`<input name="restat" type="checkbox" checked> Take back the ${view.used} Stat Points spent, to spread them again</label>`:'';
 const abilities=changes?`<ul class="growth-abilities">${changes}</ul>`:'<p class="pokemon-panel-empty">No Ability chosen yet.</p>';
 const offered=learnedElements('move',pokemonEngine.evolutionMoves(species,next,step.minLevel,level))
  .filter(({id})=>!moves.entries.some(entry=>entry.id===id));
 return `<form class="growth-form" data-growth-evolution>
 <p class="growth-needs">${evolutionNeeds(step,view,moves.entries).join(' · ')||'No condition'}</p>
 <h3>BASE STATS</h3><dl class="growth-stats">${statRows}</dl>
 ${restat}
 <h3>ABILITIES</h3>${abilities}
 <h3>MOVES TO LEARN NOW <small>${moves.count} / ${moves.limit} known</small></h3>${evolutionMoveFields(offered,after,step)}
 ${newSpeciesField(next)}
 ${windowFooter('data-growth-back','EVOLVE')}</form>`;
}
// Each Ability of the Pokémon, and what it becomes. Several options make a choice; one from another source stays.
function evolutionAbilityRows(species,next,known){
 const name=option=>abilityName({...option,element:listElement('ability',option)});
 return pokemonEngine.evolveAbilities(species.abilities,next.abilities,known).map(({ability,tier,options},index)=>{
  if(options.length===1&&pokemonEngine.sameAbility(options[0],ability))return `<li><strong>${esc(name(ability))}</strong> <em>stays the same</em>`
   +`</li>`;
  const choices=options.map((option,place)=>`<option value="${place}">${esc(name(option))}</option>`).join('');
  const result=!tier?'<em>stays, as it comes from another source</em>'
   :options.length>1?`<select name="ability-${index}" aria-label="New Ability for ${esc(name(ability))}">${choices}</select>`
   :`<strong>${esc(name(options[0]||ability))}</strong>`;
  return `<li><span>${esc(name(ability))}</span> → ${result}</li>`;
 }).join('');
}
// The Moves that the new species learns up to the Level of the Pokémon. Without a minimum Level, the Game Master says which.
function evolutionMoveFields(offered,after,step){
 const fields=offered.map(entry=>{
  const facts=esc(dotted(moveOrigin(entry,after),entry.element.type,entry.element.damageClass));
  return `<label class="check-field"><input type="checkbox" name="move" value="${esc(entry.id)}"> ${esc(entry.element.name)} <small>${facts}</small>`
   +`</label>`;
 }).join('');
 const unknownLevel=offered.length&&!step.minLevel
  ?'<p class="pokemon-panel-empty">This evolution has no minimum Level: the Game Master says which of these it can learn.</p>':'';
 return (fields||'<p class="pokemon-panel-empty">None.</p>')+unknownLevel;
}
// abilityPlaces: for each Ability, the place of the option chosen. moves: the ids of the Moves learned at once.
function evolvePokemon(pokemon,{species:next},{restat,abilityPlaces,moves}){
 const {species}=pokemonView(pokemon),link=(kind,{id,choice=''})=>({id,name:listElement(kind,{id}).name,choice});
 const abilities=pokemonEngine.evolveAbilities(species.abilities,next.abilities,pokemon.abilities)
  .map(({ability,options},index)=>options.length?link('ability',options[abilityPlaces[index]||0]):ability);
 updatePokemon(pokemon.id,{
  speciesId:next.id,speciesName:next.name,...(restat&&{statPoints:{}}),abilities,
  moves:[...pokemon.moves,...moves.map(id=>link('move',{id}))]
 });
}

// ---------- Listeners

function addGrowthExperience(form,pokemon){
 const amount=Math.trunc(Number(form.elements.amount.value));
 if(!amount)return;
 growth.from=pokemonView(pokemon).level;
 gainExperience(pokemon,amount);
 growthDialog.querySelector('[name=amount]').focus();
}
function evolveFromForm(form,pokemon){
 const fields=form.elements,data=new FormData(form),abilityPlaces=pokemon.abilities.map((_,index)=>Number(data.get(`ability-${index}`)));
 const evolution=nextEvolutions(pokemonView(pokemon).species)[growth.evolution];
 evolvePokemon(pokemon,evolution,{restat:Boolean(fields.restat?.checked),abilityPlaces,moves:data.getAll('move')});
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 growthDialog.close();
}
// EVOLVE… opens the evolution, and BACK the Experience. The focus goes to the first control.
function showEvolution(index){
 growth.evolution=index;
 renderGrowthDialog();
 growthDialog.scrollTop=0;
 growthDialog.querySelector('#growthContent input, #growthContent button').focus({preventScroll:true});
}
growthDialog.addEventListener('submit',event=>{
 event.preventDefault();
 const form=event.target,pokemon=selectedPokemon();
 if('growthExperience' in form.dataset)addGrowthExperience(form,pokemon);
 else evolveFromForm(form,pokemon);
});
growthDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===growthDialog||button?.matches('[data-close-growth]'))growthDialog.close();
 else if(button?.matches('[data-learn-toggle]'))chooseLearned(button,'move',growthDialog,renderGrowthDialog);
 else if(button?.dataset.learn)openLearnDialog(button.dataset.learn);
 else if(button?.dataset.evolve||button?.matches('[data-growth-back]'))showEvolution(button.dataset.evolve?Number(button.dataset.evolve):null);
});
learnDialog.addEventListener('close',()=>{if(growthDialog.open)renderGrowthDialog();});
