// What the lists of Classes, Edges and General Features share: how an entry is judged, its card, and how it is added, changed and removed.

/* The three lists. label: what an entry is called. isShown: whether an entry of the save belongs to the list.
 * draw: shows the judged entries (judgeEntry). */
const BUILD_LISTS={
 classes:{label:'Class',isShown:()=>true,draw:entries=>drawClasses(entries)},
 edges:{label:'Edge',isShown:entry=>Boolean(String(entry.name||'').trim()),draw:entries=>drawEdges(entries)},
 features:{label:'General Feature',isShown:entry=>isGeneralFeatureEntry(entry),draw:entries=>drawGeneralFeatures(entries)}
};
function renderEntries(type){
 const scroll=captureRenderScroll(),{isShown,draw}=BUILD_LISTS[type],problems=type==='edges'?skillEdgeProblems():[];
 fillNameList(type);
 const entries=state[type].map((entry,index)=>({entry,index})).filter(({entry})=>isShown(entry));
 const ofGear=type==='edges'?gearEdgeProblems():[],judgedGear=gearEntries(type).map((entry,index)=>judgeGearEntry(type,entry,ofGear[index]));
 draw([...entries.map(({entry,index})=>judgeEntry(type,entry,index,problems[index])),...judgedGear]);
 renderValidation(type);
 if(type==='classes'){renderValidation('features');renderProfile();}
 renderProgressionCounts();
 restoreRenderScroll(scroll);
}
// The names offered by the field of an entry that has none yet.
function fillNameList(type){
 const id=nameListId(type),items=type==='features'?generalFeatures():catalogFor(type).filter(levelAvailable);
 if(!$(id)){
  const list=document.createElement('datalist');
  list.id=id;
  document.body.appendChild(list);
 }
 $(id).innerHTML=nameOptions(items);
}
function nameListId(type){return `${type}Catalog`;}
function nameOptions(items){return items.map(({name})=>`<option value="${esc(name)}"></option>`).join('');}
// The catalogue element of an entry, found by its name.
function namedItem(type,entry){return byName(catalogFor(type),entry?.name);}

// ---------- How an entry is judged

/* What the sheet shows about an entry of the save.
 * check: its prerequisites. tooEarly: it asks for a higher Level. edgeProblem: what the rules of the Skill Edges report.
 * options: what is empty or wrong in its options, with the Features it lets pick (optionProblems(), entryPickProblems()). */
function judgeEntry(type,entry,index,edgeProblem=''){
 const item=namedItem(type,entry),orphan=type==='features'&&isOrphan(entry);
 return {
  type,entry,index,item,orphan,edgeProblem,
  check:orphan?orphanCheck(entry):item?prereqStatus(item,entryContext(type,entry)):{ok:true,unknown:false},
  tooEarly:Boolean(item)&&requiredLevel(item)>state.level,
  options:[...optionProblems(type,item,entry),...entryPickProblems(type,item,entry)],
  outOfRules:!item&&isOutOfRules(type,entry)
 };
}
// The same for an Edge or a Feature that the gear worn gives: it ignores the prerequisites and the Level, and has no place in the state.
function judgeGearEntry(type,entry,edgeProblem=''){
 const item=namedItem(type,entry);
 return {
  type,entry,index:-1,item,orphan:false,edgeProblem,check:{ok:true,unknown:false},tooEarly:false,
  options:optionProblems(type,item,entry),outOfRules:false
 };
}
// A Class gives the picks of its root Feature.
function entryPickProblems(type,item,entry){
 if(type==='edges'||!item)return [];
 return type==='classes'?openPickProblems(classRootFeature(item),{scope:entry}):openPickProblems(item);
}
function orphanCheck(entry){
 return {ok:false,unknown:false,reason:`It belongs to ${featureOf(entry).className}, which this Trainer doesn't have`};
}
function entryContext(type,entry){
 if(type==='classes')return {scope:entry};
 return type==='features'||entry.grantedBy?acquisitionContext(entry):{};
}
function isUnmet({check}){return !check.ok&&!check.unknown;}
function needsReview({check}){return !check.ok&&Boolean(check.unknown);}
// Whether it can't be taken as it stands: its prerequisites, its Level, or the rules of the Skill Edges.
function breaksRules(judged){return Boolean(judged.edgeProblem)||judged.tooEarly||isUnmet(judged);}
// The same, or an option to choose. An Edge is marked as invalid even when its prerequisites only need a review.
function isInvalidEntry(judged){
 return breaksRules(judged)||judged.options.length>0||judged.type==='edges'&&!judged.check.ok;
}
function optionWarnings({options}){return options.map(text=>problemLine(`${text}.`)).join('');}

// ---------- The card of an entry

function entryCard(judged,content){
 const {type,item}=judged,isClass=type==='classes';
 const look=classNames(
  isClass?'class-entry-card':'build-card',
  isInvalidEntry(judged)&&'is-invalid',
  needsReview(judged)&&'needs-review',
  judged.entry.gear&&'is-gear'
 );
 const button=judged.entry.gear?editGearButton:removeButton;
 const header=isClass?classCardHeader(judged):`<div class="entry-row">${entryName(judged)}${button(judged)}</div>`;
 return `<article class="${look}">${header}${entrySource(judged)}${outOfRulesNotice(judged)}${content}</article>`;
}
// Its name can be typed until the catalogue knows it.
function entryName({type,entry,index,item,outOfRules}){
 const isClass=type==='classes';
 if(item||outOfRules)return `<strong class="entry-name">${esc(isClass?classLabel(entry):item?.name||entry.name)}</strong>`;
 const prompt=isClass?'Choose a Class…':`Add ${BUILD_LISTS[type].label}…`;
 return `<input list="${nameListId(type)}" autocomplete="off" data-entry="${type}" data-index="${index}" data-key="name"
  placeholder="${prompt}" value="${esc(entry.name)}">`;
}
function removeButton({type,index}){
 return `<button class="entry-remove" data-remove="${type}" data-index="${index}" aria-label="Remove ${BUILD_LISTS[type].label}">×</button>`;
}
// What gear gives goes with it: its card is where it is changed.
function editGearButton({entry:{gear,gearId}}){
 return `<button type="button" class="custom-equipment-edit" data-edit-custom-equipment="${esc(gearId)}"
  aria-label="Edit ${esc(gear)}">EDIT ITEM</button>`;
}
// Where an entry that uses no slot comes from.
function entrySource({entry,item}){
 if(entry.gear)return `<p class="entry-source">✦ GIVEN BY ${esc(entry.gear.toUpperCase())} · WHILE WORN · NO SLOT USED</p>`;
 if(entry.grantedBy)return `<p class="entry-source">GIVEN BY ${esc((listFeature(entry.grantedBy)?.name||'').toUpperCase())} · NO SLOT USED</p>`;
 const isFree=item?.category==='Training'&&entry===freeTrainingEntry();
 return isFree?'<p class="entry-source">FREE TRAINING FEATURE · PREREQUISITES IGNORED</p>':'';
}
function outOfRulesNotice({outOfRules}){
 return outOfRules?problemLine(`Not in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}). It is kept, without any effect.`):'';
}
function problemLine(text,look=''){return `<div class="${classNames('validation-item',look)}">${esc(text)}</div>`;}
function prerequisiteWarning({item,check}){
 if(!item||check.ok)return '';
 const reason=check.unknown&&check.review?.join(', ')||check.reason||item.prerequisites||'See catalogue entry';
 return problemLine(`Prerequisite ${check.unknown?'needs manual review':'not currently met'}: ${reason}`,'prerequisite-alert');
}
// The rules of the Skill Edges may already have reported the Level.
function levelWarning({item,tooEarly,edgeProblem}){
 const isReported=item?.category==='Skill'&&/\bTrainer Level\b/i.test(edgeProblem);
 return tooEarly&&!isReported?problemLine(`Requires Trainer Level ${requiredLevel(item)}; current level is ${state.level}.`):'';
}
// How many entries a category has, with those of the gear on a line of their own. text(count): the words for the others.
function entryCount(entries,text){
 const fromGear=entries.filter(({entry})=>entry.gear).length;
 return text(entries.length-fromGear)+(fromGear?`<br>${fromGear} BY GEAR`:'');
}
// The card of a General Feature. What gear gives has nothing to choose here.
function elementCard(judged){
 const {type,entry,index,item}=judged;
 if(!item)return entryCard(judged,'');
 const line=(label,text)=>text?`<small>${label} · ${esc(text)}</small>`:'';
 const group=String(item.category||item.group||type).toUpperCase(),tags=(item.tags||[]).map(tag=>`[${tag}]`).join(' ');
 const ranks=!entry.gear?rankControl(item,entry,index)+statChoiceControl(item,entry,type,index)+featurePickControls(item,entry):'';
 return entryCard(judged,`<div class="entry-detail">
   <span>${esc(group)} · ${esc(pageReference(item).toUpperCase())}</span>
   <p>${esc(rulesText(item))}</p>
   ${line('ACTIVATION',item.activation)}${line('TRIGGER',item.trigger)}${line('TARGET',item.target)}${line('TAGS',tags)}
   ${ranks}${entry.gear?gearOptionsLine(judged):choiceControl(item,entry,type,index)}${rulesButton(item)}
   ${line('PREREQUISITES',item.prerequisites||'See source entry')}
  </div>${prerequisiteWarning(judged)}${levelWarning(judged)}${optionWarnings(judged)}`);
}
// A group of cards under its title. look: the class of its own colours.
function buildGroup({icon,title,subtitle,count,body,look=''}){
 return `<section class="${classNames('build-group',look)}">
  <header class="build-group-head">
   <span class="build-group-emblem">${icon}</span>
   <div class="build-group-heading"><strong>${esc(title.toUpperCase())}</strong><small>${subtitle}</small></div>
   <span class="build-group-count">${count}</span>
  </header>
  <div class="build-group-cards">${body}</div>
 </section>`;
}
// The field and the button that add an element by its name. action: the data attribute of the button.
// attributes: those of the field, if it does something else.
function addByNameControl({id,listId,label,prompt,items,action,button,attributes=''}){
 return `<div class="build-add">
  <label for="${id}">${label}</label>
  <input id="${id}" list="${listId}" autocomplete="off" placeholder="${prompt}" ${attributes}>
  <datalist id="${listId}">${nameOptions(items)}</datalist>
  <button type="button" ${action}>＋ ${button}</button>
 </div>`;
}
function renderProgressionCounts(){
 const {edges,features,trainingFeatures}=progressionSlots();
 $('edgeSlotCount').textContent=`${edges} AVAILABLE`;
 $('featureSlotCount').textContent=`${features} + ${trainingFeatures} TRAINING`;
 renderSlotGauges();
}

// ---------- Where the page is scrolled and what has the focus, as drawing a list again would lose them

// Those of the Classes tab: the CREATION window keeps the scroll of its own trees.
function classTreeViewports(){return [...$('classesList').querySelectorAll('.class-tree-viewport[data-tree-class-id]')];}
function captureRenderScroll(){
 const position=element=>({element,left:element.scrollLeft,top:element.scrollTop}),ancestors=[];
 for(let element=$('classesList').parentElement;element&&element!==document.body;element=element.parentElement){
  const isScrollable=element.scrollHeight>element.clientHeight+1||element.scrollWidth>element.clientWidth+1;
  if(isScrollable)ancestors.push(position(element));
 }
 const trees=classTreeViewports().map(tree=>({...position(tree),id:tree.dataset.treeClassId}));
 return {left:window.scrollX,top:window.scrollY,trees,ancestors,focusKey:document.activeElement?.dataset?.focusKey};
}
function restoreRenderScroll({left,top,trees,ancestors,focusKey}){
 const restore=(element,saved)=>{element.scrollLeft=saved.left;element.scrollTop=saved.top;};
 ancestors.forEach(saved=>restore(saved.element,saved));
 trees.forEach(saved=>{
  // The tree was drawn again: it is another element.
  const tree=classTreeViewports().find(({dataset})=>dataset.treeClassId===saved.id);
  if(tree)restore(tree,saved);
 });
 if(focusKey)document.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)?.focus({preventScroll:true});
 window.scrollTo(left,top);
}

// ---------- Adding, changing and removing

const CLASS_SLOTS=4;
function addClass(){
 if(state.classes.length>=CLASS_SLOTS){alert('A Trainer has four Class slots. Remove a Class acquisition before adding another.');return;}
 state.classes.push(dated({name:''}));
 selectedClassIndex=state.classes.length-1;
 renderEntries('classes');save();
}
/* Adds the element named in a field. A name that isn't in the list, or that the Trainer already has, gives the focus back to the field.
 * list: what can be added. owned: the entries of the Trainer. refusal(item): why it can't be taken, to tell the player.
 * entry(item): the entry to save. added(item, entry): what to do before the lists are drawn again. */
function addNamed(field,{list,owned,refusal,entry,added}){
 const item=list.find(({name})=>sameName(name,field.value));
 if(!item){field.focus();return;}
 const reason=refusal?.(item);
 if(reason){alert(reason);field.focus();return;}
 if(!item.repeatable&&owned.some(one=>one.featureId===item.id||sameName(one.name,item.name))){field.value='';field.focus();return;}
 const taken=dated(entry(item));
 owned.push(taken);
 added?.(item,taken);
 refreshPrerequisiteViews();save();
}
// type: classes, edges or features.
function removeEntry(type,index){
 if(type!=='classes')state[type].splice(index,1);
 else if(!removeClass(index))return;
 prunePicks();refreshPrerequisiteViews();save();
}
// Saves the name or an option of an entry.
function changeEntry(type,{value,dataset:{index,key}}){
 const entry=state[type][Number(index)];
 // A Class, an Edge or a Feature keeps its name once it is taken.
 if(key==='name'&&String(entry.name||'').trim())return;
 if(type==='classes'&&key.startsWith('choice')){if(setClassChoice(entry,key,value))prunePicks();}
 else entry[key]=value;
 refreshPrerequisiteViews();save();
}
onAction('click',{
 classTab:index=>{selectedClassIndex=Number(index);renderEntries('classes');},
 addClass,
 remove:(type,{dataset})=>removeEntry(type,Number(dataset.index))
});
onAction('change',{entry:changeEntry});
