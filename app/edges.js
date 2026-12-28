// The Edges tab: the Edges by category, with the Skill Edges grouped by Skill.

// The categories in the order they are shown: the longest one, Skill, comes last. tone: its colours in the styles.
const EDGE_CATEGORIES={
 Crafting:{icon:'⚒',subtitle:'CRAFTING & FIELD EXPERTISE',tone:'craft'},
 'Pokémon Training':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT',tone:'pokemon'},
 Combat:{icon:'⚔',subtitle:'BATTLE & TACTICAL SPECIALIZATION',tone:'combat'},
 Other:{icon:'◇',subtitle:'GENERAL TRAINER OPTIONS',tone:'other'},
 Skill:{icon:'✦',subtitle:'TRAINER SKILLS & PROFICIENCY',tone:'skill'}
};
const SKILL_EDGE_ICONS={
 'Basic Skills':'🌱','Adept Skills':'⚡','Expert Skills':'🏅','Master Skills':'👑',
 'Skill Stunt':'🎯','Categoric Inclination':'🧭','Skill Enhancement':'✨',Virtuoso:'🎼'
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
 $('edgesList').innerHTML=Object.keys(EDGE_CATEGORIES).map(category=>edgeCategory(category,entries)).join('');
 $('edgesAddControl').innerHTML=addByNameControl({
  id:'edgeToAdd',listId:'edgeCatalogOptions',label:'EDGE NAME',prompt:'Type an Edge name…',
  items:catalogFor('edges'),action:'data-edge-add',button:'ADD EDGE'
 });
}
// What the rules of the Skill Edges report, by the index of the entry.
function skillEdgeProblems(){
 const ranks=skillEdgeEffects().issues,bonuses=skillCheckBonuses().issues;
 return state.edges.map((entry,index)=>ranks[index]||bonuses[index]||'');
}
function edgeCategory(category,entries){
 const {icon,subtitle,tone}=EDGE_CATEGORIES[category];
 const own=entries.filter(({item,outOfRules})=>(item?.category||(outOfRules?'Other':''))===category);
 const cards=category==='Skill'?skillEdgeGroups(own):own.map(edgeCard).join('');
 const empty=`<div class="build-group-empty"><span>${icon}</span><strong>NO ${category.toUpperCase()} EDGES</strong></div>`;
 return buildGroup({
  icon,subtitle,title:`${category} Edges`,count:entryCount(own,count=>`${count} ACQUIRED`),body:cards||empty,look:`edge-category-${tone}`
 });
}
// The Edges that raise a Skill form a chain for each Skill, from Basic to Master. The others follow.
function skillEdgeGroups(entries){
 const tier=({item})=>RANK_SKILL_EDGES.indexOf(item.name),chains=new Map(),others=entries.filter(judged=>tier(judged)<0);
 for(const judged of entries.filter(judged=>tier(judged)>=0)){
  const skill=judged.entry.skillName||'Unassigned Skill';
  chains.set(skill,[...(chains.get(skill)||[]),judged]);
 }
 const tracks=[...chains].map(([skill,steps])=>skillEdgeChain(skill,steps.sort((a,b)=>tier(a)-tier(b)))).join('');
 return (tracks&&`<div class="skill-edge-chain-list">${tracks}</div>`)+(others.length?`<div class="skill-edge-other">
  <div class="skill-edge-subhead">OTHER SKILL EDGES</div>
  <div class="build-group-cards">${others.map(edgeCard).join('')}</div>
 </div>`:'');
}
function skillEdgeChain(skill,steps){
 const valid=steps.filter(({edgeProblem})=>!edgeProblem).length;
 const step=(judged,index)=>`<div class="skill-edge-chain-step">
   <span class="skill-edge-chain-stepno">${index+1}</span>${edgeCard(judged)}
  </div>`;
 return `<section class="skill-edge-chain">
  <header>
   <span class="skill-edge-chain-icon">↗</span><strong>${esc(skill.toUpperCase())}</strong>
   <small>${valid} PROGRESSION EDGE${steps.length===1?'':'S'}</small>
  </header>
  <div class="skill-edge-chain-track">${steps.map(step).join('')}</div>
 </section>`;
}

function edgeCard(judged){
 const {item}=judged;
 if(item?.category==='Skill')return entryCard(judged,skillEdgeContent(judged));
 const asksType=item?.name==='Elemental Connection'&&!judged.entry.gear;
 return elementCard(judged,asksType?elementalTypeField(judged):'');
}
function edgeNote({note}){return note?`<small class="edge-note">NOTE · ${esc(note)}</small>`:'';}
function skillEdgeContent(judged){
 const {entry,index,item,edgeProblem}=judged;
 const fields=entry.gear?gearOptionsLine(judged):skillEdgeFields(judged)+choiceControl(item,entry,'edges',index);
 return `<div class="skill-edge-card-top">
   <span class="skill-edge-icon" aria-hidden="true">${SKILL_EDGE_ICONS[item.name]||'✦'}</span>
   <div class="skill-edge-title">
    <span class="skill-edge-kicker">SKILL EDGE · ${esc(sourceName(item.source).toUpperCase())}</span>
    <small>${esc(item.activation||'STATIC')} · ${esc(item.prerequisites||'NO PREREQUISITE')}</small>
   </div>
   <span class="skill-edge-check" aria-label="Acquired">✓</span>
  </div>
  <p class="skill-edge-summary">${esc(rulesText(item))}</p>
  ${edgeNote(item)}${fields}
  <div class="skill-edge-footer"><span>${esc(pageReference(item))}</span><span>${entry.gear?'WHILE WORN':'ACQUIRED'}</span></div>
  ${prerequisiteWarning(judged)}${levelWarning(judged)}${optionWarnings(judged)}
  ${edgeProblem?`<div class="skill-edge-invalid">${esc(edgeProblem)}</div>`:''}`;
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
 addNamed($('edgeToAdd'),{list:catalogFor('edges'),owned:state.edges,refusal:exclusiveEdgeRefusal,entry:({name})=>({name})});
}
onAction('click',{edgeAdd:addEdge});
