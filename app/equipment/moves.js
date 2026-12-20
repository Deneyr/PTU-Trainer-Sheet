// The Moves and Abilities of the Trainer, with the attacks of the equipped Weapons.
// Moves granted by the equipped Weapons at the current Ranks, with the figures the Weapon gives them (Core p. 287).
function weaponMoves(){
 const engine=window.PTUEquipmentEngine;
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,slotId})=>engine.weaponMoveIds(card.weapon,slotId,rank,catalogFor('moves')).map(({id,rank:needed})=>({card,slotId,needed,move:listElement('move',{id})})).filter(entry=>entry.move).map(entry=>({...entry,attack:{...entry.move,...engine.weaponAttack(entry.move,card.weapon,slotId)}})));
}
function weaponCards(button){
 const engine=window.PTUEquipmentEngine,moves=weaponMoves();
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,slotId})=>{
  const {weapon,name}=card,offHand=slotId==='offHand'&&!engine.isTwoHanded(card),note=offHand?' · Off-Hand: −2 to Accuracy Rolls':'';
  const struggle={type:weapon.arcane?'':'Normal',damageClass:weapon.arcane?'Special':'Physical',...engine.struggleAttack(rank(engine.weaponRanks(weapon).skill),weapon,slotId)};
  return [['<strong>Struggle Attack</strong>',struggle,name],...moves.filter(entry=>entry.card===card).map(({move,attack,needed})=>[`<strong>${button(move)}</strong>`,weapon.arcane?{...attack,type:''}:attack,`${name} · ${needed}`])].map(([title,attack,source])=>`<article class="trainer-move-card is-learned">${title}<p>${esc(moveLine(attack))}</p><small>${esc(source+note)}</small></article>`);
 });
}
// Moves learned from Features and Edges first, then the attacks of the equipped Weapons, then the ones entered by hand, which the catalogue completes when it knows them.
function renderTrainerMoves(){
 const button=move=>`<button type="button" class="feature-rules-link" data-move-rules="${esc(move.id)}" aria-label="Read the rules of ${esc(move.name)}">${esc(move.name)}</button>`;
 const learned=[...trainerMoves()].map(([move,sources])=>`<article class="trainer-move-card is-learned"><strong>${button(move)}</strong><p>${esc(moveLine(move))}</p><small>${esc(sources.join(', '))}</small></article>`);
 const written=state.trainerMoves.map((move,index)=>{const known=listElement('move',{name:move.name});return `<article class="trainer-move-card">
  <div class="trainer-move-heading"><span class="trainer-move-marker" aria-hidden="true">▸</span><label><span class="visually-hidden">Move or technique name</span><input type="text" list="moveNames" autocomplete="off" value="${esc(move.name)}" placeholder="Move or technique name" data-trainer-move-name="${index}" aria-label="Move or technique name"></label><button type="button" class="inventory-remove" data-remove-trainer-move="${index}" aria-label="Remove move">×</button></div>
  ${known?`<p>${esc(moveLine(known))} · <button type="button" class="feature-rules-link" data-move-rules="${esc(known.id)}" aria-label="Read the rules of ${esc(known.name)}">Full rules</button></p>`:''}
  <label class="trainer-move-details"><span class="visually-hidden">Move details</span><textarea rows="2" placeholder="Type, action, range, effect…" data-trainer-move-details="${index}" aria-label="Move details">${esc(move.details)}</textarea></label>
 </article>`;});
 $('trainerMoveList').innerHTML=[...learned,...weaponCards(button),...written].join('')||'<p class="equipment-empty-state">Moves learned from Features and Edges appear here, with the attacks of your equipped Weapons. Add any other one to keep it at hand.</p>';
 if(!$('moveNames').options.length)$('moveNames').innerHTML=catalogFor('moves').filter(move=>!move.placeholder).map(move=>`<option value="${esc(move.name)}"></option>`).join('');
 const {learned:own,written:other}=knownMoves();$('knownMoveNames').innerHTML=[...own,...other].map(move=>`<option value="${esc(move.name)}"></option>`).join('');
}
// Abilities given by the Features and Edges, with the text to use them. The name opens the full rules.
function renderTrainerAbilities(){
 const abilities=[...trainerAbilities()];
 $('trainerAbilityCount').textContent=abilities.length?`${abilities.length} ${abilities.length===1?'ABILITY':'ABILITIES'}`:'';
 $('trainerAbilityList').innerHTML=abilities.map(([ability,sources])=>`<article class="trainer-move-card is-learned"><strong><button type="button" class="feature-rules-link" data-ability-rules="${esc(ability.id)}" aria-label="Read the rules of ${esc(ability.name)}">${esc(ability.name)}</button></strong>${[ability.activation,ability.trigger&&`Trigger: ${ability.trigger}`,ability.target&&`Target: ${ability.target}`].filter(Boolean).map(text=>`<p>${esc(text)}</p>`).join('')}<p class="trainer-ability-effect">${esc(rulesText(ability))}</p><small>${esc(sources.join(', '))}</small></article>`).join('')||'<p class="equipment-empty-state">Abilities given by your Features and Edges appear here.</p>';
}

function addTrainerMove(){
 state.trainerMoves.push({name:'',details:''});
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
onAction('change',{trainerMoveName:()=>refreshPrerequisiteViews()});
