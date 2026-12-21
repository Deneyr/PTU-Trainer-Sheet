// The CREATION window: what a new Trainer still has to choose, step by step, in the order of the book (Core pp. 12–15).
// Each choice is saved at once, through the same functions as the tabs: closing the window loses nothing, and the tabs stay free.

const advanceDialog=$('advanceDialog');
// step: the index of the step shown. search: what the lists of Edges and Features are filtered by. Neither is saved.
const advance={step:0,search:''};

// The book's own words for each step, with their page.
const CREATION_STEPS=[
 {title:'Background',page:13,draw:backgroundStep,left:({skills})=>skills.Adept+skills.Novice+skills.Pathetic,
  unit:count=>`${count} Skill${count===1?'':'s'} left`,
  rule:'Simply choose 1 Skill to raise to Adept Rank and 1 Skill to raise to Novice Rank. Then choose 3 Skills to lower one Rank, '
   +'down to Pathetic. These Pathetic Skills cannot be raised above Pathetic during character creation.'},
 {title:'Edges',page:13,draw:edgesStep,left:({edges})=>edges,unit:count=>`${count} of ${progressionSlots().edges} left`,
  rule:'Starting Trainers begin with four Edges to distribute as they see fit. '
   +'Keep in mind you cannot raise Skills above Novice at your starting level!'},
 {title:'Features',page:13,draw:featuresStep,left:({features,trainingFeatures})=>features+trainingFeatures,
  unit:count=>`${count} left, Training included`,
  rule:'Starting Trainers begin with four Features to distribute as they see fit. '
   +'They also choose one Training Feature to gain, regardless of prerequisites.'},
 {title:'Stats',page:15,draw:statsStep,left:({stats})=>stats,unit:count=>`${count} point${count===1?'':'s'} left`,
  rule:'Starting Trainers begin with 10 HP and 5 points each in the rest of their Combat Stats. '
   +'You may distribute 10 additional points among your Combat Stats, but no more than 5 points into any single stat.'}
];

// ---------- The button

// It stays until every choice of the creation is made. It is drawn with what depends on the build.
// Past Level 1 the button stays hidden: what is left is only worked out when it can be shown.
function renderAdvance(){
 if(state.level!==1&&!advanceDialog.open){$('advanceAction').innerHTML='';return;}
 const left=trainerChoicesLeft(),isShown=state.level===1&&left.count>0;
 $('advanceAction').innerHTML=isShown?advanceButton(left.count):'';
 if(advanceDialog.open)renderAdvanceDialog(left);
}
function advanceButton(count){
 return '<button type="button" class="advance-button" data-open-advance>'
  +'<span class="advance-icon" aria-hidden="true">✎</span>START CREATION'
  +`<small>${count} CHOICE${count===1?'':'S'} LEFT</small><span class="advance-arrow" aria-hidden="true">›</span></button>`;
}

// ---------- The window

function openAdvance(){
 const left=trainerChoicesLeft(),first=CREATION_STEPS.findIndex(step=>step.left(left)>0);
 Object.assign(advance,{step:Math.max(0,first),search:''});
 renderAdvanceDialog(left);
 advanceDialog.showModal();
}
// Drawn again after each choice. The focus and the scroll stay where they were.
function renderAdvanceDialog(left=trainerChoicesLeft()){
 const key=document.activeElement?.dataset?.focusKey,top=advanceDialog.scrollTop,step=CREATION_STEPS[advance.step];
 $('advanceContent').innerHTML=advanceStepsMarkup(left)
  +`<p class="advance-rule">${esc(step.rule)} <small>(Core p. ${step.page})</small></p>${step.draw(left)}${advanceFooter()}`;
 advanceDialog.scrollTop=top;
 if(key)advanceDialog.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
// The steps can be taken in any order: each one says what it still asks for.
function advanceStepsMarkup(left){
 const item=(step,index)=>{
  const count=step.left(left),isCurrent=index===advance.step;
  return `<li class="${classNames(isCurrent&&'is-current',!count&&'is-done')}">`
   +`<button type="button" data-advance-step="${index}" data-focus-key="step-${index}" ${isCurrent?'aria-current="step"':''}>`
   +`<span>${index+1}.<span class="advance-step-name"> ${esc(step.title.toUpperCase())}</span></span>`
   +`<small>${count?esc(step.unit(count)):'✓ Done'}</small></button></li>`;
 };
 return `<ol class="advance-steps">${CREATION_STEPS.map(item).join('')}</ol>`;
}
function advanceFooter(){
 const last=advance.step===CREATION_STEPS.length-1,next=CREATION_STEPS[advance.step+1];
 const back=advance.step?`<button type="button" data-advance-step="${advance.step-1}" data-focus-key="back">BACK</button>`:'';
 const forward=last?'<button type="button" class="is-primary" data-close-advance data-focus-key="next">DONE</button>'
  :`<button type="button" class="is-primary" data-advance-step="${advance.step+1}" data-focus-key="next">`
   +`NEXT: ${esc(next.title.toUpperCase())}</button>`;
 return `<footer class="window-actions"><span class="advance-note">Each choice is saved at once: close at any time.</span>${back}${forward}</footer>`;
}
// Counts shown above a list. done: whether the count is reached.
function advanceCounts(counts){
 return `<p class="advance-counts">${counts.map(([text,done])=>`<span class="${done?'is-done':''}">${esc(text)}</span>`).join('')}</p>`;
}
// A line of a list: the element, its kind, and its button. extra: the options of a taken one, and what is reported about it.
function advanceRow({id,name,facts,text,button,extra='',taken=false}){
 const title=id?`<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}">${esc(name)}</button>`
  :`<strong>${esc(name)}</strong>`;
 return `<li class="${classNames('learn-row','advance-row',taken&&'is-known')}"><div><p>${title} <span>${esc(facts)}</span></p>`
  +`${text?`<small>${esc(text.length>160?`${text.slice(0,157)}…`:text)}</small>`:''}${extra}</div>${button}</li>`;
}
function takeButton(attributes,name,focus){
 return `<button type="button" class="pokemon-action" ${attributes} data-focus-key="${esc(focus)}" aria-label="Take ${esc(name)}">＋ TAKE</button>`;
}
function takenButton(attributes,name,focus){
 return `<button type="button" class="pokemon-action is-primary" ${attributes} data-focus-key="${esc(focus)}" `
  +`aria-label="Remove ${esc(name)}">✓ TAKEN</button>`;
}
// What may still be wrong with a taken one: unmet prerequisites, one to check by hand, or a rule of the Skill Edges.
function advanceProblem(judged,edgeProblem=''){
 const problems=[edgeProblem,judged.tooEarly&&`Requires Trainer Level ${requiredLevel(judged.item)}.`].filter(Boolean);
 return problems.map(text=>problemLine(text)).join('')+prerequisiteWarning(judged);
}
// An element that can't be checked is offered, marked as such: the sheet never turns “unknown” into a refusal.
function checkNote(check){return check?.unknown?' · TO CHECK':'';}
function advanceSearchField(){
 return '<label class="form-field advance-search"><span>SEARCH</span><input type="search" data-advance-search data-focus-key="search" '
  +`placeholder="Name, category or text" value="${esc(advance.search)}" autocomplete="off"></label>`;
}
function matchesSearch(item){
 const query=advance.search.trim().toLowerCase();
 return !query||[item.name,item.category,rulesText(item)].some(text=>String(text||'').toLowerCase().includes(query));
}
function advanceList(title,rows){
 return rows.length?`<h4 class="advance-list-title">${esc(title)}</h4><ul class="learn-rows">${rows.join('')}</ul>`:'';
}
/* What the Trainer doesn't qualify for yet, folded, with what it needs: a build is planned ahead (Core p. 23).
 * title: what they are. judged: [{item, check}] whose prerequisites are confirmed unmet. id(item): the element its rules open. */
function lockedList(title,judged,id=item=>item.id){
 if(!judged.length)return '';
 const rows=judged.map(({item,check})=>advanceRow({
  id:id(item),name:item.name,facts:item.category||classGroup(item),text:`Needs ${(check.missing||[]).join(', ')||item.prerequisites||'more'}`,
  button:'<span class="learn-fixed">NOT YET</span>'
 }));
 return `<details class="advance-locked"><summary>${esc(title.toUpperCase())} NOT OPEN YET · ${judged.length}</summary>`
  +`<ul class="learn-rows">${rows.join('')}</ul></details>`;
}
// Splits what a list offers: open (met, or to check by hand) and locked (confirmed unmet).
function byQualification(judged,isOpen=({check})=>check.ok||check.unknown){
 return {open:judged.filter(isOpen),locked:judged.filter(one=>!isOpen(one))};
}

// ---------- Step 1: Background

const BACKGROUND_RANKS=[['P','Pathetic'],['U','Untrained'],['N','Novice'],['A','Adept']];
function backgroundStep(){
 const {counts}=backgroundCheck(),wanted={Adept:1,Novice:1,Pathetic:3};
 const groups=['Body','Mind','Spirit'].map(group=>`<div><h4 class="advance-list-title">${group.toUpperCase()}</h4>`
  +SKILLS.filter(([,category])=>category===group).map(([name])=>backgroundRow(name)).join('')+'</div>');
 return advanceCounts(Object.entries(wanted).map(([rank,count])=>[`${rank.toUpperCase()} ${counts[rank]} / ${count}`,counts[rank]===count]))
  +`<div class="advance-skills">${groups.join('')}</div>`;
}
// The Background only moves a Skill between these four Ranks, through the same action as the Skill Matrix.
function backgroundRow(name){
 const current=baseSkillIndex(name),buttons=BACKGROUND_RANKS.map(([letter,rank],index)=>
  `<button type="button" data-skill-rank="${esc(name)}" data-rank-index="${index}" data-focus-key="${esc(`${name}-${index}`)}" `
  +`aria-pressed="${current===index}" aria-label="${esc(`${name}: ${rank}`)}" title="${rank}">${letter}</button>`).join('');
 return `<div class="advance-skill"><span>${esc(name)}</span><span class="advance-ranks">${buttons}</span></div>`;
}

// ---------- Step 2: Edges

function edgesStep(){
 const problems=skillEdgeProblems(),taken=edgesUsingSlots(),slots=progressionSlots().edges;
 const takenRows=state.edges.map((entry,index)=>({entry,index})).filter(({entry})=>taken.includes(entry))
  .map(({entry,index})=>takenEdgeRow(judgeEntry('edges',entry,index),problems[index]));
 const {open,locked}=byQualification(catalogFor('edges')
  .filter(item=>levelAvailable(item)&&matchesSearch(item)&&(item.repeatable||!namedEdge(item)))
  .map(item=>({item,check:prereqStatus(item)})));
 const rows=open.map(({item,check})=>advanceRow({
  id:item.id,name:item.name,facts:`${item.category||'Edge'}${checkNote(check)}`,text:rulesText(item),
  button:takeButton(`data-advance-take="edges" data-advance-id="${esc(item.id)}"`,item.name,`take-${item.id}`)
 }));
 return advanceCounts([[`EDGES ${taken.length} / ${slots}`,taken.length>=slots]])+advanceSearchField()
  +advanceList('Taken',takenRows)+advanceList('You qualify for',rows)+lockedList('Edges',locked);
}
function namedEdge(item){return state.edges.find(entry=>sameName(entry.name,item.name));}
// A taken Edge keeps the fields of its card in the Edges tab: its Skill, its Type or its options.
function takenEdgeRow(judged,edgeProblem){
 const {entry,index,item}=judged,remove=`data-remove="edges" data-index="${index}"`;
 if(!item)return advanceRow({name:entry.name,facts:'Not in these rules',taken:true,button:takenButton(remove,entry.name,`edge-${index}`)});
 const fields=item.category==='Skill'?skillEdgeFields(judged):item.name==='Elemental Connection'?elementalTypeField(judged):'';
 return advanceRow({
  id:item.id,name:item.name,facts:item.category||'Edge',taken:true,
  extra:`${fields}${choiceControl(item,entry,'edges',index)}${advanceProblem(judged,edgeProblem)}`,
  button:takenButton(remove,item.name,`edge-${index}`)
 });
}

// ---------- Step 3: Features, Classes first

function featuresStep(left){
 const classes=state.classes.map((entry,index)=>({entry,index})).filter(({entry})=>classOf(entry));
 const {features:slots,trainingFeatures}=progressionSlots(),used=slots-left.features,training=trainingFeatures-left.trainingFeatures;
 return advanceCounts([
  [`CLASSES ${classes.length} / ${CLASS_SLOTS}`,classes.length>=CLASS_SLOTS],[`FEATURES ${used} / ${slots}`,used>=slots],
  [`TRAINING ${training} / ${trainingFeatures}`,training>=trainingFeatures]
 ])+advanceSearchField()+classesSection(classes)+classes.map(classFeaturesSection).join('')+generalFeaturesSection(left);
}
// A Class uses a Feature slot, and gives its Class Feature (Core p. 58).
function classesSection(classes){
 const taken=classes.map(({entry,index})=>{
  const judged=judgeEntry('classes',entry,index),{item}=judged,root=classRootFeature(item);
  return advanceRow({
   id:root?.id,name:item.name,facts:specializationNames(entry).join(', ')||'Class',taken:true,
   extra:`${statChoiceControl(item,entry,'classes',index)}${choiceControl(item,entry,'classes',index)}${advanceProblem(judged)}`,
   button:takenButton(`data-remove="classes" data-index="${index}"`,item.name,`class-${index}`)
  });
 });
 const isFull=state.classes.filter(entry=>String(entry.name||'').trim()).length>=CLASS_SLOTS;
 const {open,locked}=byQualification(isFull?[]:catalogFor('classes')
  .filter(item=>levelAvailable(item)&&matchesSearch(item)&&canTakeClass(item)).map(item=>({item,check:prereqStatus(item)})));
 const rows=open.map(({item,check})=>advanceRow({
  id:classRootFeature(item)?.id,name:item.name,facts:`${classGroup(item)}${checkNote(check)}`,text:item.description||'',
  button:takeButton(`data-advance-take="classes" data-advance-id="${esc(item.id)}"`,item.name,`take-${item.id}`)
 }));
 return advanceList('Classes taken',taken)+advanceList('Classes you qualify for',rows)+lockedList('Classes',locked,item=>classRootFeature(item)?.id);
}
// A [Branch] Class can be taken again with another specialization (Core p. 58).
function canTakeClass(item){
 return window.PTUSpecializationEngine.isBranch(item)||!state.classes.some(entry=>sameName(entry.name,item.name));
}
// The Features of the tree of one Class, after its Class Feature.
function classFeaturesSection({entry,index}){
 const item=classOf(entry),root=classRootFeature(item);
 const tree=(window.PTU_CATALOG.classFeatureTrees?.[item.id]||[]).map(listFeature).filter(feature=>feature&&feature!==root);
 const taken=state.features.map((own,at)=>({own,at})).filter(({own})=>{
  const feature=featureOf(own);
  return tree.includes(feature)&&classEntryOf(feature,own)===entry;
 }).map(({own,at})=>takenFeatureRow(judgeEntry('features',own,at)));
 const {open,locked}=byQualification(tree.filter(feature=>acquiredIndex(feature,entry)<0&&levelAvailable(feature)&&matchesSearch(feature))
  .map(feature=>({item:feature,check:prereqStatus(feature,{scope:entry})})));
 const rows=open.map(({item:feature,check})=>advanceRow({
  id:feature.id,name:feature.name,facts:`${item.name}${checkNote(check)}`,text:rulesText(feature),
  button:takeButton(`data-tree-add="${esc(feature.id)}" data-tree-class="${index}"`,feature.name,`take-${feature.id}-${index}`)
 }));
 return advanceList(`${item.name} Features taken`,taken)
  +advanceList(`${item.name} Features you qualify for`,rows)+lockedList(`${item.name} Features`,locked);
}
// The free Training Feature ignores prerequisites: while it isn't taken, every Training Feature is offered.
function generalFeaturesSection(left){
 const taken=state.features.map((entry,index)=>({entry,index}))
  .filter(({entry})=>!entry.grantedBy&&String(entry.name||'').trim()&&isGeneralFeatureEntry(entry))
  .map(({entry,index})=>takenFeatureRow(judgeEntry('features',entry,index)));
 const owned=item=>state.features.some(entry=>featureOf(entry)?.id===item.id);
 const offered=generalFeatures().filter(item=>levelAvailable(item)&&matchesSearch(item)&&(item.repeatable||!owned(item)))
  .map(item=>({item,check:prereqStatus(item),free:left.trainingFeatures>0&&item.category==='Training'}));
 const {open,locked}=byQualification(offered,({check,free})=>free||check.ok||check.unknown);
 const rows=open.map(({item,check,free})=>advanceRow({
  id:item.id,name:item.name,facts:`${item.category}${free&&!check.ok?' · FREE TRAINING FEATURE':checkNote(check)}`,text:rulesText(item),
  button:takeButton(`data-advance-take="features" data-advance-id="${esc(item.id)}"`,item.name,`take-${item.id}`)
 }));
 return advanceList('General Features taken',taken)+advanceList('General Features you qualify for',rows)+lockedList('General Features',locked);
}
// A taken Feature keeps the fields of its card: its Rank, its Stat and its options.
function takenFeatureRow(judged){
 const {entry,index,item}=judged,name=item?.name||entry.name;
 const fields=item?rankControl(item,entry,index,acquisitionContext(entry))+statChoiceControl(item,entry,'features',index)
  +choiceControl(item,entry,'features',index):'';
 return advanceRow({
  id:item?.id,name,facts:`${entrySourceText(judged)||item?.category||'Feature'}`,taken:true,extra:`${fields}${advanceProblem(judged)}`,
  button:takenButton(`data-remove="features" data-index="${index}"`,name,`feature-${index}`)
 });
}
function entrySourceText({entry,item}){
 return item?.category==='Training'&&entry===freeTrainingEntry()?'Free Training Feature · prerequisites ignored':'';
}

// ---------- Step 4: Stats

// The same cards as Combat Stats: their buttons run the same action.
function statsStep(){
 const allocation=statAllocation(),{used,total}=allocation;
 return advanceCounts([[`STAT POINTS ${used} / ${total}`,used>=total]])+`<div class="combat-stats">${statCardsMarkup(allocation)}</div>`;
}

// ---------- Taking an element

/* Takes a Class, an Edge or a General Feature from a list of the window, as the tabs would. Class Features use the action of the
 * Class tree. A refusal of the rules (two exclusive Edges) is told, and changes nothing. */
function takeFromAdvance(type,id){
 const item=catalogFor(type).find(element=>element.id===id);
 if(!item)return;
 if(type==='edges'){
  const refusal=exclusiveEdgeRefusal(item);
  if(refusal){alert(refusal);return;}
  state.edges.push({name:item.name});
 }else if(type==='classes'){
  if(state.classes.filter(entry=>String(entry.name||'').trim()).length>=CLASS_SLOTS)return;
  state.classes.push({name:item.name,level:state.level});
  selectedClassIndex=state.classes.length-1;
 }else state.features.push({name:item.name,featureId:item.id,level:state.level});
 refreshPrerequisiteViews();save();
}
function showAdvanceStep(index){
 advance.step=Number(index);
 renderAdvanceDialog();
 advanceDialog.scrollTop=0;
}

onAction('click',{
 openAdvance,
 advanceStep:showAdvanceStep,
 advanceTake:(type,{dataset})=>takeFromAdvance(type,dataset.advanceId),
 closeAdvance:()=>advanceDialog.close()
});
onAction('input',{advanceSearch:(_,{value})=>{advance.search=value;renderAdvanceDialog();}});
// A click on the backdrop closes the window, as the other windows do.
advanceDialog.addEventListener('click',({target})=>{if(target===advanceDialog)advanceDialog.close();});
