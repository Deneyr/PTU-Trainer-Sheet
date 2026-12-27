/* Retraining (Core p. 22): a Trainer spends Experience from its bank to go back on a choice. Only a choice dated by a guided Level is
 * retrained here, as its replacement takes its place in the order of the Levels (app/history.js); a Trainer built freely retrains in
 * the tabs, with its GM (decided by the user). Decided by the user where the book is silent: a Feature with Ranks is retrained one
 * Rank at a time, and only its last Rank is the entry; the root of a Class only once nothing depends on it; the entries picked
 * through a Feature go with it, at no cost. What the sheet can't know (a permanent effect already used, the GM's word) is asked. */

// ---------- The choices that can be retrained

/* Every dated choice, from the lowest Level: {type, index, level, name}, with rank (the Rank given back) for a Rank of a Feature,
 * and stat for a Stat point (type stats, index in state.statLog). Picked entries aren't listed: they follow their source. */
function retrainChoices(){
 const choices=[];
 for(const type of datedTypes())state[type].forEach((entry,index)=>{
  if(entry.grantedBy)return;
  const name=retrainLabel(type,entry);
  if(entry.takenAt)choices.push({type,index,level:entry.takenAt,name});
  (entry.rankedAt||[]).forEach((level,at)=>{if(level)choices.push({type,index,level,rank:at+2,name:`${name} (Rank ${at+2})`});});
 });
 state.statLog.forEach(({stat,level},index)=>choices.push({type:'stats',index,level,stat,name:`1 point of ${stat}`}));
 return choices.sort((a,b)=>a.level-b.level);
}

// The name of an entry, with what tells apart two of the same name: the Skill of an Edge, the specialization of a Class.
function retrainLabel(type,entry){
 if(type==='classes')return classLabel(entry);
 return entry.skillName?`${entry.name} (${entry.skillName})`:entry.name;
}

// ---------- What depends on a choice

// How the lists judge an entry, from the best to the worst. An Edge whose prerequisites need a review only needs one here.
function standingRank(standing){return ['ok','review','invalid'].indexOf(standing);}
function entryStanding(judged){
 if(judged.edgeProblem||isUnmet(judged))return 'invalid';
 return needsReview(judged)?'review':'ok';
}
// The standing of every entry of the Trainer, by entry: {type, standing}.
function entryStandings(){
 const edgeProblems=skillEdgeProblems(),standings=new Map();
 for(const type of datedTypes())state[type].forEach((entry,index)=>{
  standings.set(entry,{type,standing:entryStanding(judgeEntry(type,entry,index,type==='edges'?edgeProblems[index]:''))});
 });
 return standings;
}
/* Runs judge() with a choice given back: its entry, or its last Rank with the Level of that Rank. The sheet reads the Trainer from
 * `state`, so it is changed for that moment only, and always put back. */
function withoutChoice({type,index,rank},judge){
 const saved=state[type],entry=saved[index];
 const kept=rank?saved.map(one=>one===entry?lowerRank(entry):one):saved.filter(one=>one!==entry);
 try{
  state[type]=kept;
  return judge();
 }finally{
  state[type]=saved;
 }
}
// An entry with one Rank less, and the Level of that Rank gone.
function lowerRank(entry){
 const lowered={...entry,rank:entry.rank-1},dates=(entry.rankedAt||[]).slice(0,lowered.rank-1);
 if(dates.some(Boolean))lowered.rankedAt=dates;
 else delete lowered.rankedAt;
 return lowered;
}
// The ids an entry gives to the entries picked through it: its Feature, or the root Feature of its Class.
function sourceIds(type,entry){
 const item=namedItem(type,entry);
 return new Set([item?.id,entry.featureId,type==='classes'&&classRootFeature(item)?.id].filter(Boolean));
}
/* The entries that need a choice, judged by taking it back: those it would make invalid (broken), and those it would leave to a
 * review (toCheck), which the sheet can't judge and never blocks on. The entries already worse, and those picked through it, aren't. */
function retrainDependents(choice){
 const entry=state[choice.type][choice.index],sources=sourceIds(choice.type,entry);
 const before=entryStandings(),after=withoutChoice(choice,entryStandings);
 const broken=[],toCheck=[];
 for(const [other,{type,standing}] of after){
  const was=before.get(other)?.standing;
  if(!was||other===entry||sources.has(other.grantedBy))continue;
  if(standingRank(standing)<=standingRank(was))continue;
  (standing==='invalid'?broken:toCheck).push(retrainLabel(type,other));
 }
 return {broken,toCheck};
}

// ---------- Whether a choice can be retrained

/* {cost, blockers, toCheck}: blockers are the reasons it can't be retrained now; toCheck names what may need it, for the player to
 * check. "You cannot Retrain an Edge or Feature that serves as a Prerequisite for another Edge or Feature you have. This includes
 * Edges that raise skill ranks to the appropriate amount." (Core p. 22) */
function retrainStatus(choice){
 const {cost,affordable}=window.PTUProgressionEngine.retrainCost(choice.type,state.experience);
 const blockers=[];
 if(!affordable)blockers.push(`it costs ${cost} Trainer Experience, and the bank holds ${Number(state.experience)||0}`);
 if(choice.type==='stats')return {cost,blockers,toCheck:[]};
 const entry=state[choice.type][choice.index];
 if((choice.rank||1)<(Number(entry.rank)||1))blockers.push('its higher Ranks are retrained first, one at a time');
 const {broken,toCheck}=retrainDependents(choice);
 if(broken.length)blockers.push(`${broken.join(', ')} need${broken.length===1?'s':''} it`);
 return {cost,blockers,toCheck};
}

// ---------- What takes its place

/* What can take the place of a choice, judged with the Trainer of its Level, without it: what that Level opened then. An Edge for an
 * Edge, a Feature slot for a Feature slot (a Class, a Feature of a Class, a General Feature or one more Rank), another Stat for a Stat
 * point. Each is {type, id, name, check} with, for a Feature of a Class, its classEntry, for a Rank, its entry, and for a Stat, stat. */
function retrainReplacements(choice){
 if(choice.type==='stats')return statReplacements(choice);
 const given=state[choice.type][choice.index],originalId=namedItem(choice.type,given)?.id||given.featureId;
 const offered=withoutChoice(choice,()=>asTrainerAt(choice.level,original=>choice.type==='edges'?edgeReplacements()
  :[...classReplacements(),...classFeatureReplacements(),...generalReplacements(),...rankReplacements(original)]));
 // The same element again changes nothing, unless it can be taken twice: Basic Skills for another Skill.
 return offered.filter(one=>(one.check.ok||one.check.unknown)&&(one.repeatable||one.id!==originalId));
}
function edgeReplacements(){
 return catalogFor('edges').filter(item=>levelAvailable(item)&&(item.repeatable||!namedEdge(item))&&!exclusiveEdgeRefusal(item))
  .filter(leavesBonusEdge).map(item=>({type:'edges',id:item.id,name:item.name,repeatable:Boolean(item.repeatable),check:prereqStatus(item)}));
}
// At Levels 2, 6 and 12, one of the two Edges is a Skill Edge that doesn't reach the Rank opened then (Core p. 19).
function leavesBonusEdge(item){
 const kept=edgesUsingSlots(),added=[...kept,{name:item.name,takenAt:state.level}];
 return bonusEdgesLeft(added).excess<=bonusEdgesLeft(kept).excess;
}
// A Class uses a Feature slot (Core p. 58), while one of the four Class slots is free.
function classReplacements(){
 if(state.classes.filter(entry=>String(entry.name||'').trim()).length>=CLASS_SLOTS)return [];
 return catalogFor('classes').filter(item=>levelAvailable(item)&&canTakeClass(item))
  .map(item=>({type:'classes',id:item.id,name:item.name,check:prereqStatus(item)}));
}
// The Features of the Classes the Trainer had then, as their trees offer them.
function classFeatureReplacements(){
 return state.classes.flatMap(classEntry=>{
  const classItem=classOf(classEntry),root=classRootFeature(classItem);
  return (classItem&&window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[]).map(listFeature)
   .filter(feature=>feature&&feature.id!==root?.id&&acquiredIndex(feature,classEntry)<0&&levelAvailable(feature))
   .map(feature=>({type:'features',id:feature.id,name:feature.name,classEntry,check:prereqStatus(feature,{scope:classEntry})}));
 });
}
function generalReplacements(){
 const owned=item=>state.features.some(entry=>featureOf(entry)?.id===item.id);
 return generalFeatures().filter(item=>levelAvailable(item)&&(item.repeatable||!owned(item)))
  .map(item=>({type:'features',id:item.id,name:item.name,repeatable:Boolean(item.repeatable),check:prereqStatus(item)}));
}
// One more Rank of a Feature the Trainer had then (Core p. 58). original(entry): the entry of today, which the Rank goes to.
function rankReplacements(original){
 const {maxRank,rankOf}=window.PTUFeatureEngine;
 return state.features.filter(entry=>!entry.grantedBy).flatMap(entry=>{
  const item=featureOf(entry),rank=item&&rankOf(item,entry);
  if(!item||rank>=maxRank(item))return [];
  const check=prereqStatus(item,{...acquisitionContext(entry,item),rank:rank+1});
  return [{type:'features',id:item.id,name:`${item.name} (Rank ${rank+1})`,entry:original(entry),check}];
 });
}
function statReplacements({index}){
 const {statMoveTargets}=window.PTUProgressionEngine;
 return statMoveTargets({level:state.level,chosen:state.statMilestones,extras:statExtras(),log:state.statLog,index})
  .map(stat=>({type:'stats',id:stat,name:stat,stat,check:{ok:true}}));
}

// ---------- Retraining

/* What the sheet can't know, asked before each Retraining in the words of the book (Core p. 22). A Stat point induces no effect of
 * its own: only the GM is asked. */
function retrainQuestion(choice){
 const permanent='You cannot Retrain Edges or Features that induce permanent effects if you have already used them; if you have used Move '
  +'Tutor or Type Shift, for example, you cannot retrain those Features.';
 const gm='You should, in general, consult your GM before retraining. If your GM feels you have used the Feature too often and too '
  +'noticeably In-Character, it may not make sense for you to Retrain.';
 const isStat=choice.type==='stats';
 return {
  rules:isStat?[gm]:[permanent,gm],page:22,
  ask:isStat?'Does your GM agree?':`Does your GM agree, and was ${choice.name} never used for a permanent effect?`
 };
}
/* Retrains a choice with one of retrainReplacements(choice): the bank pays, the choice goes with what was picked through it, and the
 * replacement takes its place and its Level. confirmed: the player's answer to retrainQuestion(). Returns '' once done, or why
 * nothing changed. */
function retrain(choice,replacement,{confirmed=false}={}){
 if(!confirmed)return 'The question of Core p. 22 is unanswered.';
 const {cost,blockers}=retrainStatus(choice);
 if(blockers.length)return `${choice.name} can't be retrained: ${blockers.join('; ')}.`;
 const offered=retrainReplacements(choice).find(one=>sameReplacement(one,replacement));
 if(!offered)return `${replacement?.name||'This'} can't take the place of ${choice.name}.`;
 if(choice.type==='stats')moveStatPoint(choice.index,offered.stat);
 else takeInstead(offered,choice.level,giveBack(choice));
 state.experience=(Number(state.experience)||0)-cost;
 prunePicks();
 render();save();
 return '';
}
function sameReplacement(one,other){
 return Boolean(other)&&one.type===other.type&&one.id===other.id&&one.classEntry===other.classEntry&&one.entry===other.entry;
}
// Gives a choice back. Returns where its entry stood, for its replacement to stand there: nowhere for a Rank, whose entry stays.
function giveBack({type,index,rank}){
 if(rank){stepFeatureRank(index,-1);return {};}
 if(type==='classes')removeClass(index);
 else state[type].splice(index,1);
 return {type,index};
}
// The replacement, dated with the Level of the choice it replaces. In the same list, it takes the same place.
function takeInstead({type,id,classEntry,entry},level,place){
 if(entry)return addRank(entry,level);
 const item=type==='features'?listFeature(id):catalogFor(type).find(element=>element.id===id);
 const added={name:item.name,takenAt:level,...(type==='features'&&{featureId:item.id}),...(classEntry&&classFeatureFields(item,classEntry))};
 state[type].splice(place.type===type?place.index:state[type].length,0,added);
}
// What an entry of a Feature of a Class records, as its tree does.
function classFeatureFields(feature,classEntry){
 const classItem=classOf(classEntry),isRepeatable=window.PTUSpecializationEngine.isRepeatable(classItem,feature);
 const specialization=isRepeatable?specializationNames(classEntry)[0]:'';
 return {classId:classItem.id,className:classItem.name,...(specialization&&{specialization})};
}
function addRank(entry,level){
 const rank=Number(entry.rank)||1,dates=(entry.rankedAt||[]).slice(0,rank-1);
 while(dates.length<rank-1)dates.push(null);
 entry.rank=rank+1;
 entry.rankedAt=[...dates,level];
}
// A dated Stat point goes to another Stat and keeps its Level.
function moveStatPoint(index,stat){
 const point=state.statLog[index];
 state.stats[point.stat]=allocatedStatValue(point.stat)-1;
 state.stats[stat]=allocatedStatValue(stat)+1;
 state.statLog[index]={...point,stat};
}