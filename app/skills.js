// The Skill Matrix of the Trainer tab.

// The Skills in the order they are shown, which isn't that of the book.
function skillGroups(){return {
 Body:{icon:'◈',tint:'rgba(224,153,91,.58)',skills:['Survival','Athletics','Combat','Intimidate','Stealth','Acrobatics']},
 Mind:{icon:'✧',tint:'rgba(190,166,126,.58)',skills:[
  'Pokémon Education','General Education','Medicine Education','Occult Education','Technology Education','Guile','Perception'
 ]},
 Spirit:{icon:'✦',tint:'rgba(184,143,111,.58)',skills:['Command','Charm','Focus','Intuition']}
};}
function skillIcon(name){
 const icons={
 Acrobatics:'🤸',Athletics:'🏃',Combat:'⚔️',Intimidate:'🗯️',Stealth:'🌙',Survival:'🔥',
 'General Education':'📚','Medicine Education':'⚕️','Occult Education':'🔮','Pokémon Education':'◉','Technology Education':'⚙️',
 Guile:'🎭',Perception:'👁️',Charm:'💠',Command:'📯',Focus:'🧘',Intuition:'✨'
 };
 return icons[name]||'✦';
}

function renderSkills(){
 const facts={effects:skillEdgeEffects(),counts:effectRanks(),gained:equipmentEffects().skillRanks},{bonuses}=skillCheckBonuses();
 const group=([category,{icon,tint,skills}])=>`<div class="skill-category">
  <div class="skill-category-head"><span class="category-icon">${icon}</span>${category.toUpperCase()}</div>
  <div class="skill-category-items">${skills.map(name=>skillRow(name,tint,bonuses[name]||0,facts)).join('')}</div>
 </div>`;
 $('skillsGrid').innerHTML=Object.entries(skillGroups()).map(group).join('');
 renderSkillCreation();
}
// bonus: the flat bonus of the Skill Checks. effects: what the Skill Edges change. counts: the Ranks for the effects that depend on them.
// gained: the Ranks that the gear worn gives.
function skillRow(name,tint,bonus,{effects,counts,gained}){
 const base=baseSkillIndex(name)+1,own=rank(name,effects),dice=wornRank(name,own,gained);
 const counted=counts[name],isVirtuoso=counted>dice;
 const look=classNames('skill-row',own>base&&'has-edge-boost',dice>own&&'has-gear-boost',bonus&&'has-check-bonus');
 const bonusTag=`<span class="skill-check-bonus" title="${bonus} bonus to Skill Checks from acquired Edges and equipped gear">+${bonus}</span>`;
 const gearTag=`<span class="skill-gear-bonus"
  title="${window.PTUEquipmentEngine.ranksText(name,dice-own)} from equipped gear">✦+${dice-own}</span> `;
 const skillId=catalogFor('skills').find(skill=>skill.name===name)?.id;
 return `<div class="${look}" style="--skill-tint:${tint}">
  <div class="skill-line">
   <span class="skill-icon" aria-hidden="true">${skillIcon(name)}</span>
   <span class="skill-name"><button type="button" class="feature-rules-link" data-skill-rules="${esc(skillId)}"
    aria-label="Read the rules of ${esc(name)}">${name}</button></span>
   <span class="skill-dice" title="Roll this many d6 for the Skill Check">${dice>own?gearTag:''}${dice}d6${bonus?bonusTag:''}</span>
  </div>
  <div class="skill-line">
   <div class="skill-rank-meter" role="group"
    aria-label="Set ${esc(name)} base rank; gold compartments represent valid Skill Edge increases, and blue ones equipped gear">
    ${RANKS.map((label,index)=>skillRankBox(name,index,{base,own,dice})).join('')}
   </div>
   <span class="skill-rank-readout" aria-label="Effective rank" ${isVirtuoso?`title="${virtuosoText(counted,dice)}"`:''}>
    ${esc(RANKS[dice-1])}${isVirtuoso?` · ${counted}`:''}</span>
  </div>
 </div>`;
}
// A box is filled up to the Background Rank, then gold up to the one that the Edges give, and blue up to the one of the gear worn.
function skillRankBox(name,index,{base,own,dice}){
 const isFilled=index<base,isBoosted=!isFilled&&index<own,isGear=index>=Math.max(base,own)&&index<dice;
 const look=classNames('skill-rank-segment',isFilled&&'is-filled',isBoosted&&'is-edge-boosted',isGear&&'is-gear-boosted');
 const source=isBoosted?' · Granted by Skill Edge':isGear?' · Given by equipped gear':'';
 return `<button type="button" class="${look}" data-skill-rank="${esc(name)}" data-rank-index="${index}"
  aria-label="Set ${esc(name)} base rank to ${RANKS[index]}" aria-pressed="${index===base-1}"
  title="${RANKS[index]}${source}"></button>`;
}
// The base Ranks chosen in the matrix are the Background, judged at every Level (decided by the user).
function backgroundCheck(){
 return window.PTUSkillCreationEngine.validate({skills:state.skills,skillNames:SKILLS.map(([name])=>name)});
}
function renderSkillCreation(){
 const {valid,summary,issues}=backgroundCheck();
 const panel=$('skillCreationValidation'),rule='One Adept, one Novice, three Pathetic; all remaining Skills Untrained.';
 const report=valid?`<span>${esc(summary)} ${rule}</span>`:issues.map(issue=>problemLine(issue)).join('');
 panel.className=`skill-creation-validation ${valid?'is-valid':'is-invalid'}`;
 panel.innerHTML=`<strong>BACKGROUND SKILLS · ${valid?'VALID':'INVALID'}</strong>${report}`;
}

// The Background Rank of a Skill: the one of the box pressed.
function setSkillRank(name,rankIndex){
 state.skills[name]=RANKS[rankIndex];
 refreshPrerequisiteViews();save();
}
onAction('click',{skillRank:(name,{dataset})=>setSkillRank(name,Number(dataset.rankIndex))});
