// Experience Training and the Experience of an encounter. `trainees` and `fighters` are the Pokémon ticked, the latter with the amount
// typed for each, or null for an equal share. `results` lists what was just given.
const trainingDialog=$('trainingDialog');
const training={trainees:new Set(),fighters:new Map(),results:[]};
// The Edges and Features of the Trainer that have a field, such as `experience`.
function ownedWith(field){
 const owned=new Set(edgesInRules().map(entry=>String(entry.name||'').trim().toLowerCase()));
 const edges=catalogFor('edges').filter(edge=>owned.has(edge.name.toLowerCase()));
 return [...edges,...[...ownedFeatureIds()].map(listFeature)].filter(element=>element?.[field]);
}
function experienceElements(){return ownedWith('experience');}
// Every Pokémon can be trained again, and the eggs are one day older.
function newDay(){
 state.pokemon.forEach(pokemon=>{pokemon.trained=false;});
 state.eggs=pokemonEngine.ageEggs(state.eggs,eggCase().speed);
 save();
}
// What the window needs to know about each Pokémon, and the rules of this Trainer.
function trainingFacts(){
 const elements=experienceElements(),ranks=effectRanks(),levels=new Map(state.pokemon.map(pokemon=>[pokemon.id,pokemonView(pokemon).level]));
 const highest=Math.max(0,...levels.values());
 const percentOf=id=>pokemonEngine.experiencePercent(levels.get(id),elements,highest);
 return {rules:pokemonEngine.trainingRules(elements,skill=>ranks[skill]),levels,percentOf};
}
function openTrainingDialog(){
 training.trainees.clear();
 training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));
 training.results=[];
 renderTrainingDialog();
 trainingDialog.showModal();
}

// ---------- The window

// The figures are left empty: refreshTrainingFigures() fills them.
function trainingMarkup({rules}){
 const field=trainingField('percent','OTHER BONUS, IN %',0,'step="5"');
 const bonus='<small>For the Pokémon ticked, on top of the Edges and Features of this Trainer: Baby Food gives 20% at Level 15 or lower.</small>';
 return `${trainingResultsMarkup()}
 <div class="training-percent">${field}${bonus}</div>
 ${trainingSectionMarkup(rules)}
 ${encounterSectionMarkup()}`;
}
function trainingField(name,label,value,more=''){
 return `<label class="form-field"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" value="${value}" ${more}></label>`;
}
// What was just given. A Pokémon that gained a Level can show what it brings.
function trainingResultsMarkup(){
 const results=training.results.map(({id,name,amount,from,to})=>{
  const see=`<button type="button" class="pokemon-action" data-see-growth="${esc(id)}" data-from="${from}">SEE THE LEVEL</button>`;
  const level=to>from?` · Level ${from} → ${to} ${see}`:'';
  return `<li><strong>${esc(name)}</strong> +${amount} EXP${level}</li>`;
 }).join('');
 return results?`<section class="growth-gains" role="status"><h3>EXPERIENCE GIVEN</h3><ul class="training-results">${results}</ul></section>`:'';
}
// Experience Training (Core p. 202): the party, then the storage.
function trainingSectionMarkup({limit,bonus,extras}){
 const by=({skill,source})=>source?`${skill}, ${source}`:skill,trainee=id=>trainingRowMarkup(id,'trainee',`<b data-training-gain="${esc(id)}"></b>`);
 const gains=`${bonus.value?`, +${bonus.value} (${esc(by(bonus))})`:''}${extras.map(extra=>`, +${extra.value} (${esc(extra.source)})`).join('')}`;
 const {pokemonParty:party,pokemonStorage:storage}=state;
 const partyList=party.length?`<ul class="learn-rows">${party.map(trainee).join('')}</ul>`:'<p class="pokemon-panel-empty">The party is empty.</p>';
 const storageList=storage.length?'<details class="rules-entry" data-training-storage>'
  +`<summary>In the storage <small>${storage.length}</small></summary><ul class="learn-rows">${storage.map(trainee).join('')}</ul></details>`:'';
 const newDayButton='<button type="button" class="pokemon-action" data-new-day '
  +'title="Every Pokémon can be trained again, and the eggs are one day older">NEW DAY</button>';
 return `<section><h3>EXPERIENCE TRAINING <small id="trainingCount"></small> ${ruleLink('training-pokemon')}</h3>
  <p class="training-note">Once a day for each Pokémon: half its Level${gains}. Up to ${limit.value} Pokémon a day (${esc(by(limit))}).</p>
  ${partyList}
  ${storageList}
  <p class="is-review" id="trainingWarning" hidden></p>
  <div class="training-actions">${newDayButton}<button type="button" class="pokemon-action is-primary" data-train></button></div>
 </section>`;
}
// The Experience of an encounter (Core p. 460), shared between the Pokémon of the party ticked.
function encounterSectionMarkup(){
 const fields=trainingField('foes','DEFEATED POKÉMON · TOTAL LEVELS',0,'min="0"')
  +trainingField('foeTrainers','DEFEATED TRAINERS · TOTAL LEVELS',0,'min="0"')
  +trainingField('significance','SIGNIFICANCE · ×1 TO ×5',1,'min="0" step="0.5"')+trainingField('players','PLAYERS',1,'min="1"')
  +trainingField('share','YOUR EXPERIENCE','','min="0"');
 const fighter=id=>{
  const name=pokemonById(id).nickname||pokemonView(pokemonById(id)).name;
  const amount=`<input type="number" inputmode="numeric" min="0" data-fighter-amount="${esc(id)}" aria-label="Experience for ${esc(name)}">`;
  return trainingRowMarkup(id,'fighter',`${amount}<b data-fighter-gain="${esc(id)}"></b>`);
 };
 const fighters=state.pokemonParty.length?`<ul class="learn-rows">${state.pokemonParty.map(fighter).join('')}</ul>`:'';
 return `<section><h3>AFTER AN ENCOUNTER ${ruleLink('pokemon-experience')}</h3>
  <div class="form-grid">${fields}</div>
  <p class="training-note">The Levels of Trainers count double. Your Experience is calculated: type another amount if the Game Master gives one.</p>
  ${fighters}
  <p class="is-review" id="shareWarning" hidden></p>
  <div class="training-actions"><button type="button" class="pokemon-action is-primary" data-give-experience>GIVE THE EXPERIENCE</button></div>
 </section>`;
}
// A Pokémon to tick. kind: trainee or fighter. One already trained today can't be trained again. extra: its figures.
function trainingRowMarkup(id,kind,extra){
 const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name,done=kind==='trainee'&&view.pokemon.trained;
 const checked=kind==='trainee'?training.trainees.has(id):training.fighters.has(id),type=typeClass(view.types[0]);
 const box=`<input type="checkbox" data-${kind}="${esc(id)}" ${checked?'checked':''} ${done?'disabled':''}>`;
 const label=`<label>${box}<span class="storage-mon-mark ${type}">${pokemonArt(view,true)}</span><span>`
  +`<strong>${esc(name)}</strong> Lv. ${view.level}</span></label>`;
 const figures=done?'<span class="learn-fixed">TRAINED TODAY</span>':extra;
 return `<li class="learn-row training-row ${type} ${done?'is-known':''}">${label}${figures}</li>`;
}
function ruleLink(id){
 const {name}=listElement('rule',{id});
 return `<button type="button" class="feature-rules-link" data-rule-rules="${id}" aria-label="Read the rules: ${esc(name)}">Rules</button>`;
}
function renderTrainingDialog(){
 $('trainingContent').innerHTML=trainingMarkup(trainingFacts());
 refreshTrainingFigures();
}

// ---------- The figures

// What each Pokémon would gain with the values of the window. The Experience typed replaces the one calculated.
function trainingPlan({rules,levels,percentOf}){
 const content=$('trainingContent'),value=name=>Number(content.querySelector(`[name=${name}]`).value)||0;
 const shareField=content.querySelector('[name=share]'),percent=value('percent');
 const computed=pokemonEngine.encounterExperience({
  pokemon:value('foes'),trainers:value('foeTrainers'),significance:value('significance'),players:value('players')
 });
 const total=shareField.value===''?computed:Math.max(0,Math.floor(Number(shareField.value)||0));
 const raised=(id,amount)=>pokemonEngine.raisedExperience(amount,percentOf(id)+percent);
 const shares=pokemonEngine.shareExperience(total,[...training.fighters.values()]);
 return {
  computed,total,left:total-shares.reduce((sum,amount)=>sum+amount,0),
  trainingGain:id=>raised(id,pokemonEngine.trainingExperience(levels.get(id),rules)),
  shares:new Map([...training.fighters.keys()].map((id,index)=>[id,{amount:shares[index],gain:raised(id,shares[index])}]))
 };
}
// Updates the figures without drawing the fields again, so that typing isn't interrupted.
function refreshTrainingFigures(){
 const facts=trainingFacts(),plan=trainingPlan(facts),content=$('trainingContent');
 const done=state.pokemon.filter(pokemon=>pokemon.trained).length,count=training.trainees.size,limit=facts.rules.limit.value;
 const apply=content.querySelector('[data-train]');
 $('trainingCount').textContent=`${done} / ${limit} today`;
 apply.textContent=`TRAIN ${count} POKÉMON`;
 apply.disabled=!count;
 showTrainingWarning('trainingWarning',done+count>limit?`${done+count} Pokémon for ${limit} a day.`:'');
 content.querySelectorAll('[data-training-gain]').forEach(node=>{node.textContent=`+${plan.trainingGain(node.dataset.trainingGain)} EXP`;});
 content.querySelector('[name=share]').placeholder=plan.computed;
 refreshFighterFigures(content,plan);
 const left=plan.left>0&&training.fighters.size?`${plan.left} Experience left to share.`
  :plan.left<0?`${-plan.left} Experience more than what you have.`:'';
 showTrainingWarning('shareWarning',left);
 content.querySelector('[data-give-experience]').disabled=![...plan.shares.values()].some(({gain})=>gain>0);
}
// A Pokémon not ticked has no amount to type.
function refreshFighterFigures(content,plan){
 content.querySelectorAll('[data-fighter-amount]').forEach(node=>{
  const share=plan.shares.get(node.dataset.fighterAmount);
  node.disabled=!share;
  if(!share)node.value='';
  node.placeholder=share?share.amount:'';
 });
 content.querySelectorAll('[data-fighter-gain]').forEach(node=>{
  const share=plan.shares.get(node.dataset.fighterGain);
  node.textContent=share?`+${share.gain} EXP`:'—';
 });
}
function showTrainingWarning(id,text){
 $(id).textContent=text;
 $(id).hidden=!text;
}
// Gives an amount to several Pokémon: Map id → amount. The window then says which ones gained a Level.
function giveExperience(amounts,changes={}){
 training.results=[...amounts].filter(([,amount])=>amount>0||changes.trained).map(([id,amount])=>{
  const pokemon=pokemonById(id),view=pokemonView(pokemon);
  updatePokemon(id,{...changes,experience:pokemon.experience+amount});
  return {id,name:pokemon.nickname||view.name,amount,from:view.level,to:pokemonView(pokemonById(id)).level};
 });
 training.trainees.clear();
 training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));
 renderTrainingDialog();
 trainingDialog.scrollTop=0;
}
// An amount typed for a fighter replaces its equal share.
function tickTrainingPokemon(target){
 const {trainee,fighter,fighterAmount}=target.dataset;
 if(trainee)training.trainees[target.checked?'add':'delete'](trainee);
 else if(fighter){
  if(target.checked)training.fighters.set(fighter,null);
  else training.fighters.delete(fighter);
 }else if(fighterAmount)training.fighters.set(fighterAmount,target.value===''?null:Math.max(0,Math.floor(Number(target.value)||0)));
}
function trainTicked(){
 const {trainingGain}=trainingPlan(trainingFacts());
 giveExperience(new Map([...training.trainees].map(id=>[id,trainingGain(id)])),{trained:true});
}
function giveEncounterExperience(){
 giveExperience(new Map([...trainingPlan(trainingFacts()).shares].map(([id,{gain}])=>[id,gain])));
}
trainingDialog.addEventListener('input',({target})=>{
 tickTrainingPokemon(target);
 refreshTrainingFigures();
});
trainingDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===trainingDialog||button?.matches('[data-close-training]'))trainingDialog.close();
 else if(button?.matches('[data-train]'))trainTicked();
 else if(button?.matches('[data-give-experience]'))giveEncounterExperience();
 else if(button?.matches('[data-new-day]')){
  newDay();
  training.results=[];
  renderTrainingDialog();
 }else if(button?.dataset.seeGrowth){
  selectPokemon(button.dataset.seeGrowth);
  openGrowthDialog(Number(button.dataset.from));
 }
});
// An evolution or a nickname may have changed what the window shows.
growthDialog.addEventListener('close',()=>{if(trainingDialog.open)renderTrainingDialog();});
