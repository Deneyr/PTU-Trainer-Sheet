// The Pokémon of the Trainer. state.pokemon holds the records, and state.pokemonParty and state.pokemonStorage the places, by id.
const pokemonEngine=window.PTUPokemonEngine;
const STORAGE_BOX_SIZE=30;
let selectedPokemonId='';
let selectedStorageBoxIndex=0;
function pokemonRoster(){return {pokemon:state.pokemon,party:state.pokemonParty,storage:state.pokemonStorage};}
function setPokemonRoster({pokemon,party,storage}){state.pokemon=pokemon;state.pokemonParty=party;state.pokemonStorage=storage;}
function normalizePokemonRoster(){setPokemonRoster(pokemonEngine.normalizeRoster(pokemonRoster()));state.eggs=pokemonEngine.normalizeEggs(state.eggs);}
function pokemonById(id){return state.pokemon.find(pokemon=>pokemon.id===id);}
function selectedPokemon(){return pokemonById(selectedPokemonId)||pokemonById(state.pokemonParty[0])||state.pokemon[0];}
function natureLabel(nature){
 const changes=Object.entries(pokemonEngine.natureChanges(nature)).map(([stat,amount])=>`${amount>0?'+':'−'}${STAT_LABELS[stat]}`);
 return `${nature.name} (${changes.join(', ')||'neutral'})`;
}
// The Abilities, Moves and Poké Edges of a record with their rules. One that only another rules version has is still shown, and flagged.
function learnedElements(kind,links){
 return links.map(link=>{const current=listElement(kind,link);return {...link,element:current||window.PTUVersionEngine.findElement(rulesCatalog,[{move:'moves',ability:'abilities',pokeEdge:'pokeEdges'}[kind]],link),outOfRules:!current};});
}
// Options chosen on the sheet with the Class of a Feature, or with the Feature itself.
function chosenWith(item){
 const cls=catalogFor('classes').find(entry=>entry.id===item.classId);
 return cls?state.classes.filter(entry=>classOf(entry)?.id===cls.id).flatMap(entry=>classChoiceOptions(cls,entry)).map(option=>option.name):state.features.filter(entry=>featureOf(entry)?.id===item.id).map(entry=>entry.choice).filter(Boolean);
}
// The Features of the Trainer that always change their Pokémon: [{element, chosen}].
function alwaysOnPokemon(owned=ownedFeatureIds()){return [...owned].map(listFeature).filter(item=>item?.onPokemon?.always).map(element=>({element,chosen:chosenWith(element)}));}
// What identifies an evolutionary line: the first species of it.
function familyOf(species){return species?.evolution?.find(step=>step.stage===1)?.species||species?.species||species?.name;}
function inChosenFamily(species,chosen){
 const names=[species?.name,species?.species,...(species?.evolution||[]).map(step=>step.species)].filter(Boolean).map(name=>name.toLowerCase());
 return chosen.some(text=>names.some(name=>` ${text.toLowerCase().replace(/[,/()]/g,' ')} `.includes(` ${name} `)));
}
function concernsSpecies({element:{onPokemon:rules},chosen},species){return (!rules.species||rules.species===species?.id)&&(!rules.chosenFamily||inChosenFamily(species,chosen));}
// Abilities, Moves and Capabilities that a Feature gives to a Pokémon for good. With a [Branch] Class, only those of the chosen options.
function pokemonGrants(item,chosen=[]){return (window.PTU_CATALOG.relations.grants[item.id]||[]).filter(grant=>grant.pokemon&&!grant.temporary&&(!grant.choice||!chosen.length||chosen.includes(grant.choice)));}
// The Ability a use of a Feature gives, as {id, name, choice, source}: the one chosen, or the only one.
function grantedAbility({element,choice}){
 const abilities=pokemonGrants(element).filter(grant=>grant.ability),[id,detail='']=choice?choice.split('|'):element.onPokemon.choice?[]:[abilities[0]?.ability];
 return abilities.some(grant=>grant.ability===id)?[{id,name:'',choice:detail,source:element.name}]:[];
}
// The Pokémon of the Trainer as their prerequisites see them, without what the judged element or its Class changes: it can't qualify itself.
function ownedPokemonFacts(item){
 const always=alwaysOnPokemon(acquiredFeatureIds()).filter(({element})=>element.id!==item?.id&&element.classId!==item?.id);
 return state.pokemon.map(pokemon=>{
  const {types,totals,species,abilities}=pokemonView({...pokemon,form:''},always);
  return {types,totals,speciesId:species?.id,family:familyOf(species),moves:pokemon.moves.map(move=>move.id||move.name),abilityKeywords:abilities.flatMap(({element,outOfRules})=>!outOfRules&&element.keywords||[])};
 });
}
// Everything the sheet shows about a Pokémon, from its record. A species that only another rules version has is still shown, and flagged.
function pokemonView(pokemon,always=alwaysOnPokemon()){
 const link={id:pokemon.speciesId,name:pokemon.speciesName},current=listElement('species',link),species=current||window.PTUVersionEngine.findElement(rulesCatalog,['species'],link);
 const nature=catalogFor('natures').find(entry=>entry.id===pokemon.nature),progress=pokemonEngine.progress(window.PTU_CATALOG.experienceChart,pokemon.experience),{level}=progress;
 const edges=learnedElements('pokeEdge',pokemon.pokeEdges),ruled=edges.filter(edge=>!edge.outOfRules),effects=pokemonEngine.edgeEffects(ruled,species?.baseStats);
 const uses=pokemon.features.map(use=>{const item=listFeature(use.id);return {...use,element:item||window.PTUVersionEngine.findElement(rulesCatalog,['features','grantedFeatures'],use),chosen:item?chosenWith(item):[],outOfRules:!item?.onPokemon};});
 const useResults=pokemonEngine.featureUses(uses.filter(use=>!use.outOfRules),{knows:id=>pokemon.moves.some(move=>move.id===id),levelUp:new Set(Object.values(species?.levelUpMoves||{}).flat())}),constant=always.filter(entry=>concernsSpecies(entry,species)),applied=pokemonEngine.featureEffects([...constant,...useResults.filter(use=>use.active)],level);
 const given=ruled.flatMap(({element})=>(window.PTU_CATALOG.relations.grants[element.id]||[]).filter(grant=>grant.ability).map(grant=>({id:grant.ability,name:'',source:element.name}))).concat(useResults.flatMap(grantedAbility)).filter((ability,index,list)=>![...pokemon.abilities,...list.slice(0,index)].some(own=>own.id===ability.id&&(own.choice||'')===(ability.choice||'')));
 const form=pokemonEngine.sceneForms(species).find(({name})=>name===pokemon.form),formAbility=form&&pokemonEngine.formAbility(form,[...pokemon.abilities,...given],pokemonEngine.abilityOptions(species.abilities),pokemon.formAbility);
 const abilities=learnedElements('ability',[...pokemon.abilities,...given,...(formAbility?.ability?[{...formAbility.ability,name:'',source:form.name}]:[])]);
 const raised=Object.fromEntries(STAT_NAMES.map(stat=>[stat,effects.baseStats+applied.stats[stat]]));for(const [id,count] of Object.entries(pokemon.vitamins)){const stat=listElement('item',{id})?.baseStat;if(stat)raised[stat]=(raised[stat]||0)+count;}
 const stats=pokemonEngine.changeStats(pokemonEngine.stats({baseStats:species?.baseStats,nature,raised,statPoints:pokemon.statPoints}),form?.statChanges),totals=Object.fromEntries(STAT_NAMES.map(name=>[name,stats[name].total]));
 const maxHp=pokemonEngine.hitPoints(level,totals.HP),name=species?.name||pokemon.speciesName;
 return {
  pokemon,edges,effects,uses,useResults,constant,applied,abilities,species,form,formAbility,name,outOfRules:!current,types:pokemonEngine.changeTypes(form?.types||species?.types||[],applied.types),nature,progress,level,stats,totals,maxHp,
  hp:pokemonEngine.currentHitPoints(maxHp,pokemon),hpLimit:pokemonEngine.injuredHitPoints(maxHp,pokemon.injuries),evasion:pokemonEngine.evasion(totals,abilities.reduce((sum,{element,outOfRules})=>sum+(!outOfRules&&element.evasionBonus||0),0)),
  points:pokemonEngine.statPoints(level)+effects.statPoints,used:STAT_NAMES.reduce((sum,stat)=>sum+stats[stat].added,0)
 };
}
// The same Pokémon once the Scene is over: what is judged or bought for good ignores its form.
function lastingView(view){return view.form?pokemonView({...view.pokemon,form:''}):view;}
// A species, then those it evolved from, the latest first.
function lineage(species){const stage=speciesStage(species);return species?[species,...species.evolution.filter(step=>step.stage<stage).reverse().flatMap(evolutionEntries)]:[];}
// What a Pokémon can learn and what it knows. Only worked out for the one shown.
function pokemonLearning(view){
 const {pokemon,species,level,abilities,effects,edges,useResults,applied}=view,lists=pokemonEngine.moveSources(species?[...lineage(species),...lessonLists(effects.lessons)]:[],level),options=pokemonEngine.abilityOptions(species?.abilities);
 const connected=abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection).map(({element})=>{const move=listElement('move',{name:element.connection});return {id:move.id,name:move.name,ability:element.name,free:effects.freeConnections.includes(element.id)};});
 const lessons=featureLessons(useResults,lists),limit=pokemonEngine.inheritanceLimit(level,pokemon.firstInheritance),usual=pokemon.moves.map(({id})=>id).filter(id=>!lessons.has(id)&&!connected.some(move=>move.id===id));
 const sources=pokemonEngine.inheritMoves(lists,pokemon.inheritance,usual,limit),moves=pokemonEngine.movePlan(sources,pokemon.moves,connected.filter((move,index)=>connected.findIndex(({id})=>id===move.id)===index),lessons,applied.freeMoves);
 const entries=learnedElements('move',moves.entries).map(entry=>entry.element&&applied.moveTypes[entry.id]?{...entry,element:{...entry.element,type:applied.moveTypes[entry.id]}}:entry),created=useResults.filter(({element,active,choice})=>element.onPokemon.createsMove&&active&&choice),boosters=Object.entries(pokemon.vitamins).reduce((sum,[id,count])=>sum+(count&&listElement('item',{id})?.tutorPoints||0),0);
 const learning={
  sources,options,moves:{...moves,entries,created,count:moves.count+created.filter(({element})=>!element.onPokemon.freesMove).length,taught:moves.taught+created.length,limit:pokemonEngine.MOVE_LIMIT+applied.moveLimit,taughtLimit:pokemonEngine.TAUGHT_LIMIT+applied.taughtLimit},
  inherited:{count:moves.entries.filter(({group,feature,ability})=>group==='inherited'&&!feature&&!ability).length,limit},
  abilities:pokemonEngine.abilityPlan(options,abilities,level,effects.abilitySlots+applied.abilitySlots),capabilities:pokemonCapabilities(view,entries),
  skills:pokemonEngine.skillRolls(species?.skills,pokemon.skills,pokemon.background,effects.skills),
  tutor:pokemonEngine.tutorLedger(level,pokemon,{given:boosters,edges,uses:useResults,tmMoves:tmMovesKnown(entries)})
 };
 return {...learning,automaticEdges:automaticEdges(view,learning)};
}
// The Moves known that come from a TM. One taught by a Feature was paid with it.
function tmMovesKnown(entries){return entries.filter(({group,feature})=>!feature&&(group==='tm'||group==='tmTutor')).length;}
// Every list that has a Move, the best way to learn it first.
function moveGroups(source){return source?[source.group,...(source.also||[])]:[];}
// The Moves that Features taught: Map id → {feature, natural}.
function featureLessons(used,sources){
 return new Map(used.filter(use=>use.active&&taughtMove(use)).map(use=>{const {natural}=use.element.onPokemon,id=taughtMove(use);return [id,{feature:use.element.name,natural:Array.isArray(natural)?moveGroups(sources.get(id)).some(group=>natural.includes(group)):Boolean(natural)}];}));
}
// The Move that a use of a Feature teaches, if it does.
function taughtMove({element,choice}){const of=element?.onPokemon?.choice?.of;return of==='learn'||(of==='grant'&&pokemonGrants(element).some(({move})=>move===choice))?choice:'';}
// The Poké Edges that a Feature of the Trainer gives to each Pokémon that qualifies (Pusher, Core p. 147), with their Capabilities.
function automaticEdges(view,learning){
 return view.constant.flatMap(({element:{id,name}})=>(window.PTU_CATALOG.relations.grants[id]||[]).filter(grant=>grant.pokeEdge&&grant.ifQualified).map(grant=>({element:listElement('pokeEdge',{id:grant.pokeEdge}),source:name})))
  .filter(({element})=>!view.edges.some(edge=>edge.id===element.id)&&pokeEdgeStatus(element,1,view,learning).ok)
  .map(entry=>{for(const {capability} of window.PTU_CATALOG.relations.grants[entry.element.id]||[])if(capability)learning.capabilities.added.set(capability,[entry.element.name]);return entry;});
}
// Underdog's Lessons opens one Move of a Final Evolution as if learned by Level, and its TM and Tutor lists (Core p. 205).
function lessonLists(lessons){
 return lessons.map(({species:id,move})=>{
  const species=listElement('species',{id}),at=Object.entries(species?.levelUpMoves||{}).find(([,ids])=>ids.includes(move))?.[0];
  return species&&{name:species.name,levelUpMoves:at?{[at]:[move]}:{},tmMoves:species.tmMoves,tutorMoves:species.tutorMoves,tmTutorMoves:species.tmTutorMoves,heartScaleMoves:species.heartScaleMoves};
 }).filter(Boolean);
}
// Capabilities of a Pokémon. figures: {id: value}. special: the links its species prints, and added: Map of the others → what gives them for good.
function pokemonCapabilities({species,abilities,effects,edges,constant},moves){
 const owned=[...abilities,...moves].filter(({outOfRules})=>!outOfRules).map(({element})=>element),special=species?.specialCapabilities||[],printed=new Set(special.map(link=>link.capability||link)),added=new Map();
 const give=(id,source)=>{if(!printed.has(id))added.set(id,[...(added.get(id)||[]),source]);};
 for(const element of owned)for(const {capability,temporary} of element.capabilities||[])if(!temporary)give(capability,element.name);
 for(const {element,outOfRules} of edges)if(!outOfRules)for(const {capability} of window.PTU_CATALOG.relations.grants[element.id]||[])if(capability)give(capability,element.name);
 for(const {element} of constant)for(const {capability} of pokemonGrants(element))if(capability)give(capability,element.name);
 const ids=Object.fromEntries(catalogFor('capabilities').filter(({value})=>value).map(({id,value})=>[value,id]));
 return {figures:pokemonEngine.capabilityFigures(species?.capabilities,owned,ids,effects.capabilities),special,added};
}
// Where a Move comes from, for its card and for the list of those to learn.
function moveOrigin({group,at,species,ability,feature},view){
 const label={level:at==='Evo'?'On Evolution':`Level ${at}`,later:`Level ${at}`,inherited:'Inheritance Move',egg:'Egg Move',heartScale:'Heart Scale Move',tm:'TM/HM',tutor:'Tutor',tmTutor:'TM/Tutor'}[group];
 return ability||feature?`By ${ability||feature}`:label?label+(species&&species!==view.species?.name?` (${species})`:''):'Other source';
}
// Figures of a Move used by a Pokémon of these Types.
function pokemonMoveLine(move,{types,effects}){
 const ac=typeof move.ac==='number'?move.ac+(effects.ac[move.id]||0):move.ac;
 const {value,stab}=pokemonEngine.damageBase(move,types),dice=window.PTU_CATALOG.damageChart[value]?.dice;
 return [ac&&`AC ${ac}`,value&&`DB ${value}${dice?` (${dice})`:''}${stab?' with STAB':''}`,move.range].filter(Boolean).join(' · ');
}
