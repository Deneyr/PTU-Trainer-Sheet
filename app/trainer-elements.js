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
// What the Features and Edges of the Trainer give them for good: [{…link, element, source}], with the name of each one.
// temporary: also what they only give for a time.
function trainerLinks(kind,temporary=false){
 const names=new Set(state.edges.map(entry=>nameKey(entry?.name)));
 const edges=catalogFor('edges').filter(edge=>names.has(nameKey(edge.name)));
 const isOwned=link=>link.element&&link.chosen&&!link.pokemon&&(temporary||!link.temporary);
 return [...edges,...[...ownedFeatureIds()].map(listFeature)].flatMap(item=>
  elementsOf(kind,item).filter(isOwned).map(link=>({...link,source:item.name})));
}
// Abilities or Moves of the Trainer: Map of each one → names of the Features and Edges giving it.
function trainerElements(kind){
 const owned=new Map();
 trainerLinks(kind).forEach(({element,source})=>owned.set(element,[...new Set([...(owned.get(element)||[]),source])]));
 return owned;
}
function trainerAbilities(){return trainerElements('ability');}
// Moves the Trainer learns, with those that the keyword Connection of an Ability teaches (Core p. 310).
function trainerMoves(){
 const moves=trainerElements('move');
 for(const ability of trainerAbilities().keys()){
  const move=ability.connection&&listElement('move',{name:ability.connection});
  if(move)moves.set(move,[...(moves.get(move)||[]),ability.name]);
 }
 return moves;
}
// Special Capabilities of the Trainer: Map of each one → {sources, terrains}, from Features, Edges, Abilities, Moves and equipped gear.
// Those that last for a time are only shown in the rules.
function trainerSpecialCapabilities(){
 const owned=new Map(),lasting=(links,source)=>
  (links||[]).filter(link=>!link.temporary).map(link=>({...link,element:listElement('capability',{id:link.capability}),source}));
 const given=[
  ...trainerLinks('capability'),
  ...[...trainerAbilities().keys(),...trainerMoves().keys()].flatMap(({capabilities,name})=>lasting(capabilities,name)),
  ...equippedGear().flatMap(({card,item})=>lasting(item?.equipped?.capabilities,card.name))
 ];
 for(const {element,terrains,source} of given){
  // The terrains of a Naturewalk may still have to be chosen.
  if(terrains&&!terrains.length)continue;
  const known=owned.get(element)||{sources:[],terrains:[]};
  owned.set(element,{sources:[...new Set([...known.sources,source])],terrains:[...new Set([...known.terrains,...(terrains||[])])]});
 }
 return owned;
}
// Whether the Trainer has a Special Capability: undefined when it is only for a time.
function trainerHasCapability(name){
 if([...trainerSpecialCapabilities().keys()].some(element=>element.name===name))return true;
 return trainerLinks('capability',true).some(({element})=>element.name===name)?undefined:false;
}
function capabilityLabel(capability,terrains=[]){return capability.name+(terrains.length?` (${terrains.join(', ')})`:'');}

function isKnownMove(name){
 const {learned,written}=knownMoves();
 return [...learned,...written].some(move=>sameName(move.name,name));
}
// learned: from the sheet. written: those of the equipped Weapons and the ones entered by hand; without a Frequency when unknown.
function knownMoves(){
 const learned=[...trainerMoves().keys()],typed=(state.trainerMoves||[]).map(move=>String(move.name||'').trim());
 const names=[...weaponMoves().map(({move})=>move.name),...typed].filter(Boolean);
 const isFirst=(move,index,list)=>list.findIndex(other=>sameName(other.name,move.name))===index;
 const written=names.map(name=>listElement('move',{name})||{name}).filter((move,index,list)=>!learned.includes(move)&&isFirst(move,index,list));
 return {learned,written};
}
