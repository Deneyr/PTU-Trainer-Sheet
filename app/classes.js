// The tree of a Class, its Recipes and its icon.
// Tree of the Features of a Class. names: the specializations to show in a [Branch] Class, or all of them without it.
function classFeatureGraph(classItem,names){
 const {links,layout}=window.PTUClassTreeEngine;
 const features=(window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[]).map(listFeature).filter(Boolean);
 const root=features.find(feature=>sameName(feature.name,classItem.name))||features[0];
 if(!root)return {nodes:[],links:[],error:null};
 const shown=names?features.filter(({specialization})=>!specialization||names.includes(specialization)):features;
 return layout(shown,links(features,root.id,{needed:prerequisiteLinks,gives:givesFeature}),root.id);
}
let selectedClassIndex=0;
const ELEMENTAL_TYPES=['Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'];

function renderClassTree(classItem,classIndex){
 const classEntry=state.classes[classIndex],{isBranch,isRepeatable}=window.PTUSpecializationEngine;
 const branch=isBranch(classItem),names=specializationNames(classEntry),graph=classFeatureGraph(classItem,branch?names:undefined);
 const ownedIndexOf=node=>acquiredIndex(node,classEntry);
 if(!graph.nodes.length)return '<div class="tree-empty">No Class Feature tree is available in the catalogue.</div>';
 if(graph.error)return `<div class="tree-error">Class Feature dependency graph could not be rendered: ${esc(graph.error)}</div>`;
 const statuses=new Map(),nodeChecks=new Map();
 graph.nodes.forEach(node=>{
  const isRoot=node.id===graph.rootId,active=isRoot||ownedIndexOf(node)>=0,levelLocked=requiredLevel(node)>state.level;
  const check=branch&&!isRoot&&!names.length?{ok:false,unknown:false,missing:[`Choose the ${classItem.choice.label} of this Class first`],review:[]}:prereqStatus(node,{scope:classEntry});
  nodeChecks.set(node.id,check);
  const invalid=levelLocked||(!check.ok&&!check.unknown);
  statuses.set(node.id,active?(invalid?'active-invalid':check.unknown?'active-review':'active'):invalid?'locked':check.unknown?'review':'available');
 });
 const lines=graph.links.map(link=>{const a=graph.nodes.find(n=>n.id===link.from),b=graph.nodes.find(n=>n.id===link.to);if(!a||!b)return '';const x1=a.x+a.width,y1=a.y+a.height/2,x2=b.x,y2=b.y+b.height/2,m=(x1+x2)/2;const active=statuses.get(a.id)==='active'&&statuses.get(b.id)==='active';return `<path class="tree-link ${active?'is-active':''} ${link.operator==='OR'?'is-or':''} ${link.operator==='RANK'?'is-rank':''}" d="M ${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}"><title>${esc(link.operator==='OR'?'Alternative prerequisite (OR)':link.operator==='RANK'?`Rank ${link.rank} prerequisite`:'Class tree connection')}</title></path>`;}).join('');
 const featureOptions=[],sources=pickSources().filter(source=>source.feature.classId===classItem.id&&(!source.scope||source.scope===classEntry)&&(!source.feature.specialization||names.includes(source.feature.specialization))),featureOption=(feature,controls)=>`<div class="feature-option"><strong>${esc(feature.name)}</strong>${controls}</div>`;
 const nodes=graph.nodes.map(node=>{
  const status=statuses.get(node.id),isRoot=node.id===graph.rootId,check=nodeChecks.get(node.id)||{ok:true,unknown:false,missing:[]};
  const reason=node.unmapped?'Dependency not explicitly mapped in catalogue':node.prerequisites||'No additional prerequisite';
  const tagText=(node.tags||[]).map(t=>'['+String(t).replace(/[\[\]]/g,'')+']').join(' ');
  const activationBase=String(node.activation||'').replace(/\s+/g,' ').trim();
  const activation=tagText&&!(tagText.split(' ').every(t=>activationBase.includes(t)))?[activationBase,tagText].filter(Boolean).join(' · '):activationBase;
  const hoverDetails=[`PREREQUISITES: ${reason}`,...(check.missing||[]).map(x=>`MISSING: ${x}`),...(check.review||[]).map(x=>`REVIEW: ${x}`),node.specialization?`SPECIALIZATION: ${node.specialization}`:'',node.dataNote?`SOURCE NOTE: ${node.dataNote}`:'',node.specialRules?`ADDITIONAL RULES: ${node.specialRules}`:'',node.trigger?`TRIGGER: ${node.trigger}`:'',node.target?`TARGET: ${node.target}`:''].filter(Boolean).join(' | ');
  const ownedIndex=ownedIndexOf(node);
  const action=isRoot?'':(status==='active'||status==='active-invalid'||status==='active-review')&&ownedIndex>=0?`<button type="button" class="tree-node-action remove" data-remove-feature="${ownedIndex}" title="Remove ${esc(node.name)}">×</button>`:(status==='available'||status==='review')?`<button type="button" class="tree-node-action add" data-tree-add="${esc(node.id)}" data-tree-class="${classIndex}" title="${status==='review'?'Add with prerequisites requiring manual review':'Add '+esc(node.name)}">＋</button>`:'';
  const entry=state.features[ownedIndex],{maxRank,rankOf}=window.PTUFeatureEngine;
  const controls=entry&&!isRoot?rankControl(node,entry,ownedIndex,{scope:classEntry})+statChoiceControl(node,entry,'features',ownedIndex)+choiceControl(node,entry,'features',ownedIndex)+milestoneStatControl(node,entry,ownedIndex):'';
  const picks=sources.filter(source=>source.feature.id===node.id).map(pickControl).join('');
  if(controls||picks)featureOptions.push(featureOption(node,controls+picks));
  const rankedActivation=entry&&maxRank(node)>1?activation.replace(/\[Ranked (\d+)\]/,`[Rank ${rankOf(node,entry)} / $1]`):activation;
  const summary=rulesText(node).replace(/\s+/g,' ');
  const shortSummary=summary.length>116?summary.slice(0,113).trimEnd()+'…':summary;
  return `<div class="tree-node ${status} ${isRoot?'is-root':''} ${node.unmapped?'is-unmapped':''}" style="left:${node.x}px;top:${node.y}px;width:${node.width}px;height:${node.height}px" title="${esc(hoverDetails)}"><div class="tree-node-top"><span class="tree-node-emblem">${isRoot?'✦':'✧'}</span><strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(node.id)}" aria-label="Read the rules of ${esc(node.name)}">${esc(node.name)}</button></strong><span class="tree-node-state">${status==='active-invalid'?'INVALID':status==='active-review'?'CHECK':status==='review'?'CHECK':isRoot?'CLASS':status==='active'?'ACTIVE':status==='available'?'READY':'LOCKED'}</span></div>${activation?`<span class="tree-node-activation">${esc(rankedActivation)}</span>`:''}${status==='active-invalid'?missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(requiredLevel(node)>state.level?[`Trainer Level ${requiredLevel(node)}`]:[])]})+prerequisiteReviewMarkup(check):status==='active-review'?prerequisiteReviewMarkup(check):''}<span class="tree-node-summary">${esc(shortSummary)}</span>${names.length&&(node.specialization||isRepeatable(classItem,node))?`<span class="tree-node-note">${esc((node.specialization||names.join(', ')).toUpperCase())}</span>`:node.unmapped?'<span class="tree-node-note">PREREQUISITES NOT MAPPED</span>':''}${action}</div>`;
 }).join('');
 const legend='<div class="tree-legend"><span class="active-key">ACTIVE</span><span class="available-key">AVAILABLE</span><span class="locked-key">LOCKED</span><span class="review-key">CHECK</span><span class="invalid-key">INVALID</span><span class="logic-key">DASHED LINK · OR ALTERNATIVE</span></div>'; 
 // Choices of acquired Features stay out of the fixed-size tree nodes.
 sources.filter(source=>!graph.nodes.some(node=>node.id===source.feature.id)).forEach(source=>featureOptions.push(featureOption(source.feature,pickControl(source))));
 const options=featureOptions.length?`<section class="feature-options" aria-label="Feature options"><h4>FEATURE OPTIONS</h4>${featureOptions.join('')}</section>`:'';
 const recipes=recipeList(graph.nodes);
 return `<div class="class-tree-block"><div class="class-tree-head"><span>${branch?esc(names.length?classLabel(classEntry).toUpperCase():`CHOOSE A ${classItem.choice.label.toUpperCase()}`):'CLASS SPECIALIZATION'}</span><small>${graph.nodes.length} FEATURES</small></div><div class="class-tree-viewport" data-tree-class-id="${esc(classItem.id)}"><div class="class-tree-canvas" style="width:${graph.width}px;height:${graph.height}px"><svg class="class-tree-links" width="${graph.width}" height="${graph.height}" viewBox="0 0 ${graph.width} ${graph.height}" aria-hidden="true">${lines}</svg>${nodes}</div></div>${legend}${options}${recipes}</div>`;
}
// Recipes of the acquired Features of a Class ("any Recipe for which you qualify"), with what the others still need.
function recipeList(nodes){
 const owned=acquiredFeatureIds(),open=ownedFeatureIds(),ids=nodes.filter(node=>owned.has(node.id)).flatMap(node=>window.PTU_CATALOG.relations?.grants?.[node.id]||[]).map(grant=>grant.feature).filter(id=>listFeature(id)?.category==='Recipe');
 if(!ids.length)return '';
 return `<section class="feature-options" aria-label="Recipes"><h4>RECIPES</h4><div class="recipe-list">${ids.map(listFeature).map(item=>{const check=open.has(item.id)?null:prereqStatus(item);return `<button type="button" class="recipe ${check?'is-locked':''}" data-feature-rules="${esc(item.id)}" aria-label="Read the rules of ${esc(item.name)}"><strong>${esc(item.name)}</strong><small>${check?`NEEDS ${esc([...check.missing,...check.review].join(', '))}`:'AVAILABLE'}</small></button>`;}).join('')}</div></section>`;
}
const CLASS_ICON_MAP={
 'ace trainer':'🎖','capture specialist':'🎯','commander':'⚔','coordinator':'🎭','hobbyist':'🧩','mentor':'🧭','cheerleader':'📣','duelist':'⚔️','enduring soul':'🛡','juggler':'🤹','rider':'🏇','taskmaster':'📋','trickster':'🃏','stat ace':'📈','style expert':'💠','type ace':'🔷',
 'chef':'🍳','chronicler':'📜','fashionista':'👑','researcher':'🔬','survivalist':'🌲','athlete':'🏃','dancer':'💃','hunter':'🏹','martial artist':'🥋','musician':'🎼','provocateur':'🎤','rogue':'🗡','roughneck':'🥊','tumbler':'🤸',
 'aura guardian':'✨','channeler':'🔮','hex maniac':'☠️','ninja':'🥷','oracle':'👁','sage':'📖','telekinetic':'🌀','telepath':'🧠','warper':'🪄','berserker':'🪓','rune master':'ᚱ','arcanist':'⚗️','fortress':'🏰','marksman':'🏹','skirmisher':'💨','swarmlord':'🐝','shade caller':'🌑','herald of pride':'🦚','spark master':'⚡','glamour weaver':'🪡','fire bringer':'🔥','wind runner':'🌬','apparition':'👻','druid':'🍃','earth shaker':'⛰','frost touched':'❄️','prism':'🌈','miasmic':'☣️','stone warrior':'🪨','steelheart':'⚙️','maelstrom':'🌊'
};
function classIcon(item){const key=String(item?.name||'').toLowerCase();return CLASS_ICON_MAP[key]||((String(item?.group||item?.category||'').toLowerCase().includes('intro'))?'✦':'◈');}

// Takes a Feature from the tree of a Class. What the sheet can't check doesn't prevent it.
function addClassFeature(id,classEntry){
 const classItem=classOf(classEntry),feature=listFeature(id);
 if(!classItem||!feature||acquiredIndex(feature,classEntry)>=0||requiredLevel(feature)>state.level)return;
 const status=prereqStatus(feature,{scope:classEntry});
 if(!status.ok&&!status.unknown)return;
 const isRepeatable=window.PTUSpecializationEngine.isRepeatable(classItem,feature);
 const specialization=isRepeatable?specializationNames(classEntry)[0]:'';
 state.features.push({
  name:feature.name,featureId:feature.id,classId:classItem.id,className:classItem.name,...(specialization&&{specialization}),level:state.level
 });
 refreshPrerequisiteViews();save();
}
onAction('click',{
 treeAdd:(id,{dataset})=>addClassFeature(id,state.classes[Number(dataset.treeClass)]),
 removeFeature:index=>removeEntry('features',Number(index))
});
