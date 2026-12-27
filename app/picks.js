// The elements that a Feature lets the Trainer pick (Elite Trainer, Dilettante…): entries with `grantedBy` and `pick`.

function pickById(featureId,pickId){return listFeature(featureId)?.picks?.find(pick=>pick.id===pickId);}
// scope: Class entry the pick is made in, for those that follow a specialization.
function pickOptions(pick,scope){
 const chosen=scope&&{classId:classOf(scope).id,names:specializationNames(scope)},{pickType}=window.PTUFeatureEngine;
 return window.PTUFeatureEngine.pickOptions(pick,catalogFor(pickType(pick)),{conditionsOf:prerequisiteConditions,chosen});
}
function pickedItem(type,entry){return type==='edges'?namedItem('edges',entry):featureOf(entry);}
function pickableItem(type,id){return type==='edges'?catalogFor('edges').find(edge=>edge.id===id):listFeature(id);}
// A lasting pick also waives the prerequisites of its options when the Trainer takes one later in the usual way (Movement Mastery).
function lastingWaiver(item){
 const picks=item?[...acquiredFeatureIds()].flatMap(id=>listFeature(id)?.picks||[]):[];
 const pick=picks.find(pick=>pick.lasting&&pickOptions(pick).some(option=>option.id===item.id));
 return pick?{waive:pick.waive}:{};
}

// ---------- What is open

// Every pick open to the Trainer: [{feature, pick, allowed, entries: [{entry, index}], scope}].
// scope: the Class entry, for a pick made in each specialization of a [Branch] Class.
function pickSources(){
 const {pickType,pickAllowance,isPick,followsSpecialization}=window.PTUFeatureEngine;
 const milestones=milestoneChoices().filter(({level})=>state.statMilestones?.[level]==='stats').length;
 return [...timesTaken()].flatMap(([id,count])=>{
  const feature=listFeature(id);
  return (feature.picks||[]).flatMap(pick=>{
   const entries=state[pickType(pick)].map((entry,index)=>({entry,index})).filter(({entry})=>isPick(entry,id,pick.id));
   if(!followsSpecialization(pick))return [{feature,pick,allowed:pickAllowance(pick,count,milestones),entries}];
   return state.classes.filter(scope=>classOf(scope)?.id===feature.classId).map(scope=>({
    feature,pick,scope,allowed:pickAllowance(pick,1,milestones),
    entries:entries.filter(({entry})=>classEntryOf(featureOf(entry),entry)===scope)
   }));
  });
 });
}
/* Whether the elements of a source are all in the tree of its Class: a Feature of the specialization taken, such as the free one of
 * Researcher (Core p. 140). It is then taken in the tree, not from a list (asked by the user). */
function isTreePick({pick,scope}){return Boolean(scope)&&window.PTUFeatureEngine.pickType(pick)==='features';}
// How many times the Trainer has each Feature: Map of id → number. Each Rank counts.
function timesTaken(){
 const times=new Map(),add=(id,count)=>times.set(id,(times.get(id)||0)+count);
 state.features.forEach(entry=>{
  const item=featureOf(entry);
  if(item)add(item.id,window.PTUFeatureEngine.rankOf(item,entry));
 });
 // A [Branch] Class gives its Class Feature once per specialization.
 const branches=state.classes.map(classOf).filter(window.PTUSpecializationEngine.isBranch);
 branches.map(classRootFeature).filter(Boolean).forEach(root=>add(root.id,1));
 ownedFeatureIds().forEach(id=>{if(!times.has(id))times.set(id,1);});
 return times;
}
// Ways to take a Feature: none without its Class, one per specialization when it is tagged [Branch].
function openAcquisitions(item){
 const {id,classId,specialization}=item,cls=catalogFor('classes').find(candidate=>candidate.id===classId);
 if(!cls)return [{id}];
 if(!window.PTUSpecializationEngine.isRepeatable(cls,item))return classEntryOf(item,{specialization})?[{id}]:[];
 return state.classes.filter(entry=>classOf(entry)?.id===classId).flatMap(specializationNames).map(name=>({id,specialization:name}));
}
// Options of one pick for the slot of an entry, with what prevents each one.
function pickChoices(source,current){
 const {options,judge}=pickJudge(source,current);
 return options.map(judge);
}
// The same, judged one by one: {options, judge(option)}.
function pickJudge(source,current){
 const type=window.PTUFeatureEngine.pickType(source.pick),{options,waive}=openPickOptions(source,type);
 const others=state[type].filter(entry=>entry!==current?.entry);
 const times=(id,specialization='')=>
  others.filter(entry=>pickedItem(type,entry)?.id===id&&(entry.specialization||'')===specialization).length;
 const choice=({id,requires,specialization})=>{
  const item=pickableItem(type,id),limit=item.repeatable?Infinity:item.maxTimes||1;
  const check=prereqStatus(item,{waive,requires,scope:specialization&&classEntryOf(item,{specialization})});
  const isTaken=times(id,specialization)>=limit,missing=check.ok||check.unknown?'':check.missing.join(', ');
  return {item,specialization,value:specialization?`${id}::${specialization}`:id,blocked:isTaken?'already acquired':missing};
 };
 return {options,judge:choice};
}
/* How many elements a source still gives that the Trainer can pick. It gives one "for which you qualify" (Core p. 140): when none is
 * open, nothing is asked, and the pick stays for the Level that opens one (decided by the user). */
function picksLeft(source){
 const left=source.allowed-source.entries.length;
 if(left<=0)return 0;
 const {options,judge}=pickJudge(source);
 return options.some(option=>!judge(option).blocked)?left:0;
}
// The Features that this one still lets pick, in the words of its card. The Edges it gives are chosen and reported with
// the Edges. scope: only what this Class entry gives. sources: pickSources(), when it is already known.
function openPickProblems(item,{scope,sources}={}){
 if(!item?.picks)return [];
 const isFeature=({pick})=>window.PTUFeatureEngine.pickType(pick)==='features';
 const isIn=source=>!source.scope||!scope||source.scope===scope;
 return (sources||pickSources()).filter(source=>source.feature.id===item.id&&isFeature(source)&&isIn(source))
  .map(source=>pickLeftText(source,picksLeft(source))).filter(Boolean).map(text=>`Choose ${text}`);
}
// What a source still gives, after “choose”. '' for nothing.
function pickLeftText(source,left){
 if(!left)return '';
 return isTreePick(source)?`${left} free Feature${left===1?'':'s'} in its tree`:`${left} more (${source.pick.label})`;
}
// A pick with a fallback opens to every Feature once the Trainer has all its options, and then no longer waives prerequisites.
function openPickOptions({pick,entries,scope},type){
 const options=pickOptions(pick,scope);
 if(!pick.fallback)return {options,waive:pick.waive};
 const elsewhere=state[type].filter(entry=>!entries.some(used=>used.entry===entry)).map(entry=>pickedItem(type,entry)?.id);
 if(!options.every(option=>elsewhere.includes(option.id)))return {options,waive:pick.waive};
 return {options:catalogFor(type).filter(item=>!item.tags?.includes('Class')).flatMap(openAcquisitions),waive:undefined};
}

// ---------- Changes

// value: id of the picked element, with "::specialization" for a [Branch] Feature. scope: as in pickSources.
function setPick(featureId,pickId,slot,value,scope){
 const source=pickSources().find(({feature,pick,scope:own})=>feature.id===featureId&&pick.id===pickId&&own===scope);
 if(!source)return;
 const [itemId,specialization]=value.split('::'),type=window.PTUFeatureEngine.pickType(source.pick);
 const item=pickableItem(type,itemId),current=source.entries[slot];
 if(item){
  const entry=dated({...pickedEntry(type,item,specialization),grantedBy:featureId,pick:pickId});
  if(current)state[type][current.index]=entry;
  else state[type].push(entry);
 }else if(current)state[type].splice(current.index,1);
 prunePicks();
}
function pickedEntry(type,{id,name,classId,className},specialization){
 if(type==='edges')return {name};
 return {name,featureId:id,...(classId&&{classId,className}),...(specialization&&{specialization})};
}
// A pick that this rules version doesn't have, on a source the Trainer still holds: it stays, like any element of another version.
function isPickOutOfRules(entry){
 if(pickById(entry.grantedBy,entry.pick))return false;
 const source=knownElement('features',{featureId:entry.grantedBy});
 if(!source)return false;
 const isRoot=sameName(source.name,source.className);
 return state.features.some(feature=>feature.featureId===source.id)||isRoot&&state.classes.some(cls=>sameName(cls.name,source.className));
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
 const {pickType}=window.PTUFeatureEngine,grantedOnly=new Set(catalogFor('grantedFeatures').map(({id})=>id));
 const isPlain=entry=>!entry.grantedBy&&grantedOnly.has(featureOf(entry)?.id);
 const offers=({pick,allowed,entries},id)=>
  pickType(pick)==='features'&&entries.length<allowed&&pickOptions(pick).some(option=>option.id===id);
 state.features.filter(isPlain).forEach(entry=>{
  const id=featureOf(entry).id,source=pickSources().find(source=>offers(source,id));
  if(source)Object.assign(entry,{grantedBy:source.feature.id,pick:source.pick.id});
 });
 const grants=window.PTU_CATALOG.relations?.grants||{};
 const automatic=new Set([...acquiredFeatureIds()].flatMap(id=>grants[id]||[]).map(grant=>grant.feature));
 state.features=state.features.filter(entry=>!(isPlain(entry)&&automatic.has(featureOf(entry).id)));
}

// ---------- What is shown

// One field for each pick of a source, with those that its source no longer gives.
function pickControl(source){
 const {allowed,entries}=source;
 return Array.from({length:Math.max(allowed,entries.length)},(_,slot)=>pickField(source,slot)).join('');
}
function pickField(source,slot){
 const {feature,pick,allowed,entries,scope}=source,type=window.PTUFeatureEngine.pickType(pick);
 const isOpen=slot>=entries.length&&slot<allowed;
 const current=entries[slot],picked=current&&pickedItem(type,current.entry),choices=pickChoices(source,current);
 const isCurrent=({item,specialization=''})=>item.id===picked?.id&&specialization===(current.entry.specialization||'');
 const problem=slot>=allowed?'no longer available':picked?choices.find(isCurrent)?.blocked:'';
 const label=`${pick.label}${allowed>1?` ${slot+1}`:''}`,ownScope=scope?`data-pick-class="${state.classes.indexOf(scope)}"`:'';
 if(isOpen&&!choices.some(choice=>!choice.blocked))return pickNotOpenYet(label,source,choices);
 const options=choices.map(choice=>{
  const name=featureLabel(choice.item,choice),text=choice.blocked?`${name} · ${choice.blocked}`:name;
  return optionTag(choice.value,text,{selected:isCurrent(choice),disabled:choice.blocked});
 });
 const details=picked&&type==='features'?choiceControl(picked,current.entry,type,current.index)+rulesButton(picked):'';
 return `<div class="${classNames('feature-pick',(problem||isOpen)&&'is-invalid')}">
  <label class="stat-feature-choice"><span>${esc(label.toUpperCase())}</span>
   <select data-pick-feature="${esc(feature.id)}" data-pick-id="${esc(pick.id)}" data-pick-slot="${slot}" ${ownScope}
    aria-label="${esc(`${feature.name}: ${label}`)}"><option value="">CHOOSE…</option>${options.join('')}</select>
  </label>${details}${problem?`<small>${esc(problem)}</small>`:''}
 </div>`;
}
// In place of an empty list: why nothing can be picked, and what each element needs.
function pickNotOpenYet(label,{scope},choices){
 const isUndecided=scope&&!specializationNames(scope).length;
 const text=isUndecided?`Choose the ${classOf(scope).choice.label} first.`
  :choices.length?`You don’t qualify for any yet. This choice stays open: ${choices.map(({item,blocked})=>`${item.name} (${blocked})`).join('; ')}.`
  :'The rules of this Trainer hold none.';
 return `<div class="feature-pick is-waiting"><strong>${esc(label.toUpperCase())}</strong><p>${esc(text)}</p></div>`;
}
/* The options of the Features with their pick fields, as the Class trees show them. options: featureOption() of each one. */
function featureOptionsSection(title,options){
 const shown=options.filter(Boolean).join('');
 return shown&&`<section class="feature-options" aria-label="${esc(title)}"><h4>${esc(title.toUpperCase())}</h4>${shown}</section>`;
}
function featureOption(feature,controls){
 return controls?`<div class="feature-option"><strong>${esc(feature.name)}</strong>${controls}</div>`:'';
}
/* The pick fields of a Feature taken outside a Class tree, such as Ow The Edge, on its first entry. type: only the picks of this
 * kind of element (edges or features); all of them without it. */
function featurePickControls(item,entry,type){
 const first=state.features.find(one=>featureOf(one)?.id===item.id);
 if(entry!==first)return '';
 return picksOf(type).filter(({feature,scope})=>feature.id===item.id&&!scope).map(pickControl).join('');
}
// The picks open to the Trainer that give this kind of element (edges or features): all of them without one.
function picksOf(type){
 return pickSources().filter(({pick})=>!type||window.PTUFeatureEngine.pickType(pick)===type);
}
// What is wrong with the picks that give this kind of element (edges or features): those of all of them without one.
function pickIssues(type){
 const sources=pickSources(),known=new Set(sources.flatMap(({entries})=>entries.map(({entry})=>entry)));
 const lost=(type?state[type]:[...state.features,...state.edges]).filter(entry=>entry.grantedBy&&!known.has(entry));
 const sourceOf=entry=>listFeature(entry.grantedBy)?.name||'a Feature';
 return [
  ...lost.map(entry=>`${entry.name} came from ${sourceOf(entry)}, which is no longer acquired.`),
  ...picksOf(type).flatMap(pickSourceIssues)
 ];
}
function pickSourceIssues(source){
 const {feature,pick,allowed,entries}=source,over=entries.length-allowed,left=picksLeft(source),type=window.PTUFeatureEngine.pickType(pick);
 const issues=left||over>0?[`${feature.name}: ${left?`choose ${pickLeftText(source,left)}`:`remove ${over} (${pick.label})`}.`]:[];
 for(const {entry} of entries){
  const item=pickedItem(type,entry);
  const check=item&&prereqStatus(item,{...acquisitionContext(entry),scope:classEntryOf(item,entry)});
  if(check?.invalid)issues.push(`${featureLabel(item,entry)} (${feature.name}): ${check.reason}`);
 }
 return issues;
}

onAction('change',{
 pickFeature:(featureId,{value,dataset})=>{
  setPick(featureId,dataset.pickId,Number(dataset.pickSlot),value,state.classes[dataset.pickClass]);
  refreshPrerequisiteViews();save();
 }
});
