// What is reported above the lists of Classes, Edges and Features. Nothing here prevents a choice.

function renderValidation(type){
 const issues={classes:classIssues,edges:edgeIssues,features:featureIssues}[type]();
 $(`${type}Validation`).innerHTML=issues.map(issue=>problemLine(issue)).join('');
}
/* Every confirmed problem of the build: what the Trainer tab and the lists report, the Skill Edges that break a rule, and the entries
 * whose prerequisites are confirmed unmet or whose Level isn't reached. What the sheet can't judge (“to check”) isn't one. */
function trainerProblems(){return Object.values(trainerProblemGroups()).flat();}
/* The same, by the step of the CREATION and LEVEL UP windows that shows them: skills (the Background), milestones, edges, features
 * and stats. The Combat Stats panel shows the milestones with the stats. */
function trainerProblemGroups(){
 const unmet=type=>state[type].map((entry,index)=>judgeEntry(type,entry,index))
  .filter(judged=>judged.item&&(isUnmet(judged)||judged.tooEarly)).map(({item})=>`${item.name}: prerequisites not met.`);
 const milestones=milestoneIssues();
 return {
  skills:backgroundCheck().issues,milestones,
  edges:[...edgeIssues(),...skillEdgeProblems().filter(Boolean),...unmet('edges')],
  features:[...classIssues(),...featureIssues(),...unmet('classes'),...unmet('features')],
  stats:statIssues(statAllocation()).filter(issue=>!milestones.includes(issue))
 };
}
// How far a number of entries is from the slots of the Trainer.
function slotDifference(count,allowed){
 return count<allowed?`${allowed-count} missing`:`${count-allowed} over the limit`;
}

function classIssues(){
 const issues=[],named=state.classes.filter(entry=>String(entry.name||'').trim());
 for(const entry of state.classes){
  const cls=classOf(entry),problem=classChoiceIssue(cls,entry);
  if(problem)issues.push(`${classLabel(entry)}: ${problem}.`);
  if(cls&&statChoiceMissing(cls,entry))issues.push(`${cls.name}: choose the Stat granted by its Class Feature.`);
 }
 if(named.length>CLASS_SLOTS)issues.push('A Trainer may have no more than four Class acquisitions.');
 return [...issues,...pickIssues('features'),...datedIssues().classes];
}

// The Edges that use a slot: a picked one doesn't.
function edgesUsingSlots(){return state.edges.filter(entry=>String(entry.name||'').trim()&&!entry.grantedBy);}
// What the bonus Skill Edges need to know of each Edge (Core p. 19).
function edgeSlotFacts(entries){
 return entries.map(entry=>namedItem('edges',entry)).map(item=>({skill:item?.category==='Skill',requiredLevel:item?requiredLevel(item):1}));
}
function edgeIssues(){
 const issues=[],using=edgesUsingSlots();
 const count=using.length,allowed=progressionSlots().edges;
 if(count!==allowed){
  issues.push(`Trainer Level ${state.level} grants ${allowed} Edge slots; ${count} currently entered (${slotDifference(count,allowed)}).`);
 }
 issues.push(...bonusEdgeIssues(using));
 const [elemental,mystic]=EXCLUSIVE_EDGES.map(name=>state.edges.find(entry=>sameName(entry.name,name)));
 if(elemental&&!elemental.type)issues.push('Elemental Connection requires a selected Type.');
 if(elemental&&mystic)issues.push('Elemental Connection and Mystic Senses are mutually exclusive.');
 for(const entry of state.edges){
  const item=namedItem('edges',entry),problem=choiceIssue(item,entry);
  if(problem)issues.push(`${item.name}: ${problem}.`);
 }
 // The Edges that Features give are reported with the Edges, where the window chooses them.
 return [...issues,...pickIssues('edges'),...datedIssues().edges];
}
// The bonus Skill Edges of Levels 2, 6 and 12 that the Edges using a slot can't fill.
function bonusEdgeIssues(entries){
 const {open,excess}=window.PTUProgressionEngine.bonusEdgeProblem(edgeSlotFacts(entries),state.level,state.statMilestones);
 if(!excess)return [];
 const slots=open.map(({level,rank})=>`Level ${level}, not up to ${rank}`).join('; ');
 const rule='Bonus Edges must be Skill Edges that don\'t reach the Rank opened at that Level';
 return [`${excess} Edge(s) can't use a bonus slot. ${rule}: ${slots}.`];
}

function featureIssues(){
 const {taken,issues}=takenFeatures();
 grantedFeatureIds().forEach((source,id)=>{
  if(taken.has(id))issues.push(`${listFeature(id).name} is already given by ${listFeature(source).name} and doesn't need a slot.`);
 });
 return [...issues,...featureSlotIssues([...taken.values()]),...datedIssues().features];
}
/* The Features of the Trainer, each one once, with what is reported about them: Map of key → {entry, meta}.
 * Class Features and General Features share the same slots, and the Features of the Classes themselves count too. */
function takenFeatures(){
 const taken=new Map(),issues=[];
 state.features.filter(entry=>String(entry.name||'').trim()).forEach((entry,index)=>{
  const meta=catalogFor('features').find(item=>item.id===entry.featureId||sameName(item.name,entry.name));
  issues.push(...featureEntryIssues(entry,meta));
  const key=takenKey(entry,meta,index),other=taken.get(key);
  if(other&&Boolean(other.entry.grantedBy)!==Boolean(entry.grantedBy))issues.push(`${entry.name} is both given by a Feature and taken with a slot.`);
  // The one that uses a slot is the one to count.
  if(!other||other.entry.grantedBy&&!entry.grantedBy)taken.set(key,{entry,meta});
 });
 state.classes.forEach((entry,index)=>{
  const cls=classOf(entry),meta=classRootFeature(cls);
  if(!meta)return;
  // A [Branch] Class gives it once per specialization.
  const key=window.PTUSpecializationEngine.isBranch(cls)?`${meta.id}:${index}`:meta.id;
  if(!taken.has(key))taken.set(key,{entry:{name:meta.name,featureId:meta.id,classId:cls.id,className:cls.name},meta});
 });
 return {taken,issues};
}
// Two entries with the same key are the same Feature. A repeatable one is another Feature each time.
function takenKey(entry,meta,index){
 if(meta&&entry.specialization)return `${meta.id}:${entry.specialization}`;
 const name=`${String(entry.name).trim().toLowerCase()}|${entry.classId||entry.className||''}`;
 return `${entry.featureId||meta?.id||name}${meta?.repeatable?`#${index}`:''}`;
}
function featureEntryIssues(entry,meta){
 const issues=[],item=featureOf(entry),choiceProblem=choiceIssue(item,entry);
 if(meta&&statChoiceMissing(meta,entry))issues.push(`${meta.name}: choose the Stat granted by this Feature.`);
 if(choiceProblem)issues.push(`${featureLabel(item,entry)}: ${choiceProblem}.`);
 for(const level of milestoneStatLevels(meta)){
  const isChosen=meta.milestoneStats.options.includes(entry[`milestoneStat${level}`]);
  if(!isChosen)issues.push(`${meta.name}: choose the Stat increased for the Level ${level} milestone.`);
 }
 if(!entry.grantedBy&&catalogFor('grantedFeatures').some(({id})=>id===item?.id)){
  issues.push(`${entry.name} is only given by other Features. Remove it, then choose it in the options of its Class.`);
 }
 return issues;
}
/* The Feature slots used by the Features taken (takenFeatures()): regular ones, general of them by General Features, and the free
 * Training Feature of creation, a General one. Each Rank uses a slot (Core p. 58), except the one given by another Feature. */
function featureSlotUse(taken){
 const training=freeTrainingEntry()?1:0,slotsOf=({entry,meta})=>window.PTUFeatureEngine.rankOf(meta,entry)-(entry.grantedBy?1:0);
 const sum=features=>features.reduce((total,feature)=>total+slotsOf(feature),0),all=[...taken.values()];
 const general=sum(all.filter(({entry})=>isGeneralFeatureEntry(entry)))-training;
 return {regular:sum(all)-training,general,training};
}
function featureSlotIssues(taken){
 const issues=[],{features:allowed,trainingFeatures}=progressionSlots(),{regular,general,training}=featureSlotUse(taken);
 const slots=`${allowed} regular Feature slots (General and/or Class Features)`;
 if(regular!==allowed)issues.push(`Trainer Level ${state.level} grants ${slots}; ${regular} currently entered (${slotDifference(regular,allowed)}).`);
 const {excess}=window.PTUProgressionEngine.classFeatureSlots(regular,general,state.level,state.statMilestones);
 if(excess){
  issues.push(`${excess} Class Feature slot(s) too many: the Feature of a Level milestone must be a General Feature (Core p. 19).`);
 }
 if(training<trainingFeatures){
  issues.push(`Character creation grants ${trainingFeatures} Training Feature, which ignores prerequisites: none is entered.`);
 }
 return issues;
}
