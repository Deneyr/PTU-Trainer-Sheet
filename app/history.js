/* The Level of each choice (Core pp. 13–15, 19). A choice made while its Level is guided, from the window or from the tabs, is dated:
 * an entry has takenAt, each Rank above the first has its Level in rankedAt (null when unknown), and state.statLog holds the Stat
 * points as {stat, level}. A choice made freely, or after a correction of the Level, isn't: it counts as made before the dated ones,
 * so that the order is only judged where it is known. Nothing is ever dated from a guess. */

// ---------- Dating

// The Level a choice made now is dated with: the guided Level, while it is the Trainer's. 0 otherwise.
function datedLevel(){return state.guidedLevel&&state.guidedLevel===state.level?state.level:0;}
function dated(entry){
 const level=datedLevel();
 return level?{...entry,takenAt:level}:entry;
}
// The Level of each Rank above the first, for a Feature now at `rank`. A Rank given back takes its Level with it.
function datedRanks(entry,rank){
 const dates=(entry.rankedAt||[]).slice(0,rank-1);
 while(dates.length<rank-1)dates.push(datedLevel()||null);
 if(dates.some(Boolean))entry.rankedAt=dates;
 else delete entry.rankedAt;
}
// A point added is dated; one taken back at its own Level forgets its date, and the log never holds more points than a Stat has.
function logStatPoint(stat,delta){
 const level=datedLevel();
 if(delta>0&&level)state.statLog.push({stat,level});
 if(delta<0){
  const index=state.statLog.findLastIndex(point=>point.stat===stat&&point.level===level);
  if(index>=0)state.statLog.splice(index,1);
 }
 fitStatLog();
}
// A Stat lowered freely forgets its latest dated points first.
function fitStatLog(){
 const kept=[];
 for(const point of [...state.statLog].sort((a,b)=>a.level-b.level)){
  if(kept.filter(({stat})=>stat===point.stat).length<allocatedStatExtra(point.stat))kept.push(point);
 }
 state.statLog=kept;
}
// Saves keep only valid Levels. Older ones recorded a Level on every entry, even one taken freely: it can't be trusted.
function normalizeHistory(){
 const isLevel=value=>Number.isInteger(value)&&value>=1&&value<=window.PTUProgressionEngine.MAX_LEVEL;
 for(const entry of [...state.classes,...state.edges,...state.features]){
  if(!entry||typeof entry!=='object')continue;
  delete entry.level;
  if(!isLevel(entry.takenAt))delete entry.takenAt;
  const dates=Array.isArray(entry.rankedAt)?entry.rankedAt.map(at=>isLevel(at)?at:null):[];
  delete entry.rankedAt;
  const rank=Math.max(1,Number(entry.rank)||1),kept=dates.slice(0,rank-1);
  if(kept.some(Boolean))entry.rankedAt=[...kept,...Array(rank-1-kept.length).fill(null)];
 }
 const points=Array.isArray(state.statLog)?state.statLog:[];
 state.statLog=points.filter(point=>STAT_NAMES.includes(point?.stat)&&isLevel(point.level)).map(({stat,level})=>({stat,level}));
 fitStatLog();
}

// ---------- The Trainer at a past Level

function hadAt(entry,level){return !entry.takenAt||entry.takenAt<=level;}
// Ranks without a Level count as taken before.
function rankAt(entry,level){return 1+(entry.rankedAt||[]).filter(at=>!at||at<=level).length;}
/* Runs judge(original) with the Trainer set back to a Level: its Level, its Milestones, its choices of that time, and the Stat
 * points spent until then. original(entry) gives the entry of today for one of that time. The sheet reads the Trainer from
 * `state`, so it is changed for that moment only, and always put back. */
function asTrainerAt(level,judge){
 const fields=['level','classes','edges','features','stats','statMilestones'];
 const saved=Object.fromEntries(fields.map(field=>[field,state[field]])),originals=new Map();
 const later=state.statLog.filter(point=>point.level>level);
 const featureAt=entry=>{
  if(!entry.rankedAt)return entry;
  const past={...entry,rank:rankAt(entry,level)};
  originals.set(past,entry);
  return past;
 };
 try{
  Object.assign(state,{
   level,
   classes:state.classes.filter(entry=>hadAt(entry,level)),
   edges:state.edges.filter(entry=>hadAt(entry,level)),
   features:state.features.filter(entry=>hadAt(entry,level)).map(featureAt),
   stats:Object.fromEntries(STAT_NAMES.map(stat=>[stat,state.stats[stat]-later.filter(point=>point.stat===stat).length])),
   statMilestones:Object.fromEntries(Object.entries(state.statMilestones).filter(([at])=>Number(at)<=level))
  });
  return judge(entry=>originals.get(entry)||entry);
 }finally{
  Object.assign(state,saved);
 }
}

// ---------- What the order breaks

// The lists whose entries can be dated.
function datedTypes(){return ['classes','edges','features'];}
function hasDates(){return state.statLog?.length>0||datedTypes().some(type=>(state[type]||[]).some(entry=>entryLevels(entry).length));}
// The Levels at which an entry was taken or ranked up.
function entryLevels(entry){return [entry.takenAt,...(entry.rankedAt||[])].filter(Boolean);}
// What each Level gave and what its dated choices took, from the progression engine.
function datedSlotIssues(){
 const usesSlot=entry=>String(entry.name||'').trim()&&!entry.grantedBy;
 const levels=type=>state[type].filter(usesSlot).flatMap(entryLevels);
 const problems=window.PTUProgressionEngine.datedProblems({
  level:state.level,chosen:state.statMilestones,edges:levels('edges'),
  features:[...levels('classes'),...levels('features')],stats:state.statLog
 });
 const texts={
  edges:({level,count,allowed})=>`Level ${level} gives ${allowed} Edge(s); ${count} are dated at that Level (Core p. ${level>1?19:13}).`,
  features:({level,count,allowed})=>`Level ${level} gives ${allowed} Feature(s); ${count} are dated at that Level (Core p. ${level>1?19:13}).`,
  stats:({level,count,allowed})=>`Level ${level} gives ${allowed} Stat point(s); ${count} are dated at that Level (Core p. ${level>1?19:15}).`,
  freeStats:({level,count,allowed})=>`Level ${level}: ${count} Stat point(s) outside Attack and Special Attack, where only ${allowed} can go: `
   +'the milestone points are for these two (Core p. 19).',
  creationStat:({stat,count,allowed})=>`Creation: ${count} points in ${stat}, where at most ${allowed} can go (Core p. 15).`
 };
 const kindOf={edges:'edges',features:'features',stats:'stats',freeStats:'stats',creationStat:'stats'};
 const issues={classes:[],edges:[],features:[],stats:[]};
 for(const problem of problems)issues[kindOf[problem.kind]].push(texts[problem.kind](problem));
 return issues;
}
// Choices dated above the Level of the Trainer: a correction lowered it after they were made.
function datedAboveIssues(issues){
 for(const type of datedTypes())for(const entry of state[type]){
  const level=Math.max(0,...entryLevels(entry));
  if(level>state.level)issues[type].push(`${entry.name||'An entry'} is dated at Level ${level}, above Level ${state.level}.`);
 }
 const points=state.statLog.filter(point=>point.level>state.level).length;
 if(points)issues.stats.push(`${points} Stat point(s) are dated above Level ${state.level}.`);
}
// Why a choice couldn't be made at its Level, judged with the Trainer of that time. '' when it could.
function pastReason({type,item,check,tooEarly,edgeProblem}){
 if(tooEarly)return `it needs Level ${requiredLevel(item)}`;
 if(type==='edges'&&edgeProblem)return String(edgeProblem).replace(/\.$/,'');
 if(isUnmet({check}))return `its prerequisites weren't met then${check.missing?.length?` (${check.missing.join(', ')})`:''}`;
 return '';
}
/* Each dated choice judged at its Level: its prerequisites, the Level it needs and the rules of the Skill Edges. One that breaks a rule
 * today is already reported, so it isn't again. */
function datedEntryIssues(issues){
 const problemsNow=skillEdgeProblems(),judgedNow=(type,entry,index)=>judgeEntry(type,entry,index,type==='edges'?problemsNow[index]:'');
 const isInvalidNow=new Set(datedTypes().flatMap(type=>state[type]
  .filter((entry,index)=>entryLevels(entry).length&&isInvalidEntry(judgedNow(type,entry,index)))));
 const levels=[...new Set(datedTypes().flatMap(type=>state[type].flatMap(entryLevels)))].filter(level=>level<=state.level);
 for(const level of levels.sort((a,b)=>a-b))asTrainerAt(level,original=>{
  const edgeProblems=skillEdgeProblems();
  for(const type of datedTypes())state[type].forEach((entry,index)=>{
   if(!entryLevels(entry).includes(level)||isInvalidNow.has(original(entry)))return;
   const reason=pastReason(judgeEntry(type,entry,index,type==='edges'?edgeProblems[index]:''));
   if(reason)issues[type].push(`${entry.name}, taken at Level ${level}: ${reason}.`);
  });
 });
}
/* Everything the order of the dated choices breaks, by list: {classes, edges, features, stats}. It is worked out again only when
 * what it depends on has changed. Its result is shared: never change it. */
function datedIssues(){
 // Most Trainers were made freely: nothing to judge.
 if(!hasDates())return {classes:[],edges:[],features:[],stats:[]};
 const key=JSON.stringify([state.rulesVersion,state.level,state.classes,state.edges,state.features,state.stats,state.statMilestones,
  state.statLog,state.skills,state.pokemon]);
 if(datedIssues.last?.key===key)return datedIssues.last.issues;
 const issues=datedSlotIssues();
 datedAboveIssues(issues);
 datedEntryIssues(issues);
 datedIssues.last={key,issues};
 return issues;
}
// ---------- Giving back the choices of the guided Level

/* RESET of the CREATION and LEVEL UP window (decided by the user): every choice dated at the guided Level is given back, as if the
 * window had just been opened. The Classes, Edges and Features taken, with what came with them, the Ranks raised, the Stat points,
 * and the options of this Level's milestone. At creation, the Background goes back to Untrained too: START CREATION only opens
 * on an untouched build. A choice made freely isn't dated, and stays. Once LEVEL UP is pressed, the Level is no longer guided:
 * its choices are retrained one by one (Core p. 22). */
function resetGuidedLevel(){
 const level=datedLevel();
 if(!level)return;
 const isNew=entry=>entry.takenAt===level;
 for(let index=state.classes.length-1;index>=0;index--)if(isNew(state.classes[index]))dropClass(index);
 state.edges=state.edges.filter(entry=>!isNew(entry));
 state.features=state.features.filter(entry=>!isNew(entry));
 // The Ranks of a Level are the last ones of an entry: they are given back as the Rank control would.
 state.features.forEach((entry,index)=>{
  for(let rank=ranksDatedAt(entry,level);rank>0;rank--)stepFeatureRank(index,-1);
  delete entry[`milestoneStat${level}`];
 });
 state.statLog.filter(point=>point.level===level).forEach(({stat})=>{state.stats[stat]=allocatedStatValue(stat)-1;});
 state.statLog=state.statLog.filter(point=>point.level!==level);
 delete state.statMilestones[level];
 if(level===1)SKILLS.forEach(([name])=>{state.skills[name]='Untrained';});
 prunePicks();
}
function ranksDatedAt(entry,level){return (entry.rankedAt||[]).filter(at=>at===level).length;}
// Whether RESET has anything to give back.
function hasGuidedChoices(){
 const level=datedLevel();
 if(!level)return false;
 const isDated=entry=>entryLevels(entry).includes(level)||entry[`milestoneStat${level}`];
 const background=level===1&&SKILLS.some(([name])=>(state.skills[name]||'Untrained')!=='Untrained');
 return datedTypes().some(type=>state[type].some(isDated))||state.statLog.some(point=>point.level===level)
  ||Boolean(state.statMilestones[level])||background;
}

// How many choices are dated, for the Level window: Edges and Feature Ranks that use a slot, and Stat points.
function datedShare(){
 const usesSlot=entry=>String(entry.name||'').trim()&&!entry.grantedBy;
 const {regular,training}=featureSlotUse(takenFeatures().taken),points=Object.values(statExtras()).reduce((sum,extra)=>sum+extra,0);
 const dated=datedTypes().flatMap(type=>state[type].filter(usesSlot).flatMap(entryLevels)).length+state.statLog.length;
 return {dated,total:edgesUsingSlots().length+regular+training+points};
}
