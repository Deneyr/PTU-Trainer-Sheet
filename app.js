const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const SKILLS=[['Acrobatics','Body'],['Athletics','Body'],['Combat','Body'],['Intimidate','Body'],['Stealth','Body'],['Survival','Body'],['General Education','Mind'],['Medicine Education','Mind'],['Occult Education','Mind'],['Pokémon Education','Mind'],['Technology Education','Mind'],['Guile','Mind'],['Perception','Mind'],['Charm','Spirit'],['Command','Spirit'],['Focus','Spirit'],['Intuition','Spirit']];
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const state={level:1,injuries:0,ap:5,hp:42,classes:[],classSpecializations:[],edges:[],features:[],statMilestones:{},skills:{},trainerId:'#PTU-00001',region:'KANTO',sex:'',age:'',height:'',weight:'',background:'',avatarData:'',stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5}};
const WALLPAPER_KEY='ptu-trainer-wallpaper-v1';
const wallpaperCatalog=Array.isArray(window.PTU_BACKGROUNDS)?window.PTU_BACKGROUNDS:[];
const defaultWallpaper=wallpaperCatalog.find(item=>item.default===true)||null;
const defaultWallpaperPath=defaultWallpaper?.src||'';
let wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};
function applyWallpaper(){
 const rawOpacity=Number(wallpaper.opacity);
 const value=Math.max(0,Math.min(100,Number.isFinite(rawOpacity)?rawOpacity:80));
 document.documentElement.style.setProperty('--wallpaper-opacity',String(value/100));
 const imageSource=wallpaper.dataUrl||wallpaper.imagePath||'';
 if(imageSource){document.documentElement.style.setProperty('--user-wallpaper',`url("${imageSource}")`);}
 else document.documentElement.style.removeProperty('--user-wallpaper');
 const preview=$('wallpaperPreview'),empty=$('wallpaperPreviewEmpty');
 if(preview){preview.classList.toggle('has-image',!!imageSource);preview.style.backgroundImage=imageSource?`linear-gradient(115deg,#18232acc,#18232a55),url("${imageSource}")`:'';}
 if(empty)empty.hidden=!!imageSource;
 document.querySelectorAll('[data-wallpaper-path]').forEach(card=>card.classList.toggle('selected',card.dataset.wallpaperPath===wallpaper.imagePath&&!wallpaper.dataUrl));
 if($('wallpaperIntensity'))$('wallpaperIntensity').value=String(value);
 if($('wallpaperIntensityValue'))$('wallpaperIntensityValue').textContent=`${value}%`;
}
function saveWallpaper(){try{localStorage.setItem(WALLPAPER_KEY,JSON.stringify(wallpaper));}catch(error){alert('The background image could not be saved. Try a smaller image.');}}
function renderWallpaperCatalog(query=''){
 const grid=$('wallpaperGallery'),empty=$('wallpaperGalleryEmpty');if(!grid)return;
 const term=String(query||'').trim().toLowerCase();
 const matches=wallpaperCatalog.filter(item=>[item.name,item.category,...(item.tags||[])].join(' ').toLowerCase().includes(term));
 grid.replaceChildren();
 matches.forEach(item=>{const card=document.createElement('button');card.type='button';card.className='wallpaper-card';card.dataset.wallpaperPath=item.src;card.setAttribute('aria-label',`Use background: ${item.name}`);
 const image=document.createElement('img');image.src=item.thumbnail||item.src;image.alt='';image.loading='lazy';const label=document.createElement('span');label.textContent=item.name;const category=document.createElement('small');category.textContent=item.category||'BACKGROUND';card.append(image,label,category);card.addEventListener('click',()=>{wallpaper={...wallpaper,dataUrl:'',imagePath:item.src};applyWallpaper();saveWallpaper();});grid.append(card);});
 if(empty){empty.hidden=matches.length>0;empty.textContent=wallpaperCatalog.length?'NO MATCHING BACKGROUNDS':'NO BACKGROUNDS IN THE LIBRARY YET';}
 applyWallpaper();
}
function loadWallpaper(){try{const saved=JSON.parse(localStorage.getItem(WALLPAPER_KEY)||'null');if(saved&&typeof saved==='object'){const dataUrl=typeof saved.dataUrl==='string'?saved.dataUrl:'';const imagePath=typeof saved.imagePath==='string'?saved.imagePath:'';wallpaper={dataUrl,imagePath:(dataUrl||imagePath)?imagePath:defaultWallpaperPath,opacity:Number.isFinite(Number(saved.opacity))?Number(saved.opacity):80};}}catch{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};}applyWallpaper();}
async function readWallpaper(file){
 if(!file)return;
 if(!file.type.startsWith('image/')){alert('Please select an image file.');return;}
 if(file.size>15*1024*1024){alert('Please choose an image smaller than 15 MB.');return;}
 try{
  const bitmap=await createImageBitmap(file),scale=Math.min(1,1920/bitmap.width,1400/bitmap.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  let dataUrl=canvas.toDataURL('image/webp',.76);if(!dataUrl.startsWith('data:image/webp'))dataUrl=canvas.toDataURL('image/jpeg',.78);
  wallpaper.dataUrl=dataUrl;wallpaper.imagePath='';applyWallpaper();saveWallpaper();
 }catch(error){alert('This image could not be processed by the browser.');}
}

SKILLS.forEach(([n])=>state.skills[n]='Untrained');
const $=id=>document.getElementById(id); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fitHpInput(){const input=$('hpValue');if(!input)return;const digits=Math.max(1,String(input.value||'0').length);input.style.setProperty('--hp-input-width',`calc(${digits}ch + 10px)`);}
function typeAceSpecializationId(type){return `type-ace:${String(type||'').toLowerCase()}`;}
function isTypeAceClass(entry){return String(entry?.name||'').toLowerCase()==='type ace';}
function typeAceSpecializations(){return Array.isArray(state.classSpecializations)?state.classSpecializations:[];}
function typeAceSpecializationFor(classIndex){const entry=state.classes[Number(classIndex)];if(!isTypeAceClass(entry))return null;const id=entry.selectedSpecializationId||state.selectedTypeAceSpecializationId;return typeAceSpecializations().find(x=>x.id===id)||typeAceSpecializations().find(x=>x.classIndex===Number(classIndex))||typeAceSpecializations()[0]||null;}
function normalizeTypeAceInstances(){
 state.classSpecializations=Array.isArray(state.classSpecializations)?state.classSpecializations:[];
 const oldEntries=state.classes.map((entry,index)=>({entry,index})).filter(x=>isTypeAceClass(x.entry));
 if(oldEntries.length&&(state.classSpecializations.length===0||oldEntries.some(({entry})=>entry.chosenType||entry.classInstanceId||entry.typeAceRootStateVersion!==undefined))){
  const canonical=oldEntries[0].entry;canonical.name='Type Ace';canonical.level=canonical.level||state.level;
  const byLegacyId=new Map(),byType=new Map();
  oldEntries.forEach(({entry,index})=>{const type=TYPE_ACE_TYPES.includes(entry.chosenType)?entry.chosenType:TYPE_ACE_TYPES[0];let spec=state.classSpecializations.find(x=>x.type===type);if(!spec){spec={id:typeAceSpecializationId(type),classId:'type-ace',type,createdFromLegacy:true};state.classSpecializations.push(spec);}if(entry.classInstanceId)byLegacyId.set(entry.classInstanceId,spec.id);byType.set(String(type).toLowerCase(),spec.id);if(entry===canonical)canonical.selectedSpecializationId=spec.id;});
  state.classes=state.classes.filter((entry,index)=>!isTypeAceClass(entry)||index===oldEntries[0].index);
  state.classes.forEach((entry,index)=>{if(isTypeAceClass(entry))entry.selectedSpecializationId=canonical.selectedSpecializationId;});
  state.features.forEach(feature=>{if(feature.classId!=='type-ace'&&String(feature.className||'').toLowerCase()!=='type ace')return;let specId=feature.specializationId||byLegacyId.get(feature.classInstanceId)||byType.get(String(feature.classInstanceType||feature.chosenType||'').toLowerCase());if(!specId){const meta=feature.featureId?window.PTU_CATALOG?.features?.find(x=>x.id===feature.featureId):null;if(meta?.typeAceType)specId=byType.get(String(meta.typeAceType).toLowerCase());}if(!specId&&state.classSpecializations.length===1)specId=state.classSpecializations[0].id;if(specId){feature.specializationId=specId;const spec=state.classSpecializations.find(x=>x.id===specId);if(spec){feature.specializationType=spec.type;feature.classInstanceId=specId;feature.classInstanceType=spec.type;}}});
  oldEntries.forEach(({entry})=>{if(entry.typeAceRootStateVersion===undefined){const type=TYPE_ACE_TYPES.includes(entry.chosenType)?entry.chosenType:TYPE_ACE_TYPES[0];const spec=state.classSpecializations.find(x=>x.type===type);const root=listFeature('type-ace-type-ace');if(root&&spec&&!state.features.some(f=>f.featureId===root.id&&f.specializationId===spec.id))state.features.push({name:root.name,featureId:root.id,classId:'type-ace',className:'Type Ace',specializationId:spec.id,specializationType:type,classInstanceId:spec.id,classInstanceType:type,level:state.level,legacyMigration:true});}});
  delete canonical.chosenType;delete canonical.classInstanceId;delete canonical.typeAceRootStateVersion;
 }
 // Shared Type Ace Features are one acquisition across every Type tree. Collapse legacy per-specialization copies safely.
 const sharedSeen=new Set();
 state.features=state.features.filter(feature=>{
  const meta=feature.featureId?window.PTU_CATALOG?.features?.find(item=>item.id===feature.featureId):null;
  if(meta?.classId!=='type-ace'||!meta.sharedAcrossSpecializations)return true;
  if(sharedSeen.has(meta.id))return false;
  sharedSeen.add(meta.id);delete feature.specializationId;delete feature.specializationType;delete feature.classInstanceId;delete feature.classInstanceType;return true;
 });
 // New saves may contain a Type Ace Class with no specialization yet: initialize its first tab without acquiring its root Feature.
 const typeAce=state.classes.find(isTypeAceClass);
 if(typeAce&&!state.classSpecializations.length){const spec={id:typeAceSpecializationId(TYPE_ACE_TYPES[0]),classId:'type-ace',type:TYPE_ACE_TYPES[0]};state.classSpecializations.push(spec);typeAce.selectedSpecializationId=spec.id;}
 if(typeAce&&!typeAce.selectedSpecializationId)typeAce.selectedSpecializationId=state.classSpecializations[0]?.id||null;
 state.classSpecializations=state.classSpecializations.filter((spec,index,all)=>TYPE_ACE_TYPES.includes(spec.type)&&all.findIndex(x=>x.type===spec.type)===index);
}
function normalizeTrainerProgression(){state.level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let xp=Math.max(0,Math.floor(Number(state.experience)||0));while(xp>=10&&state.level<50){state.level++;xp-=10}state.experience=state.level>=50?Math.min(9,xp):xp;(state.edges||[]).forEach(edge=>{if(edge&&typeof edge==='object')delete edge.level});}
function baseSkillIndex(n){return Math.max(0,RANKS.indexOf(state.skills[n]||'Untrained'))}function skillEdgeEffects(){const requiredLevels=Object.fromEntries(catalogFor('edges').map(item=>[item.name,requiredLevel(item)]));return window.PTUSkillEdgeEngine.calculate(state.skills,state.edges,state.level,requiredLevels)}function skillCheckBonuses(){const result=window.PTUSkillEdgeEngine.calculateBonuses(state.edges,state.level,SKILLS);return result}function effectiveSkillIndex(n){const effects=skillEdgeEffects();return Math.min(5,RANKS.indexOf(effects.effectiveRanks[n]||state.skills[n]||'Untrained'))}function rank(n){return effectiveSkillIndex(n)+1}function requiredLevel(item){const m=String(item?.prerequisites||'').match(/\b(?:Trainer\s+)?Level\s*(\d+)\b/i);return m?Number(m[1]):1}function levelAvailable(item){return requiredLevel(item)<=state.level}function milestoneChoices(){const defs=[{level:5,choices:['stats','feature']},{level:10,choices:['stats','edges']},{level:20,choices:['stats','edges']},{level:30,choices:['stats','edges','feature']},{level:40,choices:['stats','edges','feature']}];return defs.filter(x=>state.level>=x.level)}
function statTagOptions(tags){const choices=[];for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();if(/^\+Any Stat$/i.test(tag))choices.push([...STAT_NAMES]);else{const match=tag.match(/^\+(.+?)\s+or\s+(.+)$/i);if(match){const pair=[match[1].trim(),match[2].trim()];if(pair.every(x=>STAT_NAMES.some(n=>n.toLowerCase()===x.toLowerCase())))choices.push(pair.map(x=>STAT_NAMES.find(n=>n.toLowerCase()===x.toLowerCase())));}}}return choices.flat().filter((x,i,a)=>a.indexOf(x)===i);}
function druidStatForOath(oath){return ({'Flower Oath':'Special Attack','Fungal Oath':'Special Defense','Wood Oath':'Attack'})[oath]||null;}
function statTagBonuses(tags,choice,specialOath){const result=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();const fixed=tag.match(/^\+(.+)$/);if(!fixed)continue;const value=fixed[1].trim();if(/^Special$/i.test(value)){const stat=druidStatForOath(specialOath);if(stat)result[stat]++;continue;}if(STAT_NAMES.some(n=>n.toLowerCase()===value.toLowerCase())){const stat=STAT_NAMES.find(n=>n.toLowerCase()===value.toLowerCase());result[stat]++;continue;}const options=/^Any Stat$/i.test(value)?STAT_NAMES:(value.match(/^(.+?)\s+or\s+(.+)$/i)||[]).slice(1).map(x=>STAT_NAMES.find(n=>n.toLowerCase()===String(x).trim().toLowerCase())).filter(Boolean);if(options.length&&options.includes(choice))result[choice]++;}return result;}
function statFeatureBonuses(){const total=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));const add=(tags,choice,specialOath)=>{const values=statTagBonuses(tags,choice,specialOath);STAT_NAMES.forEach(n=>total[n]+=values[n]);};const classes=catalogFor('classes');const rootIds=new Set(),druid=state.classes.find(entry=>String(entry.name||'').toLowerCase()==='druid'),druidStat=druidStatForOath(druid?.statOath);state.classes.forEach(entry=>{const cls=classes.find(x=>x.name.toLowerCase()===String(entry.name||'').toLowerCase());if(!cls)return;const tree=window.PTU_CATALOG.classFeatureTrees?.[cls.id]||[];const root=tree.map(listFeature).find(f=>f?.name?.toLowerCase()===cls.name.toLowerCase());if(root)rootIds.add(root.id);if(cls.id==='druid'){if(druidStat)add([`+${druidStat}`]);}else add(cls.tags,entry.statChoice||'');});state.features.forEach(entry=>{const item=entry.featureId?listFeature(entry.featureId):catalogFor('features').find(x=>x.name.toLowerCase()===String(entry.name||'').toLowerCase());if(!item)return;if(item.id&&rootIds.has(item.id))return;if(item.classId==='druid'||String(item.className||'').toLowerCase()==='druid'){if(druidStat)add([`+${druidStat}`]);}else add(item.tags,entry.statChoice||'');});return total;}
function allocatedStatValue(name){const baseline=name==='HP'?10:5;const value=Number(state.stats?.[name]);return Number.isFinite(value)?value:baseline;}
function allocatedStatExtra(name){return allocatedStatValue(name)-(name==='HP'?10:5);}
function allocatedStatPoints(){return STAT_NAMES.reduce((sum,name)=>sum+allocatedStatExtra(name),0);}
function effectiveStats(){const bonuses=statFeatureBonuses();return Object.fromEntries(STAT_NAMES.map(n=>[n,allocatedStatValue(n)+bonuses[n]]));}
function statChoiceControl(item,entry,type,index){const options=statTagOptions(item?.tags);if(!options.length)return '';const selected=options.includes(entry?.statChoice)?entry.statChoice:'';return `<label class="stat-feature-choice"><span>STAT BONUS</span><select data-entry="${type}" data-index="${index}" data-key="statChoice" aria-label="Choose the Stat increased by ${esc(item.name)}"><option value="">CHOOSE STAT…</option>${options.map(n=>`<option value="${esc(n)}" ${selected===n?'selected':''}>+1 ${esc(n)}</option>`).join('')}</select></label>`;}
function druidOathControl(item,entry,index){if(item?.id!=='druid')return '';const options=[['Flower Oath','Special Attack'],['Fungal Oath','Special Defense'],['Wood Oath','Attack']];return `<label class="stat-feature-choice druid-oath-choice"><span>DRUID OATH · STAT BONUS</span><select data-entry="classes" data-index="${index}" data-key="statOath" aria-label="Choose Druid Oath and its Stat bonus"><option value="">CHOOSE OATH…</option>${options.map(([oath,stat])=>`<option value="${oath}" ${entry.statOath===oath?'selected':''}>${oath} · +1 ${stat}</option>`).join('')}</select><small>Applies to the Druid Class Feature and every acquired Druid Feature.</small></label>`;}
function statBudget(){const level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let total=10+(level-1);for(const m of milestoneChoices()){if(state.statMilestones?.[m.level]==='stats'){if(m.level===5)total+=2+Math.max(0,Math.floor(Math.min(level,10)/2)-Math.floor(5/2));else{const end={10:20,20:30,30:40,40:50}[m.level];total+=Math.max(0,Math.floor((Math.min(level,end)-m.level)/2));}}}return total}
function progressionSlots(){const level=Math.max(1,Math.floor(Number(state.level)||1));const skillEdges=[2,6,12].filter(n=>n<=level).length;const milestoneEdges=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='edges').length*2;const milestoneFeatures=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='feature').length;return {edges:4+Math.floor(level/2)+skillEdges+milestoneEdges,features:4+Math.floor((level-1)/2)+milestoneFeatures,trainingFeatures:1}}function maxHP(){return state.level*2+effectiveStats().HP*3+10}function effectiveMaxHP(){const injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));return Math.max(0,Math.floor(maxHP()*(1-injuries/10)))}function apMax(){return 5+Math.floor(state.level/5)}function fmt(n){return Number.isInteger(n)?String(n):n.toFixed(1)}
function renderSkills(){
 const icons={Body:'◈',Mind:'✧',Spirit:'✦'};const skillBonuses=skillCheckBonuses().bonuses;
 const skillIcons={'Acrobatics':'🤸','Athletics':'🏃','Combat':'⚔️','Intimidate':'🗯️','Stealth':'🌙','Survival':'🔥','General Education':'📚','Medicine Education':'⚕️','Occult Education':'🔮','Pokémon Education':'◉','Technology Education':'⚙️','Guile':'🎭','Perception':'👁️','Charm':'💠','Command':'📯','Focus':'🧘','Intuition':'✨'};
 const order={Body:['Survival','Athletics','Combat','Intimidate','Stealth','Acrobatics'],Mind:['Pokémon Education','General Education','Medicine Education','Occult Education','Technology Education','Guile','Perception'],Spirit:['Command','Charm','Focus','Intuition']};
 $('skillsGrid').innerHTML=['Body','Mind','Spirit'].map(cat=>`<div class="skill-category"><div class="skill-category-head"><span><span class="category-icon">${icons[cat]}</span>${cat.toUpperCase()}</span></div><div class="skill-category-items">${order[cat].map(name=>{const baseCount=baseSkillIndex(name)+1,effectiveCount=effectiveSkillIndex(name)+1,boosted=effectiveCount>baseCount,effectiveRank=RANKS[effectiveCount-1];const tint={Body:'rgba(224,153,91,.58)',Mind:'rgba(190,166,126,.58)',Spirit:'rgba(184,143,111,.58)'}[cat];const checkBonus=skillBonuses[name]||0;const bonusBadge=checkBonus?`<span class="skill-check-bonus" title="${checkBonus} bonus to Skill Checks from acquired Skill Edges">+${checkBonus}</span>`:'';return `<div class="skill-row ${boosted?'has-edge-boost':''} ${checkBonus?'has-check-bonus':''}" style="--skill-tint:${tint}"><span class="skill-icon" aria-hidden="true">${skillIcons[name]||'✦'}</span><span class="skill-name">${name}${bonusBadge}</span><span class="skill-dice" title="Roll this many d6 for the Skill Check">${effectiveCount}d6</span><span class="skill-rank-readout" aria-label="Effective rank">${esc(effectiveRank)}</span><div class="skill-rank-meter" role="group" aria-label="Set ${esc(name)} base rank; gold compartments represent valid Skill Edge increases">${RANKS.map((rankName,index)=>`<button type="button" class="skill-rank-segment${index<baseCount?' is-filled':''}${index>=baseCount&&index<effectiveCount?' is-edge-boosted':''}" data-skill-rank="${esc(name)}" data-rank-index="${index}" aria-label="Set ${esc(name)} base rank to ${rankName}" aria-pressed="${index===baseCount-1?'true':'false'}" title="${rankName}${index>=baseCount&&index<effectiveCount?' · Granted by Skill Edge':''}"></button>`).join('')}</div></div>`}).join('')}</div></div>`).join('');
 const validation=window.PTUSkillCreationEngine.validate({skills:state.skills,skillNames:SKILLS.map(([name])=>name),level:state.level});const validationNode=$('skillCreationValidation');if(validationNode){validationNode.className=`skill-creation-validation ${validation.valid?'is-valid':'is-invalid'}`;validationNode.innerHTML=validation.applicable?(validation.valid?`<strong>STARTING SKILLS · VALID</strong><span>${esc(validation.summary)} One Adept, one Novice, three Pathetic; all remaining Skills Untrained.</span>`:`<strong>STARTING SKILLS · INVALID</strong>${validation.issues.map(issue=>`<div class="validation-item">${esc(issue)}</div>`).join('')}`):'';}
}
function renderStats(){
 const used=allocatedStatPoints(),budget=statBudget(),growth=budget-10,maxPerStat=5+growth;
 const bonuses=statFeatureBonuses(),effective=effectiveStats();
 const highest=Math.max(1,...STAT_NAMES.map(n=>Number(effective[n])||0));
 $('combatStats').innerHTML=STAT_NAMES.map(n=>{
  const allocated=allocatedStatValue(n),extra=allocatedStatExtra(n),bad=extra<0||extra>maxPerStat;
  const userFill=Math.max(0,allocated/highest*100),featureFill=Math.max(0,bonuses[n]||0)/highest*100;
  const label=n==='Special Attack'?'SP. ATTACK':n==='Special Defense'?'SP. DEFENSE':n.toUpperCase();
  return `<div class="combat-stat ${bad?'invalid':''}" style="--stat-fill:${userFill+featureFill}%"><div class="combat-stat-top"><label>${label}</label><strong${bonuses[n]>0?` title="Stat points: (${allocated} + ${bonuses[n]})"`:''}>${effective[n]}</strong></div><div class="stat-control-row"><div class="stat-track" role="meter" aria-label="${esc(n)} effective value; ${allocated} allocated and ${bonuses[n]} from Features" aria-valuemin="0" aria-valuemax="${highest}" aria-valuenow="${effective[n]}"><span class="stat-user-fill" style="width:${userFill}%"></span><span class="stat-feature-fill" style="left:${userFill}%;width:${featureFill}%"></span></div><div class="stat-stepper"><button type="button" data-stat-step="${n}" data-delta="-1" aria-label="Decrease ${esc(n)}" ${extra<=0?'disabled':''}>−</button><button type="button" data-stat-step="${n}" data-delta="1" aria-label="Increase ${esc(n)}" ${extra>=maxPerStat||used>=budget?'disabled':''}>+</button></div></div></div>`;
 }).join('');
 $('allocatedPoints').textContent=`${used} / ${budget}`;$('allocationMessage').textContent=used===budget?'ALLOCATION COMPLETE':used>budget?'OVER ALLOCATED':`POINTS REMAINING: ${budget-used}`;$('allocationMessage').style.color=used>budget?'var(--red)':'var(--muted)';renderRadar();
 const milestoneHtml=milestoneChoices().map(m=>`<label class="stat-milestone"><span>LEVEL ${m.level} BONUS</span><select data-stat-milestone="${m.level}"><option value="">CHOOSE BONUS…</option>${m.choices.map(v=>`<option value="${v}" ${state.statMilestones?.[m.level]===v?'selected':''}>${v==='stats'?'Additional Stat Points':v==='edges'?'2 Edges':'1 General Feature'}</option>`).join('')}</select></label>`).join('');
 const box=$('statMilestoneControls');if(box)box.innerHTML=milestoneHtml;
 $('statsValidation').innerHTML=(used!==budget?`<div class="validation-item">${used>budget?`${used-budget} point(s) over budget`:`${budget-used} additional points unallocated`}.</div>`:'')+STAT_NAMES.filter(n=>allocatedStatExtra(n)>maxPerStat||allocatedStatExtra(n)<0).map(n=>`<div class="validation-item">${esc(n)}: allocation is outside the current per-stat limit of ${maxPerStat} additional points.</div>`).join('')+milestoneChoices().filter(m=>!state.statMilestones?.[m.level]).map(m=>`<div class="validation-item">Choose the Level ${m.level} Trainer milestone bonus.</div>`).join('');
}
function renderRadar(){
 const names=['HP','ATT','DEF','SP. ATK','SP. DEF','SPD'],keys=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
 const cx=120,cy=108,r=76,angle=i=>-Math.PI/2+i*Math.PI/3,point=(i,scale)=>[cx+Math.cos(angle(i))*r*scale,cy+Math.sin(angle(i))*r*scale];
 const polygon=scale=>names.map((_,i)=>point(i,scale).map(v=>v.toFixed(1)).join(',')).join(' ');
 const effective=effectiveStats();const highest=Math.max(1,...keys.map(k=>Number(effective[k])||0));
 const values=keys.map(k=>Math.max(0,Number(effective[k])||0)/highest);
 const valuePoints=values.map((v,i)=>point(i,v).map(v=>v.toFixed(1)).join(',')).join(' ');
 let svg='<svg viewBox="0 0 240 220" role="img" aria-label="Combat stats radar chart">';
 [1,.75,.5,.25].forEach(scale=>svg+=`<polygon class="radar-grid" points="${polygon(scale)}"/>`);
 names.forEach((n,i)=>{let p=point(i,1),lp=point(i,1.19);svg+=`<line class="radar-axis" x1="${cx}" y1="${cy}" x2="${p[0]}" y2="${p[1]}"/><text class="radar-label" x="${lp[0]}" y="${lp[1]}" text-anchor="middle" dominant-baseline="middle">${n}</text>`});
 svg+=`<polygon class="radar-value" points="${valuePoints}"/>`;
 values.forEach((v,i)=>{let p=point(i,v);svg+=`<circle class="radar-dot" cx="${p[0]}" cy="${p[1]}" r="2.5"/>`});
 svg+='</svg>';$('statRadar').innerHTML=svg;
}
function renderDerived(){
 let s=effectiveStats(), ac=rank('Acrobatics'), ath=rank('Athletics'), com=rank('Combat');
 const physical=Math.min(6,Math.floor(s.Defense/5)),special=Math.min(6,Math.floor(s['Special Defense']/5)),speed=Math.min(6,Math.floor(s.Speed/5));
 const power=4+(ath>=3?1:0)+(com>=4?1:0),high=(ac>=4?1:0)+(ac>=6?1:0),long=fmt(ac/2),over=fmt(3+(ath+ac)/2),swim=fmt((3+(ath+ac)/2)/2),throwing=4+ath;
 $('derivedGrid').innerHTML=`<div class="derived-group"><div class="derived-group-title">EVASION</div><div class="derived-metrics"><div class="derived-metric"><span>Physical</span><b>+${physical}</b></div><div class="derived-metric"><span>Special</span><b>+${special}</b></div><div class="derived-metric"><span>Speed</span><b>+${speed}</b></div></div></div><div class="derived-group"><div class="derived-group-title">MOVEMENT</div><div class="derived-metrics"><div class="derived-metric"><span>Overland</span><b>${over}</b></div><div class="derived-metric"><span>Swim</span><b>${swim}</b></div><div class="derived-metric"><span>High Jump</span><b>${high}m</b></div><div class="derived-metric"><span>Long Jump</span><b>${long}m</b></div></div></div><div class="derived-group derived-range"><div class="derived-group-title">RANGE</div><div class="derived-metrics"><div class="derived-metric"><span>Throwing</span><b>${throwing}m</b></div></div></div>`;
 $('capabilityPower').textContent=String(power);
 state.injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));
 $('injuryState').textContent=`${state.injuries} / 9`;
 const hpMax=effectiveMaxHP(); state.hp=Math.max(0,Math.min(Number.isFinite(+state.hp)?+state.hp:hpMax,hpMax));
 state.ap=Math.max(0,Math.min(Number.isFinite(+state.ap)?+state.ap:apMax(),apMax()));
 $('hpValue').value=String(state.hp);$('hpValue').max=String(hpMax);fitHpInput();
 const baseMax=maxHP(),currentPct=baseMax?state.hp/baseMax*100:0,recoverablePct=baseMax?(hpMax-state.hp)/baseMax*100:0,injuryPct=baseMax?(baseMax-hpMax)/baseMax*100:0;
 $('hpCurrentSegment').style.width=`${currentPct}%`;$('hpRecoverableSegment').style.width=`${recoverablePct}%`;$('hpInjurySegment').style.width=`${injuryPct}%`;
 $('hpBaseLabel').textContent=`BASE ${baseMax}`;$('hpLimitInline').textContent=String(hpMax);$('injuryLimitLabel').textContent=`${state.injuries} Injury/ies · ${Math.max(0,100-state.injuries*10)}% of base maximum available`;
 $('apValue').textContent=`${state.ap} / ${apMax()}`;$('profileAP').textContent=`${state.ap} / ${apMax()}`;$('apBar').style.width=`${apMax()?state.ap/apMax()*100:0}%`;
}
function catalogFor(type){return (window.PTU_CATALOG?.[type]||[])}
function ownedFeature(featureId){
 const meta=listFeature(featureId);if(!meta)return false;
 const featureName=String(meta.name||'').toLowerCase();
 const className=String(meta.className||'').toLowerCase();
 const explicitlyOwned=state.features.some(x=>x.featureId===featureId||(!x.featureId&&String(x.name||'').toLowerCase()===featureName&&(!x.classId||x.classId===meta.classId)&&(!x.className||x.className===meta.className)));
 if(explicitlyOwned)return true;
 // className is intentionally absent from General Features; only a named Class Feature
 // can be implicitly owned by selecting its corresponding Class.
 if(className==='type ace'&&featureName==='type ace')return false;
 return Boolean(className&&featureName===className&&state.classes.some(x=>String(x.name||'').toLowerCase()===className));
}
function classFeatureCount(classId){
 const owned=new Set(state.features.filter(x=>{const f=listFeature(x.featureId)||catalogFor('features').find(y=>y.name.toLowerCase()===String(x.name||'').toLowerCase());return f?.category==='Class Feature'&&(!classId||f.classId===classId)}).map(x=>{const f=listFeature(x.featureId)||catalogFor('features').find(y=>y.name.toLowerCase()===String(x.name||'').toLowerCase());return f?.classId==='type-ace'&&f.tags?.includes('Branch')?`${f.id||x.featureId}:${x.specializationId||x.classInstanceId||x.specializationType||x.classInstanceType||'legacy'}`:(x.featureId||String(x.name||'').toLowerCase());}));
 state.classes.forEach(entry=>{const cls=catalogFor('classes').find(c=>c.name.toLowerCase()===String(entry.name||'').toLowerCase());const root=(window.PTU_CATALOG.classFeatureTrees?.[cls?.id]||[]).map(listFeature).find(f=>f?.name?.toLowerCase()===cls?.name?.toLowerCase());if(root&&(!classId||root.classId===classId)&&cls?.id!=='type-ace')owned.add(root.id);});
 return owned.size;
}
function evaluatePrerequisite(node,context={}){
 return window.PTUPrerequisiteEngine.evaluate(node,{
  hasFeature:ownedFeature,
  featureName:id=>listFeature(id)?.name||id,
  skillRank:name=>SKILLS.some(x=>x[0]===name)?rank(name):null,
  trainerLevel:state.level,
  classFeatureCount,
  featureRank:id=>{const meta=listFeature(id);const entry=state.features.find(x=>x.featureId===id||(!x.featureId&&meta&&String(x.name||'').toLowerCase()===meta.name.toLowerCase()&&(!x.classId||x.classId===meta.classId)&&(!x.className||x.className===meta.className)));return entry?Number(entry.rank||1):null;}
 },context.rank||1);
}
function prereqStatus(itemOrText,context={}){
 if(itemOrText&&typeof itemOrText==='object'){
  const results=[];
  if(itemOrText.prerequisiteLogic)results.push(evaluatePrerequisite(itemOrText.prerequisiteLogic,context));
  if(itemOrText.rankPrerequisites){
   const owned=state.features.find(f=>f.featureId===itemOrText.id||String(f.name||'').toLowerCase()===String(itemOrText.name||'').toLowerCase());
   const targetRank=Math.max(1,Number(context.rank||owned?.rank||1));
   Object.entries(itemOrText.rankPrerequisites).forEach(([key,expression])=>{const match=String(key).match(/(\d+)/);const rankNumber=match?Number(match[1]):null;if(rankNumber&&rankNumber<=targetRank)results.push(prereqStatus(expression,{rank:rankNumber}));});
  }
  if(results.length){const failed=results.filter(result=>!result.ok);if(!failed.length)return {ok:true,unknown:false,missing:[]};return {ok:false,unknown:failed.every(result=>result.unknown),invalid:failed.some(result=>!result.unknown),reason:failed.map(result=>result.reason).filter(Boolean).join('; '),missing:[...new Set(failed.flatMap(result=>result.missing||[]))],review:[...new Set(failed.flatMap(result=>result.review||[]))]};}
 }
 const raw=String(itemOrText?.prerequisites??itemOrText??'').trim();if(!raw||/^none$/i.test(raw))return {ok:true,unknown:false,missing:[]};
 const orBranches=raw.split(/\s*;\s*OR\s*/i);if(orBranches.length>1){const results=orBranches.map(branch=>prereqStatus(branch.trim()));if(results.some(result=>result.ok))return {ok:true,unknown:false,missing:[]};const unresolved=results.some(result=>result.unknown);return {ok:false,unknown:unresolved,invalid:!unresolved,reason:unresolved?'At least one alternative branch needs manual review':'No alternative branch is satisfied',missing:unresolved?[]:[...new Set(results.flatMap(result=>result.missing||[]))],review:unresolved?[...new Set(results.flatMap(result=>[...(result.review||[]),...(result.missing||[])]))]:[]};}
 const missing=[],review=[];let unknown=false,confirmedMissing=false;
 const skillCheck=(skillName,requiredRank)=>{const skill=SKILLS.find(x=>x[0].toLowerCase()===skillName.trim().toLowerCase());if(!skill)return null;return rank(skill[0])>=RANKS.findIndex(x=>x.toLowerCase()===requiredRank.toLowerCase())+1;};
 const namedOwned=(name)=>{
  const feature=catalogFor('features').find(x=>x.name.toLowerCase()===name.toLowerCase());if(feature)return ownedFeature(feature.id);
  const edge=catalogFor('edges').find(x=>x.name.toLowerCase()===name.toLowerCase());if(edge)return state.edges.some(x=>String(x.name||'').toLowerCase()===edge.name.toLowerCase());
  const cls=catalogFor('classes').find(x=>x.name.toLowerCase()===name.toLowerCase());if(cls)return state.classes.some(x=>String(x.name||'').toLowerCase()===cls.name.toLowerCase());
  return null;
 };
 const groupNames=(value)=>value.split(/,|\s+or\s+|\s+and\s+/i).map(x=>x.trim().replace(/^or\s+/i,'').replace(/\.$/,'')).filter(Boolean);
 const knownToken=(value)=>{const token=value.trim().replace(/^or\s+/i,'');if(/^(?:Trainer\s+)?Level\s*\d+$/i.test(token)||/^Elemental Connection\s*\([^)]+\)$/i.test(token))return true;const ranked=token.match(/^(Pathetic|Untrained|Novice|Adept|Expert|Master)\s+(.+)$/i);if(ranked)return skillCheck(ranked[2],ranked[1])!==null||namedOwned(ranked[2])!==null;return SKILLS.some(x=>x[0].toLowerCase()===token.toLowerCase())||namedOwned(token)!==null;};
 const clauses=raw.split(/\s*;\s*/).map(x=>x.trim()).filter(Boolean);
 for(const clause of clauses){
  const education=clause.match(/^an?\s+Education\s+Skill\s+at\s+(Pathetic|Untrained|Novice|Adept|Expert|Master)(?:\s+Rank)?$/i);
  if(education){const names=SKILLS.filter(x=>/Education$/.test(x[0])).map(x=>x[0]);const met=names.filter(name=>skillCheck(name,education[1])===true);if(!met.length)missing.push(`One Education Skill at ${education[1]} Rank`);continue;}
  const rankedGroup=clause.match(/^(?:(one|two|three|four|five|six)\s+of\s+)?(.+?)\s+at\s+(Pathetic|Untrained|Novice|Adept|Expert|Master)(?:\s+Rank)?$/i);
  if(rankedGroup){const required=({one:1,two:2,three:3,four:4,five:5,six:6}[String(rankedGroup[1]||'one').toLowerCase()]||1),names=groupNames(rankedGroup[2]);let met=0,unresolved=[];for(const name of names){const result=skillCheck(name,rankedGroup[3]);if(result===true)met++;else if(result===null)unresolved.push(name);}if(met>=required)continue;if(unresolved.length){unknown=true;review.push(`${required} of ${names.join(', ')} at ${rankedGroup[3]} Rank (manual review: ${unresolved.join(', ')})`);}else {confirmedMissing=true;missing.push(`${required} of ${names.join(', ')} at ${rankedGroup[3]} Rank`);}continue;}
  const choiceGroup=clause.match(/^(one|two|three|four|five|six)\s+of\s+(.+)$/i);
  if(choiceGroup){const required=({one:1,two:2,three:3,four:4,five:5,six:6}[choiceGroup[1].toLowerCase()]||1),names=groupNames(choiceGroup[2]);let met=0,unresolved=[];for(const name of names){const result=namedOwned(name);if(result===true)met++;else if(result===null)unresolved.push(name);}if(met>=required)continue;if(unresolved.length){unknown=true;review.push(`${required} of ${names.join(', ')} (manual review: ${unresolved.join(', ')})`);}else {confirmedMissing=true;missing.push(`${required} of ${names.join(', ')}`);}continue;}
  const parts=clause.split(/,|\s+and\s+/i).map(x=>x.trim()).filter(Boolean);let inheritedRank=null;
  for(let partIndex=0;partIndex<parts.length;partIndex++){
   const part=parts[partIndex].replace(/^or\s+/i,'');
   if(/^(one|two|three|four|five|six)\s+of\s+/i.test(part)){const groupText=[part.replace(/^(one|two|three|four|five|six)\s+of\s+/i,''),...parts.slice(partIndex+1).map(x=>x.replace(/^or\s+/i,''))].join(', ');const group=part.match(/^(one|two|three|four|five|six)\s+of\s+/i),required=({one:1,two:2,three:3,four:4,five:5,six:6}[group[1].toLowerCase()]||1),names=groupNames(groupText);let met=0,unresolved=[];for(const name of names){const result=namedOwned(name);if(result===true)met++;else if(result===null)unresolved.push(name);}if(met<required){if(unresolved.length)unknown=true;else confirmedMissing=true;missing.push(`${required} of ${names.join(', ')}${unresolved.length?' (manual review: '+unresolved.join(', ')+')':''}`);}break;}
   if(/^rank(?:ed)?\s+\d+$/i.test(part)||/^rank\s+\d+\s*:/i.test(part)){unknown=true;review.push(part+' (requires rank-specific review)');continue;}
   const rawAlternatives=part.split(/\s+or\s+/i).map(x=>x.trim());const alternatives=rawAlternatives.length>1&&rawAlternatives.every(knownToken)?rawAlternatives:[part];let altMet=false,altUnknown=false;const unmet=[];
   for(const alternative of alternatives){
    const level=alternative.match(/^(?:Trainer\s+)?Level\s*(\d+)$/i);if(level){if(state.level>=+level[1])altMet=true;else unmet.push(`Trainer Level ${level[1]}`);continue;}
    const m=alternative.match(/^(Pathetic|Untrained|Novice|Adept|Expert|Master)\s+(.+)$/i);
    if(m){inheritedRank=m[1];const result=skillCheck(m[2],m[1]);if(result===true)altMet=true;else if(result===false)unmet.push(`${m[1]} ${m[2]}`);else {const feature=catalogFor('features').find(x=>x.name.toLowerCase()===m[2].toLowerCase());if(feature){if(ownedFeature(feature.id))altMet=true;else unmet.push(`${m[1]} ${feature.name}`);}else altUnknown=true;}continue;}
    const inherited=SKILLS.find(x=>x[0].toLowerCase()===alternative.toLowerCase());if(inherited&&inheritedRank){if(skillCheck(inherited[0],inheritedRank))altMet=true;else unmet.push(`${inheritedRank} ${inherited[0]}`);continue;}
    const elemental=alternative.match(/^Elemental Connection\s*\(([^)]+)\)$/i);
    if(elemental){const connection=state.edges.find(x=>String(x.name||'').toLowerCase()==='elemental connection');if(!connection){unmet.push(`Elemental Connection (${elemental[1]})`);}else{const selected=connection.type||connection.choice||connection.selectedType;if(selected&&String(selected).toLowerCase()===elemental[1].toLowerCase())altMet=true;else altUnknown=true;}continue;}
    const named=namedOwned(alternative);if(named===true){altMet=true;continue;}if(named===false){unmet.push(alternative);continue;}altUnknown=true;
   }
   if(!altMet){const detail=alternatives.length>1?`One of: ${unmet.join(' / ')||alternatives.join(' / ')}`:unmet[0]||part;if(altUnknown){unknown=true;review.push(detail+' (manual review)');}else{confirmedMissing=true;missing.push(detail);}}
   else if(!alternatives.some(x=>/^(?:Pathetic|Untrained|Novice|Adept|Expert|Master)\s+/i.test(x)))inheritedRank=null;
  }
 }
 return missing.length||review.length?{ok:false,unknown:unknown&&!confirmedMissing,invalid:confirmedMissing,reason:unknown&&!confirmedMissing?'Prerequisite needs manual review':`Unmet prerequisite: ${missing.join('; ')}`,missing:[...new Set(missing)],review:[...new Set(review)]}:{ok:true,unknown:false,invalid:false,missing:[],review:[]};
}
function missingPrerequisiteMarkup(check){const items=[...new Set((check?.missing||[]).filter(Boolean))];return items.length?`<div class="prerequisite-missing"><span>MISSING</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
function prerequisiteReviewMarkup(check){const items=[...new Set((check?.review||[]).filter(Boolean))];return items.length?`<div class="prerequisite-review"><span>REVIEW</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
function prerequisiteFeatureRefs(expr){return window.PTUPrerequisiteEngine.collectFeatureRefs(expr);}
function classFeatureGraph(classItem){
 const ids=window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[];
 const all=ids.map(id=>listFeature(id)).filter(Boolean);
 const root=all.find(f=>f.name.toLowerCase()===classItem.name.toLowerCase())||all[0];
 if(!root)return {nodes:[],links:[],error:null};
 const links=[];
 for(const feature of all){
  if(feature.id===root.id)continue;
  if(feature.prerequisiteLogic){
   const refs=prerequisiteFeatureRefs(feature.prerequisiteLogic);
   refs.forEach(ref=>{if(all.some(candidate=>candidate.id===ref.id)&&!links.some(link=>link.from===ref.id&&link.to===feature.id))links.push({from:ref.id,to:feature.id,rank:ref.rank,operator:ref.operator});});
   if(refs.length)continue;
  }
  if(feature.treeParent&&all.some(candidate=>candidate.id===feature.treeParent)){links.push({from:feature.treeParent,to:feature.id});continue;}
  const prereq=String(feature.prerequisites||'');
  const explicit=all.filter(candidate=>candidate.id!==feature.id&&candidate.id!==root.id&&new RegExp(`(^|[^\\w])${candidate.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^\\w]|$)`,'i').test(prereq));
  if(explicit.length)explicit.forEach(parent=>links.push({from:parent.id,to:feature.id}));
  else if(new RegExp(`(^|[^\\w])${classItem.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^\\w]|$)`,'i').test(prereq))links.push({from:root.id,to:feature.id});
 }
 // Structural class-membership links keep branches with skill-only prerequisites attached.
 for(const feature of all){if(feature.id!==root.id&&!links.some(link=>link.to===feature.id))links.push({from:root.id,to:feature.id});}
 const parentMap=new Map(all.map(f=>[f.id,links.filter(x=>x.to===f.id).map(x=>x.from)]));
 const depthMap=new Map(),visiting=new Set();
 function depth(id){
  if(depthMap.has(id))return depthMap.get(id);
  if(visiting.has(id))throw new Error(`Dependency cycle at ${id}`);
  visiting.add(id);
  const parents=parentMap.get(id)||[];
  const value=parents.length?Math.max(...parents.map(depth))+1:(id===root.id?0:1);
  visiting.delete(id);depthMap.set(id,value);return value;
 }
 try{all.forEach(f=>depth(f.id));}catch(error){return {nodes:all,links:[],error:error.message};}
 const nodeW=184,nodeH=156,gapX=44,gapY=18,padX=22,padY=24;
 const columns=new Map();
 all.forEach((f,index)=>{const d=depthMap.get(f.id);if(!columns.has(d))columns.set(d,[]);columns.get(d).push({...f,sourceIndex:index,depth:d});});
 const maxDepth=Math.max(0,...columns.keys());
 const maxRows=Math.max(1,...[...columns.values()].map(col=>col.length));
 const height=padY*2+maxRows*nodeH+(maxRows-1)*gapY;
 const width=padX*2+(maxDepth+1)*nodeW+maxDepth*gapX;
 const positions=new Map(),rankById=new Map();
 // Stable barycentric ordering keeps related branches close while avoiding clipped nodes.
 for(let d=0;d<=maxDepth;d++){
  const items=columns.get(d)||[];
  const sorted=[...items].sort((a,b)=>{
   const bary=f=>{const ps=parentMap.get(f.id)||[];return ps.length?ps.reduce((sum,id)=>sum+(rankById.get(id)??0),0)/ps.length:f.sourceIndex;};
   return bary(a)-bary(b)||a.sourceIndex-b.sourceIndex;
  });
  const total=sorted.length*nodeH+Math.max(0,sorted.length-1)*gapY;
  const startY=(height-total)/2;
  sorted.forEach((f,i)=>{
   const y=startY+i*(nodeH+gapY);
   positions.set(f.id,{x:padX+d*(nodeW+gapX),y,width:nodeW,height:nodeH});
   rankById.set(f.id,i);
  });
 }
 return {nodes:all.map(f=>({...f,...positions.get(f.id),depth:depthMap.get(f.id),unmapped:f.id!==root.id&&!(parentMap.get(f.id)||[]).length})),links,rootId:root.id,width,height,error:null};
}
let selectedClassIndex=0;
const TYPE_ACE_TYPES=['Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'];
function typeAceEntryFor(classIndex){const entry=state.classes[Number(classIndex)];return isTypeAceClass(entry)?entry:null;}
function typeAceCurrentSpecialization(classIndex){return typeAceSpecializationFor(classIndex);}
function typeAceRootOwned(spec){return Boolean(spec?.id&&state.features.some(f=>f.featureId==='type-ace-type-ace'&&(f.specializationId===spec.id||f.classInstanceId===spec.id)));}
function typeAceAcquiredSpecializations(){return typeAceSpecializations().filter(typeAceRootOwned);}
function typeAceHasFeaturesForInstance(spec){return Boolean(spec?.id&&state.features.some(f=>(f.classId==='type-ace'||String(f.className||'').toLowerCase()==='type ace')&&(f.specializationId===spec.id||f.classInstanceId===spec.id)));}
function typeAceFeatureIsShared(feature){const meta=feature?.sharedAcrossSpecializations?feature:(feature?.featureId?listFeature(feature.featureId):catalogFor('features').find(x=>x.name.toLowerCase()===String(feature?.name||'').toLowerCase()));return Boolean(meta?.classId==='type-ace'&&meta.sharedAcrossSpecializations===true);}
function typeAceFeatureIsDuplicate(feature,specializationId){const shared=typeAceFeatureIsShared(feature),repeatAcrossInstances=(feature?.tags||[]).includes('Branch');return state.features.some(x=>(x.featureId===feature?.id||String(x.name||'').toLowerCase()===String(feature?.name||'').toLowerCase())&&(shared||!repeatAcrossInstances||x.specializationId===specializationId||x.classInstanceId===specializationId));}
function typeAceFeatureCount(excludeFeatureId=null){const branches=new Set(state.features.filter(x=>{if(excludeFeatureId&&(x.featureId===excludeFeatureId||String(x.name||'').toLowerCase()==='move sync'))return false;const f=listFeature(x.featureId)||catalogFor('features').find(y=>y.name.toLowerCase()===String(x.name||'').toLowerCase());return f?.classId==='type-ace';}).map(x=>{const f=listFeature(x.featureId)||catalogFor('features').find(y=>y.name.toLowerCase()===String(x.name||'').toLowerCase());return f?.sharedAcrossSpecializations?String(x.featureId||x.name):`${x.featureId||x.name}:${x.specializationId||x.classInstanceId||'legacy'}`;}));return branches.size;}
function typeAceSkillRank(type,required='Novice'){
 const pair=catalogFor('classes').find(x=>x.id==='type-ace')?.typeLinkedSkills?.[type];if(!Array.isArray(pair)||!pair.length)return {ok:false,unknown:true,review:[`Type-Linked Skills for ${type} are not mapped`]};const needed=RANKS.indexOf(required)+1;const met=pair.some(name=>rank(name)>=needed);return met?{ok:true,unknown:false,missing:[],review:[]}:{ok:false,unknown:false,missing:[`${required} in one of ${pair.join(' / ')}`],review:[]};
}
function typeAceEntryStatus(entry,spec){
 const type=spec?.type;if(!TYPE_ACE_TYPES.includes(type))return {ok:false,unknown:true,missing:[],review:['Choose a Chosen Type for this Type Ace specialization']};
 const skill=typeAceSkillRank(type,'Novice');const connection=state.edges.find(x=>String(x.name||'').toLowerCase()==='elemental connection');const selected=connection?.type||connection?.choice||connection?.selectedType;const matchingConnection=!!selected&&String(selected).toLowerCase()===type.toLowerCase();const wrongConnection=!!selected&&!matchingConnection;const review=[matchingConnection?`Elemental Connection matches ${type}; the required one-Pokémon count/type still needs manual review`:`Pokémon count/type for ${type} cannot yet be verified from the current Party roster`];if(skill.unknown)return {ok:false,unknown:true,missing:[],review:[...review,...skill.review]};if(!skill.ok)return {ok:false,unknown:false,missing:skill.missing||[],review};if(wrongConnection)return {ok:false,unknown:true,missing:[],review:[...review,`Elemental Connection is ${selected}, not ${type}; the two-Pokémon entry path still needs manual review`]};return {ok:false,unknown:true,missing:[],review};
}
function typeAceAggregateStatus(){
 // A tab is only a navigation choice. A specialization participates in the
 // Class validation once its own Type Ace Class Feature root is acquired.
 const specs=typeAceAcquiredSpecializations();
 if(!specs.length)return {ok:false,unknown:false,invalid:true,missing:['Acquire the Type Ace Class Feature for at least one specialization'],review:[],reason:'Type Ace requires at least one acquired specialization'};
 const results=specs.map(spec=>({type:spec.type,status:typeAceEntryStatus(null,spec)}));
 const missing=results.flatMap(({type,status})=>(status.missing||[]).map(item=>`${type}: ${item}`));
 const review=results.flatMap(({type,status})=>(status.review||[]).map(item=>`${type}: ${item}`));
 const invalid=results.some(({status})=>!status.ok&&!status.unknown);
 const unknown=results.some(({status})=>!status.ok&&status.unknown);
 return {ok:results.every(({status})=>status.ok),unknown:!invalid&&unknown,invalid,missing:[...new Set(missing)],review:[...new Set(review)],reason:invalid?'One or more Type Ace specializations have unmet requirements':unknown?'One or more Type Ace specializations require manual review':''};
}
function typeAceNodeStatus(node,spec){
 if(node?.sharedAcrossSpecializations){
  if(node.id==='type-ace-move-sync'){
   const count=typeAceFeatureCount(node.id);
   if(count<3)return {ok:false,unknown:false,missing:[`3 Type Ace Features (${count}/3)`],review:[]};
   return {ok:true,unknown:false,missing:[],review:[]};
  }
  return prereqStatus(node);
 }

 const type=spec?.type;if(node.id==='type-ace-type-ace')return typeAceEntryStatus(null,spec);if(!typeAceRootOwned(spec))return {ok:false,unknown:false,missing:['Type Ace Class Feature must be acquired first'],review:[]};if(node.typeAceType&&node.typeAceType!==type)return {ok:false,unknown:false,missing:[`${node.typeAceType} Chosen Type (this specialization is ${type||'not selected'})`],review:[]};if(!type)return {ok:false,unknown:true,missing:[],review:['Choose a Chosen Type for this Type Ace specialization']};const entryStatus=typeAceEntryStatus(null,spec);if(!entryStatus.ok&&!entryStatus.unknown)return entryStatus;let prereq=String(node.prerequisites||'');const moveSyncRequired=/3 Type Ace Features/i.test(prereq);prereq=prereq.replace(new RegExp(`\\b${type}\\s+as\\s+Chosen\\s+Type\\b`,'i'),'');if(!moveSyncRequired)prereq=prereq.replace(new RegExp(`\\b${type}\\s+Type\\s+Ace\\b`,'i'),'').replace(/\bType Ace\b/i,'');prereq=prereq.replace(/^\s*,|,\s*,|,\s*$/g,'').trim();const linked=prereq.match(/Type-Linked Skill at (Novice|Adept|Expert|Master)/i);if(linked){const skill=typeAceSkillRank(type,linked[1]);if(!skill.ok)return skill;prereq=prereq.replace(linked[0],'').replace(/^\s*,|,\s*,|,\s*$/g,'').trim();}if(moveSyncRequired){const count=typeAceFeatureCount();if(count<3)return {ok:false,unknown:false,missing:[`3 Type Ace Features (${count}/3)`],review:[]};prereq=prereq.replace(/,?\s*3 Type Ace Features/i,'').replace(/^\s*,|,\s*,|,\s*$/g,'').trim();}if(node.name==='Type Refresh'&&!state.classSpecializations.some(x=>x.type===type))return {ok:false,unknown:false,missing:['Type Ace specialization'],review:[]};if(!prereq)return {ok:true,unknown:false,missing:[],review:[]};return prereqStatus(prereq);
}
function compactClassTreeGraph(graph){
 const nodes=graph.nodes, nodeIds=new Set(nodes.map(n=>n.id));
 const parentMap=new Map(nodes.map(n=>[n.id,graph.links.filter(link=>link.to===n.id&&nodeIds.has(link.from)).map(link=>link.from)]));
 const depthMap=new Map(),visiting=new Set();
 function depth(id){
  if(depthMap.has(id))return depthMap.get(id);
  if(visiting.has(id))throw new Error(`Dependency cycle at ${id}`);
  visiting.add(id);
  const parents=parentMap.get(id)||[];
  const value=id===graph.rootId?0:parents.length?Math.max(...parents.map(depth))+1:1;
  visiting.delete(id);depthMap.set(id,value);return value;
 }
 try{nodes.forEach(node=>depth(node.id));}catch(error){return {...graph,error:error.message};}
 const nodeW=184,nodeH=156,gapX=44,gapY=18,padX=22,padY=24;
 const columns=new Map();
 nodes.forEach((node,index)=>{const d=depthMap.get(node.id);if(!columns.has(d))columns.set(d,[]);columns.get(d).push({...node,sourceIndex:index});});
 const maxDepth=Math.max(0,...columns.keys()),maxRows=Math.max(1,...[...columns.values()].map(col=>col.length));
 const height=padY*2+maxRows*nodeH+(maxRows-1)*gapY;
 const width=padX*2+(maxDepth+1)*nodeW+maxDepth*gapX;
 const positions=new Map(),rankById=new Map();
 for(let d=0;d<=maxDepth;d++){
  const sorted=[...(columns.get(d)||[])].sort((a,b)=>{
   const bary=node=>{const parents=parentMap.get(node.id)||[];return parents.length?parents.reduce((sum,id)=>sum+(rankById.get(id)??0),0)/parents.length:node.sourceIndex;};
   return bary(a)-bary(b)||a.sourceIndex-b.sourceIndex;
  });
  const total=sorted.length*nodeH+Math.max(0,sorted.length-1)*gapY;
  const startY=(height-total)/2;
  sorted.forEach((node,index)=>{positions.set(node.id,{x:padX+d*(nodeW+gapX),y:startY+index*(nodeH+gapY),width:nodeW,height:nodeH});rankById.set(node.id,index);});
 }
 return {...graph,nodes:nodes.map(node=>({...node,...positions.get(node.id),depth:depthMap.get(node.id),unmapped:node.id!==graph.rootId&&!(parentMap.get(node.id)||[]).length})),width,height};
}
function renderClassTree(classItem,classIndex){
 let graph=classFeatureGraph(classItem);
 const isTypeAce=classItem.id==='type-ace';
 const typeAceEntry=typeAceEntryFor(classIndex);
 const typeAceSpec=isTypeAce?typeAceCurrentSpecialization(classIndex):null;
 const selected=typeAceSpec?.type||TYPE_ACE_TYPES[0];
 let typeTabs='';
 if(isTypeAce){
  const keep=new Set(graph.nodes.filter(n=>!n.typeAceType||n.typeAceType===selected).map(n=>n.id));
  graph={...graph,nodes:graph.nodes.filter(n=>keep.has(n.id)),links:graph.links.filter(l=>keep.has(l.from)&&keep.has(l.to))};
  graph=compactClassTreeGraph(graph);
  typeTabs=`<div class="type-ace-tabs" role="group" aria-label="Choose Chosen Type for this Type Ace acquisition">${TYPE_ACE_TYPES.map(t=>`<button type="button" aria-pressed="${t===selected}" class="type-ace-tab ${t===selected?'is-active':''} ${typeAceRootOwned(typeAceSpecializations().find(spec=>spec.type===t))?'is-acquired':''}" data-type-ace-type="${t}" data-type-ace-class="${classIndex}" data-type-ace-specialization="${typeAceSpecializations().find(x=>x.type===t)?.id||''}"><span class="type-ace-tab-symbol">${({Bug:'✿',Dark:'☾',Dragon:'♜',Electric:'ϟ',Fairy:'✧',Fighting:'拳',Fire:'♨',Flying:'➶',Ghost:'◉',Grass:'❧',Ground:'⌁',Ice:'❄',Normal:'◇',Poison:'☠',Psychic:'◈',Rock:'◆',Steel:'⚙',Water:'≈'})[t]}</span>${t}</button>`).join('')}</div>`;
 }
 if(!graph.nodes.length)return '<div class="tree-empty">No Class Feature tree is available in the catalogue.</div>';
 if(graph.error)return `<div class="tree-error">Class Feature dependency graph could not be rendered: ${esc(graph.error)}</div>`;
 const owned=state.features.filter(f=>{const meta=listFeature(f.featureId)||catalogFor('features').find(x=>x.name.toLowerCase()===String(f.name||'').toLowerCase());const belongs=f.classId===classItem.id||f.className===classItem.name||meta?.className===classItem.name;if(!belongs)return false;if(isTypeAce){if(meta?.sharedAcrossSpecializations)return true;if(f.specializationId&&typeAceSpec?.id)return f.specializationId===typeAceSpec.id; if(f.classInstanceId&&typeAceSpec?.id)return f.classInstanceId===typeAceSpec.id; if(meta?.typeAceType)return meta.typeAceType===selected;}return true;});
 const activeIds=new Set(owned.map(f=>f.featureId).filter(Boolean));
 owned.forEach(f=>{const match=graph.nodes.find(n=>n.name.toLowerCase()===String(f.name||'').toLowerCase());if(match)activeIds.add(match.id)});
 const root=graph.nodes.find(n=>n.id===graph.rootId);if(root&&(!isTypeAce||typeAceRootOwned(typeAceSpec)))activeIds.add(root.id);
 const statuses=new Map(),nodeChecks=new Map();
 graph.nodes.forEach(node=>{const active=activeIds.has(node.id)||(isTypeAce&&node.sharedAcrossSpecializations&&state.features.some(f=>f.featureId===node.id));const levelLocked=requiredLevel(node)>state.level;const check=isTypeAce?typeAceNodeStatus(node,typeAceSpec):prereqStatus(node);if(node.fieldStudy)check.review=[...new Set([...(check.review||[]),`Field of Study: ${node.fieldStudy} must be one of the selected Researcher fields`])];nodeChecks.set(node.id,check);const invalid=levelLocked||(!check.ok&&!check.unknown);statuses.set(node.id,active?(invalid?'active-invalid':(check.unknown||node.fieldStudy)?'active-review':'active'):invalid?'locked':(check.unknown||node.fieldStudy)?'review':'available');});
 const lines=graph.links.map(link=>{const a=graph.nodes.find(n=>n.id===link.from),b=graph.nodes.find(n=>n.id===link.to);if(!a||!b)return '';const x1=a.x+a.width,y1=a.y+a.height/2,x2=b.x,y2=b.y+b.height/2,m=(x1+x2)/2;const active=statuses.get(a.id)==='active'&&statuses.get(b.id)==='active';return `<path class="tree-link ${active?'is-active':''} ${link.operator==='OR'?'is-or':''} ${link.operator==='RANK'?'is-rank':''}" d="M ${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}"><title>${esc(link.operator==='OR'?'Alternative prerequisite (OR)':link.operator==='RANK'?`Rank ${link.rank} prerequisite`:'Class tree connection')}</title></path>`;}).join('');
 const nodes=graph.nodes.map(node=>{
  const status=statuses.get(node.id),isRoot=node.id===graph.rootId,check=nodeChecks.get(node.id)||{ok:true,unknown:false,missing:[]};
  const reason=node.unmapped?'Dependency not explicitly mapped in catalogue':node.prerequisites||'No additional prerequisite';
  const tagText=(node.tags||[]).map(t=>'['+String(t).replace(/[\[\]]/g,'')+']').join(' ');
  const activationBase=String(node.activation||'').replace(/\s+/g,' ').trim();
  const activation=tagText&&!(tagText.split(' ').every(t=>activationBase.includes(t)))?[activationBase,tagText].filter(Boolean).join(' · '):activationBase;
  const rankPrereqText=node.rankPrerequisites?Object.entries(node.rankPrerequisites).map(([rank,req])=>`${rank}: ${req}`).join(' / '):'';
  const hoverDetails=[`PREREQUISITES: ${reason}`,...(check.missing||[]).map(x=>`MISSING: ${x}`),...(check.review||[]).map(x=>`REVIEW: ${x}`),node.summary?`FEATURE: ${node.summary}`:'',node.typeAceType?`TYPE BRANCH: ${node.typeAceType}`:'',node.dataNote?`SOURCE NOTE: ${node.dataNote}`:'',node.specialRules?`ADDITIONAL RULES: ${node.specialRules}`:'',node.fieldStudy?`FIELD OF STUDY: ${node.fieldStudy} (must be one of the two fields chosen with Researcher)`:'' ,rankPrereqText?`RANK PREREQUISITES: ${rankPrereqText}`:'',node.trigger?`TRIGGER: ${node.trigger}`:'',node.target?`TARGET: ${node.target}`:''].filter(Boolean).join(' | ');
  const ownedIndex=state.features.findIndex(f=>{const meta=listFeature(f.featureId)||catalogFor('features').find(x=>x.name.toLowerCase()===String(f.name||'').toLowerCase());const belongs=f.classId===classItem.id||f.className===classItem.name||meta?.className===classItem.name;return (f.featureId===node.id||String(f.name||'').toLowerCase()===node.name.toLowerCase())&&belongs&&(!isTypeAce||node.sharedAcrossSpecializations||(f.specializationId?f.specializationId===typeAceSpec?.id:f.classInstanceId?f.classInstanceId===typeAceSpec?.id:f.classInstanceType===selected));});
  const action=isRoot?'':(status==='active'||status==='active-invalid'||status==='active-review')&&ownedIndex>=0?`<button type="button" class="tree-node-action remove" data-remove-feature="${ownedIndex}" title="Remove ${esc(node.name)}">×</button>`:(status==='available'||status==='review')?`<button type="button" class="tree-node-action add" data-tree-add="${esc(node.id)}" data-tree-class="${classIndex}" title="${status==='review'?'Add with prerequisites requiring manual review':'Add '+esc(node.name)}">＋</button>`:'';
  const statChoiceUi=ownedIndex>=0?statChoiceControl(node,state.features[ownedIndex],'features',ownedIndex):'';
  const summary=String(node.summary||node.description||'').replace(/\s+/g,' ').trim();
  const shortSummary=summary.length>116?summary.slice(0,113).trimEnd()+'…':summary;
  return `<div class="tree-node ${status} ${isRoot?'is-root':''} ${node.unmapped?'is-unmapped':''} ${statChoiceUi?'has-stat-choice':''}" style="left:${node.x}px;top:${node.y}px;width:${node.width}px;height:${node.height}px" title="${esc(hoverDetails)}"><div class="tree-node-top"><span class="tree-node-emblem">${isRoot?'✦':'✧'}</span><strong>${esc(node.name)}</strong><span class="tree-node-state">${status==='active-invalid'?'INVALID':status==='active-review'?'CHECK':status==='review'?'CHECK':isRoot?'CLASS':status==='active'?'ACTIVE':status==='available'?'READY':'LOCKED'}</span></div>${activation?`<span class="tree-node-activation">${esc(activation)}</span>`:''}${status==='active-invalid'?missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(requiredLevel(node)>state.level?[`Trainer Level ${requiredLevel(node)}`]:[])]})+prerequisiteReviewMarkup(check):status==='active-review'?prerequisiteReviewMarkup(check):''}<span class="tree-node-summary">${esc(shortSummary)}</span>${statChoiceUi}${node.typeAceType?`<span class="tree-node-note">TYPE · ${esc(node.typeAceType.toUpperCase())}</span>`:node.fieldStudy?`<span class="tree-node-note">FIELD · ${esc(node.fieldStudy.toUpperCase())}</span>`:node.unmapped?'<span class="tree-node-note">PREREQUISITES NOT MAPPED</span>':''}${action}</div>`;
 }).join('');
 const legend='<div class="tree-legend"><span class="active-key">ACTIVE</span><span class="available-key">AVAILABLE</span><span class="locked-key">LOCKED</span><span class="review-key">CHECK</span><span class="invalid-key">INVALID</span><span class="logic-key">DASHED LINK · OR ALTERNATIVE</span></div>'; 
 const rootAcquired=isTypeAce&&typeAceRootOwned(typeAceSpec);const rootControl=isTypeAce?`<div class="type-ace-root-control"><div><strong>CLASS FEATURE · ${rootAcquired?'ACQUIRED':'NOT ACQUIRED'}</strong><small>${rootAcquired?'This specialization has acquired its Type Ace Class Feature.':'Acquire the root Feature separately from the Class. Prerequisites are displayed on the root node.'}</small></div><button type="button" class="type-ace-root-button ${rootAcquired?'is-acquired':''}" data-type-ace-root="${classIndex}" data-specialization-id="${esc(typeAceSpec?.id||'')}">${rootAcquired?'REMOVE CLASS FEATURE':'＋ ACQUIRE CLASS FEATURE'}</button></div>`:'';
 return `<div class="class-tree-block">${typeTabs}<div class="class-tree-head"><span>${isTypeAce?`TYPE ACE · ${selected?selected.toUpperCase():'CHOOSE A TYPE'}`:'CLASS SPECIALIZATION'}</span><small>${graph.nodes.length} FEATURES</small></div>${rootControl}<div class="class-tree-viewport" data-tree-class-id="${esc(classItem.id)}"><div class="class-tree-canvas" style="width:${graph.width}px;height:${graph.height}px"><svg class="class-tree-links" width="${graph.width}" height="${graph.height}" viewBox="0 0 ${graph.width} ${graph.height}" aria-hidden="true">${lines}</svg>${nodes}</div></div>${legend}</div>`;
}
const CLASS_ICON_MAP={
 'ace trainer':'🎖','capture specialist':'🎯','commander':'⚔','coordinator':'🎭','hobbyist':'🧩','mentor':'🧭','cheerleader':'📣','duelist':'⚔️','enduring soul':'🛡','juggler':'🤹','rider':'🏇','taskmaster':'📋','trickster':'🃏','stat ace':'📈','style expert':'💠','type ace':'🔷',
 'chef':'🍳','chronicler':'📜','fashionista':'👑','researcher':'🔬','survivalist':'🌲','athlete':'🏃','dancer':'💃','hunter':'🏹','martial artist':'🥋','musician':'🎼','provocateur':'🎤','rogue':'🗡','roughneck':'🥊','tumbler':'🤸',
 'aura guardian':'✨','channeler':'🔮','hex maniac':'☠️','ninja':'🥷','oracle':'👁','sage':'📖','telekinetic':'🌀','telepath':'🧠','warper':'🪄','berserker':'🪓','rune master':'ᚱ','arcanist':'⚗️','fortress':'🏰','marksman':'🏹','skirmisher':'💨','swarmlord':'🐝','shade caller':'🌑','herald of pride':'🦚','spark master':'⚡','glamour weaver':'🪡','fire bringer':'🔥','wind runner':'🌬','apparition':'👻','druid':'🍃','earth shaker':'⛰','frost touched':'❄️','prism':'🌈','miasmic':'☣️','stone warrior':'🪨','steelheart':'⚙️','maelstrom':'🌊'
};
function classIcon(item){const key=String(item?.name||'').toLowerCase();return CLASS_ICON_MAP[key]||((String(item?.group||item?.category||'').toLowerCase().includes('intro'))?'✦':'◈');}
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
 const entries=type==='features'?state.features.map((e,i)=>({e,i})).filter(({e})=>{const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());return !item||((item.category||'').toLowerCase()!=='class feature'&&!e.classId);}):state[type].map((e,i)=>({e,i})).filter(({e})=>type!=='edges'||String(e.name||'').trim());
 const skillEdgeCount=type==='edges'?entries.filter(({e})=>{const x=fullList.find(v=>v.name.toLowerCase()===String(e.name||'').toLowerCase());return x?.category==='Skill';}).length:0;
 const edgeEffects=type==='edges'?skillEdgeEffects():{issues:{}};const edgeBonusEffects=type==='edges'?skillCheckBonuses():{issues:{}};
 const renderedCards=entries.map(({e,i})=>{
  const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());
  const check=item?.id==='type-ace'?typeAceAggregateStatus():item?prereqStatus(item):{ok:true,unknown:false};
  const skillEdgeIssue=type==='edges'?(edgeEffects.issues[i]||edgeBonusEffects.issues[i]||''):'';
  const skillEdgeLevelIssue=type==='edges'&&item?.category==='Skill'&&/\bTrainer Level\b/i.test(skillEdgeIssue);
  const levelWarning=item&&requiredLevel(item)>state.level&&!skillEdgeLevelIssue?`<div class="validation-item">Requires Trainer Level ${requiredLevel(item)}; current level is ${state.level}.</div>`:'';
  const warning=item&&!check.ok?`<div class="validation-item prerequisite-alert">${check.unknown?'Prerequisite needs manual review':'Prerequisite not currently met'}: ${esc(check.reason||item.prerequisites||'See catalogue entry')}</div>`:'';
  const featureStatChoiceMissing=type==='features'&&item&&statTagOptions(item.tags).length>0&&!statTagOptions(item.tags).includes(e.statChoice);const featureEntryInvalid=type==='features'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown)||featureStatChoiceMissing);
  const featureEntryReview=type==='features'&&item&&!check.ok&&check.unknown;
  const edgeEntryInvalid=type==='edges'&&item&&(requiredLevel(item)>state.level||!check.ok);
  let content='';
  if(type==='classes'&&item){
   const graph=classFeatureGraph(item);
   const tree=renderClassTree(item,i);
   const classLevelInvalid=requiredLevel(item)>state.level;const druidOathMissing=item.id==='druid'&&!e.statOath;const classStatChoiceMissing=statTagOptions(item.tags).length>0&&!statTagOptions(item.tags).includes(e.statChoice);const classInvalid=classLevelInvalid||druidOathMissing||classStatChoiceMissing||(!check.ok&&!check.unknown);const unmet=classInvalid?'<span class="class-requirement-status unmet">REQUIREMENTS NOT MET</span>':!check.ok?'<span class="class-requirement-status review">MANUAL REVIEW REQUIRED</span>':'<span class="class-requirement-status met">REQUIREMENTS MET</span>';const classMissing=missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(classLevelInvalid?[`Trainer Level ${requiredLevel(item)}`]:[]),...(druidOathMissing?['Choose one Druid Oath']:[]),...(classStatChoiceMissing?['Choose the Stat increased by this Class Feature']:[])]})+prerequisiteReviewMarkup(check); 
   const description=item.description?`<p class="class-card-description">${esc(item.description)}</p>`:'';
   const skills=item.skillsLabel||((item.skills||[]).length?item.skills.join(', '):'');
   const rootMeta=(window.PTU_CATALOG.classFeatureTrees?.[item.id]||[]).map(listFeature).find(f=>f?.name?.toLowerCase()===item.name.toLowerCase());
   const sourceNotes=[item.prerequisiteNotes,rootMeta?.dataNote].filter(Boolean);
   const prereqNote=sourceNotes.length?`<div class="class-source-note"><strong>SOURCE NOTE</strong><span>${sourceNotes.map(esc).join(' ')}</span></div>`:'';
   const skillsLine=skills?`<div class="class-card-skills"><span>ASSOCIATED SKILLS</span><strong>${esc(skills)}</strong></div>`:'';
   const typeSkillMap=item.typeLinkedSkills?`<details class="class-type-skill-map"><summary>TYPE-LINKED SKILLS · ${Object.keys(item.typeLinkedSkills).length} TYPES</summary><div class="class-type-skill-grid">${Object.entries(item.typeLinkedSkills).map(([type,names])=>`<div><strong>${esc(type)}</strong><span>${esc(Array.isArray(names)?names.join(' / '):String(names))}</span></div>`).join('')}</div></details>`:'';
   const coverage=item.featureTreeStatus==='transcribed'?'':`<div class="catalog-coverage-note"><strong>CLASS FEATURE TREE NOT YET TRANSCRIBED</strong><span>Only the base Class Feature is indexed for this Class. Branch Features and their dependencies are not included yet.</span></div>`;
   const acquiredTypes=typeAceAcquiredSpecializations().map(x=>x.type);const chosenTypeControl=item.id==='type-ace'?`<div class="class-card-prereq type-ace-chosen-type"><span>CHOSEN TYPE · SPECIALIZATION${acquiredTypes.length===1?'':'S'}</span><strong>${esc(acquiredTypes.join(' · ')||'NONE ACQUIRED')}</strong><small>Only Types whose Type Ace Class Feature has been acquired are listed here.</small></div>`:'';const classStatChoice=statChoiceControl(item,e,'classes',i);
   content=`<div class="class-card-meta"><span>${esc(item.group||item.category||'SPECIALIZATION')}</span><span>${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')} · P. ${esc(item.classFeaturePage||'—')}</span></div>${description}${skillsLine}${typeSkillMap}${chosenTypeControl}${classStatChoice}${druidOathControl(item,e,i)}<div class="class-card-prereq"><span>ENTRY REQUIREMENTS</span><strong>${esc(item.id==='type-ace'?'Type-specific entry paths are evaluated below.':(item.prerequisites||'None'))}</strong>${unmet}${classMissing}</div>${prereqNote}${levelWarning}${coverage}<div class="class-tree-shell">${tree}</div>`;
  }else if(item){
   const category=String(item.category||item.group||type).toUpperCase();
   const summary=String(item.summary||item.description||'').trim();
   const tags=(item.tags||[]).length?`<small>TAGS · ${item.tags.map(t=>'['+esc(t)+']').join(' ')}</small>`:'';
   if(type==='edges'&&item.category==='Skill'){
    const edgeIcons={'Basic Skills':'🌱','Adept Skills':'⚡','Expert Skills':'🏅','Master Skills':'👑','Skill Stunt':'🎯','Categoric Inclination':'🧭','Skill Enhancement':'✨','Virtuoso':'🎼'};
    const rankEdge=['Basic Skills','Adept Skills','Expert Skills','Master Skills'].includes(item.name);const skillOptions=SKILLS.map(([name])=>`<option value="${esc(name)}" ${e.skillName===name?'selected':''}>${esc(name)}</option>`).join('');
    const categoryOptions=['Body','Mind','Spirit'].map(v=>`<option value="${v}" ${e.skillCategory===v?'selected':''}>${v}</option>`).join('');const bonusSelectors=item.name==='Categoric Inclination'?`<label class="skill-edge-target"><span>SKILL CATEGORY</span><select aria-label="Category receiving the +1 Skill Check bonus" data-entry="edges" data-index="${i}" data-key="skillCategory"><option value="">Choose category…</option>${categoryOptions}</select></label>`:item.name==='Skill Enhancement'?`<div class="skill-edge-target skill-edge-double-target"><label><span>FIRST SKILL · +2</span><select aria-label="First Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameA"><option value="">Choose Skill…</option>${SKILLS.map(([name])=>`<option value="${esc(name)}" ${e.skillNameA===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label><span>SECOND SKILL · +2</span><select aria-label="Second Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameB"><option value="">Choose Skill…</option>${SKILLS.map(([name])=>`<option value="${esc(name)}" ${e.skillNameB===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label></div>`:'';content=`<div class="skill-edge-card-top"><span class="skill-edge-icon" aria-hidden="true">${edgeIcons[item.name]||'✦'}</span><div class="skill-edge-title"><span class="skill-edge-kicker">SKILL EDGE · ${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')}</span><small>${esc(item.activation||'STATIC')} · ${esc(item.prerequisites||'NO PREREQUISITE')}</small></div><span class="skill-edge-check" aria-label="Acquired">✓</span></div><p class="skill-edge-summary">${esc(summary)}</p>${rankEdge?`<label class="skill-edge-target"><span>SKILL</span><select aria-label="Skill increased by this Edge" title="Choose the Skill increased by this Edge" data-entry="edges" data-index="${i}" data-key="skillName"><option value="">Choose a Skill…</option>${skillOptions}</select></label>`:''}${bonusSelectors}<div class="skill-edge-footer"><span>REFERENCE · P. ${esc(item.sourcePage||'—')}</span><span>ACQUIRED</span></div>${warning}${levelWarning}${skillEdgeIssue?`<div class="skill-edge-invalid">${esc(skillEdgeIssue)}</div>`:''}`;
   }else{
    const elementalTypeControl=type==='edges'&&item.name==='Elemental Connection'?`<label class="skill-edge-target"><span>CONNECTED TYPE</span><select data-entry="edges" data-index="${i}" data-key="type" aria-label="Elemental Connection Type"><option value="">Choose a Type…</option>${TYPE_ACE_TYPES.map(t=>`<option value="${t}" ${e.type===t?'selected':''}>${t}</option>`).join('')}</select></label>`:'';
    content=`<div class="entry-detail"><span>${esc(category)} · ${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')} · P. ${esc(item.sourcePage||'—')}</span><p>${esc(summary)}</p>${elementalTypeControl}${item.activation?`<small>ACTIVATION · ${esc(item.activation)}</small>`:''}${item.trigger?`<small>TRIGGER · ${esc(item.trigger)}</small>`:''}${item.target?`<small>TARGET · ${esc(item.target)}</small>`:''}${item.rankPrerequisites?`<small>RANK PREREQUISITES · ${esc(Object.entries(item.rankPrerequisites).map(([rank,req])=>rank+': '+req).join(' / '))}</small>`:''}${item.fieldStudy?`<small>FIELD OF STUDY · ${esc(item.fieldStudy)}</small>`:''}${item.choiceOptions?`<small>OPTIONS · ${esc(item.choiceOptions.map(x=>x.name+' ('+x.terrain+')').join(', '))}</small>`:''}${tags}${type==='features'?statChoiceControl(item,e,'features',i):''}<small>PREREQUISITES · ${esc(item.prerequisites||'See source entry')}</small></div>${warning}${levelWarning}`;
   }
  }
  const header=type==='classes'?`<div class="class-entry-header"><span class="class-header-emblem" aria-hidden="true">${classIcon(item)}</span><div class="class-header-copy"><span class="class-header-index">${String(i+1).padStart(2,'0')}</span><small>ACTIVE CLASS ${String(i+1).padStart(2,'0')} · ${esc(item?.group||item?.category||'SPECIALIZATION')}</small>${item?`<strong class="entry-name">${esc(item.name)}${item.id==='type-ace'&&typeAceAcquiredSpecializations().length?` · ${esc(typeAceAcquiredSpecializations().map(x=>x.type).join(', '))}`:''}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="classes" data-index="${i}" data-key="name" placeholder="Choose a Class…" value="${esc(e.name)}">`}</div><button class="entry-remove" data-remove="classes" data-index="${i}" aria-label="Remove Class">×</button></div>`:type==='edges'?`<div class="entry-row edge-entry-row">${item?`<strong class="entry-name">${esc(item.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove Edge">×</button></div>`:`<div class="entry-row">${item?`<strong class="entry-name">${esc(item.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}${type==='features'?'':`<label class="entry-level"><span>LVL</span><input data-entry="${type}" data-index="${i}" data-key="level" type="number" min="1" title="Level acquired" value="${e.level||1}"></label>`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove ${labels[type][0]}">×</button></div>`;
  const classEntryInvalid=type==='classes'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown));const classEntryReview=type==='classes'&&item&&!check.ok&&check.unknown;
  return {category:(type==='edges'||type==='features')?(item?.category||(type==='features'?'Other':'')):'',edgeName:item?.name||'',skillName:e.skillName||'',rankTier:type==='edges'?['Basic Skills','Adept Skills','Expert Skills','Master Skills'].indexOf(item?.name):-1,html:`<article class="entry-card ${type}-entry-card ${type==='classes'?'class-entry-card':''} ${type==='edges'&&item?.category==='Skill'?'skill-edge-entry':''} ${skillEdgeIssue?'is-invalid':''} ${warning&&!check.unknown?'has-warning':''} ${classEntryInvalid||featureEntryInvalid||edgeEntryInvalid?'is-invalid':''} ${classEntryReview||featureEntryReview?'needs-review':''}">${header}${content}</article>`};
 });
 if(type==='edges'){
  const categoryMeta={Skill:{icon:'✦',subtitle:'TRAINER SKILLS & PROFICIENCY',tone:'skill'},Crafting:{icon:'⚒',subtitle:'CRAFTING & FIELD EXPERTISE',tone:'craft'},'Pokémon Training':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT',tone:'pokemon'},Combat:{icon:'⚔',subtitle:'BATTLE & TACTICAL SPECIALIZATION',tone:'combat'},Other:{icon:'◇',subtitle:'GENERAL TRAINER OPTIONS',tone:'other'}};
  const categories=['Crafting','Pokémon Training','Combat','Other','Skill'];
  const skillCards=renderedCards.filter(card=>card.category==='Skill');
  const rankCards=skillCards.filter(card=>card.rankTier>=0);
  const otherSkillCards=skillCards.filter(card=>card.rankTier<0);
  const grouped=new Map();rankCards.forEach(card=>{const key=card.skillName||'UNASSIGNED SKILL';if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(card);});
  const skillGroups=[...grouped.entries()].map(([skill,cards])=>`<section class="skill-edge-chain"><header><span class="skill-edge-chain-icon">↗</span><strong>${esc(skill.toUpperCase())}</strong><small>${cards.filter(c=>!c.html.includes('skill-edge-invalid')).length} PROGRESSION EDGE${cards.length===1?'':'S'}</small></header><div class="skill-edge-chain-track">${cards.sort((a,b)=>a.rankTier-b.rankTier).map((card,index)=>`<div class="skill-edge-chain-step"><span class="skill-edge-chain-stepno">${index+1}</span>${card.html}</div>`).join('')}</div></section>`).join('');
  const renderCategory=(category)=>{const meta=categoryMeta[category],cards=renderedCards.filter(card=>card.category===category);let body='';if(category==='Skill'){body=`${skillGroups?`<div class="skill-edge-chain-list">${skillGroups}</div>`:''}${otherSkillCards.length?`<div class="skill-edge-other"><div class="skill-edge-subhead">OTHER SKILL EDGES</div><div class="edge-category-cards">${otherSkillCards.map(c=>c.html).join('')}</div></div>`:''}`;}else body=cards.map(card=>card.html).join('');return `<section class="edge-category-panel edge-category-${meta.tone}"><header class="edge-category-head"><span class="edge-category-emblem">${meta.icon}</span><div class="edge-category-heading"><strong>${esc(category.toUpperCase())} EDGES</strong><small>${meta.subtitle}</small></div><span class="edge-category-count">${cards.length} ACQUIRED</span></header><div class="edge-category-cards">${body||`<div class="edge-category-empty"><span>${meta.icon}</span><div><strong>NO ${category.toUpperCase()} EDGES</strong></div></div>`}</div></section>`;};
  const selector=`<div class="edge-add-control"><label for="edgeToAdd">EDGE NAME</label><input id="edgeToAdd" list="edgeCatalogOptions" autocomplete="off" placeholder="Type an Edge name…"><datalist id="edgeCatalogOptions">${fullList.map(item=>`<option value="${esc(item.name)}"></option>`).join('')}</datalist><button type="button" class="add-btn" data-edge-add>＋ ADD EDGE</button></div>`;
  $(type+'List').innerHTML=categories.map(renderCategory).join('');
  const addControl=$('edgesAddControl');if(addControl)addControl.innerHTML=selector;
 }else if(type==='classes'){
  const validEntries=entries;
  if(!validEntries.length)selectedClassIndex=0;
  else if(!validEntries.some(({i})=>i===selectedClassIndex))selectedClassIndex=validEntries[0].i;
  const tabs=validEntries.map(({e,i})=>{
   const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());
   const check=item?.id==='type-ace'?typeAceAggregateStatus():item?prereqStatus(item):{ok:true,unknown:false};
   const invalid=item&&(requiredLevel(item)>state.level||(item.id==='druid'&&!e.statOath)||(statTagOptions(item.tags).length&&!statTagOptions(item.tags).includes(e.statChoice))||(!check.ok&&!check.unknown));
   const review=item&&!check.ok&&check.unknown;
   return `<div class="class-tab-item"><button type="button" role="tab" id="class-tab-${i}" aria-controls="classesList" aria-selected="${i===selectedClassIndex}" class="class-select-tab ${i===selectedClassIndex?'is-active':''} ${invalid?'is-invalid':''} ${review?'needs-review':''}" data-class-tab="${i}"><span class="class-tab-emblem">${classIcon(item)}</span><span class="class-tab-copy"><strong>${esc(item?.name||'NEW CLASS')}${item?.id==='type-ace'&&typeAceAcquiredSpecializations().length?` · ${esc(typeAceAcquiredSpecializations().map(x=>x.type).join(' / '))}`:''}</strong><small>${item?.id==='type-ace'?`CLASS ${String(i+1).padStart(2,'0')} · ${typeAceAcquiredSpecializations().length} SPECIALIZATION${typeAceAcquiredSpecializations().length===1?'':'S'} ACQUIRED`:item?`CLASS ${String(i+1).padStart(2,'0')}`:'SELECT SPECIALIZATION'}</small></span><span class="class-tab-status" aria-hidden="true">${invalid?'!':review?'?':item?'●':'＋'}</span></button><button type="button" class="class-tab-remove" data-remove="classes" data-index="${i}" aria-label="Remove ${esc(item?.name||'Class slot')}" title="Remove Class">×</button></div>`;
  }).join('');
  const tabsHost=$('classTabs');if(tabsHost)tabsHost.innerHTML=`<div class="class-tabs-track" role="tablist" aria-label="Selected Classes">${tabs}<button type="button" class="class-add-tab" data-add="classes"><span>＋</span><strong>ADD CLASS</strong></button></div>`;
  const activeCard=renderedCards.find((card,index)=>entries[index]?.i===selectedClassIndex);
  $(type+'List').innerHTML=activeCard?activeCard.html:'<div class="class-tabs-empty"><span>＋</span><strong>NO CLASS SELECTED</strong><small>Add a Class to begin building this Trainer specialization.</small></div>';
 }else if(type==='features'){
  const categoryMeta={
   'Pokémon Raising and Battling':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT',tone:'pokemon'},
   Training:{icon:'✦',subtitle:'DUAL-USE · TRAINING / ORDERS',tone:'training'},
   Orders:{icon:'⚔',subtitle:'COMMANDS & BATTLEFIELD TACTICS',tone:'orders'},
   Combat:{icon:'◆',subtitle:'TRAINER COMBAT OPTIONS',tone:'combat'},
   Other:{icon:'◇',subtitle:'GENERAL UTILITY & SUPPORT',tone:'other'}
  };
  const categories=['Pokémon Raising and Battling','Training','Orders','Combat','Other'];
  const populated=categories.map(category=>({category,cards:renderedCards.filter(card=>card.category===category)})).filter(group=>group.cards.length);
  const renderCategory=({category,cards})=>{const meta=categoryMeta[category],count=cards.length;return `<section class="feature-category-panel feature-category-${meta.tone}"><header class="feature-category-head"><span class="feature-category-emblem">${meta.icon}</span><div class="feature-category-heading"><strong>${esc(category.toUpperCase())}</strong><small>${meta.subtitle}</small></div><span class="feature-category-count">${count} ${count===1?'FEATURE':'FEATURES'}</span></header><div class="feature-category-cards">${cards.map(card=>card.html).join('')}</div></section>`;};
  $(type+'List').innerHTML=populated.length?populated.map(renderCategory).join(''):'<div class="feature-category-empty feature-category-empty-all"><span>＋</span><strong>NO GENERAL FEATURES SELECTED</strong><small>Search the catalogue above to add a Feature.</small></div>';
  const addControl=$('featuresAddControl');if(addControl)addControl.innerHTML=`<div class="feature-add-control"><label for="featureToAdd">GENERAL FEATURE</label><input id="featureToAdd" list="featureCatalogOptions" autocomplete="off" placeholder="Search a General Feature or Order…"><datalist id="featureCatalogOptions">${list.map(item=>`<option value="${esc(item.name)}"></option>`).join('')}</datalist><button type="button" class="add-btn" data-feature-add>＋ ADD FEATURE</button></div>`;
 }else{$(type+'List').innerHTML=renderedCards.map(card=>card.html).join('');}
 renderValidation(type); if(type==='classes'){renderValidation('features');renderProfile();} if(type==='edges'||type==='features')renderProgressionCounts();
 restoreRenderScroll(scrollSnapshot);
}
function renderProgressionCounts(){const p=progressionSlots();const edgeLabel=$('edgeSlotCount');const featureLabel=$('featureSlotCount');if(edgeLabel)edgeLabel.textContent=`${p.edges} AVAILABLE`;if(featureLabel)featureLabel.textContent=`${p.features} + ${p.trainingFeatures} TRAINING`; }
function refreshPrerequisiteViews(){['classes','edges','features'].forEach(renderEntries);renderProgressionCounts();renderProfile();renderStats();renderDerived();}
function listFeature(id){return catalogFor('features').find(x=>x.id===id)}
function renderValidation(type){
 let box=$(type+'List'),issues=[];
 if(type==='edges'){const count=state.edges.filter(e=>String(e.name||'').trim()).length;const allowed=progressionSlots().edges;if(count!==allowed)issues.push(`Trainer Level ${state.level} grants ${allowed} Edge slots; ${count} currently entered (${count<allowed?`${allowed-count} missing`:`${count-allowed} over the limit`}).`)}
 if(type==='classes'){state.classes.forEach(e=>{const cls=catalogFor('classes').find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());if(cls?.id==='druid'&&!e.statOath)issues.push('Druid requires one Oath choice (Flower, Fungal, or Wood).');if(cls&&statTagOptions(cls.tags).length&&!statTagOptions(cls.tags).includes(e.statChoice))issues.push(`${cls.name}: choose the Stat granted by its Class Feature.`);});const duplicates=typeAceSpecializations().map(x=>x.type).filter((t,i,a)=>a.indexOf(t)!==i);if(duplicates.length)issues.push(`Only one Type Ace specialization per Chosen Type is allowed: ${[...new Set(duplicates)].join(', ')}.`);if(state.classes.filter(e=>String(e.name||'').trim()).length>4)issues.push('A Trainer may have no more than four Class acquisitions.') }
 if(type==='edges'){const elemental=state.edges.find(e=>String(e.name||'').toLowerCase()==='elemental connection');const mystic=state.edges.some(e=>String(e.name||'').toLowerCase()==='mystic senses');if(elemental&&!elemental.type)issues.push('Elemental Connection requires a selected Type.');if(elemental&&mystic)issues.push('Elemental Connection and Mystic Senses are mutually exclusive.')}
 if(type==='features'){
  const selected=state.features.filter(e=>String(e.name||'').trim());
  const catalogue=catalogFor('features');
  // Class Features and General Features share the four standard Feature slots.
  const unique=new Map();
  selected.forEach(e=>{
   const meta=catalogue.find(c=>c.id===e.featureId||c.name.toLowerCase()===String(e.name||'').toLowerCase());
   if(meta&&statTagOptions(meta.tags).length&&!statTagOptions(meta.tags).includes(e.statChoice))issues.push(`${meta.name}: choose the Stat granted by this Feature.`);
   const key=meta?.classId==='type-ace'&&(meta.tags||[]).includes('Branch')?`${meta.id}:${e.specializationId||e.classInstanceId||e.specializationType||e.classInstanceType||'legacy'}`:String(e.featureId||meta?.id||`${String(e.name).trim().toLowerCase()}|${e.classId||e.className||''}`);
   if(!unique.has(key))unique.set(key,{entry:e,meta});
  });
  // Selecting a Class automatically grants its eponymous Class Feature, except Type Ace: its root is acquired explicitly per specialization.
  state.classes.filter(e=>String(e.name||'').trim()).forEach(e=>{const cls=catalogFor('classes').find(c=>c.name.toLowerCase()===String(e.name).toLowerCase());if(cls?.id==='type-ace')return;const tree=window.PTU_CATALOG.classFeatureTrees?.[cls.id]||[];const signature=tree.map(id=>listFeature(id)).find(f=>f?.name?.toLowerCase()===cls.name.toLowerCase());if(signature&&!unique.has(signature.id))unique.set(signature.id,{entry:{name:signature.name,featureId:signature.id,classId:cls.id,className:cls.name},meta:signature});});
  const all=[...unique.values()];
  const training=all.filter(({meta})=>String(meta?.category||'').toLowerCase()==='training').length;
  const regular=all.length-training;
  const allowed=progressionSlots();
  if(regular!==allowed.features)issues.push(`Trainer Level ${state.level} grants ${allowed.features} regular Feature slots (General and/or Class Features); ${regular} currently entered (${regular<allowed.features?`${allowed.features-regular} missing`:`${regular-allowed.features} over the limit`}).`);
  if(training!==allowed.trainingFeatures)issues.push(`Character creation grants ${allowed.trainingFeatures} Training Feature; ${training} currently entered (${training<allowed.trainingFeatures?`${allowed.trainingFeatures-training} missing`:`${training-allowed.trainingFeatures} over the limit`}).`);
 }
 let el=(type==='features'||type==='edges')?$(type+'Validation'):box.parentElement.querySelector('.group-validation');
 if(!el){el=document.createElement('div');el.className='group-validation validation';box.after(el)}
 el.innerHTML=issues.map(x=>`<div class="validation-item">${esc(x)}</div>`).join('');
 el.setAttribute('aria-live','polite');
}

function renderProfile(){
 $('name').value=state.name||'';
 const classNames=state.classes.map(x=>{const name=String(x.name||'').trim();return isTypeAceClass(x)&&typeAceAcquiredSpecializations().length?`${name} · ${typeAceAcquiredSpecializations().map(spec=>spec.type).join(', ')}`:name;}).filter(Boolean);
 $('classSubtitle').textContent=classNames.length?classNames.join(' / ').toUpperCase():'UNASSIGNED TRAINER';

 if(state.avatarData){$('avatarPreview').innerHTML=`<img src="${state.avatarData}" alt="Trainer portrait">`}else{$('avatarPreview').innerHTML='<div class="avatar-symbol">＋</div><span>SET TRAINER PORTRAIT</span>'}
 $('profileMoney').textContent='$'+Number(state.money??5000).toLocaleString('en-US');
 const summary=(items,empty)=>items.length?items.map(x=>{const meta=listFeature(x.featureId)||catalogFor('features').find(f=>f.name.toLowerCase()===String(x.name||'').toLowerCase());const specializationId=x.specializationId||x.classInstanceId;const specializationType=meta?.classId==='type-ace'&&!meta.sharedAcrossSpecializations?(x.specializationType||x.classInstanceType||state.classSpecializations.find(spec=>spec.id===specializationId)?.type):null;const label=`${String(x.name||'').trim()}${specializationType?` · ${specializationType}`:''}`;return `<span class="summary-tag">${esc(label)}</span>`;}).join(''):`<span class="summary-empty">${empty}</span>`;
 // Ordinary Class roots are granted automatically when a Class is selected. They are
 // intentionally not duplicated in state.features, so synthesize their HUD tags here.
 // Type Ace is excluded: its root Feature is a separate, explicit acquisition per Type.
 const hudFeatures=state.features.filter(x=>String(x.name||'').trim()).slice();
 state.classes.forEach(entry=>{
  const cls=catalogFor('classes').find(item=>item.name.toLowerCase()===String(entry.name||'').trim().toLowerCase());
  if(!cls||cls.id==='type-ace')return;
  const root=(window.PTU_CATALOG.classFeatureTrees?.[cls.id]||[]).map(listFeature).find(feature=>feature?.name?.toLowerCase()===cls.name.toLowerCase());
  if(!root)return;
  if(!hudFeatures.some(feature=>feature.featureId===root.id||String(feature.name||'').toLowerCase()===root.name.toLowerCase()))hudFeatures.push({name:root.name,featureId:root.id});
 });
 $('hudFeatures').innerHTML=summary(hudFeatures,'NO FEATURES SELECTED');
 $('hudEdges').innerHTML=summary(state.edges.filter(x=>String(x.name||'').trim()),'NO EDGES SELECTED');
}
function render(){ $('levelDisplay').textContent=String(state.level).padStart(2,'0');renderProgressionCounts();$('experience').value=state.experience||0;$('experienceDisplay').textContent=`${state.experience||0} / 10 XP`;$('xpFill').style.width=`${Math.max(0,Math.min(10,Number(state.experience)||0))*10}%`;renderSkills();renderStats();renderDerived();['classes','edges','features'].forEach(t=>renderEntries(t));$('money').value=state.money??5000;renderProfile();} 
function save(){const fields=['name','background','inventory','movesAbilities','trainerId','region','sex','age','height','weight'];fields.forEach(k=>{if($(k))state[k]=$(k).value});state.experience=+$('experience').value;state.money=+$('money').value;renderProfile();localStorage.setItem('ptu-trainer-sheet-v1',JSON.stringify(state))}
function load(){try{const x=JSON.parse(localStorage.getItem('ptu-trainer-sheet-v1'));if(x){Object.assign(state,x);}}catch{};normalizeTypeAceInstances();normalizeTrainerProgression();['name','background','inventory','movesAbilities','trainerId','region','sex','age','height','weight'].forEach(k=>{if($(k))$(k).value=state[k]??''});render()}
document.addEventListener('change',e=>{let t=e.target;if(t.id==='hpValue'){renderDerived();save()}if(t.dataset.statMilestone){state.statMilestones=state.statMilestones||{};state.statMilestones[t.dataset.statMilestone]=t.value;renderStats();renderProgressionCounts();['classes','edges','features'].forEach(renderEntries);save()}if(t.dataset.skill){state.skills[t.dataset.skill]=t.value;renderSkills();renderDerived();refreshPrerequisiteViews();save()}if(t.dataset.stat){let n=t.dataset.stat,base=n==='HP'?10:5,extra=+t.value;state.stats[n]=base+extra;renderStats();renderDerived()}if(t.dataset.entry){const collection=state[t.dataset.entry],entry=collection[+t.dataset.index];if(t.dataset.key==='name'&&String(entry?.name||'').trim())return;entry[t.dataset.key]=t.dataset.key==='level'?Math.max(1,+t.value):t.value;if(t.dataset.entry==='classes'&&String(entry.name||'').toLowerCase()==='type ace'){const spec={id:typeAceSpecializationId(TYPE_ACE_TYPES[0]),classId:'type-ace',type:TYPE_ACE_TYPES[0]};if(!state.classSpecializations.some(x=>x.type===spec.type))state.classSpecializations.push(spec);entry.selectedSpecializationId=spec.id;}if(t.dataset.key==='statChoice'||t.dataset.key==='statOath'){renderStats();renderDerived();refreshPrerequisiteViews()}else if(t.dataset.key==='name'&&t.dataset.entry==='features')refreshPrerequisiteViews();else if(t.dataset.key==='name'&&(t.dataset.entry==='classes'||t.dataset.entry==='edges')){refreshPrerequisiteViews();if(t.dataset.entry==='edges'){renderSkills();renderDerived()}}else if(t.dataset.entry==='edges'&&['skillName','skillCategory','skillNameA','skillNameB','type'].includes(t.dataset.key)){refreshPrerequisiteViews();renderSkills();renderDerived()}else if(t.dataset.key==='name')renderEntries(t.dataset.entry)}save()});
document.addEventListener('input',e=>{if(e.target.id==='hpValue'){fitHpInput();const n=Number(e.target.value);if(Number.isFinite(n)){state.hp=Math.max(0,Math.min(effectiveMaxHP(),Math.floor(n)));const base=maxHP(),limit=effectiveMaxHP();$('hpCurrentSegment').style.width=`${base?state.hp/base*100:0}%`;$('hpRecoverableSegment').style.width=`${base?(limit-state.hp)/base*100:0}%`;save();}}if(e.target.id==='money'||['name','background','inventory','movesAbilities','trainerId','region','sex','age','height','weight'].includes(e.target.id)){save()}});
document.addEventListener('change',e=>{let t=e.target;if(t.dataset.treeClass!==undefined&&t.value){let classEntry=state.classes[+t.dataset.treeClass],classItem=catalogFor('classes').find(x=>x.name.toLowerCase()===String(classEntry?.name||'').toLowerCase()),feature=listFeature(t.value);if(feature&&!state.features.some(x=>String(x.name||'').toLowerCase()===feature.name.toLowerCase())){const check=prereqStatus(feature);if(requiredLevel(feature)>state.level||!check.ok){alert(check.unknown?'Prerequisite requires manual review; this Feature cannot be added until its requirements are structured.':(check.reason||'Prerequisites are not met.'));t.value='';return;}state.features.push({name:feature.name,featureId:feature.id,classId:classItem?.id||'',className:classItem?.name||'',level:state.level});refreshPrerequisiteViews();save()}t.value='';}});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.skillRank){const skill=b.dataset.skillRank,index=Number(b.dataset.rankIndex);if(!SKILLS.some(([name])=>name===skill)||!Number.isInteger(index)||index<0||index>=RANKS.length)return;state.skills[skill]=RANKS[index];renderSkills();renderDerived();refreshPrerequisiteViews();save();return;}if(b.dataset.classTab!==undefined){selectedClassIndex=Number(b.dataset.classTab);renderEntries('classes');return;}if(b.dataset.typeAceRoot!==undefined){const classIndex=Number(b.dataset.typeAceRoot),entry=typeAceEntryFor(classIndex),spec=typeAceCurrentSpecialization(classIndex),root=listFeature('type-ace-type-ace');if(entry&&spec&&root){const ownedIndex=state.features.findIndex(f=>f.featureId===root.id&&(f.specializationId===spec.id||f.classInstanceId===spec.id));if(ownedIndex>=0)state.features.splice(ownedIndex,1);else state.features.push({name:root.name,featureId:root.id,classId:'type-ace',className:'Type Ace',specializationId:spec.id,specializationType:spec.type,classInstanceId:spec.id,classInstanceType:spec.type,level:state.level});refreshPrerequisiteViews();save();}return;}if(b.dataset.typeAceType){const classIndex=Number(b.dataset.typeAceClass),entry=typeAceEntryFor(classIndex),targetType=b.dataset.typeAceType;if(entry&&TYPE_ACE_TYPES.includes(targetType)){let spec=typeAceSpecializations().find(x=>x.type===targetType);if(!spec){spec={id:typeAceSpecializationId(targetType),classId:'type-ace',type:targetType};state.classSpecializations.push(spec);}entry.selectedSpecializationId=spec.id;state.selectedTypeAceSpecializationId=spec.id;selectedClassIndex=classIndex;refreshPrerequisiteViews();save();}return;}if(b.dataset.treeAdd){const classIndex=Number(b.dataset.treeClass),classEntry=state.classes[classIndex],classItem=catalogFor('classes').find(x=>x.name.toLowerCase()===String(classEntry?.name||'').toLowerCase()),feature=listFeature(b.dataset.treeAdd);if(classItem&&feature){const typeAceEntry=classItem.id==='type-ace'?typeAceEntryFor(classIndex):null;const spec=typeAceEntry?typeAceCurrentSpecialization(classIndex):null;const specializationId=spec?.id||null;const specializationType=spec?.type||null;const duplicate=classItem.id==='type-ace'?typeAceFeatureIsDuplicate(feature,specializationId):state.features.some(x=>x.featureId===feature.id||String(x.name||'').toLowerCase()===feature.name.toLowerCase());const status=classItem.id==='type-ace'?typeAceNodeStatus(feature,spec):prereqStatus(feature);if(!duplicate&&requiredLevel(feature)<=state.level&&(status.ok||status.unknown)){state.features.push({name:feature.name,featureId:feature.id,classId:classItem.id,className:classItem.name,...(spec&&!typeAceFeatureIsShared(feature)?{specializationId,specializationType,classInstanceId:specializationId,classInstanceType:specializationType}:{}),level:state.level});refreshPrerequisiteViews();save();}}return;}if(b.dataset.statStep){const n=b.dataset.statStep,base=n==='HP'?10:5,delta=Number(b.dataset.delta)||0,used=allocatedStatPoints(),extra=allocatedStatExtra(n),budget=statBudget(),maxPerStat=5+budget-10;if(delta>0&& (extra>=maxPerStat||used>=budget))return;if(delta<0&&extra<=0)return;state.stats[n]=base+extra+delta;renderStats();renderDerived();save()}if(b.dataset.xpStep){const delta=Number(b.dataset.xpStep);let xp=Math.max(0,Math.min(9,Number(state.experience)||0));if(delta>0){if(xp===9){if(state.level<50){state.level++;xp=0}else xp=9}else xp++}else{if(xp===0){if(state.level>1){state.level--;xp=9}else xp=0}else xp--}state.experience=xp;render();renderDerived();refreshPrerequisiteViews();save()}if(b.dataset.featureAdd!==undefined){const field=$('featureToAdd'),value=String(field?.value||'').trim();const item=catalogFor('features').find(x=>(x.category||'').toLowerCase()!=='class feature'&&x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(state.features.some(entry=>String(entry.featureId||'').toLowerCase()===item.id.toLowerCase()||String(entry.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.features.push({name:item.name,featureId:item.id,level:state.level});refreshPrerequisiteViews();save();return;}if(b.dataset.edgeAdd!==undefined){const field=$('edgeToAdd'),value=String(field?.value||'').trim();const item=catalogFor('edges').find(x=>x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(item.name==='Elemental Connection'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='mystic senses')){alert('Elemental Connection is mutually exclusive with Mystic Senses.');field?.focus();return;}if(item.name==='Mystic Senses'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='elemental connection')){alert('Mystic Senses is mutually exclusive with Elemental Connection.');field?.focus();return;}const rankSkillEdge=['Basic Skills','Adept Skills','Expert Skills','Master Skills'].includes(item.name);if(!rankSkillEdge&&state.edges.some(edge=>String(edge.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.edges.push({name:item.name});refreshPrerequisiteViews();save();return;}if(b.dataset.add){if(b.dataset.add==='classes'&&state.classes.length>=4){alert('A Trainer has four Class slots. Remove a Class acquisition before adding another.');return;}state[b.dataset.add].push(b.dataset.add==='edges'?{name:''}:{name:'',level:state.level});if(b.dataset.add==='classes')selectedClassIndex=state.classes.length-1;renderEntries(b.dataset.add);save()}if(b.dataset.remove){const removedType=b.dataset.remove,removedIndex=Number(b.dataset.index);const removedEntry=state[removedType][removedIndex];state[removedType].splice(removedIndex,1);if(removedType==='classes'){if(isTypeAceClass(removedEntry)){const ids=new Set(typeAceSpecializations().map(x=>x.id));state.features=state.features.filter(f=>!(f.classId==='type-ace'||String(f.className||'').toLowerCase()==='type ace'||ids.has(f.specializationId)));state.classSpecializations=[];state.selectedTypeAceSpecializationId=null;}if(selectedClassIndex===removedIndex)selectedClassIndex=Math.min(removedIndex,state.classes.length-1);else if(selectedClassIndex>removedIndex)selectedClassIndex--;selectedClassIndex=Math.max(0,selectedClassIndex);}if(removedType==='classes'||removedType==='features'||removedType==='edges')refreshPrerequisiteViews();else renderEntries(removedType);if(removedType==='edges'){renderSkills();renderDerived()}save()}if(b.dataset.removeFeature!==undefined){state.features.splice(+b.dataset.removeFeature,1);refreshPrerequisiteViews();save()}if(b.dataset.resource){let k=b.dataset.resource;state[k]=Math.max(0,Math.min(apMax(),state[k]+(+b.dataset.delta)));renderDerived();save()}if(b.id==='injuryPlus'||b.id==='injuryMinus'){state.injuries=Math.max(0,Math.min(9,state.injuries+(b.id==='injuryPlus'?1:-1)));renderDerived();save()}if(b.id==='resetBtn'&&confirm('Reset this Trainer profile?')){localStorage.removeItem('ptu-trainer-sheet-v1');location.reload()}if(b.id==='exportBtn'){save();let blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ptu-trainer.json';a.click();URL.revokeObjectURL(a.href)}});
$('importInput').addEventListener('change',async e=>{let f=e.target.files[0];if(!f)return;try{let x=JSON.parse(await f.text());if(!x.skills||!x.stats)throw Error('Invalid PTU Trainer file');Object.assign(state,x);normalizeTypeAceInstances();normalizeTrainerProgression();state.statMilestones=state.statMilestones||{};['name','background','inventory','movesAbilities','trainerId','region','sex','age','height','weight'].forEach(k=>{if($(k))$(k).value=state[k]??''});render();save();}catch(err){alert('Could not import file: '+err.message)}e.target.value=''});
$('portraitInput').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){alert('Please select an image file.');return;}const reader=new FileReader();reader.onload=()=>{state.avatarData=String(reader.result||'');renderProfile();save()};reader.readAsDataURL(file)});


$('wallpaperBtn').addEventListener('click',()=>{$('wallpaperDialog').showModal();renderWallpaperCatalog($('wallpaperSearch')?.value||'');});
$('wallpaperSearch').addEventListener('input',e=>renderWallpaperCatalog(e.target.value));
$('wallpaperInput').addEventListener('change',async e=>{await readWallpaper(e.target.files?.[0]);e.target.value='';});
$('wallpaperIntensity').addEventListener('input',e=>{wallpaper.opacity=Number(e.target.value);applyWallpaper();saveWallpaper();});
$('wallpaperReset').addEventListener('click',()=>{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};applyWallpaper();localStorage.removeItem(WALLPAPER_KEY);});
renderWallpaperCatalog();
loadWallpaper();

function activateTab(tab){
 const allowed=['trainerHud','trainerClasses','skillsAndEdges','partyManagement','itemsGear'];
 if(!allowed.includes(tab))tab='trainerHud';
 $('dashboard').dataset.activeTab=tab;
 document.querySelectorAll('[data-tab-panel]').forEach(panel=>{const tabs=panel.dataset.tabPanel.split(/\s+/);panel.hidden=!tabs.includes(tab)});
 document.querySelectorAll('.system-nav a').forEach(link=>{
   const active=link.getAttribute('href')==='#'+tab;
   link.classList.toggle('active',active);
   if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('.system-nav a').forEach(link=>link.addEventListener('click',event=>{
 event.preventDefault();
 activateTab(link.getAttribute('href').slice(1));
}));
document.querySelectorAll('.nav-hint').forEach((hint,index)=>hint.addEventListener('click',()=>{
 const tabs=['trainerHud','trainerClasses','skillsAndEdges','partyManagement','itemsGear'];
 const current=tabs.indexOf($('dashboard').dataset.activeTab);
 activateTab(tabs[(current+(index===0?-1:1)+tabs.length)%tabs.length]);
}));
activateTab('trainerHud');
load();

