// Experience, Levels and evolution of the selected Pokémon. `evolution` is the index of the evolution being prepared, or null.
const growthDialog=$('growthDialog');
const growth={evolution:null};
function openGrowthDialog(){
 growth.evolution=null;
 renderGrowthDialog();
 growthDialog.showModal();
}
// With Levels gained that its player hasn't seen yet, the window is a LEVEL UP.
function renderGrowthDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),evolution=nextEvolutions(view.species)[growth.evolution];
 $('growthEyebrow').textContent=!evolution&&view.level>view.seen?'LEVEL UP · CORE P. 202':'EXPERIENCE & EVOLUTION';
 $('growthTitle').textContent=evolution?`${view.name} → ${evolution.species.name}`:pokemon.nickname||view.name;
 $('growthContent').innerHTML=evolution?evolutionMarkup(view,learning,evolution):growthMarkup(view,learning);
}
// A new Experience total, and the Levels it gives to see.
function experienceChange(pokemon,experience){
 const levelOf=total=>pokemonEngine.levelFor(window.PTU_CATALOG.experienceChart,total);
 return {experience,seenLevel:pokemonEngine.seenAfter(pokemon.seenLevel,levelOf(pokemon.experience),levelOf(experience))};
}
// Level gained by a Pokémon: the window lists what it brings.
function gainExperience(pokemon,amount){
 const {level}=pokemonView(pokemon);
 updatePokemon(pokemon.id,experienceChange(pokemon,Math.max(0,pokemon.experience+amount)));
 if(growthDialog.open)renderGrowthDialog();
 else if(pokemonView(selectedPokemon()).level>level)openGrowthDialog();
}
// DONE: what the Levels gained bring has been seen. Stat points and Abilities left stay reported on the dossier.
function seeLevels(pokemon){
 updatePokemon(pokemon.id,{seenLevel:0});
 renderGrowthDialog();
}
// The LEVEL UP button of the dossier, while Levels gained wait to be seen. It counts what is left to choose.
function pokemonLevelUpButton(view,learning){
 if(view.level<=view.seen)return '';
 const {count}=pokemonChoicesLeft(view,learning);
 const detail=`LV. ${view.seen} → ${view.level}`;
 return advanceButton({action:'data-grow',icon:'up',label:'LEVEL UP',detail,cost:count?`${count} LEFT`:''});
}

// ---------- Experience

// The Experience to add, what the Levels gained since `from` bring, and the evolutions of the species.
function growthMarkup(view,learning,from=view.seen){
 const {pokemon,level,progress}=view,next=progress.next===null?' MAX':` / ${progress.next}`;
 const form='<form class="growth-experience" data-growth-experience>'
  +`<p>LEVEL <strong>${level}</strong> · EXP <strong>${pokemon.experience}${next}</strong></p>`
  +'<label class="form-field"><span>EXPERIENCE GAINED</span><input name="amount" type="number" inputmode="numeric" step="1" required></label>'
  +'<button type="submit" class="pokemon-action is-primary">ADD</button></form>';
 return `${form}${level<=from?'':levelGainsMarkup(view,learning,from)}
 ${evolutionsMarkup(view,learning.moves.entries)}`;
}
// Each Level up, in the order and the words of Core p. 202.
const LEVEL_UP_RULES={
 stats:'First, it gains +1 Stat Point. As always, added Stat points must adhere to the Base Relations Rule.',
 moves:'Next, there is the possibility your Pokémon may learn a Move or Evolve. Check its Pokédex Entry to see if either of these happens. '
  +'You may choose not to Evolve your Pokémon if you wish.',
 abilities:'Finally, your Pokémon may gain a new Ability. This happens at Level 20 and Level 40, as detailed in the Managing Pokémon: '
  +'Abilities section (page 200).'
};
// What the Levels gained since `from` bring: what they add, then the Stats, the Moves and the Abilities to choose. DONE marks them as seen.
function levelGainsMarkup(view,learning,from){
 const {pokemon,level,species}=view,gains=pokemonEngine.levelGains(species,from,level),plural=(count,name)=>`+${count} ${name}${count>1?'s':''}`;
 const inheriting=pokemon.inheritance.length?learning.inherited.limit-pokemonEngine.inheritanceLimit(from,pokemon.firstInheritance):0;
 const counts=[plural(gains.statPoints,'Stat Point'),gains.tutorPoints&&plural(gains.tutorPoints,'Tutor Point'),
  gains.abilities.length&&plural(gains.abilities.length,'Ability slot'),inheriting&&plural(inheriting,'Inheritance Move')];
 const step=(title,rule,body)=>`<h4>${title}</h4><p class="advance-rule">${rule} <small>(Core p. 202)</small></p>${body}`;
 const abilities=gains.abilities.length||learning.abilities.open.length?step('ABILITIES',LEVEL_UP_RULES.abilities,abilityGainsMarkup(learning)):'';
 const done=view.level>view.seen?'<button type="button" class="pokemon-action is-primary growth-done" data-growth-seen>DONE</button>':'';
 return `<section class="growth-gains"><h3>LEVEL ${from} → ${level}</h3>`
  +`<p class="growth-counts">${counts.filter(Boolean).map(text=>`<strong>${text}</strong>`).join(' ')}</p>`
  +step('STATS',LEVEL_UP_RULES.stats,statBarsMarkup(view)+statNotesMarkup(view))
  +step('MOVES',LEVEL_UP_RULES.moves,moveGainsMarkup(view,learning,gains,inheriting))
  +`${abilities}${done}</section>`;
}
// Base Relations broken by the points just spread (Core p. 198).
function statNotesMarkup(view){
 return relationProblemTexts(view).map(text=>`<div class="validation-item">${esc(text)}</div>`).join('');
}
// The Moves these Levels teach, to learn at once, and the Inheritance Move they open. The evolutions follow the window.
function moveGainsMarkup(view,learning,gains,inheriting){
 const moves=learnedElements('move',gains.moves),rows=moves.map(entry=>learnRowMarkup('move',entry,view,learning.moves.entries)).join('');
 const inherit=inheriting?'<p><button type="button" class="pokemon-action" data-learn="move">CHOOSE AN INHERITANCE MOVE</button></p>':'';
 const known=`<p class="growth-known">${learning.moves.count} / ${learning.moves.limit} Moves known</p>`;
 const learned=moves.length?`${known}<ul class="learn-rows">${rows}</ul>`
  :'<p class="pokemon-panel-empty">No Move learned by these Levels.</p>';
 return learned+inherit;
}
function abilityGainsMarkup({abilities}){
 return abilities.open.length?'<p><button type="button" class="pokemon-action" data-learn="ability">CHOOSE AN ABILITY</button></p>'
  :'<p class="pokemon-panel-empty">Every Ability slot is filled.</p>';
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
// It goes into the Experience Bank: LEVEL UP shows once it holds 10 (Core p. 461).
function gainTrainerExperience(amount){setExperience(experienceBank()+amount);}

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
 else if(button?.matches('[data-growth-seen]'))seeLevels(selectedPokemon());
 else if(button?.dataset.pokemonStat){
  stepPokemonStat(selectedPokemon(),button.dataset.pokemonStat,Number(button.dataset.delta));
  renderGrowthDialog();
  growthDialog.querySelector(`[data-focus-key="${CSS.escape(button.dataset.focusKey)}"]`)?.focus();
 }else if(button?.matches('[data-learn-toggle]'))chooseLearned(button,'move',growthDialog,renderGrowthDialog);
 else if(button?.dataset.learn)openLearnDialog(button.dataset.learn);
 else if(button?.dataset.evolve||button?.matches('[data-growth-back]'))showEvolution(button.dataset.evolve?Number(button.dataset.evolve):null);
});
learnDialog.addEventListener('close',()=>{if(growthDialog.open)renderGrowthDialog();});
