/* The CREATION and LEVEL UP window: what the Trainer still has to choose, step by step, in the order of the book: the creation at
 * Level 1 (Core pp. 12–15), the Level up after it (Core p. 19). It works on a copy of the Trainer (app/draft.js), at the new Level,
 * through the same functions as the tabs: DONE puts everything on the sheet at once, and closing before it changes nothing (decided
 * by the user). The Level window beside it gives a Level by a Milestone, or corrects it. */

const advanceDialog=$('advanceDialog'),levelDialog=$('levelDialog');
/* step: the index of the step shown. search: what the lists of Edges and Features are filtered by. tab: in the Features step, the
 * index in state.classes of the Class whose tree is shown, or -1 for the lists. background: after Level 1, the Background was wrong
 * when the window opened: its step stays until the window closes, so that the steps don't move. Nothing is saved. */
const advance={step:0,search:'',tab:-1,background:false};

/* The book's own words for each step, with their page. left(left): what it still asks for, as a number; unit(left): the same in
 * words. problems: the group of trainerProblemGroups() that it shows: a step is only done once nothing is left and none is reported. */
function countedWord(count,word){return `${count} ${word}${count===1?'':'s'}`;}
// The slots left of a step, then the options still empty in what it took.
function stepUnit(slots,options){return [slots,options&&`${countedWord(options,'option')} to choose`].filter(Boolean).join(' · ');}
const BACKGROUND_STEP={
 title:'Background',page:13,draw:backgroundStep,problems:'skills',left:({skills})=>skills.Adept+skills.Novice+skills.Pathetic,
 unit:left=>`${countedWord(BACKGROUND_STEP.left(left),'Skill')} left`,
 rule:'Simply choose 1 Skill to raise to Adept Rank and 1 Skill to raise to Novice Rank. Then choose 3 Skills to lower one Rank, '
  +'down to Pathetic. These Pathetic Skills cannot be raised above Pathetic during character creation.'
};
const EDGES_STEP={
 title:'Edges',draw:edgesStep,problems:'edges',left:({edges,options})=>edges+options.edges,
 unit:({edges,options})=>stepUnit(edges&&`${edges} of ${progressionSlots().edges} left`,options.edges)
};
const FEATURES_STEP={
 title:'Features',draw:featuresStep,problems:'features',
 left:({features,trainingFeatures,options})=>features+trainingFeatures+options.features
};
const STATS_STEP={
 title:'Stats',draw:statsStep,problems:'stats',left:({stats})=>stats,unit:({stats})=>`${countedWord(stats,'point')} left`
};
const CREATION_STEPS=[
 BACKGROUND_STEP,
 {...EDGES_STEP,page:13,rule:'Starting Trainers begin with four Edges to distribute as they see fit. '
  +'Keep in mind you cannot raise Skills above Novice at your starting level!'},
 {...FEATURES_STEP,page:13,
  unit:({features,trainingFeatures,options})=>stepUnit(features+trainingFeatures&&`${features+trainingFeatures} left, Training included`,
   options.features),
  rule:'Starting Trainers begin with four Features to distribute as they see fit. '
   +'They also choose one Training Feature to gain, regardless of prerequisites.',
  // Advice, not a rule: a Trainer may start without a Class, or with four.
  advice:{page:14,text:'Consider starting with just one or two Classes and developing within them and perhaps a General Feature.'}},
 {...STATS_STEP,page:15,rule:'Starting Trainers begin with 10 HP and 5 points each in the rest of their Combat Stats. '
  +'You may distribute 10 additional points among your Combat Stats, but no more than 5 points into any single stat.'}
];
/* After Level 1, what each Level up gives (Core p. 19). The milestones only show once one is reached, and the Background only while
 * it is wrong: the base Ranks stay the Background at every Level (decided by the user). */
const LEVEL_STEPS=[
 {...BACKGROUND_STEP,isOpen:()=>advance.background},
 {title:'Milestones',page:19,draw:milestonesStep,problems:'milestones',left:({milestones})=>milestones.length,
  unit:({milestones})=>`${milestones.length} to choose`,isOpen:()=>milestoneChoices().length>0,
  rule:'In addition to the usual bonuses on every Level up, Trainers qualify for certain Skill Ranks '
   +'and gain other bonuses at Level milestones.'},
 {...EDGES_STEP,page:19,rule:'Every even Level you gain an Edge.'},
 {...FEATURES_STEP,page:19,
  unit:({features,trainingFeatures,options})=>stepUnit(features+trainingFeatures&&`${features+trainingFeatures} left`,options.features),
  rule:'Every odd Level you gain a Feature. Note: Unless a Feature or Edge EXPLICITLY says that you may take it multiple times, '
   +'such as a Ranked Feature, then you can only take it once!'},
 {...STATS_STEP,page:19,rule:'Every Level you gain a Stat Point. Trainers don’t follow Base Relations, so feel free to spend these freely.'}
];
function advanceSteps(){return (state.level===1?CREATION_STEPS:LEVEL_STEPS).filter(step=>!step.isOpen||step.isOpen());}
const MAX_TRAINER_LEVEL=window.PTUProgressionEngine.MAX_LEVEL;

// ---------- The button

/* One button under the Experience, drawn with what depends on the build. Two ways to build a Trainer live side by side (decided by
 * the user): Level by Level through the window, or freely in the tabs. A player who never presses the button sees none until the
 * sheet is valid. */
function renderAdvance(){$('advanceAction').innerHTML=advanceButton(advanceOffer(trainerChoicesLeft()));}
function advanceOffer(left){
 if(state.level===1&&isUntouchedBuild()){
  return {action:'data-open-advance',icon:'edit',label:'START CREATION',cost:`${left.count} LEFT`};
 }
 if(canLevelUp(left)){
  return {action:'data-level-up',icon:'up',label:'LEVEL UP',detail:`TO LEVEL ${state.level+1}`,cost:'−10 XP'};
 }
 return null;
}
// LEVEL UP needs 10 Experience (Core p. 461) and a valid sheet: nothing left to choose, and no confirmed problem. What the sheet
// can't judge doesn't hold it back. The problems are only worked out when the rest allows it.
function canLevelUp(left){
 return experienceBank()>=10&&state.level<MAX_TRAINER_LEVEL&&!left.count&&!trainerProblems().length;
}
// Nothing of the build is chosen yet: no Class, Edge or Feature, and the Skills and Stats of a new Trainer.
function isUntouchedBuild(){
 const named=list=>list.some(entry=>String(entry.name||'').trim());
 if(named(state.classes)||named(state.edges)||named(state.features))return false;
 return SKILLS.every(([name])=>(state.skills[name]||'Untrained')==='Untrained')&&Object.values(statExtras()).every(extra=>!extra);
}
// The drawings of the button: its emblem (stacked chevrons, or a pencil) and its arrow.
const ADVANCE_ICONS={
 up:'<path d="M6 11l6-6 6 6M6 16l6-6 6 6M6 21l6-6 6 6"/>',
 edit:'<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>',
 arrow:'<path d="M5 5l7 7-7 7M12 5l7 7-7 7"/>'
};
function advanceIcon(name){
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" `
  +`stroke-linejoin="round">${ADVANCE_ICONS[name]}</svg>`;
}
// detail and cost (in a pill) are optional: on a narrow panel the cost goes under the detail.
function advanceButton(offer){
 if(!offer)return '';
 const {action,icon,label,detail,cost}=offer;
 const details=`${detail?`<small>${detail}</small>`:''}${cost?`<b class="advance-cost">${cost}</b>`:''}`;
 return `<button type="button" class="advance-button" ${action}>`
  +`<span class="advance-icon" aria-hidden="true">${advanceIcon(icon)}</span><span class="advance-label">${label}</span>`
  +`${details?`<span class="advance-detail">${details}</span>`:''}`
  +`<span class="advance-arrow" aria-hidden="true">${advanceIcon('arrow')}</span></button>`;
}

// ---------- The window

// Opens the window on a copy of the Trainer. prepare(): what the Level up changes in it before the first choice.
function openAdvance(prepare=()=>{}){
 startDraft(()=>{prepare();state.guidedLevel=state.level;});
 showFirstStep();
 advanceDialog.showModal();
}
// The first step with something to choose.
function showFirstStep(){
 advance.background=!backgroundCheck().valid;
 const left=trainerChoicesLeft(),first=advanceSteps().findIndex(step=>step.left(left)>0);
 Object.assign(advance,{step:Math.max(0,first),search:'',tab:-1});
 renderAdvanceDialog(left);
}
// DONE: the copy becomes the Trainer.
function finishAdvance(){
 applyDraft();
 advanceDialog.close();
}
// The × and the other ways out ask first when something was chosen, as it is lost. The page is never left without a warning either.
function closeAdvance(){
 if(isDraftChanged()&&!confirm(`Close without DONE? What you chose for ${advanceSubject()} is lost, and the sheet stays as it was.`))return;
 discardDraft();
 advanceDialog.close();
}
// Drawn again after each choice. The focus and the scroll stay where they were, in the window and in each Class tree.
function renderAdvanceDialog(left=trainerChoicesLeft()){
 const key=document.activeElement?.dataset?.focusKey,top=advanceDialog.scrollTop,steps=advanceSteps();
 const trees=()=>[...advanceDialog.querySelectorAll('.class-tree-viewport')],treeLefts=trees().map(tree=>tree.scrollLeft);
 advance.step=Math.min(advance.step,steps.length-1);
 const step=steps[advance.step],isCreation=state.level===1,problems=trainerProblemGroups();
 $('advanceEyebrow').textContent=isCreation?'CHARACTER CREATION · CORE PP. 12–15':'LEVEL UP · CORE P. 19';
 $('advanceTitle').textContent=isCreation?'New Trainer':`Level ${state.level}`;
 const states=steps.map(one=>stepState(one,left,problems));
 $('advanceContent').innerHTML=advanceStepsMarkup(steps,states)
  +`<p class="advance-rule">${esc(step.rule)} <small>(Core p. ${step.page})</small></p>${advanceAdvice(step.advice)}`
  +`${step.draw(left)}${advanceFooter(steps,states)}`;
 advanceDialog.scrollTop=top;
 trees().forEach((tree,index)=>{tree.scrollLeft=treeLefts[index]||0;});
 if(key)advanceDialog.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
/* What a step still asks for, then what is wrong in it, such as a second Adept Skill or an Edge too many: {text, done, wrong}, with
 * reasons: all of it in full sentences. problems: trainerProblemGroups(). */
function stepState(step,left,problems){
 const count=step.left(left),reported=[...new Set(problems[step.problems]||[])],wrong=count?0:reported.length;
 const text=count?step.unit(left):wrong?`⚠ ${countedWord(wrong,'problem')}`:'✓ Done';
 return {text,wrong,done:!count&&!wrong,reasons:reported.length?reported:[text]};
}
// The steps can be taken in any order: each one says where it stands. states: stepState() of each one.
function advanceStepsMarkup(steps,states){
 const item=(step,index)=>{
  const {text,wrong,done}=states[index],isCurrent=index===advance.step;
  return `<li class="${classNames(isCurrent&&'is-current',done&&'is-done',wrong&&'has-problem')}">`
   +`<button type="button" data-advance-step="${index}" data-focus-key="step-${index}" ${isCurrent?'aria-current="step"':''}>`
   +`<span>${index+1}.<span class="advance-step-name"> ${esc(step.title.toUpperCase())}</span></span>`
   +`<small>${esc(text)}</small></button></li>`;
 };
 return `<ol class="advance-steps">${steps.map(item).join('')}</ol>`;
}
/* DONE only once every step is done (decided by the user): it puts the choices on the sheet, which nothing changes before.
 * states: stepState() of each step. */
function advanceFooter(steps,states){
 const last=advance.step===steps.length-1,next=steps[advance.step+1];
 const unfinished=states.every(({done})=>done)?'':'disabled aria-describedby="advanceBlockers"';
 const back=advance.step?`<button type="button" data-advance-step="${advance.step-1}" data-focus-key="back">BACK</button>`:'';
 const reset=`<button type="button" data-reset-advance data-focus-key="reset" ${isDraftChanged()?'':'disabled'} `
  +`title="Start ${esc(advanceSubject())} again">RESET</button>`;
 const forward=last?`<button type="button" class="is-primary" data-finish-advance data-focus-key="next" ${unfinished}>DONE</button>`
  :`<button type="button" class="is-primary" data-advance-step="${advance.step+1}" data-focus-key="next">`
   +`NEXT: ${esc(next.title.toUpperCase())}</button>`;
 return `${last?advanceBlockers(steps,states):''}<footer class="window-actions">`
  +`<span class="advance-note">Nothing changes on the sheet before DONE.</span>`
  +`${reset}${back}${forward}</footer>`;
}
// What DONE waits for, above it: each step that isn't done, which its button opens, with all that is missing or wrong in it.
function advanceBlockers(steps,states){
 const rows=steps.map((step,index)=>({step,index,...states[index]})).filter(({done})=>!done).map(({step,index,reasons})=>
  `<li><button type="button" data-advance-step="${index}" data-focus-key="blocker-${index}">`
  +`${index+1}. ${esc(step.title.toUpperCase())}</button>`
  +`<div>${reasons.map(reason=>`<p>${esc(reason)}</p>`).join('')}</div></li>`);
 return rows.length?`<section class="advance-blockers" id="advanceBlockers"><h4>DONE WAITS FOR</h4><ul>${rows.join('')}</ul></section>`:'';
}
// What the window is about, in words: the creation or a Level.
function advanceSubject(){return state.level===1?'the creation':`Level ${state.level}`;}
// RESET starts the copy again, from the sheet. It asks first, as the choices are lost.
function resetAdvance(){
 if(!confirm(`Start ${advanceSubject()} again? What you chose in this window is lost.`))return;
 restartDraft();
 showFirstStep();
}
// What the book only advises, under the rule of a step.
function advanceAdvice(advice){
 return advice?`<p class="advance-note">${esc(advice.text)} <small>(Core p. ${advice.page})</small></p>`:'';
}
// The counts of a step: [text, done]. A count without done is a limit, not a goal: it is never shown as done.
function advanceCounts(counts){
 return `<p class="advance-counts">${counts.map(([text,done])=>`<span${done?' class="is-done"':''}>${esc(text)}</span>`).join('')}</p>`;
}
/* A line of a list: the element, its kind, and its button. extra: the options of a taken one, and what is reported about it.
 * look: how a taken one stands, as in the Class trees: has-problem, needs-review, or '' when it is valid (takenLook()). */
function advanceRow({id,name,facts,text,button,extra='',taken=false,look=''}){
 const title=id?`<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}">${esc(name)}</button>`
  :`<strong>${esc(name)}</strong>`;
 return `<li class="${classNames('learn-row','advance-row',taken&&'is-taken',taken&&look)}"><div><p>${title} <span>${esc(facts)}</span></p>`
  +`${text?`<small>${esc(text.length>160?`${text.slice(0,157)}…`:text)}</small>`:''}${extra}</div>${button}</li>`;
}
function takeButton(attributes,name,focus){
 return `<button type="button" class="pokemon-action" ${attributes} data-focus-key="${esc(focus)}" aria-label="Take ${esc(name)}">＋ TAKE</button>`;
}
function takenButton(attributes,name,focus){
 return `<button type="button" class="pokemon-action is-primary" ${attributes} data-focus-key="${esc(focus)}" `
  +`aria-label="Remove ${esc(name)}">✓ TAKEN</button>`;
}
// How a taken one stands: a confirmed problem, prerequisites to check by hand, or valid. judged: judgeEntry().
function takenLook(judged,edgeProblem=''){
 if(breaksRules({...judged,edgeProblem})||judged.options.length)return 'has-problem';
 return needsReview(judged)?'needs-review':'';
}
// What may still be wrong with a taken one: unmet prerequisites, one to check by hand, a rule of the Skill Edges, or an empty option.
function advanceProblem(judged,edgeProblem=''){
 const problems=[edgeProblem,judged.tooEarly&&`Requires Trainer Level ${requiredLevel(judged.item)}.`].filter(Boolean);
 return problems.map(text=>problemLine(text)).join('')+prerequisiteWarning(judged)+optionWarnings(judged);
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
/* Once nothing is missing, what is still wrong is told above the Skills, such as a Skill above Adept, which the four Ranks of a row
 * can't show. Before, the counts say it. */
function backgroundStep(left){
 const {counts,issues:wrong}=backgroundCheck(),wanted={Adept:1,Novice:1,Pathetic:3},issues=BACKGROUND_STEP.left(left)?[]:wrong;
 const groups=['Body','Mind','Spirit'].map(group=>`<div><h4 class="advance-list-title">${group.toUpperCase()}</h4>`
  +SKILLS.filter(([,category])=>category===group).map(([name])=>backgroundRow(name)).join('')+'</div>');
 return advanceCounts(Object.entries(wanted).map(([rank,count])=>[`${rank.toUpperCase()} ${counts[rank]} / ${count}`,counts[rank]===count]))
  +issues.map(issue=>problemLine(issue)).join('')+`<div class="advance-skills">${groups.join('')}</div>`;
}
// The Background only moves a Skill between these four Ranks, through the same action as the Skill Matrix.
function backgroundRow(name){
 const current=baseSkillIndex(name),buttons=BACKGROUND_RANKS.map(([letter,rank],index)=>
  `<button type="button" data-skill-rank="${esc(name)}" data-rank-index="${index}" data-focus-key="${esc(`${name}-${index}`)}" `
  +`aria-pressed="${current===index}" aria-label="${esc(`${name}: ${rank}`)}" title="${rank}">${letter}</button>`).join('');
 return `<div class="advance-skill"><span>${esc(name)}</span><span class="advance-ranks">${buttons}</span></div>`;
}

// ---------- Milestones, after Level 1

// The same field as Combat Stats: its action saves the bonus and draws the sheet again.
function milestonesStep(){
 return `<div class="advance-milestones">${milestoneChoices().map(milestoneField).join('')}</div>`;
}

// ---------- Step 2: Edges

// The bonus Skill Edges of Levels 2, 6 and 12 are among the Edges left, in the book's words (Core p. 19).
function bonusEdgeRules({bonusEdges}){
 return bonusEdges.map(({level,rank})=>`<p class="advance-rule">Level ${level}: You gain one Skill Edge for which you qualify. `
  +`It may not be used to Rank Up a Skill to ${rank} Rank. <small>(Core p. 19)</small></p>`).join('');
}
/* Once every slot is taken, no Edge is offered until one is removed; when only the bonus Edges are left, only the Skill Edges they
 * can be are (Core p. 19). The window keeps to the slots (decided by the user): the Edges tab stays free, and reports what is over.
 * The Edges that Features give use no slot, and are chosen here too (decided by the user). */
function edgesStep(left){
 const problems=skillEdgeProblems(),taken=edgesUsingSlots(),slots=progressionSlots().edges;
 const onlyBonus=left.bonusEdges.length>=left.edges;
 const isBonus=item=>item.category==='Skill'&&left.bonusEdges.some(({level})=>requiredLevel(item)<level);
 const fits=item=>left.edges>0&&(!onlyBonus||isBonus(item));
 const takenRows=state.edges.map((entry,index)=>({entry,index})).filter(({entry})=>String(entry.name||'').trim())
  .map(({entry,index})=>takenEdgeRow(judgeEntry('edges',entry,index),problems[index]));
 const {open,locked}=byQualification(catalogFor('edges')
  .filter(item=>fits(item)&&levelAvailable(item)&&matchesSearch(item)&&(item.repeatable||!namedEdge(item)))
  .map(item=>({item,check:prereqStatus(item)})));
 const rows=open.map(({item,check})=>advanceRow({
  id:item.id,name:item.name,facts:`${item.category||'Edge'}${checkNote(check)}`,text:rulesText(item),
  button:takeButton(`data-advance-take="edges" data-advance-id="${esc(item.id)}"`,item.name,`take-${item.id}`)
 }));
 return bonusEdgeRules(left)+advanceCounts([[`EDGES ${taken.length} / ${slots}`,taken.length>=slots]])+slotsFull(!left.edges,'Edge')
  +featureOptionsSection('Edges given by Features',picksOf('edges').map(source=>featureOption(source.feature,pickControl(source))))
  +advanceSearchField()
  +advanceList('Taken',takenRows)+advanceList('You qualify for',rows)+lockedList('Edges',locked);
}
function namedEdge(item){return state.edges.find(entry=>sameName(entry.name,item.name));}
/* A taken Edge keeps the fields of its card in the Edges tab: its Skill, its Type or its options. One that a Feature gives says
 * which one. */
function takenEdgeRow(judged,edgeProblem){
 const {entry,index,item}=judged,remove=`data-remove="edges" data-index="${index}"`;
 if(!item){
  return advanceRow({name:entry.name,facts:'Not in these rules',taken:true,look:'has-problem',button:takenButton(remove,entry.name,`edge-${index}`)});
 }
 const fields=item.category==='Skill'?skillEdgeFields(judged):item.name==='Elemental Connection'?elementalTypeField(judged):'';
 const source=entry.grantedBy&&` · given by ${listFeature(entry.grantedBy)?.name||'a Feature'}`;
 return advanceRow({
  id:item.id,name:item.name,facts:`${item.category||'Edge'}${source||''}`,taken:true,look:takenLook(judged,edgeProblem),
  extra:`${fields}${choiceControl(item,entry,'edges',index)}${advanceProblem(judged,edgeProblem)}`,
  button:takenButton(remove,item.name,`edge-${index}`)
 });
}

// ---------- Step 3: Features, Classes first

function featuresStep(left){
 const classes=state.classes.map((entry,index)=>({entry,index})).filter(({entry})=>classOf(entry));
 const {features:slots,trainingFeatures}=progressionSlots(),used=slots-left.features,training=trainingFeatures-left.trainingFeatures;
 return advanceCounts([
  // A Trainer takes as many Classes as it likes, up to four (Core pp. 13–14, 58).
  [`CLASSES ${classes.length} · MAX ${CLASS_SLOTS}`],[`FEATURES ${used} / ${slots}`,used>=slots],
  [`TRAINING ${training} / ${trainingFeatures}`,training>=trainingFeatures]
 ])+slotsFull(!left.features&&!left.trainingFeatures,'Feature')+advanceTabs(classes,left)+featuresTabContent(classes,left);
}
// The tab shown: the tree of a Class taken, or the lists of the Classes and General Features. A Class removed leaves its tab.
function featuresTabContent(classes,left){
 const shown=classes.find(({index})=>index===advance.tab);
 if(!shown)advance.tab=-1;
 return shown?classTreeSection(shown,left):advanceSearchField()+classesSection(classes,left)+generalFeaturesSection(left);
}
/* The tabs of the Features step (decided by the user): CLASSES & FEATURES, then one for each Class taken, with its status as in the
 * Classes tab. None without a Class. */
function advanceTabs(classes,left){
 if(!classes.length)return '';
 const {features:slots}=progressionSlots(),used=slots-left.features;
 const first=advanceTab({index:-1,emblem:'☰',name:'Classes & Features',detail:`${used} / ${slots} FEATURES`,look:'advance-tab-first'});
 return `<div class="advance-tabs" role="tablist" aria-label="Classes and Features">${first}`
  +'<span class="advance-tab-separator" aria-hidden="true"></span>'
  +classes.map(({entry,index})=>classAdvanceTab(judgeEntry('classes',entry,index))).join('')+'</div>';
}
function classAdvanceTab(judged){
 const {entry,index,item}=judged,status=classStatus(judged),count=classFeatureCount(item.id,entry);
 const detail=specializationNames(entry).join(', ').toUpperCase()||countedWord(count,'FEATURE');
 return advanceTab({index,emblem:classIcon(item),name:item.name,detail,status,mark:{invalid:'!',review:'?',met:'●'}[status]});
}
// One tab. index: the Class it shows, -1 for the lists. status: invalid or review, which colour its mark.
function advanceTab({index,emblem,name,detail,status='',mark='',look=''}){
 const isSelected=index===advance.tab;
 const button=classNames('class-select-tab',isSelected&&'is-active',status==='invalid'&&'is-invalid',status==='review'&&'needs-review');
 return `<div class="${classNames('class-tab-item',look)}"><button type="button" role="tab" class="${button}" `
  +`data-advance-tab="${index}" data-focus-key="tab-${index}" aria-selected="${isSelected}">`
  +`<span class="class-tab-emblem">${emblem}</span>`
  +`<span class="class-tab-copy"><strong>${esc(name)}</strong><small>${esc(detail)}</small></span>`
  +`<span class="class-tab-status" aria-hidden="true">${mark}</span></button></div>`;
}
// Why nothing more is offered. kind: what the slots are for.
function slotsFull(isFull,kind){
 return isFull?`<p class="advance-note">Every ${kind} slot is taken: remove one to choose another.</p>`:'';
}
/* The Features of a Class taken are chosen in its tree, as in the Classes tab: the same drawing, the same actions. Without a slot left
 * for a Class Feature, the tree offers none (classFeatures of trainerChoicesLeft()). Its tab names it. */
function classTreeSection({entry,index},left){
 return `<div class="class-tree-shell">${renderClassTree(classOf(entry),index,{canAdd:left.classFeatures>0})}</div>`;
}
// A Class uses a Feature slot that a Class Feature may take, and gives its Class Feature (Core pp. 19, 58).
function classesSection(classes,left){
 const taken=classes.map(({entry,index})=>{
  const judged=judgeEntry('classes',entry,index),{item}=judged,root=classRootFeature(item),status=classStatus(judged);
  return advanceRow({
   id:root?.id,name:item.name,facts:specializationNames(entry).join(', ')||'Class',taken:true,
   look:{invalid:'has-problem',review:'needs-review'}[status]||'',
   extra:`${statChoiceControl(item,entry,'classes',index)}${choiceControl(item,entry,'classes',index)}${advanceProblem(judged)}`,
   button:takenButton(`data-remove="classes" data-index="${index}"`,item.name,`class-${index}`)
  });
 });
 const isFull=!left.classFeatures||state.classes.filter(entry=>String(entry.name||'').trim()).length>=CLASS_SLOTS;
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
/* The free Training Feature ignores prerequisites: while it isn't taken, every Training Feature is offered. Once the regular slots
 * are taken, only the Training Features are, while that one is left. */
function generalFeaturesSection(left){
 const taken=state.features.map((entry,index)=>({entry,index}))
  .filter(({entry})=>!entry.grantedBy&&String(entry.name||'').trim()&&isGeneralFeatureEntry(entry))
  .map(({entry,index})=>takenFeatureRow(judgeEntry('features',entry,index),left));
 const owned=item=>state.features.some(entry=>featureOf(entry)?.id===item.id);
 const fits=item=>left.features>0||left.trainingFeatures>0&&item.category==='Training';
 const offered=generalFeatures().filter(item=>fits(item)&&levelAvailable(item)&&matchesSearch(item)&&(item.repeatable||!owned(item)))
  .map(item=>({item,check:prereqStatus(item),free:left.trainingFeatures>0&&item.category==='Training'}));
 const {open,locked}=byQualification(offered,({check,free})=>free||check.ok||check.unknown);
 const rows=open.map(({item,check,free})=>advanceRow({
  id:item.id,name:item.name,facts:`${item.category}${free&&!check.ok?' · FREE TRAINING FEATURE':checkNote(check)}`,text:rulesText(item),
  button:takeButton(`data-advance-take="features" data-advance-id="${esc(item.id)}"`,item.name,`take-${item.id}`)
 }));
 return advanceList('General Features taken',taken)+advanceList('General Features you qualify for',rows)+lockedList('General Features',locked);
}
/* A taken Feature keeps the fields of its card: its Rank, raised while a slot is left, its Stat, its options and the Features it
 * gives. The Edges it gives are chosen in the Edges step. */
function takenFeatureRow(judged,left){
 const {entry,index,item}=judged,name=item?.name||entry.name;
 const fields=item?rankControl(item,entry,index,acquisitionContext(entry),left.features>0)+statChoiceControl(item,entry,'features',index)
  +choiceControl(item,entry,'features',index)+featurePickControls(item,entry,'features'):'';
 return advanceRow({
  id:item?.id,name,facts:`${entrySourceText(judged)||item?.category||'Feature'}`,taken:true,look:item?takenLook(judged):'has-problem',
  extra:`${fields}${advanceProblem(judged)}`,
  button:takenButton(`data-remove="features" data-index="${index}"`,name,`feature-${index}`)
 });
}
function entrySourceText({entry,item}){
 return item?.category==='Training'&&entry===freeTrainingEntry()?'Free Training Feature · prerequisites ignored':'';
}

// ---------- Step 4: Stats

// The same cards as Combat Stats: their buttons run the same action.
// The points of a milestone must go to Attack or Special Attack (Core p. 19): their count shows while some are left.
function statsStep(){
 const allocation=statAllocation(),{used,total,attackLeft}=allocation;
 const counts=[[`STAT POINTS ${used} / ${total}`,used>=total],attackLeft&&[`${attackLeft} FOR ATTACK OR SP. ATTACK`,false]];
 return advanceCounts(counts.filter(Boolean))+`<div class="combat-stats">${statCardsMarkup(allocation)}</div>`;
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
  state.edges.push(dated({name:item.name}));
 }else if(type==='classes'){
  if(state.classes.filter(entry=>String(entry.name||'').trim()).length>=CLASS_SLOTS)return;
  state.classes.push(dated({name:item.name}));
  selectedClassIndex=state.classes.length-1;
 }else state.features.push(dated({name:item.name,featureId:item.id}));
 refreshPrerequisiteViews();save();
}
function showAdvanceStep(index){
 advance.step=Number(index);
 renderAdvanceDialog();
 advanceDialog.scrollTop=0;
}

// ---------- The Level

/* “Whenever a Trainer reaches 10 Experience or higher, they immediately subtract 10 Experience from their Experience Bank and gain
 * 1 Level. Leveling Up through a Milestone does not affect your Experience Bank.” (Core p. 461). One Level at a time: the window
 * offers what this Level gives, and the Level and its cost come with DONE. */
function levelUp({byMilestone=false}={}){
 if(state.level>=MAX_TRAINER_LEVEL||!byMilestone&&experienceBank()<10)return;
 openAdvance(()=>{
  if(!byMilestone)state.experience=experienceBank()-10;
  state.level++;
 });
}
// A correction only sets the Level: the bank and every choice stay as they are, and the sheet reports what no longer fits.
function correctLevel(level){
 state.level=clamp(Math.floor(Number(level)||state.level),1,MAX_TRAINER_LEVEL);
 render();save();
}

const MILESTONE_RULE='Milestones are the most straight forward way of leveling up. A Milestone represents meeting a significant goal. '
 +'For example, gaining a Badge or a Ribbon in a contest should be causes for a Milestone Level-Up. '
 +'Leveling Up through a Milestone does not affect your Experience Bank.';
function openLevel(){
 $('levelTitle').textContent=`Level ${state.level}`;
 $('levelContent').innerHTML=levelWindowMarkup();
 levelDialog.showModal();
}
function levelWindowMarkup(){
 const isMax=state.level>=MAX_TRAINER_LEVEL;
 const milestone=isMax?`<p class="advance-note">Trainers have a Maximum Level of ${MAX_TRAINER_LEVEL}. <small>(Core p. 19)</small></p>`
  :advanceButton({action:'data-milestone-level-up',icon:'up',label:'MILESTONE',detail:`TO LEVEL ${state.level+1}`,cost:'XP KEPT'})
   +'<p class="advance-note">The Level is gained with DONE, once every choice is made. To set it without them, use the correction.</p>';
 return `<section class="level-section"><h3>MILESTONE</h3><p class="advance-rule">${esc(MILESTONE_RULE)} <small>(Core p. 461)</small></p>`
  +`${milestone}</section>`
  +'<form class="level-section" id="levelForm"><h3>CORRECTION</h3>'
  +'<p class="advance-note">Sets the Level to fix a mistake. The Experience Bank and every choice stay as they are.</p>'
  +`<div class="level-correction"><label class="form-field"><span>LEVEL</span><input name="level" type="number" min="1" `
  +`max="${MAX_TRAINER_LEVEL}" step="1" value="${state.level}" inputmode="numeric" required></label>`
  +'<button type="submit">SET LEVEL</button></div></form>'+retrainSectionMarkup();
}

onAction('click',{
 openAdvance:()=>openAdvance(),
 advanceStep:showAdvanceStep,
 advanceTab:index=>{advance.tab=Number(index);renderAdvanceDialog();},
 advanceTake:(type,{dataset})=>takeFromAdvance(type,dataset.advanceId),
 closeAdvance,
 finishAdvance,
 resetAdvance,
 levelUp:()=>levelUp(),
 openLevel,
 milestoneLevelUp:()=>{levelDialog.close();levelUp({byMilestone:true});},
 closeLevel:()=>levelDialog.close()
});
onAction('input',{advanceSearch:(_,{value})=>{advance.search=value;renderAdvanceDialog();}});
levelDialog.addEventListener('submit',event=>{
 event.preventDefault();
 levelDialog.close();
 correctLevel(new FormData(event.target).get('level'));
});
// A click on the backdrop closes the window, as the other windows do.
levelDialog.addEventListener('click',({target})=>{if(target===levelDialog)levelDialog.close();});
advanceDialog.addEventListener('click',({target})=>{if(target===advanceDialog)closeAdvance();});
advanceDialog.addEventListener('cancel',event=>{event.preventDefault();closeAdvance();});
// The browser may close it by itself, such as on a second Escape: the copy never outlives its window.
advanceDialog.addEventListener('close',()=>{if(!advanceDialog.open)discardDraft();});
window.addEventListener('beforeunload',event=>{if(isDraftChanged())event.preventDefault();});
