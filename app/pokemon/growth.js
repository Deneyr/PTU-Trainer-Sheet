// Experience and evolution of the selected Pokémon. `from` is its Level before the Experience just gained, and `evolution` the index of
// the evolution being prepared, or null.
const growthDialog=$('growthDialog');
const growth={from:1,evolution:null};
function openGrowthDialog(from=pokemonView(selectedPokemon()).level){Object.assign(growth,{from,evolution:null});renderGrowthDialog();growthDialog.showModal();}
function renderGrowthDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),evolution=nextEvolutions(view.species)[growth.evolution];
 $('growthTitle').textContent=evolution?`${view.name} → ${evolution.species.name}`:pokemon.nickname||view.name;
 $('growthContent').innerHTML=evolution?evolutionMarkup(view,learning,evolution):growthMarkup(view,learning,growth.from);
}
// Level gained by a Pokémon: the window lists what it brings.
function gainExperience(pokemon,amount){
 const {level}=pokemonView(pokemon);updatePokemon(pokemon.id,{experience:Math.max(0,pokemon.experience+amount)});
 if(growthDialog.open)renderGrowthDialog();
 else if(pokemonView(selectedPokemon()).level>level)openGrowthDialog(level);
}
function growthMarkup(view,learning,from){
 const {pokemon,level,progress,species}=view,gains=pokemonEngine.levelGains(species,from,level),plural=(count,name)=>`+${count} ${name}${count>1?'s':''}`;
 const moves=learnedElements('move',gains.moves),evolutions=nextEvolutions(species),known=learning.moves.entries;
 const inheriting=pokemon.inheritance.length?learning.inherited.limit-pokemonEngine.inheritanceLimit(from,pokemon.firstInheritance):0;
 const gained=level<=from?'':`<section class="growth-gains"><h3>LEVEL ${from} → ${level}</h3><p>${[plural(gains.statPoints,'Stat Point'),gains.tutorPoints&&plural(gains.tutorPoints,'Tutor Point'),gains.abilities.length&&plural(gains.abilities.length,'Ability slot'),inheriting&&plural(inheriting,'Inheritance Move')].filter(Boolean).map(text=>`<strong>${text}</strong>`).join(' ')}${learning.abilities.open.length?'<button type="button" class="pokemon-action" data-learn="ability">CHOOSE AN ABILITY</button>':''}${inheriting?'<button type="button" class="pokemon-action" data-learn="move">CHOOSE AN INHERITANCE MOVE</button>':''}</p>${moves.length?`<h4>Moves learned by Level <small>${learning.moves.count} / ${learning.moves.limit} known</small></h4><ul class="learn-rows">${moves.map(entry=>learnRowMarkup('move',entry,view,known)).join('')}</ul>`:''}</section>`;
 const ready=({minLevel=0,move})=>!view.effects.stopsEvolution&&minLevel<=level&&(!move||known.some(({id})=>id===move));
 return `<form class="growth-experience" data-growth-experience><p>LEVEL <strong>${level}</strong> · EXP <strong>${pokemon.experience}${progress.next===null?' MAX':` / ${progress.next}`}</strong></p><label class="form-field"><span>EXPERIENCE GAINED</span><input name="amount" type="number" inputmode="numeric" step="1" required></label><button type="submit" class="pokemon-action is-primary">ADD</button></form>${gained}
 <section><h3>EVOLUTION</h3>${view.effects.stopsEvolution&&evolutions.length?`<p class="growth-stopped">With ${esc(view.effects.stopsEvolution)}, it may no longer undergo Evolution (Core p. 204).</p>`:''}${evolutions.map(({step,species:next,variant},index)=>`<article class="growth-evolution ${typeClass(next.types[0])}">${speciesArt(next.id,next.types[0],{shiny:pokemon.shiny,small:true})}<div><p><strong>${elementLink('species',next.id)}</strong> ${next.types.map(pokemonTypeTag).join(' ')}</p><small>${[...evolutionNeeds(step,view,known),variant&&`${elementLink('rule',next.rule)}: if the Game Master allows it`].filter(Boolean).join(' · ')||'No condition'}</small></div><button type="button" class="pokemon-action ${ready(step)?'is-primary':''}" data-evolve="${index}" aria-label="Evolve into ${esc(next.name)}">EVOLVE…</button></article>`).join('')||'<p class="pokemon-panel-empty">This species has no further evolution.</p>'}</section>`;
}
// The only automatic Experience of a Trainer: catching, hatching or evolving a species they did not own before (Core p. 461).
function ownsSpecies(species){return state.pokemon.some(pokemon=>{const own=pokemonView(pokemon).species;return own&&(own.species||own.name)===(species?.species||species?.name);});}
function newSpeciesField(species){return `<label class="check-field"><input name="newSpecies" type="checkbox" ${ownsSpecies(species)?'':'checked'}> +1 Trainer Experience <small>For a species you did not own before (Core p. 461)</small></label>`;}
function gainTrainerExperience(amount){state.experience=(Number(state.experience)||0)+amount;normalizeTrainerProgression();render();renderDerived();refreshPrerequisiteViews();save();}
// Conditions of an evolution. The sheet checks the Level and the Move; the rest is for the Game Master.
function evolutionNeeds(step,{level},known){
 const plain=text=>String(text||'').toLowerCase().replace(/[^a-z]/g,''),isItem=step.item&&plain(step.condition)===plain(listElement('item',{id:step.item}).name);
 const checked=(text,met)=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(text)}</span>`;
 return [step.minLevel&&checked(`Level ${step.minLevel}`,level>=step.minLevel),step.condition&&(step.move?checked(step.condition,known.some(({id})=>id===step.move)):!isItem&&esc(step.condition)),step.item&&elementLink('item',step.item)].filter(Boolean);
}
function evolutionMarkup(view,{moves},{step,species:next}){
 const {pokemon,species,level,stats}=view,after=pokemonView({...pokemon,speciesId:next.id,speciesName:next.name}),name=option=>abilityName({...option,element:listElement('ability',option)});
 const changes=pokemonEngine.evolveAbilities(species.abilities,next.abilities,pokemon.abilities).map(({ability,tier,options},index)=>{
  const same=options.length===1&&pokemonEngine.sameAbility(options[0],ability);if(same)return `<li><strong>${esc(name(ability))}</strong> <em>stays the same</em></li>`;
  const result=!tier?'<em>stays, as it comes from another source</em>':options.length>1?`<select name="ability-${index}" aria-label="New Ability for ${esc(name(ability))}">${options.map((option,place)=>`<option value="${place}">${esc(name(option))}</option>`).join('')}</select>`:`<strong>${esc(name(options[0]||ability))}</strong>`;
  return `<li><span>${esc(name(ability))}</span> → ${result}</li>`;
 }).join('');
 const offered=learnedElements('move',pokemonEngine.evolutionMoves(species,next,step.minLevel,level)).filter(({id})=>!moves.entries.some(entry=>entry.id===id));
 return `<form class="growth-form" data-growth-evolution>
 <p class="growth-needs">${evolutionNeeds(step,view,moves.entries).join(' · ')||'No condition'}</p>
 <h3>BASE STATS</h3><dl class="growth-stats">${STAT_NAMES.map(stat=>`<div><dt>${STAT_LABELS[stat]}</dt><dd>${stats[stat].base} → <strong>${after.stats[stat].base}</strong></dd></div>`).join('')}</dl>
 ${view.used?`<label class="check-field"><input name="restat" type="checkbox" checked> Take back the ${view.used} Stat Points spent, to spread them again</label>`:''}
 <h3>ABILITIES</h3>${changes?`<ul class="growth-abilities">${changes}</ul>`:'<p class="pokemon-panel-empty">No Ability chosen yet.</p>'}
 <h3>MOVES TO LEARN NOW <small>${moves.count} / ${moves.limit} known</small></h3>${offered.map(entry=>`<label class="check-field"><input type="checkbox" name="move" value="${esc(entry.id)}"> ${esc(entry.element.name)} <small>${esc([moveOrigin(entry,after),entry.element.type,entry.element.damageClass].filter(Boolean).join(' · '))}</small></label>`).join('')||'<p class="pokemon-panel-empty">None.</p>'}${offered.length&&!step.minLevel?'<p class="pokemon-panel-empty">This evolution has no minimum Level: the Game Master says which of these it can learn.</p>':''}
 ${newSpeciesField(next)}
 <footer class="window-actions"><button type="button" data-growth-back>BACK</button><button type="submit" class="is-primary">EVOLVE</button></footer></form>`;
}
function evolvePokemon(pokemon,{species:next},{restat,abilityPlaces,moves}){
 const {species}=pokemonView(pokemon),link=(kind,{id,choice=''})=>({id,name:listElement(kind,{id}).name,choice});
 updatePokemon(pokemon.id,{
  speciesId:next.id,speciesName:next.name,...(restat&&{statPoints:{}}),
  abilities:pokemonEngine.evolveAbilities(species.abilities,next.abilities,pokemon.abilities).map(({ability,options},index)=>options.length?link('ability',options[abilityPlaces[index]||0]):ability),
  moves:[...pokemon.moves,...moves.map(id=>link('move',{id}))]
 });
}
growthDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target,fields=form.elements,pokemon=selectedPokemon();
 if('growthExperience' in form.dataset){
  const amount=Math.trunc(Number(fields.amount.value));if(!amount)return;
  growth.from=pokemonView(pokemon).level;gainExperience(pokemon,amount);growthDialog.querySelector('[name=amount]').focus();return;
 }
 const data=new FormData(form),abilityPlaces=pokemon.abilities.map((_,index)=>Number(data.get(`ability-${index}`)));
 evolvePokemon(pokemon,nextEvolutions(pokemonView(pokemon).species)[growth.evolution],{restat:Boolean(fields.restat?.checked),abilityPlaces,moves:data.getAll('move')});
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 growthDialog.close();
});
growthDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===growthDialog||button?.matches('[data-close-growth]'))growthDialog.close();
 else if(button?.matches('[data-learn-toggle]'))chooseLearned(button,'move',growthDialog,renderGrowthDialog);
 else if(button?.dataset.learn)openLearnDialog(button.dataset.learn);
 else if(button?.dataset.evolve||button?.matches('[data-growth-back]')){growth.evolution=button.dataset.evolve?Number(button.dataset.evolve):null;renderGrowthDialog();growthDialog.scrollTop=0;growthDialog.querySelector('#growthContent input, #growthContent button').focus({preventScroll:true});}
});
learnDialog.addEventListener('close',()=>{if(growthDialog.open)renderGrowthDialog();});
