// The figures of the Trainer tab: Experience, Combat Stats, Hit Points, Action Points and derived values.

// ---------- Combat Stats

function renderStats(){
 const allocation=statAllocation(),{used,total,attackLeft}=allocation;
 $('combatStats').innerHTML=statCardsMarkup(allocation);
 $('allocatedPoints').textContent=`${used} / ${total}`;
 const left=`POINTS REMAINING: ${total-used}${attackLeft?` · ${attackLeft} FOR ATTACK OR SP. ATTACK`:''}`;
 $('allocationMessage').textContent=used===total?'ALLOCATION COMPLETE':used>total?'OVER ALLOCATED':left;
 $('allocationMessage').style.color=used>total?'var(--red-67)':'var(--slate-84)';
 $('statMilestoneControls').innerHTML=milestoneChoices().map(milestoneField).join('');
 $('statsValidation').innerHTML=statIssues(allocation).map(issue=>problemLine(issue)).join('');
 renderRadar();
}
// The six Stats, also drawn in the CREATION window.
function statCardsMarkup(allocation){
 const values={features:statFeatureBonuses(),gear:equipmentStatBonuses(),effective:effectiveStats()};
 values.highest=Math.max(1,...STAT_NAMES.map(stat=>Number(values.effective[stat])||0));
 return STAT_NAMES.map(stat=>statCard(stat,values,allocation)).join('');
}
// values: the bonuses and totals of every Stat. The bar stacks the points, the Features and the gear.
function statCard(stat,{features,gear,effective,highest},{limits,canRaise}){
 const points=allocatedStatValue(stat),extra=allocatedStatExtra(stat),isInvalid=extra<0||extra>limits[stat];
 // The bar is as long as the Stat, and each part takes its share of it.
 const parts=[['user',points],['feature',features[stat]],['equipment',gear[stat]]].map(([name,value])=>[name,Math.max(0,value||0)]);
 const filled=parts.reduce((sum,[,value])=>sum+value,0)/highest*100;
 const label=stat.toUpperCase().replace('SPECIAL','SP.');
 const sources=[`${points} allocated`,features[stat]&&`+${features[stat]} from Features`,gear[stat]&&`+${gear[stat]} from equipped gear`];
 const step=(delta,verb,sign,isOpen)=>`<button type="button" data-stat-step="${stat}" data-delta="${delta}"
  aria-label="${verb} ${stat}" ${isOpen?'':'disabled'}>${sign}</button>`;
 return `<div class="${classNames('combat-stat',isInvalid&&'invalid')}">
  <div class="combat-stat-top">
   <label>${label}</label><strong title="Stat points: ${sources.filter(Boolean).join(', ')}">${effective[stat]}</strong>
  </div>
  <div class="stat-control-row">
   <div class="stat-track" role="meter" aria-valuemin="0" aria-valuemax="${highest}" aria-valuenow="${effective[stat]}"
    aria-label="${stat} effective value; ${points} allocated, ${features[stat]} from Features, and ${gear[stat]} from equipped gear">
    <div class="stat-fill" style="width:${filled}%">
     ${parts.map(([name,value])=>`<span class="stat-${name}-fill" style="flex-grow:${value}"></span>`).join('')}
    </div>
   </div>
   <div class="stat-stepper">${step(-1,'Decrease','−',extra>0)}${step(1,'Increase','+',canRaise(stat))}</div>
  </div>
 </div>`;
}
function milestoneField({level,choices}){
 const labels={stats:'Additional Stat Points',edges:'2 Edges',feature:'1 General Feature'};
 const options=choices.map(choice=>optionTag(choice,labels[choice],{selected:state.statMilestones?.[level]===choice}));
 return `<label class="stat-milestone"><span>LEVEL ${level} BONUS</span>
  <select data-stat-milestone="${level}"><option value="">CHOOSE BONUS…</option>${options.join('')}</select>
 </label>`;
}
function statIssues({used,total,limits,freeExcess,attack}){
 const issues=[],left=trainerChoicesLeft();
 if(used>total)issues.push(`${used-total} point(s) over budget.`);
 if(left.stats)issues.push(`${left.stats} additional points unallocated.`);
 if(freeExcess){
  const rule=`The ${attack} Stat points of your milestones must go to Attack or Special Attack`;
  issues.push(`${rule}: ${freeExcess} point(s) too many are spent on the other Stats.`);
 }
 for(const stat of STAT_NAMES){
  const extra=allocatedStatExtra(stat);
  if(extra>limits[stat]||extra<0)issues.push(`${stat}: allocation is outside the current per-stat limit of ${limits[stat]} additional points.`);
 }
 return [...issues,...milestoneIssues(left),...datedIssues().stats];
}
function milestoneIssues(left=trainerChoicesLeft()){
 return left.milestones.map(level=>`Choose the Level ${level} Trainer milestone bonus.`);
}
function stepStat(name,delta){
 const extra=allocatedStatExtra(name);
 if(delta>0&&!statAllocation().canRaise(name))return;
 if(delta<0&&extra<=0)return;
 state.stats[name]=allocatedStatValue(name)+delta;
 logStatPoint(name,delta);
 refreshStatViews();save();
}

function renderRadar(){
 const effective=effectiveStats(),entries=STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:Number(effective[stat])||0}));
 $('statRadar').innerHTML=radarMarkup(entries,'Combat stats radar chart');
}
// Radar of the six Stats, scaled on the highest one. entries: [{label, value}]. hasFigures: the value is written over each label.
function radarMarkup(entries,title,{hasFigures=false}={}){
 const centerX=120,centerY=108,radius=76,highest=Math.max(1,...entries.map(({value})=>value));
 const shares=entries.map(({value})=>Math.max(0,value)/highest);
 // The first Stat is at the top. scale: 1 is the edge of the radar.
 const point=(index,scale)=>{
  const angle=-Math.PI/2+index*2*Math.PI/entries.length;
  return [centerX+Math.cos(angle)*radius*scale,centerY+Math.sin(angle)*radius*scale].map(value=>value.toFixed(1));
 };
 const polygon=(look,scaleOf)=>{
  const points=entries.map((_,index)=>point(index,scaleOf(index)).join(',')).join(' ');
  return `<polygon class="${look}" points="${points}"/>`;
 };
 const axis=({label,value},index)=>{
  const [x,y]=point(index,1),[labelX,labelY]=point(index,1.19),figure=hasFigures?`<text class="radar-figure" x="${labelX}" y="${labelY}"
   text-anchor="middle">${value}</text>`:'';
  return `<line class="radar-axis" x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}"/>
   <text class="radar-label" x="${labelX}" y="${labelY}" text-anchor="middle" dominant-baseline="middle">${esc(label)}</text>${figure}`;
 };
 const dot=(scale,index)=>{
  const [x,y]=point(index,scale);
  return `<circle class="radar-dot" cx="${x}" cy="${y}" r="2.5"/>`;
 };
 return `<svg viewBox="0 0 240 220" role="img" aria-label="${esc(title)}">
  ${[1,.75,.5,.25].map(scale=>polygon('radar-grid',()=>scale)).join('')}${entries.map(axis).join('')}
  ${polygon('radar-value',index=>shares[index])}${shares.map(dot).join('')}
 </svg>`;
}

// ---------- Derived values

// A figure that the gear worn changes is blue, as on the Stats and the Skills.
function renderDerived(){
 const figures=derivedFigures(),bare=equippedGear().length?withoutGear(derivedFigures):figures,isFromGear=name=>figures[name]!==bare[name];
 const {power,highJump,longJump,overland,swim,throwing,physical,special,speed,damageReduction,...others}=figures;
 const mark=(name,text)=>isFromGear(name)?`✦ ${text}`:String(text);
 const value=(name,text)=>`<b${isFromGear(name)?' class="is-gear"':''}>${mark(name,text)}</b>`;
 const metric=(label,name,text=figures[name])=>`<div class="derived-metric"><span>${label}</span>${value(name,text)}</div>`;
 const capability=(id,name,text,label)=>metric(capabilityRulesLink(id,label),name,text);
 const group=(title,metrics,look)=>`<div class="${classNames('derived-group',look)}">
  <div class="derived-group-title">${title}</div><div class="derived-metrics">${metrics.join('')}</div>
 </div>`;
 $('derivedGrid').innerHTML=[
  group('EVASION',[
   metric('Physical','physical',`+${physical}`),metric('Special','special',`+${special}`),metric('Speed','speed',`+${speed}`),
   damageReduction?metric('Damage Reduction','damageReduction'):''
  ]),
  group('MOVEMENT',[
   capability('overland','overland'),capability('swim','swim'),...Object.keys(others).map(id=>capability(id,id)),
   capability('high-jump','highJump',`${highJump}m`),capability('long-jump','longJump',`${longJump}m`)
  ]),
  group('RANGE',[capability('throwing-range','throwing',`${throwing}m`,'Throwing')],'derived-range')
 ].join('');
 $('capabilityPower').textContent=mark('power',power);
 $('capabilityPower').className=isFromGear('power')?'is-gear':'';
 renderWeightClass();
 renderVitals();
}
function capabilityRulesLink(id,label){
 const {name}=listElement('capability',{id});
 return `<button type="button" class="feature-rules-link" data-capability-rules="${id}"
  aria-label="Read the rules of ${name}">${label||name}</button>`;
}
function renderWeightClass(){
 const value=window.PTUCapabilityEngine.weightClass(state.weight);
 $('weightClass').textContent=value||'—';
 $('weightClassHint').hidden=Boolean(value);
}

// ---------- Hit Points, Injuries and Action Points

/* The current Hit Points gain what their maximum gains (decided by the user). They lose what it loses too: otherwise, a point of HP
 * added then taken back would heal. The Injuries don't count: healing one gives no Hit Point back. */
function followMaxHP(){
 const max=maxHP();
 if(state.hpMax)state.hp=(Number(state.hp)||0)+max-state.hpMax;
 state.hpMax=max;
}
// The figures of the save are brought back under the maximums.
function renderVitals(){
 const within=(value,max)=>clamp(Number.isFinite(+value)?+value:max,0,max);
 state.injuries=clamp(Math.floor(Number(state.injuries)||0),0,9);
 followMaxHP();
 const limit=effectiveMaxHP(),points=apMax();
 state.hp=within(state.hp,limit);
 state.ap=within(state.ap,points);
 $('injuryState').textContent=`${state.injuries} / 9`;
 $('hpValue').value=String(state.hp);
 $('hpValue').max=String(limit);
 fitHpInput();
 drawHitPointBar();
 $('hpBaseLabel').textContent=`BASE ${maxHP()}`;
 $('hpLimitInline').textContent=String(limit);
 for(const id of ['apValue','profileAP'])$(id).textContent=`${state.ap} / ${points}`;
 $('apBar').style.width=`${points?state.ap/points*100:0}%`;
}
// The current Hit Points, those that can be healed, and those that the Injuries take away.
function drawHitPointBar(){
 const base=maxHP(),limit=effectiveMaxHP(),share=points=>`${base?points/base*100:0}%`;
 $('hpCurrentSegment').style.width=share(state.hp);
 $('hpRecoverableSegment').style.width=share(limit-state.hp);
 $('hpInjurySegment').style.width=share(base-limit);
}
// The field is as wide as its number, so that the maximum stands right after it.
function fitHpInput(){
 const input=$('hpValue'),digits=Math.max(1,String(input.value||'0').length);
 input.style.setProperty('--hp-input-width',`calc(${digits}ch + 10px)`);
}
// While the player types, only the bar follows: drawing the panel again would rewrite the field.
function typeHitPoints(){
 const typed=Number($('hpValue').value);
 fitHpInput();
 if(!Number.isFinite(typed))return;
 state.hp=clamp(Math.floor(typed),0,effectiveMaxHP());
 drawHitPointBar();
 save();
}
function stepActionPoints(delta){
 state.ap=clamp(state.ap+delta,0,apMax());
 renderDerived();save();
}
function stepInjuries(delta){
 state.injuries=clamp(state.injuries+delta,0,9);
 renderDerived();save();
}

// ---------- Experience

/* The Experience Bank can hold more than 10: the Level only goes up when the player presses LEVEL UP, which takes 10 from it
 * (Core p. 461). The bar is full from 10. */
function renderExperience(){
 const experience=experienceBank();
 $('levelDisplay').textContent=String(state.level).padStart(2,'0');
 $('levelDisplay').setAttribute('aria-label',`Level ${state.level}: level up by a Milestone, or correct it`);
 $('experience').value=experience;
 $('xpFill').style.width=`${Math.min(experience,10)*10}%`;
}
function experienceBank(){return Math.max(0,Math.floor(Number(state.experience)||0));}
// Typed or stepped, the bank only changes the bank: what it allows is LEVEL UP.
function setExperience(value){
 state.experience=Math.max(0,Math.floor(Number(value)||0));
 renderExperience();renderAdvance();save();
}
function stepExperience(delta){setExperience(experienceBank()+delta);}

onAction('click',{
 statStep:(name,{dataset})=>stepStat(name,Number(dataset.delta)),
 xpStep:delta=>stepExperience(Number(delta)),
 apStep:delta=>stepActionPoints(Number(delta)),
 injuryStep:delta=>stepInjuries(Number(delta))
});
onAction('change',{
 statMilestone:(level,{value})=>{state.statMilestones[level]=value;refreshPrerequisiteViews();save();}
});
$('experience').addEventListener('change',({target})=>setExperience(target.value));
$('hpValue').addEventListener('input',typeHitPoints);
$('hpValue').addEventListener('change',()=>{renderDerived();save();});
$('weight').addEventListener('input',renderWeightClass);
