// The Edges tab: a deck (app/build-deck.js) of the Edges by category, with one card for each Skill that the Skill Edges raise.

// The categories in the order they are shown. tone: its colours in the styles.
const EDGE_CATEGORIES={
 Skill:{label:'SKILL',tone:'skill'},
 Combat:{label:'COMBAT',tone:'combat'},
 Crafting:{label:'CRAFTING',tone:'craft'},
 'Pokémon Training':{label:'POKÉMON',tone:'pokemon'},
 Other:{label:'OTHER',tone:'other'}
};
/* What each Skill Edge asks for. key: where the entry keeps it. caption: text above the field. hint: its name for screen readers.
 * prompt: text of the empty option. Two fields stand side by side. */
const RANK_EDGE_FIELDS=[{key:'skillName',caption:'SKILL',hint:'Skill increased by this Edge'}];
const SKILL_EDGE_FIELDS={
 ...Object.fromEntries(RANK_SKILL_EDGES.map(name=>[name,RANK_EDGE_FIELDS])),
 Virtuoso:[{key:'skillName',caption:'MASTER SKILL · RANK 8',hint:'Master Skill treated as Rank 8'}],
 'Skill Stunt':[{key:'skillName',caption:'SKILL · NOVICE OR HIGHER',hint:'Skill the Stunt applies to'}],
 'Categoric Inclination':[
  {key:'skillCategory',caption:'SKILL CATEGORY',hint:'Category receiving the +1 Skill Check bonus',prompt:'Choose category…'}
 ],
 'Skill Enhancement':[
  {key:'skillNameA',caption:'FIRST SKILL · +2',hint:'First Skill receiving +2',prompt:'Choose Skill…'},
  {key:'skillNameB',caption:'SECOND SKILL · +2',hint:'Second Skill receiving +2',prompt:'Choose Skill…'}
 ]
};
// Where an entry keeps what its Edge asks for: the fields above, or the Type of Elemental Connection (elementalTypeField()).
function edgeOptionKeys(item){
 return item?.name==='Elemental Connection'?['type']:(SKILL_EDGE_FIELDS[item?.name]||[]).map(({key})=>key);
}

function drawEdges(entries){
 const ofCategory=category=>entries.filter(({item})=>(item?.category||'Other')===category);
 const tabs=[
  {category:'All',label:'ALL',tone:'all',entries},
  ...Object.entries(EDGE_CATEGORIES).map(([category,look])=>({...look,category,entries:ofCategory(category)}))
 ].map(tab=>({...tab,icon:iconName('edgeCategories',tab.category)}));
 $('edgesTabs').innerHTML=deckTabs('edges',tabs,'EDGE');
 drawEdgeField();
 const shown=tabs.find(({category})=>category===DECK_VIEWS.edges.category);
 $('edgesList').innerHTML=edgeCards(shown.category==='All'?tabs.slice(1).flatMap(tab=>tab.entries):shown.entries);
}
// The field offers the Edges of the tab. It is only drawn again for another tab or rules version, so that it keeps what is typed in it.
function drawEdgeField(){
 const view=DECK_VIEWS.edges,{category,search}=view,key=`${category} ${state.rulesVersion}`;
 if(view.drawnFor!==key){
  view.drawnFor=key;
  $('edgesAddControl').innerHTML=addByNameControl({
   id:'edgeToAdd',listId:'edgeCatalogOptions',label:category==='All'?'EDGE NAME':`EDGE NAME · ${EDGE_CATEGORIES[category].label}`,
   prompt:'Search your Edges, or choose one to add…',attributes:'data-deck-search="edges"',
   items:catalogFor('edges').filter(item=>category==='All'||item.category===category),action:'data-edge-add',button:'ADD EDGE'
  });
 }
 $('edgeToAdd').value=search;
}
// What the rules of the Skill Edges report, by the index of the entry.
function skillEdgeProblems(){
 const ranks=skillEdgeEffects().issues,bonuses=skillCheckBonuses().issues;
 return state.edges.map((entry,index)=>ranks[index]||bonuses[index]||'');
}

// ---------- The cards

// Those that raise a Skill first, one card for each Skill, then one card for each other Edge.
function edgeCards(entries){
 const {category,search}=DECK_VIEWS.edges,steps=entries.filter(isSkillStep),others=entries.filter(judged=>!isSkillStep(judged));
 const isShown=skill=>steps.some(judged=>judged.entry.skillName===skill&&matchesDeckSearch(judged));
 const skills=[...new Set(steps.map(({entry})=>entry.skillName))].filter(isShown);
 const tier=({item})=>RANK_SKILL_EDGES.indexOf(item.name),card=category==='Skill'?skillTrack:skillCard;
 const groups=skills.map(skill=>card(skill,steps.filter(({entry})=>entry.skillName===skill).sort((a,b)=>tier(a)-tier(b))));
 const cards=others.filter(matchesDeckSearch).map(edgeCard);
 if(!groups.length&&!cards.length)return noEdges(category,search);
 if(category!=='Skill')return `<div class="deck-cards">${groups.join('')}${cards.join('')}</div>`;
 return (groups.length?`${deckTitle('RANKS')}<div class="skill-tracks">${groups.join('')}</div>`:'')
  +(cards.length?`${deckTitle('OTHER SKILL EDGES')}<div class="deck-cards">${cards.join('')}</div>`:'');
}
function noEdges(category,search){
 if(search.trim())return deckEmpty('NONE OF YOUR EDGES MATCHES','ADD EDGE takes the Edge whose name is in the field.');
 return deckEmpty(`NO ${category==='All'?'':`${EDGE_CATEGORIES[category].label} `}EDGES`,'Choose one in the field above.');
}
// An Edge that raises a Skill, once the Skill is chosen: until then, it has a card of its own that asks for it.
function isSkillStep({item,entry}){return RANK_SKILL_EDGES.includes(item?.name)&&Boolean(entry.skillName);}
function edgeCard(judged){
 const {item,entry,index}=judged,category=item?.category||'Other',{tone}=EDGE_CATEGORIES[category];
 const icon=iconName('edges',item?.id)||iconName('edgeCategories',category);
 return entryDeckCard(judged,{icon,tone,fields:item&&!entry.gear?edgeFields(judged)+choiceControl(item,entry,'edges',index):''});
}
// What the player chooses on the card of an Edge, besides the options that the catalogue describes.
function edgeFields(judged){
 if(judged.item.category==='Skill')return skillEdgeFields(judged);
 return edgeOptionKeys(judged.item).includes('type')?elementalTypeField(judged):'';
}
function edgeNote({note}){return note?`<small class="edge-note">NOTE · ${esc(note)}</small>`:'';}

// ---------- The Skills raised by Edges

// The card of a Skill with its Ranks as marks: those of the Background, then those of its Edges.
function skillCard(skill,steps){
 const base=baseSkillIndex(skill)+1,own=rank(skill);
 const marks=RANKS.map((_,index)=>`<i class="${index<base?'is-base':index<own?'is-edge':''}"></i>`).join('');
 const line=`<span class="rank-marks"><span aria-hidden="true">${marks}</span><b>${RANKS[own-1].toUpperCase()}</b></span>`;
 return skillGroupCard(skill,steps,{line,details:()=>`${rankChain(skill,steps)}${steps.map(skillStep).join('')}`});
}
// The same in the tab of the Skill Edges, where the chain is always shown.
function skillTrack(skill,steps){
 const line=`<span class="deck-line"><b>${RANKS[baseSkillIndex(skill)].toUpperCase()} → ${RANKS[rank(skill)-1].toUpperCase()}</b></span>`;
 return skillGroupCard(skill,steps,{line,look:'skill-track',aside:rankChain(skill,steps),details:()=>steps.map(skillStep).join('')});
}
function skillGroupCard(skill,steps,{line,...card}){
 const problem=steps.filter(isInvalidEntry).map(cardProblem)[0],key=`skill ${skill}`;
 return deckCard({
  type:'edges',address:key,key,icon:iconName('skills',byName(catalogFor('skills'),skill)?.id),tone:'skill',name:skill,
  kicker:`SKILL · ${steps.length} EDGE${steps.length===1?'':'S'}`,status:problem?'invalid':'valid',
  line:line+(problem?`<span class="deck-line">${esc(problem)}</span>`:''),...card
 });
}
/* The Ranks up to Master, linked: those of the Background, those of the Edges, then the next one with ＋ when an Edge can give it. A Skill
 * that the Background left Pathetic starts at Untrained. */
function rankChain(skill,steps){
 const base=baseSkillIndex(skill)+1,own=rank(skill),given=skillEdgeEffects().progression[skill]||[],next=nextRankEdge(skill);
 const edgeOf=label=>given.find(({valid,to})=>valid&&to===label)?.edgeName;
 const node=(label,index)=>{
  const value=index+1,edge=edgeOf(label),name=label.toUpperCase();
  const step=(look,mark,text)=>`<li class="rank-step ${look}">${mark}<strong>${name}</strong><small>${esc(text)}</small></li>`;
  if(value<=base)return step('is-base',`<span class="rank-node">${value}</span>`,'Background');
  if(edge)return step('is-taken',`<span class="rank-node">${value}</span>`,edge);
  if(value===own+1&&next&&!next.problem)return step('is-next',raiseButton(skill,label,next.item),next.item.name);
  const reason=value===own+1&&next?.problem||`After ${RANKS[index-1]}`;
  return step('is-locked',`<span class="rank-node">${value}</span>`,reason);
 };
 return `<ol class="rank-chain">${RANKS.map(node).slice(Math.min(base,2)).join('')}</ol>`;
}
function raiseButton(skill,label,{name}){
 return `<button type="button" class="rank-node" data-raise-skill="${esc(skill)}" data-focus-key="raise-${esc(skill)}"
  title="Take ${esc(name)}" aria-label="Take ${esc(name)} to raise ${esc(skill)} to ${label}">＋</button>`;
}
// The Edge that would raise a Skill to its next Rank, {item, problem}, or null at Master. problem: why it can't yet, in a few words.
function nextRankEdge(skill){
 const item=byName(catalogFor('edges'),RANK_SKILL_EDGES[Math.max(0,rank(skill)-2)]);
 if(!item)return null;
 if(requiredLevel(item)>state.level)return {item,problem:`Level ${requiredLevel(item)}`};
 const edges=[...edgesInRules(),{name:item.name,skillName:skill}];
 const {issues}=window.PTUSkillEdgeEngine.calculate(state.skills,edges,state.level,skillEdgeLevels());
 return {item,problem:issues[edges.length-1]?'Not at creation':''};
}
function raiseSkill(skill){
 const next=nextRankEdge(skill);
 if(!next||next.problem)return;
 state.edges.push(dated({name:next.item.name,skillName:skill}));
 refreshPrerequisiteViews();save();
}
// One Edge of a Skill, once its card is unfolded.
function skillStep(judged){
 return `<section class="skill-step"><h4>${esc(judged.item.name)}</h4>${entryDetails(judged,skillEdgeFields(judged))}</section>`;
}
// A Feature that gives the Edge may only leave some Skills open.
function skillEdgeFields({entry,index,item}){
 const fields=SKILL_EDGE_FIELDS[item.name]||[],skills=pickById(entry.grantedBy,entry.pick)?.skills||SKILLS.map(([name])=>name);
 const content=({key,caption,hint,prompt='Choose a Skill…'})=>{
  const names=key==='skillCategory'?['Body','Mind','Spirit']:skills;
  return `<span>${caption}</span>${edgeSelect({key,hint,names,prompt},entry,index)}`;
 };
 if(fields.length<2)return fields.map(field=>`<label class="skill-edge-target">${content(field)}</label>`).join('');
 return `<div class="skill-edge-target skill-edge-double-target">${fields.map(field=>`<label>${content(field)}</label>`).join('')}</div>`;
}
function elementalTypeField({entry,index}){
 const field={key:'type',hint:'Elemental Connection Type',names:ELEMENTAL_TYPES,prompt:'Choose a Type…'};
 return `<label class="skill-edge-target"><span>CONNECTED TYPE</span>${edgeSelect(field,entry,index)}</label>`;
}
function edgeSelect({key,hint,names,prompt},entry,index){
 const tooltip=key==='skillName'?`title="Choose the ${hint}"`:'';
 return `<select data-entry="edges" data-index="${index}" data-key="${key}" aria-label="${hint}" ${tooltip}>
  <option value="">${prompt}</option>${names.map(name=>optionTag(name,name,{selected:entry[key]===name})).join('')}
 </select>`;
}

// Edges that can't be taken together (Core p. 56).
const EXCLUSIVE_EDGES=['Elemental Connection','Mystic Senses'];
function exclusiveEdgeRefusal({name}){
 const other=EXCLUSIVE_EDGES.includes(name)&&EXCLUSIVE_EDGES.find(one=>one!==name);
 return other&&state.edges.some(edge=>sameName(edge.name,other))?`${name} is mutually exclusive with ${other}.`:'';
}
function addEdge(){
 const added=(item,entry)=>showAdded('edges',item,entry);
 addNamed($('edgeToAdd'),{list:catalogFor('edges'),owned:state.edges,refusal:exclusiveEdgeRefusal,entry:({name})=>({name}),added});
}
onAction('click',{edgeAdd:addEdge,raiseSkill});
