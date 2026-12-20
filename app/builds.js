// The cards of the Classes, Features and Edges, in their two tabs, and what is reported above them.
function captureRenderScroll(){
 const treeScroll=[...document.querySelectorAll('.class-tree-viewport[data-tree-class-id]')].map(el=>({id:el.dataset.treeClassId,left:el.scrollLeft,top:el.scrollTop}));
 const list=$('classesList'),ancestors=[];let parent=list?.parentElement;
 while(parent&&parent!==document.body){if(parent.scrollHeight>parent.clientHeight+1||parent.scrollWidth>parent.clientWidth+1)ancestors.push({element:parent,top:parent.scrollTop,left:parent.scrollLeft});parent=parent.parentElement;}
 return {windowX:window.scrollX,windowY:window.scrollY,treeScroll,ancestors};
}
function restoreRenderScroll(snapshot){
 if(!snapshot)return;
 snapshot.ancestors.forEach(saved=>{saved.element.scrollTop=saved.top;saved.element.scrollLeft=saved.left;});
 snapshot.treeScroll.forEach(saved=>{const el=[...document.querySelectorAll('.class-tree-viewport[data-tree-class-id]')].find(node=>node.dataset.treeClassId===saved.id);if(el){el.scrollLeft=saved.left;el.scrollTop=saved.top;}});
 window.scrollTo(snapshot.windowX,snapshot.windowY);
}

function renderEntries(type){
 const scrollSnapshot=captureRenderScroll();
 const labels={classes:['Class','Level'],edges:['Edge'],features:['General Feature','Level']};
 const fullList=catalogFor(type), list=type==='features'?fullList.filter(x=>(x.category||'').toLowerCase()!=='class feature'):fullList;
 const dl=type+'Catalog';if(!$(dl)){const node=document.createElement('datalist');node.id=dl;document.body.appendChild(node)}
 $(dl).innerHTML=list.filter(x=>type==='features'||levelAvailable(x)).map(x=>`<option value="${esc(x.name)}"></option>`).join('');
 const entries=type==='features'?state.features.map((e,i)=>({e,i})).filter(({e})=>{const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());return !item&&(!e.grantedBy||isOutOfRules(type,e))||item&&((item.category||'').toLowerCase()!=='class feature'&&!e.classId)||isOrphan(e);}):state[type].map((e,i)=>({e,i})).filter(({e})=>type!=='edges'||String(e.name||'').trim());
 const edgeEffects=type==='edges'?skillEdgeEffects():{issues:{}};const edgeBonusEffects=type==='edges'?skillCheckBonuses():{issues:{}};
 const freeTraining=type==='features'?freeTrainingEntry():null;
 const renderedCards=entries.map(({e,i})=>{
  const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());
  const outOfRules=!item&&isOutOfRules(type,e),outOfRulesNotice=outOfRules?`<div class="validation-item">${esc(`Not in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}). It is kept, without any effect.`)}</div>`:'';
  const orphan=type==='features'&&isOrphan(e),check=orphan?{ok:false,unknown:false,reason:`It belongs to ${item.className}, which this Trainer doesn't have`}:item?prereqStatus(item,type==='classes'?{scope:e}:type==='features'||e.grantedBy?acquisitionContext(e):{}):{ok:true,unknown:false};
  const skillEdgeIssue=type==='edges'?(edgeEffects.issues[i]||edgeBonusEffects.issues[i]||''):'';
  const skillEdgeLevelIssue=type==='edges'&&item?.category==='Skill'&&/\bTrainer Level\b/i.test(skillEdgeIssue);
  const levelWarning=item&&requiredLevel(item)>state.level&&!skillEdgeLevelIssue?`<div class="validation-item">Requires Trainer Level ${requiredLevel(item)}; current level is ${state.level}.</div>`:'';
  const warning=item&&!check.ok?`<div class="validation-item prerequisite-alert">${check.unknown?'Prerequisite needs manual review':'Prerequisite not currently met'}: ${esc((check.unknown&&check.review?.join(', '))||check.reason||item.prerequisites||'See catalogue entry')}</div>`:'';
  const featureStatChoiceMissing=type==='features'&&item&&statChoiceMissing(item,e);const featureEntryInvalid=type==='features'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown)||featureStatChoiceMissing);
  const featureEntryReview=type==='features'&&item&&!check.ok&&check.unknown;
  const edgeEntryInvalid=type==='edges'&&item&&(requiredLevel(item)>state.level||!check.ok);
  let content='';
  if(type==='classes'&&item){
   const tree=renderClassTree(item,i);
   const classLevelInvalid=requiredLevel(item)>state.level;const choiceIssue=classChoiceIssue(item,e);const classStatChoiceMissing=statChoiceMissing(item,e);const classInvalid=classLevelInvalid||Boolean(choiceIssue)||classStatChoiceMissing||(!check.ok&&!check.unknown);const unmet=classInvalid?'<span class="class-requirement-status unmet">REQUIREMENTS NOT MET</span>':!check.ok?'<span class="class-requirement-status review">MANUAL REVIEW REQUIRED</span>':'<span class="class-requirement-status met">REQUIREMENTS MET</span>';const classMissing=missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(classLevelInvalid?[`Trainer Level ${requiredLevel(item)}`]:[]),...(choiceIssue?[choiceIssue]:[]),...(classStatChoiceMissing?['Choose the Stat increased by this Class Feature']:[])]})+prerequisiteReviewMarkup(check); 
   const description=item.description?`<p class="class-card-description">${esc(item.description)}</p>`:'';const introduction=item.introduction?`<details class="class-introduction"><summary>ABOUT THIS CLASS</summary><p>${esc(item.introduction)}</p></details>`:'';const roles=`<div class="class-card-skills"><span>ROLES</span><strong>${Object.entries(item.roles||{}).map(([role,points])=>`${esc(role)} ${points}/5`).join(' · ')}</strong></div>`;
   const linkedSkills=classChoiceOptions(item,e).flatMap(option=>option.skills||[]),skills=linkedSkills.join(', ')||item.skillsLabel||(item.skills||[]).join(', ');
   const rootMeta=(window.PTU_CATALOG.classFeatureTrees?.[item.id]||[]).map(listFeature).find(f=>f?.name?.toLowerCase()===item.name.toLowerCase());
   const sourceNotes=[item.prerequisiteNotes,rootMeta?.dataNote].filter(Boolean);
   const prereqNote=sourceNotes.length?`<div class="class-source-note"><strong>SOURCE NOTE</strong><span>${sourceNotes.map(esc).join(' ')}</span></div>`:'';
   const skillsLine=skills?`<div class="class-card-skills"><span>ASSOCIATED SKILLS</span><strong>${esc(skills)}</strong></div>`:'';
   const linked=(item.choice?.options||[]).filter(option=>option.skills),typeSkillMap=linked.length?`<details class="class-type-skill-map"><summary>SKILLS LINKED TO EACH ${esc(item.choice.label.toUpperCase())} · ${linked.length}</summary><div class="class-type-skill-grid">${linked.map(option=>`<div><strong>${esc(option.name)}</strong><span>${esc(option.skills.join(' / '))}</span></div>`).join('')}</div></details>`:'';
   const coverage=item.featureTreeStatus==='transcribed'?'':`<div class="catalog-coverage-note"><strong>CLASS FEATURE TREE NOT YET TRANSCRIBED</strong><span>Only the base Class Feature is indexed for this Class. Branch Features and their dependencies are not included yet.</span></div>`;
   const classStatChoice=statChoiceControl(item,e,'classes',i);
   content=`<div class="class-card-meta"><span>${esc(item.group||item.category||'SPECIALIZATION')}</span><span>${esc(pageReference({source:item.source,sourcePage:item.classFeaturePage}).toUpperCase())}</span></div>${description}${introduction}${roles}${skillsLine}${typeSkillMap}${classStatChoice}${choiceControl(item,e,'classes',i)}<div class="class-card-prereq"><span>ENTRY REQUIREMENTS</span><strong>${esc(item.prerequisites||'None')}</strong>${unmet}${classMissing}</div>${prereqNote}${levelWarning}${coverage}<div class="class-tree-shell">${tree}</div>`;
  }else if(item){
   const category=String(item.category||item.group||type).toUpperCase();
   const summary=rulesText(item),note=type==='edges'&&item.note?`<small class="edge-note">NOTE · ${esc(item.note)}</small>`:'';
   const tags=(item.tags||[]).length?`<small>TAGS · ${item.tags.map(t=>'['+esc(t)+']').join(' ')}</small>`:'';
   if(type==='edges'&&item.category==='Skill'){
    const edgeIcons={'Basic Skills':'🌱','Adept Skills':'⚡','Expert Skills':'🏅','Master Skills':'👑','Skill Stunt':'🎯','Categoric Inclination':'🧭','Skill Enhancement':'✨','Virtuoso':'🎼'};
    const rankEdge=RANK_SKILL_EDGES.includes(item.name);const skillTarget=rankEdge?{label:'SKILL',hint:'Skill increased by this Edge'}:item.name==='Virtuoso'?{label:'MASTER SKILL · RANK 8',hint:'Master Skill treated as Rank 8'}:item.name==='Skill Stunt'?{label:'SKILL · NOVICE OR HIGHER',hint:'Skill the Stunt applies to'}:null;const skillNames=pickById(e.grantedBy,e.pick)?.skills||SKILLS.map(([name])=>name);const skillOptions=skillNames.map(name=>`<option value="${esc(name)}" ${e.skillName===name?'selected':''}>${esc(name)}</option>`).join('');
    const categoryOptions=['Body','Mind','Spirit'].map(v=>`<option value="${v}" ${e.skillCategory===v?'selected':''}>${v}</option>`).join('');const bonusSelectors=item.name==='Categoric Inclination'?`<label class="skill-edge-target"><span>SKILL CATEGORY</span><select aria-label="Category receiving the +1 Skill Check bonus" data-entry="edges" data-index="${i}" data-key="skillCategory"><option value="">Choose category…</option>${categoryOptions}</select></label>`:item.name==='Skill Enhancement'?`<div class="skill-edge-target skill-edge-double-target"><label><span>FIRST SKILL · +2</span><select aria-label="First Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameA"><option value="">Choose Skill…</option>${skillNames.map(name=>`<option value="${esc(name)}" ${e.skillNameA===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label><span>SECOND SKILL · +2</span><select aria-label="Second Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameB"><option value="">Choose Skill…</option>${skillNames.map(name=>`<option value="${esc(name)}" ${e.skillNameB===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label></div>`:'';content=`<div class="skill-edge-card-top"><span class="skill-edge-icon" aria-hidden="true">${edgeIcons[item.name]||'✦'}</span><div class="skill-edge-title"><span class="skill-edge-kicker">SKILL EDGE · ${esc(sourceName(item.source).toUpperCase())}</span><small>${esc(item.activation||'STATIC')} · ${esc(item.prerequisites||'NO PREREQUISITE')}</small></div><span class="skill-edge-check" aria-label="Acquired">✓</span></div><p class="skill-edge-summary">${esc(summary)}</p>${note}${skillTarget?`<label class="skill-edge-target"><span>${skillTarget.label}</span><select aria-label="${skillTarget.hint}" title="Choose the ${skillTarget.hint}" data-entry="edges" data-index="${i}" data-key="skillName"><option value="">Choose a Skill…</option>${skillOptions}</select></label>`:''}${bonusSelectors}${choiceControl(item,e,'edges',i)}<div class="skill-edge-footer"><span>${esc(pageReference(item))}</span><span>ACQUIRED</span></div>${warning}${levelWarning}${skillEdgeIssue?`<div class="skill-edge-invalid">${esc(skillEdgeIssue)}</div>`:''}`;
   }else{
    const elementalTypeControl=type==='edges'&&item.name==='Elemental Connection'?`<label class="skill-edge-target"><span>CONNECTED TYPE</span><select data-entry="edges" data-index="${i}" data-key="type" aria-label="Elemental Connection Type"><option value="">Choose a Type…</option>${ELEMENTAL_TYPES.map(t=>`<option value="${t}" ${e.type===t?'selected':''}>${t}</option>`).join('')}</select></label>`:'';
    content=`<div class="entry-detail"><span>${esc(category)} · ${esc(pageReference(item).toUpperCase())}</span><p>${esc(summary)}</p>${note}${elementalTypeControl}${item.activation?`<small>ACTIVATION · ${esc(item.activation)}</small>`:''}${item.trigger?`<small>TRIGGER · ${esc(item.trigger)}</small>`:''}${item.target?`<small>TARGET · ${esc(item.target)}</small>`:''}${tags}${type==='features'?rankControl(item,e,i)+statChoiceControl(item,e,'features',i):''}${choiceControl(item,e,type,i)}${rulesButton(item)}<small>PREREQUISITES · ${esc(item.prerequisites||'See source entry')}</small></div>${warning}${levelWarning}`;
   }
  }
  const header=type==='classes'?`<div class="class-entry-header"><span class="class-header-emblem" aria-hidden="true">${classIcon(item)}</span><div class="class-header-copy"><span class="class-header-index">${String(i+1).padStart(2,'0')}</span><small>ACTIVE CLASS ${String(i+1).padStart(2,'0')} · ${esc(item?.group||item?.category||'SPECIALIZATION')}</small>${item||outOfRules?`<strong class="entry-name">${esc(classLabel(e))}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="classes" data-index="${i}" data-key="name" placeholder="Choose a Class…" value="${esc(e.name)}">`}</div><button class="entry-remove" data-remove="classes" data-index="${i}" aria-label="Remove Class">×</button></div>`:`<div class="entry-row">${item||outOfRules?`<strong class="entry-name">${esc(item?.name||e.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove ${labels[type][0]}">×</button></div>`;
  const classEntryInvalid=type==='classes'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown));const classEntryReview=type==='classes'&&item&&!check.ok&&check.unknown;
  return {category:(type==='edges'||type==='features')?(orphan?'Other':item?.category||(type==='features'||outOfRules?'Other':'')):'',edgeName:item?.name||'',skillName:e.skillName||'',rankTier:type==='edges'?RANK_SKILL_EDGES.indexOf(item?.name):-1,html:`<article class="${type==='classes'?'class-entry-card':'build-card'} ${type==='edges'&&item?.category==='Skill'?'skill-edge-entry':''} ${skillEdgeIssue?'is-invalid':''} ${classEntryInvalid||featureEntryInvalid||edgeEntryInvalid?'is-invalid':''} ${classEntryReview||featureEntryReview?'needs-review':''}">${header}${e.grantedBy?`<p class="entry-source">GIVEN BY ${esc((listFeature(e.grantedBy)?.name||'').toUpperCase())} · NO SLOT USED</p>`:type==='features'&&e===freeTraining?'<p class="entry-source">FREE TRAINING FEATURE · PREREQUISITES IGNORED</p>':''}${outOfRulesNotice}${content}</article>`};
 });
 if(type==='edges'){
  const categoryMeta={Skill:{icon:'✦',subtitle:'TRAINER SKILLS & PROFICIENCY',tone:'skill'},Crafting:{icon:'⚒',subtitle:'CRAFTING & FIELD EXPERTISE',tone:'craft'},'Pokémon Training':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT',tone:'pokemon'},Combat:{icon:'⚔',subtitle:'BATTLE & TACTICAL SPECIALIZATION',tone:'combat'},Other:{icon:'◇',subtitle:'GENERAL TRAINER OPTIONS',tone:'other'}};
  const categories=['Crafting','Pokémon Training','Combat','Other','Skill'];
  const skillCards=renderedCards.filter(card=>card.category==='Skill');
  const rankCards=skillCards.filter(card=>card.rankTier>=0);
  const otherSkillCards=skillCards.filter(card=>card.rankTier<0);
  const grouped=new Map();rankCards.forEach(card=>{const key=card.skillName||'UNASSIGNED SKILL';if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(card);});
  const skillGroups=[...grouped.entries()].map(([skill,cards])=>`<section class="skill-edge-chain"><header><span class="skill-edge-chain-icon">↗</span><strong>${esc(skill.toUpperCase())}</strong><small>${cards.filter(c=>!c.html.includes('skill-edge-invalid')).length} PROGRESSION EDGE${cards.length===1?'':'S'}</small></header><div class="skill-edge-chain-track">${cards.sort((a,b)=>a.rankTier-b.rankTier).map((card,index)=>`<div class="skill-edge-chain-step"><span class="skill-edge-chain-stepno">${index+1}</span>${card.html}</div>`).join('')}</div></section>`).join('');
  const renderCategory=(category)=>{const meta=categoryMeta[category],cards=renderedCards.filter(card=>card.category===category);let body='';if(category==='Skill'){body=`${skillGroups?`<div class="skill-edge-chain-list">${skillGroups}</div>`:''}${otherSkillCards.length?`<div class="skill-edge-other"><div class="skill-edge-subhead">OTHER SKILL EDGES</div><div class="build-group-cards">${otherSkillCards.map(c=>c.html).join('')}</div></div>`:''}`;}else body=cards.map(card=>card.html).join('');return `<section class="build-group edge-category-${meta.tone}"><header class="build-group-head"><span class="build-group-emblem">${meta.icon}</span><div class="build-group-heading"><strong>${esc(category.toUpperCase())} EDGES</strong><small>${meta.subtitle}</small></div><span class="build-group-count">${cards.length} ACQUIRED</span></header><div class="build-group-cards">${body||`<div class="build-group-empty"><span>${meta.icon}</span><strong>NO ${category.toUpperCase()} EDGES</strong></div>`}</div></section>`;};
  const selector=`<div class="build-add"><label for="edgeToAdd">EDGE NAME</label><input id="edgeToAdd" list="edgeCatalogOptions" autocomplete="off" placeholder="Type an Edge name…"><datalist id="edgeCatalogOptions">${fullList.map(item=>`<option value="${esc(item.name)}"></option>`).join('')}</datalist><button type="button" data-edge-add>＋ ADD EDGE</button></div>`;
  $(type+'List').innerHTML=categories.map(renderCategory).join('');
  const addControl=$('edgesAddControl');if(addControl)addControl.innerHTML=selector;
 }else if(type==='classes'){
  const validEntries=entries;
  if(!validEntries.length)selectedClassIndex=0;
  else if(!validEntries.some(({i})=>i===selectedClassIndex))selectedClassIndex=validEntries[0].i;
  const tabs=validEntries.map(({e,i})=>{
   const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());
   const check=item?prereqStatus(item,{scope:e}):{ok:true,unknown:false};
   const invalid=isOutOfRules(type,e)||item&&(requiredLevel(item)>state.level||classChoiceIssue(item,e)||statChoiceMissing(item,e)||(!check.ok&&!check.unknown));
   const review=item&&!check.ok&&check.unknown;
   return `<div class="class-tab-item"><button type="button" role="tab" id="class-tab-${i}" aria-controls="classesList" aria-selected="${i===selectedClassIndex}" class="class-select-tab ${i===selectedClassIndex?'is-active':''} ${invalid?'is-invalid':''} ${review?'needs-review':''}" data-class-tab="${i}"><span class="class-tab-emblem">${classIcon(item)}</span><span class="class-tab-copy"><strong>${esc(item?.name||e.name||'NEW CLASS')}</strong><small>${item?esc(specializationNames(e).join(', ').toUpperCase()||`CLASS ${String(i+1).padStart(2,'0')}`):isOutOfRules(type,e)?'NOT IN THESE RULES':'SELECT A CLASS'}</small></span><span class="class-tab-status" aria-hidden="true">${invalid?'!':review?'?':item?'●':'＋'}</span></button><button type="button" class="class-tab-remove" data-remove="classes" data-index="${i}" aria-label="Remove ${esc(item?.name||'Class slot')}" title="Remove Class">×</button></div>`;
  }).join('');
  const tabsHost=$('classTabs');if(tabsHost)tabsHost.innerHTML=`<div class="class-tabs-track" role="tablist" aria-label="Selected Classes">${tabs}<button type="button" class="class-add-tab" data-add-class><span>＋</span><strong>ADD CLASS</strong></button></div>`;
  const activeCard=renderedCards.find((card,index)=>entries[index]?.i===selectedClassIndex);
  $(type+'List').innerHTML=activeCard?activeCard.html:'<div class="class-tabs-empty"><span>＋</span><strong>NO CLASS SELECTED</strong><small>Add a Class to begin building this Trainer specialization.</small></div>';
 }else if(type==='features'){
  const categoryMeta={
   'Pokémon Raising and Battling':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT'},
   Training:{icon:'✦',subtitle:'DUAL-USE · TRAINING / ORDERS'},
   Orders:{icon:'⚔',subtitle:'COMMANDS & BATTLEFIELD TACTICS'},
   Combat:{icon:'◆',subtitle:'TRAINER COMBAT OPTIONS'},
   Other:{icon:'◇',subtitle:'GENERAL UTILITY & SUPPORT'}
  };
  const categories=['Pokémon Raising and Battling','Training','Orders','Combat','Other'];
  const populated=categories.map(category=>({category,cards:renderedCards.filter(card=>card.category===category)})).filter(group=>group.cards.length);
  const renderCategory=({category,cards})=>{const meta=categoryMeta[category],count=cards.length;return `<section class="build-group"><header class="build-group-head"><span class="build-group-emblem">${meta.icon}</span><div class="build-group-heading"><strong>${esc(category.toUpperCase())}</strong><small>${meta.subtitle}</small></div><span class="build-group-count">${count} ${count===1?'FEATURE':'FEATURES'}</span></header><div class="build-group-cards">${cards.map(card=>card.html).join('')}</div></section>`;};
  $(type+'List').innerHTML=populated.length?populated.map(renderCategory).join(''):'<div class="build-group-empty"><span>＋</span><strong>NO GENERAL FEATURES SELECTED</strong><small>Search the catalogue above to add a Feature.</small></div>';
  const addControl=$('featuresAddControl');if(addControl)addControl.innerHTML=`<div class="build-add"><label for="featureToAdd">GENERAL FEATURE</label><input id="featureToAdd" list="featureCatalogOptions" autocomplete="off" placeholder="Search a General Feature or Order…"><datalist id="featureCatalogOptions">${list.map(item=>`<option value="${esc(item.name)}"></option>`).join('')}</datalist><button type="button" data-feature-add>＋ ADD FEATURE</button></div>`;
 }else{$(type+'List').innerHTML=renderedCards.map(card=>card.html).join('');}
 renderValidation(type); if(type==='classes'){renderValidation('features');renderProfile();} if(type==='edges'||type==='features')renderProgressionCounts();
 restoreRenderScroll(scrollSnapshot);
}
function renderProgressionCounts(){const p=progressionSlots();const edgeLabel=$('edgeSlotCount');const featureLabel=$('featureSlotCount');if(edgeLabel)edgeLabel.textContent=`${p.edges} AVAILABLE`;if(featureLabel)featureLabel.textContent=`${p.features} + ${p.trainingFeatures} TRAINING`; }

// The bonus Skill Edges of Levels 2, 6 and 12 that the Edges using a slot can't fill.
function bonusEdgeIssues(entries){
 const edges=entries.map(entry=>catalogFor('edges').find(item=>sameName(item.name,entry.name))).map(item=>({skill:item?.category==='Skill',requiredLevel:item?requiredLevel(item):1}));
 const {open,excess}=window.PTUProgressionEngine.bonusEdgeProblem(edges,state.level,state.statMilestones);
 return excess?[`${excess} Edge(s) can't use a bonus slot. Bonus Edges must be Skill Edges that don't reach the Rank opened at that Level: ${open.map(({level,rank})=>`Level ${level}, not up to ${rank}`).join('; ')}.`]:[];
}
function renderValidation(type){
 const issues=[];
 if(type==='edges'){const using=state.edges.filter(e=>String(e.name||'').trim()&&!e.grantedBy),count=using.length;const allowed=progressionSlots().edges;if(count!==allowed)issues.push(`Trainer Level ${state.level} grants ${allowed} Edge slots; ${count} currently entered (${count<allowed?`${allowed-count} missing`:`${count-allowed} over the limit`}).`);issues.push(...bonusEdgeIssues(using));}
 if(type==='classes'){state.classes.forEach(e=>{const cls=catalogFor('classes').find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());const problem=classChoiceIssue(cls,e);if(problem)issues.push(`${classLabel(e)}: ${problem}.`);if(cls&&statChoiceMissing(cls,e))issues.push(`${cls.name}: choose the Stat granted by its Class Feature.`);});if(state.classes.filter(e=>String(e.name||'').trim()).length>4)issues.push('A Trainer may have no more than four Class acquisitions.');issues.push(...pickIssues()); }
 if(type==='edges'){const elemental=state.edges.find(e=>String(e.name||'').toLowerCase()==='elemental connection');const mystic=state.edges.some(e=>String(e.name||'').toLowerCase()==='mystic senses');if(elemental&&!elemental.type)issues.push('Elemental Connection requires a selected Type.');if(elemental&&mystic)issues.push('Elemental Connection and Mystic Senses are mutually exclusive.');state.edges.forEach(e=>{const item=catalogFor('edges').find(edge=>sameName(edge.name,e.name)),problem=choiceIssue(item,e);if(problem)issues.push(`${item.name}: ${problem}.`);});}
 if(type==='features'){
  const selected=state.features.filter(e=>String(e.name||'').trim());
  const catalogue=catalogFor('features');
  // Class Features and General Features share the four standard Feature slots.
  const unique=new Map();
  selected.forEach((e,index)=>{
   const meta=catalogue.find(c=>c.id===e.featureId||c.name.toLowerCase()===String(e.name||'').toLowerCase());
   if(meta&&statChoiceMissing(meta,e))issues.push(`${meta.name}: choose the Stat granted by this Feature.`);
   const choiceProblem=choiceIssue(featureOf(e),e);if(choiceProblem)issues.push(`${featureLabel(featureOf(e),e)}: ${choiceProblem}.`);
   if(meta)milestoneStatLevels(meta).filter(level=>!meta.milestoneStats.options.includes(e[`milestoneStat${level}`])).forEach(level=>issues.push(`${meta.name}: choose the Stat increased for the Level ${level} milestone.`));
   if(!e.grantedBy&&catalogFor('grantedFeatures').some(item=>item.id===featureOf(e)?.id))issues.push(`${e.name} is only given by other Features. Remove it, then choose it in the options of its Class.`);
   const key=meta&&e.specialization?`${meta.id}:${e.specialization}`:String(e.featureId||meta?.id||`${String(e.name).trim().toLowerCase()}|${e.classId||e.className||''}`)+(meta?.repeatable?`#${index}`:'');
   if(!unique.has(key))unique.set(key,{entry:e,meta});
   else if(Boolean(unique.get(key).entry.grantedBy)!==Boolean(e.grantedBy)){issues.push(`${e.name} is both given by a Feature and taken with a slot.`);if(!e.grantedBy)unique.set(key,{entry:e,meta});}
  });
  // Selecting a Class automatically grants its eponymous Class Feature, once per specialization of a [Branch] Class.
  state.classes.forEach((e,index)=>{const cls=classOf(e),signature=classRootFeature(cls);if(!signature)return;const key=window.PTUSpecializationEngine.isBranch(cls)?`${signature.id}:${index}`:signature.id;if(!unique.has(key))unique.set(key,{entry:{name:signature.name,featureId:signature.id,classId:cls.id,className:cls.name},meta:signature});});
  const all=[...unique.values()];
  const training=freeTrainingEntry()?1:0;
  // Each Rank uses a Feature slot (Core p. 58), except the one given by another Feature.
  const regular=all.reduce((sum,{entry,meta})=>sum+window.PTUFeatureEngine.rankOf(meta,entry)-(entry.grantedBy?1:0),0)-training;
  grantedFeatureIds().forEach((source,id)=>{if(unique.has(id))issues.push(`${listFeature(id).name} is already given by ${listFeature(source).name} and doesn't need a slot.`);});
  const allowed=progressionSlots();
  if(regular!==allowed.features)issues.push(`Trainer Level ${state.level} grants ${allowed.features} regular Feature slots (General and/or Class Features); ${regular} currently entered (${regular<allowed.features?`${allowed.features-regular} missing`:`${regular-allowed.features} over the limit`}).`);
  if(training<allowed.trainingFeatures)issues.push(`Character creation grants ${allowed.trainingFeatures} Training Feature, which ignores prerequisites: none is entered.`);
 }
 $(type+'Validation').innerHTML=issues.map(x=>`<div class="validation-item">${esc(x)}</div>`).join('');
}

const CLASS_SLOTS=4;
function addClass(){
 if(state.classes.length>=CLASS_SLOTS){alert('A Trainer has four Class slots. Remove a Class acquisition before adding another.');return;}
 state.classes.push({name:'',level:state.level});
 selectedClassIndex=state.classes.length-1;
 renderEntries('classes');save();
}
/* Adds the element named in a field. A name that isn't in the list, or that the Trainer already has, gives the focus back to the field.
 * list: what can be added. owned: the entries of the Trainer. refusal(item): why it can't be taken, to tell the player.
 * entry(item): the entry to save. */
function addNamed(field,{list,owned,refusal,entry}){
 const item=list.find(({name})=>sameName(name,field.value));
 if(!item){field.focus();return;}
 const reason=refusal?.(item);
 if(reason){alert(reason);field.focus();return;}
 if(!item.repeatable&&owned.some(one=>one.featureId===item.id||sameName(one.name,item.name))){field.value='';field.focus();return;}
 owned.push(entry(item));
 refreshPrerequisiteViews();save();
}
function addFeature(){
 const list=catalogFor('features').filter(({category})=>category!=='Class Feature');
 addNamed($('featureToAdd'),{list,owned:state.features,entry:({id,name})=>({name,featureId:id,level:state.level})});
}
// Edges that can't be taken together (Core p. 56).
const EXCLUSIVE_EDGES=['Elemental Connection','Mystic Senses'];
function exclusiveEdgeRefusal({name}){
 const other=EXCLUSIVE_EDGES.includes(name)&&EXCLUSIVE_EDGES.find(one=>one!==name);
 return other&&state.edges.some(edge=>sameName(edge.name,other))?`${name} is mutually exclusive with ${other}.`:'';
}
function addEdge(){
 addNamed($('edgeToAdd'),{list:catalogFor('edges'),owned:state.edges,refusal:exclusiveEdgeRefusal,entry:({name})=>({name})});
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
 edgeAdd:addEdge,
 featureAdd:addFeature,
 remove:(type,{dataset})=>removeEntry(type,Number(dataset.index))
});
onAction('change',{entry:changeEntry});
