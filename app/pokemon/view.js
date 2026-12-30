// The Pokémon of the Trainer. state.pokemon holds the records, and state.pokemonParty and state.pokemonStorage the places, by id.
const pokemonEngine=window.PTUPokemonEngine;
const STORAGE_BOX_SIZE=30;
let selectedPokemonId='';
let selectedStorageBoxIndex=0;
function pokemonRoster(){return {pokemon:state.pokemon,party:state.pokemonParty,storage:state.pokemonStorage};}
function setPokemonRoster({pokemon,party,storage}){
 state.pokemon=pokemon;
 state.pokemonParty=party;
 state.pokemonStorage=storage;
}
function normalizePokemonRoster(){
 setPokemonRoster(pokemonEngine.normalizeRoster(pokemonRoster()));
 state.eggs=pokemonEngine.normalizeEggs(state.eggs);
}
function pokemonById(id){return state.pokemon.find(pokemon=>pokemon.id===id);}
function selectedPokemon(){return pokemonById(selectedPokemonId)||pokemonById(state.pokemonParty[0])||state.pokemon[0];}
function natureLabel(nature){
 const changes=Object.entries(pokemonEngine.natureChanges(nature)).map(([stat,amount])=>`${amount>0?'+':'−'}${STAT_LABELS[stat]}`);
 return `${nature.name} (${changes.join(', ')||'neutral'})`;
}
// The Abilities, Moves and Poké Edges of a record with their rules. One that only another rules version has is still shown, and flagged.
function learnedElements(kind,links){
 const list={move:'moves',ability:'abilities',pokeEdge:'pokeEdges'}[kind];
 return links.map(link=>{
  const current=listElement(kind,link);
  return {...link,element:current||window.PTUVersionEngine.findElement(rulesCatalog,[list],link),outOfRules:!current};
 });
}

// ---------- Features that change the Pokémon of the Trainer

// Options chosen on the sheet with the Class of a Feature, or with the Feature itself.
function chosenWith(item,entries=entriesOfFeature(item)){
 const cls=catalogFor('classes').find(entry=>entry.id===item.classId);
 if(cls)return state.classes.filter(entry=>classOf(entry)?.id===cls.id).flatMap(entry=>classChoiceOptions(cls,entry)).map(option=>option.name);
 return entries.map(entry=>entry.choice).filter(Boolean);
}
// The Features and the Edges of the Trainer that always change their Pokémon: [{element, chosen}]. owned: the ids of the Features.
function alwaysOnPokemon(owned){
 const isAlways=item=>item?.onPokemon?.always,edges=new Set(state.edges.map(({name})=>listElement('edge',{name})).filter(isAlways));
 return [
  ...[...owned].map(listFeature).filter(isAlways).map(element=>({element,chosen:chosenWith(element)})),
  ...[...edges].map(element=>({element,chosen:[]}))
 ];
}
// With those that the gear worn gives.
function activeOnPokemon(){
 const ofGear=gearElements().filter(({item})=>item.onPokemon?.always).map(({item,entry})=>({element:item,chosen:chosenWith(item,[entry])}));
 return [...alwaysOnPokemon(ownedFeatureIds()),...ofGear];
}
// What an element of the catalogue gives (relations.grants).
function grantsOf(id){return window.PTU_CATALOG.relations.grants[id]||[];}
// Abilities, Moves and Capabilities that a Feature gives to a Pokémon for good. With a [Branch] Class, only those of the chosen options.
function pokemonGrants(item,chosen=[]){return pokemonEngine.pokemonGrants(grantsOf(item.id),chosen);}
// The Pokémon of the Trainer as their prerequisites see them, without what the judged element or its Class changes: it can't qualify itself.
function ownedPokemonFacts(item){
 const always=alwaysOnPokemon(acquiredFeatureIds()).filter(({element})=>element.id!==item?.id&&element.classId!==item?.id);
 return state.pokemon.map(pokemon=>pokemonEngine.prerequisiteFacts(pokemonView({...pokemon,form:''},always),pokemon));
}

// ---------- What the sheet shows about a Pokémon

// Everything the sheet shows about a Pokémon, from its record. A species that only another rules version has is still shown, and flagged.
function pokemonView(pokemon,always=activeOnPokemon()){
 const link={id:pokemon.speciesId,name:pokemon.speciesName},current=listElement('species',link);
 const species=current||window.PTUVersionEngine.findElement(rulesCatalog,['species'],link);
 const nature=catalogFor('natures').find(entry=>entry.id===pokemon.nature);
 const progress=pokemonEngine.progress(window.PTU_CATALOG.experienceChart,pokemon.experience),{level}=progress;
 const edges=learnedElements('pokeEdge',pokemon.pokeEdges),ruled=edges.filter(edge=>!edge.outOfRules);
 const effects=pokemonEngine.edgeEffects(ruled,species?.baseStats);
 const {uses,useResults,constant,applied}=featureEffectsOn(pokemon,species,level,always);
 const given=pokemonEngine.givenAbilities(pokemon,ruled,useResults,grantsOf);
 const form=pokemonEngine.sceneForms(species).find(({name})=>name===pokemon.form);
 const natural=form&&pokemonEngine.abilityOptions(species.abilities);
 const formAbility=form&&pokemonEngine.formAbility(form,[...pokemon.abilities,...given],natural,pokemon.formAbility);
 const fromForm=formAbility?.ability?[{...formAbility.ability,name:'',source:form.name}]:[];
 const abilities=learnedElements('ability',[...pokemon.abilities,...given,...fromForm]);
 const raised=pokemonEngine.raisedBaseStats(pokemon,effects,applied,id=>listElement('item',{id})?.baseStat);
 const figures=pokemonEngine.figures({pokemon,species,nature,form,level,raised,effects,abilities});
 const name=species?.name||pokemon.speciesName;
 return {
  pokemon,edges,effects,uses,useResults,constant,applied,abilities,species,form,formAbility,name,outOfRules:!current,
  types:pokemonEngine.changeTypes(form?.types||species?.types||[],applied.types),nature,progress,level,...figures,
  contest:pokemonEngine.contest(pokemon,level,figures.totals,applied),
  seen:pokemonEngine.seenFrom(pokemon.seenLevel,level),
  relations:{freed:effects.freed,inflated:applied.inflated,out:window.PTU_CATALOG.pokemonRules.outOfBaseRelations}
 };
}
// What the Features of the Trainer change on a Pokémon: those used on it, and those that always apply to its species.
function featureEffectsOn(pokemon,species,level,always){
 const uses=pokemon.features.map(use=>{
  const item=listFeature(use.id);
  const element=item||window.PTUVersionEngine.findElement(rulesCatalog,['features','grantedFeatures'],use);
  return {...use,element,chosen:item?chosenWith(item):[],outOfRules:!item?.onPokemon};
 });
 const useResults=pokemonEngine.featureUses(uses.filter(use=>!use.outOfRules),{
  knows:id=>pokemon.moves.some(move=>move.id===id),levelUp:new Set(Object.values(species?.levelUpMoves||{}).flat())
 });
 const constant=always.filter(entry=>pokemonEngine.concernsSpecies(entry,species));
 const applied=pokemonEngine.featureEffects([...constant,...useResults.filter(use=>use.active)],level);
 return {uses,useResults,constant,applied};
}
// The same Pokémon once the Scene is over: what is judged or bought for good ignores its form.
function lastingView(view){return view.form?pokemonView({...view.pokemon,form:''}):view;}
// A species, then those it evolved from, the latest first.
function lineage(species){
 const stage=speciesStage(species);
 return species?[species,...species.evolution.filter(step=>step.stage<stage).reverse().flatMap(evolutionEntries)]:[];
}

// ---------- What a Pokémon can learn

// What the player still has to choose for a Pokémon (Core p. 202): Stat points to spend, Ability slots open, and the Moves learned
// by the Levels it gained since `seen`.
function pokemonChoicesLeft({species,level,seen,points,used},{abilities,moves}){
 return pokemonEngine.choicesLeft({species,level,seen,points,used,abilitiesOpen:abilities.open.length,known:moves.entries});
}
// What a Pokémon can learn and what it knows. Only worked out for the one shown.
function pokemonLearning(view){
 const {pokemon,species,level,abilities,effects,edges,useResults,applied}=view;
 const lessonSpecies=pokemonEngine.lessonLists(effects.lessons,id=>listElement('species',{id}));
 const lists=pokemonEngine.moveSources(species?[...lineage(species),...lessonSpecies]:[],level);
 const options=pokemonEngine.abilityOptions(species?.abilities);
 const connected=pokemonEngine.connectedMoves(abilities,effects,name=>listElement('move',{name}));
 const lessons=pokemonEngine.featureLessons(useResults,lists,grantsOf),limit=pokemonEngine.inheritanceLimit(level,pokemon.firstInheritance);
 const usual=pokemon.moves.map(({id})=>id).filter(id=>!lessons.has(id)&&!connected.some(move=>move.id===id));
 const sources=pokemonEngine.inheritMoves(lists,pokemon.inheritance,usual,limit);
 const unique=connected.filter((move,index)=>connected.findIndex(({id})=>id===move.id)===index);
 const moves=pokemonEngine.movePlan(sources,pokemon.moves,unique,lessons,applied.freeMoves);
 // A Feature may change the Type of a Move.
 const entries=learnedElements('move',moves.entries).map(entry=>
  entry.element&&applied.moveTypes[entry.id]?{...entry,element:{...entry.element,type:applied.moveTypes[entry.id]}}:entry);
 const created=useResults.filter(({element,active,choice})=>element.onPokemon.createsMove&&active&&choice);
 const boosters=Object.entries(pokemon.vitamins).reduce((sum,[id,count])=>sum+(count&&listElement('item',{id})?.tutorPoints||0),0);
 const learning={
  sources,options,
  moves:{
   ...moves,entries,created,count:moves.count+created.filter(({element})=>!element.onPokemon.freesMove).length,
   taught:moves.taught+created.length,limit:pokemonEngine.MOVE_LIMIT+applied.moveLimit,taughtLimit:pokemonEngine.TAUGHT_LIMIT+applied.taughtLimit
  },
  inherited:{count:moves.entries.filter(({group,feature,ability})=>group==='inherited'&&!feature&&!ability).length,limit},
  abilities:pokemonEngine.abilityPlan(options,abilities,level,effects.abilitySlots+applied.abilitySlots),
  capabilities:pokemonCapabilities(view,entries),
  skills:pokemonEngine.skillRolls(species?.skills,pokemon.skills,pokemon.background,effects.skills),
  tutor:pokemonEngine.tutorLedger(level,pokemon,{given:boosters,edges,uses:useResults,tmMoves:pokemonEngine.tmMovesKnown(entries)})
 };
 return {...learning,automaticEdges:automaticEdges(view,learning)};
}
// The Move that a use of a Feature teaches, if it does.
function taughtMove(use){return pokemonEngine.taughtMove(use,grantsOf(use.element?.id));}
// The Poké Edges that a Feature of the Trainer gives to each Pokémon that qualifies (Pusher, Core p. 147), with their Capabilities.
function automaticEdges(view,learning){
 return view.constant.flatMap(({element:{id,name}})=>grantsOf(id).filter(grant=>grant.pokeEdge&&grant.ifQualified)
  .map(grant=>({element:listElement('pokeEdge',{id:grant.pokeEdge}),source:name})))
  .filter(({element})=>!view.edges.some(edge=>edge.id===element.id)&&pokeEdgeStatus(element,1,view,learning).ok)
  .map(entry=>{
   for(const {capability} of grantsOf(entry.element.id))if(capability)learning.capabilities.added.set(capability,[entry.element.name]);
   return entry;
  });
}
// Capabilities of a Pokémon: see capabilitiesOf() of the engine.
function pokemonCapabilities(view,moves){
 const figureIds=Object.fromEntries(catalogFor('capabilities').filter(({value})=>value).map(({id,value})=>[value,id]));
 return pokemonEngine.capabilitiesOf(view,moves,grantsOf,figureIds);
}
// Where a Move comes from, for its card and for the list of those to learn.
function moveOrigin({group,at,species,ability,feature},view){
 const label={
  level:at==='Evo'?'On Evolution':`Level ${at}`,later:`Level ${at}`,inherited:'Inheritance Move',egg:'Egg Move',heartScale:'Heart Scale Move',
  tm:'TM/HM',tutor:'Tutor',tmTutor:'TM/Tutor'
 }[group];
 if(ability||feature)return `By ${ability||feature}`;
 return label?label+(species&&species!==view.species?.name?` (${species})`:''):'Other source';
}
// A Move with the figures of the Pokémon that uses it: its Damage Base with STAB, and its AC with what its Poké Edges change.
function pokemonMove(move,{types,effects,abilities}){
 const ac=typeof move.ac==='number'?move.ac+(effects.ac[move.id]||0):move.ac;
 return {...withStab(move,types,abilities.map(({element})=>element?.stab)),ac};
}
