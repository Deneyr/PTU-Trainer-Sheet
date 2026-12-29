// The Poké Edges of a Pokémon: what they need, what is chosen with them, and how they are shown.

// ---------- Rules

// The Special Capabilities of a Pokémon, by id: those of its species and those added for good.
function specialCapabilityIds(capabilities){
 return new Set([...capabilities.special.map(link=>link.capability||link),...capabilities.added.keys()]);
}
// Prerequisites of a Poké Edge for this Pokémon, up to a Rank.
function pokeEdgeStatus(element,rank,view,{capabilities}){
 const {pokemon,level,abilities,edges}=view,specials=specialCapabilityIds(capabilities);
 const hasCapability=name=>{
  const element=listElement('capability',{name});
  return specials.has(element?.id)||capabilities.figures[element?.id]!==undefined;
 };
 const hasAbilityKeyword=keyword=>abilities.some(({element,outOfRules})=>!outOfRules
  &&(element.keywords?.includes(keyword)||(keyword==='Connection'&&element.connection)));
 return window.PTUPrerequisiteEngine.evaluate({all:prerequisiteConditions(element,rank)},{pokemon:{
  level,statPoints:stat=>pokemon.statPoints[stat]||0,edgeName:id=>listElement('pokeEdge',{id})?.name,
  hasEdge:id=>edges.some(edge=>edge.id===id&&!edge.outOfRules),hasCapability,hasAbilityKeyword,trainerHas:trainerHasCapability
 }});
}
// What can be chosen with a Poké Edge: [{value, label}].
function pokeEdgeOptions({choice},view,{moves,capabilities,skills}){
 const {species,abilities,level}=view;
 switch(choice?.of){
  case 'skill':return skills.map(({name})=>({value:name,label:name}));
  case 'stat':return choice.options.map(value=>({value,label:value}));
  case 'connection':return abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection)
   .map(({element})=>({value:element.id,label:`${element.name} (${element.connection})`}));
  case 'move':return moves.entries.filter(({element,outOfRules})=>!outOfRules&&element.ac>=choice.minAc)
   .map(({element})=>({value:element.id,label:`${element.name} (AC ${element.ac})`}));
  case 'capability':return capabilityOptions(choice,species,capabilities);
  case 'evolutionMove':return evolutionMoveOptions(species,level);
  default:return [];
 }
}
// The Capabilities of a group that the species has a figure for, or those listed. owned: only those the Pokémon already has.
function capabilityOptions(choice,species,capabilities){
 const ids=choice.options||Object.keys(species?.capabilities?capabilities.figures:{}).filter(id=>listElement('capability',{id}).group===choice.group);
 const specials=specialCapabilityIds(capabilities);
 return ids.filter(id=>!choice.owned||specials.has(id)).map(id=>({value:id,label:listElement('capability',{id}).name}));
}
// The Moves that the Final Evolutions learn by Level up to the Level of the Pokémon (Underdog's Lessons, Core p. 205). value: "species|move".
function evolutionMoveOptions(species,level){
 return finalEvolutions(species).flatMap(final=>Object.entries(final.levelUpMoves||{}).filter(([at])=>Number(at)<=level)
  .flatMap(([at,ids])=>ids.map(id=>({value:`${final.id}|${id}`,label:`${listElement('move',{id}).name} (${final.name}, Level ${at})`}))));
}
// The last stages of a species, without the variants that the Game Master may not allow.
function finalEvolutions(species){
 return nextEvolutions(species).filter(({variant})=>!variant).flatMap(({species:next})=>{
  const further=finalEvolutions(next);
  return further.length?further:[next];
 });
}
function pokeEdgeChoice({element,choice,species}){return element?.choice?.of==='evolutionMove'&&choice?`${species}|${choice}`:choice;}
// What doesn't follow the rules in the Poké Edges of a Pokémon.
function pokeEdgeProblems(view,learning){
 const {species,edges}=view,ruled=edges.filter(({outOfRules})=>!outOfRules),lessons=new Set(view.effects.lessons.map(lesson=>lesson.species));
 const total=STAT_NAMES.reduce((sum,stat)=>sum+(species?.baseStats[stat]||0),0);
 return [
  ...ruled.flatMap((edge,index)=>edgeProblems(edge,ruled.slice(0,index).filter(({id})=>id===edge.id),view,learning,total)),
  lessons.size>1&&'Underdog’s Lessons must use the same Final Evolution each time (Core p. 205).',
  ...learning.skills.filter(({over})=>over).map(({name})=>`Skill Improvement in ${name} goes beyond Rank 6: it is refunded (Core p. 204).`)
 ].filter(Boolean);
}
// earlier: the same Poké Edge taken before this one. total: the Base Stat Total of the species.
function edgeProblems(edge,earlier,view,learning,total){
 const {element}=edge,{name,choice,repeatable,maxTimes=1}=element,value=pokeEdgeChoice(edge);
 const status=edge.granted?null:pokeEdgeStatus(element,edge.rank,view,learning);
 const removed='It is removed and its Tutor Points refunded (Core p. 204).';
 return [
  status?.invalid&&`${name}: ${status.reason}. ${removed}`,
  choice&&!value&&`${name}: choose its ${choice.label}.`,
  choice&&value&&!pokeEdgeOptions(element,view,learning).some(option=>option.value===value)&&`${name}: its ${choice.label} no longer qualifies.`,
  value&&earlier.some(other=>pokeEdgeChoice(other)===value)&&`${name}: choose a different ${choice.label} each time.`,
  !repeatable&&earlier.length===maxTimes&&`${name} can be taken ${maxTimes===1?'once':`${maxTimes} times`}.`,
  element.applies?.baseStatTotal<=total&&`${name}: its species has a Base Stat Total of ${total}. ${removed}`
 ];
}

// ---------- The panel of the dossier

// The Tutor Points spent, the Poké Edges taken, and those that a Feature of the Trainer gives.
function pokeEdgesMarkup(view,learning){
 const {tutor}=learning,tmKnown=pokemonEngine.tmMovesKnown(learning.moves.entries);
 const ledger=`<span>Poké Edges <strong>${tutor.edges}</strong></span><span>Features <strong>${tutor.features}</strong></span>`
  +tutorCounter('tmPoints','TM Moves',tutor.tm,tmKnown)+tutorCounter('otherPoints','Other',tutor.other,-99);
 const taken=view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('');
 const automatic=learning.automaticEdges.map(({element,source})=>'<article class="pokemon-ability-card">'
  +`<p><strong>${elementLink('pokeEdge',element.id)}</strong> ${esc(`By ${source}`)}</p><small>${esc(element.effect)}</small></article>`).join('');
 const take='<button type="button" class="pokemon-learn-slot" data-learn="pokeEdge" data-focus-key="learn-edge-slot">'
  +'<span aria-hidden="true">＋</span> TAKE A POKÉ EDGE</button>';
 return `<div class="tutor-ledger">${ledger}</div>${taken}${automatic}${take}`;
}
// Tutor Points entered by hand. Those of TM Moves can't go below the TM Moves known.
function tutorCounter(key,label,value,min){
 const lower=`<button type="button" data-tutor-step="${key}" data-delta="-1" data-focus-key="${key}-1" aria-label="Lower ${label}" `
  +`${value<=min?'disabled':''}>−</button>`;
 const raise=`<button type="button" data-tutor-step="${key}" data-delta="1" data-focus-key="${key}1" aria-label="Raise ${label}">＋</button>`;
 return `<span class="tutor-counter">${label} <strong>${value}</strong><span class="counter-steps">${lower}${raise}</span></span>`;
}
// A Poké Edge of the Pokémon, with its choice.
function pokeEdgeCardMarkup(edge,index,view,learning){
 const {element,outOfRules,rank,granted}=edge,name=element?.name||edge.name;
 const status=outOfRules||granted?null:pokeEdgeStatus(element,rank,view,learning),cost=element?element.tutorPoints*rank:0;
 const select=!outOfRules&&element.choice?edgeChoiceSelect(edge,index,view,learning)+freedStatsMarkup(edge,view):'';
 const facts=esc(dotted(element?.tags&&`Rank ${rank}`,granted?'Free':`${cost} TP`,outOfRules&&'Not in these rules'));
 const title=`<p><strong>${outOfRules?esc(name):elementLink('pokeEdge',element.id)}</strong> ${facts}</p>`;
 const free=`<label class="check-field">`
  +`<input type="checkbox" data-edge-granted="${index}" data-focus-key="edge-granted-${index}" ${granted?'checked':''}> `
  +'<small>Given by a Feature: free, without prerequisites</small></label>';
 const remove=forgetMarkup('data-edge-remove',index,name);
 const effect=`<small>${esc(element?.effect||'')}</small>`;
 return `<article class="pokemon-ability-card poke-edge-card">${title}${select}${effect}${edgeStatusNote(status)}${free}${remove}</article>`;
}
// The choice of a Poké Edge. One that no longer qualifies stays shown, and said so.
function edgeChoiceSelect(edge,index,view,learning){
 const {element}=edge,{label}=element.choice,options=pokeEdgeOptions(element,view,learning),value=pokeEdgeChoice(edge);
 const lost=value&&!options.some(option=>option.value===value)
  ?`<option value="${esc(value)}" selected>${esc(value.split('|').at(-1))}: no longer qualifies</option>`:'';
 const choices=optionTags(options,value);
 return `<select data-edge-choice="${index}" data-focus-key="edge-choice-${index}" aria-label="${esc(`${label} of ${element.name}`)}">`
  +`<option value="">Choose a ${esc(label)}…</option>${lost}${choices}</select>`;
}
// For a Poké Edge that frees a Stat from the Base Relations: what each choice does for this Pokémon, as the useful one is easy to miss.
function freedStatsMarkup({element,choice},{stats,relations}){
 if(!element.applies?.freesRelations)return '';
 // What each Stat holds back without this Poké Edge.
 const heldBack=stat=>pokemonEngine.heldBackBy(stats,stat,{...relations,freed:{}});
 const line=stat=>{
  const lower=heldBack(stat),effect=lower.length?`${lower.join(', ')} may go above it`:'no effect, as it holds back no other Stat';
  return `<li class="${stat===choice?'is-chosen':''}"><strong>${stat}</strong> ${effect}</li>`;
 };
 return `<ul class="freed-stats">${element.choice.options.map(line).join('')}</ul>`;
}
// Prerequisites unmet, or to check by hand.
function edgeStatusNote(status){
 if(!status||status.ok)return '';
 const text=status.invalid?status.reason:`To check: ${status.review.join('; ')}`;
 return `<small class="${status.invalid?'is-unmet':'is-review'}">${esc(text)}</small>`;
}

// ---------- The list of the window

function edgeListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase();
 const shown=catalogFor('pokeEdges').filter(edge=>!query||`${edge.name} ${edge.effect} ${edge.prerequisites}`.toLowerCase().includes(query));
 const taken=view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('');
 const categories=window.PTU_CATALOG.pokeEdgeRules.categories.map(({name})=>{
  const list=shown.filter(edge=>edge.category===name);
  return list.length?`<h3>${esc(name)} <small>${list.length}</small></h3><ul>${list.map(edge=>edgeRowMarkup(edge,view,learning)).join('')}</ul>`:'';
 }).join('');
 return (taken?`<h3>Taken <small>${view.edges.length}</small></h3><div class="poke-edge-taken">${taken}</div>`:'')
  +(categories||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// A Poké Edge to take. A [Ranked] one offers its next Rank, judged with the prerequisites of that Rank.
function edgeRowMarkup(edge,view,learning){
 const own=view.edges.filter(({id})=>id===edge.id),ranks=Number(/\d+/.exec(edge.tags?.find(tag=>tag.startsWith('Ranked'))||'')?.[0])||1;
 const rank=ranks>1?(own[0]?.rank||0)+1:1,full=ranks>1?rank>ranks:!edge.repeatable&&own.length>=(edge.maxTimes||1);
 const times=ranks>1?` · ${ranks} Ranks`:edge.repeatable?' · several times':edge.maxTimes?` · up to ${edge.maxTimes} times`:'';
 const needs=edge.prerequisites==='None'?'':edgeNeedsNote(edge,Math.min(rank,ranks),ranks,pokeEdgeStatus(edge,Math.min(rank,ranks),view,learning));
 const text=`<div><p>`
  +`<strong>${elementLink('pokeEdge',edge.id)}</strong> ${edge.tutorPoints} TP${times}</p>${needs}<small>${esc(edge.effect)}</small></div>`;
 const action=full?'<span class="learn-fixed">TAKEN</span>'
  :`<button type="button" class="pokemon-action" data-edge-take="${esc(edge.id)}" data-focus-key="take-${esc(edge.id)}" `
  +`aria-label="Take ${esc(edge.name)}">`
  +`＋ ${ranks>1&&rank>1?`RANK ${rank}`:'TAKE'}</button>`;
 return `<li class="learn-row ${own.length?'is-known':''}">${text}${action}</li>`;
}
// Whether the prerequisites of a Poké Edge are met, unmet, or to check by hand.
function edgeNeedsNote(edge,rank,ranks,status){
 const met=`✓ ${esc(ranks>1?`Prerequisites of Rank ${rank}`:edge.prerequisites)}`;
 const text=status.ok?met:status.invalid?`✗ ${esc(status.missing.join('; '))}`:`To check: ${esc(status.review.join('; '))}`;
 return `<small class="${status.ok?'is-met':status.invalid?'is-unmet':'is-review'}">${text}</small>`;
}

// ---------- Buttons and fields

// Buttons and fields of the Poké Edges, in the tab and in the list. Each returns whether it was one of them.
function clickPokeEdge({dataset},pokemon){
 const edges=pokemon?.pokeEdges;
 if(dataset.edgeTake)takePokeEdge(pokemon,dataset.edgeTake);
 else if(dataset.edgeRemove)updatePokemon(pokemon.id,{pokeEdges:edges.filter((_,index)=>index!==Number(dataset.edgeRemove))});
 else if(dataset.tutorStep)stepTutorPoints(pokemon,dataset.tutorStep,Number(dataset.delta));
 else return false;
 return true;
}
// A [Ranked] Poké Edge already taken goes up one Rank.
function takePokeEdge(pokemon,id){
 const edges=pokemon.pokeEdges,edge=listElement('pokeEdge',{id}),own=edges.find(entry=>entry.id===edge.id);
 const pokeEdges=edge.tags&&own?edges.map(entry=>entry===own?{...entry,rank:entry.rank+1}:entry):[...edges,{id:edge.id,name:edge.name}];
 updatePokemon(pokemon.id,{pokeEdges});
}
// key: tmPoints or otherPoints. The new value starts from what the ledger counts now.
function stepTutorPoints(pokemon,key,delta){
 const {tutor}=pokemonLearning(pokemonView(pokemon));
 updatePokemon(pokemon.id,{[key]:(key==='tmPoints'?tutor.tm:tutor.other)+delta});
}
// The Move taught by a Poké Edge joins those the Pokémon knows.
function changePokeEdge({dataset,value,checked}){
 if(dataset.edgeChoice===undefined&&dataset.edgeGranted===undefined)return false;
 const pokemon=selectedPokemon(),index=Number(dataset.edgeChoice??dataset.edgeGranted),parts=value.split('|');
 const change=dataset.edgeChoice===undefined?{granted:checked}:{choice:parts.at(-1),species:parts.length>1?parts[0]:''};
 const move=change.species&&listElement('move',{id:change.choice});
 const pokeEdges=pokemon.pokeEdges.map((entry,place)=>place===index?{...entry,...change}:entry);
 updatePokemon(pokemon.id,{pokeEdges,...(move&&{moves:[...pokemon.moves,{id:move.id,name:move.name}]})});
 return true;
}
