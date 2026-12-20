// The Poké Edges of a Pokémon: what they need, what is chosen with them, and how they are shown.
// Prerequisites of a Poké Edge for this Pokémon, up to a Rank.
function pokeEdgeStatus(element,rank,view,{capabilities,moves}){
 const {pokemon,level,abilities,edges}=view,specials=new Set([...capabilities.special.map(link=>link.capability||link),...capabilities.added.keys()]);
 return window.PTUPrerequisiteEngine.evaluate({all:prerequisiteConditions(element,rank)},{pokemon:{
  level,statPoints:stat=>pokemon.statPoints[stat]||0,edgeName:id=>listElement('pokeEdge',{id})?.name,hasEdge:id=>edges.some(edge=>edge.id===id&&!edge.outOfRules),
  hasCapability:name=>{const element=listElement('capability',{name});return specials.has(element?.id)||capabilities.figures[element?.id]!==undefined;},
  hasAbilityKeyword:keyword=>abilities.some(({element,outOfRules})=>!outOfRules&&(element.keywords?.includes(keyword)||(keyword==='Connection'&&element.connection))),
  trainerHas:trainerHasCapability
 }});
}
// What can be chosen with a Poké Edge: [{value, label}].
function pokeEdgeOptions({choice},view,{moves,capabilities,skills}){
 const {species,abilities,level}=view,specials=new Set([...capabilities.special.map(link=>link.capability||link),...capabilities.added.keys()]),named=id=>({value:id,label:listElement('capability',{id}).name});
 switch(choice?.of){
  case 'skill':return skills.map(({name})=>({value:name,label:name}));
  case 'stat':return choice.options.map(value=>({value,label:value}));
  case 'connection':return abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection).map(({element})=>({value:element.id,label:`${element.name} (${element.connection})`}));
  case 'move':return moves.entries.filter(({element,outOfRules})=>!outOfRules&&element.ac>=choice.minAc).map(({element})=>({value:element.id,label:`${element.name} (AC ${element.ac})`}));
  case 'capability':return (choice.options||Object.keys(species?.capabilities?capabilities.figures:{}).filter(id=>listElement('capability',{id}).group===choice.group)).filter(id=>!choice.owned||specials.has(id)).map(named);
  case 'evolutionMove':return finalEvolutions(species).flatMap(final=>Object.entries(final.levelUpMoves||{}).filter(([at])=>Number(at)<=level).flatMap(([at,ids])=>ids.map(id=>({value:`${final.id}|${id}`,label:`${listElement('move',{id}).name} (${final.name}, Level ${at})`}))));
  default:return [];
 }
}
function finalEvolutions(species){return nextEvolutions(species).filter(({variant})=>!variant).flatMap(({species:next})=>{const further=finalEvolutions(next);return further.length?further:[next];});}
function pokeEdgeChoice({element,choice,species}){return element?.choice?.of==='evolutionMove'&&choice?`${species}|${choice}`:choice;}
// What doesn't follow the rules in the Poké Edges of a Pokémon.
function pokeEdgeProblems(view,learning){
 const {species,edges}=view,ruled=edges.filter(({outOfRules})=>!outOfRules),lessons=new Set(view.effects.lessons.map(lesson=>lesson.species)),total=STAT_NAMES.reduce((sum,stat)=>sum+(species?.baseStats[stat]||0),0);
 return [
  ...ruled.flatMap((edge,index)=>{
   const {element}=edge,{name,choice,repeatable,maxTimes=1}=element,status=edge.granted?null:pokeEdgeStatus(element,edge.rank,view,learning),value=pokeEdgeChoice(edge),earlier=ruled.slice(0,index).filter(({id})=>id===edge.id);
   return [
    status?.invalid&&`${name}: ${status.reason}. It is removed and its Tutor Points refunded (Core p. 204).`,
    choice&&!value&&`${name}: choose its ${choice.label}.`,
    choice&&value&&!pokeEdgeOptions(element,view,learning).some(option=>option.value===value)&&`${name}: its ${choice.label} no longer qualifies.`,
    value&&earlier.some(other=>pokeEdgeChoice(other)===value)&&`${name}: choose a different ${choice.label} each time.`,
    !repeatable&&earlier.length===maxTimes&&`${name} can be taken ${maxTimes===1?'once':`${maxTimes} times`}.`,
    element.applies?.baseStatTotal<=total&&`${name}: its species has a Base Stat Total of ${total}. It is removed and its Tutor Points refunded (Core p. 204).`
   ];
  }),
  lessons.size>1&&'Underdog’s Lessons must use the same Final Evolution each time (Core p. 205).',
  ...learning.skills.filter(({over})=>over).map(({name})=>`Skill Improvement in ${name} goes beyond Rank 6: it is refunded (Core p. 204).`)
 ].filter(Boolean);
}
// A Poké Edge of the Pokémon, with its choice.
function pokeEdgeCardMarkup(edge,index,view,learning){
 const {element,outOfRules,rank,granted}=edge,name=element?.name||edge.name,options=outOfRules?[]:pokeEdgeOptions(element,view,learning),value=pokeEdgeChoice(edge),known=options.some(option=>option.value===value),status=outOfRules||granted?null:pokeEdgeStatus(element,rank,view,learning);
 const cost=element?element.tutorPoints*rank:0,select=!outOfRules&&element.choice?`<select data-edge-choice="${index}" data-focus-key="edge-choice-${index}" aria-label="${esc(`${element.choice.label} of ${name}`)}"><option value="">Choose a ${esc(element.choice.label)}…</option>${value&&!known?`<option value="${esc(value)}" selected>${esc(value.split('|').at(-1))}: no longer qualifies</option>`:''}${options.map(option=>`<option value="${esc(option.value)}" ${option.value===value?'selected':''}>${esc(option.label)}</option>`).join('')}</select>`:'';
 return `<article class="pokemon-ability-card poke-edge-card"><p><strong>${outOfRules?esc(name):elementLink('pokeEdge',element.id)}</strong> ${esc([element?.tags&&`Rank ${rank}`,granted?'Free':`${cost} TP`,outOfRules&&'Not in these rules'].filter(Boolean).join(' · '))}</p>${select}<small>${esc(element?.effect||'')}</small>${status&&!status.ok?`<small class="${status.invalid?'is-unmet':'is-review'}">${esc(status.invalid?status.reason:`To check: ${status.review.join('; ')}`)}</small>`:''}<label class="check-field"><input type="checkbox" data-edge-granted="${index}" data-focus-key="edge-granted-${index}" ${granted?'checked':''}> <small>Given by a Feature: free, without prerequisites</small></label><button type="button" class="pokemon-forget" data-edge-remove="${index}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button></article>`;
}
function pokeEdgesMarkup(view,learning){
 const {tutor}=learning,counter=(key,label,value,min)=>`<span class="tutor-counter">${label} <strong>${value}</strong><span class="counter-steps"><button type="button" data-tutor-step="${key}" data-delta="-1" data-focus-key="${key}-1" aria-label="Lower ${label}" ${value<=min?'disabled':''}>−</button><button type="button" data-tutor-step="${key}" data-delta="1" data-focus-key="${key}1" aria-label="Raise ${label}">＋</button></span></span>`;
 const tmKnown=tmMovesKnown(learning.moves.entries);
 return `<div class="tutor-ledger"><span>Poké Edges <strong>${tutor.edges}</strong></span><span>Features <strong>${tutor.features}</strong></span>${counter('tmPoints','TM Moves',tutor.tm,tmKnown)}${counter('otherPoints','Other',tutor.other,-99)}</div>${view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('')}${learning.automaticEdges.map(({element,source})=>`<article class="pokemon-ability-card"><p><strong>${elementLink('pokeEdge',element.id)}</strong> ${esc(`By ${source}`)}</p><small>${esc(element.effect)}</small></article>`).join('')}<button type="button" class="pokemon-learn-slot" data-learn="pokeEdge" data-focus-key="learn-edge-slot"><span aria-hidden="true">＋</span> TAKE A POKÉ EDGE</button>`;
}
function edgeListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase(),shown=catalogFor('pokeEdges').filter(edge=>!query||`${edge.name} ${edge.effect} ${edge.prerequisites}`.toLowerCase().includes(query));
 const taken=view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('');
 const row=edge=>{
  const own=view.edges.filter(({id})=>id===edge.id),ranks=Number(/\d+/.exec(edge.tags?.find(tag=>tag.startsWith('Ranked'))||'')?.[0])||1,rank=ranks>1?(own[0]?.rank||0)+1:1,full=ranks>1?rank>ranks:!edge.repeatable&&own.length>=(edge.maxTimes||1),status=pokeEdgeStatus(edge,Math.min(rank,ranks),view,learning);
  return `<li class="learn-row ${own.length?'is-known':''}"><div><p><strong>${elementLink('pokeEdge',edge.id)}</strong> ${edge.tutorPoints} TP${ranks>1?` · ${ranks} Ranks`:edge.repeatable?' · several times':edge.maxTimes?` · up to ${edge.maxTimes} times`:''}</p>${edge.prerequisites==='None'?'':`<small class="${status.ok?'is-met':status.invalid?'is-unmet':'is-review'}">${status.ok?`✓ ${esc(ranks>1?`Prerequisites of Rank ${Math.min(rank,ranks)}`:edge.prerequisites)}`:status.invalid?`✗ ${esc(status.missing.join('; '))}`:`To check: ${esc(status.review.join('; '))}`}</small>`}<small>${esc(edge.effect)}</small></div>${full?'<span class="learn-fixed">TAKEN</span>':`<button type="button" class="pokemon-action" data-edge-take="${esc(edge.id)}" data-focus-key="take-${esc(edge.id)}" aria-label="Take ${esc(edge.name)}">＋ ${ranks>1&&rank>1?`RANK ${rank}`:'TAKE'}</button>`}</li>`;
 };
 return (taken?`<h3>Taken <small>${view.edges.length}</small></h3><div class="poke-edge-taken">${taken}</div>`:'')+(window.PTU_CATALOG.pokeEdgeRules.categories.map(({name})=>{const list=shown.filter(edge=>edge.category===name);return list.length?`<h3>${esc(name)} <small>${list.length}</small></h3><ul>${list.map(row).join('')}</ul>`:'';}).join('')||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// Buttons and fields of the Poké Edges, in the tab and in the list. Each returns whether it was one of them.
function clickPokeEdge({dataset},pokemon){
 const edges=pokemon?.pokeEdges;
 if(dataset.edgeTake){
  const edge=listElement('pokeEdge',{id:dataset.edgeTake}),own=edges.find(({id})=>id===edge.id);
  updatePokemon(pokemon.id,{pokeEdges:edge.tags&&own?edges.map(entry=>entry===own?{...entry,rank:entry.rank+1}:entry):[...edges,{id:edge.id,name:edge.name}]});
 }else if(dataset.edgeRemove)updatePokemon(pokemon.id,{pokeEdges:edges.filter((_,index)=>index!==Number(dataset.edgeRemove))});
 else if(dataset.tutorStep){const key=dataset.tutorStep,{tutor}=pokemonLearning(pokemonView(pokemon));updatePokemon(pokemon.id,{[key]:(key==='tmPoints'?tutor.tm:tutor.other)+Number(dataset.delta)});}
 else return false;
 return true;
}
// The Move taught by a Poké Edge joins those the Pokémon knows.
function changePokeEdge({dataset,value,checked}){
 const pokemon=selectedPokemon(),index=Number(dataset.edgeChoice??dataset.edgeGranted);if(dataset.edgeChoice===undefined&&dataset.edgeGranted===undefined)return false;
 const parts=value.split('|'),change=dataset.edgeChoice===undefined?{granted:checked}:{choice:parts.at(-1),species:parts.length>1?parts[0]:''},move=change.species&&listElement('move',{id:change.choice});
 updatePokemon(pokemon.id,{pokeEdges:pokemon.pokeEdges.map((entry,place)=>place===index?{...entry,...change}:entry),...(move&&{moves:[...pokemon.moves,{id:move.id,name:move.name}]})});
 return true;
}
