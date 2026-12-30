// The tree of the Features of a Class, the options of those acquired, and the Recipes they open.

// The Features of a Class. names: the specializations to show in a [Branch] Class, or all of them without it.
function treeFeatures(classItem,names){
 const features=(window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[]).map(listFeature).filter(Boolean);
 return names?features.filter(({specialization})=>!specialization||names.includes(specialization)):features;
}
function treeRoot(classItem,features){return features.find(({name})=>sameName(name,classItem.name))||features[0];}
function classFeatureGraph(classItem,names){
 const {links,layout}=window.PTUClassTreeEngine,features=treeFeatures(classItem),root=treeRoot(classItem,features);
 if(!root)return {nodes:[],links:[],error:null};
 return layout(treeFeatures(classItem,names),links(features,root.id,{needed:prerequisiteLinks,gives:givesFeature}),root.id);
}
/* What judging the Features of a Class needs. names: its specializations, and shown: those whose Features are in its tree. */
function classTree(classItem,classIndex,sources=pickSources()){
 const classEntry=state.classes[classIndex],isBranch=window.PTUSpecializationEngine.isBranch(classItem),names=specializationNames(classEntry);
 return {classItem,classIndex,classEntry,isBranch,names,shown:isBranch?names:undefined,sources};
}
// How many Features of a Class are taken, its own included, and whether something is wrong in one of them: invalid, review or met.
function classProgress(classItem,classIndex,sources){
 const tree=classTree(classItem,classIndex,sources),features=treeFeatures(classItem,tree.shown);
 tree.rootId=treeRoot(classItem,features)?.id;
 const taken=features.filter(feature=>feature.id===tree.rootId||acquiredIndex(feature,tree.classEntry)>=0).map(node=>judgeTreeNode(node,tree));
 const has=status=>taken.some(judged=>judged.status===status);
 return {taken:taken.length,total:features.length,status:has('active-invalid')?'invalid':has('active-review')?'review':'met'};
}

/* canAdd: whether a Feature may be added, or a Rank raised. The CREATION and LEVEL UP window stops offering them once the Feature
 * slots are full (decided by the user); the Classes tab stays free.
 * The tree is a grid whose columns follow the width of the page. On a narrow one, the same nodes are an indented list: the styles
 * place them by their column, row and level, and draw either the links or the rails. */
function renderClassTree(classItem,classIndex,{canAdd=true,sources}={}){
 const tree={...classTree(classItem,classIndex,sources),canAdd},{classEntry,names,isBranch}=tree,graph=classFeatureGraph(classItem,tree.shown);
 if(!graph.nodes.length)return '<div class="tree-empty">No Class Feature tree is available in the catalogue.</div>';
 if(graph.error)return `<div class="tree-error">Class Feature dependency graph could not be rendered: ${esc(graph.error)}</div>`;
 Object.assign(tree,{rootId:graph.rootId,free:treeFreePick(tree)});
 const nodes=graph.nodes.map(node=>judgeTreeNode(node,tree)),taken=nodes.filter(({isRoot,ownedIndex})=>isRoot||ownedIndex>=0).length;
 const title=!isBranch?'CLASS FEATURES':names.length?classLabel(classEntry).toUpperCase():`CHOOSE A ${classItem.choice.label.toUpperCase()}`;
 const canvas=classNames('class-tree-canvas',graph.columns>3&&'is-wide'),count=isBranch&&!names.length?'':`<small>${taken} / ${nodes.length}</small>`;
 return `<div class="class-tree-block">
  <div class="class-tree-head"><span>${esc(title)}</span>${count}</div>${freeFeatureNotice(tree.free)}
  <div class="class-tree-viewport" data-tree-class-id="${esc(classItem.id)}">
   <div class="${canvas}" style="--columns:${graph.columns};--rows:${graph.rows}">
    ${treeLinks(graph,nodes)}${nodes.map(judged=>treePlace(judged,nodes,tree)).join('')}
   </div>
  </div>${treeLegend()}${treeOptions(nodes,tree)}${recipeList(graph.nodes)}
 </div>`;
}
/* What the state of a node shows. Each one has a colour in the styles, for the node, the lines to it and its key in the legend. */
const TREE_STATES={
 active:{key:'ACTIVE',mark:'✓'},available:{key:'AVAILABLE',mark:'＋'},locked:{key:'LOCKED',icon:'locked'},
 review:{key:'PENDING',mark:'?'},'active-review':{key:'PENDING',mark:'?'},'active-invalid':{key:'INVALID',mark:'!'}
};
function treeMark({mark,icon}){return `<i aria-hidden="true">${icon?gameIcon(iconName('interface',icon)):mark}</i>`;}
function treeLegend(){
 const keys=['active','available','locked','review','active-invalid'].map(status=>{
  return `<span class="tree-key ${status}">${treeMark(TREE_STATES[status])}${TREE_STATES[status].key}</span>`;
 });
 return `<div class="tree-legend">${keys.join('')}<span class="tree-key is-or">OR ALTERNATIVE</span></div>`;
}

/* The free Feature that this Class still gives in its tree (isTreePick()): {source, values}, with the value to pick of each Feature the
 * Trainer qualifies for, by its id. Nothing once it is taken. */
function treeFreePick({sources,classEntry}){
 const source=sources.find(one=>isTreePick(one)&&one.scope===classEntry&&one.entries.length<one.allowed);
 return source&&{source,values:new Map(pickChoices(source).filter(({blocked})=>!blocked).map(({item,value})=>[item.id,value]))};
}
function freeFeatureNotice(free){
 if(!free)return '';
 const {source,values}=free,{feature,pick}=source;
 if(!values.size)return pickNotOpenYet(pick.label,source,pickChoices(source));
 return `<div class="feature-pick free-feature"><strong>1 FREE FEATURE</strong>
  <p>${esc(feature.name)} gives one Feature for which you qualify: take it with ＋ FREE. It uses no Feature slot.
   <small>(${esc(pageReference(feature))})</small></p></div>`;
}
/* A Feature of the tree with its status: active, active-invalid or active-review once acquired; locked, review or available before.
 * ownedIndex: its entry in state.features, or -1. The Class itself gives its root. */
function judgeTreeNode(node,{classItem,classEntry,names,isBranch,rootId,sources}){
 const isRoot=node.id===rootId,ownedIndex=acquiredIndex(node,classEntry),isActive=isRoot||ownedIndex>=0;
 const needsSpecialization=isBranch&&!isRoot&&!names.length;
 const check=needsSpecialization
  ?{ok:false,unknown:false,missing:[`Choose the ${classItem.choice.label} of this Class first`],review:[]}
  :prereqStatus(node,{scope:classEntry});
 const tooEarly=requiredLevel(node)>state.level,invalid=tooEarly||!check.ok&&!check.unknown;
 const options=nodeOptionProblems({node,isRoot,entry:state.features[ownedIndex]},{classItem,classEntry,sources});
 const active=invalid||options.length?'active-invalid':check.unknown?'active-review':'active';
 const status=isActive?active:invalid?'locked':check.unknown?'review':'available';
 return {node,isRoot,ownedIndex,check,tooEarly,options,status};
}
// What is left to choose in an acquired Feature. The root has the options of its Class.
function nodeOptionProblems({node,isRoot,entry},{classItem,classEntry,sources}){
 if(!isRoot&&!entry)return [];
 const own=isRoot?optionProblems('classes',classItem,classEntry):optionProblems('features',node,entry);
 return [...own,...openPickProblems(node,{scope:classEntry,sources})];
}
// The state of the line between two Features: that of the second one, as long as the first one is taken.
function linkState(from,to,nodes){
 const [start,end]=[from,to].map(id=>nodes.find(({node})=>node.id===id));
 const isOpen=start.isRoot||start.ownedIndex>=0||end.status==='active-invalid';
 return isOpen?end.status:'locked';
}
/* The links of the grid. Those between the same two columns share one drawing, stretched to their distance: 100 of its units are the way
 * from one column to the other, or the height of a row. Those that lead nowhere yet are under the others. */
function treeLinks({nodes:places,links},nodes){
 const placeOf=id=>places.find(place=>place.id===id),drawings=new Map();
 const drawn=links.map(link=>({...link,start:placeOf(link.from),end:placeOf(link.to),state:linkState(link.from,link.to,nodes)}));
 for(const link of [...drawn.filter(({state})=>state==='locked'),...drawn.filter(({state})=>state!=='locked')]){
  const key=`--column:${link.start.column};--span:${link.end.column-link.start.column}`;
  drawings.set(key,(drawings.get(key)||'')+treeLink(link));
 }
 const height=Math.max(...places.map(({row})=>row))*100+100;
 return [...drawings].map(([place,lines])=>`<svg class="class-tree-links" style="${place}" viewBox="0 0 100 ${height}" preserveAspectRatio="none"
  aria-hidden="true">${lines}</svg>`).join('');
}
function treeLink({start,end,operator,rank,state}){
 const [from,to]=[start,end].map(({row})=>row*100+50),line=`<path d="M0 ${from}C50 ${from} 50 ${to} 100 ${to}"/>`;
 const title={OR:'Alternative prerequisite (OR)',RANK:`Rank ${rank} prerequisite`}[operator]||'Class tree connection';
 const look=classNames('tree-link',state,operator==='OR'&&'is-or',operator==='RANK'&&'is-rank');
 return `<g class="${look}"><title>${title}</title>${line.repeat(3)}</g>`;
}
// The lines of the indented list, on the left of a node. One that goes on to several Features has the state of the most advanced one.
function treeRail({at,from,to,isEnd},nodes){
 const order=['active','active-invalid','active-review','review','available','locked'],states=to.map(id=>linkState(from,id,nodes));
 return `<i class="${classNames('tree-rail',order.find(state=>states.includes(state)),isEnd&&'is-end')}" style="--at:${at}"></i>`;
}
function treePlace(judged,nodes,tree){
 const {column,row,level,rails}=judged.node;
 return `<div class="tree-place" style="--column:${column};--row:${row};--level:${level}">
  ${rails.map(rail=>treeRail(rail,nodes)).join('')}${treeNode(judged,tree)}</div>`;
}

const SUMMARY_LENGTH=150;
// A longer frequency takes two lines in its box, and a note one: the text then gives as many of its own.
const LONG_FREQUENCY=30;
const TREE_TEXT_LINES=4;
function treeNode(judged,tree){
 const {node,isRoot,status}=judged,activation=nodeActivation(judged),note=nodeNote(judged,tree);
 const lines=TREE_TEXT_LINES-(activation.length>LONG_FREQUENCY?1:0)-(note?1:0),longest=longestWord(node.name);
 const look=classNames('tree-node',status,isRoot&&'is-root',node.unmapped&&'is-unmapped',(longest>10||node.name.length>24)&&'has-long-name');
 const icon=iconName('classFeatures',node.id),emblem=isRoot||!icon?classIcon(tree.classItem):gameIcon(icon);
 return `<div class="${look}" style="--lines:${lines}" title="${esc(nodeDetails(judged))}">
  <div class="tree-node-top"><span class="tree-node-emblem">${emblem}</span>
   <strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(node.id)}"
    aria-label="Read the rules of ${esc(node.name)}">${esc(node.name)}</button></strong>
   ${isFreeNode(node,tree)?freeButton(node,tree):nodeState(judged)}
  </div>
  ${activation?`<span class="tree-node-activation">${esc(activation)}</span>`:''}
  <p class="tree-node-text">${nodeText(judged)}</p>${note}${nodeAction(judged,tree)}
 </div>`;
}
function longestWord(name){return Math.max(...name.split(/[\s-]/).map(({length})=>length));}
// A name with a very long word leaves no room for READY: the mark of the legend takes its place.
function nodeState({node,isRoot,status}){
 const state=TREE_STATES[status],word=status==='available'&&longestWord(node.name)<=12?'READY':status==='active'&&isRoot?'CLASS':'';
 return word?`<span class="tree-node-state is-word">${word}</span>`
  :`<span class="tree-node-state">${treeMark(state)}<span class="visually-hidden">${state.key}</span></span>`;
}
// What it still needs or what is wrong with it, then the start of its rules, which the problems of an acquired Feature replace.
function nodeText({node,check,tooEarly,options,status}){
 const missing=[...(check.missing||[]),...(tooEarly?[`Trainer Level ${requiredLevel(node)}`]:[])];
 // Its own options come first: they are often what its prerequisites wait for.
 const choices=options.length?options:check.choose||[];
 const facts=[[status==='locked'?'NEEDS':'MISSING',missing],['TO CHOOSE',choices],['TO CONFIRM',check.review||[]]];
 const needs=facts.filter(([,texts])=>texts.length)
  .map(([label,texts])=>`<span class="tree-node-need"><b>${label}</b> ${esc(texts.join('; '))}</span>`);
 if(status==='active-invalid')return needs.join('');
 const rules=rulesText(node).replace(/\s+/g,' '),isCut=rules.length>SUMMARY_LENGTH;
 return needs.join('')+esc(isCut?`${rules.slice(0,SUMMARY_LENGTH).trimEnd()}…`:rules);
}
// The frequency with the tags it doesn't already name, and the Rank acquired.
function nodeActivation({node,isRoot,ownedIndex}){
 const {maxRank,rankOf}=window.PTUFeatureEngine,entry=state.features[ownedIndex];
 const base=String(node.activation||'').replace(/\s+/g,' ').trim();
 const tags=(node.tags||[]).map(tag=>`[${String(tag).replace(/[\[\]]/g,'')}]`).join(' ');
 const isComplete=tags.split(' ').every(word=>base.includes(word)),text=isComplete?base:[base,tags].filter(Boolean).join(' · ');
 return entry&&maxRank(node)>1?text.replace(/\[Ranked (\d+)\]/,`[Rank ${rankOf(node,entry)} / $1]`):text;
}
// All that the box is too small to show, for the pointer that stays on it.
function nodeDetails({node,check,options}){
 const line=(label,text)=>text?`${label}: ${text}`:'';
 return [
  line('PREREQUISITES',node.unmapped?'Dependency not explicitly mapped in catalogue':node.prerequisites||'No additional prerequisite'),
  ...(check.missing||[]).map(text=>line('MISSING',text)),
  ...(check.review||[]).map(text=>line('TO CONFIRM',text)),
  ...[...options,...(check.choose||[])].map(text=>line('TO CHOOSE',text)),
  line('SPECIALIZATION',node.specialization),line('SOURCE NOTE',node.dataNote),line('ADDITIONAL RULES',node.specialRules),
  line('TRIGGER',node.trigger),line('TARGET',node.target)
 ].filter(Boolean).join(' | ');
}
function nodeNote({node,ownedIndex},{classItem,names,sources}){
 const entry=state.features[ownedIndex],isFree=entry&&sources.some(source=>isTreePick(source)&&source.entries.some(one=>one.entry===entry));
 const isSpecialized=node.specialization||window.PTUSpecializationEngine.isRepeatable(classItem,node);
 const note=names.length&&isSpecialized?(node.specialization||names.join(', ')).toUpperCase():node.unmapped?'PREREQUISITES NOT MAPPED':'';
 return note?`<span class="tree-node-note">${isFree?'FREE · ':''}${esc(note)}</span>`:'';
}
// Whether a Feature can be the free one of its Class. Its button then takes the place of its state, which says no more.
function isFreeNode({id},{free}){return Boolean(free?.values.has(id));}
function freeButton({id,name},{classIndex}){
 return `<button type="button" class="tree-node-free" data-tree-free="${esc(id)}" data-tree-class="${classIndex}" `
  +`title="Take ${esc(name)} for free: it uses no Feature slot">＋ FREE</button>`;
}
function nodeAction({node,isRoot,ownedIndex,status,check},{classIndex,canAdd,free}){
 if(isRoot||status==='locked')return '';
 if(ownedIndex>=0){
  return `<button type="button" class="tree-node-action remove" data-remove-feature="${ownedIndex}" title="Remove ${esc(node.name)}">×</button>`;
 }
 if(!canAdd||isFreeNode(node,{free}))return '';
 const hint=status==='review'?`Add ${node.name}. ${pendingText(check)}`:`Add ${node.name}`;
 return `<button type="button" class="tree-node-action add" data-tree-add="${esc(node.id)}" data-tree-class="${classIndex}" `
  +`title="${esc(hint)}">＋</button>`;
}

// The Ranks, Stats, options and picks of the acquired Features. They stay out of the boxes of the tree, which have a fixed size.
function treeOptions(nodes,{classItem,classEntry,names,canAdd,sources:open}){
 const sources=open.filter(source=>!isTreePick(source)).filter(({feature,scope})=>
  feature.classId===classItem.id&&(!scope||scope===classEntry)&&(!feature.specialization||names.includes(feature.specialization)));
 const ofNodes=nodes.map(judged=>{
  const picks=sources.filter(({feature})=>feature.id===judged.node.id).map(pickControl);
  return featureOption(judged.node,acquiredControls(judged,classEntry,canAdd)+picks.join(''));
 });
 const outside=sources.filter(({feature})=>!nodes.some(({node})=>node.id===feature.id))
  .map(source=>featureOption(source.feature,pickControl(source)));
 return featureOptionsSection('Feature options',[...ofNodes,...outside]);
}
function acquiredControls({node,isRoot,ownedIndex},classEntry,canAdd){
 const entry=state.features[ownedIndex];
 if(!entry||isRoot)return '';
 return rankControl(node,entry,ownedIndex,{scope:classEntry},canAdd)+statChoiceControl(node,entry,'features',ownedIndex)
  +choiceControl(node,entry,'features',ownedIndex)+milestoneStatControl(node,entry,ownedIndex);
}

// Recipes of the acquired Features of a Class ("any Recipe for which you qualify"), with what the others still need.
function recipeList(nodes){
 const acquired=acquiredFeatureIds(),open=ownedFeatureIds(),grants=window.PTU_CATALOG.relations?.grants||{};
 const given=nodes.filter(({id})=>acquired.has(id)).flatMap(({id})=>grants[id]||[]).map(grant=>listFeature(grant.feature));
 const recipes=given.filter(item=>item?.category==='Recipe');
 if(!recipes.length)return '';
 const button=item=>{
  const check=open.has(item.id)?null:prereqStatus(item),needed=check&&[...check.missing,...check.choose,...check.review].join(', ');
  return `<button type="button" class="${classNames('recipe',check&&'is-locked')}" data-feature-rules="${esc(item.id)}"
   aria-label="Read the rules of ${esc(item.name)}">
   <strong>${esc(item.name)}</strong><small>${check?`NEEDS ${esc(needed)}`:'AVAILABLE'}</small>
  </button>`;
 };
 return `<section class="feature-options" aria-label="Recipes">
  <h4>RECIPES</h4><div class="recipe-list">${recipes.map(button).join('')}</div>
 </section>`;
}

// Takes a Feature from the tree of a Class. What the sheet can't check doesn't prevent it.
function addClassFeature(id,classEntry){
 const classItem=classOf(classEntry),feature=listFeature(id);
 if(!classItem||!feature||acquiredIndex(feature,classEntry)>=0||requiredLevel(feature)>state.level)return;
 const status=prereqStatus(feature,{scope:classEntry});
 if(!status.ok&&!status.unknown)return;
 const isRepeatable=window.PTUSpecializationEngine.isRepeatable(classItem,feature);
 const specialization=isRepeatable?specializationNames(classEntry)[0]:'';
 state.features.push(dated({
  name:feature.name,featureId:feature.id,classId:classItem.id,className:classItem.name,...(specialization&&{specialization})
 }));
 refreshPrerequisiteViews();save();
}
// The free one: an ordinary pick, so that it uses no slot and goes with its Class.
function addFreeFeature(id,classEntry){
 const free=treeFreePick({sources:pickSources(),classEntry}),value=free?.values.get(id);
 if(!value)return;
 const {feature,pick,entries}=free.source;
 setPick(feature.id,pick.id,entries.length,value,classEntry);
 refreshPrerequisiteViews();save();
}
onAction('click',{
 treeFree:(id,{dataset})=>addFreeFeature(id,state.classes[Number(dataset.treeClass)]),
 treeAdd:(id,{dataset})=>addClassFeature(id,state.classes[Number(dataset.treeClass)]),
 removeFeature:index=>removeEntry('features',Number(index))
});
