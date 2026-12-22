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
/* Runs judge() with a choice given back: its entry, or one of its Ranks. The sheet reads the Trainer from `state`, so it is changed
 * for that moment only, and always put back. */
function withoutChoice({type,index,rank},judge){
 const saved=state[type],entry=saved[index];
 const kept=rank?saved.map(one=>one===entry?{...entry,rank:entry.rank-1}:one):saved.filter(one=>one!==entry);
 try{
  state[type]=kept;
  return judge();
 }finally{
  state[type]=saved;
 }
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
 if(!choice.rank&&entry.rank>1)blockers.push('its higher Ranks are retrained first, one at a time');
 const {broken,toCheck}=retrainDependents(choice);
 if(broken.length)blockers.push(`${broken.join(', ')} need${broken.length===1?'s':''} it`);
 return {cost,blockers,toCheck};
}
