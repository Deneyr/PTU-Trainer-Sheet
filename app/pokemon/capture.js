// Captures (Core p. 214). `values` is what the window says of the wild Pokémon, the Ball and the rolls; it isn't saved. `caught` is true while
// the player completes the Pokémon just captured, and `missed` after an Accuracy Roll that fails. What changes a capture is data (`capture` on an item, an Edge or a Feature).
const captureDialog=$('captureDialog'),captureEngine=window.PTUCaptureEngine;
const NEW_CAPTURE={species:'',level:'5',gender:'',hitPoints:'above',shiny:false,legendary:false,conditions:[],injuries:'0',adjustment:'0',ball:'basic-ball',active:'',rounds:'0',asked:[],stacks:'0',accuracy:'0',other:'0',critical:false,roll:'',spend:true};
const capture={values:null,caught:false,missed:false,throwNote:''};
function captureBalls(){return catalogFor('items').filter(item=>item.modifier!==undefined);}
// What the Trainer has that changes a capture, except the Balls: [{element, variant}]. Those that ask for a higher Skill Rank are left out.
function captureElements(){
 const items=[...state.equipmentInventory.filter(({quantity})=>Number(quantity)>0).map(({name})=>bookItem(name)).map(found=>({element:found?.item,variant:found?.variant?.name})),...state.equipmentCards.map(card=>({element:gearItem(card),variant:card.itemVariant}))];
 const all=[...ownedWith('capture').map(element=>({element})),...items.filter(({element})=>element?.capture&&element.modifier===undefined)],enough=({skill}={})=>!skill||rank(skill.name)>=RANKS.indexOf(skill.rank)+1;
 const same=(a,b)=>a.element===b.element&&(a.element.capture.when?.typeOfVariant?a.variant===b.variant:true);
 return all.filter((entry,index)=>enough(entry.element.capture)&&all.findIndex(other=>same(other,entry))===index).map(({element,variant})=>({element,variant:element.capture.when?.typeOfVariant?variant:undefined}));
}
function evolutionsLeft(species){return Math.max(0,...nextEvolutions(species).map(({species:next})=>1+evolutionsLeft(next)));}
function speciesFamily(species){return [...new Set([species.species||species.name,...species.evolution.map(step=>step.species)])];}
function captureTarget({species:name,level,gender}){
 const species=findSpecies(name);if(!species)return null;
 const speeds=Object.entries(species.capabilities).filter(([id])=>listElement('capability',{id})?.group==='Movement').map(([,value])=>value);
 return {species,level:Math.max(1,Math.min(pokemonEngine.MAX_LEVEL,Math.floor(Number(level)||1))),types:species.types,gender:pokemonEngine.genders(species.genderRatio).length?gender:'Genderless',family:speciesFamily(species),
  stones:nextEvolutions(species).map(({step})=>step.item&&listElement('item',{id:step.item})?.group).filter(Boolean),weightClass:species.weightClass,movement:speeds.length?Math.max(...speeds):null,owned:ownsSpecies(species),evolutions:evolutionsLeft(species)};
}
// Everything the window shows, worked out from its values.
function captureFacts(values){
 const target=captureTarget(values),whole=name=>Math.trunc(Number(values[name])||0),ranks=effectRanks(),pokemon=pokemonById(values.active),view=pokemon&&pokemonView(pokemon);
 const active=view?.species&&{level:view.level,gender:pokemonEngine.genders(view.species.genderRatio).length?pokemon.gender:'Genderless',family:speciesFamily(view.species)},ball=captureBalls().find(({id})=>id===values.ball),others=captureElements();
 const throwing=captureEngine.modifiers({ball,others,asked:values.asked,rankOf:skill=>ranks[skill],rounds:Math.max(0,whole('rounds')),stacks:Math.max(0,whole('stacks')),critical:values.critical,other:whole('other'),target:target||{level:1,types:[],family:[],stones:[]},active:active||undefined});
 const hitPoints=throwing.hitPoints||values.hitPoints,rate=target&&captureEngine.captureRate({level:target.level,hitPoints,evolutions:target.evolutions,shiny:values.shiny,legendary:values.legendary,conditions:values.conditions,injuries:Math.max(0,whole('injuries')),adjustment:whole('adjustment')});
 const roll=Math.max(0,Math.min(100,whole('roll'))),blocked=values.hitPoints==='fainted'&&!throwing.fainted;
 return {target,ball,others,throwing,rate,roll,blocked,accuracy:throwing.accuracy+whole('accuracy'),range:Math.max(trainerCapabilities().throwing,throwing.range),
  chance:rate&&captureEngine.chance({level:state.level,modifier:throwing.total,rate:rate.rate}),result:rate&&roll&&!blocked?captureEngine.captureRoll({roll,level:state.level,modifier:throwing.total,rate:rate.rate}):null};
}
function ballOptions(chosen){
 const option=item=>{const count=ownedCount(item);return `<option value="${esc(item.id)}" ${item.id===chosen?'selected':''}>${esc(item.name)} (${esc(item.modifier)})${count?` × ${count}`:''}</option>`;},balls=captureBalls(),owned=balls.filter(item=>ownedCount(item)>0);
 return owned.length?`<optgroup label="In the bag">${owned.map(option).join('')}</optgroup><optgroup label="Others">${balls.filter(item=>!owned.includes(item)).map(option).join('')}</optgroup>`:balls.map(option).join('');
}
function captureMarkup(values){
 const number=(name,label,more='')=>`<label class="form-field"><span>${label}</span><input name="${name}" type="number" inputmode="numeric" value="${esc(values[name])}" ${more}></label>`,check=(name,label,kind='')=>`<label class="check-field ${kind}"><input name="${name}" type="checkbox" ${values[name]?'checked':''}> ${label}</label>`;
 const select=(name,label,options)=>`<label class="form-field"><span>${label}</span><select name="${name}">${options}</select></label>`,option=(value,label,chosen)=>`<option value="${esc(value)}" ${value===chosen?'selected':''}>${esc(label)}</option>`;
 const condition=name=>`<label class="inheritance-move"><input type="checkbox" name="conditions" value="${esc(name)}" ${values.conditions.includes(name)?'checked':''}> ${esc(name)}</label>`;
 return `<form class="capture-form" data-capture autocomplete="off">
 <section><h3>THE WILD POKÉMON ${ruleLink('capturing-pokemon')}</h3>
  <div class="capture-target"><span class="storage-mon-mark" id="captureArt"></span><label class="form-field"><span>SPECIES</span><input name="species" type="text" list="speciesNames" value="${esc(values.species)}" placeholder="Search a species…"></label>${number('level','LEVEL',`min="1" max="${pokemonEngine.MAX_LEVEL}"`)}</div>
  <div class="form-grid">${select('hitPoints','HIT POINTS',captureEngine.HIT_POINTS.map(({id,label})=>option(id,label,values.hitPoints)).join(''))}${select('gender','GENDER',['','Male','Female'].map(gender=>option(gender,gender||'Unknown',values.gender)).join(''))}${number('injuries','INJURIES','min="0" max="10"')}${number('adjustment','CAPTURE RATE · GAME MASTER','step="5"')}</div>
  <div class="capture-checks">${check('shiny','Shiny','is-shiny')}${check('legendary','Legendary')}</div>
  <div class="inheritance-moves" role="group" aria-label="Conditions">${captureEngine.CONDITIONS.flatMap(({names})=>names).map(condition).join('')}</div>
  <div class="capture-figures"><p>CAPTURE RATE <strong id="captureRate"></strong></p><ul id="captureRateLines"></ul></div>
 </section>
 <section><h3>THE POKÉ BALL</h3>
  <div class="form-grid">${select('ball','BALL',ballOptions(values.ball))}${select('active','YOUR ACTIVE POKÉMON',option('','None',values.active)+state.pokemonParty.map(id=>{const view=pokemonView(pokemonById(id));return option(id,`${view.pokemon.nickname||view.name} · Lv. ${view.level}`,values.active);}).join(''))}${number('rounds','ROUNDS SINCE THE ENCOUNTER BEGAN','min="0"')}${number('other','OTHER MODIFIER TO THE ROLL')}</div>
  <p class="training-note" id="captureBallNote"></p>
  <div class="capture-asks" id="captureAsks"></div>
  <div class="capture-figures"><p>CAPTURE ROLL <strong id="captureModifier"></strong></p><ul id="captureModifierLines"></ul></div>
 </section>
 <section><h3>THE THROW</h3>
  <p class="training-note" id="captureAim"></p>
  <div class="capture-rolls"><label class="form-field"><span>OTHER BONUS TO ACCURACY</span><span class="field-with-button"><input name="accuracy" type="number" inputmode="numeric" value="${esc(values.accuracy)}"><button type="button" class="pokemon-action" data-capture-throw>ROLL 1D20</button></span></label>
   <label class="form-field"><span>CAPTURE ROLL · 1D100</span><span class="field-with-button"><input name="roll" type="number" inputmode="numeric" min="1" max="100" value="${esc(values.roll)}" placeholder="Once it hits"><button type="button" class="pokemon-action" data-capture-roll>ROLL 1D100</button></span></label></div>
  <p class="training-note" id="captureThrowNote" role="status"></p>
  <div class="capture-checks">${check('critical','Natural 20 on the Accuracy Roll <small>−10</small>')}<label class="check-field" id="captureSpend"><input name="spend" type="checkbox" ${values.spend?'checked':''}> Take the Ball out of the bag</label></div>
  <p class="capture-result" id="captureResult" role="status"></p>
  <div class="training-actions"><button type="button" class="pokemon-action" data-capture-reset>NEW TARGET</button><button type="button" class="pokemon-action" data-capture-swap hidden></button><button type="button" class="pokemon-action" data-capture-next>NEXT THROW</button><button type="button" class="pokemon-action" data-capture-caught></button></div>
 </section></form>`;
}
function readCapture(){
 const form=captureDialog.querySelector('[data-capture]');if(!form)return;
 const data=new FormData(form),lists=['conditions','asked'],checks=['shiny','legendary','critical','spend'],values=Object.keys(NEW_CAPTURE).filter(name=>name in form.elements||lists.includes(name)).map(name=>[name,lists.includes(name)?data.getAll(name):checks.includes(name)?data.has(name):String(data.get(name)??'')]);
 Object.assign(capture.values,Object.fromEntries(values));
}
function captureLines(lines){return lines.map(({label,value})=>`<li><span>${esc(label)}</span> <b>${signed(value)}</b></li>`).join('');}
function signed(value){return value<0?`−${-value}`:`+${value}`;}
// The questions about the Ball and what the Trainer has. Only one of each group applies.
function captureAsks({ball,others,throwing},values){
 const asks=[ball,...others.map(({element})=>element)].filter(element=>element?.capture?.ask);
 return asks.map(({id,name,capture:{ask,group=''}})=>`<label class="check-field"><input type="checkbox" name="asked" value="${esc(id)}" data-group="${esc(group)}" ${values.asked.includes(id)?'checked':''}> ${esc(name)} <small>${esc(ask)}</small></label>`).join('')
  +(throwing.stacks?`<label class="form-field"><span>${esc(others.find(({element})=>element.capture.stacks).element.name)} · STACKS SPENT, UP TO ${throwing.stacks}</span><input name="stacks" type="number" inputmode="numeric" min="0" max="${throwing.stacks}" value="${esc(values.stacks)}"></label>`:'');
}
// Updates what depends on the fields without drawing them again, so that typing isn't interrupted.
function refreshCapture(){
 const {values}=capture,facts=captureFacts(values),{target,ball,throwing,rate,result,blocked}=facts,content=$('captureContent'),form=content.querySelector('[data-capture]'),set=(id,html)=>{if($(id).innerHTML!==html)$(id).innerHTML=html;};
 const questions=captureAsks(facts,values),key=[ball?.id,throwing.stacks].join();if($('captureAsks').dataset.key!==key){$('captureAsks').innerHTML=questions;$('captureAsks').dataset.key=key;}
 $('captureArt').className=`storage-mon-mark ${typeClass(target?.types[0])}`;set('captureArt',speciesArt(target?.species.id,target?.types[0],{shiny:values.shiny,small:true}));
 form.elements.gender.disabled=target?.gender==='Genderless';
 $('captureRate').textContent=rate?rate.rate:'—';set('captureRateLines',rate?captureLines(rate.lines):'<li><span>Choose its species</span></li>');
 const applies={true:'<span class="is-met">✓ It applies.</span>',false:'<span class="is-unmet">✗ It doesn’t apply.</span>',null:'<span class="is-review">? Something is missing to tell.</span>'}[throwing.ball];
 set('captureBallNote',ball?`${elementLink('item',ball.id)} ${esc(ball.effect||'')} ${target&&applies||''}`:'');
 $('captureModifier').textContent=`1d100 − ${state.level}${throwing.total?` ${throwing.total<0?'−':'+'} ${Math.abs(throwing.total)}`:''}`;set('captureModifierLines',captureLines([{label:'Trainer Level',value:-state.level},...throwing.lines]));
 set('captureAim',`Standard Action · AC ${captureEngine.ACCURACY_CHECK} · range ${facts.range} m${facts.accuracy?` · ${signed(facts.accuracy)} to Accuracy`:''}${facts.chance&&!blocked?` · <strong>${facts.chance}%</strong> to capture it once the Ball hits`:''}`);
 set('captureThrowNote',esc(capture.throwNote));
 const swapped=captureEngine.swapDigits(facts.roll),swap=content.querySelector('[data-capture-swap]');swap.hidden=!(throwing.swapDigits&&facts.roll&&swapped<facts.roll);swap.textContent=`SWITCH THE DIGITS: ${swapped}`;
 $('captureSpend').hidden=!ball||!ownedCount(ball);
 $('captureResult').className=`capture-result ${result?result.captured?'is-caught':'is-free':''}`;
 $('captureResult').textContent=blocked?'A Pokémon with 0 Hit Points or less can’t be captured.':!result?'':result.natural?'A natural 100: it is captured!':`${facts.roll} − ${state.level}${throwing.total?` ${throwing.total<0?'−':'+'} ${Math.abs(throwing.total)}`:''} = ${result.total}, for a rate of ${rate.rate}: ${result.captured?'it is captured!':'it breaks free.'}`;
 const caught=content.querySelector('[data-capture-caught]');caught.disabled=!target;caught.textContent=result?.captured?'ADD THE POKÉMON…':'CAUGHT ANYWAY…';caught.classList.toggle('is-primary',Boolean(result?.captured));
}
// What is left to say about a Pokémon just captured. The Game Master decides most of it.
function caughtMarkup(values){
 const {target:{species,level},throwing}=captureFacts(values),genders=pokemonEngine.genders(species.genderRatio),tiers=Object.keys(pokemonEngine.ABILITY_TIERS),options=pokemonEngine.abilityOptions(species.abilities),slots=tiers.slice(0,pokemonEngine.abilitySlots(level)),text='The Game Master decides, or roll.';
 const loyalty=Math.min(pokemonEngine.LOYALTY.max,pokemonEngine.LOYALTY.start+throwing.loyalty),ball=captureBalls().find(({id})=>id===values.ball),injuries=Math.min(pokemonEngine.MAX_INJURIES,Math.max(0,Number(values.injuries)||0)+throwing.injuries);
 return `<form class="growth-form" data-caught>
 <div class="capture-target"><span class="storage-mon-mark ${typeClass(species.types[0])}">${speciesArt(species.id,species.types[0],{shiny:values.shiny,small:true})}</span><p><strong>${elementLink('species',species.id)}</strong> Level ${level} ${species.types.map(pokemonTypeTag).join(' ')}</p></div>
 <div class="form-grid">
  <label class="form-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  ${traitField('caught-nature','nature','NATURE',natureOptions(),'ROLL 2D6',{text})}
  ${slots.map((tier,index)=>traitField(`caught-ability-${index}`,`ability${index}`,slots.length>1?`ABILITY ${index+1} · ${index?'UP TO ':''}${tier.toUpperCase()}`:'ABILITY',options.filter(option=>tiers.indexOf(option.tier)<=index).map(abilityOption),'ROLL',{text})).join('')}
  ${traitField('caught-gender','gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100',{text,none:species.genderRatio,value:values.gender})}
  <label class="form-field"><span>LOYALTY · 0 TO 6</span><input name="loyalty" type="number" inputmode="numeric" min="0" max="${pokemonEngine.LOYALTY.max}" value="${loyalty}"><small>Most caught Pokémon begin at ${pokemonEngine.LOYALTY.start} (Core p. 211)${throwing.loyalty?`, and +${throwing.loyalty} with this Ball`:''}.</small></label>
  <label class="form-field"><span>INJURIES</span><input name="injuries" type="number" inputmode="numeric" min="0" max="${pokemonEngine.MAX_INJURIES}" value="${injuries}"></label>
  <label class="form-field"><span>HIT POINTS LOST</span><input name="damage" type="number" inputmode="numeric" min="0" value="0"><small>${throwing.heals?'This Ball heals it to its maximum.':'The damage it took in the encounter.'}</small></label>
 </div>
 ${ball?.effect?`<p class="training-note">${esc(ball.name)}: ${esc(ball.effect)}</p>`:''}
 <label class="check-field"><input name="moves" type="checkbox" checked> Learn the latest Moves of its Level</label>
 ${newSpeciesField(species)}
 <footer class="window-actions"><button type="button" data-capture-back>BACK</button><button type="submit" class="is-primary">ADD TO THE ${state.pokemonParty.length<pokemonEngine.PARTY_LIMIT?'PARTY':'STORAGE'}</button></footer></form>`;
}
function renderCaptureDialog(){
 $('captureTitle').textContent=capture.caught?`Captured: ${captureTarget(capture.values).species.name}`:'Capture';
 $('captureContent').innerHTML=capture.caught?caughtMarkup(capture.values):captureMarkup(capture.values);if(!capture.caught)refreshCapture();
}
function newCapture(){Object.assign(capture,{caught:false,missed:false,throwNote:'',values:{...NEW_CAPTURE,ball:captureBalls().find(item=>ownedCount(item)>0)?.id||NEW_CAPTURE.ball,active:state.pokemonParty[0]||''}});}
// The encounter goes on until NEW TARGET or a capture, even when the window is closed.
function openCaptureDialog(){if(!capture.values)newCapture();capture.caught=false;renderCaptureDialog();captureDialog.showModal();}
// The Ball just thrown leaves the bag.
function spendBall({ball,spend}){
 const item=captureBalls().find(({id})=>id===ball),owned=spend&&state.equipmentInventory.find(({name,quantity})=>Number(quantity)>0&&bookItem(name)?.item===item);
 if(owned){owned.quantity--;renderInventory();save();}
}
// A Ball that hit leaves its mark, such as the Injuries of a Devil Case, whether it captures the Pokémon or not.
function nextThrow(){
 const {values}=capture,{throwing}=captureFacts(values);spendBall(values);if(capture.missed)throwing.injuries=0;
 Object.assign(values,{injuries:String(Math.min(pokemonEngine.MAX_INJURIES,(Number(values.injuries)||0)+throwing.injuries)),roll:'',critical:false,stacks:'0',spend:true});Object.assign(capture,{missed:false,throwNote:''});renderCaptureDialog();
}
// Adds the Pokémon captured. abilities: the value of each slot, "id|choice".
function catchPokemon(values,{abilities,moves,...traits}){
 const {species,level}=captureTarget(values),options=pokemonEngine.abilityOptions(species.abilities),known=[...new Set(abilities)].map(value=>options.find(({id,choice})=>`${id}|${choice}`===value)).filter(Boolean);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{...traits,speciesId:species.id,speciesName:species.name,shiny:values.shiny,experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),abilities:known.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name}))}));
 const pokemon=state.pokemon.at(-1);selectedPokemonId=pokemon.id;if(moves)learnLatestMoves(pokemon);
 spendBall(values);capture.values=null;capture.caught=false;renderPokemonParty();refreshPrerequisiteViews();save();
}
captureDialog.addEventListener('input',({target})=>{
 if(capture.caught||!target.closest('[data-capture]'))return;
 if(target.name==='asked'&&target.checked&&target.dataset.group)captureDialog.querySelectorAll('[name=asked]').forEach(other=>{if(other!==target&&other.dataset.group===target.dataset.group)other.checked=false;});
 if(target.name==='species')target.form.elements.legendary.checked=Boolean(findSpecies(target.value)?.legendary);
 readCapture();refreshCapture();
});
captureDialog.addEventListener('click',event=>{
 const button=event.target.closest('button'),{dataset={}}=button||{},field=name=>captureDialog.querySelector(`[name=${name}]`);
 if(event.target===captureDialog||'closeCapture' in dataset)captureDialog.close();
 else if('captureThrow' in dataset){
  const roll=pokemonEngine.rollDie(20),bonus=captureFacts(capture.values).accuracy,{total,critical,evasion}=captureEngine.throwBall(roll,bonus);
  // A Ball that misses usually lands without breaking (Core p. 214).
  capture.missed=evasion===null;field('critical').checked=critical;field('spend').checked=!capture.missed;readCapture();
  capture.throwNote=`Rolled ${roll}${bonus?` ${bonus<0?'−':'+'} ${Math.abs(bonus)} = ${total}`:''}: ${critical?'a Natural 20 always hits.':capture.missed?'it misses. The Ball usually lands without breaking.':`it hits if the Evasion of the target is ${evasion} or less.`}`;refreshCapture();
 }
 else if('captureRoll' in dataset){field('roll').value=pokemonEngine.rollDie(100);readCapture();refreshCapture();}
 else if('captureSwap' in dataset){field('roll').value=captureEngine.swapDigits(captureFacts(capture.values).roll);readCapture();refreshCapture();field('roll').focus({preventScroll:true});}
 else if('captureNext' in dataset){nextThrow();captureDialog.querySelector('[data-capture-throw]').focus();}
 else if('captureReset' in dataset){newCapture();renderCaptureDialog();captureDialog.scrollTop=0;field('species').focus({preventScroll:true});}
 else if('captureCaught' in dataset){capture.caught=true;renderCaptureDialog();captureDialog.scrollTop=0;field('nickname').focus({preventScroll:true});}
 else if('captureBack' in dataset){capture.caught=false;renderCaptureDialog();}
 else if(dataset.rollTrait)rollTrait(button.form,dataset.rollTrait,captureTarget(capture.values).species);
});
captureDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target;
 if(!('caught' in form.dataset))return;
 const data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 catchPokemon(capture.values,{...Object.fromEntries(['nickname','nature','gender','loyalty','injuries','damage'].map(name=>[name,value(name)])),abilities:['ability0','ability1','ability2'].map(value),moves:data.has('moves')});
 if(data.has('newSpecies'))gainTrainerExperience(1);
 captureDialog.close();
});
