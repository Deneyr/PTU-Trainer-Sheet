// Captures (Core p. 214). `values` is what the window says of the wild Pokémon, the Ball and the rolls; it isn't saved. `caught` is true while
// the player completes the Pokémon just captured, and `missed` after an Accuracy Roll that fails.
// What changes a capture is data (`capture` on an item, an Edge or a Feature).
const captureDialog=$('captureDialog'),captureEngine=window.PTUCaptureEngine;
const NEW_CAPTURE={
 species:'',level:'5',gender:'',hitPoints:'above',shiny:false,legendary:false,conditions:[],injuries:'0',adjustment:'0',ball:'basic-ball',active:'',
 rounds:'0',asked:[],stacks:'0',accuracy:'0',other:'0',critical:false,roll:'',spend:true
};
const capture={values:null,caught:false,missed:false,throwNote:''};
function captureBalls(){return catalogFor('items').filter(item=>item.modifier!==undefined);}

// ---------- The facts

// What the Trainer has that changes a capture, except the Balls: [{element, variant}]. Those that ask for a higher Skill Rank are left out.
function captureElements(){
 const bag=state.equipmentInventory.filter(({quantity})=>Number(quantity)>0).map(({name})=>bookItem(name))
  .map(found=>({element:found?.item,variant:found?.variant?.name}));
 const items=[...bag,...state.equipmentCards.map(card=>({element:gearItem(card),variant:card.itemVariant}))];
 const all=[...ownedWith('capture').map(element=>({element})),...items.filter(({element})=>element?.capture&&element.modifier===undefined)];
 const enough=({skill}={})=>!skill||rank(skill.name)>=RANKS.indexOf(skill.rank)+1;
 // Type Study Manuals of two Types are two elements.
 const same=(a,b)=>a.element===b.element&&(a.element.capture.when?.typeOfVariant?a.variant===b.variant:true);
 return all.filter((entry,index)=>enough(entry.element.capture)&&all.findIndex(other=>same(other,entry))===index)
  .map(({element,variant})=>({element,variant:element.capture.when?.typeOfVariant?variant:undefined}));
}
function evolutionsLeft(species){return Math.max(0,...nextEvolutions(species).map(({species:next})=>1+evolutionsLeft(next)));}
function speciesFamily(species){return [...new Set([species.species||species.name,...species.evolution.map(step=>step.species)])];}
// What the Balls and the rules need to know about the wild Pokémon, or null without a species.
function captureTarget({species:name,level,gender}){
 const species=findSpecies(name);
 if(!species)return null;
 const speeds=Object.entries(species.capabilities).filter(([id])=>listElement('capability',{id})?.group==='Movement').map(([,value])=>value);
 const stones=nextEvolutions(species).map(({step})=>step.item&&listElement('item',{id:step.item})?.group).filter(Boolean);
 return {
  species,level:Math.max(1,Math.min(pokemonEngine.MAX_LEVEL,Math.floor(Number(level)||1))),types:species.types,
  gender:pokemonEngine.genders(species.genderRatio).length?gender:'Genderless',family:speciesFamily(species),stones,weightClass:species.weightClass,
  movement:speeds.length?Math.max(...speeds):null,owned:ownsSpecies(species),evolutions:evolutionsLeft(species)
 };
}
// Everything the window shows, worked out from its values.
function captureFacts(values){
 const target=captureTarget(values),whole=name=>Math.trunc(Number(values[name])||0),ranks=effectRanks();
 const ball=captureBalls().find(({id})=>id===values.ball),others=captureElements();
 const throwing=captureEngine.modifiers({
  ball,others,asked:values.asked,rankOf:skill=>ranks[skill],rounds:Math.max(0,whole('rounds')),stacks:Math.max(0,whole('stacks')),
  critical:values.critical,
  other:whole('other'),target:target||{level:1,types:[],family:[],stones:[]},active:activeFacts(values.active)||undefined
 });
 const hitPoints=throwing.hitPoints||values.hitPoints;
 const rate=target&&captureEngine.captureRate({
  level:target.level,hitPoints,evolutions:target.evolutions,shiny:values.shiny,legendary:values.legendary,conditions:values.conditions,
  injuries:Math.max(0,whole('injuries')),adjustment:whole('adjustment')
 });
 const roll=Math.max(0,Math.min(100,whole('roll'))),blocked=values.hitPoints==='fainted'&&!throwing.fainted,modifier=throwing.total;
 return {
  target,ball,others,throwing,rate,roll,blocked,accuracy:throwing.accuracy+whole('accuracy'),
  range:Math.max(trainerCapabilities().throwing,throwing.range),
  chance:rate&&captureEngine.chance({level:state.level,modifier,rate:rate.rate}),
  result:rate&&roll&&!blocked?captureEngine.captureRoll({roll,level:state.level,modifier,rate:rate.rate}):null
 };
}
// The active Pokémon of the Trainer, for the Balls that compare it with the target (Love Ball, Level Ball).
function activeFacts(id){
 const pokemon=pokemonById(id),view=pokemon&&pokemonView(pokemon);
 if(!view?.species)return view?.species;
 const gender=pokemonEngine.genders(view.species.genderRatio).length?pokemon.gender:'Genderless';
 return {level:view.level,gender,family:speciesFamily(view.species)};
}

// ---------- The window

// The Balls of the bag come first.
function ballOptions(chosen){
 const balls=captureBalls(),owned=balls.filter(item=>ownedCount(item)>0);
 const option=item=>{
  const count=ownedCount(item);
  const label=`${esc(item.name)} (${esc(item.modifier)})${count?` × ${count}`:''}`;
  return `<option value="${esc(item.id)}" ${item.id===chosen?'selected':''}>${label}</option>`;
 };
 if(!owned.length)return balls.map(option).join('');
 return `<optgroup label="In the bag">${owned.map(option).join('')}</optgroup>`
  +`<optgroup label="Others">${balls.filter(item=>!owned.includes(item)).map(option).join('')}</optgroup>`;
}
function captureNumber(values,name,label,more=''){
 return `<label class="form-field"><span>${label}</span>`
  +`<input name="${name}" type="number" inputmode="numeric" value="${esc(values[name])}" ${more}></label>`;
}
function captureCheck(values,name,label,kind=''){
 return `<label class="check-field ${kind}"><input name="${name}" type="checkbox" ${values[name]?'checked':''}> ${label}</label>`;
}
function captureSelect(name,label,options){
 return `<label class="form-field"><span>${label}</span><select name="${name}">${options}</select></label>`;
}
function captureOption(value,label,chosen){return `<option value="${esc(value)}" ${value===chosen?'selected':''}>${esc(label)}</option>`;}
// The fields of the window. The figures are left empty: refreshCapture() fills them.
function captureMarkup(values){
 return `<form class="capture-form" data-capture autocomplete="off">
 ${wildPokemonSection(values)}
 ${pokeBallSection(values)}
 ${throwSection(values)}</form>`;
}
function wildPokemonSection(values){
 const number=(name,label,more)=>captureNumber(values,name,label,more);
 const species='<span class="storage-mon-mark" id="captureArt"></span><label class="form-field"><span>SPECIES</span>'
  +`<input name="species" type="text" list="speciesNames" value="${esc(values.species)}" placeholder="Search a species…"></label>`;
 const hitPoints=captureSelect('hitPoints','HIT POINTS',
  captureEngine.HIT_POINTS.map(({id,label})=>captureOption(id,label,values.hitPoints)).join(''));
 const gender=captureSelect('gender','GENDER',['','Male','Female'].map(one=>captureOption(one,one||'Unknown',values.gender)).join(''));
 const numbers=number('injuries','INJURIES','min="0" max="10"')+number('adjustment','CAPTURE RATE · GAME MASTER','step="5"');
 const condition=name=>`<label class="inheritance-move">`
  +`<input type="checkbox" name="conditions" value="${esc(name)}" ${values.conditions.includes(name)?'checked':''}> ${esc(name)}</label>`;
 const conditions=captureEngine.CONDITIONS.flatMap(({names})=>names).map(condition).join('');
 return `<section><h3>THE WILD POKÉMON ${ruleLink('capturing-pokemon')}</h3>
  <div class="capture-target">${species}${number('level','LEVEL',`min="1" max="${pokemonEngine.MAX_LEVEL}"`)}</div>
  <div class="form-grid">${hitPoints}${gender}${numbers}</div>
  <div class="capture-checks">${captureCheck(values,'shiny','Shiny','is-shiny')}${captureCheck(values,'legendary','Legendary')}</div>
  <div class="inheritance-moves" role="group" aria-label="Conditions">${conditions}</div>
  <div class="capture-figures"><p>CAPTURE RATE <strong id="captureRate"></strong></p><ul id="captureRateLines"></ul></div>
 </section>`;
}
function pokeBallSection(values){
 const party=state.pokemonParty.map(id=>{
  const view=pokemonView(pokemonById(id));
  return captureOption(id,`${view.pokemon.nickname||view.name} · Lv. ${view.level}`,values.active);
 }).join('');
 const fields=captureSelect('ball','BALL',ballOptions(values.ball))
  +captureSelect('active','YOUR ACTIVE POKÉMON',captureOption('','None',values.active)+party)
  +captureNumber(values,'rounds','ROUNDS SINCE THE ENCOUNTER BEGAN','min="0"')+captureNumber(values,'other','OTHER MODIFIER TO THE ROLL');
 return `<section><h3>THE POKÉ BALL</h3>
  <div class="form-grid">${fields}</div>
  <p class="training-note" id="captureBallNote"></p>
  <div class="capture-asks" id="captureAsks"></div>
  <div class="capture-figures"><p>CAPTURE ROLL <strong id="captureModifier"></strong></p><ul id="captureModifierLines"></ul></div>
 </section>`;
}
function throwSection(values){
 const accuracy='<label class="form-field"><span>OTHER BONUS TO ACCURACY</span><span class="field-with-button">'
  +`<input name="accuracy" type="number" inputmode="numeric" value="${esc(values.accuracy)}">`
  +`<button type="button" class="pokemon-action" data-capture-throw>ROLL 1D20</button></span></label>`;
 const roll='<label class="form-field"><span>CAPTURE ROLL · 1D100</span><span class="field-with-button">'
  +`<input name="roll" type="number" inputmode="numeric" min="1" max="100" value="${esc(values.roll)}" placeholder="Once it hits">`
  +'<button type="button" class="pokemon-action" data-capture-roll>ROLL 1D100</button></span></label>';
 const spend=`<label class="check-field" id="captureSpend">`
  +`<input name="spend" type="checkbox" ${values.spend?'checked':''}> Take the Ball out of the bag</label>`;
 const actions='<button type="button" class="pokemon-action" data-capture-reset>NEW TARGET</button>'
  +'<button type="button" class="pokemon-action" data-capture-swap hidden></button>'
  +'<button type="button" class="pokemon-action" data-capture-next>NEXT THROW</button>'
  +'<button type="button" class="pokemon-action" data-capture-caught></button>';
 return `<section><h3>THE THROW</h3>
  <p class="training-note" id="captureAim"></p>
  <div class="capture-rolls">${accuracy}
   ${roll}</div>
  <p class="training-note" id="captureThrowNote" role="status"></p>
  <div class="capture-checks">${captureCheck(values,'critical','Natural 20 on the Accuracy Roll <small>−10</small>')}${spend}</div>
  <p class="capture-result" id="captureResult" role="status"></p>
  <div class="training-actions">${actions}</div>
 </section>`;
}
// The values of the form, kept in capture.values.
function readCapture(){
 const form=captureDialog.querySelector('[data-capture]');
 if(!form)return;
 const data=new FormData(form),lists=['conditions','asked'],checks=['shiny','legendary','critical','spend'];
 const read=name=>lists.includes(name)?data.getAll(name):checks.includes(name)?data.has(name):String(data.get(name)??'');
 const values=Object.keys(NEW_CAPTURE).filter(name=>name in form.elements||lists.includes(name)).map(name=>[name,read(name)]);
 Object.assign(capture.values,Object.fromEntries(values));
}
function captureLines(lines){return lines.map(({label,value})=>`<li><span>${esc(label)}</span> <b>${signed(value)}</b></li>`).join('');}
function signed(value){return value<0?`−${-value}`:`+${value}`;}
// The modifier of the Capture Roll, after the Trainer Level: " + 10", " − 5", or nothing.
function modifierText(total){return total?` ${total<0?'−':'+'} ${Math.abs(total)}`:'';}
// The questions about the Ball and what the Trainer has. Only one of each group applies.
function captureAsks({ball,others,throwing},values){
 const asks=[ball,...others.map(({element})=>element)].filter(element=>element?.capture?.ask);
 const questions=asks.map(({id,name,capture:{ask,group=''}})=>`<label class="check-field">`
  +`<input type="checkbox" name="asked" value="${esc(id)}" data-group="${esc(group)}" `
  +`${values.asked.includes(id)?'checked':''}> ${esc(name)} <small>${esc(ask)}</small></label>`).join('');
 if(!throwing.stacks)return questions;
 const name=others.find(({element})=>element.capture.stacks).element.name;
 return questions+`<label class="form-field"><span>${esc(name)} · STACKS SPENT, UP TO ${throwing.stacks}</span>`
  +`<input name="stacks" type="number" inputmode="numeric" min="0" max="${throwing.stacks}" value="${esc(values.stacks)}"></label>`;
}

// ---------- The figures

// Updates what depends on the fields without drawing them again, so that typing isn't interrupted.
function refreshCapture(){
 const {values}=capture,facts=captureFacts(values),{target,ball,throwing,rate}=facts,form=$('captureContent').querySelector('[data-capture]');
 const set=(id,html)=>{if($(id).innerHTML!==html)$(id).innerHTML=html;};
 // The questions are drawn again only for another Ball or another number of stacks, so that a tick isn't lost.
 const questions=captureAsks(facts,values),key=[ball?.id,throwing.stacks].join();
 if($('captureAsks').dataset.key!==key){
  $('captureAsks').innerHTML=questions;
  $('captureAsks').dataset.key=key;
 }
 $('captureArt').className=`storage-mon-mark ${typeClass(target?.types[0])}`;
 set('captureArt',speciesArt(target?.species.id,target?.types[0],{shiny:values.shiny,small:true}));
 form.elements.gender.disabled=target?.gender==='Genderless';
 $('captureRate').textContent=rate?rate.rate:'—';
 set('captureRateLines',rate?captureLines(rate.lines):'<li><span>Choose its species</span></li>');
 set('captureBallNote',ball?`${elementLink('item',ball.id)} ${esc(ball.effect||'')} ${target&&ballApplies(throwing.ball)||''}`:'');
 $('captureModifier').textContent=`1d100 − ${state.level}${modifierText(throwing.total)}`;
 set('captureModifierLines',captureLines([{label:'Trainer Level',value:-state.level},...throwing.lines]));
 set('captureAim',captureAimText(facts));
 set('captureThrowNote',esc(capture.throwNote));
 refreshCaptureButtons(facts);
}
// Whether the condition of the Ball is met: true, false, or null when the sheet can't tell.
function ballApplies(met){
 return {
  true:'<span class="is-met">✓ It applies.</span>',false:'<span class="is-unmet">✗ It doesn’t apply.</span>',
  null:'<span class="is-review">? Something is missing to tell.</span>'
 }[met];
}
function captureAimText({range,accuracy,chance,blocked}){
 const bonus=accuracy?` · ${signed(accuracy)} to Accuracy`:'';
 const odds=chance&&!blocked?` · <strong>${chance}%</strong> to capture it once the Ball hits`:'';
 return `Standard Action · AC ${captureEngine.ACCURACY_CHECK} · range ${range} m${bonus}${odds}`;
}
// The switch of digits (a Feature), the Ball to spend, the result and the button that adds the Pokémon.
function refreshCaptureButtons(facts){
 const {target,ball,throwing,rate,result,blocked,roll}=facts,content=$('captureContent');
 const swapped=captureEngine.swapDigits(roll),swap=content.querySelector('[data-capture-swap]');
 swap.hidden=!(throwing.swapDigits&&roll&&swapped<roll);
 swap.textContent=`SWITCH THE DIGITS: ${swapped}`;
 $('captureSpend').hidden=!ball||!ownedCount(ball);
 $('captureResult').className=`capture-result ${result?result.captured?'is-caught':'is-free':''}`;
 const sum=result&&`${roll} − ${state.level}${modifierText(throwing.total)} = ${result.total}, for a rate of ${rate.rate}`;
 $('captureResult').textContent=blocked?'A Pokémon with 0 Hit Points or less can’t be captured.':!result?''
  :result.natural?'A natural 100: it is captured!':`${sum}: ${result.captured?'it is captured!':'it breaks free.'}`;
 const caught=content.querySelector('[data-capture-caught]');
 caught.disabled=!target;
 caught.textContent=result?.captured?'ADD THE POKÉMON…':'CAUGHT ANYWAY…';
 caught.classList.toggle('is-primary',Boolean(result?.captured));
}

// ---------- The Pokémon captured

// What is left to say about a Pokémon just captured. The Game Master decides most of it.
function caughtMarkup(values){
 const {target:{species,level},throwing}=captureFacts(values),genders=pokemonEngine.genders(species.genderRatio);
 const text='The Game Master decides, or roll.';
 const {LOYALTY,MAX_INJURIES}=pokemonEngine,loyalty=Math.min(LOYALTY.max,LOYALTY.start+throwing.loyalty);
 const ball=captureBalls().find(({id})=>id===values.ball);
 const injuries=Math.min(MAX_INJURIES,Math.max(0,Number(values.injuries)||0)+throwing.injuries);
 const picture=speciesArt(species.id,species.types[0],{shiny:values.shiny,small:true});
 const art=`<span class="storage-mon-mark ${typeClass(species.types[0])}">${picture}</span>`;
 const title=`<p><strong>${elementLink('species',species.id)}</strong> Level ${level} ${species.types.map(pokemonTypeTag).join(' ')}</p>`;
 const loyaltyField=`<label class="form-field"><span>LOYALTY · 0 TO 6</span>`
  +`<input name="loyalty" type="number" inputmode="numeric" min="0" max="${LOYALTY.max}" value="${loyalty}">`
  +`<small>Most caught Pokémon begin at ${LOYALTY.start} (Core p. 211)${throwing.loyalty?`, and +${throwing.loyalty} with this Ball`:''}.</small>`
  +'</label>';
 const injuriesField=`<label class="form-field"><span>INJURIES</span>`
  +`<input name="injuries" type="number" inputmode="numeric" min="0" max="${MAX_INJURIES}" value="${injuries}"></label>`;
 const damageField='<label class="form-field"><span>HIT POINTS LOST</span><input name="damage" type="number" inputmode="numeric" min="0" value="0">'
  +`<small>${throwing.heals?'This Ball heals it to its maximum.':'The damage it took in the encounter.'}</small></label>`;
 const genderField=traitField('caught-gender','gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100',
  {text,none:species.genderRatio,value:values.gender});
 const where=state.pokemonParty.length<pokemonEngine.PARTY_LIMIT?'PARTY':'STORAGE';
 return `<form class="growth-form" data-caught>
 <div class="capture-target">${art}${title}</div>
 <div class="form-grid">
  <label class="form-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  ${traitField('caught-nature','nature','NATURE',natureOptions(),'ROLL 2D6',{text})}
  ${caughtAbilityFields(species,level,text)}
  ${genderField}
  ${loyaltyField}
  ${injuriesField}
  ${damageField}
 </div>
 ${ball?.effect?`<p class="training-note">${esc(ball.name)}: ${esc(ball.effect)}</p>`:''}
 <label class="check-field"><input name="moves" type="checkbox" checked> Learn the latest Moves of its Level</label>
 ${newSpeciesField(species)}
 ${windowFooter('data-capture-back',`ADD TO THE ${where}`)}</form>`;
}
// One Ability for each slot of its Level: the second can be Advanced, the third High (Core p. 200).
function caughtAbilityFields(species,level,text){
 const tiers=Object.keys(pokemonEngine.ABILITY_TIERS),options=pokemonEngine.abilityOptions(species.abilities);
 const slots=tiers.slice(0,pokemonEngine.abilitySlots(level));
 return slots.map((tier,index)=>{
  const label=slots.length>1?`ABILITY ${index+1} · ${index?'UP TO ':''}${tier.toUpperCase()}`:'ABILITY';
  const open=options.filter(option=>tiers.indexOf(option.tier)<=index).map(abilityOption);
  return traitField(`caught-ability-${index}`,`ability${index}`,label,open,'ROLL',{text});
 }).join('');
}
function renderCaptureDialog(){
 $('captureTitle').textContent=capture.caught?`Captured: ${captureTarget(capture.values).species.name}`:'Capture';
 $('captureContent').innerHTML=capture.caught?caughtMarkup(capture.values):captureMarkup(capture.values);
 if(!capture.caught)refreshCapture();
}
// A new encounter starts with a Ball of the bag and the first Pokémon of the party.
function newCapture(){
 const ball=captureBalls().find(item=>ownedCount(item)>0)?.id||NEW_CAPTURE.ball;
 Object.assign(capture,{caught:false,missed:false,throwNote:'',values:{...NEW_CAPTURE,ball,active:state.pokemonParty[0]||''}});
}
// The encounter goes on until NEW TARGET or a capture, even when the window is closed.
function openCaptureDialog(){
 if(!capture.values)newCapture();
 capture.caught=false;
 renderCaptureDialog();
 captureDialog.showModal();
}
// The Ball just thrown leaves the bag.
function spendBall({ball,spend}){
 const item=captureBalls().find(({id})=>id===ball);
 const owned=spend&&state.equipmentInventory.find(({name,quantity})=>Number(quantity)>0&&bookItem(name)?.item===item);
 if(!owned)return;
 owned.quantity--;
 renderInventory();
 save();
}
// A Ball that hit leaves its mark, such as the Injuries of a Devil Case, whether it captures the Pokémon or not.
function nextThrow(){
 const {values}=capture,{throwing}=captureFacts(values);
 spendBall(values);
 if(capture.missed)throwing.injuries=0;
 const injuries=String(Math.min(pokemonEngine.MAX_INJURIES,(Number(values.injuries)||0)+throwing.injuries));
 Object.assign(values,{injuries,roll:'',critical:false,stacks:'0',spend:true});
 Object.assign(capture,{missed:false,throwNote:''});
 renderCaptureDialog();
}
// Adds the Pokémon captured. abilities: the value of each slot, "id|choice".
function catchPokemon(values,{abilities,moves,...traits}){
 const {species,level}=captureTarget(values),options=pokemonEngine.abilityOptions(species.abilities);
 const known=[...new Set(abilities)].map(value=>options.find(({id,choice})=>`${id}|${choice}`===value)).filter(Boolean);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{
  ...traits,speciesId:species.id,speciesName:species.name,shiny:values.shiny,
  experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),
  abilities:known.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name}))
 }));
 const pokemon=state.pokemon.at(-1);
 selectedPokemonId=pokemon.id;
 if(moves)learnLatestMoves(pokemon);
 spendBall(values);
 capture.values=null;
 capture.caught=false;
 renderPokemonParty();refreshPrerequisiteViews();save();
}

// ---------- Listeners

function captureField(name){return captureDialog.querySelector(`[name=${name}]`);}
// The Accuracy Roll. A Ball that misses usually lands without breaking (Core p. 214).
function throwCaptureBall(){
 const roll=pokemonEngine.rollDie(20),bonus=captureFacts(capture.values).accuracy,{total,critical,evasion}=captureEngine.throwBall(roll,bonus);
 capture.missed=evasion===null;
 captureField('critical').checked=critical;
 captureField('spend').checked=!capture.missed;
 readCapture();
 const outcome=critical?'a Natural 20 always hits.':capture.missed?'it misses. The Ball usually lands without breaking.'
  :`it hits if the Evasion of the target is ${evasion} or less.`;
 capture.throwNote=`Rolled ${roll}${bonus?`${modifierText(bonus)} = ${total}`:''}: ${outcome}`;
 refreshCapture();
}
function setCaptureRoll(value){
 captureField('roll').value=value;
 readCapture();
 refreshCapture();
}
// caught: whether the window shows the Pokémon just captured. focus: the field that takes the focus.
function showCaptureStep(caught,focus){
 capture.caught=caught;
 renderCaptureDialog();
 captureDialog.scrollTop=0;
 captureField(focus).focus({preventScroll:true});
}
function clickCaptureButton(dataset,button){
 if('captureThrow' in dataset)throwCaptureBall();
 else if('captureRoll' in dataset)setCaptureRoll(pokemonEngine.rollDie(100));
 else if('captureSwap' in dataset){
  setCaptureRoll(captureEngine.swapDigits(captureFacts(capture.values).roll));
  captureField('roll').focus({preventScroll:true});
 }else if('captureNext' in dataset){
  nextThrow();
  captureDialog.querySelector('[data-capture-throw]').focus();
 }else if('captureReset' in dataset){
  newCapture();
  showCaptureStep(false,'species');
 }else if('captureCaught' in dataset)showCaptureStep(true,'nickname');
 else if('captureBack' in dataset){
  capture.caught=false;
  renderCaptureDialog();
 }else if(dataset.rollTrait)rollTrait(button.form,dataset.rollTrait,captureTarget(capture.values).species);
}
// Only one question of a group can be ticked. A species of the Pokédex says whether it is Legendary.
function typeCaptureField(target){
 if(target.name==='asked'&&target.checked&&target.dataset.group){
  captureDialog.querySelectorAll('[name=asked]').forEach(other=>{if(other!==target&&other.dataset.group===target.dataset.group)other.checked=false;});
 }
 if(target.name==='species')target.form.elements.legendary.checked=Boolean(findSpecies(target.value)?.legendary);
 readCapture();
 refreshCapture();
}
function addCaughtPokemon(form){
 const data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 const traits=Object.fromEntries(['nickname','nature','gender','loyalty','injuries','damage'].map(name=>[name,value(name)]));
 catchPokemon(capture.values,{...traits,abilities:['ability0','ability1','ability2'].map(value),moves:data.has('moves')});
 if(data.has('newSpecies'))gainTrainerExperience(1);
 captureDialog.close();
}
captureDialog.addEventListener('input',({target})=>{
 if(!capture.caught&&target.closest('[data-capture]'))typeCaptureField(target);
});
captureDialog.addEventListener('click',event=>{
 const button=event.target.closest('button'),{dataset={}}=button||{};
 if(event.target===captureDialog||'closeCapture' in dataset)captureDialog.close();
 else clickCaptureButton(dataset,button);
});
captureDialog.addEventListener('submit',event=>{
 event.preventDefault();
 if('caught' in event.target.dataset)addCaughtPokemon(event.target);
});
