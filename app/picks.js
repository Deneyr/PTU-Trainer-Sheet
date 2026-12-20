// The elements that a Feature lets the Trainer pick (Elite Trainer, Dilettante…): entries with `grantedBy` and `pick`.
function pickById(featureId,pickId){return listFeature(featureId)?.picks?.find(pick=>pick.id===pickId);}
// scope: Class entry the pick is made in, for those that follow a specialization.
function pickOptions(pick,scope){return window.PTUFeatureEngine.pickOptions(pick,catalogFor(window.PTUFeatureEngine.pickType(pick)),{conditionsOf:prerequisiteConditions,chosen:scope&&{classId:classOf(scope).id,names:specializationNames(scope)}});}
function pickedItem(type,entry){return type==='edges'?catalogFor('edges').find(edge=>sameName(edge.name,entry?.name)):featureOf(entry);}

// A lasting pick also waives the prerequisites of its options when the Trainer takes one later in the usual way (Movement Mastery).
function lastingWaiver(item){
 const pick=item&&[...acquiredFeatureIds()].flatMap(id=>listFeature(id)?.picks||[]).find(pick=>pick.lasting&&pickOptions(pick).some(option=>option.id===item.id));
 return pick?{waive:pick.waive}:{};
}
// Every pick open to the Trainer: [{feature, pick, allowed, entries: [{entry, index}], scope}].
// scope: the Class entry, for a pick made in each specialization of a [Branch] Class.
function pickSources(){
 const {rankOf,pickType,pickAllowance,isPick,followsSpecialization}=window.PTUFeatureEngine,times=new Map();
 const milestones=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='stats').length;
 state.features.forEach(entry=>{const item=featureOf(entry);if(item)times.set(item.id,(times.get(item.id)||0)+rankOf(item,entry));});
 // A [Branch] Class gives its Class Feature once per specialization.
 state.classes.map(classOf).filter(window.PTUSpecializationEngine.isBranch).map(classRootFeature).filter(Boolean).forEach(root=>times.set(root.id,(times.get(root.id)||0)+1));
 ownedFeatureIds().forEach(id=>{if(!times.has(id))times.set(id,1);});
 return [...times].flatMap(([id,count])=>{
  const feature=listFeature(id);
  return (feature.picks||[]).flatMap(pick=>{
   const entries=state[pickType(pick)].map((entry,index)=>({entry,index})).filter(({entry})=>isPick(entry,id,pick.id));
   if(!followsSpecialization(pick))return [{feature,pick,allowed:pickAllowance(pick,count,milestones),entries}];
   return state.classes.filter(scope=>classOf(scope)?.id===feature.classId).map(scope=>({feature,pick,scope,allowed:pickAllowance(pick,1,milestones),entries:entries.filter(({entry})=>classEntryOf(featureOf(entry),entry)===scope)}));
  });
 });
}
// value: id of the picked element, with "::specialization" for a [Branch] Feature. scope: as in pickSources.
function setPick(featureId,pickId,slot,value,scope){
 const source=pickSources().find(source=>source.feature.id===featureId&&source.pick.id===pickId&&source.scope===scope);if(!source)return;
 const [itemId,specialization]=value.split('::'),type=window.PTUFeatureEngine.pickType(source.pick),item=type==='edges'?catalogFor('edges').find(edge=>edge.id===itemId):listFeature(itemId),current=source.entries[slot];
 if(item){
  const link={grantedBy:featureId,pick:pickId},entry=type==='edges'?{name:item.name,...link}:{name:item.name,featureId:item.id,...(item.classId?{classId:item.classId,className:item.className}:{}),...(specialization?{specialization}:{}),level:state.level,...link};
  if(current)state[type][current.index]=entry;else state[type].push(entry);
 }else if(current)state[type].splice(current.index,1);
 prunePicks();
}
// A pick that this rules version doesn't have, on a source the Trainer still holds: it stays, like any element of another version.
function isPickOutOfRules(entry){
 if(pickById(entry.grantedBy,entry.pick))return false;
 const source=knownElement('features',{featureId:entry.grantedBy});
 return Boolean(source)&&(state.features.some(feature=>feature.featureId===source.id)||state.classes.some(cls=>sameName(cls.name,source.className)&&sameName(source.name,source.className)));
}
// Drops the picks whose source is gone or gives fewer of them. A dropped Feature may itself have picks.
function prunePicks(){
 const size=()=>state.features.length+state.edges.length;
 for(let before=-1;before!==size();){
  before=size();
  const kept=new Set(pickSources().flatMap(({entries,allowed})=>entries.slice(0,allowed).map(({entry})=>entry)));
  for(const type of ['features','edges'])state[type]=state[type].filter(entry=>!entry.grantedBy||kept.has(entry)||isPickOutOfRules(entry));
 }
}
// Saves made before picks existed bought granted-only Features like any other: give them their source.
function normalizeGrantedPicks(){
 const {pickType}=window.PTUFeatureEngine,grantedOnly=new Set(catalogFor('grantedFeatures').map(item=>item.id));
 const isPlain=entry=>!entry.grantedBy&&grantedOnly.has(featureOf(entry)?.id);
 state.features.filter(isPlain).forEach(entry=>{
  const id=featureOf(entry).id,source=pickSources().find(({pick,allowed,entries})=>pickType(pick)==='features'&&entries.length<allowed&&pickOptions(pick).some(option=>option.id===id));
  if(source)Object.assign(entry,{grantedBy:source.feature.id,pick:source.pick.id});
 });
 const automatic=new Set([...acquiredFeatureIds()].flatMap(id=>window.PTU_CATALOG.relations?.grants?.[id]||[]).map(grant=>grant.feature));
 state.features=state.features.filter(entry=>!(isPlain(entry)&&automatic.has(featureOf(entry).id)));
}
// Ways to take a Feature: none without its Class, one per specialization when it is tagged [Branch].
function openAcquisitions(item){
 const {id,classId,specialization}=item,cls=catalogFor('classes').find(candidate=>candidate.id===classId);
 if(!cls)return [{id}];
 if(!window.PTUSpecializationEngine.isRepeatable(cls,item))return classEntryOf(item,{specialization})?[{id}]:[];
 return state.classes.filter(entry=>classOf(entry)?.id===classId).flatMap(specializationNames).map(name=>({id,specialization:name}));
}
// Options of one pick for the slot of an entry, with what prevents each one.
function pickChoices({pick,entries,scope},current){
 const {pickType,isPick}=window.PTUFeatureEngine,type=pickType(pick),others=state[type].filter(entry=>entry!==current?.entry);
 const times=(id,specialization='')=>others.filter(entry=>pickedItem(type,entry)?.id===id&&(entry.specialization||'')===specialization).length;
 let options=pickOptions(pick,scope),waive=pick.waive;
 if(pick.fallback){
  const elsewhere=new Set(state[type].filter(entry=>!entries.some(used=>used.entry===entry)).map(entry=>pickedItem(type,entry)?.id));
  if(options.every(option=>elsewhere.has(option.id))){
   waive=undefined;
   options=catalogFor(type).filter(item=>!item.tags?.includes('Class')).flatMap(openAcquisitions);
  }
 }
 return options.map(({id,requires,specialization})=>{
  const item=type==='edges'?catalogFor('edges').find(edge=>edge.id===id):listFeature(id);
  const limit=item.repeatable?Infinity:item.maxTimes||1,check=prereqStatus(item,{waive,requires,scope:specialization&&classEntryOf(item,{specialization})});
  return {item,specialization,value:specialization?`${id}::${specialization}`:id,blocked:times(id,specialization)>=limit?'already acquired':check.ok||check.unknown?'':check.missing.join(', ')};
 });
}
function pickControl(source){
 const {feature,pick,allowed,entries,scope}=source,{pickType}=window.PTUFeatureEngine,type=pickType(pick);
 return Array.from({length:Math.max(allowed,entries.length)},(_,slot)=>{
  const current=entries[slot],picked=current?pickedItem(type,current.entry):null,isCurrent=({item,specialization=''})=>item.id===picked?.id&&specialization===(current.entry.specialization||''),choices=pickChoices(source,current),problem=slot>=allowed?'no longer available':picked?choices.find(choice=>isCurrent(choice))?.blocked:'';
  const label=`${pick.label}${allowed>1?` ${slot+1}`:''}`;
  return `<div class="feature-pick ${problem?'is-invalid':''}"><label class="stat-feature-choice"><span>${esc(label.toUpperCase())}</span><select data-pick-feature="${esc(feature.id)}" data-pick-id="${esc(pick.id)}" data-pick-slot="${slot}" ${scope?`data-pick-class="${state.classes.indexOf(scope)}"`:''} aria-label="${esc(`${feature.name}: ${label}`)}"><option value="">CHOOSE…</option>${choices.map(choice=>{const {item,specialization,value,blocked}=choice;return `<option value="${esc(value)}" ${isCurrent(choice)?'selected':blocked?'disabled':''}>${esc(featureLabel(item,{specialization}))}${blocked?` · ${esc(blocked)}`:''}</option>`;}).join('')}</select></label>${picked&&type==='features'?choiceControl(picked,current.entry,type,current.index)+rulesButton(picked):''}${problem?`<small>${esc(problem)}</small>`:''}</div>`;
 }).join('');
}
function pickIssues(){
 const {pickType}=window.PTUFeatureEngine,sources=pickSources();
 const known=new Set(sources.flatMap(source=>source.entries.map(({entry})=>entry)));
 const lost=[...state.features,...state.edges].filter(entry=>entry.grantedBy&&!known.has(entry)).map(entry=>`${entry.name} came from ${listFeature(entry.grantedBy)?.name||'a Feature'}, which is no longer acquired.`);
 return [...lost,...sources.flatMap(({feature,pick,allowed,entries})=>{
  const left=allowed-entries.length,issues=left?[`${feature.name}: ${left>0?`choose ${left} more`:`remove ${-left}`} (${pick.label}).`]:[];
  entries.forEach(({entry})=>{const item=pickedItem(pickType(pick),entry),check=item?prereqStatus(item,{...acquisitionContext(entry),scope:classEntryOf(item,entry)}):null;if(check?.invalid)issues.push(`${featureLabel(item,entry)} (${feature.name}): ${check.reason}`);});
  return issues;
 })];
}

onAction('change',{
 pickFeature:(featureId,{value,dataset})=>{
  setPick(featureId,dataset.pickId,Number(dataset.pickSlot),value,state.classes[dataset.pickClass]);
  refreshPrerequisiteViews();save();
 }
});
