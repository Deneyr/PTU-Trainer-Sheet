const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const SKILLS=[['Acrobatics','Body'],['Athletics','Body'],['Combat','Body'],['Intimidate','Body'],['Stealth','Body'],['Survival','Body'],['General Education','Mind'],['Medicine Education','Mind'],['Occult Education','Mind'],['Pokémon Education','Mind'],['Technology Education','Mind'],['Guile','Mind'],['Perception','Mind'],['Charm','Spirit'],['Command','Spirit'],['Focus','Spirit'],['Intuition','Spirit']];
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const EQUIPMENT_SLOTS=[
 {id:'head',label:'Head',x:50,y:15,side:'left',accent:'#f2c98e'},
 {id:'body',label:'Body',x:50,y:36,side:'right',accent:'#e5b678'},
 {id:'mainHand',label:'Main Hand',x:10,y:50,side:'left',accent:'#d9a66f'},
 {id:'offHand',label:'Off-Hand',x:90,y:50,side:'right',accent:'#efc88e'},
 {id:'accessory',label:'Accessory',x:75,y:50,side:'right',accent:'#d8ae79'},
 {id:'feet',label:'Feet',x:28,y:94,side:'left',accent:'#e9bd7d'}
];
const EQUIPMENT_SILHOUETTES=[
 {id:'trainer-a',label:'Trainer silhouette A',src:'assets/equipment/trainer-silhouette-a.png'},
 {id:'trainer-b',label:'Trainer silhouette B',src:'assets/equipment/trainer-silhouette-b.png'}
];
const EQUIPMENT_CARD_ACCENTS=['#f2c98e','#e5b678','#d9a66f','#efc88e','#d8ae79','#e9bd7d'];
const INVENTORY_CATEGORIES=[{id:'pokeballs',label:'Poké Balls',icon:'◉'},{id:'medicine',label:'Medicine',icon:'✚'},{id:'resources',label:'Resources',icon:'◆'},{id:'keyItems',label:'Key Items',icon:'◈'}];
const state={level:1,injuries:0,ap:5,hp:42,classes:[],classSpecializations:[],edges:[],features:[],statMilestones:{},skills:{},trainerId:'#PTU-00001',region:'KANTO',sex:'',age:'',height:'',weight:'',background:'',avatarData:'',equipmentSlots:{},equipmentCards:[],equipmentLoadout:{},equipmentLayout:{positions:{},customCards:[],labels:{},hiddenSlots:[],cardPositions:{},silhouetteId:'trainer-a'},trainerMoves:[],equipmentInventory:[],stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5}};
let activeInventoryCategory=INVENTORY_CATEGORIES[0].id;
let equipmentLayoutEditing=false;
let selectedEquipmentSlotId=null;
let equipmentEditorCardId=null;
let equipmentEditorBonuses=[];
const TRAINER_KEY='ptu-trainer-sheet-v1';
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
// Resizes and compresses an image in the browser so that it fits in localStorage. Returns '' after telling the user why it failed.
async function compressImage(file,maxWidth,maxHeight){
 if(!file)return '';
 if(!file.type.startsWith('image/')){alert('Please select an image file.');return '';}
 if(file.size>15*1024*1024){alert('Please choose an image smaller than 15 MB.');return '';}
 try{
  const bitmap=await createImageBitmap(file),scale=Math.min(1,maxWidth/bitmap.width,maxHeight/bitmap.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  const dataUrl=canvas.toDataURL('image/webp',.76);
  return dataUrl.startsWith('data:image/webp')?dataUrl:canvas.toDataURL('image/jpeg',.78);
 }catch(error){alert('This image could not be processed by the browser.');return '';}
}
async function readWallpaper(file){
 const dataUrl=await compressImage(file,1920,1400);if(!dataUrl)return;
 wallpaper.dataUrl=dataUrl;wallpaper.imagePath='';applyWallpaper();saveWallpaper();
}

SKILLS.forEach(([n])=>state.skills[n]='Untrained');
const DEFAULT_STATE=structuredClone(state);
// Inputs whose id is also the saved field name.
const TRAINER_TEXT_FIELDS=['name','background','inventory','movesAbilities','trainerId','region','sex','age','height','weight'];
const RANK_SKILL_EDGES=['Basic Skills','Adept Skills','Expert Skills','Master Skills'];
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
// Druid Oaths were saved apart before every Class choice shared the same field.
function normalizeClassChoices(){state.classes.forEach(entry=>{if(entry.statOath&&!entry.choice)entry.choice=entry.statOath;delete entry.statOath;});}
function normalizeTrainerProgression(){state.level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let xp=Math.max(0,Math.floor(Number(state.experience)||0));while(xp>=10&&state.level<50){state.level++;xp-=10}state.experience=state.level>=50?Math.min(9,xp):xp;(state.edges||[]).forEach(edge=>{if(edge&&typeof edge==='object')delete edge.level});}
function baseSkillIndex(n){return Math.max(0,RANKS.indexOf(state.skills[n]||'Untrained'))}function skillEdgeEffects(){const requiredLevels=Object.fromEntries(catalogFor('edges').map(item=>[item.name,requiredLevel(item)]));return window.PTUSkillEdgeEngine.calculate(state.skills,state.edges,state.level,requiredLevels)}function skillCheckBonuses(){const result=window.PTUSkillEdgeEngine.calculateBonuses(state.edges,state.level,SKILLS,catalogFor('edges'));return result}function effectiveSkillIndex(n){const effects=skillEdgeEffects();return Math.min(5,RANKS.indexOf(effects.effectiveRanks[n]||state.skills[n]||'Untrained'))}function rank(n){return effectiveSkillIndex(n)+1}function effectRanks(){return skillEdgeEffects().effectRanks}function requiredLevel(item){return window.PTUPrerequisiteEngine.requiredLevel({all:prerequisiteConditions(item)})}function levelAvailable(item){return requiredLevel(item)<=state.level}function milestoneChoices(){const defs=[{level:5,choices:['stats','feature']},{level:10,choices:['stats','edges']},{level:20,choices:['stats','edges']},{level:30,choices:['stats','edges','feature']},{level:40,choices:['stats','edges','feature']}];return defs.filter(x=>state.level>=x.level)}
function statTagOptions(tags){const choices=[];for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();if(/^\+Any Stat$/i.test(tag))choices.push([...STAT_NAMES]);else{const match=tag.match(/^\+(.+?)\s+or\s+(.+)$/i);if(match){const pair=[match[1].trim(),match[2].trim()];if(pair.every(x=>STAT_NAMES.some(n=>n.toLowerCase()===x.toLowerCase())))choices.push(pair.map(x=>STAT_NAMES.find(n=>n.toLowerCase()===x.toLowerCase())));}}}return choices.flat().filter((x,i,a)=>a.indexOf(x)===i);}
function statTagBonuses(tags,choice){const result=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();const fixed=tag.match(/^\+(.+)$/);if(!fixed)continue;const value=fixed[1].trim();if(STAT_NAMES.some(n=>n.toLowerCase()===value.toLowerCase())){const stat=STAT_NAMES.find(n=>n.toLowerCase()===value.toLowerCase());result[stat]++;continue;}const options=/^Any Stat$/i.test(value)?STAT_NAMES:(value.match(/^(.+?)\s+or\s+(.+)$/i)||[]).slice(1).map(x=>STAT_NAMES.find(n=>n.toLowerCase()===String(x).trim().toLowerCase())).filter(Boolean);if(options.length&&options.includes(choice))result[choice]++;}return result;}
// Options chosen with a Class, such as a Martial Artist Ability or the two Mentor Skills.
function classChoiceOptions(cls,entry){
 const keys=Array.from({length:cls?.choice?.count||1},(_,index)=>window.PTUFeatureEngine.classChoiceKey(index+1));
 return (cls?.choice?.options||[]).filter(option=>keys.some(key=>entry?.[key]===option.name));
}
function classChoiceAllowed(cls,option){const needed=cls.choice.skillRank;return !needed||rank(option.name)>window.PTUPrerequisiteEngine.RANKS.indexOf(needed);}
function classChoiceMissing(cls,entry){
 if(!cls?.choice)return false;
 const chosen=classChoiceOptions(cls,entry);
 return chosen.length<(cls.choice.count||1)||chosen.some(option=>!classChoiceAllowed(cls,option));
}
function classChoiceMessage(cls){const {count=1,label,skillRank}=cls.choice;return `Choose ${count>1?`${count} different ${label}s`:`one ${label}`}${skillRank?` at ${skillRank} Rank or higher`:''}`;}
// Milestones where the Trainer took something else than Stat points, for Features that then give a Stat bonus.
function milestoneStatLevels(item){return item?.milestoneStats?milestoneChoices().filter(m=>['edges','feature'].includes(state.statMilestones?.[m.level])).map(m=>m.level):[];}
function statFeatureBonuses(){
 const {rankOf,statChoiceKey}=window.PTUFeatureEngine,total=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));
 const add=(tags,choice)=>{const values=statTagBonuses(tags,choice);STAT_NAMES.forEach(n=>total[n]+=values[n]);};
 // The tags of a Class choice apply to every Feature of that Class, and each Rank applies all tags again.
 const rootIds=new Set(),choiceTags={};
 state.classes.forEach(entry=>{
  const cls=classOf(entry);if(!cls)return;
  const root=classRootFeature(cls);if(root)rootIds.add(root.id);
  choiceTags[cls.id]=classChoiceOptions(cls,entry).flatMap(option=>option.tags||[]);
  add([...cls.tags,...choiceTags[cls.id]],entry.statChoice||'');
 });
 state.features.forEach(entry=>{
  const item=featureOf(entry);if(!item||rootIds.has(item.id))return;
  for(let rank=1;rank<=rankOf(item,entry);rank++)add([...(item.tags||[]),...(choiceTags[item.classId]||[])],entry[statChoiceKey(rank)]||'');
  milestoneStatLevels(item).map(level=>entry[`milestoneStat${level}`]).filter(stat=>item.milestoneStats.options.includes(stat)).forEach(stat=>total[stat]+=item.milestoneStats.amount);
 });
 return total;
}
function equipmentStatBonuses(){const hidden=new Set(state.equipmentLayout?.hiddenSlots||[]),custom=state.equipmentLayout?.customCards||[],slotIds=[...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>slot.id),...custom.map(card=>card.id)];return window.PTUEquipmentEngine.calculateBonuses(state.equipmentCards,state.equipmentLoadout,slotIds);}
function allocatedStatValue(name){const baseline=name==='HP'?10:5;const value=Number(state.stats?.[name]);return Number.isFinite(value)?value:baseline;}
function allocatedStatExtra(name){return allocatedStatValue(name)-(name==='HP'?10:5);}
function allocatedStatPoints(){return STAT_NAMES.reduce((sum,name)=>sum+allocatedStatExtra(name),0);}
function effectiveStats(){const bonuses=statFeatureBonuses(),equipmentBonuses=equipmentStatBonuses();return Object.fromEntries(STAT_NAMES.map(n=>[n,allocatedStatValue(n)+bonuses[n]+equipmentBonuses[n]]));}
function statChoiceMissing(item,entry){
 const options=statTagOptions(item?.tags),{rankOf,statChoiceKey}=window.PTUFeatureEngine;
 return options.length>0&&Array.from({length:rankOf(item,entry)},(_,index)=>entry?.[statChoiceKey(index+1)]).some(choice=>!options.includes(choice));
}
function statChoiceControl(item,entry,type,index){
 const options=statTagOptions(item?.tags);if(!options.length)return '';
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,ranked=maxRank(item)>1;
 return Array.from({length:rankOf(item,entry)},(_,offset)=>{
  const rank=offset+1,key=statChoiceKey(rank),selected=options.includes(entry?.[key])?entry[key]:'';
  return `<label class="stat-feature-choice"><span>${ranked?`RANK ${rank}`:'STAT BONUS'}</span><select data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="Choose the Stat increased by ${esc(item.name)}${ranked?`, Rank ${rank}`:''}"><option value="">CHOOSE STAT…</option>${options.map(n=>`<option value="${esc(n)}" ${selected===n?'selected':''}>+1 ${esc(n)}</option>`).join('')}</select></label>`;
 }).join('');
}
function classChoiceControl(item,entry,index){
 if(!item?.choice)return '';
 const {label,options,count=1}=item.choice,{classChoiceKey}=window.PTUFeatureEngine,keys=Array.from({length:count},(_,offset)=>classChoiceKey(offset+1));
 const detail=option=>[option.ability,...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' ');
 return keys.map((key,offset)=>`<label class="stat-feature-choice class-choice"><span>${esc(label.toUpperCase())}${count>1?` ${offset+1}`:''}</span><select data-entry="classes" data-index="${index}" data-key="${key}" aria-label="Choose the ${esc(item.name)} ${esc(label)}${count>1?` ${offset+1}`:''}"><option value="">CHOOSE…</option>${options.map(option=>{const selected=entry?.[key]===option.name,blocked=!classChoiceAllowed(item,option)||keys.some(other=>other!==key&&entry?.[other]===option.name);return `<option value="${esc(option.name)}" ${selected?'selected':blocked?'disabled':''}>${esc([option.name,detail(option)].filter(Boolean).join(' · '))}</option>`;}).join('')}</select>${options.some(option=>option.tags)?`<small>Its Stat tags apply to every ${esc(item.name)} Feature, and again for each Rank.</small>`:''}</label>`).join('');
}
function milestoneStatControl(item,entry,index){
 return milestoneStatLevels(item).map(level=>{const key=`milestoneStat${level}`,{amount,options}=item.milestoneStats;return `<label class="stat-feature-choice"><span>LEVEL ${level}</span><select data-entry="features" data-index="${index}" data-key="${key}" aria-label="Choose the Stat increased by ${esc(item.name)} for the Level ${level} milestone"><option value="">CHOOSE STAT…</option>${options.map(stat=>`<option value="${esc(stat)}" ${entry[key]===stat?'selected':''}>+${amount} ${esc(stat)}</option>`).join('')}</select></label>`;}).join('');
}
// Rank stepper of an acquired [Ranked X] Feature.
function rankControl(item,entry,index,context){
 const {maxRank,rankOf}=window.PTUFeatureEngine,max=maxRank(item);if(max<2)return '';
 const rank=rankOf(item,entry),next=rank<max?prereqStatus(item,{...context,rank:rank+1}):null,blocked=!next||(!next.ok&&!next.unknown);
 const hint=!next?'Highest Rank reached':blocked?next.reason:`Take Rank ${rank+1}${next.unknown?' (needs manual review)':''}`;
 return `<div class="feature-rank" role="group" aria-label="${esc(item.name)} Rank"><button type="button" data-rank-step="-1" data-index="${index}" aria-label="Lower the Rank of ${esc(item.name)}" ${rank<=1?'disabled':''}>−</button><span>RANK ${rank} / ${max}</span><button type="button" data-rank-step="1" data-index="${index}" aria-label="Raise the Rank of ${esc(item.name)}" title="${esc(hint)}" ${blocked?'disabled':''}>+</button></div>`;
}
function stepFeatureRank(index,delta){
 const entry=state.features[index],item=featureOf(entry);if(!item)return;
 const {maxRank,rankOf,statChoiceKey}=window.PTUFeatureEngine,rank=rankOf(item,entry);
 if(delta<0)delete entry[statChoiceKey(rank)];
 entry.rank=Math.max(1,Math.min(maxRank(item),rank+delta));
 if(delta<0)prunePicks();
}
function statBudget(){const level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let total=10+(level-1);for(const m of milestoneChoices()){if(state.statMilestones?.[m.level]==='stats'){if(m.level===5)total+=2+Math.max(0,Math.floor(Math.min(level,10)/2)-Math.floor(5/2));else{const end={10:20,20:30,30:40,40:50}[m.level];total+=Math.max(0,Math.floor((Math.min(level,end)-m.level)/2));}}}return total}
function progressionSlots(){const level=Math.max(1,Math.floor(Number(state.level)||1));const skillEdges=[2,6,12].filter(n=>n<=level).length;const milestoneEdges=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='edges').length*2;const milestoneFeatures=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='feature').length;return {edges:4+Math.floor(level/2)+skillEdges+milestoneEdges,features:4+Math.floor((level-1)/2)+milestoneFeatures,trainingFeatures:1}}function maxHP(){return state.level*2+effectiveStats().HP*3+10}function effectiveMaxHP(){const injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));return Math.max(0,Math.floor(maxHP()*(1-injuries/10)))}function apMax(){return 5+Math.floor(state.level/5)}
function renderSkills(){
 const icons={Body:'◈',Mind:'✧',Spirit:'✦'};const skillBonuses=skillCheckBonuses().bonuses;
 const skillIcons={'Acrobatics':'🤸','Athletics':'🏃','Combat':'⚔️','Intimidate':'🗯️','Stealth':'🌙','Survival':'🔥','General Education':'📚','Medicine Education':'⚕️','Occult Education':'🔮','Pokémon Education':'◉','Technology Education':'⚙️','Guile':'🎭','Perception':'👁️','Charm':'💠','Command':'📯','Focus':'🧘','Intuition':'✨'};
 const order={Body:['Survival','Athletics','Combat','Intimidate','Stealth','Acrobatics'],Mind:['Pokémon Education','General Education','Medicine Education','Occult Education','Technology Education','Guile','Perception'],Spirit:['Command','Charm','Focus','Intuition']};
 $('skillsGrid').innerHTML=['Body','Mind','Spirit'].map(cat=>`<div class="skill-category"><div class="skill-category-head"><span><span class="category-icon">${icons[cat]}</span>${cat.toUpperCase()}</span></div><div class="skill-category-items">${order[cat].map(name=>{const baseCount=baseSkillIndex(name)+1,effectiveCount=effectiveSkillIndex(name)+1,boosted=effectiveCount>baseCount,effectiveRank=RANKS[effectiveCount-1];const tint={Body:'rgba(224,153,91,.58)',Mind:'rgba(190,166,126,.58)',Spirit:'rgba(184,143,111,.58)'}[cat];const checkBonus=skillBonuses[name]||0;const bonusBadge=checkBonus?`<span class="skill-check-bonus" title="${checkBonus} bonus to Skill Checks from acquired Edges">+${checkBonus}</span>`:'';return `<div class="skill-row ${boosted?'has-edge-boost':''} ${checkBonus?'has-check-bonus':''}" style="--skill-tint:${tint}"><span class="skill-icon" aria-hidden="true">${skillIcons[name]||'✦'}</span><span class="skill-name">${name}${bonusBadge}</span><span class="skill-dice" title="Roll this many d6 for the Skill Check">${effectiveCount}d6</span><span class="skill-rank-readout" aria-label="Effective rank">${esc(effectiveRank)}</span><div class="skill-rank-meter" role="group" aria-label="Set ${esc(name)} base rank; gold compartments represent valid Skill Edge increases">${RANKS.map((rankName,index)=>`<button type="button" class="skill-rank-segment${index<baseCount?' is-filled':''}${index>=baseCount&&index<effectiveCount?' is-edge-boosted':''}" data-skill-rank="${esc(name)}" data-rank-index="${index}" aria-label="Set ${esc(name)} base rank to ${rankName}" aria-pressed="${index===baseCount-1?'true':'false'}" title="${rankName}${index>=baseCount&&index<effectiveCount?' · Granted by Skill Edge':''}"></button>`).join('')}</div></div>`}).join('')}</div></div>`).join('');
 const validation=window.PTUSkillCreationEngine.validate({skills:state.skills,skillNames:SKILLS.map(([name])=>name),level:state.level});const validationNode=$('skillCreationValidation');if(validationNode){validationNode.className=`skill-creation-validation ${validation.valid?'is-valid':'is-invalid'}`;validationNode.innerHTML=validation.applicable?(validation.valid?`<strong>STARTING SKILLS · VALID</strong><span>${esc(validation.summary)} One Adept, one Novice, three Pathetic; all remaining Skills Untrained.</span>`:`<strong>STARTING SKILLS · INVALID</strong>${validation.issues.map(issue=>`<div class="validation-item">${esc(issue)}</div>`).join('')}`):'';}
}
function renderStats(){
 const used=allocatedStatPoints(),budget=statBudget(),growth=budget-10,maxPerStat=5+growth;
 const bonuses=statFeatureBonuses(),equipmentBonuses=equipmentStatBonuses(),effective=effectiveStats();
 const highest=Math.max(1,...STAT_NAMES.map(n=>Number(effective[n])||0));
 $('combatStats').innerHTML=STAT_NAMES.map(n=>{
  const allocated=allocatedStatValue(n),extra=allocatedStatExtra(n),bad=extra<0||extra>maxPerStat;
  const userFill=Math.max(0,allocated/highest*100),featureFill=Math.max(0,bonuses[n]||0)/highest*100,equipmentFill=Math.max(0,equipmentBonuses[n]||0)/highest*100;
  const label=n==='Special Attack'?'SP. ATTACK':n==='Special Defense'?'SP. DEFENSE':n.toUpperCase();
  const detailTitle=`Stat points: ${allocated} allocated${bonuses[n]?`, +${bonuses[n]} from Features`:''}${equipmentBonuses[n]?`, +${equipmentBonuses[n]} from equipped gear`:''}`;
  return `<div class="combat-stat ${bad?'invalid':''}" style="--stat-fill:${userFill+featureFill+equipmentFill}%"><div class="combat-stat-top"><label>${label}</label><strong title="${detailTitle}">${effective[n]}</strong></div><div class="stat-control-row"><div class="stat-track" role="meter" aria-label="${esc(n)} effective value; ${allocated} allocated, ${bonuses[n]} from Features, and ${equipmentBonuses[n]} from equipped gear" aria-valuemin="0" aria-valuemax="${highest}" aria-valuenow="${effective[n]}"><span class="stat-user-fill" style="width:${userFill}%"></span><span class="stat-feature-fill" style="left:${userFill}%;width:${featureFill}%"></span><span class="stat-equipment-fill" style="left:${userFill+featureFill}%;width:${equipmentFill}%"></span></div><div class="stat-stepper"><button type="button" data-stat-step="${n}" data-delta="-1" aria-label="Decrease ${esc(n)}" ${extra<=0?'disabled':''}>−</button><button type="button" data-stat-step="${n}" data-delta="1" aria-label="Increase ${esc(n)}" ${extra>=maxPerStat||used>=budget?'disabled':''}>+</button></div></div></div>`;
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
function trainerCapabilities(){
 const owned=new Set(state.edges.map(entry=>String(entry?.name||'').toLowerCase()));
 return window.PTUCapabilityEngine.calculate(effectRanks(),catalogFor('edges').filter(item=>owned.has(item.name.toLowerCase())));
}
function renderDerived(){
 const s=effectiveStats(),{power,highJump,longJump,overland,swim,throwing}=trainerCapabilities();
 const physical=Math.min(6,Math.floor(s.Defense/5)),special=Math.min(6,Math.floor(s['Special Defense']/5)),speed=Math.min(6,Math.floor(s.Speed/5));
 $('derivedGrid').innerHTML=`<div class="derived-group"><div class="derived-group-title">EVASION</div><div class="derived-metrics"><div class="derived-metric"><span>Physical</span><b>+${physical}</b></div><div class="derived-metric"><span>Special</span><b>+${special}</b></div><div class="derived-metric"><span>Speed</span><b>+${speed}</b></div></div></div><div class="derived-group"><div class="derived-group-title">MOVEMENT</div><div class="derived-metrics"><div class="derived-metric"><span>Overland</span><b>${overland}</b></div><div class="derived-metric"><span>Swim</span><b>${swim}</b></div><div class="derived-metric"><span>High Jump</span><b>${highJump}m</b></div><div class="derived-metric"><span>Long Jump</span><b>${longJump}m</b></div></div></div><div class="derived-group derived-range"><div class="derived-group-title">RANGE</div><div class="derived-metrics"><div class="derived-metric"><span>Throwing</span><b>${throwing}m</b></div></div></div>`;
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
function sameName(a,b){return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();}
function classOf(entry){return catalogFor('classes').find(cls=>sameName(cls.name,entry?.name));}
// The Class Feature carrying the name of its Class. Taking the Class gives it, except for Type Ace.
function classRootFeature(cls){return (window.PTU_CATALOG.classFeatureTrees?.[cls?.id]||[]).map(listFeature).find(feature=>sameName(feature?.name,cls.name));}
// Catalogue Feature of an acquisition; saves made before ids are matched by name.
function featureOf(entry){return listFeature(entry?.featureId)||[...catalogFor('features'),...catalogFor('grantedFeatures')].find(feature=>sameName(feature.name,entry?.name)&&(!entry.classId||entry.classId===feature.classId)&&(!entry.className||entry.className===feature.className));}
function acquiredFeatureIds(){
 const roots=state.classes.map(classOf).filter(cls=>cls&&cls.id!=='type-ace').map(classRootFeature);
 return new Set([...state.features.map(featureOf),...roots].filter(Boolean).map(feature=>feature.id));
}
// Features given by acquired ones, without using a Feature slot: Map of granted id → source id.
function grantedFeatureIds(acquired=acquiredFeatureIds()){
 const choicesFor=id=>{const entry=state.classes.find(item=>sameName(item.name,listFeature(id)?.className));return classChoiceOptions(classOf(entry),entry).map(option=>option.name);};
 return window.PTUFeatureEngine.grantedFeatures(acquired,window.PTU_CATALOG.relations?.grants,choicesFor,id=>prereqStatus(listFeature(id),{ownedIds:acquired}).ok);
}
function ownedFeatureIds(){const acquired=acquiredFeatureIds();return new Set([...acquired,...grantedFeatureIds(acquired).keys()]);}
function pickById(featureId,pickId){return listFeature(featureId)?.picks?.find(pick=>pick.id===pickId);}
function pickOptions(pick){return window.PTUFeatureEngine.pickOptions(pick,catalogFor(window.PTUFeatureEngine.pickType(pick)));}
function pickedItem(type,entry){return type==='edges'?catalogFor('edges').find(edge=>sameName(edge.name,entry?.name)):featureOf(entry);}
// How the prerequisites of an acquisition are judged: a pick may waive or replace them.
function acquisitionContext(entry){
 const pick=entry?.grantedBy?pickById(entry.grantedBy,entry.pick):null;if(!pick)return {};
 const id=pickedItem(window.PTUFeatureEngine.pickType(pick),entry)?.id,option=pickOptions(pick).find(item=>item.id===id);
 return option?{waive:pick.waive,requires:option.requires}:{};
}
// Every pick open to the Trainer: [{feature, pick, allowed, entries: [{entry, index}]}].
function pickSources(){
 const {rankOf,pickType,pickAllowance,isPick}=window.PTUFeatureEngine,times=new Map();
 const milestones=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='stats').length;
 state.features.forEach(entry=>{const item=featureOf(entry);if(item)times.set(item.id,(times.get(item.id)||0)+rankOf(item,entry));});
 ownedFeatureIds().forEach(id=>{if(!times.has(id))times.set(id,1);});
 return [...times].flatMap(([id,count])=>{
  const feature=listFeature(id);
  return (feature.picks||[]).map(pick=>({feature,pick,allowed:pickAllowance(pick,count,milestones),entries:state[pickType(pick)].map((entry,index)=>({entry,index})).filter(({entry})=>isPick(entry,id,pick.id))}));
 });
}
function setPick(featureId,pickId,slot,itemId){
 const source=pickSources().find(({feature,pick})=>feature.id===featureId&&pick.id===pickId);if(!source)return;
 const type=window.PTUFeatureEngine.pickType(source.pick),item=type==='edges'?catalogFor('edges').find(edge=>edge.id===itemId):listFeature(itemId),current=source.entries[slot];
 if(item){
  const link={grantedBy:featureId,pick:pickId},entry=type==='edges'?{name:item.name,...link}:{name:item.name,featureId:item.id,...(item.classId?{classId:item.classId,className:item.className}:{}),level:state.level,...link};
  if(current)state[type][current.index]=entry;else state[type].push(entry);
 }else if(current)state[type].splice(current.index,1);
 prunePicks();
}
// Drops the picks whose source is gone or gives fewer of them. A dropped Feature may itself have picks.
function prunePicks(){
 const size=()=>state.features.length+state.edges.length,key=(feature,pick)=>`${feature}:${pick}`;
 for(let before=-1;before!==size();){
  before=size();
  const allowed=new Map(pickSources().map(source=>[key(source.feature.id,source.pick.id),source.allowed])),used={};
  for(const type of ['features','edges'])state[type]=state[type].filter(entry=>{if(!entry.grantedBy)return true;const id=key(entry.grantedBy,entry.pick);used[id]=(used[id]||0)+1;return used[id]<=(allowed.get(id)||0);});
 }
}
// Saves made before picks existed bought granted-only Features like any other: give them their source.
function normalizeGrantedPicks(){
 const {pickType}=window.PTUFeatureEngine,grantedOnly=new Set(catalogFor('grantedFeatures').map(item=>item.id));
 const isPlain=entry=>!entry.grantedBy&&grantedOnly.has(featureOf(entry)?.id);
 state.features.filter(isPlain).forEach(entry=>{
  const id=featureOf(entry).id,source=pickSources().find(({pick,allowed,entries})=>pickType(pick)==='features'&&entries.length<allowed&&pickOptions(pick).some(option=>option.id===id));
  if(source)Object.assign(entry,{grantedBy:source.feature.id,pick:source.pick.id});
 });
 const automatic=new Set([...acquiredFeatureIds()].flatMap(id=>window.PTU_CATALOG.relations?.grants?.[id]||[]).map(grant=>grant.feature));
 state.features=state.features.filter(entry=>!(isPlain(entry)&&automatic.has(featureOf(entry).id)));
}
// Options of one pick for the slot of an entry, with what prevents each one.
function pickChoices({pick,entries},current){
 const {pickType,isPick}=window.PTUFeatureEngine,type=pickType(pick),others=state[type].filter(entry=>entry!==current?.entry);
 const times=id=>others.filter(entry=>pickedItem(type,entry)?.id===id).length;
 let options=pickOptions(pick),waive=pick.waive;
 if(pick.fallback){
  const elsewhere=new Set(state[type].filter(entry=>!entries.some(used=>used.entry===entry)).map(entry=>pickedItem(type,entry)?.id));
  if(options.every(option=>elsewhere.has(option.id))){
   waive=undefined;
   options=catalogFor('features').filter(item=>item.classId!=='type-ace'&&!state.classes.some(entry=>classOf(entry)&&classRootFeature(classOf(entry))?.id===item.id)&&(!item.tags.includes('Class'))&&(!item.classId||state.classes.some(entry=>sameName(entry.name,item.className)))).map(item=>({id:item.id}));
  }
 }
 return options.map(({id,requires})=>{
  const item=type==='edges'?catalogFor('edges').find(edge=>edge.id===id):listFeature(id);
  const limit=RANK_SKILL_EDGES.includes(item.name)?Infinity:item.maxTimes||1,check=prereqStatus(item,{waive,requires});
  return {item,blocked:times(id)>=limit?'already acquired':check.ok||check.unknown?'':check.missing.join(', ')};
 });
}
function pickControl(source){
 const {feature,pick,allowed,entries}=source,{pickType}=window.PTUFeatureEngine,type=pickType(pick);
 return Array.from({length:Math.max(allowed,entries.length)},(_,slot)=>{
  const current=entries[slot],picked=current?pickedItem(type,current.entry):null,choices=pickChoices(source,current),problem=slot>=allowed?'no longer available':picked?choices.find(choice=>choice.item.id===picked.id)?.blocked:'';
  const label=`${pick.label}${allowed>1?` ${slot+1}`:''}`;
  return `<div class="feature-pick ${problem?'is-invalid':''}"><label class="stat-feature-choice"><span>${esc(label.toUpperCase())}</span><select data-pick-feature="${esc(feature.id)}" data-pick-id="${esc(pick.id)}" data-pick-slot="${slot}" aria-label="${esc(`${feature.name}: ${label}`)}"><option value="">CHOOSE…</option>${choices.map(({item,blocked})=>`<option value="${esc(item.id)}" ${item.id===picked?.id?'selected':blocked?'disabled':''}>${esc(item.name)}${blocked?` · ${esc(blocked)}`:''}</option>`).join('')}</select></label>${picked&&type==='features'?rulesButton(picked):''}${problem?`<small>${esc(problem)}</small>`:''}</div>`;
 }).join('');
}
function pickIssues(){
 const {pickType}=window.PTUFeatureEngine,sources=pickSources();
 const known=new Set(sources.flatMap(source=>source.entries.map(({entry})=>entry)));
 const lost=[...state.features,...state.edges].filter(entry=>entry.grantedBy&&!known.has(entry)).map(entry=>`${entry.name} came from ${listFeature(entry.grantedBy)?.name||'a Feature'}, which is no longer acquired.`);
 return [...lost,...sources.flatMap(({feature,pick,allowed,entries})=>{
  const left=allowed-entries.length,issues=left?[`${feature.name}: ${left>0?`choose ${left} more`:`remove ${-left}`} (${pick.label}).`]:[];
  entries.forEach(({entry})=>{const item=pickedItem(pickType(pick),entry),check=item?prereqStatus(item,acquisitionContext(entry)):null;if(check?.invalid)issues.push(`${item.name} (${feature.name}): ${check.reason}`);});
  return issues;
 })];
}
// Each Rank counts as a Feature (Core p. 58). What another Feature gives doesn't count.
function classFeatureCount(classId){
 const counted=new Map();
 state.features.forEach(entry=>{
  const feature=featureOf(entry);if(feature?.category!=='Class Feature'||(classId&&feature.classId!==classId))return;
  const key=feature.classId==='type-ace'&&feature.tags?.includes('Branch')?`${feature.id}:${entry.specializationId||entry.classInstanceId||entry.specializationType||entry.classInstanceType||'legacy'}`:feature.id;
  counted.set(key,window.PTUFeatureEngine.rankOf(feature,entry)-(entry.grantedBy?1:0));
 });
 state.classes.forEach(entry=>{const cls=classOf(entry),root=classRootFeature(cls);if(root&&cls.id!=='type-ace'&&(!classId||cls.id===classId)&&!counted.has(root.id))counted.set(root.id,1);});
 return [...counted.values()].reduce((sum,ranks)=>sum+ranks,0);
}
function prerequisiteContext(specialization,knownIds){
 const item=(type,id)=>catalogFor(type).find(x=>x.id===id);
 const acquired=(list,id,type)=>list.find(x=>x.featureId===id||(!x.featureId&&String(x.name||'').toLowerCase()===String(item(type,id)?.name||'').toLowerCase()));
 let ownedIds=knownIds;const owned=()=>ownedIds??=ownedFeatureIds();
 return {
  hasFeature:id=>owned().has(id),
  featureName:id=>item('features',id)?.name||id,
  featureRank:id=>window.PTUFeatureEngine.rankOf(listFeature(id),acquired(state.features,id,'features')),
  hasEdge:id=>Boolean(acquired(state.edges,id,'edges')),
  edgeName:id=>item('edges',id)?.name||id,
  edgeChoice:id=>{const edge=acquired(state.edges,id,'edges');return edge?.type||edge?.choice||edge?.selectedType||null;},
  skillNames:SKILLS.map(([name])=>name),
  skillRank:rank,
  trainerLevel:state.level,
  className:id=>item('classes',id)?.name||id,
  classFeatureCount,
  taggedFeatureCount:tag=>[...owned()].filter(id=>listFeature(id)?.tags?.includes(tag)).length,
  statValue:name=>allocatedStatValue(name)+statFeatureBonuses()[name],
  chosenSkills:id=>{const cls=item('classes',id),entry=state.classes.find(x=>sameName(x.name,cls.name));return {names:classChoiceOptions(cls,entry).map(option=>option.name),label:cls.choice.label,count:cls.choice.count||1};},
  chosenType:specialization?.type||null,
  typeLinkedSkills:item('classes','type-ace')?.typeLinkedSkills?.[specialization?.type]||[]
 };
}
// Conditions of a catalogue item up to the given Rank; each Rank also requires the previous ones.
function prerequisiteConditions(item,targetRank=1){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{};
 return requires?.[item?.id]||Object.entries(requiresByRank?.[item?.id]||{}).filter(([number])=>Number(number)<=targetRank).flatMap(([,conditions])=>conditions);
}
function prereqStatus(item,context={}){
 const {evaluate,RANKS:ranks}=window.PTUPrerequisiteEngine,entry=state.features.find(x=>x.featureId&&x.featureId===item?.id);
 const {waive,requires}='waive' in context?context:acquisitionContext(entry);
 const conditions=waive==='all'?[]:requires||prerequisiteConditions(item,Math.max(1,Number(context.rank||entry?.rank)||1));
 const evaluation=prerequisiteContext(context.specialization,context.ownedIds);
 if(waive==='skills')evaluation.skillRank=()=>ranks.length;
 return evaluate({all:conditions},evaluation);
}
// Features this item depends on. Links needed only from Rank 2 upwards are marked RANK.
function prerequisiteLinks(item){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{},links=conditions=>window.PTUPrerequisiteEngine.featureLinks({all:conditions});
 return [...links(requires?.[item.id]||[]),...Object.entries(requiresByRank?.[item.id]||{}).flatMap(([number,conditions])=>links(conditions).map(link=>Number(number)>1?{...link,rank:Number(number),operator:'RANK'}:link))];
}
function missingPrerequisiteMarkup(check){const items=[...new Set((check?.missing||[]).filter(Boolean))];return items.length?`<div class="prerequisite-missing"><span>MISSING</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
function prerequisiteReviewMarkup(check){const items=[...new Set((check?.review||[]).filter(Boolean))];return items.length?`<div class="prerequisite-review"><span>REVIEW</span>${items.map(x=>`<strong>${esc(x)}</strong>`).join('')}</div>`:'';}
function classFeatureGraph(classItem){
 const ids=window.PTU_CATALOG.classFeatureTrees?.[classItem.id]||[];
 const all=ids.map(id=>listFeature(id)).filter(Boolean);
 const root=all.find(f=>f.name.toLowerCase()===classItem.name.toLowerCase())||all[0];
 if(!root)return {nodes:[],links:[],error:null};
 const links=[];
 for(const feature of all){
  if(feature.id===root.id)continue;
  const refs=prerequisiteLinks(feature).filter((ref,index,list)=>ref.id!==feature.id&&all.some(candidate=>candidate.id===ref.id)&&list.findIndex(other=>other.id===ref.id)===index);
  // The Class root is implied by any more specific dependency.
  const specific=refs.filter(ref=>ref.id!==root.id);
  (specific.length?specific:refs).forEach(ref=>links.push({from:ref.id,to:feature.id,rank:ref.rank,operator:ref.operator}));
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

 const type=spec?.type;if(node.id==='type-ace-type-ace')return typeAceEntryStatus(null,spec);if(!typeAceRootOwned(spec))return {ok:false,unknown:false,missing:['Type Ace Class Feature must be acquired first'],review:[]};if(node.typeAceType&&node.typeAceType!==type)return {ok:false,unknown:false,missing:[`${node.typeAceType} Chosen Type (this specialization is ${type||'not selected'})`],review:[]};if(!type)return {ok:false,unknown:true,missing:[],review:['Choose a Chosen Type for this Type Ace specialization']};const entryStatus=typeAceEntryStatus(null,spec);if(!entryStatus.ok&&!entryStatus.unknown)return entryStatus;return prereqStatus(node,{specialization:spec});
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
 const featureOptions=[],sources=pickSources().filter(source=>source.feature.classId===classItem.id),featureOption=(feature,controls)=>`<div class="feature-option"><strong>${esc(feature.name)}</strong>${controls}</div>`;
 const nodes=graph.nodes.map(node=>{
  const status=statuses.get(node.id),isRoot=node.id===graph.rootId,check=nodeChecks.get(node.id)||{ok:true,unknown:false,missing:[]};
  const reason=node.unmapped?'Dependency not explicitly mapped in catalogue':node.prerequisites||'No additional prerequisite';
  const tagText=(node.tags||[]).map(t=>'['+String(t).replace(/[\[\]]/g,'')+']').join(' ');
  const activationBase=String(node.activation||'').replace(/\s+/g,' ').trim();
  const activation=tagText&&!(tagText.split(' ').every(t=>activationBase.includes(t)))?[activationBase,tagText].filter(Boolean).join(' · '):activationBase;
  const hoverDetails=[`PREREQUISITES: ${reason}`,...(check.missing||[]).map(x=>`MISSING: ${x}`),...(check.review||[]).map(x=>`REVIEW: ${x}`),node.typeAceType?`TYPE BRANCH: ${node.typeAceType}`:'',node.dataNote?`SOURCE NOTE: ${node.dataNote}`:'',node.specialRules?`ADDITIONAL RULES: ${node.specialRules}`:'',node.fieldStudy?`FIELD OF STUDY: ${node.fieldStudy} (must be one of the two fields chosen with Researcher)`:'' ,node.trigger?`TRIGGER: ${node.trigger}`:'',node.target?`TARGET: ${node.target}`:''].filter(Boolean).join(' | ');
  const ownedIndex=state.features.findIndex(f=>{const meta=listFeature(f.featureId)||catalogFor('features').find(x=>x.name.toLowerCase()===String(f.name||'').toLowerCase());const belongs=f.classId===classItem.id||f.className===classItem.name||meta?.className===classItem.name;return (f.featureId===node.id||String(f.name||'').toLowerCase()===node.name.toLowerCase())&&belongs&&(!isTypeAce||node.sharedAcrossSpecializations||(f.specializationId?f.specializationId===typeAceSpec?.id:f.classInstanceId?f.classInstanceId===typeAceSpec?.id:f.classInstanceType===selected));});
  const action=isRoot?'':(status==='active'||status==='active-invalid'||status==='active-review')&&ownedIndex>=0?`<button type="button" class="tree-node-action remove" data-remove-feature="${ownedIndex}" title="Remove ${esc(node.name)}">×</button>`:(status==='available'||status==='review')?`<button type="button" class="tree-node-action add" data-tree-add="${esc(node.id)}" data-tree-class="${classIndex}" title="${status==='review'?'Add with prerequisites requiring manual review':'Add '+esc(node.name)}">＋</button>`:'';
  const entry=state.features[ownedIndex],{maxRank,rankOf}=window.PTUFeatureEngine;
  const controls=entry&&!isRoot?rankControl(node,entry,ownedIndex,{specialization:typeAceSpec})+statChoiceControl(node,entry,'features',ownedIndex)+milestoneStatControl(node,entry,ownedIndex):'';
  const picks=sources.filter(source=>source.feature.id===node.id).map(pickControl).join('');
  if(controls||picks)featureOptions.push(featureOption(node,controls+picks));
  const rankedActivation=entry&&maxRank(node)>1?activation.replace(/\[Ranked (\d+)\]/,`[Rank ${rankOf(node,entry)} / $1]`):activation;
  const summary=rulesText(node).replace(/\s+/g,' ');
  const shortSummary=summary.length>116?summary.slice(0,113).trimEnd()+'…':summary;
  return `<div class="tree-node ${status} ${isRoot?'is-root':''} ${node.unmapped?'is-unmapped':''}" style="left:${node.x}px;top:${node.y}px;width:${node.width}px;height:${node.height}px" title="${esc(hoverDetails)}"><div class="tree-node-top"><span class="tree-node-emblem">${isRoot?'✦':'✧'}</span><strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(node.id)}" aria-label="Read the rules of ${esc(node.name)}">${esc(node.name)}</button></strong><span class="tree-node-state">${status==='active-invalid'?'INVALID':status==='active-review'?'CHECK':status==='review'?'CHECK':isRoot?'CLASS':status==='active'?'ACTIVE':status==='available'?'READY':'LOCKED'}</span></div>${activation?`<span class="tree-node-activation">${esc(rankedActivation)}</span>`:''}${status==='active-invalid'?missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(requiredLevel(node)>state.level?[`Trainer Level ${requiredLevel(node)}`]:[])]})+prerequisiteReviewMarkup(check):status==='active-review'?prerequisiteReviewMarkup(check):''}<span class="tree-node-summary">${esc(shortSummary)}</span>${node.typeAceType?`<span class="tree-node-note">TYPE · ${esc(node.typeAceType.toUpperCase())}</span>`:node.fieldStudy?`<span class="tree-node-note">FIELD · ${esc(node.fieldStudy.toUpperCase())}</span>`:node.unmapped?'<span class="tree-node-note">PREREQUISITES NOT MAPPED</span>':''}${action}</div>`;
 }).join('');
 const legend='<div class="tree-legend"><span class="active-key">ACTIVE</span><span class="available-key">AVAILABLE</span><span class="locked-key">LOCKED</span><span class="review-key">CHECK</span><span class="invalid-key">INVALID</span><span class="logic-key">DASHED LINK · OR ALTERNATIVE</span></div>'; 
 const rootAcquired=isTypeAce&&typeAceRootOwned(typeAceSpec);const rootControl=isTypeAce?`<div class="type-ace-root-control"><div><strong>CLASS FEATURE · ${rootAcquired?'ACQUIRED':'NOT ACQUIRED'}</strong><small>${rootAcquired?'This specialization has acquired its Type Ace Class Feature.':'Acquire the root Feature separately from the Class. Prerequisites are displayed on the root node.'}</small></div><button type="button" class="type-ace-root-button ${rootAcquired?'is-acquired':''}" data-type-ace-root="${classIndex}" data-specialization-id="${esc(typeAceSpec?.id||'')}">${rootAcquired?'REMOVE CLASS FEATURE':'＋ ACQUIRE CLASS FEATURE'}</button></div>`:'';
 // Choices of acquired Features stay out of the fixed-size tree nodes.
 sources.filter(source=>!graph.nodes.some(node=>node.id===source.feature.id)).forEach(source=>featureOptions.push(featureOption(source.feature,pickControl(source))));
 const options=featureOptions.length?`<section class="feature-options" aria-label="Feature options"><h4>FEATURE OPTIONS</h4>${featureOptions.join('')}</section>`:'';
 return `<div class="class-tree-block">${typeTabs}<div class="class-tree-head"><span>${isTypeAce?`TYPE ACE · ${selected?selected.toUpperCase():'CHOOSE A TYPE'}`:'CLASS SPECIALIZATION'}</span><small>${graph.nodes.length} FEATURES</small></div>${rootControl}<div class="class-tree-viewport" data-tree-class-id="${esc(classItem.id)}"><div class="class-tree-canvas" style="width:${graph.width}px;height:${graph.height}px"><svg class="class-tree-links" width="${graph.width}" height="${graph.height}" viewBox="0 0 ${graph.width} ${graph.height}" aria-hidden="true">${lines}</svg>${nodes}</div></div>${legend}${options}</div>`;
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
 const entries=type==='features'?state.features.map((e,i)=>({e,i})).filter(({e})=>{const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());return (!item&&!e.grantedBy)||item&&((item.category||'').toLowerCase()!=='class feature'&&!e.classId);}):state[type].map((e,i)=>({e,i})).filter(({e})=>type!=='edges'||String(e.name||'').trim());
 const edgeEffects=type==='edges'?skillEdgeEffects():{issues:{}};const edgeBonusEffects=type==='edges'?skillCheckBonuses():{issues:{}};
 const renderedCards=entries.map(({e,i})=>{
  const item=fullList.find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());
  const check=item?.id==='type-ace'?typeAceAggregateStatus():item?prereqStatus(item,e.grantedBy?acquisitionContext(e):{}):{ok:true,unknown:false};
  const skillEdgeIssue=type==='edges'?(edgeEffects.issues[i]||edgeBonusEffects.issues[i]||''):'';
  const skillEdgeLevelIssue=type==='edges'&&item?.category==='Skill'&&/\bTrainer Level\b/i.test(skillEdgeIssue);
  const levelWarning=item&&requiredLevel(item)>state.level&&!skillEdgeLevelIssue?`<div class="validation-item">Requires Trainer Level ${requiredLevel(item)}; current level is ${state.level}.</div>`:'';
  const warning=item&&!check.ok?`<div class="validation-item prerequisite-alert">${check.unknown?'Prerequisite needs manual review':'Prerequisite not currently met'}: ${esc((check.unknown&&check.review?.join(', '))||check.reason||item.prerequisites||'See catalogue entry')}</div>`:'';
  const featureStatChoiceMissing=type==='features'&&item&&statChoiceMissing(item,e);const featureEntryInvalid=type==='features'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown)||featureStatChoiceMissing);
  const featureEntryReview=type==='features'&&item&&!check.ok&&check.unknown;
  const edgeEntryInvalid=type==='edges'&&item&&(requiredLevel(item)>state.level||!check.ok);
  let content='';
  if(type==='classes'&&item){
   const graph=classFeatureGraph(item);
   const tree=renderClassTree(item,i);
   const classLevelInvalid=requiredLevel(item)>state.level;const choiceMissing=classChoiceMissing(item,e);const classStatChoiceMissing=statChoiceMissing(item,e);const classInvalid=classLevelInvalid||choiceMissing||classStatChoiceMissing||(!check.ok&&!check.unknown);const unmet=classInvalid?'<span class="class-requirement-status unmet">REQUIREMENTS NOT MET</span>':!check.ok?'<span class="class-requirement-status review">MANUAL REVIEW REQUIRED</span>':'<span class="class-requirement-status met">REQUIREMENTS MET</span>';const classMissing=missingPrerequisiteMarkup({...check,missing:[...(check.missing||[]),...(classLevelInvalid?[`Trainer Level ${requiredLevel(item)}`]:[]),...(choiceMissing?[classChoiceMessage(item)]:[]),...(classStatChoiceMissing?['Choose the Stat increased by this Class Feature']:[])]})+prerequisiteReviewMarkup(check); 
   const description=item.description?`<p class="class-card-description">${esc(item.description)}</p>`:'';const introduction=item.introduction?`<details class="class-introduction"><summary>ABOUT THIS CLASS</summary><p>${esc(item.introduction)}</p></details>`:'';const roles=item.roles?.length?`<div class="class-card-skills"><span>ROLES</span><strong>${esc(item.roles.join(', '))}</strong></div>`:'';
   const skills=item.skillsLabel||((item.skills||[]).length?item.skills.join(', '):'');
   const rootMeta=(window.PTU_CATALOG.classFeatureTrees?.[item.id]||[]).map(listFeature).find(f=>f?.name?.toLowerCase()===item.name.toLowerCase());
   const sourceNotes=[item.prerequisiteNotes,rootMeta?.dataNote].filter(Boolean);
   const prereqNote=sourceNotes.length?`<div class="class-source-note"><strong>SOURCE NOTE</strong><span>${sourceNotes.map(esc).join(' ')}</span></div>`:'';
   const skillsLine=skills?`<div class="class-card-skills"><span>ASSOCIATED SKILLS</span><strong>${esc(skills)}</strong></div>`:'';
   const typeSkillMap=item.typeLinkedSkills?`<details class="class-type-skill-map"><summary>TYPE-LINKED SKILLS · ${Object.keys(item.typeLinkedSkills).length} TYPES</summary><div class="class-type-skill-grid">${Object.entries(item.typeLinkedSkills).map(([type,names])=>`<div><strong>${esc(type)}</strong><span>${esc(Array.isArray(names)?names.join(' / '):String(names))}</span></div>`).join('')}</div></details>`:'';
   const coverage=item.featureTreeStatus==='transcribed'?'':`<div class="catalog-coverage-note"><strong>CLASS FEATURE TREE NOT YET TRANSCRIBED</strong><span>Only the base Class Feature is indexed for this Class. Branch Features and their dependencies are not included yet.</span></div>`;
   const acquiredTypes=typeAceAcquiredSpecializations().map(x=>x.type);const chosenTypeControl=item.id==='type-ace'?`<div class="class-card-prereq type-ace-chosen-type"><span>CHOSEN TYPE · SPECIALIZATION${acquiredTypes.length===1?'':'S'}</span><strong>${esc(acquiredTypes.join(' · ')||'NONE ACQUIRED')}</strong><small>Only Types whose Type Ace Class Feature has been acquired are listed here.</small></div>`:'';const classStatChoice=statChoiceControl(item,e,'classes',i);
   content=`<div class="class-card-meta"><span>${esc(item.group||item.category||'SPECIALIZATION')}</span><span>${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')} · P. ${esc(item.classFeaturePage||'—')}</span></div>${description}${introduction}${roles}${skillsLine}${typeSkillMap}${chosenTypeControl}${classStatChoice}${classChoiceControl(item,e,i)}<div class="class-card-prereq"><span>ENTRY REQUIREMENTS</span><strong>${esc(item.id==='type-ace'?'Type-specific entry paths are evaluated below.':(item.prerequisites||'None'))}</strong>${unmet}${classMissing}</div>${prereqNote}${levelWarning}${coverage}<div class="class-tree-shell">${tree}</div>`;
  }else if(item){
   const category=String(item.category||item.group||type).toUpperCase();
   const summary=rulesText(item);
   const tags=(item.tags||[]).length?`<small>TAGS · ${item.tags.map(t=>'['+esc(t)+']').join(' ')}</small>`:'';
   if(type==='edges'&&item.category==='Skill'){
    const edgeIcons={'Basic Skills':'🌱','Adept Skills':'⚡','Expert Skills':'🏅','Master Skills':'👑','Skill Stunt':'🎯','Categoric Inclination':'🧭','Skill Enhancement':'✨','Virtuoso':'🎼'};
    const rankEdge=RANK_SKILL_EDGES.includes(item.name);const skillTarget=rankEdge?{label:'SKILL',hint:'Skill increased by this Edge'}:item.name==='Virtuoso'?{label:'MASTER SKILL · RANK 8',hint:'Master Skill treated as Rank 8'}:null;const skillNames=pickById(e.grantedBy,e.pick)?.skills||SKILLS.map(([name])=>name);const skillOptions=skillNames.map(name=>`<option value="${esc(name)}" ${e.skillName===name?'selected':''}>${esc(name)}</option>`).join('');
    const categoryOptions=['Body','Mind','Spirit'].map(v=>`<option value="${v}" ${e.skillCategory===v?'selected':''}>${v}</option>`).join('');const bonusSelectors=item.name==='Categoric Inclination'?`<label class="skill-edge-target"><span>SKILL CATEGORY</span><select aria-label="Category receiving the +1 Skill Check bonus" data-entry="edges" data-index="${i}" data-key="skillCategory"><option value="">Choose category…</option>${categoryOptions}</select></label>`:item.name==='Skill Enhancement'?`<div class="skill-edge-target skill-edge-double-target"><label><span>FIRST SKILL · +2</span><select aria-label="First Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameA"><option value="">Choose Skill…</option>${skillNames.map(name=>`<option value="${esc(name)}" ${e.skillNameA===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label><label><span>SECOND SKILL · +2</span><select aria-label="Second Skill receiving +2" data-entry="edges" data-index="${i}" data-key="skillNameB"><option value="">Choose Skill…</option>${skillNames.map(name=>`<option value="${esc(name)}" ${e.skillNameB===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label></div>`:'';content=`<div class="skill-edge-card-top"><span class="skill-edge-icon" aria-hidden="true">${edgeIcons[item.name]||'✦'}</span><div class="skill-edge-title"><span class="skill-edge-kicker">SKILL EDGE · ${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')}</span><small>${esc(item.activation||'STATIC')} · ${esc(item.prerequisites||'NO PREREQUISITE')}</small></div><span class="skill-edge-check" aria-label="Acquired">✓</span></div><p class="skill-edge-summary">${esc(summary)}</p>${skillTarget?`<label class="skill-edge-target"><span>${skillTarget.label}</span><select aria-label="${skillTarget.hint}" title="Choose the ${skillTarget.hint}" data-entry="edges" data-index="${i}" data-key="skillName"><option value="">Choose a Skill…</option>${skillOptions}</select></label>`:''}${bonusSelectors}<div class="skill-edge-footer"><span>REFERENCE · P. ${esc(item.sourcePage||'—')}</span><span>ACQUIRED</span></div>${warning}${levelWarning}${skillEdgeIssue?`<div class="skill-edge-invalid">${esc(skillEdgeIssue)}</div>`:''}`;
   }else{
    const elementalTypeControl=type==='edges'&&item.name==='Elemental Connection'?`<label class="skill-edge-target"><span>CONNECTED TYPE</span><select data-entry="edges" data-index="${i}" data-key="type" aria-label="Elemental Connection Type"><option value="">Choose a Type…</option>${TYPE_ACE_TYPES.map(t=>`<option value="${t}" ${e.type===t?'selected':''}>${t}</option>`).join('')}</select></label>`:'';
    content=`<div class="entry-detail"><span>${esc(category)} · ${esc(item.source==='game-of-throhs'?'GAME OF THROHS':'CORE 1.05')} · P. ${esc(item.sourcePage||'—')}</span><p>${esc(summary)}</p>${elementalTypeControl}${item.activation?`<small>ACTIVATION · ${esc(item.activation)}</small>`:''}${item.trigger?`<small>TRIGGER · ${esc(item.trigger)}</small>`:''}${item.target?`<small>TARGET · ${esc(item.target)}</small>`:''}${item.fieldStudy?`<small>FIELD OF STUDY · ${esc(item.fieldStudy)}</small>`:''}${item.choiceOptions?`<small>OPTIONS · ${esc(item.choiceOptions.map(x=>x.name+' ('+x.terrain+')').join(', '))}</small>`:''}${tags}${type==='features'?rankControl(item,e,i)+statChoiceControl(item,e,'features',i)+rulesButton(item):''}<small>PREREQUISITES · ${esc(item.prerequisites||'See source entry')}</small></div>${warning}${levelWarning}`;
   }
  }
  const header=type==='classes'?`<div class="class-entry-header"><span class="class-header-emblem" aria-hidden="true">${classIcon(item)}</span><div class="class-header-copy"><span class="class-header-index">${String(i+1).padStart(2,'0')}</span><small>ACTIVE CLASS ${String(i+1).padStart(2,'0')} · ${esc(item?.group||item?.category||'SPECIALIZATION')}</small>${item?`<strong class="entry-name">${esc(item.name)}${item.id==='type-ace'&&typeAceAcquiredSpecializations().length?` · ${esc(typeAceAcquiredSpecializations().map(x=>x.type).join(', '))}`:''}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="classes" data-index="${i}" data-key="name" placeholder="Choose a Class…" value="${esc(e.name)}">`}</div><button class="entry-remove" data-remove="classes" data-index="${i}" aria-label="Remove Class">×</button></div>`:type==='edges'?`<div class="entry-row edge-entry-row">${item?`<strong class="entry-name">${esc(item.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove Edge">×</button></div>`:`<div class="entry-row">${item?`<strong class="entry-name">${esc(item.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}${type==='features'?'':`<label class="entry-level"><span>LVL</span><input data-entry="${type}" data-index="${i}" data-key="level" type="number" min="1" title="Level acquired" value="${e.level||1}"></label>`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove ${labels[type][0]}">×</button></div>`;
  const classEntryInvalid=type==='classes'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown));const classEntryReview=type==='classes'&&item&&!check.ok&&check.unknown;
  return {category:(type==='edges'||type==='features')?(item?.category||(type==='features'?'Other':'')):'',edgeName:item?.name||'',skillName:e.skillName||'',rankTier:type==='edges'?RANK_SKILL_EDGES.indexOf(item?.name):-1,html:`<article class="entry-card ${type}-entry-card ${type==='classes'?'class-entry-card':''} ${type==='edges'&&item?.category==='Skill'?'skill-edge-entry':''} ${skillEdgeIssue?'is-invalid':''} ${warning&&!check.unknown?'has-warning':''} ${classEntryInvalid||featureEntryInvalid||edgeEntryInvalid?'is-invalid':''} ${classEntryReview||featureEntryReview?'needs-review':''}">${header}${e.grantedBy?`<p class="entry-source">GIVEN BY ${esc((listFeature(e.grantedBy)?.name||'').toUpperCase())} · NO SLOT USED</p>`:''}${content}</article>`};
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
   const invalid=item&&(requiredLevel(item)>state.level||classChoiceMissing(item,e)||statChoiceMissing(item,e)||(!check.ok&&!check.unknown));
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
function refreshPrerequisiteViews(){['classes','edges','features'].forEach(renderEntries);renderProgressionCounts();renderProfile();renderSkills();renderStats();renderDerived();}
function listFeature(id){return id?catalogFor('features').find(x=>x.id===id)||catalogFor('grantedFeatures').find(x=>x.id===id):undefined}
function rulesText(item){return String(item?.effect||item?.summary||item?.description||'').trim();}
function renderValidation(type){
 let box=$(type+'List'),issues=[];
 if(type==='edges'){const count=state.edges.filter(e=>String(e.name||'').trim()&&!e.grantedBy).length;const allowed=progressionSlots().edges;if(count!==allowed)issues.push(`Trainer Level ${state.level} grants ${allowed} Edge slots; ${count} currently entered (${count<allowed?`${allowed-count} missing`:`${count-allowed} over the limit`}).`)}
 if(type==='classes'){state.classes.forEach(e=>{const cls=catalogFor('classes').find(x=>x.name.toLowerCase()===String(e.name||'').toLowerCase());if(classChoiceMissing(cls,e))issues.push(`${cls.name}: ${classChoiceMessage(cls)}.`);if(cls&&statChoiceMissing(cls,e))issues.push(`${cls.name}: choose the Stat granted by its Class Feature.`);});const duplicates=typeAceSpecializations().map(x=>x.type).filter((t,i,a)=>a.indexOf(t)!==i);if(duplicates.length)issues.push(`Only one Type Ace specialization per Chosen Type is allowed: ${[...new Set(duplicates)].join(', ')}.`);if(state.classes.filter(e=>String(e.name||'').trim()).length>4)issues.push('A Trainer may have no more than four Class acquisitions.');issues.push(...pickIssues()); }
 if(type==='edges'){const elemental=state.edges.find(e=>String(e.name||'').toLowerCase()==='elemental connection');const mystic=state.edges.some(e=>String(e.name||'').toLowerCase()==='mystic senses');if(elemental&&!elemental.type)issues.push('Elemental Connection requires a selected Type.');if(elemental&&mystic)issues.push('Elemental Connection and Mystic Senses are mutually exclusive.')}
 if(type==='features'){
  const selected=state.features.filter(e=>String(e.name||'').trim());
  const catalogue=catalogFor('features');
  // Class Features and General Features share the four standard Feature slots.
  const unique=new Map();
  selected.forEach(e=>{
   const meta=catalogue.find(c=>c.id===e.featureId||c.name.toLowerCase()===String(e.name||'').toLowerCase());
   if(meta&&statChoiceMissing(meta,e))issues.push(`${meta.name}: choose the Stat granted by this Feature.`);
   if(meta)milestoneStatLevels(meta).filter(level=>!meta.milestoneStats.options.includes(e[`milestoneStat${level}`])).forEach(level=>issues.push(`${meta.name}: choose the Stat increased for the Level ${level} milestone.`));
   if(!e.grantedBy&&catalogFor('grantedFeatures').some(item=>item.id===featureOf(e)?.id))issues.push(`${e.name} is only given by other Features. Remove it, then choose it in the options of its Class.`);
   const key=meta?.classId==='type-ace'&&(meta.tags||[]).includes('Branch')?`${meta.id}:${e.specializationId||e.classInstanceId||e.specializationType||e.classInstanceType||'legacy'}`:String(e.featureId||meta?.id||`${String(e.name).trim().toLowerCase()}|${e.classId||e.className||''}`);
   if(!unique.has(key))unique.set(key,{entry:e,meta});
   else if(Boolean(unique.get(key).entry.grantedBy)!==Boolean(e.grantedBy)){issues.push(`${e.name} is both given by a Feature and taken with a slot.`);if(!e.grantedBy)unique.set(key,{entry:e,meta});}
  });
  // Selecting a Class automatically grants its eponymous Class Feature, except Type Ace: its root is acquired explicitly per specialization.
  state.classes.filter(e=>String(e.name||'').trim()).forEach(e=>{const cls=catalogFor('classes').find(c=>c.name.toLowerCase()===String(e.name).toLowerCase());if(cls?.id==='type-ace')return;const tree=window.PTU_CATALOG.classFeatureTrees?.[cls.id]||[];const signature=tree.map(id=>listFeature(id)).find(f=>f?.name?.toLowerCase()===cls.name.toLowerCase());if(signature&&!unique.has(signature.id))unique.set(signature.id,{entry:{name:signature.name,featureId:signature.id,classId:cls.id,className:cls.name},meta:signature});});
  const all=[...unique.values()];
  const training=all.filter(({entry,meta})=>!entry.grantedBy&&String(meta?.category||'').toLowerCase()==='training').length;
  // Each Rank uses a Feature slot (Core p. 58), except the one given by another Feature.
  const regular=all.reduce((sum,{entry,meta})=>sum+window.PTUFeatureEngine.rankOf(meta,entry)-(entry.grantedBy?1:0),0)-training;
  grantedFeatureIds().forEach((source,id)=>{if(unique.has(id))issues.push(`${listFeature(id).name} is already given by ${listFeature(source).name} and doesn't need a slot.`);});
  const allowed=progressionSlots();
  if(regular!==allowed.features)issues.push(`Trainer Level ${state.level} grants ${allowed.features} regular Feature slots (General and/or Class Features); ${regular} currently entered (${regular<allowed.features?`${allowed.features-regular} missing`:`${regular-allowed.features} over the limit`}).`);
  if(training!==allowed.trainingFeatures)issues.push(`Character creation grants ${allowed.trainingFeatures} Training Feature; ${training} currently entered (${training<allowed.trainingFeatures?`${allowed.trainingFeatures-training} missing`:`${training-allowed.trainingFeatures} over the limit`}).`);
 }
 let el=(type==='features'||type==='edges')?$(type+'Validation'):box.parentElement.querySelector('.group-validation');
 if(!el){el=document.createElement('div');el.className='group-validation validation';box.after(el)}
 el.innerHTML=issues.map(x=>`<div class="validation-item">${esc(x)}</div>`).join('');
 el.setAttribute('aria-live','polite');
}

function rulesButton(item){return `<button type="button" class="feature-rules-button" data-feature-rules="${esc(item.id)}" aria-label="Read the rules of ${esc(item.name)}">FULL RULES</button>`;}
// Full rules of a Feature, with its Move list and the Features it gives.
function featureRulesMarkup(item,nested=false){
 const cls=catalogFor('classes').find(x=>x.id===item.classId),chosen=classChoiceOptions(cls,state.classes.find(entry=>sameName(entry.name,cls?.name))).map(option=>option.name);
 const line=(label,text)=>text?`<div class="feature-rules-line"><dt>${label}</dt><dd>${esc(text)}</dd></div>`:'';
 const isRoot=cls&&sameName(cls.name,item.name);
 const options=isRoot&&cls.choice?`<h4>${esc(cls.choice.label)}</h4><ul class="feature-rules-list">${cls.choice.options.map(option=>`<li class="${chosen.includes(option.name)?'is-chosen':''}">${esc([option.name,option.ability,...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' · '))}</li>`).join('')}</ul>`:'';
 const moves=Object.entries(item.moveList||{}).map(([rank,list])=>`<h4>Rank ${rank} Moves</h4><ul class="feature-rules-list">${list.map(move=>typeof move==='string'?{move}:move).map(({move,choice})=>`<li class="${choice&&chosen.length&&!chosen.includes(choice)?'is-unavailable':''}">${esc(move)}${choice?` <small>${esc(choice)}</small>`:''}</li>`).join('')}</ul>`).join('');
 const details=(item.details||[]).map(({title,text='',items=[]})=>`<h4>${esc(title)}</h4>${text?`<p class="feature-rules-text">${esc(text)}</p>`:''}${items.length?`<dl>${items.map(entry=>`<div class="feature-rules-line"><dt>${esc(entry.name)}</dt><dd>${esc(entry.text)}</dd></div>`).join('')}</dl>`:''}`).join('');
 // Picks with their own prerequisites are a printed table; the others are already listed in the effect.
 const nameOf=condition=>listFeature(condition.feature)?.name||catalogFor('edges').find(edge=>edge.id===condition.edge)?.name||'';
 const picked=(item.picks||[]).map(pick=>({pick,options:pickOptions(pick)})),tables=picked.filter(({options})=>options.some(option=>option.requires)).map(({pick,options})=>`<h4>${esc(pick.label)}s</h4><ul class="feature-rules-list">${options.map(({id,requires=[]})=>`<li>${esc(listFeature(id).name)} <small>${esc([listFeature(id).className,requires.map(nameOf).join(', ')].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`).join('');
 const grants=[...(window.PTU_CATALOG.relations.grants?.[item.id]||[]).flatMap(grant=>grant.byChoice?(chosen.length?chosen.map(choice=>grant.byChoice[choice]):Object.values(grant.byChoice)):[grant.feature]),...picked.flatMap(({options})=>options.map(option=>option.id)).filter(id=>catalogFor('grantedFeatures').some(feature=>feature.id===id&&feature.classId===item.classId))].map(listFeature).filter(Boolean);
 return `<section class="feature-rules ${nested?'is-nested':''}"><h3>${esc(item.name)}</h3>${item.tags?.length?`<p class="feature-rules-tags">${item.tags.map(tag=>`[${esc(tag)}]`).join(' ')}</p>`:''}<dl>${line('PREREQUISITES',item.prerequisites)}${line('FREQUENCY',item.activation)}${line('TRIGGER',item.trigger)}${line('TARGET',item.target)}${line(item.effect?'EFFECT':'SUMMARY',rulesText(item))}${line('SPECIAL',item.specialRules)}${line('NOTE',item.note)}${line('SOURCE NOTE',item.dataNote)}</dl>${options}${moves}${tables}${details}<p class="feature-rules-source">${esc(item.source==='game-of-throhs'?'Game of Throhs':'Core 1.05')} · p. ${esc(item.sourcePage)}</p>${nested?'':grants.map(feature=>featureRulesMarkup(feature,true)).join('')}</section>`;
}
function openFeatureRules(id){
 const item=listFeature(id);if(!item)return;
 $('featureRulesContent').innerHTML=featureRulesMarkup(item);$('featureRulesDialog').showModal();$('featureRulesDialog').scrollTop=0;
}

function renderProfile(){
 $('name').value=state.name||'';
 const classNames=state.classes.map(x=>{const name=String(x.name||'').trim();return isTypeAceClass(x)&&typeAceAcquiredSpecializations().length?`${name} · ${typeAceAcquiredSpecializations().map(spec=>spec.type).join(', ')}`:name;}).filter(Boolean);
 $('classSubtitle').textContent=classNames.length?classNames.join(' / ').toUpperCase():'UNASSIGNED TRAINER';

 if(state.avatarData){$('avatarPreview').innerHTML=`<img src="${esc(state.avatarData)}" alt="Trainer portrait">`}else{$('avatarPreview').innerHTML='<div class="avatar-symbol">＋</div><span>SET TRAINER PORTRAIT</span>'}
 $('profileMoney').textContent='$'+Number(state.money??5000).toLocaleString('en-US');
 const summary=(items,empty)=>items.length?items.map(x=>{const meta=listFeature(x.featureId)||catalogFor('features').find(f=>f.name.toLowerCase()===String(x.name||'').toLowerCase());const specializationId=x.specializationId||x.classInstanceId;const specializationType=meta?.classId==='type-ace'&&!meta.sharedAcrossSpecializations?(x.specializationType||x.classInstanceType||state.classSpecializations.find(spec=>spec.id===specializationId)?.type):null;const ranks=window.PTUFeatureEngine.maxRank(meta)>1?` ${window.PTUFeatureEngine.rankOf(meta,x)}`:'';const label=`${String(x.name||'').trim()}${ranks}${specializationType?` · ${specializationType}`:''}`;return `<span class="summary-tag">${esc(label)}</span>`;}).join(''):`<span class="summary-empty">${empty}</span>`;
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
 grantedFeatureIds().forEach((source,id)=>{if(!hudFeatures.some(feature=>feature.featureId===id))hudFeatures.push({name:listFeature(id).name,featureId:id});});
 $('hudFeatures').innerHTML=summary(hudFeatures,'NO FEATURES SELECTED');
 $('hudEdges').innerHTML=summary(state.edges.filter(x=>String(x.name||'').trim()),'NO EDGES SELECTED');
}
function clampEquipmentCoordinate(value,fallback){
 const coordinate=Number(value);
 return Number.isFinite(coordinate)?Math.max(0,Math.min(100,coordinate)):fallback;
}
const MAX_EQUIPMENT_CARD_Y=10000;
function clampEquipmentCardY(value,fallback){
 const coordinate=Number(value);
 return Number.isFinite(coordinate)?Math.max(0,Math.min(MAX_EQUIPMENT_CARD_Y,coordinate)):fallback;
}
function createEquipmentCardId(){
 let id;
 do{id=`custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
 while(EQUIPMENT_SLOTS.some(slot=>slot.id===id)||state.equipmentLayout.customCards.some(card=>card.id===id));
 return id;
}
function getEquipmentSlotIds(){
 return getEquipmentCards().map(card=>card.id);
}
function getEquipmentCards(){
 const layout=state.equipmentLayout,hidden=new Set(layout.hiddenSlots);
 const equipmentById=new Map(state.equipmentCards.map(item=>[item.id,item]));
 const gearForSlot=id=>equipmentById.get(state.equipmentLoadout[id])||null;
 const cards=[
  ...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>{
   const equippedGear=gearForSlot(slot.id);
   return {...slot,isCustom:false,equippedGear,item:equippedGear?.name||'',
   label:layout.labels[slot.id]||slot.label,
   x:clampEquipmentCoordinate(layout.positions[slot.id]?.x,slot.x),
   y:clampEquipmentCoordinate(layout.positions[slot.id]?.y,slot.y)
   };
  }),
  ...layout.customCards.map(card=>({...card,isCustom:true,equippedGear:gearForSlot(card.id),item:gearForSlot(card.id)?.name||''}))
 ];
 const sideCounts={left:0,right:0},sideIndexes={left:0,right:0};
 cards.forEach(card=>sideCounts[card.side]++);
 const isMobile=window.matchMedia('(max-width:620px)').matches;
 return cards.map(card=>{
  const index=sideIndexes[card.side]++,count=sideCounts[card.side],saved=layout.cardPositions[card.id];
  const fallbackY=count===1?(isMobile?25:50):isMobile?8+36*index/(count-1):15+70*index/(count-1);
  const fallbackX=isMobile?(card.side==='left'?25:75):(card.side==='left'?17.5:82.5);
  return {...card,cardPosition:{x:clampEquipmentCoordinate(saved?.x,fallbackX),y:clampEquipmentCardY(saved?.y,fallbackY)},isPositioned:!!saved};
 });
}
function setSelectedEquipmentSlot(id){
 const availableIds=new Set(getEquipmentCards().map(card=>card.id));
 selectedEquipmentSlotId=availableIds.has(id)?id:null;
 document.querySelectorAll('[data-equipment-card]').forEach(card=>{
  card.classList.toggle('is-selected',card.dataset.equipmentCard===selectedEquipmentSlotId);
 });
 document.querySelectorAll('[data-equipment-socket]').forEach(node=>{
  const selected=node.dataset.equipmentSocket===selectedEquipmentSlotId;
  node.classList.toggle('is-selected',selected);
  node.setAttribute('aria-pressed',String(selected));
 });
 document.querySelectorAll('[data-equipment-link]').forEach(link=>{
  link.classList.toggle('is-selected',link.dataset.equipmentLink===selectedEquipmentSlotId);
 });
 requestAnimationFrame(renderEquipmentConnectors);
}
function normalizeEquipmentState(){
 const savedSlots=state.equipmentSlots&&typeof state.equipmentSlots==='object'&&!Array.isArray(state.equipmentSlots)?state.equipmentSlots:{};
 const legacySlotNames=new Map(EQUIPMENT_SLOTS.map(slot=>{
  const value=savedSlots[slot.id];
  const entry=value&&typeof value==='object'?value.name??value.item??value.label:value;
  return [slot.id,typeof entry==='string'||typeof entry==='number'?String(entry).trim():''];
 }));
 const savedLoadout=state.equipmentLoadout&&typeof state.equipmentLoadout==='object'&&!Array.isArray(state.equipmentLoadout)?state.equipmentLoadout:{};
 const savedEquipmentCards=Array.isArray(state.equipmentCards)?state.equipmentCards:[];
 const savedLayout=state.equipmentLayout&&typeof state.equipmentLayout==='object'&&!Array.isArray(state.equipmentLayout)?state.equipmentLayout:{};
 const silhouetteId=EQUIPMENT_SILHOUETTES.some(item=>item.id===savedLayout.silhouetteId)?savedLayout.silhouetteId:EQUIPMENT_SILHOUETTES[0].id;
 const savedPositions=savedLayout.positions&&typeof savedLayout.positions==='object'&&!Array.isArray(savedLayout.positions)?savedLayout.positions:{};
 const positions={};
 EQUIPMENT_SLOTS.forEach(slot=>{
  const saved=savedPositions[slot.id];
  if(saved&&typeof saved==='object'){
   const x=Number(saved.x),y=Number(saved.y);
   if(Number.isFinite(x)&&Number.isFinite(y))positions[slot.id]={x:clampEquipmentCoordinate(x,slot.x),y:clampEquipmentCoordinate(y,slot.y)};
  }
 });
 const savedLabels=savedLayout.labels&&typeof savedLayout.labels==='object'&&!Array.isArray(savedLayout.labels)?savedLayout.labels:{};
 const labels=Object.fromEntries(EQUIPMENT_SLOTS.flatMap(slot=>{
  const label=typeof savedLabels[slot.id]==='string'?savedLabels[slot.id].trim().slice(0,40):'';
  return label&&label!==slot.label?[[slot.id,label]]:[];
 }));
 const hiddenSlots=Array.isArray(savedLayout.hiddenSlots)?[...new Set(savedLayout.hiddenSlots.filter(id=>EQUIPMENT_SLOTS.some(slot=>slot.id===id)))]:[];
 const customCards=[],legacyCustomItems=new Map(),usedIds=new Set();
 let leftCustomCount=0,rightCustomCount=0;
 const savedCards=Array.isArray(savedLayout.customCards)?savedLayout.customCards:[];
 savedCards.filter(card=>card&&typeof card==='object').forEach((card,index)=>{
  const baseId=`custom-${index+1}`;
  let id=typeof card.id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(card.id)?card.id:baseId,suffix=1;
  while(usedIds.has(id)||EQUIPMENT_SLOTS.some(slot=>slot.id===id))id=`${baseId}-${suffix++}`;
  usedIds.add(id);
  const side=card.side==='left'||card.side==='right'?card.side:(leftCustomCount<=rightCustomCount?'left':'right');
  if(side==='left')leftCustomCount++;else rightCustomCount++;
  const legacyItem=String(card.item||'').trim();
  if(legacyItem)legacyCustomItems.set(id,legacyItem);
  customCards.push({
   id,label:String(card.label||'Equipment').trim().slice(0,40)||'Equipment',
   item:'',
   x:clampEquipmentCoordinate(card.x,50),y:clampEquipmentCoordinate(card.y,50),
   side,accent:EQUIPMENT_CARD_ACCENTS.includes(card.accent)?card.accent:EQUIPMENT_CARD_ACCENTS[index%EQUIPMENT_CARD_ACCENTS.length]
  });
 });
 if(!customCards.length&&hiddenSlots.length===EQUIPMENT_SLOTS.length)hiddenSlots.pop();
 const savedCardPositions=savedLayout.cardPositions&&typeof savedLayout.cardPositions==='object'&&!Array.isArray(savedLayout.cardPositions)?savedLayout.cardPositions:{};
 const validCardIds=new Set([...EQUIPMENT_SLOTS.map(slot=>slot.id),...customCards.map(card=>card.id)]);
 const cardPositions={};
 validCardIds.forEach(id=>{
  const saved=savedCardPositions[id];
  if(saved&&typeof saved==='object'){
   const x=Number(saved.x),y=Number(saved.y);
   if(Number.isFinite(x)&&Number.isFinite(y))cardPositions[id]={x:clampEquipmentCoordinate(x,50),y:clampEquipmentCardY(y,50)};
  }
 });
 state.equipmentLayout={positions,customCards,labels,hiddenSlots,cardPositions,silhouetteId};
 const categoryIds=[
  ...EQUIPMENT_SLOTS.filter(slot=>!hiddenSlots.includes(slot.id)).map(slot=>slot.id),
  ...customCards.map(card=>card.id)
 ];
 const validCategoryIds=new Set(categoryIds),fallbackCategoryId=categoryIds[0]||null,legacyCategories={};
 Object.entries(savedLoadout).forEach(([slotId,cardId])=>{
  if(validCategoryIds.has(slotId)&&typeof cardId==='string')legacyCategories[cardId]=slotId;
 });
 state.equipmentCards=window.PTUEquipmentEngine.normalizeCards(savedEquipmentCards,categoryIds,fallbackCategoryId,legacyCategories);
 const migratedLoadout={...savedLoadout},pendingLegacySlotItems={},pendingLegacyCustomItems=new Map();
 const legacySocketItems=[
  ...legacySlotNames,
  ...legacyCustomItems
 ];
 legacySocketItems.forEach(([slotId,name])=>{
  if(!name)return;
  if(state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){
   if(EQUIPMENT_SLOTS.some(slot=>slot.id===slotId))pendingLegacySlotItems[slotId]=name;
   else pendingLegacyCustomItems.set(slotId,name);
   return;
  }
  const id=createCustomEquipmentId();
  const categoryId=validCategoryIds.has(slotId)?slotId:fallbackCategoryId;
  state.equipmentCards.push({
   id,name:name.slice(0,60),description:'',categoryId,bonuses:[]
  });
  if(categoryId===slotId&&!migratedLoadout[slotId])migratedLoadout[slotId]=id;
 });
 state.equipmentLayout.customCards=state.equipmentLayout.customCards.map(card=>({
  ...card,item:pendingLegacyCustomItems.get(card.id)||''
 }));
 state.equipmentLoadout=window.PTUEquipmentEngine.normalizeLoadout(
  migratedLoadout,
  state.equipmentCards,
  categoryIds
 );
 state.equipmentSlots=Object.fromEntries(EQUIPMENT_SLOTS.map(slot=>[slot.id,pendingLegacySlotItems[slot.id]||'']));
 state.trainerMoves=Array.isArray(state.trainerMoves)?state.trainerMoves.filter(move=>move&&typeof move==='object').map(move=>({name:String(move.name||''),details:String(move.details||'')})):[];
 state.equipmentInventory=Array.isArray(state.equipmentInventory)?state.equipmentInventory.filter(item=>item&&typeof item==='object').map(item=>({
  name:String(item.name||''),category:INVENTORY_CATEGORIES.some(category=>category.id===item.category)?item.category:INVENTORY_CATEGORIES[0].id,
  quantity:Math.max(0,Math.min(999,Math.floor(Number(item.quantity)||0)))
 })):[];
 return Object.keys(pendingLegacySlotItems).length+pendingLegacyCustomItems.size;
}
function updateEquipmentSummary(){
 const visibleSlots=getEquipmentCards();
 const equipped=visibleSlots.filter(slot=>!!state.equipmentLoadout[slot.id]).length;
 $('equipmentSlotCount').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentSlotSummary').textContent=`${equipped} / ${visibleSlots.length} EQUIPPED`;
 $('equipmentCustomCount').textContent=`${state.equipmentLayout.customCards.length} CUSTOM`;
 $('equipmentCustomCount').hidden=state.equipmentLayout.customCards.length===0;
 getEquipmentCards().forEach(card=>{
  const equipped=!!String(card.item||'').trim();
  const selected=card.id===selectedEquipmentSlotId;
  const node=document.querySelector(`[data-equipment-socket="${card.id}"]`);
  const link=document.querySelector(`[data-equipment-link="${card.id}"]`);
  document.querySelector(`[data-equipment-card="${card.id}"]`)?.classList.toggle('is-selected',selected);
  node?.classList.toggle('is-equipped',equipped);
  node?.classList.toggle('is-selected',selected);
  node?.setAttribute('aria-pressed',String(selected));
  link?.classList.toggle('is-equipped',equipped);
  link?.classList.toggle('is-selected',selected);
 });
 requestAnimationFrame(renderEquipmentConnectors);
}
function renderEquipmentConnectors(){
 const svg=$('equipmentConnectors');
 if(!svg)return;
 const bounds=svg.getBoundingClientRect();
 if(!bounds.width||!bounds.height)return;
 const svgNS='http://www.w3.org/2000/svg';
 svg.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
 svg.replaceChildren();
 const makeSvgElement=(name,attributes)=>{
  const element=document.createElementNS(svgNS,name);
  Object.entries(attributes).forEach(([key,value])=>element.setAttribute(key,String(value)));
  return element;
 };
 svg.append(makeSvgElement('defs',{}));
 getEquipmentCards().forEach(slot=>{
  const card=document.querySelector(`[data-equipment-card="${slot.id}"]`);
  const node=document.querySelector(`[data-equipment-socket="${slot.id}"]`);
  if(!card||!node)return;
  const cardBounds=card.getBoundingClientRect(),nodeBounds=node.getBoundingClientRect();
  const nodeCenterX=nodeBounds.left+nodeBounds.width/2,nodeCenterY=nodeBounds.top+nodeBounds.height/2;
  const cardX=cardBounds.left+cardBounds.width/2,cardY=cardBounds.top+cardBounds.height/2;
  let startX=cardX,startY=cardY;
  const cardToNodeX=nodeCenterX-cardX,cardToNodeY=nodeCenterY-cardY;
  const linkEdge=Math.abs(cardToNodeX)>=Math.abs(cardToNodeY)?cardToNodeX>=0?'right':'left':cardToNodeY>=0?'bottom':'top';
  const nodeToCardX=cardX-nodeCenterX,nodeToCardY=cardY-nodeCenterY;
  const nodeSide=Math.abs(nodeToCardX)>=Math.abs(nodeToCardY)?nodeToCardX>=0?'right':'left':nodeToCardY>=0?'bottom':'top';
  card.dataset.linkEdge=linkEdge;
  if(linkEdge==='right')startX=cardBounds.right;
  else if(linkEdge==='left')startX=cardBounds.left;
  else if(linkEdge==='bottom')startY=cardBounds.bottom;
  else startY=cardBounds.top;
  startX-=bounds.left;startY-=bounds.top;
  const nodeRadius=Math.min(nodeBounds.width,nodeBounds.height)/2;
  let endX=nodeCenterX,endY=nodeCenterY;
  if(nodeSide==='right')endX+=nodeRadius;
  else if(nodeSide==='left')endX-=nodeRadius;
  else if(nodeSide==='bottom')endY+=nodeRadius;
  else endY-=nodeRadius;
  endX-=bounds.left;endY-=bounds.top;
  const deltaX=endX-startX,deltaY=endY-startY;
  const controlDistance=Math.max(18,Math.hypot(deltaX,deltaY)*.42);
  const cardDirection={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]}[linkEdge];
  const nodeDirection={right:[1,0],left:[-1,0],bottom:[0,1],top:[0,-1]}[nodeSide];
  const control1X=startX+cardDirection[0]*controlDistance,control1Y=startY+cardDirection[1]*controlDistance;
  const control2X=endX+nodeDirection[0]*controlDistance,control2Y=endY+nodeDirection[1]*controlDistance;
  const path=`M ${startX} ${startY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${endX} ${endY}`;
  const gradientId=`equipment-link-${slot.id}`;
  const isEquipped=!!String(slot.item||'').trim();
  const isSelected=slot.id===selectedEquipmentSlotId;
  const isActive=isSelected;
  const activeColor='#83e8df';
  const gradient=makeSvgElement('linearGradient',{id:gradientId,gradientUnits:'userSpaceOnUse',x1:startX,y1:startY,x2:endX,y2:endY});
  gradient.append(
   makeSvgElement('stop',{offset:'0%','stop-color':isActive?activeColor:slot.accent}),
   makeSvgElement('stop',{offset:'64%','stop-color':isActive?activeColor:'#edc995'}),
   makeSvgElement('stop',{offset:'100%','stop-color':isActive?activeColor:'#f0c382'})
  );
  svg.querySelector('defs').append(gradient);
  const group=makeSvgElement('g',{class:'equipment-connector','data-equipment-link':slot.id});
  group.classList.toggle('is-equipped',isEquipped);
  group.classList.toggle('is-selected',isSelected);
  group.append(
   makeSvgElement('path',{class:'equipment-connector-halo',d:path,stroke:`url(#${gradientId})`}),
   makeSvgElement('path',{class:'equipment-connector-line',d:path,stroke:`url(#${gradientId})`})
  );
  svg.append(group);
 });
}
function renderInventory(){
 const tabs=$('inventoryCategoryTabs'),grid=$('inventoryItemGrid');
 tabs.innerHTML=INVENTORY_CATEGORIES.map(category=>{
  const count=state.equipmentInventory.filter(item=>item.category===category.id).length;
  return `<button type="button" class="inventory-category-tab${activeInventoryCategory===category.id?' is-active':''}" role="tab" aria-selected="${activeInventoryCategory===category.id}" aria-controls="inventoryItemGrid" data-inventory-category="${category.id}"><span aria-hidden="true">${category.icon}</span>${category.label}<small>${count}</small></button>`;
 }).join('');
 const items=state.equipmentInventory.map((item,index)=>({item,index})).filter(entry=>entry.item.category===activeInventoryCategory);
 grid.innerHTML=items.length?items.map(({item,index})=>`<article class="inventory-item">
  <span class="inventory-item-icon" aria-hidden="true">${INVENTORY_CATEGORIES.find(category=>category.id===item.category)?.icon||'◆'}</span>
  <label class="inventory-item-name"><span class="visually-hidden">Item name</span><input type="text" value="${esc(item.name)}" placeholder="Item name" data-inventory-name="${index}" aria-label="Inventory item name"></label>
  <label class="inventory-quantity"><span>QTY</span><input type="number" min="0" max="999" step="1" value="${item.quantity}" data-inventory-quantity="${index}" aria-label="Quantity"></label>
  <button type="button" class="inventory-remove" data-remove-inventory-item="${index}" aria-label="Remove item">×</button>
 </article>`).join(''):'<p class="equipment-empty-state">No items in this category yet.</p>';
 renderCustomEquipmentInventory();
}
function createCustomEquipmentId(){
 let id;
 do{id=`gear-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
 while(state.equipmentCards.some(card=>card.id===id));
 return id;
}
function getCustomEquipment(id){
 return state.equipmentCards.find(card=>card.id===id)||null;
}
function renderEquipmentEditorBonuses(){
 const container=$('equipmentEditorBonuses');
 const addButton=document.querySelector('[data-add-editor-bonus]');
 if(addButton)addButton.disabled=equipmentEditorBonuses.length>=STAT_NAMES.length;
 if(!equipmentEditorBonuses.length){
  container.innerHTML='<p class="equipment-editor-no-bonuses">No Stat increases added.</p>';
  return;
 }
 container.innerHTML=equipmentEditorBonuses.map((bonus,index)=>{
  const usedStats=new Set(equipmentEditorBonuses.filter((_,otherIndex)=>otherIndex!==index).map(item=>item.stat));
  const options=STAT_NAMES.map(stat=>`<option value="${esc(stat)}" ${bonus.stat===stat?'selected':''} ${usedStats.has(stat)?'disabled':''}>${esc(stat)}</option>`).join('');
  return `<div class="equipment-editor-bonus-row" data-editor-bonus-row="${index}">
   <label><span>STAT</span><select data-equipment-editor-stat="${index}" aria-label="Stat increased">${options}</select></label>
   <label><span>INCREASE</span><input type="number" min="1" max="100" step="1" value="${bonus.value}" data-equipment-editor-value="${index}" aria-label="Increase value"></label>
   <button class="inventory-remove" type="button" data-remove-editor-bonus="${index}" aria-label="Remove Stat increase">×</button>
  </div>`;
 }).join('');
}
function openEquipmentEditor(cardId=null){
 const card=cardId?getCustomEquipment(cardId):null;
 if(cardId&&!card)return;
 if(!card&&state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS){
  alert(`A maximum of ${window.PTUEquipmentEngine.MAX_CARDS} equipment cards is supported.`);
  return;
 }
 const categories=getEquipmentCards();
 if(!categories.length){
  alert('Add or restore an equipment socket before creating a categorized card.');
  return;
 }
 equipmentEditorCardId=card?.id||null;
 equipmentEditorBonuses=card?card.bonuses.map(bonus=>({...bonus})):[];
 $('equipmentCardDialogTitle').textContent=card?'Edit Equipment':'Create Equipment';
 $('equipmentEditorName').value=card?.name||'';
 $('equipmentEditorDescription').value=card?.description||'';
 const categorySelect=$('equipmentEditorCategory');
 categorySelect.innerHTML=`<option value="">CHOOSE CATEGORY…</option>${categories.map(category=>`<option value="${category.id}">${esc(category.label)}</option>`).join('')}`;
 categorySelect.value=card?.categoryId||'';
 const equipped=!!card&&getEquipmentSlotIds().some(id=>state.equipmentLoadout[id]===card.id);
 categorySelect.disabled=equipped;
 $('equipmentEditorCategoryNote').textContent=equipped?'Unequip this card before changing its category.':'Categories follow the sockets currently on the Trainer.';
 $('equipmentEditorError').hidden=true;
 document.querySelector('.equipment-editor-save').textContent=card?'SAVE CHANGES':'SAVE EQUIPMENT';
 renderEquipmentEditorBonuses();
 $('equipmentCardDialog').showModal();
 $('equipmentEditorName').focus();
}
const equipmentCardDialog=$('equipmentCardDialog');
equipmentCardDialog.addEventListener('click',event=>{
 if(event.target===equipmentCardDialog||event.target.closest('[data-close-equipment-editor]'))equipmentCardDialog.close();
});
equipmentCardDialog.addEventListener('close',()=>{equipmentEditorCardId=null;});
equipmentCardDialog.addEventListener('click',event=>{
 const button=event.target.closest('[data-add-editor-bonus],[data-remove-editor-bonus]');
 if(!button)return;
 if(button.hasAttribute('data-add-editor-bonus')){
  const stat=STAT_NAMES.find(name=>!equipmentEditorBonuses.some(bonus=>bonus.stat===name));
  if(stat)equipmentEditorBonuses.push({stat,value:1});
 }else{
  equipmentEditorBonuses.splice(Number(button.dataset.removeEditorBonus),1);
 }
 renderEquipmentEditorBonuses();
});
equipmentCardDialog.addEventListener('change',event=>{
 const field=event.target;
 if(field.dataset.equipmentEditorStat!==undefined){
  const index=Number(field.dataset.equipmentEditorStat),bonus=equipmentEditorBonuses[index];
  if(!bonus)return;
  if(!STAT_NAMES.includes(field.value)||equipmentEditorBonuses.some((item,otherIndex)=>otherIndex!==index&&item.stat===field.value)){
   field.value=bonus.stat;return;
  }
  bonus.stat=field.value;
  renderEquipmentEditorBonuses();
  document.querySelector(`[data-equipment-editor-stat="${index}"]`)?.focus();
  return;
 }
 if(field.dataset.equipmentEditorValue!==undefined){
  const bonus=equipmentEditorBonuses[Number(field.dataset.equipmentEditorValue)],value=Number(field.value);
  if(!bonus)return;
  if(!Number.isInteger(value)||value<1||value>100){field.value=String(bonus.value);return;}
  bonus.value=value;
 }
});
$('equipmentCardForm').addEventListener('submit',event=>{
 event.preventDefault();
 const name=$('equipmentEditorName').value.trim(),description=$('equipmentEditorDescription').value.trim(),categoryId=$('equipmentEditorCategory').value;
 const error=$('equipmentEditorError');
 if(!name){error.textContent='Enter a name for this equipment.';error.hidden=false;$('equipmentEditorName').focus();return;}
 if(!getEquipmentSlotIds().includes(categoryId)){error.textContent='Choose a category that still has a visible socket.';error.hidden=false;$('equipmentEditorCategory').focus();return;}
 const current=equipmentEditorCardId?getCustomEquipment(equipmentEditorCardId):null;
 const equippedSlot=current&&getEquipmentSlotIds().find(id=>state.equipmentLoadout[id]===current.id);
 if(equippedSlot&&categoryId!==current.categoryId){error.textContent='Unequip this card before changing its category.';error.hidden=false;return;}
 const id=current?.id||createCustomEquipmentId();
 const normalized=window.PTUEquipmentEngine.normalizeCards([{
  id,name,description,categoryId,bonuses:equipmentEditorBonuses
 }],getEquipmentSlotIds(),getEquipmentSlotIds()[0])[0];
 if(current)state.equipmentCards[state.equipmentCards.indexOf(current)]=normalized;
 else state.equipmentCards.push(normalized);
 renderEquipment();renderStats();renderDerived();save();
 equipmentCardDialog.close();
 requestAnimationFrame(()=>document.querySelector(`[data-edit-custom-equipment="${id}"]`)?.focus());
});
function refreshEquipmentEffects(){
 renderEquipment();
 renderStats();
 renderDerived();
 save();
}
function equipCustomEquipment(cardId,slotId){
 const card=getCustomEquipment(cardId);
 const slot=getEquipmentCards().find(item=>item.id===slotId);
 if(!card||!card.name.trim()||!slot||card.categoryId!==slotId)return false;
 Object.keys(state.equipmentLoadout).forEach(id=>{
  if(state.equipmentLoadout[id]===cardId)state.equipmentLoadout[id]=null;
 });
 state.equipmentLoadout[slotId]=cardId;
 setSelectedEquipmentSlot(slotId);
 refreshEquipmentEffects();
 return true;
}
function renderCustomEquipmentInventory(){
 const list=$('customEquipmentList');
 if(!list)return;
 const createButton=document.querySelector('[data-add-custom-equipment]');
 if(createButton)createButton.disabled=state.equipmentCards.length>=window.PTUEquipmentEngine.MAX_CARDS;
 const categories=getEquipmentCards();
 if(!categories.length){
  list.innerHTML='<div class="custom-equipment-empty"><span aria-hidden="true">✦</span><div><strong>NO EQUIPMENT SOCKETS</strong><small>Add or restore a socket before creating categorized equipment.</small></div></div>';
  return;
 }
 list.innerHTML=categories.map(category=>{
  const cards=state.equipmentCards.filter(card=>card.categoryId===category.id);
  return `<section class="custom-equipment-category" data-equipment-category="${category.id}">
   <header class="custom-equipment-category-head"><span class="custom-equipment-category-icon" aria-hidden="true">✦</span><h3>${esc(category.label)}</h3><span>${cards.length} ${cards.length===1?'CARD':'CARDS'}</span></header>
   <div class="custom-equipment-category-cards">${cards.length?cards.map(card=>renderCustomEquipmentCard(card,categories)).join(''):'<p class="custom-equipment-category-empty">No equipment in this category yet.</p>'}</div>
  </section>`;
 }).join('');
}
function renderCustomEquipmentCard(card,categories){
 const category=categories.find(slot=>slot.id===card.categoryId);
 const equippedSlot=categories.find(slot=>state.equipmentLoadout[slot.id]===card.id);
 const canEquip=!!card.name.trim();
 const bonusContent=card.bonuses.length
  ?`<div class="custom-equipment-bonuses">${card.bonuses.map(bonus=>`<span>+${bonus.value} ${esc(bonus.stat)}</span>`).join('')}</div>`
  :'<span class="custom-equipment-no-bonuses">NO STAT INCREASES</span>';
 return `<article class="custom-equipment-card${equippedSlot?' is-equipped':''}" data-custom-equipment-card="${card.id}" data-drag-custom-equipment="${card.id}" draggable="${canEquip}" tabindex="${canEquip?'0':'-1'}" aria-label="Drag ${esc(card.name||'equipment')} onto its ${esc(category?.label||'equipment')} socket">
  <header class="custom-equipment-card-head">
   <span class="custom-equipment-emblem" aria-hidden="true">✦</span>
   <h4>${esc(card.name||'Unnamed equipment')}</h4>
   <button class="inventory-remove" type="button" data-remove-custom-equipment="${card.id}" aria-label="Delete ${esc(card.name||'equipment')}">×</button>
  </header>
  ${card.description?`<p class="custom-equipment-description">${esc(card.description)}</p>`:''}
  <footer class="custom-equipment-card-foot">
   ${bonusContent}
   <span class="custom-equipment-location${equippedSlot?' is-equipped':''}">${equippedSlot?`EQUIPPED · ${esc(equippedSlot.label.toUpperCase())}`:'IN INVENTORY'}</span>
   <button type="button" class="custom-equipment-edit" data-edit-custom-equipment="${card.id}">EDIT</button>
  </footer>
 </article>`;
}
function renderEquipmentCard(card){
 const classes=`equipment-slot-card${card.isCustom?' is-custom':''}${card.isPositioned?' is-positioned':''}${String(card.item||'').trim()?' is-equipped':''}${card.id===selectedEquipmentSlotId?' is-selected':''}`;
 const heading=equipmentLayoutEditing
  ?`<label class="equipment-card-title"><span class="visually-hidden">Equipment card label</span><input type="text" value="${esc(card.label)}" maxlength="40" data-equipment-card-label="${card.id}" aria-label="Equipment card label"></label><button type="button" class="equipment-card-drag-handle" data-drag-equipment-card="${card.id}" aria-label="Move ${esc(card.label)} card; use arrow keys to position">⠿</button><button type="button" class="equipment-card-remove" data-remove-equipment-card="${card.id}" aria-label="Remove ${esc(card.label)} card">×</button>`
  :`<span>[${esc(card.label.toUpperCase())}]</span>`;
 const equippedGearMarkup=card.equippedGear?`<div class="equipment-equipped-gear">
  <strong>${esc(card.equippedGear.name)}</strong>
  ${card.equippedGear.description?`<p>${esc(card.equippedGear.description)}</p>`:''}
  ${card.equippedGear.bonuses.length?`<div class="equipment-equipped-bonuses">${card.equippedGear.bonuses.map(bonus=>`<span>+${bonus.value} ${esc(bonus.stat)}</span>`).join('')}</div>`:''}
  <button type="button" class="equipment-unequip" data-unequip-equipment="${card.id}" aria-label="Unequip ${esc(card.equippedGear.name)} from ${esc(card.label)}" title="Unequip equipment">×</button>
 </div>`:`<div class="equipment-drop-hint" role="status" aria-label="Empty ${esc(card.label)} socket. Drag and drop equipment here." tabindex="-1">
  <strong>EMPTY SOCKET</strong>
  <span>Drag and drop gear here</span>
 </div>`;
 return `<article class="${classes}" data-equipment-card="${card.id}" data-equipment-drop-slot="${card.id}" style="--slot-accent:${card.accent};--card-x:${card.cardPosition.x}%;--card-y:${card.cardPosition.y}%">
  <div class="equipment-slot-label">${heading}</div>
  ${equippedGearMarkup}
 </article>`;
}
function updateEquipmentBoardHeight(cards,baseHeight){
 let layoutHeight=baseHeight;
 cards.forEach(card=>{
  const element=document.querySelector(`[data-equipment-card="${card.id}"]`);
  if(!element)return;
  element.style.setProperty('--card-y-rendered',`${card.cardPosition.y}%`);
  const bottom=card.cardPosition.y/100*baseHeight+element.getBoundingClientRect().height/2+12;
  layoutHeight=Math.max(layoutHeight,bottom);
 });
 layoutHeight=Math.ceil(layoutHeight);
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${layoutHeight}px`);
 cards.forEach(card=>{
  const element=document.querySelector(`[data-equipment-card="${card.id}"]`);
  if(element)element.style.setProperty('--card-y-rendered',`${card.cardPosition.y*baseHeight/layoutHeight}%`);
 });
}
function renderEquipment(){
 if(!$('equipmentLeftSlots'))return;
 const cards=getEquipmentCards();
 if(selectedEquipmentSlotId&&!cards.some(card=>card.id===selectedEquipmentSlotId))selectedEquipmentSlotId=null;
 const maxSideCount=Math.max(cards.filter(card=>card.side==='left').length,cards.filter(card=>card.side==='right').length);
 const desktopHeight=Math.max(360,110+maxSideCount*82),mobileHeight=Math.max(720,360+maxSideCount*130);
 const baseHeight=equipmentLayoutMobile?mobileHeight:desktopHeight;
 equipmentBoard.style.setProperty('--equipment-board-desktop-height',`${desktopHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-mobile-height',`${mobileHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-base-height',`${baseHeight}px`);
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${baseHeight}px`);
 const silhouette=EQUIPMENT_SILHOUETTES.find(item=>item.id===state.equipmentLayout.silhouetteId)||EQUIPMENT_SILHOUETTES[0];
 const silhouetteImage=$('equipmentSilhouette');
 silhouetteImage.src=silhouette.src;
 silhouetteImage.alt=silhouette.label;
 $('equipmentMoves').classList.toggle('is-layout-editing',equipmentLayoutEditing);
 const editorButton=$('toggleEquipmentEditor');
 editorButton.setAttribute('aria-pressed',String(equipmentLayoutEditing));
 editorButton.textContent=equipmentLayoutEditing?'DONE':'EDIT LAYOUT';
 const silhouetteChoices=$('equipmentSilhouetteChoices');
 silhouetteChoices.hidden=!equipmentLayoutEditing;
 silhouetteChoices.innerHTML=EQUIPMENT_SILHOUETTES.map((item,index)=>`<button type="button" class="equipment-silhouette-choice" data-select-equipment-silhouette="${item.id}" aria-pressed="${item.id===silhouette.id}" aria-label="Use ${esc(item.label)}"><img src="${item.src}" alt=""><span>${index===0?'A':'B'}</span></button>`).join('');
 $('addEquipmentCard').hidden=!equipmentLayoutEditing;
 $('restoreEquipmentSlots').hidden=!equipmentLayoutEditing||state.equipmentLayout.hiddenSlots.length===0;
 $('equipmentEditorHint').hidden=!equipmentLayoutEditing;
 $('equipmentLeftSlots').innerHTML=cards.filter(card=>card.side==='left').map(renderEquipmentCard).join('');
 $('equipmentRightSlots').innerHTML=cards.filter(card=>card.side==='right').map(renderEquipmentCard).join('');
 updateEquipmentBoardHeight(cards,baseHeight);
 $('equipmentSockets').innerHTML=cards.map(card=>`<button type="button" class="equipment-socket${card.isCustom?' is-custom':''}${card.id===selectedEquipmentSlotId?' is-selected':''}" style="--socket-x:${card.x}%;--socket-y:${card.y}%" data-equipment-socket="${card.id}" data-focus-equipment-slot="${card.id}" aria-pressed="${card.id===selectedEquipmentSlotId}" aria-label="${equipmentLayoutEditing?'Move':'Edit'} ${esc(card.label)} equipment node" title="${esc(card.label)}${equipmentLayoutEditing?' · drag to reposition':''}"></button>`).join('');
 $('trainerMoveList').innerHTML=state.trainerMoves.length?state.trainerMoves.map((move,index)=>`<article class="trainer-move-card">
  <div class="trainer-move-heading"><span class="trainer-move-marker" aria-hidden="true">▸</span><label><span class="visually-hidden">Move or technique name</span><input type="text" value="${esc(move.name)}" placeholder="Move or technique name" data-trainer-move-name="${index}" aria-label="Move or technique name"></label><button type="button" class="inventory-remove" data-remove-trainer-move="${index}" aria-label="Remove move">×</button></div>
  <label class="trainer-move-details"><span class="visually-hidden">Move details</span><textarea rows="2" placeholder="Type, action, range, effect…" data-trainer-move-details="${index}" aria-label="Move details">${esc(move.details)}</textarea></label>
 </article>`).join(''):'<p class="equipment-empty-state">Add Trainer Moves or techniques to keep them at hand.</p>';
 renderInventory();
 updateEquipmentSummary();
}
function render(){ $('levelDisplay').textContent=String(state.level).padStart(2,'0');renderProgressionCounts();$('experience').value=state.experience||0;$('experienceDisplay').textContent=`${state.experience||0} / 10 XP`;$('xpFill').style.width=`${Math.max(0,Math.min(10,Number(state.experience)||0))*10}%`;renderSkills();renderStats();renderDerived();['classes','edges','features'].forEach(t=>renderEntries(t));$('money').value=state.money??5000;renderProfile();renderEquipment();} 
let saveFailureReported=false;
function save(){
 TRAINER_TEXT_FIELDS.forEach(k=>{if($(k))state[k]=$(k).value});state.experience=+$('experience').value;state.money=+$('money').value;renderProfile();
 try{localStorage.setItem(TRAINER_KEY,JSON.stringify(state));saveFailureReported=false;}
 catch(error){if(!saveFailureReported){saveFailureReported=true;alert('This Trainer could not be saved in the browser: storage is full or blocked. Export the sheet to keep your changes.');}}
}
// Replaces the whole Trainer with saved or imported data. Missing fields return to their defaults.
function applyTrainerData(data){
 Object.keys(state).forEach(key=>delete state[key]);
 Object.assign(state,structuredClone(DEFAULT_STATE),data);
 state.statMilestones=state.statMilestones||{};
 normalizeClassChoices();
 normalizeTypeAceInstances();
 normalizeTrainerProgression();
 normalizeGrantedPicks();
 const pendingEquipmentMigrations=normalizeEquipmentState();
 TRAINER_TEXT_FIELDS.forEach(k=>{if($(k))$(k).value=state[k]??''});
 render();
 if(pendingEquipmentMigrations)alert(`${pendingEquipmentMigrations} legacy equipment entr${pendingEquipmentMigrations===1?'y was':'ies were'} preserved but could not be migrated because the equipment-card limit was reached. Delete some cards and reload to retry.`);
}
function load(){
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(TRAINER_KEY));}catch{}
 applyTrainerData(saved||{});
}
document.addEventListener('change',e=>{let t=e.target;if(t.dataset.pickFeature){setPick(t.dataset.pickFeature,t.dataset.pickId,Number(t.dataset.pickSlot),t.value);refreshPrerequisiteViews();save();return;}if(t.id==='hpValue'){renderDerived();save()}if(t.dataset.statMilestone){state.statMilestones=state.statMilestones||{};state.statMilestones[t.dataset.statMilestone]=t.value;renderStats();renderProgressionCounts();['classes','edges','features'].forEach(renderEntries);save()}if(t.dataset.skill){state.skills[t.dataset.skill]=t.value;renderSkills();renderDerived();refreshPrerequisiteViews();save()}if(t.dataset.stat){let n=t.dataset.stat,base=n==='HP'?10:5,extra=+t.value;state.stats[n]=base+extra;renderStats();renderDerived()}if(t.dataset.entry){const collection=state[t.dataset.entry],entry=collection[+t.dataset.index];if(t.dataset.key==='name'&&String(entry?.name||'').trim())return;entry[t.dataset.key]=t.dataset.key==='level'?Math.max(1,+t.value):t.value;if(t.dataset.entry==='classes'&&String(entry.name||'').toLowerCase()==='type ace'){const spec={id:typeAceSpecializationId(TYPE_ACE_TYPES[0]),classId:'type-ace',type:TYPE_ACE_TYPES[0]};if(!state.classSpecializations.some(x=>x.type===spec.type))state.classSpecializations.push(spec);entry.selectedSpecializationId=spec.id;}if(/^(choice|statChoice|milestoneStat)/.test(t.dataset.key)){renderStats();renderDerived();refreshPrerequisiteViews()}else if(t.dataset.key==='name'&&t.dataset.entry==='features')refreshPrerequisiteViews();else if(t.dataset.key==='name'&&(t.dataset.entry==='classes'||t.dataset.entry==='edges')){refreshPrerequisiteViews();if(t.dataset.entry==='edges'){renderSkills();renderDerived()}}else if(t.dataset.entry==='edges'&&['skillName','skillCategory','skillNameA','skillNameB','type'].includes(t.dataset.key)){refreshPrerequisiteViews();renderSkills();renderDerived()}else if(t.dataset.key==='name')renderEntries(t.dataset.entry)}save()});
document.addEventListener('input',e=>{if(e.target.id==='hpValue'){fitHpInput();const n=Number(e.target.value);if(Number.isFinite(n)){state.hp=Math.max(0,Math.min(effectiveMaxHP(),Math.floor(n)));const base=maxHP(),limit=effectiveMaxHP();$('hpCurrentSegment').style.width=`${base?state.hp/base*100:0}%`;$('hpRecoverableSegment').style.width=`${base?(limit-state.hp)/base*100:0}%`;save();}}if(e.target.id==='money'||TRAINER_TEXT_FIELDS.includes(e.target.id)){save()}});
document.addEventListener('change',e=>{let t=e.target;if(t.dataset.treeClass!==undefined&&t.value){let classEntry=state.classes[+t.dataset.treeClass],classItem=catalogFor('classes').find(x=>x.name.toLowerCase()===String(classEntry?.name||'').toLowerCase()),feature=listFeature(t.value);if(feature&&!state.features.some(x=>String(x.name||'').toLowerCase()===feature.name.toLowerCase())){const check=prereqStatus(feature);if(requiredLevel(feature)>state.level||!check.ok){alert(check.unknown?'Prerequisite requires manual review; this Feature cannot be added until its requirements are structured.':(check.reason||'Prerequisites are not met.'));t.value='';return;}state.features.push({name:feature.name,featureId:feature.id,classId:classItem?.id||'',className:classItem?.name||'',level:state.level});refreshPrerequisiteViews();save()}t.value='';}});
const equipmentWorkspace=$('dashboard');
const equipmentBoard=document.querySelector('.equipment-board');
let equipmentLayoutMobile=window.matchMedia('(max-width:620px)').matches;
if(typeof ResizeObserver==='function'){
 const equipmentResizeObserver=new ResizeObserver(()=>{
  const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
  if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
  requestAnimationFrame(renderEquipmentConnectors);
 });
 equipmentResizeObserver.observe(equipmentBoard);
}
window.addEventListener('resize',()=>{
 const isMobile=window.matchMedia('(max-width:620px)').matches;
 if(isMobile!==equipmentLayoutMobile){equipmentLayoutMobile=isMobile;renderEquipment();}
 else requestAnimationFrame(renderEquipmentConnectors);
});
const customEquipmentList=$('customEquipmentList');
let activeCustomEquipmentDragId=null;
let customEquipmentDragSource=null;
customEquipmentList.addEventListener('pointerdown',event=>{
 customEquipmentDragSource=event.target instanceof Element?event.target:null;
});
customEquipmentList.addEventListener('pointerup',()=>{customEquipmentDragSource=null;});
customEquipmentList.addEventListener('pointercancel',()=>{customEquipmentDragSource=null;});
customEquipmentList.addEventListener('dragstart',event=>{
 const card=event.target.closest('[data-drag-custom-equipment]');
 const startedOnControl=customEquipmentDragSource?.closest('button,input,textarea,select,a,[contenteditable="true"]');
 customEquipmentDragSource=null;
 if(!card||startedOnControl){event.preventDefault();return;}
 const item=getCustomEquipment(card.dataset.dragCustomEquipment);
 if(!item?.name.trim()){event.preventDefault();return;}
 activeCustomEquipmentDragId=item.id;
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',item.id);
 card.classList.add('is-dragging');
});
customEquipmentList.addEventListener('dragend',()=>{
 activeCustomEquipmentDragId=null;
 customEquipmentDragSource=null;
 customEquipmentList.querySelectorAll('.is-dragging').forEach(card=>card.classList.remove('is-dragging'));
 equipmentBoard.querySelectorAll('.is-drop-target').forEach(card=>card.classList.remove('is-drop-target'));
});
equipmentBoard.addEventListener('dragover',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 const item=getCustomEquipment(activeCustomEquipmentDragId);
 if(!item||!target||item.categoryId!==target.dataset.equipmentDropSlot)return;
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
 target.classList.add('is-drop-target');
});
equipmentBoard.addEventListener('dragleave',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 if(target&&!target.contains(event.relatedTarget))target.classList.remove('is-drop-target');
});
equipmentBoard.addEventListener('drop',event=>{
 const target=event.target.closest('[data-equipment-drop-slot]');
 const item=getCustomEquipment(activeCustomEquipmentDragId);
 if(!item||!target||item.categoryId!==target.dataset.equipmentDropSlot)return;
 event.preventDefault();
 target.classList.remove('is-drop-target');
 equipCustomEquipment(activeCustomEquipmentDragId,target.dataset.equipmentDropSlot);
});
equipmentWorkspace.addEventListener('input',event=>{
 const field=event.target;
 if(field.dataset.equipmentCardLabel!==undefined){
  const id=field.dataset.equipmentCardLabel,customCard=state.equipmentLayout.customCards.find(item=>item.id===id),slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
  if(!customCard&&!slot)return;
  const label=field.value.slice(0,40),displayLabel=label.trim()||(slot?.label||'Equipment');
  if(customCard)customCard.label=label;
  else if(label.trim()&&label.trim()!==slot.label)state.equipmentLayout.labels[id]=label.trim();
  else delete state.equipmentLayout.labels[id];
  const socket=document.querySelector(`[data-equipment-socket="${id}"]`);
  if(socket){socket.setAttribute('aria-label',`Move ${displayLabel} equipment node`);socket.title=`${displayLabel} · drag to reposition`;}
  const cardElement=field.closest('.equipment-slot-card');
  const dropHint=cardElement?.querySelector('.equipment-drop-hint');
  if(dropHint){
   dropHint.setAttribute('aria-label',`Empty ${displayLabel} socket. Drag and drop equipment here.`);
  }
  const unequipButton=cardElement?.querySelector('[data-unequip-equipment]');
  const gearName=cardElement?.querySelector('.equipment-equipped-gear>strong')?.textContent||'equipment';
  if(unequipButton)unequipButton.setAttribute('aria-label',`Unequip ${gearName} from ${displayLabel}`);
  const removeButton=cardElement?.querySelector('[data-remove-equipment-card]');
  if(removeButton)removeButton.setAttribute('aria-label',`Remove ${displayLabel} card`);
  const dragHandle=cardElement?.querySelector('[data-drag-equipment-card]');
  if(dragHandle)dragHandle.setAttribute('aria-label',`Move ${displayLabel} card; use arrow keys to position`);
  renderCustomEquipmentInventory();
  save();return;
 }
 if(field.dataset.trainerMoveName!==undefined||field.dataset.trainerMoveDetails!==undefined){
  const index=Number(field.dataset.trainerMoveName??field.dataset.trainerMoveDetails),move=state.trainerMoves[index];
  if(!move)return;
  if(field.dataset.trainerMoveName!==undefined)move.name=field.value;else move.details=field.value;
  save();return;
 }
 if(field.dataset.inventoryName!==undefined||field.dataset.inventoryQuantity!==undefined){
  const index=Number(field.dataset.inventoryName??field.dataset.inventoryQuantity),item=state.equipmentInventory[index];
  if(!item)return;
  if(field.dataset.inventoryName!==undefined)item.name=field.value;
  else item.quantity=Math.max(0,Math.min(999,Math.floor(Number(field.value)||0)));
  save();
 }
});
function setEquipmentNodePosition(id,x,y){
 const position={x:Math.round(clampEquipmentCoordinate(x,50)*10)/10,y:Math.round(clampEquipmentCoordinate(y,50)*10)/10};
 const customCard=state.equipmentLayout.customCards.find(card=>card.id===id);
 if(customCard){customCard.x=position.x;customCard.y=position.y;}
 else if(EQUIPMENT_SLOTS.some(slot=>slot.id===id))state.equipmentLayout.positions[id]=position;
 const node=document.querySelector(`[data-equipment-socket="${id}"]`);
 if(node){node.style.setProperty('--socket-x',`${position.x}%`);node.style.setProperty('--socket-y',`${position.y}%`);}
 requestAnimationFrame(renderEquipmentConnectors);
}
function setEquipmentCardPosition(id,x,y){
 const position={x:Math.round(clampEquipmentCoordinate(x,50)*10)/10,y:Math.round(clampEquipmentCardY(y,50)*10)/10};
 state.equipmentLayout.cardPositions[id]=position;
 const card=document.querySelector(`[data-equipment-card="${id}"]`);
 if(card){card.classList.add('is-positioned');card.style.setProperty('--card-x',`${position.x}%`);card.style.setProperty('--card-y',`${position.y}%`);}
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 if(Number.isFinite(baseHeight))updateEquipmentBoardHeight(getEquipmentCards(),baseHeight);
 requestAnimationFrame(renderEquipmentConnectors);
}
let activeEquipmentSocketDrag=null;
const equipmentSockets=$('equipmentSockets'),equipmentSilhouetteWrap=$('equipmentSilhouetteWrap');
equipmentSockets.addEventListener('pointerdown',event=>{
 const node=event.target.closest('[data-equipment-socket]');
 if(!equipmentLayoutEditing||!node||event.button!==0)return;
 const bounds=node.getBoundingClientRect();
 activeEquipmentSocketDrag={id:node.dataset.equipmentSocket,pointerId:event.pointerId,offsetX:event.clientX-bounds.left-bounds.width/2,offsetY:event.clientY-bounds.top-bounds.height/2,moved:false,node};
 node.setPointerCapture(event.pointerId);
 event.preventDefault();
});
equipmentSockets.addEventListener('pointermove',event=>{
 const drag=activeEquipmentSocketDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 const bounds=equipmentSilhouetteWrap.getBoundingClientRect();
 if(!bounds.width||!bounds.height)return;
 const x=clampEquipmentCoordinate((event.clientX-bounds.left-drag.offsetX)/bounds.width*100,50);
 const y=clampEquipmentCoordinate((event.clientY-bounds.top-drag.offsetY)/bounds.height*100,50);
 drag.moved=true;
 setEquipmentNodePosition(drag.id,x,y);
});
function finishEquipmentSocketDrag(event){
 const drag=activeEquipmentSocketDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 activeEquipmentSocketDrag=null;
 if(drag.node.hasPointerCapture(event.pointerId))drag.node.releasePointerCapture(event.pointerId);
 if(drag.moved)save();
}
equipmentSockets.addEventListener('pointerup',finishEquipmentSocketDrag);
equipmentSockets.addEventListener('pointercancel',finishEquipmentSocketDrag);
equipmentSockets.addEventListener('keydown',event=>{
 const node=event.target.closest('[data-equipment-socket]');
 if(!equipmentLayoutEditing||!node)return;
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 const direction=directions[event.key];
 if(!direction)return;
 event.preventDefault();
 const card=getEquipmentCards().find(item=>item.id===node.dataset.equipmentSocket);
 if(!card)return;
 const step=event.shiftKey?5:1;
 setEquipmentNodePosition(card.id,card.x+direction[0]*step,card.y+direction[1]*step);
 save();
});
let activeEquipmentCardDrag=null;
equipmentBoard.addEventListener('pointerdown',event=>{
 const handle=event.target.closest('[data-drag-equipment-card]');
 if(!equipmentLayoutEditing||!handle||event.button!==0)return;
 const card=handle.closest('.equipment-slot-card'),bounds=card.getBoundingClientRect();
 activeEquipmentCardDrag={id:card.dataset.equipmentCard,pointerId:event.pointerId,offsetX:event.clientX-bounds.left-bounds.width/2,offsetY:event.clientY-bounds.top-bounds.height/2,card,handle,moved:false};
 handle.setPointerCapture(event.pointerId);
 event.preventDefault();
});
equipmentBoard.addEventListener('pointermove',event=>{
 const drag=activeEquipmentCardDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 const boardBounds=equipmentBoard.getBoundingClientRect(),cardBounds=drag.card.getBoundingClientRect();
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 if(!boardBounds.width||!baseHeight)return;
 const minX=cardBounds.width/2/boardBounds.width*100,minY=cardBounds.height/2/baseHeight*100;
 const x=Math.max(minX,Math.min(100-minX,(event.clientX-boardBounds.left-drag.offsetX)/boardBounds.width*100));
 const y=Math.max(minY,(event.clientY-boardBounds.top-drag.offsetY)/baseHeight*100);
 drag.moved=true;
 setEquipmentCardPosition(drag.id,x,y);
});
function finishEquipmentCardDrag(event){
 const drag=activeEquipmentCardDrag;
 if(!drag||drag.pointerId!==event.pointerId)return;
 activeEquipmentCardDrag=null;
 if(drag.handle.hasPointerCapture(event.pointerId))drag.handle.releasePointerCapture(event.pointerId);
 if(drag.moved)save();
}
equipmentBoard.addEventListener('pointerup',finishEquipmentCardDrag);
equipmentBoard.addEventListener('pointercancel',finishEquipmentCardDrag);
equipmentBoard.addEventListener('keydown',event=>{
 const handle=event.target.closest('[data-drag-equipment-card]');
 if(!equipmentLayoutEditing||!handle)return;
 const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},direction=directions[event.key];
 if(!direction)return;
 event.preventDefault();
 const card=handle.closest('.equipment-slot-card'),cardBounds=card.getBoundingClientRect(),boardBounds=equipmentBoard.getBoundingClientRect();
 const baseHeight=Number.parseFloat(equipmentBoard.style.getPropertyValue('--equipment-board-base-height'));
 const minX=cardBounds.width/2/boardBounds.width*100,minY=cardBounds.height/2/baseHeight*100,step=event.shiftKey?5:1;
 const position=getEquipmentCards().find(item=>item.id===card.dataset.equipmentCard)?.cardPosition;
 if(!position)return;
 const x=position.x+direction[0]*step,y=position.y+direction[1]*step;
 setEquipmentCardPosition(card.dataset.equipmentCard,Math.max(minX,Math.min(100-minX,x)),Math.max(minY,Math.min(100-minY,y)));
 save();
});
equipmentWorkspace.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 if(button.hasAttribute('data-add-custom-equipment')){
  openEquipmentEditor();return;
 }
 if(button.dataset.editCustomEquipment!==undefined){
  openEquipmentEditor(button.dataset.editCustomEquipment);return;
 }
 if(button.dataset.unequipEquipment!==undefined){
  const slotId=button.dataset.unequipEquipment,cardId=state.equipmentLoadout[slotId];
  if(!cardId)return;
  state.equipmentLoadout[slotId]=null;
  setSelectedEquipmentSlot(null);
  refreshEquipmentEffects();
  document.querySelector(`[data-drag-custom-equipment="${cardId}"]`)?.focus();
  return;
 }
 if(button.dataset.removeCustomEquipment!==undefined){
  const id=button.dataset.removeCustomEquipment;
  state.equipmentCards=state.equipmentCards.filter(card=>card.id!==id);
  Object.keys(state.equipmentLoadout).forEach(slotId=>{
   if(state.equipmentLoadout[slotId]===id)state.equipmentLoadout[slotId]=null;
  });
  refreshEquipmentEffects();return;
 }
 if(button.dataset.inventoryCategory){
  activeInventoryCategory=button.dataset.inventoryCategory;
  renderInventory();return;
 }
 if(button.dataset.focusEquipmentSlot){
  if(!equipmentLayoutEditing){
   const card=document.querySelector(`[data-equipment-card="${button.dataset.focusEquipmentSlot}"]`);
   (card?.querySelector('[data-unequip-equipment]')||card?.querySelector('.equipment-drop-hint'))?.focus();
  }
  return;
 }
 if(button.hasAttribute('data-toggle-equipment-editor')){
  equipmentLayoutEditing=!equipmentLayoutEditing;renderEquipment();return;
 }
 if(button.dataset.selectEquipmentSilhouette){
  if(!EQUIPMENT_SILHOUETTES.some(item=>item.id===button.dataset.selectEquipmentSilhouette))return;
  state.equipmentLayout.silhouetteId=button.dataset.selectEquipmentSilhouette;
  renderEquipment();save();
  document.querySelector(`[data-select-equipment-silhouette="${state.equipmentLayout.silhouetteId}"]`)?.focus();
  return;
 }
 if(button.hasAttribute('data-add-equipment-card')){
  const customCards=state.equipmentLayout.customCards,index=customCards.length;
  const leftCount=getEquipmentCards().filter(card=>card.side==='left').length,rightCount=getEquipmentCards().length-leftCount;
  const column=leftCount<=rightCount?'left':'right';
  const id=createEquipmentCardId();
  customCards.push({
   id,label:'New Gear',item:'',x:index%2===0?38:62,y:Math.min(90,34+Math.floor(index/2)*12),
   side:column,accent:EQUIPMENT_CARD_ACCENTS[index%EQUIPMENT_CARD_ACCENTS.length]
  });
  state.equipmentLoadout[id]=null;
  renderEquipment();save();
  document.querySelector(`[data-equipment-card-label="${id}"]`)?.focus();
  return;
 }
 if(button.hasAttribute('data-restore-equipment-slots')){
  state.equipmentLayout.hiddenSlots=[];
  renderEquipment();save();return;
 }
 if(button.dataset.removeEquipmentCard!==undefined){
  const id=button.dataset.removeEquipmentCard,slot=EQUIPMENT_SLOTS.find(item=>item.id===id);
  const categoryCards=state.equipmentCards.filter(card=>card.categoryId===id);
  const pendingLegacyItem=slot?state.equipmentSlots[id]:state.equipmentLayout.customCards.find(card=>card.id===id)?.item;
  if(pendingLegacyItem){
   alert('This socket contains legacy equipment that is waiting to be migrated. Delete some equipment cards and reload before removing this socket.');
   return;
  }
  if(categoryCards.length){
   alert(`Move or delete all ${categoryCards.length} card${categoryCards.length===1?'':'s'} in ${slot?.label||state.equipmentLayout.customCards.find(card=>card.id===id)?.label||'this'} category before removing this socket.`);
   return;
  }
  if(getEquipmentCards().length<=1){alert('At least one equipment socket must remain visible.');return;}
  if(slot){
   state.equipmentSlots[id]='';
   state.equipmentLayout.hiddenSlots=[...new Set([...state.equipmentLayout.hiddenSlots,id])];
   delete state.equipmentLayout.labels[id];
   delete state.equipmentLayout.positions[id];
  }else state.equipmentLayout.customCards=state.equipmentLayout.customCards.filter(card=>card.id!==id);
  delete state.equipmentLoadout[id];
  delete state.equipmentLayout.cardPositions[id];
  renderEquipment();save();return;
 }
 if(button.hasAttribute('data-add-trainer-move')){
  state.trainerMoves.push({name:'',details:''});renderEquipment();save();
  document.querySelector(`[data-trainer-move-name="${state.trainerMoves.length-1}"]`)?.focus();return;
 }
 if(button.dataset.removeTrainerMove!==undefined){
  state.trainerMoves.splice(Number(button.dataset.removeTrainerMove),1);renderEquipment();save();return;
 }
 if(button.hasAttribute('data-add-inventory-item')){
  state.equipmentInventory.push({name:'',category:activeInventoryCategory,quantity:1});renderEquipment();save();
  document.querySelector(`[data-inventory-name="${state.equipmentInventory.length-1}"]`)?.focus();return;
 }
 if(button.dataset.removeInventoryItem!==undefined){
  state.equipmentInventory.splice(Number(button.dataset.removeInventoryItem),1);renderEquipment();save();
 }
});
document.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target:null;
 if(!target)return;
 if(target.closest('[data-unequip-equipment]'))return;
 const node=target.closest('[data-equipment-socket]');
 const card=target.closest('[data-equipment-card]');
 const slotId=node?.dataset.equipmentSocket||card?.dataset.equipmentCard;
 if(slotId){setSelectedEquipmentSlot(slotId);return;}
 if(selectedEquipmentSlotId!==null)setSelectedEquipmentSlot(null);
});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.skillRank){const skill=b.dataset.skillRank,index=Number(b.dataset.rankIndex);if(!SKILLS.some(([name])=>name===skill)||!Number.isInteger(index)||index<0||index>=RANKS.length)return;state.skills[skill]=RANKS[index];renderSkills();renderDerived();refreshPrerequisiteViews();save();return;}if(b.dataset.classTab!==undefined){selectedClassIndex=Number(b.dataset.classTab);renderEntries('classes');return;}if(b.dataset.typeAceRoot!==undefined){const classIndex=Number(b.dataset.typeAceRoot),entry=typeAceEntryFor(classIndex),spec=typeAceCurrentSpecialization(classIndex),root=listFeature('type-ace-type-ace');if(entry&&spec&&root){const ownedIndex=state.features.findIndex(f=>f.featureId===root.id&&(f.specializationId===spec.id||f.classInstanceId===spec.id));if(ownedIndex>=0)state.features.splice(ownedIndex,1);else state.features.push({name:root.name,featureId:root.id,classId:'type-ace',className:'Type Ace',specializationId:spec.id,specializationType:spec.type,classInstanceId:spec.id,classInstanceType:spec.type,level:state.level});refreshPrerequisiteViews();save();}return;}if(b.dataset.typeAceType){const classIndex=Number(b.dataset.typeAceClass),entry=typeAceEntryFor(classIndex),targetType=b.dataset.typeAceType;if(entry&&TYPE_ACE_TYPES.includes(targetType)){let spec=typeAceSpecializations().find(x=>x.type===targetType);if(!spec){spec={id:typeAceSpecializationId(targetType),classId:'type-ace',type:targetType};state.classSpecializations.push(spec);}entry.selectedSpecializationId=spec.id;state.selectedTypeAceSpecializationId=spec.id;selectedClassIndex=classIndex;refreshPrerequisiteViews();save();}return;}if(b.dataset.featureRules){openFeatureRules(b.dataset.featureRules);return;}if(b.dataset.rankStep){stepFeatureRank(Number(b.dataset.index),Number(b.dataset.rankStep));refreshPrerequisiteViews();save();return;}if(b.dataset.treeAdd){const classIndex=Number(b.dataset.treeClass),classEntry=state.classes[classIndex],classItem=catalogFor('classes').find(x=>x.name.toLowerCase()===String(classEntry?.name||'').toLowerCase()),feature=listFeature(b.dataset.treeAdd);if(classItem&&feature){const typeAceEntry=classItem.id==='type-ace'?typeAceEntryFor(classIndex):null;const spec=typeAceEntry?typeAceCurrentSpecialization(classIndex):null;const specializationId=spec?.id||null;const specializationType=spec?.type||null;const duplicate=classItem.id==='type-ace'?typeAceFeatureIsDuplicate(feature,specializationId):state.features.some(x=>x.featureId===feature.id||String(x.name||'').toLowerCase()===feature.name.toLowerCase());const status=classItem.id==='type-ace'?typeAceNodeStatus(feature,spec):prereqStatus(feature);if(!duplicate&&requiredLevel(feature)<=state.level&&(status.ok||status.unknown)){state.features.push({name:feature.name,featureId:feature.id,classId:classItem.id,className:classItem.name,...(spec&&!typeAceFeatureIsShared(feature)?{specializationId,specializationType,classInstanceId:specializationId,classInstanceType:specializationType}:{}),level:state.level});refreshPrerequisiteViews();save();}}return;}if(b.dataset.statStep){const n=b.dataset.statStep,base=n==='HP'?10:5,delta=Number(b.dataset.delta)||0,used=allocatedStatPoints(),extra=allocatedStatExtra(n),budget=statBudget(),maxPerStat=5+budget-10;if(delta>0&& (extra>=maxPerStat||used>=budget))return;if(delta<0&&extra<=0)return;state.stats[n]=base+extra+delta;renderStats();renderDerived();save()}if(b.dataset.xpStep){const delta=Number(b.dataset.xpStep);let xp=Math.max(0,Math.min(9,Number(state.experience)||0));if(delta>0){if(xp===9){if(state.level<50){state.level++;xp=0}else xp=9}else xp++}else{if(xp===0){if(state.level>1){state.level--;xp=9}else xp=0}else xp--}state.experience=xp;render();renderDerived();refreshPrerequisiteViews();save()}if(b.dataset.featureAdd!==undefined){const field=$('featureToAdd'),value=String(field?.value||'').trim();const item=catalogFor('features').find(x=>(x.category||'').toLowerCase()!=='class feature'&&x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(state.features.some(entry=>String(entry.featureId||'').toLowerCase()===item.id.toLowerCase()||String(entry.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.features.push({name:item.name,featureId:item.id,level:state.level});refreshPrerequisiteViews();save();return;}if(b.dataset.edgeAdd!==undefined){const field=$('edgeToAdd'),value=String(field?.value||'').trim();const item=catalogFor('edges').find(x=>x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(item.name==='Elemental Connection'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='mystic senses')){alert('Elemental Connection is mutually exclusive with Mystic Senses.');field?.focus();return;}if(item.name==='Mystic Senses'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='elemental connection')){alert('Mystic Senses is mutually exclusive with Elemental Connection.');field?.focus();return;}const rankSkillEdge=RANK_SKILL_EDGES.includes(item.name);if(!rankSkillEdge&&state.edges.some(edge=>String(edge.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.edges.push({name:item.name});refreshPrerequisiteViews();save();return;}if(b.dataset.add){if(b.dataset.add==='classes'&&state.classes.length>=4){alert('A Trainer has four Class slots. Remove a Class acquisition before adding another.');return;}state[b.dataset.add].push(b.dataset.add==='edges'?{name:''}:{name:'',level:state.level});if(b.dataset.add==='classes')selectedClassIndex=state.classes.length-1;renderEntries(b.dataset.add);save()}if(b.dataset.remove){const removedType=b.dataset.remove,removedIndex=Number(b.dataset.index);const removedEntry=state[removedType][removedIndex];state[removedType].splice(removedIndex,1);if(removedType==='classes'){if(isTypeAceClass(removedEntry)){const ids=new Set(typeAceSpecializations().map(x=>x.id));state.features=state.features.filter(f=>!(f.classId==='type-ace'||String(f.className||'').toLowerCase()==='type ace'||ids.has(f.specializationId)));state.classSpecializations=[];state.selectedTypeAceSpecializationId=null;}if(selectedClassIndex===removedIndex)selectedClassIndex=Math.min(removedIndex,state.classes.length-1);else if(selectedClassIndex>removedIndex)selectedClassIndex--;selectedClassIndex=Math.max(0,selectedClassIndex);}if(removedType==='classes'||removedType==='features'||removedType==='edges'){prunePicks();refreshPrerequisiteViews();}else renderEntries(removedType);if(removedType==='edges'){renderSkills();renderDerived()}save()}if(b.dataset.removeFeature!==undefined){state.features.splice(+b.dataset.removeFeature,1);prunePicks();refreshPrerequisiteViews();save()}if(b.dataset.resource){let k=b.dataset.resource;state[k]=Math.max(0,Math.min(apMax(),state[k]+(+b.dataset.delta)));renderDerived();save()}if(b.id==='injuryPlus'||b.id==='injuryMinus'){state.injuries=Math.max(0,Math.min(9,state.injuries+(b.id==='injuryPlus'?1:-1)));renderDerived();save()}if(b.id==='resetBtn'&&confirm('Reset this Trainer profile?')){localStorage.removeItem(TRAINER_KEY);location.reload()}if(b.id==='exportBtn'){save();let blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ptu-trainer.json';a.click();URL.revokeObjectURL(a.href)}});
$('importInput').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 const previous=structuredClone(state);
 try{
  const data=JSON.parse(await file.text());
  if(!data?.skills||!data.stats)throw Error('Invalid PTU Trainer file');
  applyTrainerData(data);save();
 }catch(err){applyTrainerData(previous);alert('Could not import file: '+err.message)}
 e.target.value='';
});
$('portraitInput').addEventListener('change',async e=>{
 const dataUrl=await compressImage(e.target.files?.[0],800,1000);e.target.value='';if(!dataUrl)return;
 state.avatarData=dataUrl;renderProfile();save();
});


$('wallpaperBtn').addEventListener('click',()=>{$('wallpaperDialog').showModal();renderWallpaperCatalog($('wallpaperSearch')?.value||'');});
$('wallpaperSearch').addEventListener('input',e=>renderWallpaperCatalog(e.target.value));
$('wallpaperInput').addEventListener('change',async e=>{await readWallpaper(e.target.files?.[0]);e.target.value='';});
$('wallpaperIntensity').addEventListener('input',e=>{wallpaper.opacity=Number(e.target.value);applyWallpaper();saveWallpaper();});
$('wallpaperReset').addEventListener('click',()=>{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};applyWallpaper();localStorage.removeItem(WALLPAPER_KEY);});
renderWallpaperCatalog();
loadWallpaper();

const pokemonParty=JSON.parse($('pokemonPartyData').textContent);
const pokemonById=new Map(pokemonParty.pokemon.map(pokemon=>[pokemon.id,pokemon]));
let selectedPartyPokemonId=pokemonParty.selectedPokemonId;
const pokemonStorageCapacity=Math.max(1,Math.floor(Number(pokemonParty.storageCapacity)||30));
let selectedStorageBoxIndex=0;
function pokemonStorageBoxCount(){return Math.max(1,Math.ceil(pokemonParty.storage.length/pokemonStorageCapacity));}
function pokemonStorageBoxLabel(index){return index===0?pokemonParty.storageBox:`BOX ${index+1}`;}
function renderPokemonStorage(){
 const boxCount=pokemonStorageBoxCount();
 selectedStorageBoxIndex=Math.min(selectedStorageBoxIndex,boxCount-1);
 const boxLabel=pokemonStorageBoxLabel(selectedStorageBoxIndex);
 const storageStart=selectedStorageBoxIndex*pokemonStorageCapacity;
 const boxPokemon=pokemonParty.storage.slice(storageStart,storageStart+pokemonStorageCapacity);
 $('pokemonStorageTabs').innerHTML=Array.from({length:boxCount},(_,index)=>{
  const label=pokemonStorageBoxLabel(index),selected=index===selectedStorageBoxIndex;
  return `<button class="pokemon-storage-tab ${selected?'is-active':''}" type="button" role="tab" id="pokemonStorageTab-${index}" aria-selected="${selected}" aria-controls="pokemonStorageList" tabindex="${selected?'0':'-1'}" data-storage-box="${index}">${esc(label)}</button>`;
 }).join('');
 $('pokemonStorageList').setAttribute('aria-labelledby',`pokemonStorageTab-${selectedStorageBoxIndex}`);
 $('pokemonStorageList').dataset.storageDropBox=String(selectedStorageBoxIndex);
 $('storageBoxName').textContent=boxLabel;
 $('storageSummary').textContent=`${boxPokemon.length} / ${pokemonStorageCapacity}`;
 $('storageCount').textContent=`${boxPokemon.length} / ${pokemonStorageCapacity} (${boxLabel})`;
 $('pokemonStorageList').innerHTML=boxPokemon.map((id,index)=>{
  const pokemon=pokemonById.get(id);
  if(!pokemon)return '';
  return `<button class="pokemon-storage-entry" type="button" draggable="true" data-drag-storage-pokemon="${esc(pokemon.id)}" data-storage-pokemon-slot="${storageStart+index}" data-select-party-pokemon="${esc(pokemon.id)}" aria-label="Drag ${esc(pokemon.name)} to the party, or click to inspect, level ${pokemon.level}"><span class="storage-mon-mark" aria-hidden="true">${esc(pokemon.name.slice(0,1))}</span><strong>${esc(pokemon.name)}</strong><small>Lv.${esc(pokemon.level)}</small></button>`;
 }).join('')||'<p class="pokemon-storage-empty">No Pokémon currently listed in this box.</p>';
}
function pokemonTypeTag(type){return `<span class="pokemon-type-tag type-${esc(type).toLowerCase()}">${esc(type)}</span>`;}
function pokemonDisplayName(pokemon){return pokemon.name.toLowerCase().replace(/\b[a-z]/g,letter=>letter.toUpperCase());}
function renderHudParty(){
 const capacity=pokemonParty.partyLimit;
 const slots=Array.from({length:capacity},(_,index)=>pokemonById.get(pokemonParty.activeParty[index])||null);
 const active=slots.filter(Boolean);
 $('hudPartyCount').textContent=String(active.length);
 $('hudPartyList').innerHTML=slots.map((pokemon,index)=>{
  if(!pokemon)return `<button class="hud-party-card is-empty" type="button" data-add-from-storage aria-label="Add a Pokémon from storage to party slot ${index+1}" ${pokemonParty.storage.length&&active.length<capacity?'':'disabled'}><span class="hud-party-art is-empty" aria-hidden="true">＋</span><span class="hud-party-copy"><strong>EMPTY SLOT</strong><small>ADD POKÉMON</small></span></button>`;
  const name=pokemonDisplayName(pokemon);
  return `<button class="hud-party-card ${pokemon.id===selectedPartyPokemonId?'is-selected':''}" type="button" data-hud-party-pokemon="${esc(pokemon.id)}" aria-pressed="${pokemon.id===selectedPartyPokemonId}" aria-label="Select ${esc(name)}, level ${esc(pokemon.level)}"><span class="hud-party-art type-${esc(pokemon.types[0]).toLowerCase()}" aria-hidden="true">${esc(name.slice(0,1))}</span><span class="hud-party-copy"><strong>${esc(name)}</strong><small>Lv. ${esc(pokemon.level)}</small><span class="hud-party-tags">${pokemon.types.map(pokemonTypeTag).join('')}</span></span></button>`;
 }).join('')||'<p class="hud-party-empty">No Pokémon in the active party.</p>';
}
function addPartyPokemonFromStorage(){
 if(!pokemonParty.storage.length||pokemonParty.activeParty.length>=pokemonParty.partyLimit)return;
 const storageIndex=selectedStorageBoxIndex*pokemonStorageCapacity;
 const addedId=pokemonParty.storage[storageIndex];
 if(!pokemonById.has(addedId))return;
 pokemonParty.storage.splice(storageIndex,1);
 pokemonParty.activeParty.push(addedId);
 pokemonParty.capturedCount=pokemonParty.storage.length;
 selectedPartyPokemonId=addedId;
 renderPokemonParty();
}
function pokemonStorageDropIndex(boxIndex){
 if(!Number.isInteger(boxIndex)||boxIndex<0||boxIndex>=pokemonStorageBoxCount())return null;
 const boxStart=boxIndex*pokemonStorageCapacity;
 const boxLength=Math.max(0,Math.min(pokemonStorageCapacity,pokemonParty.storage.length-boxStart));
 if(boxLength<pokemonStorageCapacity)return boxStart+boxLength;
 return pokemonParty.storage.length;
}
function movePokemonFromStorageToParty(pokemonId,slotIndex){
 const storageIndex=pokemonParty.storage.indexOf(pokemonId);
 if(storageIndex<0||!Number.isInteger(slotIndex)||slotIndex<0||slotIndex>=pokemonParty.partyLimit)return false;
 const displacedPokemonId=pokemonParty.activeParty[slotIndex];
 if(displacedPokemonId){
  pokemonParty.storage[storageIndex]=displacedPokemonId;
  pokemonParty.activeParty[slotIndex]=pokemonId;
 }else{
  if(slotIndex!==pokemonParty.activeParty.length||pokemonParty.activeParty.length>=pokemonParty.partyLimit)return false;
  pokemonParty.storage.splice(storageIndex,1);
  pokemonParty.activeParty.push(pokemonId);
 }
 pokemonParty.capturedCount=pokemonParty.storage.length;
 selectedPartyPokemonId=pokemonId;
 renderPokemonParty();
 return true;
}
function movePokemonFromPartyToStorage(pokemonId,boxIndex){
 const partyIndex=pokemonParty.activeParty.indexOf(pokemonId);
 const storageIndex=pokemonStorageDropIndex(boxIndex);
 if(partyIndex<0||storageIndex===null)return false;
 pokemonParty.activeParty.splice(partyIndex,1);
 pokemonParty.storage.splice(storageIndex,0,pokemonId);
 pokemonParty.capturedCount=pokemonParty.storage.length;
 if(selectedPartyPokemonId===pokemonId&&pokemonParty.activeParty.length){
  selectedPartyPokemonId=pokemonParty.activeParty[Math.min(partyIndex,pokemonParty.activeParty.length-1)];
 }
 selectedStorageBoxIndex=Math.min(Math.floor(storageIndex/pokemonStorageCapacity),pokemonStorageBoxCount()-1);
 renderPokemonParty();
 return true;
}
function swapPokemonInParty(pokemonId,slotIndex){
 const sourceIndex=pokemonParty.activeParty.indexOf(pokemonId);
 const targetId=pokemonParty.activeParty[slotIndex];
 if(sourceIndex<0||!Number.isInteger(slotIndex)||slotIndex<0||slotIndex>=pokemonParty.activeParty.length||!targetId||targetId===pokemonId)return false;
 pokemonParty.activeParty[sourceIndex]=targetId;
 pokemonParty.activeParty[slotIndex]=pokemonId;
 renderPokemonParty();
 return true;
}
function swapPokemonInStorage(pokemonId,storageIndex){
 const sourceIndex=pokemonParty.storage.indexOf(pokemonId);
 const targetId=pokemonParty.storage[storageIndex];
 if(sourceIndex<0||!Number.isInteger(storageIndex)||storageIndex<0||storageIndex>=pokemonParty.storage.length||!targetId||targetId===pokemonId)return false;
 pokemonParty.storage[sourceIndex]=targetId;
 pokemonParty.storage[storageIndex]=pokemonId;
 renderPokemonParty();
 return true;
}
function renderPokemonParty(){
 const selected=pokemonById.get(selectedPartyPokemonId)||pokemonById.get(pokemonParty.activeParty[0]);
 if(!selected)return;
 selectedPartyPokemonId=selected.id;
 const active=pokemonParty.activeParty;
 const capacity=pokemonParty.partyLimit;
 const activeCount=active.length;
 $('partyCount').textContent=`${activeCount} / ${capacity} POKÉMON`;
 $('partyDeckCount').textContent=`(${activeCount} / ${capacity})`;
 $('selectedPokemonName').textContent=selected.name;
 $('dossierPokemonName').textContent=selected.name;
 $('partyDeckSlots').innerHTML=Array.from({length:capacity},(_,index)=>{
  const pokemonId=active[index],pokemon=pokemonById.get(pokemonId);
  if(!pokemon)return `<button class="party-deck-slot is-empty" type="button" data-party-drop-slot="${index}" data-add-from-storage aria-label="Drop a Pokémon from storage here, or click to add one to party slot ${index+1}"><span class="party-empty-plus">＋</span><span class="party-empty-copy">DROP FROM STORAGE</span></button>`;
  const name=pokemonDisplayName(pokemon);
  return `<button class="party-deck-slot ${pokemon.id===selected.id?'is-selected':''}" type="button" draggable="true" data-drag-party-pokemon="${esc(pokemon.id)}" data-party-drop-slot="${index}" data-select-party-pokemon="${esc(pokemon.id)}" aria-pressed="${pokemon.id===selected.id}" aria-label="Drag ${esc(name)} to storage, or click to select, level ${esc(pokemon.level)}"><span class="party-slot-art" aria-hidden="true">${esc(name.slice(0,1))}</span><span class="party-slot-copy"><strong>${esc(name)}</strong><small>Lv. ${esc(pokemon.level)} · ${esc(pokemon.gender)} · ${esc(pokemon.nickname)}</small><small>HP: ${esc(pokemon.hp)}/${esc(pokemon.maxHp)} · Held: ${esc(pokemon.heldItem)}</small><span class="party-slot-tags">${pokemon.types.map(pokemonTypeTag).join('')}</span></span><span class="party-capture-mark" aria-hidden="true">●</span></button>`;
 }).join('');
 const statNames=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
 const statValues=statNames.map(name=>Number(selected.stats?.[name])||0);
 const radarPoints=statValues.map((value,index)=>{
  const angle=(Math.PI*2*index/statNames.length)-Math.PI/2,radius=18+Math.max(0,Math.min(1,value/20))*33;
  return `${(65+Math.cos(angle)*radius).toFixed(1)},${(65+Math.sin(angle)*radius).toFixed(1)}`;
 }).join(' ');
 const radarAxes=statNames.map((name,index)=>{
  const angle=(Math.PI*2*index/statNames.length)-Math.PI/2,x=65+Math.cos(angle)*57,y=65+Math.sin(angle)*57;
  const labelX=65+Math.cos(angle)*69,labelY=65+Math.sin(angle)*69;
  return `<line x1="65" y1="65" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/><text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}">${esc(name==='Special Attack'?'Sp.Atk':name==='Special Defense'?'Sp.Def':name)}</text>`;
 }).join('');
 $('pokemonDossier').innerHTML=`<div class="pokemon-profile-main"><div class="pokemon-art-placeholder" role="img" aria-label="Placeholder for ${esc(selected.name)} splash art"><span class="pokemon-art-glow" aria-hidden="true"></span><span class="pokemon-art-mark" aria-hidden="true">${esc(selected.name.slice(0,1))}</span><small>POKÉMON ARTWORK<br>PLACEHOLDER</small></div><div class="pokemon-profile-info"><h3>${esc(selected.name)}</h3><strong class="pokemon-profile-subtitle">(${esc(selected.nickname.toUpperCase())}) · LV. ${esc(selected.level)}</strong><span class="pokemon-species-line">${esc(selected.species||'Pokémon')}</span><div class="pokemon-profile-facts"><span>Type: ${selected.types.map(pokemonTypeTag).join(' ')}</span><span>Nature: ${esc(selected.nature)} · Ability: ${esc(selected.ability)}</span><span>HP: ${esc(selected.hp)} / ${esc(selected.maxHp)} · Injuries: ${esc(selected.injuries)} / 5 · Held Item: ${esc(selected.heldItem)}</span></div></div><div class="pokemon-stat-visual"><svg class="pokemon-stat-radar" viewBox="0 0 130 130" role="img" aria-label="Base stat profile for ${esc(selected.name)}"><g class="pokemon-radar-grid"><polygon points="65,48 79.7,56.5 79.7,73.5 65,82 50.3,73.5 50.3,56.5"/><polygon points="65,31 94.4,48 94.4,82 65,99 35.6,82 35.6,48"/><polygon points="65,14 109.2,39.5 109.2,90.5 65,116 20.8,90.5 20.8,39.5"/></g><g class="pokemon-radar-axes">${radarAxes}</g><polygon class="pokemon-radar-value" points="${radarPoints}"/></svg></div><div class="pokemon-stat-bars">${statNames.map((name,index)=>`<div class="pokemon-stat-row"><strong>${esc(name==='Special Attack'?'SP. ATK':name==='Special Defense'?'SP. DEF':name.toUpperCase())}:</strong><span><i style="--stat-level:${Math.max(4,Math.min(100,statValues[index]*5))}%"></i></span><b>${esc(statValues[index])}</b></div>`).join('')}</div></div><div class="pokemon-derived"><h3>DERIVED CAPABILITIES (PTU MANUAL RULES)</h3><p>${selected.capabilities.map(esc).join(' &nbsp;|&nbsp; ')}</p></div>`;
 $('pokemonMoveGrid').innerHTML=selected.moves.map((move,index)=>`<article class="pokemon-move-card"><span class="pokemon-move-icon type-${esc(move.type).toLowerCase()}" aria-hidden="true">${esc(move.icon||'✦')}</span><div><strong>${index+1}. [${esc(move.name)}]</strong> · ${esc(move.type)} · ${esc(move.category)} · ${esc(move.range)}<small>${esc(move.accuracy)} · ${esc(move.description)}</small></div></article>`).join('')+'<article class="pokemon-move-card is-empty"><span aria-hidden="true">＋</span><div><strong>[+ EMPTY MOVE SLOT]</strong><small>(Learnable / Tutor ready)</small></div></article>';
 renderPokemonStorage();
 $('pokemonAbilitiesContent').innerHTML=`<p><strong>Ability:</strong> ${esc(selected.ability)}</p>`;
 $('pokemonSkillsContent').innerHTML=`<p><strong>Capabilities:</strong> ${selected.intrinsicCapabilities.map(esc).join(', ')}.</p><p><strong>Skills:</strong> ${selected.skills.map(esc).join(', ')}.</p>`;
 renderHudParty();
}
function selectPokemonStorageBox(index){
 if(!Number.isInteger(index)||index<0||index>=pokemonStorageBoxCount())return false;
 selectedStorageBoxIndex=index;
 renderPokemonStorage();
 return true;
}
let activePokemonDrag=null;
function pokemonDropTargetFor(element){
 if(!(element instanceof Element))return null;
 const target=element.closest('[data-party-drop-slot],[data-storage-pokemon-slot],[data-storage-drop-box],[data-storage-box]');
 return activePokemonDrag?.source==='party'&&target?.hasAttribute('data-storage-pokemon-slot')
  ?target.closest('[data-storage-drop-box]')
  :target;
}
function canDropPokemon(target){
 if(!activePokemonDrag||!target)return false;
 if(activePokemonDrag.source==='storage'&&target.hasAttribute('data-storage-pokemon-slot')){
  const sourceIndex=pokemonParty.storage.indexOf(activePokemonDrag.id);
  const targetIndex=Number(target.dataset.storagePokemonSlot);
  return sourceIndex>=0&&Number.isInteger(targetIndex)&&targetIndex>=0&&targetIndex<pokemonParty.storage.length&&sourceIndex!==targetIndex;
 }
 if(activePokemonDrag.source==='storage'&&target.hasAttribute('data-party-drop-slot')){
  const slotIndex=Number(target.dataset.partyDropSlot);
  return pokemonParty.storage.includes(activePokemonDrag.id)
   &&Number.isInteger(slotIndex)
   &&slotIndex>=0
   &&slotIndex<pokemonParty.partyLimit
   &&(slotIndex<pokemonParty.activeParty.length
    ||slotIndex===pokemonParty.activeParty.length&&pokemonParty.activeParty.length<pokemonParty.partyLimit);
 }
 if(activePokemonDrag.source==='party'){
 if(target.hasAttribute('data-party-drop-slot')){
  const slotIndex=Number(target.dataset.partyDropSlot);
  const sourceIndex=pokemonParty.activeParty.indexOf(activePokemonDrag.id);
  return sourceIndex>=0&&Number.isInteger(slotIndex)&&slotIndex>=0&&slotIndex<pokemonParty.activeParty.length&&pokemonParty.activeParty[slotIndex]!==activePokemonDrag.id;
 }
  const boxIndex=Number(target.dataset.storageDropBox??target.dataset.storageBox);
  return pokemonParty.activeParty.includes(activePokemonDrag.id)&&pokemonStorageDropIndex(boxIndex)!==null;
 }
 return false;
}
function clearPokemonDropTargets(){
 pokemonPartyView.querySelectorAll('.is-pokemon-drop-target').forEach(target=>target.classList.remove('is-pokemon-drop-target'));
}
const hudPartyList=$('hudPartyList');
hudPartyList.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target.closest('button'):null;
 if(!target)return;
 if(target.dataset.hudPartyPokemon&&pokemonById.has(target.dataset.hudPartyPokemon)){
  selectedPartyPokemonId=target.dataset.hudPartyPokemon;
  renderHudParty();
 }else if(target.hasAttribute('data-add-from-storage'))addPartyPokemonFromStorage();
});
const pokemonPartyView=$('partyManagement');
pokemonPartyView.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target.closest('button'):null;
 if(!target)return;
 if(target.dataset.storageBox!==undefined){
  if(selectPokemonStorageBox(Number(target.dataset.storageBox)))$(`pokemonStorageTab-${selectedStorageBoxIndex}`).focus();
  return;
 }
 if(target.dataset.selectPartyPokemon){
  if(pokemonById.has(target.dataset.selectPartyPokemon)){selectedPartyPokemonId=target.dataset.selectPartyPokemon;renderPokemonParty();}
  return;
 }
 if(target.hasAttribute('data-add-from-storage'))addPartyPokemonFromStorage();
});
pokemonPartyView.addEventListener('keydown',event=>{
 const target=event.target instanceof Element?event.target.closest('[data-storage-box]'):null;
 if(!target)return;
 const count=pokemonStorageBoxCount();
 let next=Number(target.dataset.storageBox);
 if(event.key==='ArrowRight')next=(next+1)%count;
 else if(event.key==='ArrowLeft')next=(next-1+count)%count;
 else if(event.key==='Home')next=0;
 else if(event.key==='End')next=count-1;
 else return;
 event.preventDefault();
 selectPokemonStorageBox(next);
 $(`pokemonStorageTab-${selectedStorageBoxIndex}`).focus();
});
pokemonPartyView.addEventListener('dragstart',event=>{
 const source=event.target instanceof Element?event.target.closest('[data-drag-storage-pokemon],[data-drag-party-pokemon]'):null;
 if(!source)return;
 const isStorageSource=source.dataset.dragStoragePokemon!==undefined;
 const pokemonId=isStorageSource?source.dataset.dragStoragePokemon:source.dataset.dragPartyPokemon;
 if(!pokemonById.has(pokemonId)){event.preventDefault();return;}
 activePokemonDrag={id:pokemonId,source:isStorageSource?'storage':'party'};
 event.dataTransfer.effectAllowed='move';
 event.dataTransfer.setData('text/plain',pokemonId);
 source.classList.add('is-dragging');
});
pokemonPartyView.addEventListener('dragend',()=>{
 activePokemonDrag=null;
 pokemonPartyView.querySelectorAll('.is-dragging').forEach(source=>source.classList.remove('is-dragging'));
 clearPokemonDropTargets();
});
pokemonPartyView.addEventListener('dragover',event=>{
 const target=pokemonDropTargetFor(event.target);
 const canDrop=canDropPokemon(target);
 pokemonPartyView.querySelectorAll('.is-pokemon-drop-target').forEach(dropTarget=>{
  if(dropTarget!==target)dropTarget.classList.remove('is-pokemon-drop-target');
 });
 if(!canDrop){target?.classList.remove('is-pokemon-drop-target');return;}
 event.preventDefault();
 event.dataTransfer.dropEffect='move';
 target.classList.add('is-pokemon-drop-target');
});
pokemonPartyView.addEventListener('dragleave',event=>{
 const target=pokemonDropTargetFor(event.target);
 if(target&&!target.contains(event.relatedTarget))target.classList.remove('is-pokemon-drop-target');
});
pokemonPartyView.addEventListener('drop',event=>{
 const target=pokemonDropTargetFor(event.target);
 if(!canDropPokemon(target))return;
 event.preventDefault();
 if(activePokemonDrag.source==='storage'){
  if(target.hasAttribute('data-storage-pokemon-slot'))swapPokemonInStorage(activePokemonDrag.id,Number(target.dataset.storagePokemonSlot));
  else movePokemonFromStorageToParty(activePokemonDrag.id,Number(target.dataset.partyDropSlot));
 }else if(target.hasAttribute('data-party-drop-slot')){
  swapPokemonInParty(activePokemonDrag.id,Number(target.dataset.partyDropSlot));
 }else{
  const boxIndex=Number(target.dataset.storageDropBox??target.dataset.storageBox);
  movePokemonFromPartyToStorage(activePokemonDrag.id,boxIndex);
 }
 clearPokemonDropTargets();
});
function activateTab(tab){
 const allowed=['trainerHud','equipmentMoves','partyManagement','trainerClasses','skillsAndEdges','itemsGear'];
 if(!allowed.includes(tab))tab='trainerHud';
 if(tab!=='equipmentMoves'&&equipmentLayoutEditing){equipmentLayoutEditing=false;renderEquipment();}
 $('dashboard').dataset.activeTab=tab;
 document.querySelectorAll('[data-tab-panel]').forEach(panel=>{const tabs=panel.dataset.tabPanel.split(/\s+/);panel.hidden=!tabs.includes(tab)});
 document.querySelectorAll('.system-nav a').forEach(link=>{
   const active=link.getAttribute('href')==='#'+tab;
   link.classList.toggle('active',active);
   if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 if(tab==='equipmentMoves')requestAnimationFrame(renderEquipmentConnectors);
 if(tab==='trainerHud')renderHudParty();
 if(tab==='partyManagement')renderPokemonParty();
 window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('.system-nav a').forEach(link=>link.addEventListener('click',event=>{
 event.preventDefault();
 activateTab(link.getAttribute('href').slice(1));
}));
document.querySelectorAll('.nav-hint').forEach((hint,index)=>hint.addEventListener('click',()=>{
 const tabs=['trainerHud','equipmentMoves','partyManagement','trainerClasses','skillsAndEdges','itemsGear'];
 const current=tabs.indexOf($('dashboard').dataset.activeTab);
 activateTab(tabs[(current+(index===0?-1:1)+tabs.length)%tabs.length]);
}));
activateTab('trainerHud');
load();

