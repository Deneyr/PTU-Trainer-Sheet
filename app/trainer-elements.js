// The Abilities, Moves and Special Capabilities of the Trainer, worked out from what gives them.

// Abilities, Moves, Capabilities or Poké Edges of an element with what is chosen for it on the sheet. A Class Feature has the options of its Class.
// entries: those of the Feature. The ones of the gear must be given (gear-entries.js).
function elementsOf(kind,item,entries=entriesOfFeature(item)){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),isRoot=cls&&classRootFeature(cls)?.id===item.id;
 const ofClass=chosenInClass(cls);
 const links=window.PTUFeatureEngine.linkedElements(kind,{
  choice:(isRoot?cls:item).choice,grants:window.PTU_CATALOG.relations?.grants?.[item.id],ofClass,
  own:isRoot?ofClass:chosenInFeature(item,entries),
  rank:Math.max(1,...entries.map(entry=>window.PTUFeatureEngine.rankOf(item,entry)))
 });
 return links.map(link=>({...link,...(link.terrains==='chosen'&&{terrains:ofClass}),element:listElement(kind,link)}));
}
// Names of the options chosen in every entry of a Class, or of a Feature.
function chosenInClass(cls){
 const entries=cls?state.classes.filter(entry=>classOf(entry)?.id===cls.id):[];
 return entries.flatMap(entry=>classChoiceOptions(cls,entry)).map(({name})=>name);
}
function entriesOfFeature(item){return state.features.filter(entry=>featureOf(entry)?.id===item.id);}
function chosenInFeature(item,entries=entriesOfFeature(item)){
 if(!item.choice)return [];
 return entries.flatMap(entry=>classChoiceOptions(item,entry)).map(({name})=>name);
}
// The Edges and Features of the Trainer, as the catalogue has them, without those of the gear (activeElements()).
function edgesAndFeatures(){
 const names=new Set(state.edges.map(entry=>nameKey(entry?.name)));
 return [...catalogFor('edges').filter(edge=>names.has(nameKey(edge.name))),...[...ownedFeatureIds()].map(listFeature)];
}
// What an Edge or a Feature gives: [{…link, element, source}], with its name. byWeapon: it has the tag [Weapon].
function linksFrom(kind,item,entries){
 return elementsOf(kind,item,entries).map(link=>({...link,source:item.name,byWeapon:item.tags?.includes('Weapon')}));
}
// What those of the Trainer give them for good. temporary: also what they only give for a time.
function trainerLinks(kind,temporary=false){
 const links=edgesAndFeatures().flatMap(item=>linksFrom(kind,item));
 return window.PTUTrainerEngine.ownedLinks(links,{temporary});
}
// The same from the gear worn, with the name of its card, and from the Edges and Features it gives. It never meets a prerequisite
// (decided by the user).
function gearLinks(kind){
 const given=equipmentEffects().given.filter(one=>one.kind===kind).map(one=>({...one,element:listElement(kind,one)}));
 const links=gearElements().flatMap(({item,entry})=>linksFrom(kind,item,[entry]));
 return [...given.filter(({element})=>element),...window.PTUTrainerEngine.ownedLinks(links)];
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
 const elements=[...edgesAndFeatures().map(item=>({item})),...gearElements().map(({item,entry})=>({item,entries:[entry]}))];
 const given=elements.filter(({item})=>item.stab).map(({item,entries})=>
  item.stab.types==='chosen'?{...item.stab,types:chosenInFeature(item,entries)}:item.stab);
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
/* Whether the Trainer has a Special Capability, for a Poké Edge. One that a Feature gives for a time is enough: Aura Pulse only comes that
 * way, from the Aura Reader of an Aura Guardian (Core p. 177), and the Poké Edge asks for a Trainer who has it. */
function trainerHasCapability(name){
 const forATime=trainerLinks('capability',true).map(({element})=>element);
 return [...trainerSpecialCapabilities(false).keys(),...forATime].some(element=>element.name===name);
}
function capabilityLabel(capability,terrains=[]){return capability.name+(terrains.length?` (${terrains.join(', ')})`:'');}

function isKnownMove(name){return knownMoves().some(move=>sameName(move.name,name));}
/* For the prerequisites: what the sheet works out, and what is entered by hand and marked as learned for good, as a Move known for a time
 * never qualifies (Core p. 63). What gear gives never does (decided by the user), nor do the Moves of a Weapon. */
function knownMoves(){
 const written=(state.trainerMoves||[]).filter(({name,learned})=>learned&&nameKey(name));
 return window.PTUTrainerEngine.knownMoves(
  [...trainerMoves(false).keys()],written.map(({name})=>listElement('move',{name})||{name:name.trim()}));
}