// The Classes and Features of the Trainer: what each entry of the save is, what it belongs to and what it gives.
function classOf(entry){return catalogFor('classes').find(cls=>sameName(cls.name,entry?.name));}
// The Class Feature carrying the name of its Class. Taking the Class gives it.
function classRootFeature(cls){return (window.PTU_CATALOG.classFeatureTrees?.[cls?.id]||[]).map(listFeature).find(feature=>sameName(feature?.name,cls.name));}
// Catalogue Feature of an acquisition; saves made before ids are matched by name.
function featureOf(entry){return listFeature(entry?.featureId)||[...catalogFor('features'),...catalogFor('grantedFeatures')].find(feature=>sameName(feature.name,entry?.name)&&(!entry.classId||entry.classId===feature.classId)&&(!entry.className||entry.className===feature.className));}
// The Class entry an acquired Feature belongs to: in a [Branch] Class, the one with its specialization.
function classEntryOf(item,entry){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item?.classId);if(!cls)return undefined;
 const {specializationOf,holds}=window.PTUSpecializationEngine,specialization=specializationOf(cls,item,entry);
 return state.classes.find(candidate=>classOf(candidate)?.id===cls.id&&holds(cls,candidate,specialization));
}
/* Each specialization of a [Branch] Class is judged apart (agreed with the user). `scope` is the Class entry in
 * question: Features of its other specializations are left out, and every other Feature counts. */
function inScope(item,entry,scope){
 const cls=scope&&classOf(scope);
 return !window.PTUSpecializationEngine.isBranch(cls)||item?.classId!==cls.id||classEntryOf(item,entry)===scope;
}
function acquiredFeatureIds(scope){
 const roots=state.classes.map(classOf).filter(Boolean).map(classRootFeature),taken=state.features.map(entry=>({entry,item:featureOf(entry)})).filter(({entry,item})=>inScope(item,entry,scope)).map(({item})=>item);
 return new Set([...taken,...roots].filter(Boolean).map(feature=>feature.id));
}
// Features bought or picked in a Class entry, without the Class Feature itself.
function featuresOfClass(classEntry){
 const root=classRootFeature(classOf(classEntry));
 return state.features.filter(entry=>{const item=featureOf(entry);return item?.classId&&item.id!==root?.id&&classEntryOf(item,entry)===classEntry;});
}
function specializationNames(classEntry){const cls=classOf(classEntry);return window.PTUSpecializationEngine.isBranch(cls)?classChoiceOptions(cls,classEntry).map(option=>option.name):[];}
function classLabel(classEntry){return [classOf(classEntry)?.name||String(classEntry?.name||'').trim(),specializationNames(classEntry).join(', ')].filter(Boolean).join(' · ');}
// "Mark each Feature down by the specialization it’s currently applying to" (Core p. 58).
function featureLabel(item,entry){return [item?.name||String(entry?.name||'').trim(),entry?.specialization].filter(Boolean).join(' · ');}
// Features given by acquired ones, without using a Feature slot: Map of granted id → source id.
function grantedFeatureIds(acquired=acquiredFeatureIds()){
 const choicesFor=id=>state.classes.filter(entry=>sameName(entry.name,listFeature(id)?.className)).flatMap(entry=>classChoiceOptions(classOf(entry),entry)).map(option=>option.name);
 return window.PTUFeatureEngine.grantedFeatures(acquired,window.PTU_CATALOG.relations?.grants,choicesFor,id=>prereqStatus(listFeature(id),{ownedIds:acquired}).ok);
}
function ownedFeatureIds(scope){const acquired=acquiredFeatureIds(scope);return new Set([...acquired,...grantedFeatureIds(acquired).keys()]);}

/* Character creation gives one Training Feature "regardless of prerequisites" (Core p. 13). Any other one takes a regular
 * slot and must be qualified for, so the free one is the first that needs it. */
function freeTrainingEntry(){
 const taken=state.features.filter(entry=>!entry.grantedBy&&featureOf(entry)?.category==='Training');
 return taken.find(entry=>!prereqStatus(featureOf(entry),{waive:undefined}).ok)||taken[0];
}
// How the prerequisites of an acquisition are judged: the free Training Feature ignores them, a pick may waive or replace them.
// item: what is judged, when it has no entry yet or is an Edge.
function acquisitionContext(entry,item){
 if(featureOf(entry)?.category==='Training'&&entry===freeTrainingEntry())return {waive:'all'};
 const pick=entry?.grantedBy?pickById(entry.grantedBy,entry.pick):null;if(!pick)return lastingWaiver(item||featureOf(entry));
 const id=pickedItem(window.PTUFeatureEngine.pickType(pick),entry)?.id,option=pickOptions(pick).find(item=>item.id===id);
 return option?{waive:pick.waive,requires:option.requires}:{};
}

// Each Rank counts as a Feature (Core p. 58). What another Feature gives doesn't count.
// scope: counts a single specialization of a [Branch] Class.
function classFeatureCount(classId,scope){
 const counted=new Map(),{isBranch}=window.PTUSpecializationEngine;
 state.features.forEach(entry=>{
  const feature=featureOf(entry);if(feature?.category!=='Class Feature'||(classId&&feature.classId!==classId)||!inScope(feature,entry,scope))return;
  counted.set(`${feature.id}:${entry.specialization||''}`,window.PTUFeatureEngine.rankOf(feature,entry)-(entry.grantedBy?1:0));
 });
 state.classes.forEach((entry,index)=>{
  const cls=classOf(entry),root=classRootFeature(cls);if(!root||(classId&&cls.id!==classId)||(classOf(scope)?.id===cls.id&&isBranch(cls)&&entry!==scope))return;
  const key=`${root.id}:${isBranch(cls)?index:''}`;if(!counted.has(key))counted.set(key,1);
 });
 return [...counted.values()].reduce((sum,ranks)=>sum+ranks,0);
}

// Takes a Class away with its Features, after confirmation. False when the user declines.
function removeClass(index){
 const entry=state.classes[index],lost=featuresOfClass(entry),bought=lost.filter(item=>!item.grantedBy);
 if(bought.length&&!confirm(`Remove ${classLabel(entry)} and its ${bought.length} Feature${bought.length>1?'s':''}?`))return false;
 const root=classRootFeature(classOf(entry));
 state.features=state.features.filter(item=>!bought.includes(item)&&(!root||featureOf(item)?.id!==root.id));
 state.classes.splice(index,1);
 if(selectedClassIndex>=index)selectedClassIndex=Math.max(0,selectedClassIndex===index?Math.min(index,state.classes.length-1):selectedClassIndex-1);
 return true;
}
// Changes an option chosen with a Class. In a [Branch] Class, [Branch] Features follow the new specialization and
// those of the former one are lost, after confirmation. False when the user declines.
function setClassChoice(entry,key,value){
 const cls=classOf(entry),{isBranch,isRepeatable}=window.PTUSpecializationEngine,former=entry[key]||'';
 if(isBranch(cls)){
  const own=featuresOfClass(entry),root=classRootFeature(cls),lost=own.filter(item=>former&&featureOf(item).specialization===former&&(!item.grantedBy||item.grantedBy===root?.id));
  if(lost.length&&!confirm(`Changing ${former} to ${value} removes: ${lost.map(item=>item.name).join(', ')}. Continue?`))return false;
  own.filter(item=>isRepeatable(cls,featureOf(item))&&(item.specialization||'')===former).forEach(item=>{item.specialization=value;});
  state.features=state.features.filter(item=>!lost.includes(item));
 }
 entry[key]=value;return true;
}
// Index of a Feature acquired in a Class entry, or -1.
function acquiredIndex(feature,classEntry){return state.features.findIndex(entry=>featureOf(entry)?.id===feature.id&&classEntryOf(feature,entry)===classEntry);}

// A Class Feature bought in a Class the Trainer no longer has.
function isOrphan(entry){const item=featureOf(entry);return Boolean(item?.classId&&!entry.grantedBy&&!classEntryOf(item,entry));}
