// The Abilities, Moves and Special Capabilities of the Trainer, worked out from what gives them.

// Abilities, Moves, Capabilities or Poké Edges of an element with what is chosen for it on the sheet. A Class Feature has the options of its Class.
function elementsOf(kind,item){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),isRoot=cls&&classRootFeature(cls)?.id===item.id;
 const entries=state.features.filter(entry=>featureOf(entry)?.id===item.id),ofClass=chosenInClass(cls);
 const links=window.PTUFeatureEngine.linkedElements(kind,{
  choice:(isRoot?cls:item).choice,grants:window.PTU_CATALOG.relations?.grants?.[item.id],ofClass,
  own:isRoot?ofClass:chosenInFeature(item),
  rank:Math.max(1,...entries.map(entry=>window.PTUFeatureEngine.rankOf(item,entry)))
 });
 return links.map(link=>({...link,...(link.terrains==='chosen'&&{terrains:ofClass}),element:listElement(kind,link)}));
}
// Names of the options chosen in every entry of a Class, or of a Feature.
function chosenInClass(cls){
 const entries=cls?state.classes.filter(entry=>classOf(entry)?.id===cls.id):[];
 return entries.flatMap(entry=>classChoiceOptions(cls,entry)).map(({name})=>name);
}
function chosenInFeature(item){
 if(!item.choice)return [];
 return state.features.filter(entry=>featureOf(entry)?.id===item.id).flatMap(entry=>classChoiceOptions(item,entry)).map(({name})=>name);
}
// The Edges and Features of the Trainer, as the catalogue has them.
function edgesAndFeatures(){
 const names=new Set(state.edges.map(entry=>nameKey(entry?.name)));
 return [...catalogFor('edges').filter(edge=>names.has(nameKey(edge.name))),...[...ownedFeatureIds()].map(listFeature)];
}
// What the Features and Edges of the Trainer give them for good: [{…link, element, source}], with the name of each one.
// byWeapon: given by a Feature with the tag [Weapon].
// temporary: also what they only give for a time.
function trainerLinks(kind,temporary=false){
 const links=edgesAndFeatures().flatMap(item=>elementsOf(kind,item).map(link=>({...link,source:item.name,byWeapon:item.tags?.includes('Weapon')})));
 return window.PTUTrainerEngine.ownedLinks(links,{temporary});
}
// The same from the gear worn, with the name of its card. It never meets a prerequisite (decided by the user).
function gearLinks(kind){
 return equipmentEffects().given.filter(given=>given.kind===kind).map(given=>({...given,element:listElement(kind,given)}))
  .filter(({element})=>element);
}
// Abilities or Moves of the Trainer: Map of each one → names of the Features, Edges and gear giving it.
// withGear: false for the prerequisites, which only read what the Trainer has for good.
function trainerElements(kind,withGear=true){
 return window.PTUTrainerEngine.elementSources([...trainerLinks(kind),...(withGear?gearLinks(kind):[])]);
}
function trainerAbilities(withGear=true){return trainerElements('ability',withGear);}
// Moves the Trainer learns, with those that the keyword Connection of an Ability teaches.
function trainerMoves(withGear=true){
 const moveNamed=name=>listElement('move',{name});
 return window.PTUTrainerEngine.withConnections(trainerElements('move',withGear),trainerAbilities(withGear).keys(),moveNamed);
}
// A Move with the Damage Base of its user. given: the `stab` of the Features and Abilities of this user, if any.
function withStab(move,types,given){
 const {value,stab}=pokemonEngine.damageBase(move,types,given.filter(Boolean));
 return {...move,damageBase:value,stab};
}
// What gives STAB to the Trainer, who has no Type: Features such as Type Expertise (Core p. 63), and Abilities.
function trainerStab(){
 const given=edgesAndFeatures().filter(({stab})=>stab).map(item=>
  item.stab.types==='chosen'?{...item.stab,types:chosenInFeature(item)}:item.stab);
 return [...given,...[...trainerAbilities().keys()].map(({stab})=>stab)];
}
// The Moves that only Features with the tag [Weapon] or Weapons teach: like those of a Weapon, they never have STAB (Core p. 287).
function movesTaughtByWeapon(){
 const links=[...trainerLinks('move'),...gearLinks('move')].filter(({byWeapon})=>byWeapon);
 const isByWeapon=(move,name)=>links.some(({element,source})=>element===move&&source===name);
 return new Set([...trainerMoves()].filter(([move,sources])=>sources.every(name=>isByWeapon(move,name))).map(([move])=>move));
}
// Special Capabilities of the Trainer: Map of each one → {sources, terrains}, from Features, Edges, Abilities, Moves and equipped gear.
// Those that last for a time are only shown in the rules.
function trainerSpecialCapabilities(withGear=true){
 const lasting=(links,source)=>
  (links||[]).filter(link=>!link.temporary).map(link=>({...link,element:listElement('capability',{id:link.capability}),source}));
 return window.PTUTrainerEngine.specialCapabilities([
  ...trainerLinks('capability'),
  ...[...trainerAbilities(withGear).keys(),...trainerMoves(withGear).keys()].flatMap(({capabilities,name})=>lasting(capabilities,name)),
  ...(withGear?gearLinks('capability'):[])
 ]);
}
// Whether the Trainer has a Special Capability, for a prerequisite: undefined when it is only for a time.
function trainerHasCapability(name){
 const lasting=[...trainerSpecialCapabilities(false).keys()],temporary=trainerLinks('capability',true).map(({element})=>element);
 return window.PTUTrainerEngine.hasCapability(name,lasting,temporary);
}
function capabilityLabel(capability,terrains=[]){return capability.name+(terrains.length?` (${terrains.join(', ')})`:'');}

function isKnownMove(name){
 const {learned,written}=knownMoves();
 return [...learned,...written].some(move=>sameName(move.name,name));
}
// For the prerequisites, without what the gear gives. learned: from the sheet.
// written: those of the equipped Weapons and the ones entered by hand; without a Frequency when unknown.
function knownMoves(){
 const typed=(state.trainerMoves||[]).map(move=>String(move.name||'').trim());
 const names=[...weaponMoves().map(({move})=>move.name),...typed].filter(Boolean);
 return window.PTUTrainerEngine.knownMoves([...trainerMoves(false).keys()],names.map(name=>listElement('move',{name})||{name}));
}