// Judges prerequisites with what the sheet knows. The conditions themselves are in prerequisite-engine.js.
// scope: Class entry the judged element belongs to, if any. knownIds: owned Features, when already computed.
function prerequisiteContext(cls,scope,knownIds){
 const item=(type,id)=>catalogFor(type).find(x=>x.id===id);
 const acquired=(list,id,type)=>list.find(entry=>entry.featureId===id||!entry.featureId&&sameName(entry.name,item(type,id)?.name));
 const inSameScope=()=>state.features.filter(entry=>inScope(featureOf(entry),entry,scope));
 const edgeChoice=({type,choice,selectedType})=>String(type||choice||selectedType||'').trim();
 let ownedIds=knownIds;
 const owned=()=>ownedIds??=ownedFeatureIds(scope);
 return {
  hasFeature:id=>owned().has(id),
  featureName:id=>listFeature(id)?.name||id,
  featureRank:id=>window.PTUFeatureEngine.rankOf(listFeature(id),acquired(inSameScope(),id,'features')),
  hasEdge:id=>Boolean(acquired(state.edges,id,'edges')),
  edgeName:id=>item('edges',id)?.name||id,
  edgeChoices:id=>state.edges.filter(edge=>acquired([edge],id,'edges')).map(edgeChoice).filter(Boolean),
  edgeChoiceIsText:id=>Boolean(item('edges',id)?.choice?.text),
  skillNames:SKILLS.map(([name])=>name),
  skillRank:rank,
  trainerLevel:state.level,
  className:id=>item('classes',id)?.name||id,
  classFeatureCount:id=>classFeatureCount(id,scope),
  // A Feature taken in two specializations is two Features.
  taggedFeatureCount:(tag,except=[])=>{
   const isCounted=item=>item?.tags?.includes(tag)&&!except.includes(item.id);
   const ids=[...(knownIds||ownedFeatureIds())].filter(id=>isCounted(listFeature(id)));
   const repeated=state.features.filter(entry=>entry.specialization&&isCounted(featureOf(entry))).map(entry=>featureOf(entry).id);
   return ids.length+repeated.length-new Set(repeated).size;
  },
  statValue:name=>allocatedStatValue(name)+statFeatureBonuses()[name],
  knownMoves,
  chosenOptions:id=>{
   const cls=item('classes',id),entry=state.classes.find(({name})=>sameName(name,cls.name)),{label,plural=`${label}s`}=cls.choice;
   return {names:classChoiceOptions(cls,entry).map(option=>option.name),label,plural,allowed:choiceCount(cls,entry)};
  },
  // Types of the Trainer's Type-Linked Classes. open: one of them has no Type yet.
  linkedTypes:()=>{
   const typesOf=(cls,entry)=>cls.linkedType==='chosen'?classChoiceOptions(cls,entry).map(option=>option.name):[cls.linkedType];
   const lists=state.classes.filter(entry=>classOf(entry)?.linkedType).map(entry=>typesOf(classOf(entry),entry));
   return {types:lists.flat(),open:lists.some(list=>!list.length)};
  },
  classChoices:id=>{
   const other=item('classes',id),entries=state.classes.filter(entry=>classOf(entry)?.id===id);
   return {taken:entries.length,options:entries.flatMap(entry=>classChoiceOptions(other,entry)),all:other.choice?.options||[]};
  },
  specialization:window.PTUSpecializationEngine.isBranch(cls)
   ?{label:cls.choice.label,count:cls.choice.count||1,options:classChoiceOptions(cls,scope)}
   :null
 };
}
// Conditions of a catalogue item up to the given Rank; each Rank also requires the previous ones.
function prerequisiteConditions(item,targetRank=1){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{};
 if(requires?.[item?.id])return requires[item.id];
 return Object.entries(requiresByRank?.[item?.id]||{}).filter(([number])=>Number(number)<=targetRank).flatMap(([,conditions])=>conditions);
}
// context.scope: Class entry the item is judged in; needed for what a [Branch] Class repeats.
function prereqStatus(item,context={}){
 const {evaluate,RANKS:ranks}=window.PTUPrerequisiteEngine;
 const entry=state.features.find(one=>one.featureId&&one.featureId===item?.id&&inScope(item,one,context.scope));
 const cls=catalogFor('classes').find(({id})=>id===(item?.classId||item?.id));
 const scope=context.scope||(item?.classId?classEntryOf(item,entry):undefined);
 const {waive,requires}='waive' in context?context:acquisitionContext(entry,item);
 const conditions=waive==='all'?[]:requires||prerequisiteConditions(item,Math.max(1,Number(context.rank||entry?.rank)||1));
 const evaluation=prerequisiteContext(cls,scope,context.ownedIds);
 evaluation.ownChoices=item?.choice&&entry?classChoiceOptions(item,entry).map(option=>option.name):[];
 if(waive==='skills')evaluation.skillRank=()=>ranks.length;
 evaluation.ownedPokemon=()=>state.pokemon?.length?ownedPokemonFacts(item):undefined;
 evaluation.speciesName=id=>catalogFor('species').find(species=>species.id===id)?.name;
 return evaluate({all:conditions},evaluation);
}
// Whether a Feature gives another one, directly or as an option.
function givesFeature(source,id){
 const grants=window.PTU_CATALOG.relations?.grants?.[source.id]||[],options=(source.picks||[]).flatMap(pick=>pick.features||[]);
 return grants.some(grant=>grant.feature===id)||options.some(option=>option===id||option.feature===id);
}
// Features this item depends on. Links needed only from Rank 2 upwards are marked RANK.
function prerequisiteLinks(item){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{};
 const links=conditions=>window.PTUPrerequisiteEngine.featureLinks({all:conditions});
 const ofRank=([number,conditions])=>links(conditions).map(link=>Number(number)>1?{...link,rank:Number(number),operator:'RANK'}:link);
 return [...links(requires?.[item.id]||[]),...Object.entries(requiresByRank?.[item.id]||{}).flatMap(ofRank)];
}
function prerequisiteList(texts,label,look){
 const items=[...new Set((texts||[]).filter(Boolean))].map(text=>`<strong>${esc(text)}</strong>`);
 return items.length?`<div class="${look}"><span>${label}</span>${items.join('')}</div>`:'';
}
function missingPrerequisiteMarkup(check){return prerequisiteList(check?.missing,'MISSING','prerequisite-missing');}
function prerequisiteReviewMarkup(check){return prerequisiteList(check?.review,'REVIEW','prerequisite-review');}
