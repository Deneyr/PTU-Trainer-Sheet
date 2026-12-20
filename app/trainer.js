// The Trainer tab: Skill Matrix, Combat Stats, derived values and profile.
function fitHpInput(){const input=$('hpValue');if(!input)return;const digits=Math.max(1,String(input.value||'0').length);input.style.setProperty('--hp-input-width',`calc(${digits}ch + 10px)`);}

function renderSkills(){
 const icons={Body:'◈',Mind:'✧',Spirit:'✦'};const skillBonuses=skillCheckBonuses().bonuses,countedRanks=effectRanks();
 const skillIcons={'Acrobatics':'🤸','Athletics':'🏃','Combat':'⚔️','Intimidate':'🗯️','Stealth':'🌙','Survival':'🔥','General Education':'📚','Medicine Education':'⚕️','Occult Education':'🔮','Pokémon Education':'◉','Technology Education':'⚙️','Guile':'🎭','Perception':'👁️','Charm':'💠','Command':'📯','Focus':'🧘','Intuition':'✨'};
 const order={Body:['Survival','Athletics','Combat','Intimidate','Stealth','Acrobatics'],Mind:['Pokémon Education','General Education','Medicine Education','Occult Education','Technology Education','Guile','Perception'],Spirit:['Command','Charm','Focus','Intuition']};
 const tints={Body:'rgba(224,153,91,.58)',Mind:'rgba(190,166,126,.58)',Spirit:'rgba(184,143,111,.58)'};
 const skillRow=(name,category)=>{
  const baseCount=baseSkillIndex(name)+1,effectiveCount=effectiveSkillIndex(name)+1,boosted=effectiveCount>baseCount,checkBonus=skillBonuses[name]||0,counted=countedRanks[name],virtuoso=counted>effectiveCount;
  const bonus=checkBonus?`<span class="skill-check-bonus" title="${checkBonus} bonus to Skill Checks from acquired Edges and equipped gear">+${checkBonus}</span>`:'';
  const segments=RANKS.map((rankName,index)=>{
   const byEdge=index>=baseCount&&index<effectiveCount;
   return `<button type="button" class="skill-rank-segment${index<baseCount?' is-filled':''}${byEdge?' is-edge-boosted':''}" data-skill-rank="${esc(name)}" data-rank-index="${index}" aria-label="Set ${esc(name)} base rank to ${rankName}" aria-pressed="${index===baseCount-1?'true':'false'}" title="${rankName}${byEdge?' · Granted by Skill Edge':''}"></button>`;
  }).join('');
  return `<div class="skill-row ${boosted?'has-edge-boost':''} ${checkBonus?'has-check-bonus':''}" style="--skill-tint:${tints[category]}">
   <div class="skill-line"><span class="skill-icon" aria-hidden="true">${skillIcons[name]||'✦'}</span><span class="skill-name"><button type="button" class="feature-rules-link" data-skill-rules="${esc(catalogFor('skills').find(skill=>skill.name===name)?.id)}" aria-label="Read the rules of ${esc(name)}">${name}</button></span><span class="skill-dice" title="Roll this many d6 for the Skill Check">${effectiveCount}d6${bonus}</span></div>
   <div class="skill-line"><div class="skill-rank-meter" role="group" aria-label="Set ${esc(name)} base rank; gold compartments represent valid Skill Edge increases">${segments}</div><span class="skill-rank-readout" aria-label="Effective rank" ${virtuoso?`title="${virtuosoText(counted,effectiveCount)}"`:''}>${esc(RANKS[effectiveCount-1])}${virtuoso?` · ${counted}`:''}</span></div>
  </div>`;
 };
 $('skillsGrid').innerHTML=Object.entries(order).map(([category,names])=>`<div class="skill-category"><div class="skill-category-head"><span class="category-icon">${icons[category]}</span>${category.toUpperCase()}</div><div class="skill-category-items">${names.map(name=>skillRow(name,category)).join('')}</div></div>`).join('');
 const validation=window.PTUSkillCreationEngine.validate({skills:state.skills,skillNames:SKILLS.map(([name])=>name),level:state.level});const validationNode=$('skillCreationValidation');if(validationNode){validationNode.className=`skill-creation-validation ${validation.valid?'is-valid':'is-invalid'}`;validationNode.innerHTML=validation.applicable?(validation.valid?`<strong>STARTING SKILLS · VALID</strong><span>${esc(validation.summary)} One Adept, one Novice, three Pathetic; all remaining Skills Untrained.</span>`:`<strong>STARTING SKILLS · INVALID</strong>${validation.issues.map(issue=>`<div class="validation-item">${esc(issue)}</div>`).join('')}`):'';}
}
function renderStats(){
 const allocation=statAllocation(),{used,total:budget,limits,freeExcess,attackLeft}=allocation;
 const bonuses=statFeatureBonuses(),equipmentBonuses=equipmentStatBonuses(),effective=effectiveStats();
 const highest=Math.max(1,...STAT_NAMES.map(n=>Number(effective[n])||0));
 $('combatStats').innerHTML=STAT_NAMES.map(n=>{
  const allocated=allocatedStatValue(n),extra=allocatedStatExtra(n),bad=extra<0||extra>limits[n];
  const userFill=Math.max(0,allocated/highest*100),featureFill=Math.max(0,bonuses[n]||0)/highest*100,equipmentFill=Math.max(0,equipmentBonuses[n]||0)/highest*100;
  const label=n==='Special Attack'?'SP. ATTACK':n==='Special Defense'?'SP. DEFENSE':n.toUpperCase();
  const detailTitle=`Stat points: ${allocated} allocated${bonuses[n]?`, +${bonuses[n]} from Features`:''}${equipmentBonuses[n]?`, +${equipmentBonuses[n]} from equipped gear`:''}`;
  return `<div class="combat-stat ${bad?'invalid':''}" style="--stat-fill:${userFill+featureFill+equipmentFill}%"><div class="combat-stat-top"><label>${label}</label><strong title="${detailTitle}">${effective[n]}</strong></div><div class="stat-control-row"><div class="stat-track" role="meter" aria-label="${esc(n)} effective value; ${allocated} allocated, ${bonuses[n]} from Features, and ${equipmentBonuses[n]} from equipped gear" aria-valuemin="0" aria-valuemax="${highest}" aria-valuenow="${effective[n]}"><span class="stat-user-fill" style="width:${userFill}%"></span><span class="stat-feature-fill" style="left:${userFill}%;width:${featureFill}%"></span><span class="stat-equipment-fill" style="left:${userFill+featureFill}%;width:${equipmentFill}%"></span></div><div class="stat-stepper"><button type="button" data-stat-step="${n}" data-delta="-1" aria-label="Decrease ${esc(n)}" ${extra<=0?'disabled':''}>−</button><button type="button" data-stat-step="${n}" data-delta="1" aria-label="Increase ${esc(n)}" ${allocation.canRaise(n)?'':'disabled'}>+</button></div></div></div>`;
 }).join('');
 $('allocatedPoints').textContent=`${used} / ${budget}`;$('allocationMessage').textContent=used===budget?'ALLOCATION COMPLETE':used>budget?'OVER ALLOCATED':`POINTS REMAINING: ${budget-used}${attackLeft?` · ${attackLeft} FOR ATTACK OR SP. ATTACK`:''}`;$('allocationMessage').style.color=used>budget?'var(--red-67)':'var(--slate-84)';renderRadar();
 const milestoneHtml=milestoneChoices().map(m=>`<label class="stat-milestone"><span>LEVEL ${m.level} BONUS</span><select data-stat-milestone="${m.level}"><option value="">CHOOSE BONUS…</option>${m.choices.map(v=>`<option value="${v}" ${state.statMilestones?.[m.level]===v?'selected':''}>${v==='stats'?'Additional Stat Points':v==='edges'?'2 Edges':'1 General Feature'}</option>`).join('')}</select></label>`).join('');
 const box=$('statMilestoneControls');if(box)box.innerHTML=milestoneHtml;
 $('statsValidation').innerHTML=(used!==budget?`<div class="validation-item">${used>budget?`${used-budget} point(s) over budget`:`${budget-used} additional points unallocated`}.</div>`:'')+(freeExcess?`<div class="validation-item">The ${allocation.attack} Stat points of your milestones must go to Attack or Special Attack: ${freeExcess} point(s) too many are spent on the other Stats.</div>`:'')+STAT_NAMES.filter(n=>allocatedStatExtra(n)>limits[n]||allocatedStatExtra(n)<0).map(n=>`<div class="validation-item">${esc(n)}: allocation is outside the current per-stat limit of ${limits[n]} additional points.</div>`).join('')+milestoneChoices().filter(m=>!state.statMilestones?.[m.level]).map(m=>`<div class="validation-item">Choose the Level ${m.level} Trainer milestone bonus.</div>`).join('');
}
// Radar of the six Stats, scaled on the highest one. entries: [{label, value}]
function radarMarkup(entries,title){
 const cx=120,cy=108,r=76,angle=i=>-Math.PI/2+i*2*Math.PI/entries.length,point=(i,scale)=>[cx+Math.cos(angle(i))*r*scale,cy+Math.sin(angle(i))*r*scale].map(v=>v.toFixed(1));
 const highest=Math.max(1,...entries.map(entry=>entry.value)),share=entries.map(entry=>Math.max(0,entry.value)/highest),polygon=scale=>entries.map((_,i)=>point(i,scale(i)).join(',')).join(' ');
 const axes=entries.map(({label},i)=>{const [x,y]=point(i,1),[labelX,labelY]=point(i,1.19);return `<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/><text class="radar-label" x="${labelX}" y="${labelY}" text-anchor="middle" dominant-baseline="middle">${esc(label)}</text>`;}).join('');
 return `<svg viewBox="0 0 240 220" role="img" aria-label="${esc(title)}">${[1,.75,.5,.25].map(scale=>`<polygon class="radar-grid" points="${polygon(()=>scale)}"/>`).join('')}${axes}<polygon class="radar-value" points="${polygon(i=>share[i])}"/>${share.map((scale,i)=>{const [x,y]=point(i,scale);return `<circle class="radar-dot" cx="${x}" cy="${y}" r="2.5"/>`;}).join('')}</svg>`;
}
function renderRadar(){const effective=effectiveStats();$('statRadar').innerHTML=radarMarkup(STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:Number(effective[stat])||0})),'Combat stats radar chart');}

function renderDerived(){
 const s=effectiveStats(),{power,highJump,longJump,overland,swim,throwing,...others}=trainerCapabilities();
 const metric=(id,value,label)=>{const {name}=listElement('capability',{id});return `<div class="derived-metric"><span><button type="button" class="feature-rules-link" data-capability-rules="${id}" aria-label="Read the rules of ${name}">${label||name}</button></span><b>${value}</b></div>`;};
 const {physical,special,speed}=trainerEvasion(s),{damageReduction}=equipmentEffects();
 $('derivedGrid').innerHTML=`<div class="derived-group"><div class="derived-group-title">EVASION</div><div class="derived-metrics"><div class="derived-metric"><span>Physical</span><b>+${physical}</b></div><div class="derived-metric"><span>Special</span><b>+${special}</b></div><div class="derived-metric"><span>Speed</span><b>+${speed}</b></div>${damageReduction?`<div class="derived-metric"><span>Damage Reduction</span><b>${damageReduction}</b></div>`:''}</div></div><div class="derived-group"><div class="derived-group-title">MOVEMENT</div><div class="derived-metrics">${metric('overland',overland)}${metric('swim',swim)}${Object.entries(others).map(([id,value])=>metric(id,value)).join('')}${metric('high-jump',`${highJump}m`)}${metric('long-jump',`${longJump}m`)}</div></div><div class="derived-group derived-range"><div class="derived-group-title">RANGE</div><div class="derived-metrics">${metric('throwing-range',`${throwing}m`,'Throwing')}</div></div>`;
 $('capabilityPower').textContent=String(power);renderWeightClass();
 state.injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));
 $('injuryState').textContent=`${state.injuries} / 9`;
 const hpMax=effectiveMaxHP(); state.hp=Math.max(0,Math.min(Number.isFinite(+state.hp)?+state.hp:hpMax,hpMax));
 state.ap=Math.max(0,Math.min(Number.isFinite(+state.ap)?+state.ap:apMax(),apMax()));
 $('hpValue').value=String(state.hp);$('hpValue').max=String(hpMax);fitHpInput();
 const baseMax=maxHP(),currentPct=baseMax?state.hp/baseMax*100:0,recoverablePct=baseMax?(hpMax-state.hp)/baseMax*100:0,injuryPct=baseMax?(baseMax-hpMax)/baseMax*100:0;
 $('hpCurrentSegment').style.width=`${currentPct}%`;$('hpRecoverableSegment').style.width=`${recoverablePct}%`;$('hpInjurySegment').style.width=`${injuryPct}%`;
 $('hpBaseLabel').textContent=`BASE ${baseMax}`;$('hpLimitInline').textContent=String(hpMax);
 $('apValue').textContent=`${state.ap} / ${apMax()}`;$('profileAP').textContent=`${state.ap} / ${apMax()}`;$('apBar').style.width=`${apMax()?state.ap/apMax()*100:0}%`;
}
function renderWeightClass(){
 const value=window.PTUCapabilityEngine.weightClass(state.weight);
 $('weightClass').textContent=value||'—';$('weightClassHint').hidden=Boolean(value);
}

function renderProfile(){
 $('name').value=state.name||'';
 const classNames=state.classes.map(classLabel).filter(Boolean);
 $('classSubtitle').textContent=classNames.length?classNames.join(' / ').toUpperCase():'UNASSIGNED TRAINER';

 if(state.avatarData){$('avatarPreview').innerHTML=`<img src="${esc(state.avatarData)}" alt="Trainer portrait">`}else{$('avatarPreview').innerHTML='<div class="avatar-symbol">＋</div><span>SET TRAINER PORTRAIT</span>'}
 $('profileMoney').textContent='$'+Number(state.money??5000).toLocaleString('en-US');
 const summary=(items,empty)=>items.length?items.map(x=>{const meta=listFeature(x.featureId)||catalogFor('features').find(f=>f.name.toLowerCase()===String(x.name||'').toLowerCase());const ranks=window.PTUFeatureEngine.maxRank(meta)>1?` ${window.PTUFeatureEngine.rankOf(meta,x)}`:'';const label=`${String(x.name||'').trim()}${ranks}${x.specialization?` · ${x.specialization}`:''}`;return `<span class="summary-tag">${esc(label)}</span>`;}).join(''):`<span class="summary-empty">${empty}</span>`;
 // Class Features come with their Class and are not duplicated in state.features: add their tags here.
 const hudFeatures=state.features.filter(x=>String(x.name||'').trim()).slice();
 state.classes.forEach(entry=>{
  const root=classRootFeature(classOf(entry));
  if(root&&!state.features.some(feature=>featureOf(feature)?.id===root.id))hudFeatures.push({name:root.name,featureId:root.id,specialization:specializationNames(entry).join(', ')});
 });
 // A Recipe isn't a Feature: it is listed with its Class.
 grantedFeatureIds().forEach((source,id)=>{if(listFeature(id).category!=='Recipe'&&!hudFeatures.some(feature=>feature.featureId===id))hudFeatures.push({name:listFeature(id).name,featureId:id});});
 $('hudFeatures').innerHTML=summary(hudFeatures,'NO FEATURES SELECTED');
 $('hudEdges').innerHTML=summary(state.edges.filter(x=>String(x.name||'').trim()),'NO EDGES SELECTED');
 const rulesTags=(kind,list,empty)=>list.length?list.map(({element,label=element.name,sources})=>`<button type="button" class="summary-tag" data-${kind}-rules="${esc(element.id)}" title="Given by ${esc(sources.join(', '))}" aria-label="Read the rules of ${esc(label)}">${esc(label)}</button>`).join(''):`<span class="summary-empty">${empty}</span>`;
 $('hudAbilities').innerHTML=rulesTags('ability',[...trainerAbilities()].map(([element,sources])=>({element,sources})),'NO ABILITIES');
 $('hudCapabilities').innerHTML=rulesTags('capability',[...trainerSpecialCapabilities()].map(([element,{sources,terrains}])=>({element,sources,label:capabilityLabel(element,terrains)})),'NO SPECIAL CAPABILITIES');
}

$('portraitInput').addEventListener('change',async e=>{
 const dataUrl=await compressImage(e.target.files?.[0],800,1000);e.target.value='';if(!dataUrl)return;
 state.avatarData=dataUrl;renderProfile();save();
});

function renderExperience(){
 const experience=state.experience||0;
 $('levelDisplay').textContent=String(state.level).padStart(2,'0');
 $('experience').value=experience;
 $('experienceDisplay').textContent=`${experience} / 10 XP`;
 $('xpFill').style.width=`${clamp(Number(experience)||0,0,10)*10}%`;
}

// The Background Rank of a Skill: the one of the box pressed.
function setSkillRank(name,rankIndex){
 state.skills[name]=RANKS[rankIndex];
 refreshPrerequisiteViews();save();
}
function stepStat(name,delta){
 const extra=allocatedStatExtra(name);
 if(delta>0&&!statAllocation().canRaise(name))return;
 if(delta<0&&extra<=0)return;
 state.stats[name]=allocatedStatValue(name)+delta;
 renderStats();renderDerived();save();
}
// 10 Experience give a Level (Core p. 19), and taking one away goes back to the Level before.
function stepExperience(delta){
 const experience=clamp(Number(state.experience)||0,0,9)+delta;
 const level=state.level+Math.floor(experience/10);
 if(level<1||level>50)return;
 state.level=level;
 state.experience=(experience+10)%10;
 render();save();
}
function stepActionPoints(delta){
 state.ap=clamp(state.ap+delta,0,apMax());
 renderDerived();save();
}
function stepInjuries(delta){
 state.injuries=clamp(state.injuries+delta,0,9);
 renderDerived();save();
}
// While the player types, only the bar follows: drawing the panel again would rewrite the field.
function typeHitPoints(){
 const typed=Number($('hpValue').value),base=maxHP(),limit=effectiveMaxHP();
 const share=points=>`${base?points/base*100:0}%`;
 fitHpInput();
 if(!Number.isFinite(typed))return;
 state.hp=clamp(Math.floor(typed),0,limit);
 $('hpCurrentSegment').style.width=share(state.hp);
 $('hpRecoverableSegment').style.width=share(limit-state.hp);
 save();
}

onAction('click',{
 skillRank:(name,{dataset})=>setSkillRank(name,Number(dataset.rankIndex)),
 statStep:(name,{dataset})=>stepStat(name,Number(dataset.delta)),
 xpStep:delta=>stepExperience(Number(delta)),
 apStep:delta=>stepActionPoints(Number(delta)),
 injuryStep:delta=>stepInjuries(Number(delta))
});
onAction('change',{
 statMilestone:(level,{value})=>{state.statMilestones[level]=value;refreshPrerequisiteViews();save();}
});
$('hpValue').addEventListener('input',typeHitPoints);
$('hpValue').addEventListener('change',()=>{renderDerived();save();});
$('weight').addEventListener('input',renderWeightClass);
