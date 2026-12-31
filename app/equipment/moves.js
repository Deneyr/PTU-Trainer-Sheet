// The Moves and Abilities of the Trainer, with the attacks of the equipped Weapons.

// The Moves entered by hand, as an older or edited save may hold them. learned: the player says that the Trainer knows it for good.
function normalizeTrainerMoves(){
 const moves=Array.isArray(state.trainerMoves)?state.trainerMoves:[];
 state.trainerMoves=moves.filter(move=>move&&typeof move==='object')
  .map(({name,details,learned})=>({name:String(name||''),details:String(details||''),learned:learned===true}));
}
// Moves granted by the equipped Weapons at the current Ranks, with the figures the Weapon gives them (Core p. 287).
function weaponMoves(){
 const engine=window.PTUEquipmentEngine;
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,category})=>
  engine.weaponMoveIds(card.weapon,category,rank,catalogFor('moves'))
   .map(({id,rank:needed})=>({card,needed,move:listElement('move',{id})}))
   .filter(entry=>entry.move)
   .map(entry=>({...entry,attack:{...entry.move,...engine.weaponAttack(entry.move,card.weapon,category)}})));
}
/* The attacks of each equipped Weapon: its Struggle Attack, then its Moves: [{title, move, attack, source}]. attack: with the figures of the
 * Weapon. */
function weaponAttacks(){
 const engine=window.PTUEquipmentEngine,moves=weaponMoves();
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,category})=>{
  const {weapon,name}=card,offHand=category==='offHand'&&!engine.isTwoHanded(card),note=offHand?' · Off-Hand: −2 to Accuracy Rolls':'';
  const struggle={
   type:weapon.arcane?'':'Normal',damageClass:weapon.arcane?'Special':'Physical',
   ...engine.struggleAttack(wornRank(engine.weaponRanks(weapon).skill),weapon,category)
  };
  // An Arcane Weapon gives its own Type to its attacks (GoT p. 44).
  const ownMoves=moves.filter(entry=>entry.card===card).map(({move,attack,needed})=>
   ({title:move.name,move,attack:weapon.arcane?{...attack,type:''}:attack,source:`${name} · ${needed}${note}`}));
  return [{title:'Struggle Attack',attack:struggle,source:name+note},...ownMoves];
 });
}
// button: the link to the rules of a Move.
function weaponCards(button){
 return weaponAttacks().map(({title,move,attack,source})=>moveCard(attack,{name:move?button(move):title,origin:source}));
}
function moveRulesButton(move,label=move.name){
 return `<button type="button" class="feature-rules-link" data-move-rules="${esc(move.id)}"
  aria-label="Read the rules of ${esc(move.name)}">${esc(label)}</button>`;
}
// Moves learned from Features, Edges and gear first, then the attacks of the equipped Weapons, then the ones entered by hand, which the
// catalogue completes when it knows them.
function renderTrainerMoves(){
 const stab=trainerStab(),byWeapon=movesTaughtByWeapon();
 const learned=[...trainerMoves()].map(([move,sources])=>
  moveCard(byWeapon.has(move)?move:withStab(move,[],stab),{name:moveRulesButton(move),origin:sources.join(', ')}));
 const written=state.trainerMoves.map((move,index)=>writtenMoveCard(move,index,stab));
 const empty='Moves given by your Features, Edges and gear appear here, with the attacks of your Weapons. Add any other one to keep it at hand.';
 $('trainerMoveList').innerHTML=[...learned,...weaponCards(move=>moveRulesButton(move)),...written].join('')
  ||`<p class="equipment-empty-state">${empty}</p>`;
 if(!$('moveNames').options.length)$('moveNames').innerHTML=nameOptions(catalogFor('moves').filter(move=>!move.placeholder));
 $('knownMoveNames').innerHTML=nameOptions(knownMoves());
}
/* A Move entered by hand: its name and its notes are fields, and the player says whether it is known for good. The catalogue gives the
 * rest when it knows the name; the icon is otherwise that of a written one. */
function writtenMoveCard(move,index,stab){
 const known=listElement('move',{name:move.name});
 return moveCard(known?withStab(known,[],stab):{},{
  ...(!known&&{badge:drawnBadge('written')}),origin:'Entered by hand',link:known?moveRulesButton(known,'Full rules'):'',
  name:`<input type="text" list="moveNames" autocomplete="off" value="${esc(move.name)}" placeholder="Move or technique name" `
   +`data-trainer-move-name="${index}" aria-label="Move or technique name">`,
  body:`<textarea rows="2" placeholder="Type, action, range, effect…" `
   +`data-trainer-move-details="${index}" aria-label="Move details">${esc(move.details)}</textarea>`
   +`<label class="check-field"><input type="checkbox" data-trainer-move-learned="${index}" ${move.learned?'checked':''}> LEARNED FOR GOOD`
   +`<small>${move.learned?'It counts for prerequisites.':'Tick it to count this Move for prerequisites.'}</small></label>`,
  action:`<button type="button" class="card-remove" data-remove-trainer-move="${index}" aria-label="Remove move">×</button>`
 });
}
// Abilities given by the Features, Edges and gear, with the text to use them. The name opens the full rules.
function renderTrainerAbilities(){
 const abilities=[...trainerAbilities()];
 $('trainerAbilityCount').textContent=abilities.length?`${abilities.length} ${abilities.length===1?'ABILITY':'ABILITIES'}`:'';
 $('trainerAbilityList').innerHTML=abilities.map(trainerAbilityCard).join('')
  ||'<p class="equipment-empty-state">Abilities given by your Features, Edges and gear appear here.</p>';
}
function trainerAbilityCard([ability,sources]){
 const name=`<button type="button" class="feature-rules-link" data-ability-rules="${esc(ability.id)}" `
  +`aria-label="Read the rules of ${esc(ability.name)}">${esc(ability.name)}</button>`;
 return abilityCard(ability,{name,origin:sources.join(', ')});
}

function addTrainerMove(){
 state.trainerMoves.push({name:'',details:'',learned:false});
 renderEquipment();save();
 document.querySelector(`[data-trainer-move-name="${state.trainerMoves.length-1}"]`)?.focus();
}
onAction('click',{
 addTrainerMove,
 removeTrainerMove:index=>{state.trainerMoves.splice(Number(index),1);refreshPrerequisiteViews();save();}
});
onAction('input',{
 trainerMoveName:(index,{value})=>{state.trainerMoves[index].name=value;save();},
 trainerMoveDetails:(index,{value})=>{state.trainerMoves[index].details=value;save();}
});
function setMoveLearned(index,{checked}){
 state.trainerMoves[index].learned=checked;
 refreshPrerequisiteViews();save();
 document.querySelector(`[data-trainer-move-learned="${index}"]`)?.focus();
}
onAction('change',{trainerMoveName:()=>refreshPrerequisiteViews(),trainerMoveLearned:setMoveLearned});
