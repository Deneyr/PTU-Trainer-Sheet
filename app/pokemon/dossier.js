// The dossier of the selected Pokémon on the Pokémons & Party tab, and its panels of Moves, Abilities and Skills.

// ---------- The profile

function dossierMarkup(view,learning){
 const {pokemon,species,name,types,stats}=view,lasting=lastingView(view);
 // Problems are judged without the form of the Scene: it breaks no lasting rule.
 const problems=pokemonProblems(lasting,lasting===view?learning:pokemonLearning(lasting));
 const notes=problems.map(text=>`<div class="validation-item">${esc(text)}</div>`).join('');
 const radar=radarMarkup(STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:stats[stat].total})),`Stats of ${name}`);
 const written=pokemon.notes?`<div class="pokemon-derived"><h4>NOTES</h4><p class="pokemon-notes">${esc(pokemon.notes)}</p></div>`:'';
 return `${panelScenery(types)}<div class="pokemon-profile ${typeClass(types[0])}">
 ${profileArtMarkup(view)}
 <div class="pokemon-profile-info">
  ${profileHeadMarkup(view)}
  ${profileFactsMarkup(view)}
  ${sceneFormMarkup(view)}${shiftMarkup(view)}
  ${pokemonVitalsMarkup(view)}${pokemonLevelUpButton(view,learning)}
 </div>
 <div class="pokemon-stat-visual">${radar}</div>
 ${statBarsMarkup(view)}
 </div>
 <div class="validation">${notes}</div>
 ${species?derivedMarkup(view,learning):''}
 ${species?.variantOf?variantMarkup(species):''}
 ${written}`;
}
// The width of a bar, as a percentage kept between 0 and 100.
function barPercent(ratio){return `${Math.max(0,Math.min(100,ratio*100)).toFixed(1)}%`;}
// ▲ or ▼ beside a value that something raised or lowered. cause ends the label, such as ' by its Nature'.
function changeMark(change,cause=''){
 const raised=change>0;
 return `<i class="nature-mark ${raised?'is-up':'is-down'}" role="img" aria-label="${raised?'Raised':'Lowered'}${cause}">${raised?'▲':'▼'}</i>`;
}
function profileArtMarkup(view){
 const {pokemon,name,types}=view,label=`${esc(name)}, ${esc(types.join(' and '))} Type`;
 const second=types[1]?`<span class="pokemon-art-second ${typeClass(types[1])}">${typeIcon(types[1])}</span>`:'';
 const shiny=pokemon.shiny?'<span class="pokemon-art-shiny">✦ SHINY</span>':'';
 const picture=`${typeScenery(types)}${pokemonArt(view)}${second}${shiny}`;
 return `<div class="pokemon-art" role="img" aria-label="${label}">${picture}<small>${esc(name)}</small></div>`;
}
function profileHeadMarkup(view){
 const {pokemon,name,species,level}=view,size=species?dotted(species.size,species.height,species.weight):'';
 const title=`<h3>${esc(name)}${genderMark(pokemon)} ${formMark(view)}</h3>`;
 const subtitle=`<strong class="pokemon-profile-subtitle">${pokemon.nickname?`(${esc(pokemon.nickname)}) · `:''}LV. ${level}</strong>`;
 const sizeLine=size?`<span class="pokemon-species-line">${esc(size)}</span>`:'';
 return `<div class="pokemon-profile-head"><div>${title}${subtitle}${sizeLine}</div>
  ${pokemonActionsMarkup(view)}</div>`;
}
// EXP & EVOLUTION stands out when the Pokémon can evolve now. A full party takes no other Pokémon.
function pokemonActionsMarkup({pokemon,species,level,effects}){
 const inParty=state.pokemonParty.includes(pokemon.id),blocked=!inParty&&state.pokemonParty.length>=pokemonEngine.PARTY_LIMIT;
 const canEvolve=!effects.stopsEvolution&&nextEvolutions(species).some(({step})=>step.minLevel<=level&&!step.condition);
 const entry=species?'<button type="button" class="pokemon-action" data-pokemon-entry>ENTRY</button>':'';
 const edit='<button type="button" class="pokemon-action" data-edit-pokemon data-focus-key="edit">EDIT</button>';
 const grow=`<button type="button" class="pokemon-action ${canEvolve?'is-primary':''}" data-grow data-focus-key="grow">EXP & EVOLUTION</button>`;
 const place=inParty?'TO STORAGE':'TO PARTY';
 const store=`<button type="button" class="pokemon-action" data-store-pokemon data-focus-key="store" ${blocked?'disabled':''}>${place}</button>`;
 const release='<button type="button" class="pokemon-action is-danger" data-release-pokemon>RELEASE</button>';
 return `<div class="pokemon-actions">${entry}${edit}${grow}${store}${release}</div>`;
}
function profileFactsMarkup({pokemon,types,nature,abilities}){
 const fact=(label,html)=>`<span>${label}: ${html}</span>`,flavors=pokemonEngine.flavors(nature);
 const held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem);
 const heldItem=held?`<button type="button" class="feature-rules-link" data-item-rules="${esc(pokemon.heldItem)}">${esc(pokemon.heldItem)}</button>`
  :`<strong>${esc(pokemon.heldItem||'None')}</strong>`;
 const abilityLinks=abilities.map(ability=>learnedLink('ability',ability)).join(', ');
 const facts=[
  fact('Type',types.map(pokemonTypeTag).join(' ')||'—'),
  fact(abilities.length>1?'Abilities':'Ability',`<strong>${abilityLinks||'—'}</strong>`),
  fact('Nature',`<strong>${nature?esc(natureLabel(nature)):'—'}</strong>`),
  flavors?fact('Flavor',`<strong>likes ${flavors.likes}, dislikes ${flavors.dislikes}</strong>`):'',
  fact('Held Item',heldItem)
 ];
 return `<div class="pokemon-profile-facts">${facts.join('')}</div>`;
}
// Hit Points and Experience are typed in; Injuries and Loyalty have counters.
function pokemonVitalsMarkup({pokemon,progress,hp,maxHp,hpLimit}){
 const vital=(kind,label,value,track)=>`<label class="pokemon-vital is-${kind}"><span>${label} <span class="vital-value">${value}</span></span>`
  +`<span class="pokemon-vital-track" aria-hidden="true">${track}</span></label>`;
 const hpField='<input type="number" inputmode="numeric" data-pokemon-value="hp" data-focus-key="hp" '
  +`value="${hp}" max="${hpLimit}" aria-label="Current Hit Points">`;
 const hpTrack=`<i style="width:${barPercent(hp/maxHp)}"></i><i class="is-injury" style="width:${barPercent(1-hpLimit/maxHp)}"></i>`;
 const injured=hpLimit<maxHp?` <small>of ${maxHp}</small>`:'';
 const experienceField='<input type="number" inputmode="numeric" min="0" data-pokemon-value="experience" data-focus-key="experience" '
  +`value="${pokemon.experience}" aria-label="Total Experience">`;
 const next=progress.next===null?' MAX':` / ${progress.next}`;
 const counters=pokemonCounterMarkup('injuries','Injuries',pokemon.injuries,pokemonEngine.MAX_INJURIES)
  +pokemonCounterMarkup('loyalty','Loyalty',pokemon.loyalty,pokemonEngine.LOYALTY.max);
 return `<div class="pokemon-vitals">
   ${vital('hp','HP',`${hpField} / ${hpLimit}${injured}`,hpTrack)}
   ${vital('experience','EXP',experienceField+next,`<i style="width:${barPercent(progress.ratio)}"></i>`)}
   ${counters}
  </div>`;
}
// A value kept between two limits, with its marks and its buttons.
function pokemonCounterMarkup(key,label,value,max){
 const step=(delta,text)=>`<button type="button" data-pokemon-counter="${key}" data-delta="${delta}" data-focus-key="${key}${delta}" `
  +`aria-label="${text} ${label}" ${value+delta<0||value+delta>max?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 const pips=Array.from({length:max},(_,index)=>`<i class="${index<value?'is-on':''}"></i>`).join('');
 const marks=`<span class="counter-pips" aria-hidden="true">${pips}</span>`;
 const name=key==='loyalty'?elementLink('rule','loyalty'):label;
 return `<div class="pokemon-counter is-${key}"><span>${name}: <strong>${value} / ${max}</strong></span>${marks}`
  +`<span class="counter-steps">${step(-1,'Lower')}${step(1,'Raise')}</span></div>`;
}
// Each Stat as a bar: the Base, the points added, then what a form changes.
function statBarsMarkup(view){
 const {stats,used,points}=view,highest=Math.max(15,...STAT_NAMES.map(stat=>stats[stat].total));
 const rows=STAT_NAMES.map(stat=>statRowMarkup(view,stat,highest)).join('');
 const total=`<p class="pokemon-stat-points ${used>points?'is-over':''}">STAT POINTS <strong>${used} / ${points}</strong></p>`;
 return `<div class="pokemon-stat-bars">${rows}${total}</div>`;
}
function statRowMarkup({stats,nature,used,points},stat,highest){
 const {base,added,changed,total}=stats[stat],change=pokemonEngine.natureChanges(nature)[stat]||0;
 const key=stat.toLowerCase().replace(' ','-'),label=stat.toUpperCase().replace('SPECIAL','SP.'),width=value=>barPercent(value/highest);
 const step=(delta,verb,disabled)=>`<button type="button" data-pokemon-stat="${stat}" data-delta="${delta}" data-focus-key="${key}${delta}" `
  +`aria-label="${verb} one point ${delta>0?'to':'from'} ${stat}" ${disabled?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 const bar=`<i style="width:${width(Math.min(base,total))}"></i><i class="is-added" style="width:${width(Math.min(added,total-base))}"></i>`
  +(changed>0?`<i class="is-changed" style="width:${width(changed)}"></i>`:'');
 const sum=`${base}${added?` + ${added}`:''}${changed?` ${changed>0?'+':'−'} ${Math.abs(changed)}`:''}`;
 const mark=change?changeMark(change,' by its Nature'):'';
 return `<div class="pokemon-stat-row stat-${key}"><strong>${label}${mark}</strong>${step(-1,'Remove',!added)}`
  +`<span class="pokemon-stat-bar" aria-hidden="true">${bar}</span>${step(1,'Add',used>=points)}<b>${total}</b><small>${sum}</small></div>`;
}
// Capabilities with a figure, Weight Class and Evasions.
function derivedMarkup({species,evasion},{capabilities}){
 const figure=([id,value])=>{
  const note=species.capabilityNotes?.[id]?` (${esc(species.capabilityNotes[id])})`:'';
  return `${elementLink('capability',id)}: <strong>${esc(value)}${note}</strong>`;
 };
 const weight=species.weightClass?[`${elementLink('moveKeyword','weight-class')}: <strong>${esc(species.weightClass)}</strong>`]:[];
 const evasions=Object.entries({Physical:evasion.physical,Special:evasion.special,Speed:evasion.speed})
  .map(([label,value])=>`${label} Evasion: <strong>+${value}</strong>`);
 const facts=[...Object.entries(capabilities.figures).map(figure),...weight,...evasions].map(text=>`<span>${text}</span>`);
 return `<div class="pokemon-derived"><h4>DERIVED CAPABILITIES</h4><p>${facts.join('')}</p></div>`;
}
// What a variant of GoT changes, and what the book leaves to the Game Master.
function variantMarkup(species){
 const facts=variantFacts(species).map(([label,html])=>`<span>${label}: ${html}</span>`).join('');
 return `<div class="pokemon-derived"><h4>VARIANT</h4><p>${facts}${species.note?`<span>${esc(species.note)}</span>`:''}</p></div>`;
}

// ---------- Forms of a Scene

// What a Mega Evolution asks for (Core p. 206), as [{label, met}]. form: the one wanted, or any of them.
function megaNeeds({pokemon,species},form){
 const held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem)?.item;
 const kind=/\(([^()]*)\)\s*$/.exec(pokemon.heldItem)?.[1].trim()||'',wanted=form?[form]:pokemonEngine.sceneForms(species);
 const stone=held?.megaEvolution==='stone'&&wanted.some(one=>pokemonEngine.stoneFits(kind,species,one));
 // A Capability of the species can replace the Stone by a Move (Rayquaza).
 const move=(species.specialCapabilities||[]).map(link=>listElement('capability',{id:link.capability||link})?.megaWithMove).find(Boolean);
 const knows=pokemon.moves.some(({id})=>id===move);
 const other=state.pokemon.find(one=>{
  const form=one.id!==pokemon.id&&one.form&&pokemonView(one).form;
  return form&&pokemonEngine.isMega(form);
 });
 return [
  {label:'Mega Ring worn',met:equippedGear().some(({item})=>item?.megaEvolution==='ring')},
  {label:`Mega Stone of this species held${move?`, or ${listElement('move',{id:move}).name} known`:''}`,met:stone||knows},
  {label:other?`${other.nickname||other.speciesName} has already Mega Evolved in this Scene`:'No other Mega Evolution in this Scene',met:!other}
 ];
}
// The forms that last until the end of the Scene: what they need, and the way back. Nothing is blocked.
function sceneFormMarkup(view){
 const {species,form}=view,forms=pokemonEngine.sceneForms(species);
 if(!forms.length)return '';
 const mega=pokemonEngine.isMega(form||forms[0]);
 const name=mega?elementLink('rule','mega-evolution'):esc((form||forms[0]).name);
 const needs=mega?megaNeeds(view,form).map(({label,met})=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(label)}</span>`).join(' ')
  :'<span>The rules don’t say what it needs: ask the Game Master.</span>';
 const buttons=form?'<button type="button" class="pokemon-action is-primary" data-end-form data-focus-key="form">END OF THE SCENE</button>'
  :forms.map(one=>sceneFormButton(view,one,mega)).join('');
 const actions=`<div class="pokemon-actions">${buttons}</div>${formAbilityChoice(view)}`;
 return `<div class="scene-form ${form?'is-active':''}"><p><strong>${name}</strong> ${needs}</p>${actions}</div>`;
}
// A Mega Evolution whose needs are all met stands out.
function sceneFormButton(view,form,mega){
 const ready=mega&&megaNeeds(view,form).every(({met})=>met);
 const label=pokemonEngine.isMega(form)?form.name.replace('Mega Evolution','Mega Evolve'):form.name;
 return `<button type="button" class="pokemon-action ${ready?'is-primary':''}" data-scene-form="${esc(form.name)}" data-focus-key="form">`
  +`${esc(label.toUpperCase())}</button>`;
}
// When the Pokémon already knows the Ability of its form, it chooses another natural one.
function formAbilityChoice({form,formAbility,pokemon}){
 if(!formAbility?.options.length)return '';
 const options=formAbility.options.map(option=>{
  const value=`${option.id}|${option.choice}`,name=listElement('ability',option).name+(option.choice?` (${option.choice})`:'');
  return `<option value="${esc(value)}" ${value===pokemon.formAbility?'selected':''}>${esc(name)}</option>`;
 }).join('');
 return `<label>${elementLink('ability',form.ability)} is already known. Choose another natural Ability: `
  +`<select data-form-ability data-focus-key="form-ability"><option value="">Choose…</option>${options}</select></label>`;
}
// An Ability that turns the Pokémon into another entry of its species, and back (Phase Shift, GoT p. 35).
function shiftMarkup({species}){
 const next=species?.shift&&listElement('species',{id:species.shift.to});
 if(!next)return '';
 const {ability}=species.shift,activation=esc(listElement('ability',{id:ability}).activation);
 const types=esc(next.types.join(' / ').toUpperCase());
 const button=`<button type="button" class="pokemon-action" data-shift-species="${esc(next.id)}" data-focus-key="shift">SHIFT TO ${types}</button>`;
 const name=`<strong>${elementLink('ability',ability)}</strong> <span>${activation}</span>`;
 return `<div class="scene-form"><p>${name}</p><div class="pokemon-actions">${button}</div></div>`;
}

// ---------- Problems

// What doesn't follow the rules. The sheet reports it and changes nothing.
function pokemonProblems(view,learning){
 const {pokemon,name,species,outOfRules,points,used,effects,edges,applied,uses}=view,{moves,abilities,skills,tutor}=learning;
 const background=pokemonEngine.backgroundProblem(pokemon.background,skills.map(skill=>skill.name));
 const misplaced=pokemonEngine.misplacedPoints(points,pokemon.statPoints,effects.restricted);
 const missing=[...uses,...edges,...abilities.entries,...moves.entries].filter(entry=>entry.outOfRules).map(entry=>entry.element?.name||entry.name);
 const tooEarly=moves.entries.filter(({group,feature})=>group==='later'&&!feature);
 const vitamins=Object.values(pokemon.vitamins).reduce((sum,count)=>sum+count,0),vitaminLimit=pokemonEngine.VITAMIN_LIMIT+applied.vitaminLimit;
 const version=rulesVersionName(state.rulesVersion),left=pokemonChoicesLeft(view,learning);
 return [
  outOfRules&&(species?`${name} isn't in the rules of this Trainer (${version}). Its entry comes from another version.`
   :`${name} isn't in any rules version of this site: its Base Stats are unknown.`),
  species&&!pokemon.nature&&'Choose a Nature with EDIT.',
  used>points&&`${used-points} Stat point(s) over budget.`,left.statPoints>0&&`${left.statPoints} Stat point(s) to spend.`,
  ...relationProblemTexts(view),
  misplaced>0&&`${misplaced} Stat point(s) too many outside ${effects.restricted.stats.join(', ')}: `
   +'those of Mixed Sweeper only go there (Core p. 204).',
  background&&`Skill Background: ${background} (Core p. 201).`,
  tutor.left<0&&`${-tutor.left} Tutor Point(s) over budget.`,
  ...pokeEdgeProblems(view,learning),
  ...featureUseProblems(view),
  ...catalogFor('items').filter(item=>item.tutorPoints&&pokemon.vitamins[item.id]>1)
   .map(item=>`${item.name}: use only one per Pokémon (Core p. ${item.sourcePage}).`),
  vitamins>vitaminLimit&&`${vitamins} Vitamins used. Only ${vitaminLimit} have an effect (Core p. 299).`,
  ...abilityProblems(view,abilities),
  ...moveProblems(view,learning),
  ...tooEarly.map(({element,at})=>`${element.name} is learned at Level ${at}: it must come from another effect.`),
  missing.length>0&&`Not in the rules of this Trainer (${version}): ${missing.join(', ')}.`
 ].filter(Boolean);
}
// Stats that break the Base Relations, after the Nature and what frees them (Core p. 198).
function relationProblemTexts({stats,effects,applied}){
 return pokemonEngine.relationProblems(stats,effects.freed,applied.inflated)
  .map(({higher,lower})=>`Base Relations: ${higher} must stay higher than ${lower} (Core p. 198).`);
}
// Abilities left to choose, and those without a slot (Core p. 200).
function abilityProblems({species,level},abilities){
 const open=abilities.open.length;
 return [
  species&&open>0&&`${open} ${open>1?'Abilities':'Ability'} to choose at Level ${level}.`,
  ...abilities.entries.filter(({fits})=>!fits).map(entry=>`${abilityName(entry)} has no free Ability slot at Level ${level}: `
   +'the first is Basic, the one of Level 20 can be Advanced, and the one of Level 40 can be High (Core p. 200). '
   +'It must come from a Feature or another effect.')
 ];
}
// Moves over the limits (Core p. 200), and Egg Moves outside the Inheritance Move List or beyond its Level (Core p. 213).
function moveProblems({pokemon,level},{moves,inherited}){
 const eggMove=({id,element,name})=>{
  const moveName=element?.name||name;
  if(!pokemon.inheritance.some(move=>move.id===id)){
   return `${moveName} is an Egg Move: it must be in its Inheritance Move List, in EDIT, or come from a Feature or another effect (Core p. 213).`;
  }
  const learned=inherited.limit?`only ${inherited.limit} Inheritance Move(s) at Level ${level}, one`:'Inheritance Moves are learned one';
  return `${moveName}: ${learned} at Level ${pokemon.firstInheritance} and every 10 Levels (Core p. 213).`;
 };
 return [
  moves.count>moves.limit&&`${moves.count} Moves known: the limit is ${moves.limit}, unless an Ability or a Feature raises it (Core p. 200).`,
  moves.taught>moves.taughtLimit
   &&`${moves.taught} Moves from TMs and Tutors: the limit is ${moves.taughtLimit}, unless a Feature raises it (Core p. 200).`,
  ...moves.entries.filter(({group,feature})=>group==='egg'&&!feature).map(eggMove)
 ];
}

// ---------- Moves, Abilities and Skills

function abilityName({element,name,choice}){return (element?.name||name)+(choice?` (${choice})`:'');}
// The name of an Ability or a Move, with its rules when this Trainer has them.
function learnedLink(kind,entry){
 return entry.outOfRules?esc(abilityName(entry)):elementLink(kind,entry.element.id,entry.choice?`(${entry.choice})`:'');
}
// The × button that removes a Poké Edge or a Feature used. attribute: the data attribute that says which.
function forgetMarkup(attribute,index,name){
 const label=`Remove ${esc(name)}`;
 return `<button type="button" class="pokemon-forget" ${attribute}="${index}" aria-label="${label}" title="${label}">×</button>`;
}
function forgetButton(kind,entry){
 const name=esc(abilityName(entry));
 return `<button type="button" class="pokemon-forget" data-forget="${kind}" data-learn-id="${esc(entry.id)}" data-learn-name="${esc(entry.name)}" `
  +`data-learn-choice="${esc(entry.choice||'')}" aria-label="Remove ${name}" title="Remove ${name}">×</button>`;
}
// The Moves known, those a Feature creates, then the free places.
function pokemonMovesMarkup(view,{moves,sources}){
 const cards=moves.entries.map(entry=>pokemonMoveCard(entry,view));
 const free=moves.limit-moves.count;
 const slot=index=>`<button type="button" class="pokemon-learn-slot" data-learn="move" data-focus-key="learn-move-${index}">`
  +'<span aria-hidden="true">＋</span> EMPTY MOVE SLOT</button>';
 // A Pokémon that knows no Move yet can take the last ones of its Level at once.
 const latest=!pokemonEngine.latestMoves(sources,1).length||moves.entries.length?''
  :'<button type="button" class="pokemon-action pokemon-learn-latest" data-learn-latest>＋ ADD THE LAST MOVES LEARNED BY LEVEL</button>';
 cards.push(...moves.created.map(({choice,element})=>'<article class="pokemon-move-card"><div>'
  +`<p><strong>${esc(choice)}</strong></p><small class="pokemon-move-origin">By ${esc(element.name)}</small></div></article>`));
 return latest+cards.join('')+Array.from({length:Math.max(0,free)},(_,index)=>slot(index)).join('');
}
// The Move of an Ability with Connection can't be forgotten apart from it.
function pokemonMoveCard(entry,view){
 const {element}=entry,facts=esc(dotted(element?.type,element?.damageClass,element?.frequency));
 const figures=`<small>${esc(element?pokemonMoveLine(element,view):'')}</small>`;
 const origin=`<small class="pokemon-move-origin">${esc(moveOrigin(entry,view))}</small>`;
 const name=`<p><strong>${learnedLink('move',entry)}</strong> ${facts}</p>`;
 return `<article class="pokemon-move-card ${typeClass(element?.type)}">${typeIcon(element?.type)}<div>${name}${figures}${origin}`
  +`</div>${entry.ability?'':forgetButton('move',entry)}</article>`;
}
// The Abilities known, then a place for each one to choose with the tiers it opens (Core p. 200).
function pokemonAbilitiesMarkup(view,{abilities}){
 const opened={basic:'Basic',advanced:'Basic or Advanced',high:'Basic, Advanced or High'};
 const slot=(tier,index)=>`<button type="button" class="pokemon-learn-slot" data-learn="ability" data-focus-key="learn-ability-${index}">`
  +`<span aria-hidden="true">＋</span> CHOOSE AN ABILITY <small>${opened[tier]}</small></button>`;
 return abilities.entries.map(pokemonAbilityCard).join('')+abilities.open.map(slot).join('');
}
// An Ability given by something else can only be removed with it.
function pokemonAbilityCard(entry){
 const tier={basic:'Basic',advanced:'Advanced',high:'High'}[entry.tier];
 const facts=esc(dotted(tier||(entry.source?`By ${entry.source}`:'Other source'),entry.element?.activation));
 const name=`<p><strong>${learnedLink('ability',entry)}</strong> ${facts}</p>`;
 return `<article class="pokemon-ability-card">${name}<small>${esc(entry.element?.effect||'')}</small>`
  +`${entry.source?'':forgetButton('ability',entry)}</article>`;
}
// The Special Capabilities of the species, then those that its Abilities, Moves and Poké Edges add for good, and its Skills.
function pokemonSkillsMarkup({pokemon},{capabilities,skills}){
 const added=[...capabilities.added].map(([id,names])=>elementLink('capability',id,`(${names.join(', ')})`));
 const links=[...capabilities.special.map(specialCapabilityLink),...added];
 const rows=skills.map(({name,roll,change})=>`<div><span>${esc(name)}${change?changeMark(change):''}</span><b>${esc(roll)}</b></div>`).join('');
 return (links.length?`<p><span>CAPABILITIES</span> ${links.join(' · ')}</p>`:'')
  +(pokemon.background.name?`<p><span>SKILL BACKGROUND</span> ${esc(pokemon.background.name)}</p>`:'')
  +(skills.length?`<div class="pokemon-skill-list">${rows}</div>`:'');
}
