// Experience Training and the Experience of an encounter. `trainees` and `fighters` are the Pokémon ticked, the latter with the amount
// typed for each, or null for an equal share. `results` lists what was just given.
const trainingDialog=$('trainingDialog');
const training={trainees:new Set(),fighters:new Map(),results:[]};
// The Edges and Features of the Trainer that have a field, such as `experience`.
function ownedWith(field){
 const owned=new Set(edgesInRules().map(entry=>String(entry.name||'').trim().toLowerCase()));
 return [...catalogFor('edges').filter(edge=>owned.has(edge.name.toLowerCase())),...[...ownedFeatureIds()].map(listFeature)].filter(element=>element?.[field]);
}
function experienceElements(){return ownedWith('experience');}
// Every Pokémon can be trained again, and the eggs are one day older.
function newDay(){
 state.pokemon.forEach(pokemon=>{pokemon.trained=false;});state.eggs=pokemonEngine.ageEggs(state.eggs,eggCase().speed);save();
}
// What the window needs to know about each Pokémon, and the rules of this Trainer.
function trainingFacts(){
 const elements=experienceElements(),ranks=effectRanks(),levels=new Map(state.pokemon.map(pokemon=>[pokemon.id,pokemonView(pokemon).level])),highest=Math.max(0,...levels.values());
 return {rules:pokemonEngine.trainingRules(elements,skill=>ranks[skill]),levels,percentOf:id=>pokemonEngine.experiencePercent(levels.get(id),elements,highest)};
}
function openTrainingDialog(){
 training.trainees.clear();training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));training.results=[];
 renderTrainingDialog();trainingDialog.showModal();
}
function trainingRowMarkup(id,kind,extra){
 const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name,done=kind==='trainee'&&view.pokemon.trained,checked=kind==='trainee'?training.trainees.has(id):training.fighters.has(id);
 return `<li class="learn-row training-row ${typeClass(view.types[0])} ${done?'is-known':''}"><label><input type="checkbox" data-${kind}="${esc(id)}" ${checked?'checked':''} ${done?'disabled':''}><span class="storage-mon-mark ${typeClass(view.types[0])}">${pokemonArt(view,true)}</span><span><strong>${esc(name)}</strong> Lv. ${view.level}</span></label>${done?'<span class="learn-fixed">TRAINED TODAY</span>':extra}</li>`;
}
function trainingMarkup({rules:{limit,bonus,extras}}){
 const trainee=id=>trainingRowMarkup(id,'trainee',`<b data-training-gain="${esc(id)}"></b>`),by=({skill,source})=>source?`${skill}, ${source}`:skill;
 const fighter=id=>trainingRowMarkup(id,'fighter',`<input type="number" inputmode="numeric" min="0" data-fighter-amount="${esc(id)}" aria-label="Experience for ${esc(pokemonById(id).nickname||pokemonView(pokemonById(id)).name)}"><b data-fighter-gain="${esc(id)}"></b>`);
 const field=(name,label,value,more='')=>`<label class="form-field"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" value="${value}" ${more}></label>`;
 const results=training.results.map(({id,name,amount,from,to})=>`<li><strong>${esc(name)}</strong> +${amount} EXP${to>from?` · Level ${from} → ${to} <button type="button" class="pokemon-action" data-see-growth="${esc(id)}" data-from="${from}">SEE THE LEVEL</button>`:''}</li>`).join('');
 return `${results?`<section class="growth-gains" role="status"><h3>EXPERIENCE GIVEN</h3><ul class="training-results">${results}</ul></section>`:''}
 <div class="training-percent">${field('percent','OTHER BONUS, IN %',0,'step="5"')}<small>For the Pokémon ticked, on top of the Edges and Features of this Trainer: Baby Food gives 20% at Level 15 or lower.</small></div>
 <section><h3>EXPERIENCE TRAINING <small id="trainingCount"></small> ${ruleLink('training-pokemon')}</h3>
  <p class="training-note">Once a day for each Pokémon: half its Level${bonus.value?`, +${bonus.value} (${esc(by(bonus))})`:''}${extras.map(extra=>`, +${extra.value} (${esc(extra.source)})`).join('')}. Up to ${limit.value} Pokémon a day (${esc(by(limit))}).</p>
  ${state.pokemonParty.length?`<ul class="learn-rows">${state.pokemonParty.map(trainee).join('')}</ul>`:'<p class="pokemon-panel-empty">The party is empty.</p>'}
  ${state.pokemonStorage.length?`<details class="rules-entry" data-training-storage><summary>In the storage <small>${state.pokemonStorage.length}</small></summary><ul class="learn-rows">${state.pokemonStorage.map(trainee).join('')}</ul></details>`:''}
  <p class="is-review" id="trainingWarning" hidden></p>
  <div class="training-actions"><button type="button" class="pokemon-action" data-new-day title="Every Pokémon can be trained again, and the eggs are one day older">NEW DAY</button><button type="button" class="pokemon-action is-primary" data-train></button></div>
 </section>
 <section><h3>AFTER AN ENCOUNTER ${ruleLink('pokemon-experience')}</h3>
  <div class="form-grid">${field('foes','DEFEATED POKÉMON · TOTAL LEVELS',0,'min="0"')}${field('foeTrainers','DEFEATED TRAINERS · TOTAL LEVELS',0,'min="0"')}${field('significance','SIGNIFICANCE · ×1 TO ×5',1,'min="0" step="0.5"')}${field('players','PLAYERS',1,'min="1"')}${field('share','YOUR EXPERIENCE','','min="0"')}</div>
  <p class="training-note">The Levels of Trainers count double. Your Experience is calculated: type another amount if the Game Master gives one.</p>
  ${state.pokemonParty.length?`<ul class="learn-rows">${state.pokemonParty.map(fighter).join('')}</ul>`:''}
  <p class="is-review" id="shareWarning" hidden></p>
  <div class="training-actions"><button type="button" class="pokemon-action is-primary" data-give-experience>GIVE THE EXPERIENCE</button></div>
 </section>`;
}
function ruleLink(id){return `<button type="button" class="feature-rules-link" data-rule-rules="${id}" aria-label="Read the rules: ${esc(listElement('rule',{id}).name)}">Rules</button>`;}
function renderTrainingDialog(){$('trainingContent').innerHTML=trainingMarkup(trainingFacts());refreshTrainingFigures();}
// What each Pokémon would gain with the values of the window.
function trainingPlan({rules,levels,percentOf}){
 const value=name=>Number($('trainingContent').querySelector(`[name=${name}]`).value)||0,shareField=$('trainingContent').querySelector('[name=share]'),percent=value('percent');
 const computed=pokemonEngine.encounterExperience({pokemon:value('foes'),trainers:value('foeTrainers'),significance:value('significance'),players:value('players')}),total=shareField.value===''?computed:Math.max(0,Math.floor(Number(shareField.value)||0));
 const raised=(id,amount)=>pokemonEngine.raisedExperience(amount,percentOf(id)+percent),shares=pokemonEngine.shareExperience(total,[...training.fighters.values()]);
 return {
  computed,total,left:total-shares.reduce((sum,amount)=>sum+amount,0),trainingGain:id=>raised(id,pokemonEngine.trainingExperience(levels.get(id),rules)),
  shares:new Map([...training.fighters.keys()].map((id,index)=>[id,{amount:shares[index],gain:raised(id,shares[index])}]))
 };
}
// Updates the figures without drawing the fields again, so that typing isn't interrupted.
function refreshTrainingFigures(){
 const facts=trainingFacts(),plan=trainingPlan(facts),content=$('trainingContent'),each=(name,change)=>content.querySelectorAll(`[data-${name}]`).forEach(change),warn=(id,text)=>{$(id).textContent=text;$(id).hidden=!text;};
 const done=state.pokemon.filter(pokemon=>pokemon.trained).length,count=training.trainees.size,limit=facts.rules.limit.value,apply=content.querySelector('[data-train]');
 $('trainingCount').textContent=`${done} / ${limit} today`;apply.textContent=`TRAIN ${count} POKÉMON`;apply.disabled=!count;
 warn('trainingWarning',done+count>limit?`${done+count} Pokémon for ${limit} a day.`:'');
 each('training-gain',node=>{node.textContent=`+${plan.trainingGain(node.dataset.trainingGain)} EXP`;});
 content.querySelector('[name=share]').placeholder=plan.computed;
 each('fighter-amount',node=>{const id=node.dataset.fighterAmount,share=plan.shares.get(id);node.disabled=!share;if(!share)node.value='';node.placeholder=share?share.amount:'';});
 each('fighter-gain',node=>{const share=plan.shares.get(node.dataset.fighterGain);node.textContent=share?`+${share.gain} EXP`:'—';});
 warn('shareWarning',plan.left>0&&training.fighters.size?`${plan.left} Experience left to share.`:plan.left<0?`${-plan.left} Experience more than what you have.`:'');
 content.querySelector('[data-give-experience]').disabled=![...plan.shares.values()].some(({gain})=>gain>0);
}
// Gives an amount to several Pokémon: Map id → amount. The window then says which ones gained a Level.
function giveExperience(amounts,changes={}){
 training.results=[...amounts].filter(([,amount])=>amount>0||changes.trained).map(([id,amount])=>{
  const pokemon=pokemonById(id),view=pokemonView(pokemon);updatePokemon(id,{...changes,experience:pokemon.experience+amount});
  return {id,name:pokemon.nickname||view.name,amount,from:view.level,to:pokemonView(pokemonById(id)).level};
 });
 training.trainees.clear();training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));renderTrainingDialog();trainingDialog.scrollTop=0;
}
trainingDialog.addEventListener('input',({target})=>{
 const {trainee,fighter,fighterAmount}=target.dataset;
 if(trainee)training.trainees[target.checked?'add':'delete'](trainee);
 else if(fighter){if(target.checked)training.fighters.set(fighter,null);else training.fighters.delete(fighter);}
 else if(fighterAmount)training.fighters.set(fighterAmount,target.value===''?null:Math.max(0,Math.floor(Number(target.value)||0)));
 refreshTrainingFigures();
});
trainingDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===trainingDialog||button?.matches('[data-close-training]'))trainingDialog.close();
 else if(button?.matches('[data-train]')){const {trainingGain}=trainingPlan(trainingFacts());giveExperience(new Map([...training.trainees].map(id=>[id,trainingGain(id)])),{trained:true});}
 else if(button?.matches('[data-give-experience]'))giveExperience(new Map([...trainingPlan(trainingFacts()).shares].map(([id,{gain}])=>[id,gain])));
 else if(button?.matches('[data-new-day]')){newDay();training.results=[];renderTrainingDialog();}
 else if(button?.dataset.seeGrowth){selectPokemon(button.dataset.seeGrowth);openGrowthDialog(Number(button.dataset.from));}
});
// An evolution or a nickname may have changed what the window shows.
growthDialog.addEventListener('close',()=>{if(trainingDialog.open)renderTrainingDialog();});
