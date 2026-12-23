// The tree of the Features of a Class, the options of those acquired, and the Recipes they open.

// names: the specializations to show in a [Branch] Class, or all of them without it.
function classFeatureGraph(classItem,names){
 const {links,layout}=window.PTUClassTreeEngine;
 const features=(window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[]).map(listFeature).filter(Boolean);
 const root=features.find(feature=>sameName(feature.name,classItem.name))||features[0];
 if(!root)return {nodes:[],links:[],error:null};
 const shown=names?features.filter(({specialization})=>!specialization||names.includes(specialization)):features;
 return layout(shown,links(features,root.id,{needed:prerequisiteLinks,gives:givesFeature}),root.id);
}

/* canAdd: whether a Feature may be added, or a Rank raised. The CREATION and LEVEL UP window stops offering them once the Feature
 * slots are full (decided by the user); the Classes tab stays free. */
function renderClassTree(classItem,classIndex,{canAdd=true}={}){
 const classEntry=state.classes[classIndex],isBranch=window.PTUSpecializationEngine.isBranch(classItem),names=specializationNames(classEntry);
 const graph=classFeatureGraph(classItem,isBranch?names:undefined);
 if(!graph.nodes.length)return '<div class="tree-empty">No Class Feature tree is available in the catalogue.</div>';
 if(graph.error)return `<div class="tree-error">Class Feature dependency graph could not be rendered: ${esc(graph.error)}</div>`;
 const tree={classItem,classIndex,classEntry,names,isBranch,graph,canAdd};
 const nodes=graph.nodes.map(node=>judgeTreeNode(node,tree)),{width,height}=graph;
 const title=!isBranch?'CLASS SPECIALIZATION':names.length?classLabel(classEntry).toUpperCase():`CHOOSE A ${classItem.choice.label.toUpperCase()}`;
 return `<div class="class-tree-block">
  <div class="class-tree-head"><span>${esc(title)}</span><small>${nodes.length} FEATURES</small></div>
  <div class="class-tree-viewport" data-tree-class-id="${esc(classItem.id)}">
   <div class="class-tree-canvas" style="width:${width}px;height:${height}px">
    <svg class="class-tree-links" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
     ${graph.links.map(link=>treeLink(link,nodes)).join('')}
    </svg>${nodes.map(judged=>treeNode(judged,tree)).join('')}
   </div>
  </div>${TREE_LEGEND}${treeOptions(nodes,tree)}${recipeList(graph.nodes)}
 </div>`;
}
const TREE_LEGEND=`<div class="tree-legend">
 <span class="active-key">ACTIVE</span><span class="available-key">AVAILABLE</span><span class="locked-key">LOCKED</span>
 <span class="review-key">CHECK</span><span class="invalid-key">INVALID</span>
 <span class="logic-key">DASHED LINK · OR ALTERNATIVE</span>
</div>`;

/* A Feature of the tree with its status: active, active-invalid or active-review once acquired; locked, review or available before.
 * ownedIndex: its entry in state.features, or -1. The Class itself gives its root. */
function judgeTreeNode(node,{classItem,classEntry,names,isBranch,graph}){
 const isRoot=node.id===graph.rootId,ownedIndex=acquiredIndex(node,classEntry),isActive=isRoot||ownedIndex>=0;
 const needsSpecialization=isBranch&&!isRoot&&!names.length;
 const check=needsSpecialization
  ?{ok:false,unknown:false,missing:[`Choose the ${classItem.choice.label} of this Class first`],review:[]}
  :prereqStatus(node,{scope:classEntry});
 const tooEarly=requiredLevel(node)>state.level,invalid=tooEarly||!check.ok&&!check.unknown;
 const status=isActive?(invalid?'active-invalid':check.unknown?'active-review':'active'):invalid?'locked':check.unknown?'review':'available';
 return {node,isRoot,ownedIndex,check,tooEarly,status};
}
function treeLink({from,to,operator,rank},nodes){
 const ends=[from,to].map(id=>nodes.find(({node})=>node.id===id));
 if(ends.some(end=>!end))return '';
 const [start,end]=ends.map(({node})=>node),startX=start.x+start.width,startY=start.y+start.height/2,endY=end.y+end.height/2;
 const middle=(startX+end.x)/2,isActive=ends.every(({status})=>status==='active');
 const look=classNames('tree-link',isActive&&'is-active',operator==='OR'&&'is-or',operator==='RANK'&&'is-rank');
 const title={OR:'Alternative prerequisite (OR)',RANK:`Rank ${rank} prerequisite`}[operator]||'Class tree connection';
 return `<path class="${look}" d="M ${startX} ${startY} C ${middle} ${startY}, ${middle} ${endY}, ${end.x} ${endY}">
  <title>${esc(title)}</title>
 </path>`;
}

const SUMMARY_LENGTH=116;
function treeNode(judged,tree){
 const {node,isRoot,status}=judged,{x,y,width,height}=node;
 const summary=rulesText(node).replace(/\s+/g,' '),activation=nodeActivation(judged);
 const short=summary.length>SUMMARY_LENGTH?`${summary.slice(0,SUMMARY_LENGTH-3).trimEnd()}…`:summary;
 const look=classNames('tree-node',status,isRoot&&'is-root',node.unmapped&&'is-unmapped');
 const label=status==='active'&&isRoot?'CLASS':TREE_STATUS_LABELS[status];
 return `<div class="${look}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px" title="${esc(nodeDetails(judged))}">
  <div class="tree-node-top">
   <span class="tree-node-emblem">${isRoot?'✦':'✧'}</span>
   <strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(node.id)}"
    aria-label="Read the rules of ${esc(node.name)}">${esc(node.name)}</button></strong>
   <span class="tree-node-state">${label}</span>
  </div>
  ${activation?`<span class="tree-node-activation">${esc(activation)}</span>`:''}${nodeProblems(judged)}
  <span class="tree-node-summary">${esc(short)}</span>${nodeNote(node,tree)}${nodeAction(judged,tree)}
 </div>`;
}
const TREE_STATUS_LABELS={
 active:'ACTIVE','active-invalid':'INVALID','active-review':'CHECK',available:'READY',review:'CHECK',locked:'LOCKED'
};
// The frequency with the tags it doesn't already name, and the Rank acquired.
function nodeActivation({node,isRoot,ownedIndex}){
 const {maxRank,rankOf}=window.PTUFeatureEngine,entry=state.features[ownedIndex];
 const base=String(node.activation||'').replace(/\s+/g,' ').trim();
 const tags=(node.tags||[]).map(tag=>`[${String(tag).replace(/[\[\]]/g,'')}]`).join(' ');
 const isComplete=tags.split(' ').every(word=>base.includes(word)),text=isComplete?base:[base,tags].filter(Boolean).join(' · ');
 return entry&&maxRank(node)>1?text.replace(/\[Ranked (\d+)\]/,`[Rank ${rankOf(node,entry)} / $1]`):text;
}
// All that the box is too small to show, for the pointer that stays on it.
function nodeDetails({node,check}){
 const line=(label,text)=>text?`${label}: ${text}`:'';
 return [
  line('PREREQUISITES',node.unmapped?'Dependency not explicitly mapped in catalogue':node.prerequisites||'No additional prerequisite'),
  ...(check.missing||[]).map(text=>line('MISSING',text)),
  ...(check.review||[]).map(text=>line('REVIEW',text)),
  line('SPECIALIZATION',node.specialization),line('SOURCE NOTE',node.dataNote),line('ADDITIONAL RULES',node.specialRules),
  line('TRIGGER',node.trigger),line('TARGET',node.target)
 ].filter(Boolean).join(' | ');
}
// What is wrong with an acquired Feature.
function nodeProblems({node,check,tooEarly,status}){
 if(status==='active-review')return prerequisiteReviewMarkup(check);
 if(status!=='active-invalid')return '';
 const missing=[...(check.missing||[]),...(tooEarly?[`Trainer Level ${requiredLevel(node)}`]:[])];
 return missingPrerequisiteMarkup({missing})+prerequisiteReviewMarkup(check);
}
function nodeNote(node,{classItem,names}){
 const isSpecialized=node.specialization||window.PTUSpecializationEngine.isRepeatable(classItem,node);
 const note=names.length&&isSpecialized?(node.specialization||names.join(', ')).toUpperCase():node.unmapped?'PREREQUISITES NOT MAPPED':'';
 return note?`<span class="tree-node-note">${esc(note)}</span>`:'';
}
function nodeAction({node,isRoot,ownedIndex,status},{classIndex,canAdd}){
 if(isRoot||status==='locked')return '';
 if(ownedIndex>=0){
  return `<button type="button" class="tree-node-action remove" data-remove-feature="${ownedIndex}" title="Remove ${esc(node.name)}">×</button>`;
 }
 if(!canAdd)return '';
 const hint=status==='review'?'Add with prerequisites requiring manual review':`Add ${node.name}`;
 return `<button type="button" class="tree-node-action add" data-tree-add="${esc(node.id)}" data-tree-class="${classIndex}" `
  +`title="${esc(hint)}">＋</button>`;
}

// The Ranks, Stats, options and picks of the acquired Features. They stay out of the boxes of the tree, which have a fixed size.
function treeOptions(nodes,{classItem,classEntry,names,canAdd}){
 const sources=pickSources().filter(({feature,scope})=>
  feature.classId===classItem.id&&(!scope||scope===classEntry)&&(!feature.specialization||names.includes(feature.specialization)));
 const option=(feature,controls)=>controls?`<div class="feature-option"><strong>${esc(feature.name)}</strong>${controls}</div>`:'';
 const ofNodes=nodes.map(judged=>{
  const picks=sources.filter(({feature})=>feature.id===judged.node.id).map(pickControl);
  return option(judged.node,acquiredControls(judged,classEntry,canAdd)+picks.join(''));
 });
 const outside=sources.filter(({feature})=>!nodes.some(({node})=>node.id===feature.id)).map(source=>option(source.feature,pickControl(source)));
 const options=[...ofNodes,...outside].join('');
 return options&&`<section class="feature-options" aria-label="Feature options"><h4>FEATURE OPTIONS</h4>${options}</section>`;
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
  const check=open.has(item.id)?null:prereqStatus(item),needed=check&&[...check.missing,...check.review].join(', ');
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
onAction('click',{
 treeAdd:(id,{dataset})=>addClassFeature(id,state.classes[Number(dataset.treeClass)]),
 removeFeature:index=>removeEntry('features',Number(index))
});
