const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
const SKILLS=[['Acrobatics','Body'],['Athletics','Body'],['Combat','Body'],['Intimidate','Body'],['Stealth','Body'],['Survival','Body'],['General Education','Mind'],['Medicine Education','Mind'],['Occult Education','Mind'],['Pokémon Education','Mind'],['Technology Education','Mind'],['Guile','Mind'],['Perception','Mind'],['Charm','Spirit'],['Command','Spirit'],['Focus','Spirit'],['Intuition','Spirit']];
const STAT_NAMES=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
const STAT_LABELS={HP:'HP',Attack:'ATT',Defense:'DEF','Special Attack':'SP. ATK','Special Defense':'SP. DEF',Speed:'SPD'};
const EQUIPMENT_SLOTS=[
 {id:'head',label:'Head',x:50,y:15,side:'left',accent:'#f2c98e'},
 {id:'body',label:'Body',x:50,y:36,side:'right',accent:'#e5b678'},
 {id:'mainHand',label:'Main Hand',x:10,y:50,side:'left',accent:'#d9a66f'},
 {id:'offHand',label:'Off-Hand',x:90,y:50,side:'right',accent:'#efc88e'},
 {id:'accessory',label:'Accessory',x:75,y:50,side:'right',accent:'#d8ae79'},
 {id:'feet',label:'Feet',x:28,y:94,side:'left',accent:'#e9bd7d'}
];
const EQUIPMENT_SILHOUETTES=[
 {id:'trainer-a',label:'Trainer silhouette A',src:'assets/equipment/trainer-silhouette-a.webp'},
 {id:'trainer-b',label:'Trainer silhouette B',src:'assets/equipment/trainer-silhouette-b.webp'}
];
const EQUIPMENT_CARD_ACCENTS=['#f2c98e','#e5b678','#d9a66f','#efc88e','#d8ae79','#e9bd7d'];
const INVENTORY_CATEGORIES=[{id:'pokeballs',label:'Poké Balls',icon:'◉'},{id:'medicine',label:'Medicine',icon:'✚'},{id:'food',label:'Food',icon:'❖'},{id:'battle',label:'Battle',icon:'✦'},{id:'tms',label:'TMs & HMs',icon:'◎'},{id:'resources',label:'Resources',icon:'◆'},{id:'keyItems',label:'Key Items',icon:'◈'}];
const state={level:1,money:5000,injuries:0,ap:5,hp:42,classes:[],edges:[],features:[],statMilestones:{},skills:{},trainerId:'#PTU-00001',region:'KANTO',sex:'',age:'',height:'',weight:'',background:'',avatarData:'',equipmentSlots:{},equipmentCards:[],equipmentLoadout:{},equipmentLayout:{positions:{},customCards:[],labels:{},hiddenSlots:[],cardPositions:{},silhouetteId:'trainer-a'},trainerMoves:[],equipmentInventory:[],notes:[],pokemon:[],pokemonParty:[],pokemonStorage:[],eggs:[],stats:{HP:10,Attack:5,Defense:5,'Special Attack':5,'Special Defense':5,Speed:5}};
let activeInventoryCategory='all';
let equipmentLayoutEditing=false;
let selectedEquipmentSlotId=null;
let equipmentEditorCardId=null;
let equipmentEditorBonuses=[];
let equipmentEditorWeapon=null;
const TRAINER_KEY='ptu-trainer-sheet-v1';
const DEFAULT_RULES_KEY='ptu-default-rules-v1';
// Every rules version. window.PTU_CATALOG is the one of the Trainer: see useRules().
const rulesCatalog=window.PTU_CATALOG;
// One visit in 100 shows the shiny logo instead of the one in index.html.
const SHINY_LOGO={src:'assets/logo/logo-shiny.webp',odds:1/100};
function drawLogo(random=Math.random){if(random()<SHINY_LOGO.odds)$('siteLogo').src=SHINY_LOGO.src;}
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
// Path of a saved bundled wallpaper: its file may have changed format since. One that is gone gives way to the default.
function bundledWallpaperPath(path){
 const stem=value=>String(value||'').replace(/\.[^./]+$/,'');
 return (wallpaperCatalog.find(item=>item.src===path)||wallpaperCatalog.find(item=>stem(item.src)===stem(path)))?.src||defaultWallpaperPath;
}
function loadWallpaper(){try{const saved=JSON.parse(localStorage.getItem(WALLPAPER_KEY)||'null');if(saved&&typeof saved==='object'){const dataUrl=typeof saved.dataUrl==='string'?saved.dataUrl:'';const imagePath=typeof saved.imagePath==='string'?saved.imagePath:'';wallpaper={dataUrl,imagePath:dataUrl?'':bundledWallpaperPath(imagePath),opacity:Number.isFinite(Number(saved.opacity))?Number(saved.opacity):80};}}catch{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};}applyWallpaper();}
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
const TRAINER_TEXT_FIELDS=['name','background','trainerId','region','sex','age','height','weight'];
const RANK_SKILL_EDGES=['Basic Skills','Adept Skills','Expert Skills','Master Skills'];
const $=id=>document.getElementById(id); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fitHpInput(){const input=$('hpValue');if(!input)return;const digits=Math.max(1,String(input.value||'0').length);input.style.setProperty('--hp-input-width',`calc(${digits}ch + 10px)`);}
// Older saves kept one Class entry for every specialization of a [Branch] Class.
function normalizeSpecializations(){
 const {classSpecializations:legacySpecializations}=state;delete state.classSpecializations;delete state.selectedTypeAceSpecializationId;
 Object.assign(state,window.PTUSpecializationEngine.migrate({classes:state.classes||[],features:state.features||[],legacySpecializations},{classOf,featureOf}));
}
// Druid Oaths were saved apart before every Class choice shared the same field.
function normalizeClassChoices(){state.classes.forEach(entry=>{if(entry.statOath&&!entry.choice)entry.choice=entry.statOath;delete entry.statOath;});}
function normalizeTrainerProgression(){state.level=Math.max(1,Math.min(50,Math.floor(Number(state.level)||1)));let xp=Math.max(0,Math.floor(Number(state.experience)||0));while(xp>=10&&state.level<50){state.level++;xp-=10}state.experience=state.level>=50?Math.min(9,xp):xp;(state.edges||[]).forEach(edge=>{if(edge&&typeof edge==='object')delete edge.level});}
function baseSkillIndex(n){return Math.max(0,RANKS.indexOf(state.skills[n]||'Untrained'))}// The entries whose Edge is in the rules of this Trainer keep their index.
function edgesInRules(){return state.edges.map(entry=>isOutOfRules('edges',entry)?{}:entry);}
function skillEdgeEffects(){const requiredLevels=Object.fromEntries(catalogFor('edges').map(item=>[item.name,requiredLevel(item)]));return window.PTUSkillEdgeEngine.calculate(state.skills,edgesInRules(),state.level,requiredLevels)}function skillCheckBonuses(){const result=window.PTUSkillEdgeEngine.calculateBonuses(edgesInRules(),state.level,SKILLS,catalogFor('edges'));return {...result,bonuses:window.PTUEquipmentEngine.addSkillBonuses(result.bonuses,equipmentEffects().skillBonuses)}}function effectiveSkillIndex(n){const effects=skillEdgeEffects();return Math.min(5,RANKS.indexOf(effects.effectiveRanks[n]||state.skills[n]||'Untrained'))}function rank(n){return effectiveSkillIndex(n)+1}function effectRanks(){return skillEdgeEffects().effectRanks}function requiredLevel(item){return window.PTUPrerequisiteEngine.requiredLevel({all:prerequisiteConditions(item)})}function levelAvailable(item){return requiredLevel(item)<=state.level}function milestoneChoices(){return window.PTUProgressionEngine.milestones(state.level)}
function statTagOptions(tags){const choices=[];for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();if(/^\+Any Stat$/i.test(tag))choices.push([...STAT_NAMES]);else{const match=tag.match(/^\+(.+?)\s+or\s+(.+)$/i);if(match){const pair=[match[1].trim(),match[2].trim()];if(pair.every(x=>STAT_NAMES.some(n=>n.toLowerCase()===x.toLowerCase())))choices.push(pair.map(x=>STAT_NAMES.find(n=>n.toLowerCase()===x.toLowerCase())));}}}return choices.flat().filter((x,i,a)=>a.indexOf(x)===i);}
function statTagBonuses(tags,choice){const result=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));for(const raw of tags||[]){const tag=String(raw).replace(/[\[\]]/g,'').trim();const fixed=tag.match(/^\+(.+)$/);if(!fixed)continue;const value=fixed[1].trim();if(STAT_NAMES.some(n=>n.toLowerCase()===value.toLowerCase())){const stat=STAT_NAMES.find(n=>n.toLowerCase()===value.toLowerCase());result[stat]++;continue;}const options=/^Any Stat$/i.test(value)?STAT_NAMES:(value.match(/^(.+?)\s+or\s+(.+)$/i)||[]).slice(1).map(x=>STAT_NAMES.find(n=>n.toLowerCase()===String(x).trim().toLowerCase())).filter(Boolean);if(options.length&&options.includes(choice))result[choice]++;}return result;}
// Options chosen with a Class: a Martial Artist Ability, two Mentor Skills, the specialization of a [Branch] Class…
// A Feature can ask for one too, such as the Ability of Underhanded Tactics.
function classChoiceOptions(cls,entry){return window.PTUSpecializationEngine.chosenOptions(cls,entry);}
function classChoiceAllowed(cls,option){const needed=cls.choice.skillRank;return !needed||rank(option.name)>window.PTUPrerequisiteEngine.RANKS.indexOf(needed);}
function choiceCount(item,entry){return window.PTUSpecializationEngine.choiceCount(item,item.choice.countByFeatures?classFeatureCount(item.id,entry):0)*window.PTUFeatureEngine.rankOf(item,entry);}
// Whether an option needs another choice of the Class, such as a Move reserved to an Embrace or Oath.
function choiceClosed(item,option,entry){if(!option.classChoice)return false;const classEntry=classEntryOf(item,entry);return !classChoiceOptions(classOf(classEntry),classEntry).some(({name})=>name===option.classChoice);}
function otherEntriesOf(cls,entry){return state.classes.filter(other=>other!==entry&&classOf(other)?.id===cls.id);}
// Options reserved to a higher Rank of the Feature than the one they are chosen at.
function choicesAboveRank(item,entry){
 const {choiceKeys,choiceRank}=window.PTUSpecializationEngine;
 return choiceKeys(item,window.PTUFeatureEngine.maxRank(item)).filter((key,index)=>item.choice.options.some(option=>option.name===entry?.[key]&&option.rank>choiceRank(item,index)));
}
// Why the number or Rank of the options chosen with a Class or Feature is not valid, or ''.
function choiceIssue(item,entry){
 if(!item?.choice)return '';
 const {label,of,plural=`${label}s`,skillRank,text}=item.choice,count=choiceCount(item,entry),chosen=classChoiceOptions(item,entry);
 if(text)return window.PTUSpecializationEngine.writtenOptions(item,entry).length<count?`Enter ${count>1?`${count} different ${plural}`:`the ${label}`}`:of==='move'&&!isKnownMove(entry.choice)?`${entry.choice} is not a Move the Trainer knows`:'';
 if(chosen.length>count)return `Keep only ${count} ${count>1?plural:label}`;
 if(chosen.length<count||chosen.some(option=>!classChoiceAllowed(item,option))||choicesAboveRank(item,entry).length)return `Choose ${count>1?`${count} different ${plural}`:`one ${label}`}${skillRank?` at ${skillRank} Rank or higher`:''}`;
 return chosen.filter(option=>choiceClosed(item,option,entry)).map(option=>`${option.name} requires ${option.classChoice}`).join('; ');
}
function classChoiceIssue(cls,entry){
 if(!cls)return '';
 const others=otherEntriesOf(cls,entry);
 if(others.length&&!window.PTUSpecializationEngine.isBranch(cls))return `${cls.name} can only be taken once`;
 if(!cls.choice)return '';
 const issue=choiceIssue(cls,entry);if(issue)return issue;
 const repeated=classChoiceOptions(cls,entry).map(option=>option.name).filter(name=>others.some(other=>classChoiceOptions(cls,other).some(option=>option.name===name)));
 return repeated.length?`${repeated.join(', ')} is already chosen for another ${cls.name}`:'';
}
// Milestones where the Trainer took something else than Stat points, for Features that then give a Stat bonus.
function milestoneStatLevels(item){return item?.milestoneStats?milestoneChoices().filter(m=>['edges','feature'].includes(state.statMilestones?.[m.level])).map(m=>m.level):[];}
function statFeatureBonuses(){
 const {rankOf,statChoiceKey}=window.PTUFeatureEngine,total=Object.fromEntries(STAT_NAMES.map(n=>[n,0]));
 const add=(tags,choice)=>{const values=statTagBonuses(tags,choice);STAT_NAMES.forEach(n=>total[n]+=values[n]);};
 // The tags of a Class choice apply to every Feature of that Class, and each Rank applies all tags again.
 const rootIds=new Set(),choiceTags=new Map();
 state.classes.forEach(entry=>{
  const cls=classOf(entry);if(!cls)return;
  const root=classRootFeature(cls);if(root)rootIds.add(root.id);
  choiceTags.set(entry,classChoiceOptions(cls,entry).flatMap(option=>option.tags||[]));
  add([...cls.tags,...choiceTags.get(entry)],entry.statChoice||'');
 });
 state.features.forEach(entry=>{
  const item=featureOf(entry);if(!item||rootIds.has(item.id))return;
  for(let rank=1;rank<=rankOf(item,entry);rank++)add([...(item.tags||[]),...(choiceTags.get(classEntryOf(item,entry))||[])],entry[statChoiceKey(rank)]||'');
  milestoneStatLevels(item).map(level=>entry[`milestoneStat${level}`]).filter(stat=>item.milestoneStats.options.includes(stat)).forEach(stat=>total[stat]+=item.milestoneStats.amount);
 });
 return total;
}
function visibleSlotIds(){const hidden=new Set(state.equipmentLayout?.hiddenSlots||[]),custom=state.equipmentLayout?.customCards||[];return [...EQUIPMENT_SLOTS.filter(slot=>!hidden.has(slot.id)).map(slot=>slot.id),...custom.map(card=>card.id)];}
// Item of the books linked to a gear card, if any.
function gearItem(card){return card?.itemId?listElement('item',{id:card.itemId}):undefined;}
function equippedGear(){return visibleSlotIds().map(slotId=>({slotId,card:state.equipmentCards.find(card=>card.id===state.equipmentLoadout[slotId])})).filter(entry=>entry.card).map(entry=>({...entry,item:gearItem(entry.card)}));}
function equipmentEffects(){return window.PTUEquipmentEngine.equipmentEffects(equippedGear());}
function equipmentStatBonuses(){const own=window.PTUEquipmentEngine.calculateBonuses(state.equipmentCards,state.equipmentLoadout,visibleSlotIds()),effects=equipmentEffects();return Object.fromEntries(STAT_NAMES.map(name=>[name,own[name]+effects.stats[name]]));}
function allocatedStatValue(name){const baseline=name==='HP'?10:5;const value=Number(state.stats?.[name]);return Number.isFinite(value)?value:baseline;}
function allocatedStatExtra(name){return allocatedStatValue(name)-(name==='HP'?10:5);}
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
function choiceControl(item,entry,type,index){
 if(!item?.choice)return '';
 const {label,of,options,text}=item.choice,{isBranch,choiceKeys,choiceRank}=window.PTUSpecializationEngine,allKeys=choiceKeys(item,window.PTUFeatureEngine.maxRank(item)),branch=type==='classes'&&isBranch(item);
 const keys=allKeys.slice(0,Math.max(choiceCount(item,entry),...allKeys.map((key,offset)=>entry?.[key]?offset+1:0))),count=keys.length;
 if(text)return keys.map((key,offset)=>`<label class="stat-feature-choice class-choice"><span>${esc(label.toUpperCase())}${count>1?` ${offset+1}`:''}</span><input type="text" autocomplete="off" ${of==='move'?'list="knownMoveNames" ':''}data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="${esc(item.name)}: ${esc(label)}${count>1?` ${offset+1}`:''}" placeholder="Enter ${esc(label)}…" value="${esc(entry?.[key])}"></label>`).join('');
 const elsewhere=new Set(branch?otherEntriesOf(item,entry).flatMap(other=>classChoiceOptions(item,other)).map(option=>option.name):[]);
 const detail=option=>[option.rank&&`Rank ${option.rank}`,option.classChoice,option.ability,option.matches,option.skills?.join(' / '),...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' ');
 return keys.map((key,offset)=>`<label class="stat-feature-choice class-choice"><span>${esc(label.toUpperCase())}${count>1?` ${offset+1}`:''}</span><select data-entry="${type}" data-index="${index}" data-key="${key}" aria-label="Choose the ${esc(item.name)} ${esc(label)}${count>1?` ${offset+1}`:''}"><option value="" ${branch&&entry?.[key]?'disabled':''}>CHOOSE…</option>${options.map(option=>{const selected=entry?.[key]===option.name,blocked=elsewhere.has(option.name)||!classChoiceAllowed(item,option)||option.rank>choiceRank(item,offset)||choiceClosed(item,option,entry)||keys.some(other=>other!==key&&entry?.[other]===option.name);return `<option value="${esc(option.name)}" ${selected?'selected':blocked?'disabled':''}>${esc([option.name,detail(option)].filter(Boolean).join(' · '))}</option>`;}).join('')}</select>${branch&&offset===count-1?`<small>[Branch] · Add ${esc(item.name)} again to take another specialization. Each one uses a Class slot.</small>`:''}${options.some(option=>option.tags)?`<small>Its Stat tags apply to every ${esc(item.name)} Feature, and again for each Rank.</small>`:''}</label>`).join('');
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
 if(delta<0&&item.choice){const {choiceKeys}=window.PTUSpecializationEngine;choiceKeys(item,rank).slice(choiceKeys(item,rank-1).length).forEach(key=>delete entry[key]);}
 entry.rank=Math.max(1,Math.min(maxRank(item),rank+delta));
 if(delta<0)prunePicks();
}
function statAllocation(){return window.PTUProgressionEngine.allocation(Object.fromEntries(STAT_NAMES.map(name=>[name,allocatedStatExtra(name)])),state.level,state.statMilestones);}
function progressionSlots(){return window.PTUProgressionEngine.slots(state.level,state.statMilestones)}function maxHP(){return state.level*2+effectiveStats().HP*3+10}function effectiveMaxHP(){const injuries=Math.max(0,Math.min(9,Math.floor(Number(state.injuries)||0)));return Math.max(0,Math.floor(maxHP()*(1-injuries/10)))}function apMax(){return 5+Math.floor(state.level/5)}
function virtuosoText(counted,dice){return `Virtuoso: counts as Rank ${counted} for the Features and effects that depend on this Skill Rank. Skill Checks still roll ${dice}d6.`;}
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
 $('allocatedPoints').textContent=`${used} / ${budget}`;$('allocationMessage').textContent=used===budget?'ALLOCATION COMPLETE':used>budget?'OVER ALLOCATED':`POINTS REMAINING: ${budget-used}${attackLeft?` · ${attackLeft} FOR ATTACK OR SP. ATTACK`:''}`;$('allocationMessage').style.color=used>budget?'var(--red)':'var(--muted)';renderRadar();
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
function trainerCapabilities(){
 const owned=new Set(state.edges.map(entry=>String(entry?.name||'').toLowerCase()));
 return window.PTUCapabilityEngine.calculate(effectRanks(),[...catalogFor('edges').filter(item=>owned.has(item.name.toLowerCase())),...[...ownedFeatureIds()].map(listFeature),...trainerAbilities().keys(),...trainerMoves().keys(),equipmentEffects()],trainerEvasion(effectiveStats()));
}
// Stats give at most +6 Evasion. An Ability such as Instinct or a Shield adds to it, but Evasion from all sources never raises an
// Accuracy Check by more than +9 (Core p. 234).
function trainerEvasion(stats){
 const bonus=[...trainerAbilities().keys()].reduce((sum,ability)=>sum+(ability.evasionBonus||0),equipmentEffects().evasion),evasion=name=>Math.min(9,Math.min(6,Math.floor(stats[name]/5))+bonus);
 return {physical:evasion('Defense'),special:evasion('Special Defense'),speed:evasion('Speed')};
}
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
// Loads the rules version of the Trainer. An element renamed since is renamed on the sheet.
function useRules(){
 window.PTU_CATALOG=window.PTUVersionEngine.catalogAt(rulesCatalog,state.rulesVersion);
 for(const id of ['itemNames','gearNames','moveNames','speciesNames'])$(id)?.replaceChildren();
 for(const type of ['classes','edges','features'])for(const entry of state[type]||[]){
  const id=knownElement(type,entry)?.id,current=id&&elementLists(type).flatMap(catalogFor).find(element=>element.id===id);
  if(current)Object.assign(entry,{name:current.name},entry.className&&{className:current.className});
 }
}
function elementLists(type){return type==='features'?['features','grantedFeatures']:[type];}
// What an entry is in the newest rules version that has it, even when the one of the Trainer doesn't.
function knownElement(type,entry){return window.PTUVersionEngine.findElement(rulesCatalog,elementLists(type),{id:entry?.featureId,name:entry?.name});}
// An entry that only other rules versions have. It is kept on the sheet and flagged.
function isOutOfRules(type,entry){return !elementLists(type).flatMap(catalogFor).some(element=>entry?.featureId?element.id===entry.featureId:sameName(element.name,entry?.name))&&Boolean(knownElement(type,entry));}
function rulesVersionName(id){return window.PTUVersionEngine.findVersion(rulesCatalog,id)?.name||id;}
function catalogFor(type){return (window.PTU_CATALOG?.[type]||[])}
function sameName(a,b){return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();}
function classOf(entry){return catalogFor('classes').find(cls=>sameName(cls.name,entry?.name));}
// The Class Feature carrying the name of its Class. Taking the Class gives it.
function classRootFeature(cls){return (window.PTU_CATALOG.classFeatureTrees?.[cls?.id]||[]).map(listFeature).find(feature=>sameName(feature?.name,cls.name));}
// Catalogue Feature of an acquisition; saves made before ids are matched by name.
function featureOf(entry){return listFeature(entry?.featureId)||[...catalogFor('features'),...catalogFor('grantedFeatures')].find(feature=>sameName(feature.name,entry?.name)&&(!entry.classId||entry.classId===feature.classId)&&(!entry.className||entry.className===feature.className));}
// The Class entry an acquired Feature belongs to: in a [Branch] Class, the one with its specialization.
function classEntryOf(item,entry){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item?.classId);if(!cls)return undefined;
 const {specializationOf,holds}=window.PTUSpecializationEngine,specialization=specializationOf(cls,item,entry);
 return state.classes.find(candidate=>classOf(candidate)?.id===cls.id&&holds(cls,candidate,specialization));
}
/* Each specialization of a [Branch] Class is judged apart (agreed with the user). `scope` is the Class entry in
 * question: Features of its other specializations are left out, and every other Feature counts. */
function inScope(item,entry,scope){
 const cls=scope&&classOf(scope);
 return !window.PTUSpecializationEngine.isBranch(cls)||item?.classId!==cls.id||classEntryOf(item,entry)===scope;
}
function acquiredFeatureIds(scope){
 const roots=state.classes.map(classOf).filter(Boolean).map(classRootFeature),taken=state.features.map(entry=>({entry,item:featureOf(entry)})).filter(({entry,item})=>inScope(item,entry,scope)).map(({item})=>item);
 return new Set([...taken,...roots].filter(Boolean).map(feature=>feature.id));
}
// Features bought or picked in a Class entry, without the Class Feature itself.
function featuresOfClass(classEntry){
 const root=classRootFeature(classOf(classEntry));
 return state.features.filter(entry=>{const item=featureOf(entry);return item?.classId&&item.id!==root?.id&&classEntryOf(item,entry)===classEntry;});
}
function specializationNames(classEntry){const cls=classOf(classEntry);return window.PTUSpecializationEngine.isBranch(cls)?classChoiceOptions(cls,classEntry).map(option=>option.name):[];}
function classLabel(classEntry){return [classOf(classEntry)?.name||String(classEntry?.name||'').trim(),specializationNames(classEntry).join(', ')].filter(Boolean).join(' · ');}
// "Mark each Feature down by the specialization it’s currently applying to" (Core p. 58).
function featureLabel(item,entry){return [item?.name||String(entry?.name||'').trim(),entry?.specialization].filter(Boolean).join(' · ');}
// Features given by acquired ones, without using a Feature slot: Map of granted id → source id.
function grantedFeatureIds(acquired=acquiredFeatureIds()){
 const choicesFor=id=>state.classes.filter(entry=>sameName(entry.name,listFeature(id)?.className)).flatMap(entry=>classChoiceOptions(classOf(entry),entry)).map(option=>option.name);
 return window.PTUFeatureEngine.grantedFeatures(acquired,window.PTU_CATALOG.relations?.grants,choicesFor,id=>prereqStatus(listFeature(id),{ownedIds:acquired}).ok);
}
function ownedFeatureIds(scope){const acquired=acquiredFeatureIds(scope);return new Set([...acquired,...grantedFeatureIds(acquired).keys()]);}
function pickById(featureId,pickId){return listFeature(featureId)?.picks?.find(pick=>pick.id===pickId);}
// scope: Class entry the pick is made in, for those that follow a specialization.
function pickOptions(pick,scope){return window.PTUFeatureEngine.pickOptions(pick,catalogFor(window.PTUFeatureEngine.pickType(pick)),{conditionsOf:prerequisiteConditions,chosen:scope&&{classId:classOf(scope).id,names:specializationNames(scope)}});}
function pickedItem(type,entry){return type==='edges'?catalogFor('edges').find(edge=>sameName(edge.name,entry?.name)):featureOf(entry);}
/* Character creation gives one Training Feature "regardless of prerequisites" (Core p. 13). Any other one takes a regular
 * slot and must be qualified for, so the free one is the first that needs it. */
function freeTrainingEntry(){
 const taken=state.features.filter(entry=>!entry.grantedBy&&featureOf(entry)?.category==='Training');
 return taken.find(entry=>!prereqStatus(featureOf(entry),{waive:undefined}).ok)||taken[0];
}
// How the prerequisites of an acquisition are judged: the free Training Feature ignores them, a pick may waive or replace them.
// item: what is judged, when it has no entry yet or is an Edge.
function acquisitionContext(entry,item){
 if(featureOf(entry)?.category==='Training'&&entry===freeTrainingEntry())return {waive:'all'};
 const pick=entry?.grantedBy?pickById(entry.grantedBy,entry.pick):null;if(!pick)return lastingWaiver(item||featureOf(entry));
 const id=pickedItem(window.PTUFeatureEngine.pickType(pick),entry)?.id,option=pickOptions(pick).find(item=>item.id===id);
 return option?{waive:pick.waive,requires:option.requires}:{};
}
// A lasting pick also waives the prerequisites of its options when the Trainer takes one later in the usual way (Movement Mastery).
function lastingWaiver(item){
 const pick=item&&[...acquiredFeatureIds()].flatMap(id=>listFeature(id)?.picks||[]).find(pick=>pick.lasting&&pickOptions(pick).some(option=>option.id===item.id));
 return pick?{waive:pick.waive}:{};
}
// Every pick open to the Trainer: [{feature, pick, allowed, entries: [{entry, index}], scope}].
// scope: the Class entry, for a pick made in each specialization of a [Branch] Class.
function pickSources(){
 const {rankOf,pickType,pickAllowance,isPick,followsSpecialization}=window.PTUFeatureEngine,times=new Map();
 const milestones=milestoneChoices().filter(m=>state.statMilestones?.[m.level]==='stats').length;
 state.features.forEach(entry=>{const item=featureOf(entry);if(item)times.set(item.id,(times.get(item.id)||0)+rankOf(item,entry));});
 // A [Branch] Class gives its Class Feature once per specialization.
 state.classes.map(classOf).filter(window.PTUSpecializationEngine.isBranch).map(classRootFeature).filter(Boolean).forEach(root=>times.set(root.id,(times.get(root.id)||0)+1));
 ownedFeatureIds().forEach(id=>{if(!times.has(id))times.set(id,1);});
 return [...times].flatMap(([id,count])=>{
  const feature=listFeature(id);
  return (feature.picks||[]).flatMap(pick=>{
   const entries=state[pickType(pick)].map((entry,index)=>({entry,index})).filter(({entry})=>isPick(entry,id,pick.id));
   if(!followsSpecialization(pick))return [{feature,pick,allowed:pickAllowance(pick,count,milestones),entries}];
   return state.classes.filter(scope=>classOf(scope)?.id===feature.classId).map(scope=>({feature,pick,scope,allowed:pickAllowance(pick,1,milestones),entries:entries.filter(({entry})=>classEntryOf(featureOf(entry),entry)===scope)}));
  });
 });
}
// value: id of the picked element, with "::specialization" for a [Branch] Feature. scope: as in pickSources.
function setPick(featureId,pickId,slot,value,scope){
 const source=pickSources().find(source=>source.feature.id===featureId&&source.pick.id===pickId&&source.scope===scope);if(!source)return;
 const [itemId,specialization]=value.split('::'),type=window.PTUFeatureEngine.pickType(source.pick),item=type==='edges'?catalogFor('edges').find(edge=>edge.id===itemId):listFeature(itemId),current=source.entries[slot];
 if(item){
  const link={grantedBy:featureId,pick:pickId},entry=type==='edges'?{name:item.name,...link}:{name:item.name,featureId:item.id,...(item.classId?{classId:item.classId,className:item.className}:{}),...(specialization?{specialization}:{}),level:state.level,...link};
  if(current)state[type][current.index]=entry;else state[type].push(entry);
 }else if(current)state[type].splice(current.index,1);
 prunePicks();
}
// A pick that this rules version doesn't have, on a source the Trainer still holds: it stays, like any element of another version.
function isPickOutOfRules(entry){
 if(pickById(entry.grantedBy,entry.pick))return false;
 const source=knownElement('features',{featureId:entry.grantedBy});
 return Boolean(source)&&(state.features.some(feature=>feature.featureId===source.id)||state.classes.some(cls=>sameName(cls.name,source.className)&&sameName(source.name,source.className)));
}
// Drops the picks whose source is gone or gives fewer of them. A dropped Feature may itself have picks.
function prunePicks(){
 const size=()=>state.features.length+state.edges.length;
 for(let before=-1;before!==size();){
  before=size();
  const kept=new Set(pickSources().flatMap(({entries,allowed})=>entries.slice(0,allowed).map(({entry})=>entry)));
  for(const type of ['features','edges'])state[type]=state[type].filter(entry=>!entry.grantedBy||kept.has(entry)||isPickOutOfRules(entry));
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
// Ways to take a Feature: none without its Class, one per specialization when it is tagged [Branch].
function openAcquisitions(item){
 const {id,classId,specialization}=item,cls=catalogFor('classes').find(candidate=>candidate.id===classId);
 if(!cls)return [{id}];
 if(!window.PTUSpecializationEngine.isRepeatable(cls,item))return classEntryOf(item,{specialization})?[{id}]:[];
 return state.classes.filter(entry=>classOf(entry)?.id===classId).flatMap(specializationNames).map(name=>({id,specialization:name}));
}
// Options of one pick for the slot of an entry, with what prevents each one.
function pickChoices({pick,entries,scope},current){
 const {pickType,isPick}=window.PTUFeatureEngine,type=pickType(pick),others=state[type].filter(entry=>entry!==current?.entry);
 const times=(id,specialization='')=>others.filter(entry=>pickedItem(type,entry)?.id===id&&(entry.specialization||'')===specialization).length;
 let options=pickOptions(pick,scope),waive=pick.waive;
 if(pick.fallback){
  const elsewhere=new Set(state[type].filter(entry=>!entries.some(used=>used.entry===entry)).map(entry=>pickedItem(type,entry)?.id));
  if(options.every(option=>elsewhere.has(option.id))){
   waive=undefined;
   options=catalogFor(type).filter(item=>!item.tags?.includes('Class')).flatMap(openAcquisitions);
  }
 }
 return options.map(({id,requires,specialization})=>{
  const item=type==='edges'?catalogFor('edges').find(edge=>edge.id===id):listFeature(id);
  const limit=item.repeatable?Infinity:item.maxTimes||1,check=prereqStatus(item,{waive,requires,scope:specialization&&classEntryOf(item,{specialization})});
  return {item,specialization,value:specialization?`${id}::${specialization}`:id,blocked:times(id,specialization)>=limit?'already acquired':check.ok||check.unknown?'':check.missing.join(', ')};
 });
}
function pickControl(source){
 const {feature,pick,allowed,entries,scope}=source,{pickType}=window.PTUFeatureEngine,type=pickType(pick);
 return Array.from({length:Math.max(allowed,entries.length)},(_,slot)=>{
  const current=entries[slot],picked=current?pickedItem(type,current.entry):null,isCurrent=({item,specialization=''})=>item.id===picked?.id&&specialization===(current.entry.specialization||''),choices=pickChoices(source,current),problem=slot>=allowed?'no longer available':picked?choices.find(choice=>isCurrent(choice))?.blocked:'';
  const label=`${pick.label}${allowed>1?` ${slot+1}`:''}`;
  return `<div class="feature-pick ${problem?'is-invalid':''}"><label class="stat-feature-choice"><span>${esc(label.toUpperCase())}</span><select data-pick-feature="${esc(feature.id)}" data-pick-id="${esc(pick.id)}" data-pick-slot="${slot}" ${scope?`data-pick-class="${state.classes.indexOf(scope)}"`:''} aria-label="${esc(`${feature.name}: ${label}`)}"><option value="">CHOOSE…</option>${choices.map(choice=>{const {item,specialization,value,blocked}=choice;return `<option value="${esc(value)}" ${isCurrent(choice)?'selected':blocked?'disabled':''}>${esc(featureLabel(item,{specialization}))}${blocked?` · ${esc(blocked)}`:''}</option>`;}).join('')}</select></label>${picked&&type==='features'?choiceControl(picked,current.entry,type,current.index)+rulesButton(picked):''}${problem?`<small>${esc(problem)}</small>`:''}</div>`;
 }).join('');
}
function pickIssues(){
 const {pickType}=window.PTUFeatureEngine,sources=pickSources();
 const known=new Set(sources.flatMap(source=>source.entries.map(({entry})=>entry)));
 const lost=[...state.features,...state.edges].filter(entry=>entry.grantedBy&&!known.has(entry)).map(entry=>`${entry.name} came from ${listFeature(entry.grantedBy)?.name||'a Feature'}, which is no longer acquired.`);
 return [...lost,...sources.flatMap(({feature,pick,allowed,entries})=>{
  const left=allowed-entries.length,issues=left?[`${feature.name}: ${left>0?`choose ${left} more`:`remove ${-left}`} (${pick.label}).`]:[];
  entries.forEach(({entry})=>{const item=pickedItem(pickType(pick),entry),check=item?prereqStatus(item,{...acquisitionContext(entry),scope:classEntryOf(item,entry)}):null;if(check?.invalid)issues.push(`${featureLabel(item,entry)} (${feature.name}): ${check.reason}`);});
  return issues;
 })];
}
// Each Rank counts as a Feature (Core p. 58). What another Feature gives doesn't count.
// scope: counts a single specialization of a [Branch] Class.
function classFeatureCount(classId,scope){
 const counted=new Map(),{isBranch}=window.PTUSpecializationEngine;
 state.features.forEach(entry=>{
  const feature=featureOf(entry);if(feature?.category!=='Class Feature'||(classId&&feature.classId!==classId)||!inScope(feature,entry,scope))return;
  counted.set(`${feature.id}:${entry.specialization||''}`,window.PTUFeatureEngine.rankOf(feature,entry)-(entry.grantedBy?1:0));
 });
 state.classes.forEach((entry,index)=>{
  const cls=classOf(entry),root=classRootFeature(cls);if(!root||(classId&&cls.id!==classId)||(classOf(scope)?.id===cls.id&&isBranch(cls)&&entry!==scope))return;
  const key=`${root.id}:${isBranch(cls)?index:''}`;if(!counted.has(key))counted.set(key,1);
 });
 return [...counted.values()].reduce((sum,ranks)=>sum+ranks,0);
}
// scope: Class entry the judged element belongs to, if any. knownIds: owned Features, when already computed.
function prerequisiteContext(cls,scope,knownIds){
 const item=(type,id)=>catalogFor(type).find(x=>x.id===id);
 const acquired=(list,id,type)=>list.find(x=>x.featureId===id||(!x.featureId&&String(x.name||'').toLowerCase()===String(item(type,id)?.name||'').toLowerCase()));
 let ownedIds=knownIds;const owned=()=>ownedIds??=ownedFeatureIds(scope);
 return {
  hasFeature:id=>owned().has(id),
  featureName:id=>listFeature(id)?.name||id,
  featureRank:id=>window.PTUFeatureEngine.rankOf(listFeature(id),acquired(state.features.filter(entry=>inScope(featureOf(entry),entry,scope)),id,'features')),
  hasEdge:id=>Boolean(acquired(state.edges,id,'edges')),
  edgeName:id=>item('edges',id)?.name||id,
  edgeChoices:id=>state.edges.filter(edge=>acquired([edge],id,'edges')).map(edge=>String(edge.type||edge.choice||edge.selectedType||'').trim()).filter(Boolean),
  edgeChoiceIsText:id=>Boolean(item('edges',id)?.choice?.text),
  skillNames:SKILLS.map(([name])=>name),
  skillRank:rank,
  trainerLevel:state.level,
  className:id=>item('classes',id)?.name||id,
  classFeatureCount:id=>classFeatureCount(id,scope),
  // A Feature taken in two specializations is two Features.
  taggedFeatureCount:(tag,except=[])=>{
   const repeated=state.features.filter(entry=>entry.specialization&&featureOf(entry)?.tags?.includes(tag)&&!except.includes(featureOf(entry).id)),ids=[...(knownIds||ownedFeatureIds())].filter(id=>!except.includes(id));
   return ids.filter(id=>listFeature(id)?.tags?.includes(tag)).length+repeated.length-new Set(repeated.map(entry=>featureOf(entry).id)).size;
  },
  statValue:name=>allocatedStatValue(name)+statFeatureBonuses()[name],
  knownMoves,
  chosenOptions:id=>{const cls=item('classes',id),entry=state.classes.find(x=>sameName(x.name,cls.name)),{label,plural=`${label}s`}=cls.choice;return {names:classChoiceOptions(cls,entry).map(option=>option.name),label,plural,allowed:choiceCount(cls,entry)};},
  // Types of the Trainer's Type-Linked Classes. open: one of them has no Type yet.
  linkedTypes:()=>{const lists=state.classes.map(entry=>({entry,linked:classOf(entry)?.linkedType})).filter(({linked})=>linked).map(({entry,linked})=>linked==='chosen'?classChoiceOptions(classOf(entry),entry).map(option=>option.name):[linked]);return {types:lists.flat(),open:lists.some(list=>!list.length)};},
  classChoices:id=>{const other=item('classes',id),entries=state.classes.filter(entry=>classOf(entry)?.id===id);return {taken:entries.length,options:entries.flatMap(entry=>classChoiceOptions(other,entry)),all:other.choice?.options||[]};},
  specialization:window.PTUSpecializationEngine.isBranch(cls)?{label:cls.choice.label,count:cls.choice.count||1,options:classChoiceOptions(cls,scope)}:null
 };
}
// Conditions of a catalogue item up to the given Rank; each Rank also requires the previous ones.
function prerequisiteConditions(item,targetRank=1){
 const {requires,requiresByRank}=window.PTU_CATALOG?.relations||{};
 return requires?.[item?.id]||Object.entries(requiresByRank?.[item?.id]||{}).filter(([number])=>Number(number)<=targetRank).flatMap(([,conditions])=>conditions);
}
// context.scope: Class entry the item is judged in; needed for what a [Branch] Class repeats.
function prereqStatus(item,context={}){
 const {evaluate,RANKS:ranks}=window.PTUPrerequisiteEngine,entry=state.features.find(x=>x.featureId&&x.featureId===item?.id&&inScope(item,x,context.scope));
 const cls=catalogFor('classes').find(x=>x.id===(item?.classId||item?.id)),scope=context.scope||(item?.classId?classEntryOf(item,entry):undefined);
 const {waive,requires}='waive' in context?context:acquisitionContext(entry,item);
 const conditions=waive==='all'?[]:requires||prerequisiteConditions(item,Math.max(1,Number(context.rank||entry?.rank)||1));
 const evaluation=prerequisiteContext(cls,scope,context.ownedIds);
 evaluation.ownChoices=item?.choice&&entry?classChoiceOptions(item,entry).map(option=>option.name):[];
 if(waive==='skills')evaluation.skillRank=()=>ranks.length;
 evaluation.ownedPokemon=()=>state.pokemon?.length?ownedPokemonFacts(item):undefined;evaluation.speciesName=id=>catalogFor('species').find(species=>species.id===id)?.name;
 return evaluate({all:conditions},evaluation);
}
// Whether a Feature gives another one, directly or as an option.
function givesFeature(source,id){
 return (window.PTU_CATALOG.relations?.grants?.[source.id]||[]).some(grant=>grant.feature===id)||(source.picks||[]).some(pick=>pick.features?.some(option=>option===id||option.feature===id));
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
  // What another Feature of the Class gives, such as an Archive, is linked to the first one giving it.
  const refs=prerequisiteLinks(feature).map(ref=>all.some(candidate=>candidate.id===ref.id)?ref:{...ref,id:all.find(candidate=>givesFeature(candidate,ref.id))?.id}).filter((ref,index,list)=>ref.id!==feature.id&&all.some(candidate=>candidate.id===ref.id)&&list.findIndex(other=>other.id===ref.id)===index);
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
const ELEMENTAL_TYPES=['Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'];
// Takes a Class away with its Features, after confirmation. False when the user declines.
function removeClass(index){
 const entry=state.classes[index],lost=featuresOfClass(entry),bought=lost.filter(item=>!item.grantedBy);
 if(bought.length&&!confirm(`Remove ${classLabel(entry)} and its ${bought.length} Feature${bought.length>1?'s':''}?`))return false;
 const root=classRootFeature(classOf(entry));
 state.features=state.features.filter(item=>!bought.includes(item)&&(!root||featureOf(item)?.id!==root.id));
 state.classes.splice(index,1);
 if(selectedClassIndex>=index)selectedClassIndex=Math.max(0,selectedClassIndex===index?Math.min(index,state.classes.length-1):selectedClassIndex-1);
 return true;
}
// Changes an option chosen with a Class. In a [Branch] Class, [Branch] Features follow the new specialization and
// those of the former one are lost, after confirmation. False when the user declines.
function setClassChoice(entry,key,value){
 const cls=classOf(entry),{isBranch,isRepeatable}=window.PTUSpecializationEngine,former=entry[key]||'';
 if(isBranch(cls)){
  const own=featuresOfClass(entry),root=classRootFeature(cls),lost=own.filter(item=>former&&featureOf(item).specialization===former&&(!item.grantedBy||item.grantedBy===root?.id));
  if(lost.length&&!confirm(`Changing ${former} to ${value} removes: ${lost.map(item=>item.name).join(', ')}. Continue?`))return false;
  own.filter(item=>isRepeatable(cls,featureOf(item))&&(item.specialization||'')===former).forEach(item=>{item.specialization=value;});
  state.features=state.features.filter(item=>!lost.includes(item));
 }
 entry[key]=value;return true;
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
// Index of a Feature acquired in a Class entry, or -1.
function acquiredIndex(feature,classEntry){return state.features.findIndex(entry=>featureOf(entry)?.id===feature.id&&classEntryOf(feature,entry)===classEntry);}
function renderClassTree(classItem,classIndex){
 let graph=classFeatureGraph(classItem);
 const classEntry=state.classes[classIndex],{isBranch,isRepeatable}=window.PTUSpecializationEngine,branch=isBranch(classItem),names=specializationNames(classEntry);
 if(branch){
  const keep=new Set(graph.nodes.filter(node=>!node.specialization||names.includes(node.specialization)).map(node=>node.id));
  graph=compactClassTreeGraph({...graph,nodes:graph.nodes.filter(node=>keep.has(node.id)),links:graph.links.filter(link=>keep.has(link.from)&&keep.has(link.to))});
 }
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
// A Class Feature bought in a Class the Trainer no longer has.
function isOrphan(entry){const item=featureOf(entry);return Boolean(item?.classId&&!entry.grantedBy&&!classEntryOf(item,entry));}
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
   const graph=classFeatureGraph(item);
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
  const header=type==='classes'?`<div class="class-entry-header"><span class="class-header-emblem" aria-hidden="true">${classIcon(item)}</span><div class="class-header-copy"><span class="class-header-index">${String(i+1).padStart(2,'0')}</span><small>ACTIVE CLASS ${String(i+1).padStart(2,'0')} · ${esc(item?.group||item?.category||'SPECIALIZATION')}</small>${item||outOfRules?`<strong class="entry-name">${esc(classLabel(e))}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="classes" data-index="${i}" data-key="name" placeholder="Choose a Class…" value="${esc(e.name)}">`}</div><button class="entry-remove" data-remove="classes" data-index="${i}" aria-label="Remove Class">×</button></div>`:type==='edges'?`<div class="entry-row edge-entry-row">${item||outOfRules?`<strong class="entry-name">${esc(item?.name||e.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove Edge">×</button></div>`:`<div class="entry-row">${item?`<strong class="entry-name">${esc(item.name)}</strong>`:`<input list="${dl}" autocomplete="off" data-entry="${type}" data-index="${i}" data-key="name" placeholder="Add ${labels[type][0]}…" value="${esc(e.name)}">`}${type==='features'?'':`<label class="entry-level"><span>LVL</span><input data-entry="${type}" data-index="${i}" data-key="level" type="number" min="1" title="Level acquired" value="${e.level||1}"></label>`}<button class="entry-remove" data-remove="${type}" data-index="${i}" aria-label="Remove ${labels[type][0]}">×</button></div>`;
  const classEntryInvalid=type==='classes'&&item&&(requiredLevel(item)>state.level||(!check.ok&&!check.unknown));const classEntryReview=type==='classes'&&item&&!check.ok&&check.unknown;
  return {category:(type==='edges'||type==='features')?(orphan?'Other':item?.category||(type==='features'||outOfRules?'Other':'')):'',edgeName:item?.name||'',skillName:e.skillName||'',rankTier:type==='edges'?RANK_SKILL_EDGES.indexOf(item?.name):-1,html:`<article class="entry-card ${type}-entry-card ${type==='classes'?'class-entry-card':''} ${type==='edges'&&item?.category==='Skill'?'skill-edge-entry':''} ${skillEdgeIssue?'is-invalid':''} ${warning&&!check.unknown?'has-warning':''} ${classEntryInvalid||featureEntryInvalid||edgeEntryInvalid?'is-invalid':''} ${classEntryReview||featureEntryReview?'needs-review':''}">${header}${e.grantedBy?`<p class="entry-source">GIVEN BY ${esc((listFeature(e.grantedBy)?.name||'').toUpperCase())} · NO SLOT USED</p>`:type==='features'&&e===freeTraining?'<p class="entry-source">FREE TRAINING FEATURE · PREREQUISITES IGNORED</p>':''}${outOfRulesNotice}${content}</article>`};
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
   const check=item?prereqStatus(item,{scope:e}):{ok:true,unknown:false};
   const invalid=isOutOfRules(type,e)||item&&(requiredLevel(item)>state.level||classChoiceIssue(item,e)||statChoiceMissing(item,e)||(!check.ok&&!check.unknown));
   const review=item&&!check.ok&&check.unknown;
   return `<div class="class-tab-item"><button type="button" role="tab" id="class-tab-${i}" aria-controls="classesList" aria-selected="${i===selectedClassIndex}" class="class-select-tab ${i===selectedClassIndex?'is-active':''} ${invalid?'is-invalid':''} ${review?'needs-review':''}" data-class-tab="${i}"><span class="class-tab-emblem">${classIcon(item)}</span><span class="class-tab-copy"><strong>${esc(item?.name||e.name||'NEW CLASS')}</strong><small>${item?esc(specializationNames(e).join(', ').toUpperCase()||`CLASS ${String(i+1).padStart(2,'0')}`):isOutOfRules(type,e)?'NOT IN THESE RULES':'SELECT A CLASS'}</small></span><span class="class-tab-status" aria-hidden="true">${invalid?'!':review?'?':item?'●':'＋'}</span></button><button type="button" class="class-tab-remove" data-remove="classes" data-index="${i}" aria-label="Remove ${esc(item?.name||'Class slot')}" title="Remove Class">×</button></div>`;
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
function refreshPrerequisiteViews(){['classes','edges','features'].forEach(renderEntries);renderProgressionCounts();renderProfile();renderSkills();renderStats();renderDerived();renderTrainerMoves();renderTrainerAbilities();}
function listFeature(id){return id?catalogFor('features').find(x=>x.id===id)||catalogFor('grantedFeatures').find(x=>x.id===id):undefined}
// Abilities, Moves, items and Poké Edges are linked by id, or by name in a choice.
function listElement(kind,{id,name}){return catalogFor({ability:'abilities',move:'moves',item:'items',pokeEdge:'pokeEdges',capability:'capabilities',moveKeyword:'moveKeywords',skill:'skills',species:'species',rule:'rules'}[kind]).find(element=>id?element.id===id:sameName(element.name,name));}
// Abilities, Moves, Capabilities or Poké Edges of an element with what is chosen for it on the sheet. A Class Feature has the options of its Class.
function elementsOf(kind,item){
 const cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),isRoot=cls&&classRootFeature(cls)?.id===item.id,chosen=(owner,entries)=>entries.flatMap(entry=>classChoiceOptions(owner,entry)).map(option=>option.name);
 const ofClass=cls?chosen(cls,state.classes.filter(entry=>classOf(entry)?.id===cls.id)):[],entries=state.features.filter(entry=>featureOf(entry)?.id===item.id),own=isRoot?ofClass:item.choice?chosen(item,entries):[];
 const rank=Math.max(1,...entries.map(entry=>window.PTUFeatureEngine.rankOf(item,entry)));
 return window.PTUFeatureEngine.linkedElements(kind,{choice:(isRoot?cls:item).choice,grants:window.PTU_CATALOG.relations?.grants?.[item.id],own,ofClass,rank}).map(link=>({...link,...(link.terrains==='chosen'&&{terrains:ofClass}),element:listElement(kind,link)}));
}
// What the Features and Edges of the Trainer give them for good: [{…link, element, source}], with the name of each one.
// temporary: also what they only give for a time.
function trainerLinks(kind,temporary=false){
 const edges=catalogFor('edges').filter(edge=>state.edges.some(entry=>sameName(entry?.name,edge.name)));
 return [...edges,...[...ownedFeatureIds()].map(listFeature)].flatMap(item=>elementsOf(kind,item).filter(link=>link.element&&link.chosen&&!link.pokemon&&(temporary||!link.temporary)).map(link=>({...link,source:item.name})));
}
// Abilities or Moves of the Trainer: Map of each one → names of the Features and Edges giving it.
function trainerElements(kind){
 const owned=new Map();
 trainerLinks(kind).forEach(({element,source})=>owned.set(element,[...new Set([...(owned.get(element)||[]),source])]));
 return owned;
}
// Special Capabilities of the Trainer: Map of each one → {sources, terrains}, from Features, Edges, Abilities, Moves and equipped gear.
// Those that last for a time are only shown in the rules.
function trainerSpecialCapabilities(){
 const owned=new Map(),of=(list,source)=>(list||[]).filter(link=>!link.temporary).map(link=>({...link,element:listElement('capability',{id:link.capability}),source}));
 [...trainerLinks('capability'),...[...trainerAbilities().keys(),...trainerMoves().keys()].flatMap(own=>of(own.capabilities,own.name)),...equippedGear().flatMap(({card,item})=>of(item?.equipped?.capabilities,card.name))]
  .filter(({terrains})=>!terrains||terrains.length).forEach(({element,terrains=[],source})=>{const known=owned.get(element)||{sources:[],terrains:[]};owned.set(element,{sources:[...new Set([...known.sources,source])],terrains:[...new Set([...known.terrains,...terrains])]});});
 return owned;
}
// Whether the Trainer has a Special Capability: undefined when it is only for a time.
function trainerHasCapability(name){
 if([...trainerSpecialCapabilities().keys()].some(element=>element.name===name))return true;
 return trainerLinks('capability',true).some(({element})=>element.name===name)?undefined:false;
}
function capabilityLabel(capability,terrains=[]){return capability.name+(terrains.length?` (${terrains.join(', ')})`:'');}
function trainerAbilities(){return trainerElements('ability');}
// Moves the Trainer learns, with those that the keyword Connection of an Ability teaches (Core p. 310).
function trainerMoves(){
 const moves=trainerElements('move');
 trainerAbilities().forEach((sources,ability)=>{const move=ability.connection&&listElement('move',{name:ability.connection});if(move)moves.set(move,[...(moves.get(move)||[]),ability.name]);});
 return moves;
}
function isKnownMove(name){const {learned,written}=knownMoves();return [...learned,...written].some(move=>sameName(move.name,name));}
// learned: from the sheet. written: those of the equipped Weapons and the ones entered by hand; without a Frequency when unknown.
function knownMoves(){
 const learned=[...trainerMoves().keys()],names=[...weaponMoves().map(({move})=>move.name),...(state.trainerMoves||[]).map(move=>String(move.name||'').trim())].filter(Boolean);
 return {learned,written:names.map(name=>listElement('move',{name})||{name}).filter((move,index,list)=>!learned.includes(move)&&list.findIndex(other=>sameName(other.name,move.name))===index)};
}
function rulesText(item){return String(item?.effect||item?.summary||item?.description||'').trim();}
// The bonus Skill Edges of Levels 2, 6 and 12 that the Edges using a slot can't fill.
function bonusEdgeIssues(entries){
 const edges=entries.map(entry=>catalogFor('edges').find(item=>sameName(item.name,entry.name))).map(item=>({skill:item?.category==='Skill',requiredLevel:item?requiredLevel(item):1}));
 const {open,excess}=window.PTUProgressionEngine.bonusEdgeProblem(edges,state.level,state.statMilestones);
 return excess?[`${excess} Edge(s) can't use a bonus slot. Bonus Edges must be Skill Edges that don't reach the Rank opened at that Level: ${open.map(({level,rank})=>`Level ${level}, not up to ${rank}`).join('; ')}.`]:[];
}
function renderValidation(type){
 let box=$(type+'List'),issues=[];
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
 let el=(type==='features'||type==='edges')?$(type+'Validation'):box.parentElement.querySelector('.group-validation');
 if(!el){el=document.createElement('div');el.className='group-validation validation';box.after(el)}
 el.innerHTML=issues.map(x=>`<div class="validation-item">${esc(x)}</div>`).join('');
 el.setAttribute('aria-live','polite');
}

function rulesLine(label,text){return text?`<div class="feature-rules-line"><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`:'';}
function sourceName(id){return id==='core'?'Core 1.05':catalogFor('sources').find(source=>source.id===id)?.name||'';}
// Some sources have no pages.
function pageReference({source,sourcePage}){return `${sourceName(source)}${sourcePage?` · p. ${sourcePage}`:''}`;}
// The page of the element, and those of the patches that changed it since. A placeholder is named by a book that doesn't print its rules, and `rulesSource` says when they come from elsewhere.
function sourceLine(item){return `${item.placeholder?rulesParagraphs('This rules version names it without giving its rules.'):item.rulesSource==='community'?rulesParagraphs('The book only names it. Its rules come from a community database.'):''}<p class="feature-rules-source">${esc([pageReference(item),...(item.changedBy||[]).map(change=>`Changed by ${pageReference(change)}${change.note?`: ${change.note}`:''}`)].join('\n'))}</p>`;}
// A long text of the book, one block for each of its paragraphs.
function rulesParagraphs(text){return text?text.split('\n').map(line=>`<p class="feature-rules-text">${esc(line)}</p>`).join(''):'';}
// One rule to unfold, with its list of entries. The label says what it is.
function rulesEntry(name,label,{effect,items=[]}){return `<details class="rules-entry"><summary>${esc(name)}${label?` <small>${esc(label)}</small>`:''}</summary>${ruleTextMarkup({effect,items})}</details>`;}
function ruleTextMarkup({effect,items=[]}){return `${rulesParagraphs(effect)}${items.length?`<dl>${items.map(item=>rulesLine(item.name,item.text)).join('')}</dl>`:''}`;}
// Reference rules about a Feature Tag or a frequency: kind is tag, frequency or moveFrequency.
function explanationsMarkup(kind,value,label){return catalogFor('rules').filter(rule=>rule.explains?.[kind]&&new RegExp(rule.explains[kind]).test(value||'')).map(rule=>rulesEntry(rule.name,label,rule)).join('');}
// Rank, dice and bonus of the Trainer in a Skill, in words.
function trainerSkillText(name){
 const dice=rank(name),bonus=skillCheckBonuses().bonuses[name]||0,counted=effectRanks()[name];
 return [`${RANKS[dice-1]}: ${dice}d6${bonus?`+${bonus}`:''}.`,bonus?`+${bonus} from acquired Edges and equipped gear.`:'',counted>dice?virtuosoText(counted,dice):''].filter(Boolean).join(' ');
}
function skillRulesMarkup(skill){
 const edges=(skill.edges||[]).map(id=>catalogFor('edges').find(edge=>edge.id===id).name).join(', ');
 return `<p class="feature-rules-tags">${esc(skill.category)} Skill</p>${rulesParagraphs(skill.effect)}<dl>${rulesLine('YOUR TRAINER',trainerSkillText(skill.name))}${rulesLine('EDGES',edges)}</dl>${sourceLine(skill)}`;
}
// Rules version of the Trainer and of the next ones. There is nothing to choose with a single version.
function rulesVersionMarkup(){
 const versions=window.PTUVersionEngine.versionsOf(rulesCatalog),known=window.PTUVersionEngine.findVersion(rulesCatalog,state.rulesVersion);
 if(versions.length<2)return `<dl>${rulesLine('RULES VERSION',rulesVersionName(state.rulesVersion))}</dl>`;
 const {isCustom}=window.PTUVersionEngine,custom=versions.filter(isCustom),trunk=versions.filter(version=>!isCustom(version)),options=(list,selected)=>list.map(version=>`<option value="${esc(version.id)}" ${version.id===selected?'selected':''}>${esc(version.name)}</option>`).join('');
 const select=(label,attribute,selected,first='')=>`<label><span>${label}</span><select ${attribute}>${first}${options(trunk,selected)}${custom.length?`<optgroup label="Custom versions">${options(custom,selected)}</optgroup>`:''}</select></label>`;
 const unknown=known?'':`<option value="" selected>${esc(state.rulesVersion)}: unknown version</option>`;
 return `<div class="rules-version">${select('RULES OF THIS TRAINER','data-rules-version',state.rulesVersion,unknown)}${select('RULES OF NEW TRAINERS','data-default-rules',preferredRules(),'<option value="">Newest version</option>')}</div>${known?.author?`<dl>${rulesLine('CREATED BY',known.author)}</dl>`:''}${known?rulesParagraphs(known.notes):rulesParagraphs('This site doesn\'t have the rules version of this Trainer, so the newest one it knows is used.')}`;
}
// Elements this Trainer loses or gains with a version aren't deleted: switching back restores them.
function setRulesVersion(id){if(!id)return;state.rulesVersion=id;useRules();render();save();}
// Every reference rule, in the groups of the catalogue.
function referenceMarkup(){
 const rules=catalogFor('rules'),groups=[...new Set(rules.map(rule=>rule.group))];
 const section=(title,list)=>`<h4>${esc(title)}</h4>${list.map(entry=>rulesEntry(entry.name,`p. ${entry.sourcePage}`,entry)).join('')}`;
 return `<section class="feature-rules"><h3>Reference rules</h3>${rulesVersionMarkup()}${groups.map(group=>section(group,rules.filter(rule=>rule.group===group))+(group==='Skill Checks'?section('Skills',catalogFor('skills')):'')).join('')}</section>`;
}
// Rules of an Ability, with those of its keywords (Core p. 310).
function abilityRulesMarkup(ability){
 const keywords=(ability.keywords||[]).map(name=>catalogFor('abilityKeywords').find(keyword=>keyword.name===name)).filter(Boolean);
 return `<dl>${rulesLine('FREQUENCY',ability.activation)}${rulesLine('RANGE',ability.range)}${rulesLine('TRIGGER',ability.trigger)}${rulesLine('TARGET',ability.target)}${rulesLine('EFFECT',ability.effect)}${rulesLine('SOURCE NOTE',ability.dataNote)}${keywords.map(({name,effect,dataNote,items=[]})=>rulesLine(`KEYWORD · ${name.toUpperCase()}`,[effect,dataNote,...items.map(item=>`${item.name}: ${item.text}`)].filter(Boolean).join('\n'))).join('')}</dl>${sourceLine(ability)}`;
}
// Figures of a Move in one line, as on its card.
function moveLine(move){return [move.type,move.frequency,move.ac&&`AC ${move.ac}`,typeof move.damageBase==='number'&&`DB ${move.damageBase}`,move.damageClass,move.range].filter(Boolean).join(' · ');}
function moveRulesMarkup(move){
 const named=(type,names=[])=>names.map(name=>catalogFor(type).find(keyword=>keyword.name===name)).filter(Boolean);
 const chart=window.PTU_CATALOG.damageChart?.[move.damageBase],keywords=[...named('rangeKeywords',move.rangeKeywords),...named('moveKeywords',move.keywords)];
 const lines=[['TYPE',move.type],['FREQUENCY',move.frequency],['AC',move.ac],['DAMAGE BASE',move.damageBase&&(chart?`${move.damageBase}: ${chart.dice}, or ${chart.set[1]}`:move.damageBase)],['CLASS',move.damageClass],['RANGE',move.range],['TRIGGER',move.trigger],['SET-UP EFFECT',move.setUpEffect],['RESOLUTION EFFECT',move.resolutionEffect],['EFFECT',move.effect],['SPECIAL',move.special],['NOTE',move.note],['CONTEST',[move.contestType,move.contestEffect].filter(Boolean).join(' · ')],['WEAPON MOVE',move.weaponRank],['LIMITATION',move.limitation],['WEAPON SUGGESTIONS',move.weaponSuggestions],['SOURCE NOTE',move.dataNote]];
 return `<dl>${lines.map(([label,text])=>rulesLine(label,text)).join('')}</dl>${explanationsMarkup('moveFrequency',move.frequency,'frequency')}${keywords.map(keyword=>rulesEntry(keyword.name,'keyword',keyword)).join('')}${sourceLine(move)}`;
}
// When nested, it leaves out the rules of the section, which a list of items would repeat.
function itemRulesMarkup(item,variant=null,nested=false){
 const engine=window.PTUItemEngine,move=item.move&&listElement('move',{id:item.move}),section=catalogFor('itemSections').find(entry=>entry.id===item.section),names=engine.variantsOf(item).map(entry=>entry.name+(entry.cost?` ${engine.costText(item,entry)}`:'')),also=item.also,alsoIn=also&&catalogFor('itemSections').find(entry=>entry.id===also.section);
 const weaponMoves=Object.entries(item.weaponMoves||{}).map(([rank,id])=>[`${rank.toUpperCase()} MOVE`,listElement('move',{id})?.name]);
 const lines=[['COST',engine.costText(item,variant)],['MODIFIER',item.modifier],['SLOT',item.twoHanded?'Main Hand and Off-Hand':item.slots?.join(' or ')],['WEAPON',item.weaponType&&`${item.weaponType}${item.arcane?' Arcane':''}`],...weaponMoves,['REAGENTS',item.reagents],[typeof item.variants==='string'?item.variants.toUpperCase():'VARIETY',variant?.name||names.join(', ')],['EFFECT',item.effect],['NOTE',item.note],['SOURCE NOTE',item.dataNote],...(also?[[`ALSO IN ${alsoIn.name.toUpperCase()}`,[also.effect,also.cost&&engine.costText(also),also.note,`p. ${also.sourcePage}`].filter(Boolean).join(' · ')]]:[])];
 const entry=(title,effect,items)=>rulesEntry(title,'section rules',{effect,items});
 return `<dl>${lines.map(([label,text])=>rulesLine(label,text)).join('')}</dl>${move?`<h4>${esc(move.name)}</h4>${moveRulesMarkup(move)}`:''}${nested?'':(section.effect?entry(section.name,section.effect):'')+(section.details||[]).map(detail=>entry(detail.title,detail.text,detail.items)).join('')}${sourceLine(item)}`;
}
// Section, group and price of an item in one line, as on its inventory card.
function itemLine(item,variant=null){const section=catalogFor('itemSections').find(entry=>entry.id===item.section);return [item.group||section.name,item.modifier&&`Capture ${item.modifier}`,item.weaponType,window.PTUItemEngine.costText(item,variant)].filter(Boolean).join(' · ');}
// Items an element lets its owner make, with their crafting cost and what each one needs.
function craftListMarkup(item){
 const crafts=window.PTU_CATALOG.relations?.crafts?.[item.id]||[];if(!crafts.length)return '';
 return `<h4>Items</h4>${crafts.map(({item:id,cost,rank,choice,skill,skillRank})=>{const made=listElement('item',{id}),detail=[rank&&`Rank ${rank}`,choice,skill&&`${skillRank} ${skill}`,cost&&`made for ${window.PTUItemEngine.costText({cost})}`].filter(Boolean).join(' · ');return `<details class="rules-entry"><summary>${esc(made.name)}${detail?` <small>${esc(detail)}</small>`:''}</summary>${itemRulesMarkup(made,null,true)}</details>`;}).join('')}`;
}
function capabilityRulesMarkup(capability){
 const group=window.PTU_CATALOG.capabilityGroups.find(entry=>entry.name===capability.group);
 return `<dl>${rulesLine('EFFECT',capability.effect)}${rulesLine(`${group.name.toUpperCase()} CAPABILITIES`,group.effect)}${rulesLine('SOURCE NOTE',capability.dataNote)}</dl>${detailsMarkup(capability)}${sourceLine(capability)}`;
}
// Rules of a Poké Edge. They all share the rules printed before their list (Core p. 204).
function pokeEdgeRulesMarkup(edge){
 const points=`${edge.tutorPoints} Tutor Point${edge.tutorPoints>1?'s':''}${edge.tags?' each Rank':''}`,shared=window.PTU_CATALOG.pokeEdgeRules;
 return `<dl>${rulesLine('TAGS',edge.tags?.map(tag=>`[${tag}]`).join(' '))}${rulesLine('PREREQUISITES',edge.prerequisites)}${rulesLine('COST',points)}${rulesLine('EFFECT',edge.effect)}${rulesLine('NOTE',edge.note)}${rulesLine('SOURCE NOTE',edge.dataNote)}${rulesLine('ALL POKÉ EDGES',shared.effect)}</dl>${sourceLine(edge)}`;
}
// A link that opens the rules of an element, with a detail printed after its name.
function elementLink(kind,id,detail=''){const element=listElement(kind,{id});return `<button type="button" class="feature-rules-link" data-${kind.replace(/[A-Z]/g,letter=>`-${letter.toLowerCase()}`)}-rules="${esc(id)}">${esc(element.name)}</button>${detail!==''?` ${esc(detail)}`:''}`;}
// An Ability or a Special Capability of a species, as its entry prints it.
function speciesAbilityLink(entry){return typeof entry==='string'?elementLink('ability',entry):entry.options?entry.options.map(speciesAbilityLink).join(' / ')+(entry.note?` (${esc(entry.note)})`:''):elementLink('ability',entry.ability,`(${entry.choice})`);}
function specialCapabilityLink(link){return typeof link==='string'?elementLink('capability',link):elementLink('capability',link.capability,link.terrains?`(${link.terrains.join(', ')})`:link.value??`(${link.note})`);}
// Figures, Capabilities and Skills of a species, or what one of its forms has of its own.
function speciesBodyMarkup({types,baseStats,statChanges,ability,abilities,size,height,weight,weightClass,capabilities={},capabilityNotes={},specialCapabilities=[],skills}){
 const line=(label,html)=>html?`<div class="feature-rules-line"><dt>${label}</dt><dd>${html}</dd></div>`:'',list=(label,values={},signed=false)=>rulesLine(label,Object.entries(values).map(([name,value])=>`${name} ${signed&&value>0?'+':''}${value}`).join(' · '));
 const figures=Object.entries(capabilities).map(([id,value])=>elementLink('capability',id,value+(capabilityNotes[id]?` (${capabilityNotes[id]})`:'')));
 return rulesLine('TYPE',types?.join(' / '))+list('BASE STATS',baseStats)+list('STAT CHANGES',statChanges,true)+line('ABILITY',ability&&elementLink('ability',ability))
  +Object.entries(abilities||{}).map(([tier,entries])=>line(`${tier.toUpperCase()} ABILITIES`,entries.map(speciesAbilityLink).join(' · '))).join('')
  +rulesLine('SIZE',[size,height,weight,weightClass&&`Weight Class ${weightClass}`].filter(Boolean).join(' · '))+line('CAPABILITIES',[...figures,...specialCapabilities.map(specialCapabilityLink)].join(' · '))+list('SKILLS',skills);
}
// The entries of the Pokédex that a step of an evolution names: one form, or each of them when the step doesn't say which.
function evolutionEntries(step){const all=catalogFor('species').filter(entry=>(entry.species||entry.name)===step.species),exact=all.filter(entry=>entry.name===[step.species,step.form].filter(Boolean).join(' '));return step.form||exact.length?exact:all;}
// The place of a species in its evolution, or 0 for a form that isn't in it.
function speciesStage(species){return species?.evolution.find(step=>evolutionEntries(step).includes(species))?.stage||0;}
// What a species can evolve into: [{step, species}], one for each form. `variant` marks those that only its evolution has, such as a Golurk made
// from an armor: they come last, and the Game Master says whether they exist.
function nextEvolutions(species){const stage=speciesStage(species),usual=stage?species.evolution.filter(step=>step.stage===stage+1).flatMap(step=>evolutionEntries(step).map(entry=>({step,species:entry}))):[],comesFrom=entry=>entry.evolution.some(step=>evolutionEntries(step).includes(species));return [...usual,...catalogFor('species').filter(({variantOf})=>variantOf&&usual.some(next=>next.species.id===variantOf)).filter(comesFrom).map(entry=>({step:entry.evolution.find(step=>evolutionEntries(step).includes(entry)),species:entry,variant:true}))];}
// What a variant has that the usual species doesn’t (GoT pp. 31–36), as [[label, html]].
function variantFacts({variantOf,rule,trainerFeature,livingWeapon}){
 const feature=trainerFeature&&catalogFor('features').find(({id})=>id===trainerFeature);
 return [
  variantOf&&['Variant of',[elementLink('species',variantOf),rule&&elementLink('rule',rule)].filter(Boolean).join(' · ')],
  feature&&['Trainer Feature',`<button type="button" class="feature-rules-link" data-feature-rules="${esc(feature.id)}">${esc(feature.name)}</button>. “Your Pokémon” means this one only`],
  livingWeapon&&['Living Weapon',Object.entries(livingWeapon).map(([rank,id])=>`${rank==='adept'?'Adept':'Master'} Move ${elementLink('move',id)}`).join(' · ')]
 ].filter(Boolean);
}
// The entry of a species. Its Abilities, Moves, Capabilities and relatives open their own rules.
function speciesRulesMarkup(species){
 const {genderRatio,levelUpMoves={},signatureMoves=[],heartScaleMoves=[],forms=[]}=species,nameOf=entry=>entry.species||entry.name,others=name=>catalogFor('species').filter(entry=>nameOf(entry)===name&&entry!==species);
 const moveEntry=(id,level)=>`<li>${level?`<small>${level==='Evo'?'On Evolution':`Level ${esc(level)}`}</small> `:''}${elementLink('move',id)} <small>${esc([listElement('move',{id}).type,level?signatureMoves.includes(id)&&'signature':heartScaleMoves.includes(id)&&'Heart Scale'].filter(Boolean).join(' · '))}</small></li>`;
 const moveList=(title,items,open='')=>items.length?`<details class="rules-entry" ${open}><summary>${title} <small>${items.length}</small></summary><ul class="feature-rules-list">${items.join('')}</ul></details>`:'';
 const relatives=others(nameOf(species)),evolution=species.evolution.map(step=>{const named=[step.species,step.form].filter(Boolean).join(' '),found=evolutionEntries(step),own=found.includes(species)||(!found.length&&step.species===nameOf(species));return `<li>${step.stage} · ${own||!found.length?`<strong>${esc(named)}</strong>`:found.map(entry=>elementLink('species',entry.id)).join(' / ')} <small>${esc([step.minLevel&&`Level ${step.minLevel}`,step.condition].filter(Boolean).join(' · '))}</small>${step.item?` <small>(${elementLink('item',step.item)})</small>`:''}</li>`;}).join('');
 const gender=typeof genderRatio==='number'?`${genderRatio}% male · ${100-genderRatio}% female`:genderRatio;
 return `<dl>${variantFacts(species).map(([label,html])=>`<div class="feature-rules-line"><dt>${label.toUpperCase()}</dt><dd>${html}</dd></div>`).join('')}${speciesBodyMarkup(species)}${rulesLine('GENDER RATIO',gender)}${rulesLine('EGG GROUPS',species.eggGroups.join(' · '))}${rulesLine('AVERAGE HATCH RATE',species.hatchDays&&`${species.hatchDays} days`)}${rulesLine('DIET',species.diet.join(' · '))}${rulesLine('HABITAT',species.habitat.join(' · '))}${rulesLine('NOTE',species.note)}${rulesLine('SOURCE NOTE',species.dataNote)}</dl>
 <h4>Evolution</h4><ul class="feature-rules-list is-steps">${evolution}</ul>${relatives.length?`<h4>Other forms</h4><ul class="feature-rules-list">${relatives.map(entry=>`<li>${elementLink('species',entry.id)}</li>`).join('')}</ul>`:''}
 ${forms.length?`<h4>Forms</h4>${forms.map(form=>`<details class="rules-entry"><summary>${esc(form.name)}</summary><dl>${speciesBodyMarkup(form)}</dl></details>`).join('')}`:''}
 <h4>Moves</h4>${moveList('Level Up',Object.entries(levelUpMoves).sort(([a],[b])=>(b==='Evo')-(a==='Evo')).flatMap(([level,ids])=>ids.map(id=>moveEntry(id,level))),'open')}${[['TM/HM','tmMoves'],['Egg','eggMoves'],['Tutor','tutorMoves'],['TM/Tutor','tmTutorMoves']].map(([title,field])=>moveList(title,(species[field]||[]).map(id=>moveEntry(id)))).join('')}${sourceLine(species)}`;
}
// What each kind of linked element is called, and how its rules and its line are written.
const ELEMENT_KINDS={ability:{title:'Abilities',rules:abilityRulesMarkup,sources:ability=>trainerAbilities().get(ability)},move:{title:'Moves',rules:moveRulesMarkup,line:moveLine,sources:move=>trainerMoves().get(move)},capability:{title:'Capabilities',rules:capabilityRulesMarkup,sources:capability=>trainerSpecialCapabilities().get(capability)?.sources},pokeEdge:{title:'Poké Edges',rules:pokeEdgeRulesMarkup},skill:{title:'Skills',rules:skillRulesMarkup},item:{title:'Items',rules:item=>itemRulesMarkup(item)},species:{title:'Species',rules:speciesRulesMarkup},moveKeyword:{title:'Move keywords',rules:keyword=>`${ruleTextMarkup(keyword)}${sourceLine(keyword)}`},rule:{title:'Rules',rules:rule=>`${ruleTextMarkup(rule)}${sourceLine(rule)}`}};
// Abilities, Moves, Capabilities or Poké Edges an element gives or lets choose. Those tied to another choice of the Class are left out once it is made.
function elementListMarkup(kind,item){
 const all=elementsOf(kind,item).filter(link=>link.element),tied=all.some(link=>link.choice&&link.chosen),shown=all.filter(link=>!tied||!link.choice||link.chosen);
 if(!shown.length)return '';
 const chosen=all.filter(link=>link.option&&link.chosen).map(link=>link.option.name),cls=catalogFor('classes').find(candidate=>candidate.id===item.classId),ofClass=state.classes.filter(entry=>cls&&classOf(entry)?.id===cls.id).flatMap(entry=>classChoiceOptions(cls,entry)).map(option=>option.name);
 const {title,rules,line}=ELEMENT_KINDS[kind],detail=({option,choice,rank,pokemon,temporary,ifQualified,terrains,element})=>[terrains?.join(', '),option?.ability&&option.name,(option?.rank||rank)&&`Rank ${option?.rank||rank}`,option?.classChoice,...(option?.tags||[]).map(tag=>`[${tag}]`),choice,pokemon&&'for a Pokémon',temporary&&'temporary',ifQualified&&'if qualified',line?.(element)].filter(Boolean).join(' · ');
 const status=({option})=>chosen.includes(option?.name)?'is-chosen':option?.classChoice&&ofClass.length&&!ofClass.includes(option.classChoice)?'is-unavailable':'';
 return `<h4>${title}</h4>${shown.map(link=>`<details class="rules-entry" ${shown.length<3?'open':''}><summary class="${status(link)}">${esc(link.element.name)}${detail(link)?` <small>${esc(detail(link))}</small>`:''}</summary>${rules(link.element)}</details>`).join('')}`;
}
function rulesButton(item){return `<button type="button" class="feature-rules-button" data-feature-rules="${esc(item.id)}" aria-label="Read the rules of ${esc(item.name)}">FULL RULES</button>`;}
function detailsMarkup(item){
 return (item.details||[]).map(({title,text='',items=[]})=>`<h4>${esc(title)}</h4>${text?`<p class="feature-rules-text">${esc(text)}</p>`:''}${items.length?`<dl>${items.map(entry=>rulesLine(entry.name,entry.text)).join('')}</dl>`:''}`).join('');
}
// Full rules of a Feature, with its Move list and the Features it gives.
function featureRulesMarkup(item,nested=false){
 const cls=catalogFor('classes').find(x=>x.id===item.classId),chosenIn=(owner,entries)=>entries.flatMap(entry=>classChoiceOptions(owner,entry)).map(option=>option.name),chosen=chosenIn(cls,state.classes.filter(entry=>cls&&classOf(entry)?.id===cls.id));
 const line=rulesLine;
 const isRoot=cls&&sameName(cls.name,item.name);
 const asking=isRoot?cls:item,current=isRoot?chosen:chosenIn(item,state.features.filter(entry=>featureOf(entry)?.id===item.id));
 const options=asking.choice?.options&&!asking.choice.of?`<h4>${esc(asking.choice.label)}</h4><ul class="feature-rules-list">${asking.choice.options.map(option=>`<li class="${current.includes(option.name)?'is-chosen':option.classChoice&&chosen.length&&!chosen.includes(option.classChoice)?'is-unavailable':''}">${esc([option.name,option.rank&&`Rank ${option.rank}`,option.classChoice,option.ability,option.matches,option.skills?.join(' / '),...(option.tags||[]).map(tag=>`[${tag}]`)].filter(Boolean).join(' · '))}</li>`).join('')}</ul>`:'';
 // Picks with their own prerequisites are a printed table; the others are already listed in the effect.
 const nameOf=condition=>condition.is||listFeature(condition.feature)?.name||catalogFor('edges').find(edge=>edge.id===condition.edge)?.name||'';
 const picked=(item.picks||[]).map(pick=>({pick,options:pickOptions(pick)})),tables=picked.filter(({pick})=>pick.features?.some(option=>option.requires)).map(({pick,options})=>`<h4>${esc(pick.label)}s</h4><ul class="feature-rules-list">${options.map(({id,requires=[]})=>`<li>${esc(listFeature(id).name)} <small>${esc([listFeature(id).className,requires.map(nameOf).join(', ')].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>`).join('');
 const grants=[...(window.PTU_CATALOG.relations.grants?.[item.id]||[]).flatMap(grant=>grant.byChoice?(chosen.length?chosen.map(choice=>grant.byChoice[choice]):Object.values(grant.byChoice)):[grant.feature]),...picked.flatMap(({options})=>options.map(option=>option.id)).filter(id=>catalogFor('grantedFeatures').some(feature=>feature.id===id&&feature.classId===item.classId))].map(listFeature).filter(Boolean);
 return `<section class="feature-rules ${nested?'is-nested':''}"><h3>${esc(item.name)}</h3>${item.tags?.length?`<p class="feature-rules-tags">${item.tags.map(tag=>`[${esc(tag)}]`).join(' ')}</p>`:''}<dl>${line('PREREQUISITES',item.prerequisites)}${line('FREQUENCY',item.activation)}${line('COST',item.cost)}${line('INGREDIENTS',item.ingredients)}${line('CONDITION',item.condition)}${line('TRIGGER',item.trigger)}${line('TARGET',item.target)}${line(item.effect?'EFFECT':'SUMMARY',rulesText(item))}${line('SPECIAL',item.specialRules)}${line('NOTE',item.note)}${line('SOURCE NOTE',item.dataNote)}</dl>${options}${elementListMarkup('ability',item)}${elementListMarkup('move',item)}${elementListMarkup('capability',item)}${elementListMarkup('pokeEdge',item)}${craftListMarkup(item)}${tables}${detailsMarkup(item)}${nested?'':(item.tags||[]).map(tag=>explanationsMarkup('tag',tag,'tag')).join('')+explanationsMarkup('frequency',item.activation,'frequency')}${sourceLine(item)}${nested?'':grants.map(feature=>featureRulesMarkup(feature,true)).join('')}</section>`;
}
// Rules opened from other rules leave a way back to them until the dialog is closed.
const rulesTrail=[];
function openRules(markup){
 const dialog=$('featureRulesDialog'),content=$('featureRulesContent');
 if(dialog.open)rulesTrail.push({nodes:[...content.childNodes],top:dialog.scrollTop});
 content.replaceChildren();content.innerHTML=markup;$('featureRulesBack').hidden=!rulesTrail.length;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
function previousRules(){
 const previous=rulesTrail.pop();if(!previous)return;
 $('featureRulesContent').replaceChildren(...previous.nodes);$('featureRulesBack').hidden=!rulesTrail.length;$('featureRulesDialog').scrollTop=previous.top;
}
function openFeatureRules(id){const item=listFeature(id)||catalogFor('edges').find(edge=>edge.id===id);if(item)openRules(featureRulesMarkup(item));}
// The name is the one written in the inventory: it may tell which variety it is.
function openItemRules(name){
 const found=window.PTUItemEngine.findItem(catalogFor('items'),name);if(!found)return;
 openRules(`<section class="feature-rules"><h3>${esc(found.item.name)}</h3>${itemRulesMarkup(found.item,found.variant)}</section>`);
}
function openElementRules(kind,id){
 const element=listElement(kind,{id});if(!element)return;
 const sources=ELEMENT_KINDS[kind].sources?.(element)||[];
 openRules(`<section class="feature-rules"><h3>${esc(element.name)}</h3>${sources.length?`<p class="feature-rules-tags">Given by ${esc(sources.join(', '))}</p>`:''}${ELEMENT_KINDS[kind].rules(element)}</section>`);
}

function openSpecies(name){const found=findSpecies(name);if(found)openElementRules('species',found.id);return Boolean(found);}
function renderPokedexSearch(){
 const species=catalogFor('species');$('pokedexCount').textContent=`${species.length} ENTRIES`;
 // Names only: some browsers show the text of an option instead of its value.
 if(!$('speciesNames').options.length)$('speciesNames').innerHTML=species.map(({name})=>name).sort((a,b)=>a.localeCompare(b)).map(name=>`<option value="${esc(name)}"></option>`).join('');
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
const BAG='all';
function moneyText(value){return `$${value.toLocaleString('en-US')}`;}
function setMoney(value){state.money=Math.max(0,Math.floor(Number(value)||0));$('money').value=state.money;save();renderInventoryOffer();}
function bookItem(name){return window.PTUItemEngine.findItem(catalogFor('items'),name);}
// A kind the catalogue doesn't list, such as Fossil (Kabuto), only matches the same name.
function sameItem(a,b){const first=bookItem(a),second=bookItem(b);return sameName(a,b)||!!first&&first.item===second?.item&&first.variant===second.variant&&!/\(/.test(a+b);}
// What the bag holds, and what the books ask for it. An item without a single price isn't counted.
function renderInventorySummary(){
 const total=read=>state.equipmentInventory.reduce((sum,item)=>sum+read(item),0);
 $('inventoryCount').textContent=total(item=>item.quantity).toLocaleString('en-US');
 $('inventoryValue').textContent=moneyText(total(item=>{const known=bookItem(item.name);return known?(window.PTUItemEngine.priceOf(known.item,known.variant)||0)*item.quantity:0;}));
}
function inventoryOffer(){
 const name=$('inventoryAddName').value.trim(),quantity=Math.max(1,Math.min(999,Math.floor(Number($('inventoryAddQuantity').value)||1))),known=name?bookItem(name):null;
 const price=known?window.PTUItemEngine.priceOf(known.item,known.variant):undefined;
 return {name,quantity,known,cost:price===undefined?undefined:price*quantity};
}
function renderInventoryOffer(){
 const {name,known,cost}=inventoryOffer(),poor=cost>(Number(state.money)||0);
 $('inventoryBuy').disabled=cost===undefined||poor;
 $('inventoryBuy').textContent=cost===undefined?'BUY':`BUY · ${moneyText(cost)}`;
 $('inventoryAddNote').textContent=!name?'':known?[itemLine(known.item,known.variant),poor&&'Not enough cash'].filter(Boolean).join(' · '):'Not in the books: it is kept as you type it.';
}
// The same item again only raises its quantity.
function addInventoryItem(name,quantity){
 const owned=state.equipmentInventory.find(item=>sameItem(item.name,name));
 if(owned)owned.quantity=Math.min(999,owned.quantity+quantity);
 else state.equipmentInventory.push({name,category:bookItem(name)?.item.category||(activeInventoryCategory===BAG?'resources':activeInventoryCategory),quantity});
 if(activeInventoryCategory!==BAG)activeInventoryCategory=(owned||state.equipmentInventory[state.equipmentInventory.length-1]).category;
}
function renderInventory(){
 const items=catalogFor('items');
 if(!$('itemNames').options.length)$('itemNames').innerHTML=window.PTUItemEngine.itemNames(items).map(name=>`<option value="${esc(name)}"></option>`).join('');
 const inCategory=id=>state.equipmentInventory.map((item,index)=>({item,index})).filter(({item})=>id===BAG||item.category===id);
 $('inventoryCategoryTabs').innerHTML=[{id:BAG,label:'All',icon:'▤'},...INVENTORY_CATEGORIES].map(category=>`<button type="button" class="inventory-category-tab${activeInventoryCategory===category.id?' is-active':''}" role="tab" aria-selected="${activeInventoryCategory===category.id}" aria-controls="inventoryItemGrid" data-inventory-category="${category.id}"><span aria-hidden="true">${category.icon}</span>${category.label}<small>${inCategory(category.id).length}</small></button>`).join('');
 // With every category shown, the items follow the order of the tabs.
 const order=item=>INVENTORY_CATEGORIES.findIndex(category=>category.id===item.category),shown=inCategory(activeInventoryCategory).sort((a,b)=>order(a.item)-order(b.item)||a.index-b.index);
 $('inventoryItemGrid').innerHTML=shown.map(renderInventoryItem).join('')||`<p class="equipment-empty-state">${state.equipmentInventory.length?'No items in this category yet.':'The bag is empty. Add or buy an item above.'}</p>`;
 renderInventorySummary();renderInventoryOffer();
}
// An item of the books has its own category. The player sorts the others.
function renderInventoryItem({item,index}){
 const known=bookItem(item.name),name=esc(item.name||'item');
 return `<article class="inventory-item${item.quantity?'':' is-used-up'}">
  <span class="inventory-item-icon" aria-hidden="true">${INVENTORY_CATEGORIES.find(category=>category.id===item.category)?.icon||'◆'}</span>
  <label class="inventory-item-name"><span class="visually-hidden">Item name</span><input type="text" list="itemNames" autocomplete="off" value="${esc(item.name)}" placeholder="Item name" data-inventory-name="${index}" aria-label="Inventory item name"></label>
  <div class="inventory-quantity"><button type="button" data-inventory-step="-1" data-inventory-index="${index}" aria-label="One ${name} less" ${item.quantity?'':'disabled'}>−</button><input type="number" min="0" max="999" step="1" value="${item.quantity}" data-inventory-quantity="${index}" aria-label="Quantity"><button type="button" data-inventory-step="1" data-inventory-index="${index}" aria-label="One ${name} more">＋</button></div>
  <button type="button" class="inventory-remove" data-remove-inventory-item="${index}" aria-label="Remove ${name}">×</button>
  ${known?`<p>${esc(itemLine(known.item,known.variant))} · <button type="button" class="feature-rules-link" data-item-rules="${esc(item.name)}" aria-label="Read the rules of ${esc(known.item.name)}">Full rules</button></p>`:`<label class="inventory-item-category"><span class="visually-hidden">Category</span><select data-inventory-sort="${index}">${INVENTORY_CATEGORIES.map(category=>`<option value="${category.id}" ${category.id===item.category?'selected':''}>${category.label}</option>`).join('')}</select></label>`}
 </article>`;
}
// An item of the catalogue goes to its own category, which is then shown.
function sortInventoryItem(item){
 const known=item&&bookItem(item.name);
 if(known)item.category=known.item.category;
 if(known&&activeInventoryCategory!==BAG)activeInventoryCategory=item.category;
 renderInventory();save();
}
// The two free texts of older saves become notes.
function normalizeNotes(){
 const old=[['Inventory',state.inventory],['Moves & Abilities',state.movesAbilities]].filter(([,text])=>String(text||'').trim()).map(([title,text])=>({title,text}));
 state.notes=[...(Array.isArray(state.notes)?state.notes:[]).filter(note=>note&&typeof note==='object'),...old].map(note=>({title:String(note.title||''),text:String(note.text||'')}));
 delete state.inventory;delete state.movesAbilities;
}
function renderNotes(){
 $('trainerNoteList').innerHTML=state.notes.map((note,index)=>`<article class="trainer-note">
  <input type="text" maxlength="80" value="${esc(note.title)}" placeholder="Title" data-note-title="${index}" aria-label="Note title"><button type="button" class="inventory-remove" data-remove-note="${index}" aria-label="Remove the note ${esc(note.title)}">×</button>
  <textarea rows="4" placeholder="Quests, contacts, clues…" data-note-text="${index}" aria-label="Note text">${esc(note.text)}</textarea>
 </article>`).join('')||'<p class="equipment-empty-state">No notes yet. Keep here your quests, contacts and clues.</p>';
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
// Labels of what a card gives: its own Stat increases, then its book item and Weapon.
function gearLabels(card){
 const weapon=card.weapon&&`${card.weapon.type}${card.weapon.arcane?' Arcane':''} Weapon`;
 return [...card.bonuses.map(bonus=>`+${bonus.value} ${bonus.stat}`),...window.PTUEquipmentEngine.effectLabels(card,gearItem(card)),...(gearItem(card)?.equipped?.capabilities||[]).map(({capability,terrains})=>capabilityLabel(listElement('capability',{id:capability}),terrains)),weapon].filter(Boolean);
}
function gearRulesMarkup(card){
 const item=gearItem(card);if(!item)return '';
 const name=card.itemVariant?`${item.name} (${card.itemVariant})`:item.name;
 return `<span class="equipment-card-rules">${sameName(card.name,item.name)?'':`${esc(name)} · `}<button type="button" class="feature-rules-link" data-item-rules="${esc(name)}" aria-label="Read the rules of ${esc(item.name)}">Full rules</button></span>`;
}
function editorItem(){return window.PTUItemEngine.findItem(catalogFor('items').filter(item=>item.slots),$('equipmentEditorItem').value);}
function renderEquipmentEditorVariant(selected=''){
 const found=editorItem(),item=found?.item,names=item?window.PTUItemEngine.variantsOf(item).map(variant=>variant.name):[];
 $('equipmentEditorVariantField').hidden=!names.length;
 $('equipmentEditorVariantLabel').textContent=typeof item?.variants==='string'?item.variants.toUpperCase():'VARIETY';
 $('equipmentEditorVariant').innerHTML=`<option value="">CHOOSE…</option>${names.map(name=>`<option value="${esc(name)}" ${name===(selected||found?.variant?.name)?'selected':''}>${esc(name)}</option>`).join('')}`;
}
function renderEquipmentEditorWeapon(){
 const {WEAPON_TYPES,weaponRanks}=window.PTUEquipmentEngine,weapon=equipmentEditorWeapon,{skill,ranks}=weaponRanks(weapon,catalogFor('moves'));
 const moveField=(rank,index)=>`<label class="equipment-editor-field"><span>${rank.toUpperCase()} MOVE</span><select data-editor-weapon-move="${index}"><option value="">NONE</option>${catalogFor('moves').filter(move=>move.weaponRank===rank&&Boolean(move.arcane)===weapon.arcane).map(move=>`<option value="${esc(move.id)}" ${weapon.moves[index]===move.id?'selected':''}>${esc(move.name)}${move.limitation&&move.limitation!=='None'?` · ${esc(move.limitation)}`:''}</option>`).join('')}</select></label>`;
 $('equipmentEditorWeapon').innerHTML=`<label class="equipment-editor-field"><span>WEAPON TYPE</span><select data-editor-weapon-type><option value="">NOT A WEAPON</option>${WEAPON_TYPES.map(type=>`<option value="${type}" ${weapon?.type===type?'selected':''}>${type}</option>`).join('')}</select></label>${weapon?`<label class="equipment-editor-field"><span>KIND</span><select data-editor-weapon-kind><option value="">Weapon</option><option value="arcane" ${weapon.arcane?'selected':''}>Arcane Weapon</option></select></label>${ranks.map(moveField).join('')}<p>A Simple Weapon grants one Move, at ${ranks[0]} ${skill}, and a Fine Weapon a second one, at ${ranks[1]}.${weapon.arcane?' Wielding it requires the Feature Arcane Training (GoT p. 44).':''}</p>`:''}`;
}
// Starts the card from the item: whatever the player already wrote is kept.
function fillEquipmentEditor(){
 const item=editorItem()?.item;renderEquipmentEditorVariant();if(!item)return;
 if(!$('equipmentEditorName').value.trim())$('equipmentEditorName').value=item.name;
 const category=$('equipmentEditorCategory'),open=item.slots.map(label=>EQUIPMENT_SLOTS.find(slot=>slot.label===label).id).filter(id=>getEquipmentSlotIds().includes(id));
 if(!category.value&&open.length)category.value=open[0];
 if(item.weaponType&&!equipmentEditorWeapon){equipmentEditorWeapon={type:item.weaponType,arcane:!!item.arcane,moves:window.PTUEquipmentEngine.weaponMoveList(item.weaponMoves)};renderEquipmentEditorWeapon();}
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
 equipmentEditorWeapon=card?.weapon?structuredClone(card.weapon):null;
 if(!$('gearNames').options.length)$('gearNames').innerHTML=catalogFor('items').filter(item=>item.slots).map(item=>`<option value="${esc(item.name)}"></option>`).join('');
 $('equipmentEditorItem').value=gearItem(card)?.name||'';renderEquipmentEditorVariant(card?.itemVariant);renderEquipmentEditorWeapon();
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
 if(field.id==='equipmentEditorItem'){fillEquipmentEditor();return;}
 if(field.dataset.editorWeaponMove!==undefined){equipmentEditorWeapon.moves[Number(field.dataset.editorWeaponMove)]=field.value||null;return;}
 if(field.dataset.editorWeaponType!==undefined||field.dataset.editorWeaponKind!==undefined){
  // The Moves of the other kind of Weapon are not the same.
  if(field.dataset.editorWeaponKind!==undefined)equipmentEditorWeapon={...equipmentEditorWeapon,arcane:field.value==='arcane',moves:[null,null]};
  else equipmentEditorWeapon=field.value?{arcane:false,moves:[null,null],...equipmentEditorWeapon,type:field.value}:null;
  renderEquipmentEditorWeapon();return;
 }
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
 const found=editorItem(),variant=$('equipmentEditorVariant');
 if($('equipmentEditorItem').value.trim()&&!found){error.textContent='This item is not in the books. Leave the field empty for your own design.';error.hidden=false;$('equipmentEditorItem').focus();return;}
 if(found?.item.equipped?.statBonus&&!variant.value){error.textContent=`Choose the Stat of the ${found.item.name}.`;error.hidden=false;variant.focus();return;}
 const current=equipmentEditorCardId?getCustomEquipment(equipmentEditorCardId):null;
 const equippedSlot=current&&getEquipmentSlotIds().find(id=>state.equipmentLoadout[id]===current.id);
 if(equippedSlot&&categoryId!==current.categoryId){error.textContent='Unequip this card before changing its category.';error.hidden=false;return;}
 const id=current?.id||createCustomEquipmentId();
 const normalized=window.PTUEquipmentEngine.normalizeCards([{
  id,name,description,categoryId,bonuses:equipmentEditorBonuses,itemId:found?.item.id,itemVariant:found?variant.value:'',weapon:equipmentEditorWeapon
 }],getEquipmentSlotIds(),getEquipmentSlotIds()[0])[0];
 if(current)state.equipmentCards[state.equipmentCards.indexOf(current)]=normalized;
 else state.equipmentCards.push(normalized);
 if(equippedSlot)state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,equippedSlot,id,twoHandedIds());
 refreshEquipmentEffects();
 equipmentCardDialog.close();
 requestAnimationFrame(()=>document.querySelector(`[data-edit-custom-equipment="${id}"]`)?.focus());
});
function twoHandedIds(){return new Set(state.equipmentCards.filter(card=>window.PTUEquipmentEngine.isTwoHanded(card,gearItem(card))).map(card=>card.id));}
function refreshEquipmentEffects(){
 renderEquipment();
 refreshPrerequisiteViews();
 save();
}
function equipCustomEquipment(cardId,slotId){
 const card=getCustomEquipment(cardId);
 const slot=getEquipmentCards().find(item=>item.id===slotId);
 if(!card||!card.name.trim()||!slot||card.categoryId!==slotId)return false;
 state.equipmentLoadout=window.PTUEquipmentEngine.equip(state.equipmentLoadout,slotId,cardId,twoHandedIds());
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
  return !cards.length?'':`<section class="custom-equipment-category" data-equipment-category="${category.id}">
   <header class="custom-equipment-category-head"><span class="custom-equipment-category-icon" aria-hidden="true">✦</span><h3>${esc(category.label)}</h3><span>${cards.length} ${cards.length===1?'CARD':'CARDS'}</span></header>
   <div class="custom-equipment-category-cards">${cards.map(card=>renderCustomEquipmentCard(card,categories)).join('')}</div>
  </section>`;
 }).join('')||'<div class="custom-equipment-empty"><span aria-hidden="true">✦</span><div><strong>NO EQUIPMENT YET</strong><small>Add a card, then drag it onto its socket or press EQUIP.</small></div></div>';
}
function renderCustomEquipmentCard(card,categories){
 const category=categories.find(slot=>slot.id===card.categoryId);
 const equippedSlot=categories.find(slot=>state.equipmentLoadout[slot.id]===card.id);
 const canEquip=!!card.name.trim();
 const labels=gearLabels(card),bonusContent=labels.length
  ?`<div class="custom-equipment-bonuses">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`
  :'<span class="custom-equipment-no-bonuses">NO STAT INCREASES</span>';
 return `<article class="custom-equipment-card${equippedSlot?' is-equipped':''}" data-custom-equipment-card="${card.id}" data-drag-custom-equipment="${card.id}" draggable="${canEquip}" tabindex="${canEquip?'0':'-1'}" aria-label="Drag ${esc(card.name||'equipment')} onto its ${esc(category?.label||'equipment')} socket">
  <header class="custom-equipment-card-head">
   <span class="custom-equipment-emblem" aria-hidden="true">✦</span>
   <h4>${esc(card.name||'Unnamed equipment')}</h4>
   <button class="inventory-remove" type="button" data-remove-custom-equipment="${card.id}" aria-label="Delete ${esc(card.name||'equipment')}">×</button>
  </header>
  ${card.description?`<p class="custom-equipment-description">${esc(card.description)}</p>`:''}
  ${gearRulesMarkup(card)}
  <footer class="custom-equipment-card-foot">
   ${bonusContent}
   <span class="custom-equipment-location${equippedSlot?' is-equipped':''}">${equippedSlot?`EQUIPPED · ${esc(equippedSlot.label.toUpperCase())}`:'NOT EQUIPPED'}</span>
   <span class="custom-equipment-actions">${equippedSlot?`<button type="button" class="custom-equipment-edit" data-unequip-equipment="${equippedSlot.id}" aria-label="Unequip ${esc(card.name)}">UNEQUIP</button>`:canEquip?`<button type="button" class="custom-equipment-edit" data-equip-custom-equipment="${card.id}" aria-label="Equip ${esc(card.name)}">EQUIP</button>`:''}<button type="button" class="custom-equipment-edit" data-edit-custom-equipment="${card.id}">EDIT</button></span>
  </footer>
 </article>`;
}
function renderEquipmentCard(card){
 const classes=`equipment-slot-card${card.isCustom?' is-custom':''}${card.isPositioned?' is-positioned':''}${String(card.item||'').trim()?' is-equipped':''}${card.id===selectedEquipmentSlotId?' is-selected':''}`;
 const heading=equipmentLayoutEditing
  ?`<label class="equipment-card-title"><span class="visually-hidden">Equipment card label</span><input type="text" value="${esc(card.label)}" maxlength="40" data-equipment-card-label="${card.id}" aria-label="Equipment card label"></label><button type="button" class="equipment-card-drag-handle" data-drag-equipment-card="${card.id}" aria-label="Move ${esc(card.label)} card; use arrow keys to position">⠿</button><button type="button" class="equipment-card-remove" data-remove-equipment-card="${card.id}" aria-label="Remove ${esc(card.label)} card">×</button>`
  :`<span>[${esc(card.label.toUpperCase())}]</span>`;
 const labels=card.equippedGear?gearLabels(card.equippedGear):[],ignored=card.equippedGear&&equipmentEffects().ignored.includes(card.equippedGear.id);
 const otherHand={mainHand:'offHand',offHand:'mainHand'}[card.id],held=otherHand&&getCustomEquipment(state.equipmentLoadout[otherHand]),bothHands=held&&twoHandedIds().has(held.id);
 const equippedGearMarkup=card.equippedGear?`<div class="equipment-equipped-gear">
  <strong>${esc(card.equippedGear.name)}</strong>
  ${card.equippedGear.description?`<p>${esc(card.equippedGear.description)}</p>`:''}
  ${labels.length?`<div class="equipment-equipped-bonuses">${labels.map(label=>`<span>${esc(label)}</span>`).join('')}</div>`:''}
  ${ignored?`<p>Only one ${esc(gearItem(card.equippedGear).equipped.unique)} applies.</p>`:''}
  <button type="button" class="equipment-unequip" data-unequip-equipment="${card.id}" aria-label="Unequip ${esc(card.equippedGear.name)} from ${esc(card.label)}" title="Unequip equipment">×</button>
 </div>`:`<div class="equipment-drop-hint" role="status" aria-label="Empty ${esc(card.label)} socket. Drag and drop equipment here." tabindex="-1">
  <strong>${bothHands?'BOTH HANDS':'EMPTY SOCKET'}</strong>
  <span>${bothHands?`Used by ${esc(held.name)}`:'Drag and drop gear here'}</span>
 </div>`;
 return `<article class="${classes}" data-equipment-card="${card.id}" data-equipment-drop-slot="${card.id}" style="--slot-accent:${card.accent};--card-x:${card.cardPosition.x}%;--card-y:${card.cardPosition.y}%">
  <div class="equipment-slot-label">${heading}</div>
  ${equippedGearMarkup}
 </article>`;
}
// A card never covers the header and, outside the layout editor, one that grew pushes down those under it.
function updateEquipmentBoardHeight(cards,baseHeight){
 const gap=8,boardWidth=equipmentBoard.clientWidth,placed=[];
 cards.map(card=>({card,element:document.querySelector(`[data-equipment-card="${card.id}"]`)})).filter(({element})=>element).sort((a,b)=>a.card.cardPosition.y-b.card.cardPosition.y).forEach(({card,element})=>{
  const {width,height}=element.getBoundingClientRect(),x=card.cardPosition.x/100*boardWidth;
  let y=Math.max(card.cardPosition.y/100*baseHeight,height/2+gap);
  if(!equipmentLayoutEditing)placed.filter(other=>Math.abs(other.x-x)<(other.width+width)/2-1).forEach(other=>{y=Math.max(y,other.bottom+gap+height/2);});
  placed.push({element,x,y,width,bottom:y+height/2});
 });
 const layoutHeight=Math.ceil(Math.max(baseHeight,...placed.map(({bottom})=>bottom+12)));
 equipmentBoard.style.setProperty('--equipment-board-layout-height',`${layoutHeight}px`);
 placed.forEach(({element,y})=>element.style.setProperty('--card-y-rendered',`${y/layoutHeight*100}%`));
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
 renderTrainerMoves();
 renderTrainerAbilities();
 renderCustomEquipmentInventory();
 updateEquipmentSummary();
}
// Moves granted by the equipped Weapons at the current Ranks, with the figures the Weapon gives them (Core p. 287).
function weaponMoves(){
 const engine=window.PTUEquipmentEngine;
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,slotId})=>engine.weaponMoveIds(card.weapon,slotId,rank,catalogFor('moves')).map(({id,rank:needed})=>({card,slotId,needed,move:listElement('move',{id})})).filter(entry=>entry.move).map(entry=>({...entry,attack:{...entry.move,...engine.weaponAttack(entry.move,card.weapon,slotId)}})));
}
function weaponCards(button){
 const engine=window.PTUEquipmentEngine,moves=weaponMoves();
 return equippedGear().filter(({card})=>card.weapon).flatMap(({card,slotId})=>{
  const {weapon,name}=card,offHand=slotId==='offHand'&&!engine.isTwoHanded(card),note=offHand?' · Off-Hand: −2 to Accuracy Rolls':'';
  const struggle={type:weapon.arcane?'':'Normal',damageClass:weapon.arcane?'Special':'Physical',...engine.struggleAttack(rank(engine.weaponRanks(weapon).skill),weapon,slotId)};
  return [['<strong>Struggle Attack</strong>',struggle,name],...moves.filter(entry=>entry.card===card).map(({move,attack,needed})=>[`<strong>${button(move)}</strong>`,weapon.arcane?{...attack,type:''}:attack,`${name} · ${needed}`])].map(([title,attack,source])=>`<article class="trainer-move-card is-learned">${title}<p>${esc(moveLine(attack))}</p><small>${esc(source+note)}</small></article>`);
 });
}
// Moves learned from Features and Edges first, then the attacks of the equipped Weapons, then the ones entered by hand, which the catalogue completes when it knows them.
function renderTrainerMoves(){
 const button=move=>`<button type="button" class="feature-rules-link" data-move-rules="${esc(move.id)}" aria-label="Read the rules of ${esc(move.name)}">${esc(move.name)}</button>`;
 const learned=[...trainerMoves()].map(([move,sources])=>`<article class="trainer-move-card is-learned"><strong>${button(move)}</strong><p>${esc(moveLine(move))}</p><small>${esc(sources.join(', '))}</small></article>`);
 const written=state.trainerMoves.map((move,index)=>{const known=listElement('move',{name:move.name});return `<article class="trainer-move-card">
  <div class="trainer-move-heading"><span class="trainer-move-marker" aria-hidden="true">▸</span><label><span class="visually-hidden">Move or technique name</span><input type="text" list="moveNames" autocomplete="off" value="${esc(move.name)}" placeholder="Move or technique name" data-trainer-move-name="${index}" aria-label="Move or technique name"></label><button type="button" class="inventory-remove" data-remove-trainer-move="${index}" aria-label="Remove move">×</button></div>
  ${known?`<p>${esc(moveLine(known))} · <button type="button" class="feature-rules-link" data-move-rules="${esc(known.id)}" aria-label="Read the rules of ${esc(known.name)}">Full rules</button></p>`:''}
  <label class="trainer-move-details"><span class="visually-hidden">Move details</span><textarea rows="2" placeholder="Type, action, range, effect…" data-trainer-move-details="${index}" aria-label="Move details">${esc(move.details)}</textarea></label>
 </article>`;});
 $('trainerMoveList').innerHTML=[...learned,...weaponCards(button),...written].join('')||'<p class="equipment-empty-state">Moves learned from Features and Edges appear here, with the attacks of your equipped Weapons. Add any other one to keep it at hand.</p>';
 if(!$('moveNames').options.length)$('moveNames').innerHTML=catalogFor('moves').filter(move=>!move.placeholder).map(move=>`<option value="${esc(move.name)}"></option>`).join('');
 const {learned:own,written:other}=knownMoves();$('knownMoveNames').innerHTML=[...own,...other].map(move=>`<option value="${esc(move.name)}"></option>`).join('');
}
// Abilities given by the Features and Edges, with the text to use them. The name opens the full rules.
function renderTrainerAbilities(){
 const abilities=[...trainerAbilities()];
 $('trainerAbilityCount').textContent=abilities.length?`${abilities.length} ${abilities.length===1?'ABILITY':'ABILITIES'}`:'';
 $('trainerAbilityList').innerHTML=abilities.map(([ability,sources])=>`<article class="trainer-move-card is-learned"><strong><button type="button" class="feature-rules-link" data-ability-rules="${esc(ability.id)}" aria-label="Read the rules of ${esc(ability.name)}">${esc(ability.name)}</button></strong>${[ability.activation,ability.trigger&&`Trigger: ${ability.trigger}`,ability.target&&`Target: ${ability.target}`].filter(Boolean).map(text=>`<p>${esc(text)}</p>`).join('')}<p class="trainer-ability-effect">${esc(rulesText(ability))}</p><small>${esc(sources.join(', '))}</small></article>`).join('')||'<p class="equipment-empty-state">Abilities given by your Features and Edges appear here.</p>';
}
function render(){ $('levelDisplay').textContent=String(state.level).padStart(2,'0');renderProgressionCounts();$('experience').value=state.experience||0;$('experienceDisplay').textContent=`${state.experience||0} / 10 XP`;$('xpFill').style.width=`${Math.max(0,Math.min(10,Number(state.experience)||0))*10}%`;renderSkills();renderStats();renderDerived();['classes','edges','features'].forEach(t=>renderEntries(t));$('money').value=state.money??5000;renderProfile();renderEquipment();renderInventory();renderNotes();renderPokedexSearch();renderPokemonParty();} 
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
 state.rulesVersion=window.PTUVersionEngine.startingVersion(rulesCatalog,data,preferredRules());
 useRules();
 normalizeClassChoices();
 normalizeSpecializations();
 normalizeTrainerProgression();
 if(!data.rulesVersion)normalizeGrantedPicks();
 const pendingEquipmentMigrations=normalizeEquipmentState();
 normalizePokemonRoster();
 normalizeNotes();
 TRAINER_TEXT_FIELDS.forEach(k=>{if($(k))$(k).value=state[k]??''});
 render();
 if(pendingEquipmentMigrations)alert(`${pendingEquipmentMigrations} legacy equipment entr${pendingEquipmentMigrations===1?'y was':'ies were'} preserved but could not be migrated because the equipment-card limit was reached. Delete some cards and reload to retry.`);
}
// Rules version of the new Trainers of this site.
function preferredRules(){try{return localStorage.getItem(DEFAULT_RULES_KEY)||'';}catch{return '';}}
function load(){
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(TRAINER_KEY));}catch{}
 applyTrainerData(saved||{});
}
document.addEventListener('change',e=>{let t=e.target;if(t.dataset.trainerMoveName!==undefined){refreshPrerequisiteViews();return;}if(t.dataset.inventoryName!==undefined){sortInventoryItem(state.equipmentInventory[t.dataset.inventoryName]);return;}if(t.dataset.inventorySort!==undefined){state.equipmentInventory[t.dataset.inventorySort].category=t.value;renderInventory();save();return;}if(t.dataset.pickFeature){setPick(t.dataset.pickFeature,t.dataset.pickId,Number(t.dataset.pickSlot),t.value,state.classes[t.dataset.pickClass]);refreshPrerequisiteViews();save();return;}if(t.id==='hpValue'){renderDerived();save()}if(t.dataset.statMilestone){state.statMilestones=state.statMilestones||{};state.statMilestones[t.dataset.statMilestone]=t.value;renderStats();renderProgressionCounts();['classes','edges','features'].forEach(renderEntries);save()}if(t.dataset.skill){state.skills[t.dataset.skill]=t.value;renderSkills();renderDerived();refreshPrerequisiteViews();save()}if(t.dataset.stat){let n=t.dataset.stat,base=n==='HP'?10:5,extra=+t.value;state.stats[n]=base+extra;renderStats();renderDerived()}if(t.dataset.entry){const collection=state[t.dataset.entry],entry=collection[+t.dataset.index];if(t.dataset.key==='name'&&String(entry?.name||'').trim())return;if(t.dataset.entry==='classes'&&/^choice/.test(t.dataset.key)){if(setClassChoice(entry,t.dataset.key,t.value))prunePicks();}else entry[t.dataset.key]=t.dataset.key==='level'?Math.max(1,+t.value):t.value;if(/^(choice|statChoice|milestoneStat)/.test(t.dataset.key)){renderStats();renderDerived();refreshPrerequisiteViews()}else if(t.dataset.key==='name'&&t.dataset.entry==='features')refreshPrerequisiteViews();else if(t.dataset.key==='name'&&(t.dataset.entry==='classes'||t.dataset.entry==='edges')){refreshPrerequisiteViews();if(t.dataset.entry==='edges'){renderSkills();renderDerived()}}else if(t.dataset.entry==='edges'&&['skillName','skillCategory','skillNameA','skillNameB','type'].includes(t.dataset.key)){refreshPrerequisiteViews();renderSkills();renderDerived()}else if(t.dataset.key==='name')renderEntries(t.dataset.entry)}save()});
document.addEventListener('input',e=>{if(e.target.id==='hpValue'){fitHpInput();const n=Number(e.target.value);if(Number.isFinite(n)){state.hp=Math.max(0,Math.min(effectiveMaxHP(),Math.floor(n)));const base=maxHP(),limit=effectiveMaxHP();$('hpCurrentSegment').style.width=`${base?state.hp/base*100:0}%`;$('hpRecoverableSegment').style.width=`${base?(limit-state.hp)/base*100:0}%`;save();}}if(e.target.id==='money'||TRAINER_TEXT_FIELDS.includes(e.target.id)){save();if(e.target.id==='weight')renderWeightClass()}});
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
  else{item.quantity=Math.max(0,Math.min(999,Math.floor(Number(field.value)||0)));renderInventorySummary();}
  save();return;
 }
 if(field.dataset.noteTitle!==undefined||field.dataset.noteText!==undefined){
  const note=state.notes[Number(field.dataset.noteTitle??field.dataset.noteText)];if(!note)return;
  if(field.dataset.noteTitle!==undefined)note.title=field.value;else note.text=field.value;
  save();return;
 }
 if(['inventoryAddName','inventoryAddQuantity','money'].includes(field.id)){if(field.id==='money')state.money=Number(field.value)||0;renderInventoryOffer();}
});
$('inventoryAdd').addEventListener('submit',event=>{
 event.preventDefault();
 const {name,quantity,cost}=inventoryOffer(),buy=event.submitter?.value==='buy';
 if(!name){$('inventoryAddName').focus();return;}
 if(buy&&(cost===undefined||cost>state.money))return;
 addInventoryItem(name,quantity);
 $('inventoryAddName').value='';$('inventoryAddQuantity').value=1;
 if(buy)setMoney(state.money-cost);
 renderInventory();save();$('inventoryAddName').focus();
});
$('fundsChange').addEventListener('submit',event=>{
 event.preventDefault();
 const field=$('fundsAmount'),amount=Math.max(0,Math.floor(Number(field.value)||0));
 if(!amount){field.focus();return;}
 const left=(Number(state.money)||0)+(event.submitter?.value==='spend'?-amount:amount);
 if(left<0){alert(`This Trainer only has ${moneyText(Number(state.money)||0)}.`);return;}
 setMoney(left);field.value='';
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
 if(button.dataset.equipCustomEquipment!==undefined){
  const id=button.dataset.equipCustomEquipment,card=getCustomEquipment(id);
  if(card&&equipCustomEquipment(id,card.categoryId))document.querySelector(`[data-drag-custom-equipment="${id}"]`)?.focus({preventScroll:true});
  return;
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
  state.trainerMoves.splice(Number(button.dataset.removeTrainerMove),1);refreshPrerequisiteViews();save();return;
 }
 if(button.dataset.inventoryStep){
  const index=Number(button.dataset.inventoryIndex),item=state.equipmentInventory[index];if(!item)return;
  item.quantity=Math.max(0,Math.min(999,item.quantity+Number(button.dataset.inventoryStep)));renderInventory();save();
  document.querySelector(`[data-inventory-step="${button.dataset.inventoryStep}"][data-inventory-index="${index}"]`)?.focus();return;
 }
 if(button.hasAttribute('data-add-note')){
  state.notes.push({title:'',text:''});renderNotes();save();
  document.querySelector(`[data-note-title="${state.notes.length-1}"]`)?.focus();return;
 }
 if(button.dataset.removeNote!==undefined){
  const index=Number(button.dataset.removeNote),note=state.notes[index];
  if(!note||note.text.trim()&&!confirm(`Remove the note “${note.title||'Untitled'}”?`))return;
  state.notes.splice(index,1);renderNotes();save();return;
 }
 if(button.dataset.removeInventoryItem!==undefined){
  state.equipmentInventory.splice(Number(button.dataset.removeInventoryItem),1);renderInventory();save();
 }
});
document.addEventListener('click',event=>{
 const target=event.target instanceof Element?event.target:null;
 if(!target)return;
 if(target.closest('[data-unequip-equipment],[data-equip-custom-equipment]'))return;
 const node=target.closest('[data-equipment-socket]');
 const card=target.closest('[data-equipment-card]');
 const slotId=node?.dataset.equipmentSocket||card?.dataset.equipmentCard;
 if(slotId){setSelectedEquipmentSlot(slotId);return;}
 if(selectedEquipmentSlotId!==null)setSelectedEquipmentSlot(null);
});
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.skillRank){const skill=b.dataset.skillRank,index=Number(b.dataset.rankIndex);if(!SKILLS.some(([name])=>name===skill)||!Number.isInteger(index)||index<0||index>=RANKS.length)return;state.skills[skill]=RANKS[index];renderSkills();renderDerived();refreshPrerequisiteViews();save();return;}if(b.dataset.classTab!==undefined){selectedClassIndex=Number(b.dataset.classTab);renderEntries('classes');return;}if(b.dataset.featureRules){openFeatureRules(b.dataset.featureRules);return;}if(b.dataset.itemRules){openItemRules(b.dataset.itemRules);return;}for(const kind of Object.keys(ELEMENT_KINDS))if(b.dataset[`${kind}Rules`]){openElementRules(kind,b.dataset[`${kind}Rules`]);return;}if(b.dataset.rankStep){stepFeatureRank(Number(b.dataset.index),Number(b.dataset.rankStep));refreshPrerequisiteViews();save();return;}if(b.dataset.treeAdd){const classEntry=state.classes[Number(b.dataset.treeClass)],classItem=classOf(classEntry),feature=listFeature(b.dataset.treeAdd);if(classItem&&feature){const status=prereqStatus(feature,{scope:classEntry});if(acquiredIndex(feature,classEntry)<0&&requiredLevel(feature)<=state.level&&(status.ok||status.unknown)){const specialization=window.PTUSpecializationEngine.isRepeatable(classItem,feature)?specializationNames(classEntry)[0]:'';state.features.push({name:feature.name,featureId:feature.id,classId:classItem.id,className:classItem.name,...(specialization?{specialization}:{}),level:state.level});refreshPrerequisiteViews();save();}}return;}if(b.dataset.statStep){const n=b.dataset.statStep,base=n==='HP'?10:5,delta=Number(b.dataset.delta)||0,extra=allocatedStatExtra(n);if(delta>0&&!statAllocation().canRaise(n))return;if(delta<0&&extra<=0)return;state.stats[n]=base+extra+delta;renderStats();renderDerived();save()}if(b.dataset.xpStep){const delta=Number(b.dataset.xpStep);let xp=Math.max(0,Math.min(9,Number(state.experience)||0));if(delta>0){if(xp===9){if(state.level<50){state.level++;xp=0}else xp=9}else xp++}else{if(xp===0){if(state.level>1){state.level--;xp=9}else xp=0}else xp--}state.experience=xp;render();renderDerived();refreshPrerequisiteViews();save()}if(b.dataset.featureAdd!==undefined){const field=$('featureToAdd'),value=String(field?.value||'').trim();const item=catalogFor('features').find(x=>(x.category||'').toLowerCase()!=='class feature'&&x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(!item.repeatable&&state.features.some(entry=>String(entry.featureId||'').toLowerCase()===item.id.toLowerCase()||String(entry.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.features.push({name:item.name,featureId:item.id,level:state.level});refreshPrerequisiteViews();save();return;}if(b.dataset.edgeAdd!==undefined){const field=$('edgeToAdd'),value=String(field?.value||'').trim();const item=catalogFor('edges').find(x=>x.name.toLowerCase()===value.toLowerCase());if(!item){field?.focus();return;}if(item.name==='Elemental Connection'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='mystic senses')){alert('Elemental Connection is mutually exclusive with Mystic Senses.');field?.focus();return;}if(item.name==='Mystic Senses'&&state.edges.some(x=>String(x.name||'').toLowerCase()==='elemental connection')){alert('Mystic Senses is mutually exclusive with Elemental Connection.');field?.focus();return;}if(!item.repeatable&&state.edges.some(edge=>String(edge.name||'').toLowerCase()===item.name.toLowerCase())){field.value='';field.focus();return;}state.edges.push({name:item.name});refreshPrerequisiteViews();save();return;}if(b.dataset.add){if(b.dataset.add==='classes'&&state.classes.length>=4){alert('A Trainer has four Class slots. Remove a Class acquisition before adding another.');return;}state[b.dataset.add].push(b.dataset.add==='edges'?{name:''}:{name:'',level:state.level});if(b.dataset.add==='classes')selectedClassIndex=state.classes.length-1;renderEntries(b.dataset.add);save()}if(b.dataset.remove){const removedType=b.dataset.remove,removedIndex=Number(b.dataset.index);if(removedType==='classes'){if(!removeClass(removedIndex))return;}else state[removedType].splice(removedIndex,1);if(removedType==='classes'||removedType==='features'||removedType==='edges'){prunePicks();refreshPrerequisiteViews();}else renderEntries(removedType);if(removedType==='edges'){renderSkills();renderDerived()}save()}if(b.dataset.removeFeature!==undefined){state.features.splice(+b.dataset.removeFeature,1);prunePicks();refreshPrerequisiteViews();save()}if(b.dataset.resource){let k=b.dataset.resource;state[k]=Math.max(0,Math.min(apMax(),state[k]+(+b.dataset.delta)));renderDerived();save()}if(b.id==='injuryPlus'||b.id==='injuryMinus'){state.injuries=Math.max(0,Math.min(9,state.injuries+(b.id==='injuryPlus'?1:-1)));renderDerived();save()}if(b.id==='resetBtn'&&confirm('Reset this Trainer profile?')){localStorage.removeItem(TRAINER_KEY);location.reload()}if(b.id==='exportBtn'){save();let blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ptu-trainer.json';a.click();URL.revokeObjectURL(a.href)}});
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


$('featureRulesBack').addEventListener('click',previousRules);
$('featureRulesDialog').addEventListener('close',()=>{rulesTrail.length=0;});
$('pokedexSearch').addEventListener('submit',e=>{
 e.preventDefault();const input=$('pokedexName');
 input.setCustomValidity(openSpecies(input.value)?'':'No entry of the Pokédex has this name.');input.reportValidity();
});
$('pokedexName').addEventListener('input',e=>e.target.setCustomValidity(''));
$('featureRulesDialog').addEventListener('change',e=>{
 if(e.target.matches('[data-rules-version]')){setRulesVersion(e.target.value);$('featureRulesContent').innerHTML=referenceMarkup();}
 if(e.target.matches('[data-default-rules]'))try{localStorage.setItem(DEFAULT_RULES_KEY,e.target.value);}catch{alert('This choice could not be saved in the browser.');}
});
$('rulesBtn').addEventListener('click',()=>openRules(referenceMarkup()));
$('wallpaperBtn').addEventListener('click',()=>{$('wallpaperDialog').showModal();renderWallpaperCatalog($('wallpaperSearch')?.value||'');});
$('wallpaperSearch').addEventListener('input',e=>renderWallpaperCatalog(e.target.value));
$('wallpaperInput').addEventListener('change',async e=>{await readWallpaper(e.target.files?.[0]);e.target.value='';});
$('wallpaperIntensity').addEventListener('input',e=>{wallpaper.opacity=Number(e.target.value);applyWallpaper();saveWallpaper();});
$('wallpaperReset').addEventListener('click',()=>{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};applyWallpaper();localStorage.removeItem(WALLPAPER_KEY);});
renderWallpaperCatalog();
loadWallpaper();
drawLogo();

// The Pokémon of the Trainer. state.pokemon holds the records, and state.pokemonParty and state.pokemonStorage the places, by id.
const pokemonEngine=window.PTUPokemonEngine;
const STORAGE_BOX_SIZE=30;
let selectedPokemonId='';
let selectedStorageBoxIndex=0;
function pokemonRoster(){return {pokemon:state.pokemon,party:state.pokemonParty,storage:state.pokemonStorage};}
function setPokemonRoster({pokemon,party,storage}){state.pokemon=pokemon;state.pokemonParty=party;state.pokemonStorage=storage;}
function normalizePokemonRoster(){setPokemonRoster(pokemonEngine.normalizeRoster(pokemonRoster()));state.eggs=pokemonEngine.normalizeEggs(state.eggs);}
function pokemonById(id){return state.pokemon.find(pokemon=>pokemon.id===id);}
function selectedPokemon(){return pokemonById(selectedPokemonId)||pokemonById(state.pokemonParty[0])||state.pokemon[0];}
function natureLabel(nature){
 const changes=Object.entries(pokemonEngine.natureChanges(nature)).map(([stat,amount])=>`${amount>0?'+':'−'}${STAT_LABELS[stat]}`);
 return `${nature.name} (${changes.join(', ')||'neutral'})`;
}
// The Abilities, Moves and Poké Edges of a record with their rules. One that only another rules version has is still shown, and flagged.
function learnedElements(kind,links){
 return links.map(link=>{const current=listElement(kind,link);return {...link,element:current||window.PTUVersionEngine.findElement(rulesCatalog,[{move:'moves',ability:'abilities',pokeEdge:'pokeEdges'}[kind]],link),outOfRules:!current};});
}
// Options chosen on the sheet with the Class of a Feature, or with the Feature itself.
function chosenWith(item){
 const cls=catalogFor('classes').find(entry=>entry.id===item.classId);
 return cls?state.classes.filter(entry=>classOf(entry)?.id===cls.id).flatMap(entry=>classChoiceOptions(cls,entry)).map(option=>option.name):state.features.filter(entry=>featureOf(entry)?.id===item.id).map(entry=>entry.choice).filter(Boolean);
}
// The Features of the Trainer that always change their Pokémon: [{element, chosen}].
function alwaysOnPokemon(owned=ownedFeatureIds()){return [...owned].map(listFeature).filter(item=>item?.onPokemon?.always).map(element=>({element,chosen:chosenWith(element)}));}
// What identifies an evolutionary line: the first species of it.
function familyOf(species){return species?.evolution?.find(step=>step.stage===1)?.species||species?.species||species?.name;}
function inChosenFamily(species,chosen){
 const names=[species?.name,species?.species,...(species?.evolution||[]).map(step=>step.species)].filter(Boolean).map(name=>name.toLowerCase());
 return chosen.some(text=>names.some(name=>` ${text.toLowerCase().replace(/[,/()]/g,' ')} `.includes(` ${name} `)));
}
function concernsSpecies({element:{onPokemon:rules},chosen},species){return (!rules.species||rules.species===species?.id)&&(!rules.chosenFamily||inChosenFamily(species,chosen));}
// Abilities, Moves and Capabilities that a Feature gives to a Pokémon for good. With a [Branch] Class, only those of the chosen options.
function pokemonGrants(item,chosen=[]){return (window.PTU_CATALOG.relations.grants[item.id]||[]).filter(grant=>grant.pokemon&&!grant.temporary&&(!grant.choice||!chosen.length||chosen.includes(grant.choice)));}
// The Ability a use of a Feature gives, as {id, name, choice, source}: the one chosen, or the only one.
function grantedAbility({element,choice}){
 const abilities=pokemonGrants(element).filter(grant=>grant.ability),[id,detail='']=choice?choice.split('|'):element.onPokemon.choice?[]:[abilities[0]?.ability];
 return abilities.some(grant=>grant.ability===id)?[{id,name:'',choice:detail,source:element.name}]:[];
}
// The Pokémon of the Trainer as their prerequisites see them, without what the judged element or its Class changes: it can't qualify itself.
function ownedPokemonFacts(item){
 const always=alwaysOnPokemon(acquiredFeatureIds()).filter(({element})=>element.id!==item?.id&&element.classId!==item?.id);
 return state.pokemon.map(pokemon=>{
  const {types,totals,species,abilities}=pokemonView({...pokemon,form:''},always);
  return {types,totals,speciesId:species?.id,family:familyOf(species),moves:pokemon.moves.map(move=>move.id||move.name),abilityKeywords:abilities.flatMap(({element,outOfRules})=>!outOfRules&&element.keywords||[])};
 });
}
// Everything the sheet shows about a Pokémon, from its record. A species that only another rules version has is still shown, and flagged.
function pokemonView(pokemon,always=alwaysOnPokemon()){
 const link={id:pokemon.speciesId,name:pokemon.speciesName},current=listElement('species',link),species=current||window.PTUVersionEngine.findElement(rulesCatalog,['species'],link);
 const nature=catalogFor('natures').find(entry=>entry.id===pokemon.nature),progress=pokemonEngine.progress(window.PTU_CATALOG.experienceChart,pokemon.experience),{level}=progress;
 const edges=learnedElements('pokeEdge',pokemon.pokeEdges),ruled=edges.filter(edge=>!edge.outOfRules),effects=pokemonEngine.edgeEffects(ruled,species?.baseStats);
 const uses=pokemon.features.map(use=>{const item=listFeature(use.id);return {...use,element:item||window.PTUVersionEngine.findElement(rulesCatalog,['features','grantedFeatures'],use),chosen:item?chosenWith(item):[],outOfRules:!item?.onPokemon};});
 const useResults=pokemonEngine.featureUses(uses.filter(use=>!use.outOfRules),{knows:id=>pokemon.moves.some(move=>move.id===id),levelUp:new Set(Object.values(species?.levelUpMoves||{}).flat())}),constant=always.filter(entry=>concernsSpecies(entry,species)),applied=pokemonEngine.featureEffects([...constant,...useResults.filter(use=>use.active)],level);
 const given=ruled.flatMap(({element})=>(window.PTU_CATALOG.relations.grants[element.id]||[]).filter(grant=>grant.ability).map(grant=>({id:grant.ability,name:'',source:element.name}))).concat(useResults.flatMap(grantedAbility)).filter((ability,index,list)=>![...pokemon.abilities,...list.slice(0,index)].some(own=>own.id===ability.id&&(own.choice||'')===(ability.choice||'')));
 const form=pokemonEngine.sceneForms(species).find(({name})=>name===pokemon.form),formAbility=form&&pokemonEngine.formAbility(form,[...pokemon.abilities,...given],pokemonEngine.abilityOptions(species.abilities),pokemon.formAbility);
 const abilities=learnedElements('ability',[...pokemon.abilities,...given,...(formAbility?.ability?[{...formAbility.ability,name:'',source:form.name}]:[])]);
 const raised=Object.fromEntries(STAT_NAMES.map(stat=>[stat,effects.baseStats+applied.stats[stat]]));for(const [id,count] of Object.entries(pokemon.vitamins)){const stat=listElement('item',{id})?.baseStat;if(stat)raised[stat]=(raised[stat]||0)+count;}
 const stats=pokemonEngine.changeStats(pokemonEngine.stats({baseStats:species?.baseStats,nature,raised,statPoints:pokemon.statPoints}),form?.statChanges),totals=Object.fromEntries(STAT_NAMES.map(name=>[name,stats[name].total]));
 const maxHp=pokemonEngine.hitPoints(level,totals.HP),name=species?.name||pokemon.speciesName;
 return {
  pokemon,edges,effects,uses,useResults,constant,applied,abilities,species,form,formAbility,name,outOfRules:!current,types:pokemonEngine.changeTypes(form?.types||species?.types||[],applied.types),nature,progress,level,stats,totals,maxHp,
  hp:pokemonEngine.currentHitPoints(maxHp,pokemon),hpLimit:pokemonEngine.injuredHitPoints(maxHp,pokemon.injuries),evasion:pokemonEngine.evasion(totals,abilities.reduce((sum,{element,outOfRules})=>sum+(!outOfRules&&element.evasionBonus||0),0)),
  points:pokemonEngine.statPoints(level)+effects.statPoints,used:STAT_NAMES.reduce((sum,stat)=>sum+stats[stat].added,0)
 };
}
// The same Pokémon once the Scene is over: what is judged or bought for good ignores its form.
function lastingView(view){return view.form?pokemonView({...view.pokemon,form:''}):view;}
// A species, then those it evolved from, the latest first.
function lineage(species){const stage=speciesStage(species);return species?[species,...species.evolution.filter(step=>step.stage<stage).reverse().flatMap(evolutionEntries)]:[];}
// What a Pokémon can learn and what it knows. Only worked out for the one shown.
function pokemonLearning(view){
 const {pokemon,species,level,abilities,effects,edges,useResults,applied}=view,lists=pokemonEngine.moveSources(species?[...lineage(species),...lessonLists(effects.lessons)]:[],level),options=pokemonEngine.abilityOptions(species?.abilities);
 const connected=abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection).map(({element})=>{const move=listElement('move',{name:element.connection});return {id:move.id,name:move.name,ability:element.name,free:effects.freeConnections.includes(element.id)};});
 const lessons=featureLessons(useResults,lists),limit=pokemonEngine.inheritanceLimit(level,pokemon.firstInheritance),usual=pokemon.moves.map(({id})=>id).filter(id=>!lessons.has(id)&&!connected.some(move=>move.id===id));
 const sources=pokemonEngine.inheritMoves(lists,pokemon.inheritance,usual,limit),moves=pokemonEngine.movePlan(sources,pokemon.moves,connected.filter((move,index)=>connected.findIndex(({id})=>id===move.id)===index),lessons,applied.freeMoves);
 const entries=learnedElements('move',moves.entries).map(entry=>entry.element&&applied.moveTypes[entry.id]?{...entry,element:{...entry.element,type:applied.moveTypes[entry.id]}}:entry),created=useResults.filter(({element,active,choice})=>element.onPokemon.createsMove&&active&&choice),boosters=Object.entries(pokemon.vitamins).reduce((sum,[id,count])=>sum+(count&&listElement('item',{id})?.tutorPoints||0),0);
 const learning={
  sources,options,moves:{...moves,entries,created,count:moves.count+created.filter(({element})=>!element.onPokemon.freesMove).length,taught:moves.taught+created.length,limit:pokemonEngine.MOVE_LIMIT+applied.moveLimit,taughtLimit:pokemonEngine.TAUGHT_LIMIT+applied.taughtLimit},
  inherited:{count:moves.entries.filter(({group,feature,ability})=>group==='inherited'&&!feature&&!ability).length,limit},
  abilities:pokemonEngine.abilityPlan(options,abilities,level,effects.abilitySlots+applied.abilitySlots),capabilities:pokemonCapabilities(view,entries),
  skills:pokemonEngine.skillRolls(species?.skills,pokemon.skills,pokemon.background,effects.skills),
  tutor:pokemonEngine.tutorLedger(level,pokemon,{given:boosters,edges,uses:useResults,tmMoves:tmMovesKnown(entries)})
 };
 return {...learning,automaticEdges:automaticEdges(view,learning)};
}
// The Moves known that come from a TM. One taught by a Feature was paid with it.
function tmMovesKnown(entries){return entries.filter(({group,feature})=>!feature&&(group==='tm'||group==='tmTutor')).length;}
// Every list that has a Move, the best way to learn it first.
function moveGroups(source){return source?[source.group,...(source.also||[])]:[];}
// The Moves that Features taught: Map id → {feature, natural}.
function featureLessons(used,sources){
 return new Map(used.filter(use=>use.active&&taughtMove(use)).map(use=>{const {natural}=use.element.onPokemon,id=taughtMove(use);return [id,{feature:use.element.name,natural:Array.isArray(natural)?moveGroups(sources.get(id)).some(group=>natural.includes(group)):Boolean(natural)}];}));
}
// The Move that a use of a Feature teaches, if it does.
function taughtMove({element,choice}){const of=element?.onPokemon?.choice?.of;return of==='learn'||(of==='grant'&&pokemonGrants(element).some(({move})=>move===choice))?choice:'';}
// The Poké Edges that a Feature of the Trainer gives to each Pokémon that qualifies (Pusher, Core p. 147), with their Capabilities.
function automaticEdges(view,learning){
 return view.constant.flatMap(({element:{id,name}})=>(window.PTU_CATALOG.relations.grants[id]||[]).filter(grant=>grant.pokeEdge&&grant.ifQualified).map(grant=>({element:listElement('pokeEdge',{id:grant.pokeEdge}),source:name})))
  .filter(({element})=>!view.edges.some(edge=>edge.id===element.id)&&pokeEdgeStatus(element,1,view,learning).ok)
  .map(entry=>{for(const {capability} of window.PTU_CATALOG.relations.grants[entry.element.id]||[])if(capability)learning.capabilities.added.set(capability,[entry.element.name]);return entry;});
}
// Underdog's Lessons opens one Move of a Final Evolution as if learned by Level, and its TM and Tutor lists (Core p. 205).
function lessonLists(lessons){
 return lessons.map(({species:id,move})=>{
  const species=listElement('species',{id}),at=Object.entries(species?.levelUpMoves||{}).find(([,ids])=>ids.includes(move))?.[0];
  return species&&{name:species.name,levelUpMoves:at?{[at]:[move]}:{},tmMoves:species.tmMoves,tutorMoves:species.tutorMoves,tmTutorMoves:species.tmTutorMoves,heartScaleMoves:species.heartScaleMoves};
 }).filter(Boolean);
}
// Capabilities of a Pokémon. figures: {id: value}. special: the links its species prints, and added: Map of the others → what gives them for good.
function pokemonCapabilities({species,abilities,effects,edges,constant},moves){
 const owned=[...abilities,...moves].filter(({outOfRules})=>!outOfRules).map(({element})=>element),special=species?.specialCapabilities||[],printed=new Set(special.map(link=>link.capability||link)),added=new Map();
 const give=(id,source)=>{if(!printed.has(id))added.set(id,[...(added.get(id)||[]),source]);};
 for(const element of owned)for(const {capability,temporary} of element.capabilities||[])if(!temporary)give(capability,element.name);
 for(const {element,outOfRules} of edges)if(!outOfRules)for(const {capability} of window.PTU_CATALOG.relations.grants[element.id]||[])if(capability)give(capability,element.name);
 for(const {element} of constant)for(const {capability} of pokemonGrants(element))if(capability)give(capability,element.name);
 const ids=Object.fromEntries(catalogFor('capabilities').filter(({value})=>value).map(({id,value})=>[value,id]));
 return {figures:pokemonEngine.capabilityFigures(species?.capabilities,owned,ids,effects.capabilities),special,added};
}
// Where a Move comes from, for its card and for the list of those to learn.
function moveOrigin({group,at,species,ability,feature},view){
 const label={level:at==='Evo'?'On Evolution':`Level ${at}`,later:`Level ${at}`,inherited:'Inheritance Move',egg:'Egg Move',heartScale:'Heart Scale Move',tm:'TM/HM',tutor:'Tutor',tmTutor:'TM/Tutor'}[group];
 return ability||feature?`By ${ability||feature}`:label?label+(species&&species!==view.species?.name?` (${species})`:''):'Other source';
}
// Figures of a Move used by a Pokémon of these Types.
function pokemonMoveLine(move,{types,effects}){
 const ac=typeof move.ac==='number'?move.ac+(effects.ac[move.id]||0):move.ac;
 const {value,stab}=pokemonEngine.damageBase(move,types),dice=window.PTU_CATALOG.damageChart[value]?.dice;
 return [ac&&`AC ${ac}`,value&&`DB ${value}${dice?` (${dice})`:''}${stab?' with STAB':''}`,move.range].filter(Boolean).join(' · ');
}
function typeClass(type){return `type-${esc(type||'Normal').toLowerCase()}`;}
function typeIcon(type){return `<svg class="type-icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#type-icon-${esc(type||'Normal').toLowerCase()}"/></svg>`;}
// Picture of a Pokémon over the icon of its first Type, which shows when there is none. Pictures come from another site (data/sprites.yaml).
const missingPictures=new Set();
function speciesArt(id,type,{shiny=false,small=false,image='',form=''}={}){
 // The large picture and the small one take the place of each other when one can't be loaded.
 const {sprites}=rulesCatalog,address=size=>pokemonEngine.spriteUrl(sprites,id,{shiny,small:size,form}),[url,next='']=(image?[image]:[address(small),address(!small)]).filter((link,index,list)=>link&&list.indexOf(link)===index&&!missingPictures.has(link));
 const fit=!image&&url===address(true)&&url!==address(false)&&pokemonEngine.spriteFit(sprites,id,form);
 return `${url?`<img class="pokemon-sprite" src="${esc(url)}" alt=""${next?` data-next-picture="${esc(next)}"`:''}${fit?` style="transform:translate(${fit.x.toFixed(1)}%,${fit.y.toFixed(1)}%) scale(${fit.scale.toFixed(3)})"`:''} decoding="sync" draggable="false" referrerpolicy="no-referrer">`:''}${typeIcon(type)}`;
}
function pokemonArt({pokemon,species,types,form},small=false){return speciesArt(species?.id,types[0],{shiny:pokemon.shiny,small,image:pokemon.image,form:form?.name});}
// The scenery behind a Pokémon: that of its first Type, which fades into that of the second one.
function typeScenery(types){return types.slice(0,2).map((type,index)=>`<span class="type-scenery ${typeClass(type)} ${index?'is-second':''}" aria-hidden="true"></span>`).join('');}
// The softer scenery of a panel, which fades out along the other diagonal.
function panelScenery(types){return `<span class="panel-scenery" aria-hidden="true">${typeScenery(types)}</span>`;}
function pokemonTypeTag(type){return `<span class="pokemon-type-tag ${typeClass(type)}">${esc(type)}</span>`;}
function genderMark({gender}){return gender?` <i class="gender-mark is-${gender.toLowerCase()}" role="img" aria-label="${gender}">${gender==='Male'?'♂':'♀'}</i>`:'';}
function formMark({form}){return form?`<em class="form-mark">${esc(form.name.replace('Mega Evolution','Mega'))}</em>`:'';}
function shinyMark({shiny}){return shiny?' <i class="shiny-mark" role="img" aria-label="Shiny">✦</i>':'';}

function pokemonStorageBoxCount(){return Math.max(1,Math.ceil(state.pokemonStorage.length/STORAGE_BOX_SIZE));}
function renderPokemonStorage(){
 const boxCount=pokemonStorageBoxCount();
 selectedStorageBoxIndex=Math.min(selectedStorageBoxIndex,boxCount-1);
 const label=`BOX ${selectedStorageBoxIndex+1}`,start=selectedStorageBoxIndex*STORAGE_BOX_SIZE,box=state.pokemonStorage.slice(start,start+STORAGE_BOX_SIZE),selectedId=selectedPokemon()?.id;
 $('pokemonStorageTabs').hidden=boxCount<2;
 $('pokemonStorageTabs').innerHTML=Array.from({length:boxCount},(_,index)=>{
  const selected=index===selectedStorageBoxIndex;
  return `<button class="pokemon-storage-tab ${selected?'is-active':''}" type="button" role="tab" id="pokemonStorageTab-${index}" aria-selected="${selected}" aria-controls="pokemonStorageList" tabindex="${selected?'0':'-1'}" data-storage-box="${index}">BOX ${index+1}</button>`;
 }).join('');
 $('pokemonStorageList').setAttribute('aria-labelledby',`pokemonStorageTab-${selectedStorageBoxIndex}`);
 $('storageBoxName').textContent=label;
 $('storageSummary').textContent=`${box.length} / ${STORAGE_BOX_SIZE}`;
 $('storageCount').textContent=`${box.length} / ${STORAGE_BOX_SIZE} (${label})`;
 $('pokemonStorageList').innerHTML=box.map((id,index)=>{
  const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name;
  return `<button class="pokemon-storage-entry ${id===selectedId?'is-selected':''}" type="button" draggable="true" data-drag-pokemon="${esc(id)}" data-storage-slot="${start+index}" data-select-pokemon="${esc(id)}" data-focus-key="storage-${esc(id)}" aria-pressed="${id===selectedId}" aria-label="Select ${esc(name)}, ${esc(view.name)}, level ${view.level}">${panelScenery(view.types)}<span class="storage-mon-mark ${typeClass(view.types[0])}">${pokemonArt(view,true)}</span><strong>${esc(name)}${shinyMark(view.pokemon)}</strong><small>Lv.${view.level}</small></button>`;
 }).join('')||'<p class="pokemon-storage-empty">No Pokémon in this box. Drop one here to store it.</p>';
}
function renderHudParty(){
 const selectedId=selectedPokemon()?.id;
 $('hudPartyCount').textContent=String(state.pokemonParty.length);
 $('hudPartyList').innerHTML=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>{
  const pokemon=pokemonById(state.pokemonParty[index]);
  if(!pokemon)return `<button class="hud-party-card is-empty" type="button" ${emptySlotAction()} aria-label="Add a Pokémon to party slot ${index+1}"><span class="hud-party-art is-empty" aria-hidden="true">＋</span><span class="hud-party-copy"><strong>EMPTY SLOT</strong><small>${state.pokemonStorage.length?'ADD FROM STORAGE':'NEW POKÉMON'}</small></span></button>`;
  const view=pokemonView(pokemon),{name,level,types,hp,hpLimit}=view,label=pokemon.nickname||name,selected=pokemon.id===selectedId;
  return `<button class="hud-party-card ${selected?'is-selected':''}" type="button" data-select-pokemon="${esc(pokemon.id)}" aria-pressed="${selected}" aria-label="Select ${esc(label)}, level ${level}"><span class="hud-party-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}</span><span class="hud-party-copy"><strong>${esc(label)}</strong><small>Lv. ${level} · HP ${hp}/${hpLimit}</small><span class="hud-party-tags">${types.map(pokemonTypeTag).join('')}</span></span></button>`;
 }).join('');
}
// An empty place takes the first Pokémon of the box shown, or opens the creation of a new one.
function emptySlotAction(){return state.pokemonStorage.length?'data-add-from-storage':'data-new-pokemon';}
function addPartyPokemonFromStorage(){movePokemon(state.pokemonStorage[selectedStorageBoxIndex*STORAGE_BOX_SIZE]||state.pokemonStorage[0],'party',state.pokemonParty.length);}
function movePokemon(id,list,index){
 const roster=pokemonEngine.move(pokemonRoster(),id,list,index);if(!roster)return false;
 setPokemonRoster(roster);selectedPokemonId=id;
 const stored=state.pokemonStorage.indexOf(id);if(stored>=0)selectedStorageBoxIndex=Math.floor(stored/STORAGE_BOX_SIZE);
 renderPokemonParty();refreshPrerequisiteViews();save();return true;
}
// The Tutor Points paid for TM Moves stay paid once a Move is forgotten or becomes natural. Trying Moves in the open list costs nothing more.
function updatePokemon(id,changes){
 const current=pokemonById(id),tmPoints=learnDialog.open?learnPaid:pokemonLearning(pokemonView(current)).tutor.tm;
 // A form belongs to one species: evolving or choosing another one ends it.
 changes={tmPoints,...(changes.speciesId&&changes.speciesId!==current.speciesId&&{form:'',formAbility:''}),...changes};
 state.pokemon=pokemonEngine.normalizeRoster({...pokemonRoster(),pokemon:state.pokemon.map(pokemon=>pokemon.id===id?{...pokemon,...changes}:pokemon)}).pokemon;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
function selectPokemon(id){if(pokemonById(id)){selectedPokemonId=id;renderPokemonParty();}}
// A click replaces the controls of the tab: the one in use keeps the focus.
function renderPokemonParty(){
 const key=document.activeElement?.dataset?.focusKey,selected=selectedPokemon(),view=selected&&pokemonView(selected),learning=view&&pokemonLearning(view),lasting=view&&lastingView(view),kept=lasting===view?learning:pokemonLearning(lasting);
 selectedPokemonId=selected?.id||'';
 const title=view?(selected.nickname||view.name).toUpperCase():'NONE',count=`${state.pokemonParty.length} / ${pokemonEngine.PARTY_LIMIT}`;
 $('partyCount').textContent=`${count} POKÉMON`;$('partyDeckCount').textContent=`(${count})`;$('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 $('selectedPokemonName').textContent=title;$('dossierPokemonName').textContent=view?title:'';
 $('partyDeckSlots').innerHTML=Array.from({length:pokemonEngine.PARTY_LIMIT},(_,index)=>partySlotMarkup(pokemonById(state.pokemonParty[index]),index)).join('');
 $('partyManagement').classList.toggle('has-pokemon',Boolean(view));
 $('pokemonDossier').innerHTML=view?dossierMarkup(view,learning):'<div class="pokemon-empty"><strong>No Pokémon yet</strong><p>Choose a species in the Pokédex search, or start from an empty form.</p><button type="button" class="pokemon-action is-primary" data-new-pokemon>＋ NEW POKÉMON</button></div>';
 $('pokemonMoveGrid').innerHTML=view?pokemonMovesMarkup(view,learning):'';$('pokemonMovesNote').textContent=view?`${learning.moves.count} / ${learning.moves.limit} · TM/TUTOR ${learning.moves.taught} / ${learning.moves.taughtLimit}`:'';
 $('pokemonAbilitiesContent').innerHTML=view?pokemonAbilitiesMarkup(view,learning):'';
 $('pokemonSkillsContent').innerHTML=view?pokemonSkillsMarkup(view,learning):'';
 $('pokeEdgesContent').innerHTML=view?pokeEdgesMarkup(lasting,kept):'';$('pokeEdgesNote').textContent=view?`${learning.tutor.left} / ${learning.tutor.total} TUTOR POINTS LEFT`:'';
 $('pokemonFeaturesContent').innerHTML=view?featureUsesMarkup(lasting,kept):'';
 renderPokemonStorage();renderHudParty();
 if(key)document.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
function partySlotMarkup(pokemon,index){
 if(!pokemon)return `<button class="party-deck-slot is-empty" type="button" data-party-slot="${index}" ${emptySlotAction()} aria-label="Add a Pokémon to party slot ${index+1}, or drop one here"><span class="party-empty-plus" aria-hidden="true">＋</span><span class="party-empty-copy">[${state.pokemonStorage.length?'+ ADD FROM STORAGE':'+ NEW POKÉMON'}]</span></button>`;
 const view=pokemonView(pokemon),{name,level,types,hp,hpLimit,progress}=view,selected=pokemon.id===selectedPokemon().id,experience=progress.next===null?'MAX':`${pokemon.experience}/${progress.next}`;
 return `<button class="party-deck-slot ${selected?'is-selected':''}" type="button" draggable="true" data-drag-pokemon="${esc(pokemon.id)}" data-party-slot="${index}" data-select-pokemon="${esc(pokemon.id)}" data-focus-key="party-${esc(pokemon.id)}" aria-pressed="${selected}" aria-label="Select ${esc(pokemon.nickname||name)}, ${esc(name)}, level ${level}">${panelScenery(types)}<span class="party-slot-art ${typeClass(types[0])}">${typeScenery(types)}${pokemonArt(view)}${formMark(view)}</span><span class="party-slot-copy"><strong>${esc(name)}</strong><small class="party-slot-level">Lv. ${level}${genderMark(pokemon)}${shinyMark(pokemon)}</small>${pokemon.nickname?`<small>${esc(pokemon.nickname)}</small>`:''}<small>HP ${hp}/${hpLimit}</small><small>Exp ${experience}</small></span><span class="party-slot-foot"><span class="party-slot-tags">${types.map(pokemonTypeTag).join('')}</span><small>Held: ${esc(pokemon.heldItem||'None')}</small></span><span class="party-capture-mark" aria-hidden="true"></span></button>`;
}
// A value kept between two limits, with its marks and its buttons.
function pokemonCounterMarkup(key,label,value,max){
 const step=(delta,text)=>`<button type="button" data-pokemon-counter="${key}" data-delta="${delta}" data-focus-key="${key}${delta}" aria-label="${text} ${label}" ${value+delta<0||value+delta>max?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 return `<div class="pokemon-counter is-${key}"><span>${key==='loyalty'?elementLink('rule','loyalty'):label}: <strong>${value} / ${max}</strong></span><span class="counter-pips" aria-hidden="true">${Array.from({length:max},(_,index)=>`<i class="${index<value?'is-on':''}"></i>`).join('')}</span><span class="counter-steps">${step(-1,'Lower')}${step(1,'Raise')}</span></div>`;
}
function dossierMarkup(view,learning){
 const {pokemon,species,name,types,nature,progress,level,hp,maxHp,hpLimit,stats,evasion}=view,held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem),inParty=state.pokemonParty.includes(pokemon.id),lasting=lastingView(view);
 const percent=value=>`${Math.max(0,Math.min(100,value*100)).toFixed(1)}%`,fact=(label,html)=>`<span>${label}: ${html}</span>`,note=text=>`<div class="validation-item">${text}</div>`;
 const size=species?[species.size,species.height,species.weight].filter(Boolean).join(' · '):'',highest=Math.max(15,...STAT_NAMES.map(stat=>stats[stat].total)),flavors=pokemonEngine.flavors(nature);
 const statRow=stat=>{
  const {base,added,changed,total}=stats[stat],change=pokemonEngine.natureChanges(nature)[stat]||0,key=stat.toLowerCase().replace(' ','-'),label=stat.toUpperCase().replace('SPECIAL','SP.');
  const step=(delta,verb,disabled)=>`<button type="button" data-pokemon-stat="${stat}" data-delta="${delta}" data-focus-key="${key}${delta}" aria-label="${verb} one point ${delta>0?'to':'from'} ${stat}" ${disabled?'disabled':''}>${delta<0?'−':'＋'}</button>`;
  return `<div class="pokemon-stat-row stat-${key}"><strong>${label}${change?`<i class="nature-mark ${change>0?'is-up':'is-down'}" role="img" aria-label="${change>0?'Raised':'Lowered'} by its Nature">${change>0?'▲':'▼'}</i>`:''}</strong>${step(-1,'Remove',!added)}<span class="pokemon-stat-bar" aria-hidden="true"><i style="width:${percent(Math.min(base,total)/highest)}"></i><i class="is-added" style="width:${percent(Math.min(added,total-base)/highest)}"></i>${changed>0?`<i class="is-changed" style="width:${percent(changed/highest)}"></i>`:''}</span>${step(1,'Add',view.used>=view.points)}<b>${total}</b><small>${base}${added?` + ${added}`:''}${changed?` ${changed>0?'+':'−'} ${Math.abs(changed)}`:''}</small></div>`;
 };
 return `${panelScenery(types)}<div class="pokemon-profile ${typeClass(types[0])}">
 <div class="pokemon-art" role="img" aria-label="${esc(name)}, ${esc(types.join(' and '))} Type">${typeScenery(types)}${pokemonArt(view)}${types[1]?`<span class="pokemon-art-second ${typeClass(types[1])}">${typeIcon(types[1])}</span>`:''}${pokemon.shiny?'<span class="pokemon-art-shiny">✦ SHINY</span>':''}<small>${esc(name)}</small></div>
 <div class="pokemon-profile-info">
  <div class="pokemon-profile-head"><div><h3>${esc(name)}${genderMark(pokemon)} ${formMark(view)}</h3><strong class="pokemon-profile-subtitle">${pokemon.nickname?`(${esc(pokemon.nickname)}) · `:''}LV. ${level}</strong>${size?`<span class="pokemon-species-line">${esc(size)}</span>`:''}</div>
  <div class="pokemon-actions">${species?`<button type="button" class="pokemon-action" data-pokemon-entry>ENTRY</button>`:''}<button type="button" class="pokemon-action" data-edit-pokemon data-focus-key="edit">EDIT</button><button type="button" class="pokemon-action ${!view.effects.stopsEvolution&&nextEvolutions(species).some(({step})=>step.minLevel<=level&&!step.condition)?'is-primary':''}" data-grow data-focus-key="grow">EXP & EVOLUTION</button><button type="button" class="pokemon-action" data-store-pokemon data-focus-key="store" ${!inParty&&state.pokemonParty.length>=pokemonEngine.PARTY_LIMIT?'disabled':''}>${inParty?'TO STORAGE':'TO PARTY'}</button><button type="button" class="pokemon-action is-danger" data-release-pokemon>RELEASE</button></div></div>
  <div class="pokemon-profile-facts">${fact('Type',types.map(pokemonTypeTag).join(' ')||'—')}${fact(view.abilities.length>1?'Abilities':'Ability',`<strong>${view.abilities.map(ability=>learnedLink('ability',ability)).join(', ')||'—'}</strong>`)}${fact('Nature',`<strong>${nature?esc(natureLabel(nature)):'—'}</strong>`)}${flavors?fact('Flavor',`<strong>likes ${flavors.likes}, dislikes ${flavors.dislikes}</strong>`):''}${fact('Held Item',held?`<button type="button" class="feature-rules-link" data-item-rules="${esc(pokemon.heldItem)}">${esc(pokemon.heldItem)}</button>`:`<strong>${esc(pokemon.heldItem||'None')}</strong>`)}</div>
  ${sceneFormMarkup(view)}${shiftMarkup(view)}
  <div class="pokemon-vitals">
   <label class="pokemon-vital is-hp"><span>HP <span class="vital-value"><input type="number" inputmode="numeric" data-pokemon-value="hp" data-focus-key="hp" value="${hp}" max="${hpLimit}" aria-label="Current Hit Points"> / ${hpLimit}${hpLimit<maxHp?` <small>of ${maxHp}</small>`:''}</span></span><span class="pokemon-vital-track" aria-hidden="true"><i style="width:${percent(hp/maxHp)}"></i><i class="is-injury" style="width:${percent(1-hpLimit/maxHp)}"></i></span></label>
   <label class="pokemon-vital is-experience"><span>EXP <span class="vital-value"><input type="number" inputmode="numeric" min="0" data-pokemon-value="experience" data-focus-key="experience" value="${pokemon.experience}" aria-label="Total Experience">${progress.next===null?' MAX':` / ${progress.next}`}</span></span><span class="pokemon-vital-track" aria-hidden="true"><i style="width:${percent(progress.ratio)}"></i></span></label>
   ${pokemonCounterMarkup('injuries','Injuries',pokemon.injuries,pokemonEngine.MAX_INJURIES)}${pokemonCounterMarkup('loyalty','Loyalty',pokemon.loyalty,pokemonEngine.LOYALTY.max)}
  </div>
 </div>
 <div class="pokemon-stat-visual">${radarMarkup(STAT_NAMES.map(stat=>({label:STAT_LABELS[stat],value:stats[stat].total})),`Stats of ${name}`)}</div>
 <div class="pokemon-stat-bars">${STAT_NAMES.map(statRow).join('')}<p class="pokemon-stat-points ${view.used>view.points?'is-over':''}">STAT POINTS <strong>${view.used} / ${view.points}</strong></p></div>
 </div>
 <div class="validation">${pokemonProblems(lasting,lasting===view?learning:pokemonLearning(lasting)).map(text=>note(esc(text))).join('')}</div>
 ${species?`<div class="pokemon-derived"><h4>DERIVED CAPABILITIES</h4><p>${[...Object.entries(learning.capabilities.figures).map(([id,value])=>`${elementLink('capability',id)}: <strong>${esc(value)}${species.capabilityNotes?.[id]?` (${esc(species.capabilityNotes[id])})`:''}</strong>`),...(species.weightClass?[`${elementLink('moveKeyword','weight-class')}: <strong>${esc(species.weightClass)}</strong>`]:[]),...Object.entries({Physical:evasion.physical,Special:evasion.special,Speed:evasion.speed}).map(([label,value])=>`${label} Evasion: <strong>+${value}</strong>`)].map(text=>`<span>${text}</span>`).join('')}</p></div>`:''}
 ${species?.variantOf?`<div class="pokemon-derived"><h4>VARIANT</h4><p>${variantFacts(species).map(([label,html])=>`<span>${label}: ${html}</span>`).join('')}${species.note?`<span>${esc(species.note)}</span>`:''}</p></div>`:''}
 ${pokemon.notes?`<div class="pokemon-derived"><h4>NOTES</h4><p class="pokemon-notes">${esc(pokemon.notes)}</p></div>`:''}`;
}
// What a Mega Evolution asks for (Core p. 206), as [{label, met}]. form: the one wanted, or any of them.
function megaNeeds({pokemon,species},form){
 const held=window.PTUItemEngine.findItem(catalogFor('items'),pokemon.heldItem)?.item,kind=/\(([^()]*)\)\s*$/.exec(pokemon.heldItem)?.[1].trim()||'',wanted=form?[form]:pokemonEngine.sceneForms(species);
 const stone=held?.megaEvolution==='stone'&&wanted.some(one=>pokemonEngine.stoneFits(kind,species,one));
 const move=(species.specialCapabilities||[]).map(link=>listElement('capability',{id:link.capability||link})?.megaWithMove).find(Boolean),knows=pokemon.moves.some(({id})=>id===move);
 const other=state.pokemon.find(one=>{const form=one.id!==pokemon.id&&one.form&&pokemonView(one).form;return form&&pokemonEngine.isMega(form);});
 return [
  {label:'Mega Ring worn',met:equippedGear().some(({item})=>item?.megaEvolution==='ring')},
  {label:`Mega Stone of this species held${move?`, or ${listElement('move',{id:move}).name} known`:''}`,met:stone||knows},
  {label:other?`${other.nickname||other.speciesName} has already Mega Evolved in this Scene`:'No other Mega Evolution in this Scene',met:!other}
 ];
}
// The forms that last until the end of the Scene: what they need, and the way back. Nothing is blocked.
function sceneFormMarkup(view){
 const {species,form,formAbility}=view,forms=pokemonEngine.sceneForms(species);if(!forms.length)return '';
 const mega=pokemonEngine.isMega(form||forms[0]),needs=mega?megaNeeds(view,form):[];
 const ready=one=>megaNeeds(view,one).every(({met})=>met),label=one=>pokemonEngine.isMega(one)?one.name.replace('Mega Evolution','Mega Evolve'):one.name;
 const buttons=form?'<button type="button" class="pokemon-action is-primary" data-end-form data-focus-key="form">END OF THE SCENE</button>':forms.map(one=>`<button type="button" class="pokemon-action ${mega&&ready(one)?'is-primary':''}" data-scene-form="${esc(one.name)}" data-focus-key="form">${esc(label(one).toUpperCase())}</button>`).join('');
 const choice=formAbility?.options.length?`<label>${elementLink('ability',form.ability)} is already known. Choose another natural Ability: <select data-form-ability data-focus-key="form-ability"><option value="">Choose…</option>${formAbility.options.map(option=>{const value=`${option.id}|${option.choice}`;return `<option value="${esc(value)}" ${value===view.pokemon.formAbility?'selected':''}>${esc(listElement('ability',option).name+(option.choice?` (${option.choice})`:''))}</option>`;}).join('')}</select></label>`:'';
 return `<div class="scene-form ${form?'is-active':''}"><p><strong>${mega?elementLink('rule','mega-evolution'):esc((form||forms[0]).name)}</strong> ${mega?needs.map(({label:text,met})=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(text)}</span>`).join(' '):'<span>The rules don’t say what it needs: ask the Game Master.</span>'}</p><div class="pokemon-actions">${buttons}</div>${choice}</div>`;
}
// An Ability that turns the Pokémon into another entry of its species, and back (Phase Shift, GoT p. 35).
function shiftMarkup({species}){
 const next=species?.shift&&listElement('species',{id:species.shift.to});if(!next)return '';
 return `<div class="scene-form"><p><strong>${elementLink('ability',species.shift.ability)}</strong> <span>${esc(listElement('ability',{id:species.shift.ability}).activation)}</span></p><div class="pokemon-actions"><button type="button" class="pokemon-action" data-shift-species="${esc(next.id)}" data-focus-key="shift">SHIFT TO ${esc(next.types.join(' / ').toUpperCase())}</button></div></div>`;
}
// What doesn't follow the rules. The sheet reports it and changes nothing.
function pokemonProblems(view,learning){
 const {pokemon,name,species,outOfRules,stats,points,used,level,effects,edges,applied,uses}=view,{moves,abilities,skills,tutor,inherited}=learning;
 const background=pokemonEngine.backgroundProblem(pokemon.background,skills.map(skill=>skill.name)),misplaced=pokemonEngine.misplacedPoints(points,pokemon.statPoints,effects.restricted);
 const missing=[...uses,...edges,...abilities.entries,...moves.entries].filter(entry=>entry.outOfRules).map(entry=>entry.element?.name||entry.name),tooEarly=moves.entries.filter(({group,feature})=>group==='later'&&!feature),vitamins=Object.values(pokemon.vitamins).reduce((sum,count)=>sum+count,0);
 return [
  outOfRules&&(species?`${name} isn't in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}). Its entry comes from another version.`:`${name} isn't in any rules version of this site: its Base Stats are unknown.`),
  species&&!pokemon.nature&&'Choose a Nature with EDIT.',
  used>points?`${used-points} Stat point(s) over budget.`:used<points&&`${points-used} Stat point(s) to spend.`,
  ...pokemonEngine.relationProblems(stats,effects.freed,applied.inflated).map(({higher,lower})=>`Base Relations: ${higher} must stay higher than ${lower} (Core p. 198).`),
  misplaced>0&&`${misplaced} Stat point(s) too many outside ${effects.restricted.stats.join(', ')}: those of Mixed Sweeper only go there (Core p. 204).`,
  background&&`Skill Background: ${background} (Core p. 201).`,
  tutor.left<0&&`${-tutor.left} Tutor Point(s) over budget.`,
  ...pokeEdgeProblems(view,learning),
  ...featureUseProblems(view),
  ...catalogFor('items').filter(item=>item.tutorPoints&&pokemon.vitamins[item.id]>1).map(item=>`${item.name}: use only one per Pokémon (Core p. ${item.sourcePage}).`),
  vitamins>pokemonEngine.VITAMIN_LIMIT+applied.vitaminLimit&&`${vitamins} Vitamins used. Only ${pokemonEngine.VITAMIN_LIMIT+applied.vitaminLimit} have an effect (Core p. 299).`,
  species&&abilities.open.length>0&&`${abilities.open.length} ${abilities.open.length>1?'Abilities':'Ability'} to choose at Level ${level}.`,
  ...abilities.entries.filter(({fits})=>!fits).map(entry=>`${abilityName(entry)} has no free Ability slot at Level ${level}: the first is Basic, the one of Level 20 can be Advanced, and the one of Level 40 can be High (Core p. 200). It must come from a Feature or another effect.`),
  moves.count>moves.limit&&`${moves.count} Moves known: the limit is ${moves.limit}, unless an Ability or a Feature raises it (Core p. 200).`,
  moves.taught>moves.taughtLimit&&`${moves.taught} Moves from TMs and Tutors: the limit is ${moves.taughtLimit}, unless a Feature raises it (Core p. 200).`,
  ...moves.entries.filter(({group,feature})=>group==='egg'&&!feature).map(({id,element,name:moveName})=>pokemon.inheritance.some(move=>move.id===id)?`${element?.name||moveName}: ${inherited.limit?`only ${inherited.limit} Inheritance Move(s) at Level ${level}, one`:'Inheritance Moves are learned one'} at Level ${pokemon.firstInheritance} and every 10 Levels (Core p. 213).`:`${element?.name||moveName} is an Egg Move: it must be in its Inheritance Move List, in EDIT, or come from a Feature or another effect (Core p. 213).`),
  ...tooEarly.map(({element,at})=>`${element.name} is learned at Level ${at}: it must come from another effect.`),
  missing.length>0&&`Not in the rules of this Trainer (${rulesVersionName(state.rulesVersion)}): ${missing.join(', ')}.`
 ].filter(Boolean);
}
function abilityName({element,name,choice}){return (element?.name||name)+(choice?` (${choice})`:'');}
// The name of an Ability or a Move, with its rules when this Trainer has them.
function learnedLink(kind,entry){return entry.outOfRules?esc(abilityName(entry)):elementLink(kind,entry.element.id,entry.choice?`(${entry.choice})`:'');}
function forgetButton(kind,entry){const name=abilityName(entry);return `<button type="button" class="pokemon-forget" data-forget="${kind}" data-learn-id="${esc(entry.id)}" data-learn-name="${esc(entry.name)}" data-learn-choice="${esc(entry.choice||'')}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button>`;}
function pokemonMovesMarkup(view,{moves,sources}){
 const cards=moves.entries.map(entry=>{
  const {element}=entry;
  return `<article class="pokemon-move-card ${typeClass(element?.type)}">${typeIcon(element?.type)}<div><p><strong>${learnedLink('move',entry)}</strong> ${esc([element?.type,element?.damageClass,element?.frequency].filter(Boolean).join(' · '))}</p><small>${esc(element?pokemonMoveLine(element,view):'')}</small><small class="pokemon-move-origin">${esc(moveOrigin(entry,view))}</small></div>${entry.ability?'':forgetButton('move',entry)}</article>`;
 });
 const free=moves.limit-moves.count,slot=index=>`<button type="button" class="pokemon-learn-slot" data-learn="move" data-focus-key="learn-move-${index}"><span aria-hidden="true">＋</span> EMPTY MOVE SLOT</button>`;
 const latest=!pokemonEngine.latestMoves(sources,1).length||moves.entries.length?'':'<button type="button" class="pokemon-action pokemon-learn-latest" data-learn-latest>＋ ADD THE LAST MOVES LEARNED BY LEVEL</button>';
 cards.push(...moves.created.map(({choice,element})=>`<article class="pokemon-move-card"><div><p><strong>${esc(choice)}</strong></p><small class="pokemon-move-origin">By ${esc(element.name)}</small></div></article>`));
 return latest+cards.join('')+Array.from({length:Math.max(0,free)},(_,index)=>slot(index)).join('');
}
function pokemonAbilitiesMarkup(view,{abilities}){
 const tier={basic:'Basic',advanced:'Advanced',high:'High'},opened={basic:'Basic',advanced:'Basic or Advanced',high:'Basic, Advanced or High'};
 return abilities.entries.map(entry=>`<article class="pokemon-ability-card"><p><strong>${learnedLink('ability',entry)}</strong> ${esc([tier[entry.tier]||(entry.source?`By ${entry.source}`:'Other source'),entry.element?.activation].filter(Boolean).join(' · '))}</p><small>${esc(entry.element?.effect||'')}</small>${entry.source?'':forgetButton('ability',entry)}</article>`).join('')
  +abilities.open.map((slot,index)=>`<button type="button" class="pokemon-learn-slot" data-learn="ability" data-focus-key="learn-ability-${index}"><span aria-hidden="true">＋</span> CHOOSE AN ABILITY <small>${opened[slot]}</small></button>`).join('');
}
// The Special Capabilities of the species, then those that its Abilities, Moves and Poké Edges add for good, and its Skills.
function pokemonSkillsMarkup({pokemon},{capabilities,skills}){
 const links=[...capabilities.special.map(specialCapabilityLink),...[...capabilities.added].map(([id,names])=>elementLink('capability',id,`(${names.join(', ')})`))],mark=change=>change?`<i class="nature-mark ${change>0?'is-up':'is-down'}" role="img" aria-label="${change>0?'Raised':'Lowered'}">${change>0?'▲':'▼'}</i>`:'';
 return `${links.length?`<p><span>CAPABILITIES</span> ${links.join(' · ')}</p>`:''}${pokemon.background.name?`<p><span>SKILL BACKGROUND</span> ${esc(pokemon.background.name)}</p>`:''}${skills.length?`<div class="pokemon-skill-list">${skills.map(({name,roll,change})=>`<div><span>${esc(name)}${mark(change)}</span><b>${esc(roll)}</b></div>`).join('')}</div>`:''}`;
}
function selectPokemonStorageBox(index){
 if(!Number.isInteger(index)||index<0||index>=pokemonStorageBoxCount())return false;
 selectedStorageBoxIndex=index;renderPokemonStorage();return true;
}

// The form that creates a Pokémon, or changes the one whose id it holds.
let editedPokemonId=null;
const pokemonDialog=$('pokemonDialog');
const pokemonForm=$('pokemonForm');
// A species is found by the name of its entry, or by the one its forms share.
function findSpecies(name){const list=catalogFor('species');return list.find(entry=>sameName(entry.name,name))||list.find(entry=>sameName(entry.species,name));}
// The species of the form. One that only another rules version has keeps its name in the field.
function editedSpecies(){const kept=pokemonById(editedPokemonId),name=pokemonForm.elements.species.value;return findSpecies(name)||(kept&&sameName(name,kept.speciesName)?pokemonView(kept).species:undefined);}
function openPokemonForm(pokemon,speciesName=''){
 editedPokemonId=pokemon?.id??null;pokemonForm.reset();
 const fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart,experience=pokemon?.experience??0;
 $('pokemonDialogTitle').textContent=pokemon?`Edit ${pokemon.nickname||pokemonView(pokemon).name}`:'New Pokémon';
 fields.nature.innerHTML=`<option value="">Choose a Nature…</option>${catalogFor('natures').map(nature=>`<option value="${esc(nature.id)}">${esc(natureLabel(nature))}</option>`).join('')}`;
 $('pokemonVitamins').innerHTML=catalogFor('items').filter(item=>item.baseStat||item.tutorPoints).map(item=>`<label class="equipment-editor-field"><span>${esc(item.name)} · ${item.baseStat?esc(STAT_LABELS[item.baseStat]):`${item.tutorPoints} TP`}</span><input type="number" inputmode="numeric" min="0" max="99" data-vitamin="${esc(item.id)}" value="${Number(pokemon?.vitamins[item.id])||0}"></label>`).join('');
 Object.entries({species:pokemon?pokemonView(pokemon).name:speciesName,nickname:pokemon?.nickname??'',level:pokemonEngine.levelFor(chart,experience),experience,nature:pokemon?.nature??'',loyalty:pokemon?.loyalty??pokemonEngine.LOYALTY.start,heldItem:pokemon?.heldItem??'',image:pokemon?.image??'',notes:pokemon?.notes??''}).forEach(([name,value])=>{fields[name].value=value;});
 fillPokemonSkills(pokemon);fillInheritance(pokemon);fields.shiny.checked=Boolean(pokemon?.shiny);renderPokemonGenders(pokemon?.gender);fields.species.setCustomValidity('');
 pokemonDialog.showModal();(pokemon||speciesName?fields.nickname:fields.species).focus();
}
// Skill Background, and the Skills the Game Master assigns (Core p. 201).
function fillPokemonSkills(pokemon){
 const names=SKILLS.map(([name])=>name),background=pokemon?.background,printed=pokemon&&pokemonView(pokemon).species?.skills||{};
 const select=(kind,index)=>`<select name="${kind}" aria-label="Skill ${kind} ${index+1}"><option value="">—</option>${names.map(name=>`<option ${background?.[kind][index]===name?'selected':''}>${name}</option>`).join('')}</select>`;
 pokemonForm.elements.backgroundName.value=background?.name||'';
 $('pokemonBackground').innerHTML=[['raised','RAISED BY ONE RANK'],['lowered','LOWERED BY ONE RANK']].map(([kind,label])=>`<div class="equipment-editor-field"><span>${label}</span>${[0,1,2].map(index=>select(kind,index)).join('')}</div>`).join('');
 $('pokemonAssignedSkills').innerHTML=names.filter(name=>!['Athletics','Acrobatics','Combat','Stealth','Perception','Focus'].includes(name)).map(name=>`<label class="equipment-editor-field"><span>${name}</span><input type="text" data-assigned-skill="${name}" maxlength="6" pattern="[1-6]d6([+\\-]\\d+)?" title="A roll such as 3d6+2" placeholder="${esc(printed[name]||'—')}" value="${esc(pokemon?.skills[name]||'')}"></label>`).join('');
 $('pokemonAssigned').open=Boolean(pokemon&&Object.keys(pokemon.skills).length);
}
// The Inheritance Move List of a Pokémon (Core p. 213). Each Move is ticked, and one is added from the lists of the species.
function inheritanceChip({id,name}){return `<label class="inheritance-move"><input type="checkbox" name="inheritance" value="${esc(id)}" data-move-name="${esc(name)}" checked> ${esc(name)}</label>`;}
function inheritanceMarkup(species,moves){
 const family=lineage(species),named=ids=>[...new Set(ids)].map(id=>listElement('move',{id})).sort((a,b)=>a.name.localeCompare(b.name));
 const groups=[['Egg Moves','eggMoves'],['TM Moves','tmMoves'],['TM/Tutor Moves','tmTutorMoves'],['Tutor Moves','tutorMoves']].map(([label,list])=>{const entries=named(family.flatMap(entry=>entry[list]||[]));return entries.length?`<optgroup label="${label}">${entries.map(({id,name})=>`<option value="${esc(id)}">${esc(name)}</option>`).join('')}</optgroup>`:'';}).join('');
 return `<div class="inheritance-moves" data-inheritance-list>${moves.map(inheritanceChip).join('')}</div><label class="equipment-editor-field"><span>ADD A MOVE</span><select data-add-inheritance ${groups?'':'disabled'}><option value="">${groups?'Choose…':'Choose a species first'}</option>${groups}</select></label>`;
}
function readInheritance(root){return [...root.querySelectorAll('[name=inheritance]:checked')].map(({value,dataset})=>({id:value,name:dataset.moveName}));}
function addInheritance(select){
 const list=select.closest('label').previousElementSibling,id=select.value,own=[...list.querySelectorAll('input')].find(({value})=>value===id);
 if(own)own.checked=true;else if(id)list.insertAdjacentHTML('beforeend',inheritanceChip(listElement('move',{id})));
 select.value='';
}
// The book that brings the first Inheritance Move forward, in the rules versions that have one.
function earlyInheritance(){return catalogFor('items').find(item=>item.firstInheritance);}
function earlyInheritanceMarkup(level=pokemonEngine.FIRST_INHERITANCE){
 const book=earlyInheritance(),early=level<pokemonEngine.FIRST_INHERITANCE;
 return book||early?`<label class="pokemon-check-field"><input type="checkbox" name="firstInheritance" value="${early?level:book.firstInheritance}" ${early?'checked':''}> First one at Level ${early?level:book.firstInheritance}${book?` <small>${esc(book.name)}</small>`:''}</label>`:'';
}
function fillInheritance(pokemon,moves=pokemon?.inheritance||[]){
 $('pokemonInheritance').innerHTML=inheritanceMarkup(editedSpecies(),moves)+earlyInheritanceMarkup(pokemon?.firstInheritance);
 $('pokemonInheritanceSection').open=moves.length>0;
}
// Only the genders the species can have.
function renderPokemonGenders(chosen=pokemonForm.elements.gender.value){
 const ratio=editedSpecies()?.genderRatio,genders=pokemonEngine.genders(ratio),field=pokemonForm.elements.gender;
 field.innerHTML=`<option value="">${genders.length?'Unknown':esc(ratio)}</option>${genders.map(gender=>`<option ${gender===chosen?'selected':''}>${gender}</option>`).join('')}`;
 field.disabled=!genders.length;
}
pokemonForm.addEventListener('input',event=>{
 const {name,value}=event.target,fields=pokemonForm.elements,chart=window.PTU_CATALOG.experienceChart;
 if(name==='level'&&value)fields.experience.value=pokemonEngine.experienceFor(chart,value);
 if(name==='experience')fields.level.value=pokemonEngine.levelFor(chart,Number(value)||0);
 if(name==='species'){fields.species.setCustomValidity('');renderPokemonGenders();fillInheritance(pokemonById(editedPokemonId),readInheritance(pokemonForm));}
});
pokemonForm.addEventListener('change',({target})=>{if('addInheritance' in target.dataset)addInheritance(target);});
pokemonForm.addEventListener('submit',event=>{
 event.preventDefault();
 const fields=pokemonForm.elements,species=editedSpecies();
 if(!species){fields.species.setCustomValidity('No entry of the Pokédex has this name.');fields.species.reportValidity();return;}
 if(!fields.image.reportValidity())return;
 const assigned=[...pokemonForm.querySelectorAll('[data-assigned-skill]')],wrong=assigned.find(field=>!field.checkValidity()),chosen=name=>[...pokemonForm.querySelectorAll(`[name=${name}]`)].map(field=>field.value).filter(Boolean);
 if(wrong){$('pokemonAssigned').open=true;wrong.reportValidity();return;}
 const values={
  skills:Object.fromEntries(assigned.filter(field=>field.value).map(field=>[field.dataset.assignedSkill,field.value])),background:{name:fields.backgroundName.value.trim(),raised:chosen('raised'),lowered:chosen('lowered')},
  speciesId:species.id,speciesName:species.name,gender:fields.gender.value,shiny:fields.shiny.checked,
  inheritance:readInheritance(pokemonForm),firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:pokemonEngine.FIRST_INHERITANCE,
  ...Object.fromEntries(['nickname','nature','experience','loyalty','heldItem','image','notes'].map(name=>[name,fields[name].value.trim()])),
  vitamins:Object.fromEntries([...pokemonForm.querySelectorAll('[data-vitamin]')].map(field=>[field.dataset.vitamin,field.value]))
 };
 if(editedPokemonId){
  // Vitamins that don't raise a Base Stat aren't in the form.
  const {id,vitamins}=pokemonById(editedPokemonId);updatePokemon(id,{...values,vitamins:{...vitamins,...values.vitamins}});
 }else{setPokemonRoster(pokemonEngine.add(pokemonRoster(),values));selectedPokemonId=state.pokemon.at(-1).id;renderPokemonParty();refreshPrerequisiteViews();save();}
 pokemonDialog.close();
});
pokemonDialog.addEventListener('click',event=>{
 if(event.target===pokemonDialog||event.target.closest('[data-close-pokemon-form]'))pokemonDialog.close();
 if(event.target.closest('[data-roll-nature]'))pokemonForm.elements.nature.value=pokemonEngine.rollNature(catalogFor('natures')).id;
});

// The list of Abilities or Moves to choose from. It stays open, and each choice is saved at once.
let learnKind='move',learnPaid=0;
const learnDialog=$('learnDialog');
const LEARN_TITLES={level:'Learned by Level',inherited:'Inheritance Moves',egg:'Egg Moves',heartScale:'Heart Scale Moves · natural',tm:'TM/HM Moves · taught',tutor:'Tutor Moves · taught',tmTutor:'TM/Tutor Moves · taught',later:'Later Levels',basic:'Basic Abilities',advanced:'Advanced Abilities',high:'High Abilities'};
function openLearnDialog(kind){
 learnKind=kind;learnPaid=pokemonLearning(pokemonView(selectedPokemon())).tutor.tm;
 const [title,placeholder]={move:['MOVES','Name, Type or class…'],ability:['ABILITIES','Name or keyword…'],pokeEdge:['POKÉ EDGES','Name or rules…'],feature:['FEATURES','Name, Class or rules…']}[kind];
 $('learnSearch').value='';$('learnEyebrow').textContent=title;$('learnSearch').placeholder=placeholder;$('learnHint').hidden=['pokeEdge','feature'].includes(kind);
 renderLearnDialog();$('learnList').scrollTop=0;learnDialog.showModal();
}
function renderLearnDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),list=$('learnList'),top=list.scrollTop;
 $('learnTitle').textContent=pokemon.nickname||view.name;
 $('learnCount').textContent=learnKind==='move'?`${learning.moves.count} / ${learning.moves.limit} Moves, ${learning.moves.taught} / ${learning.moves.taughtLimit} from TMs and Tutors`:['pokeEdge','feature'].includes(learnKind)?`${learning.tutor.left} of ${learning.tutor.total} Tutor Points left`:`${view.abilities.length} known, ${learning.abilities.open.length} to choose at Level ${view.level}`;
 const search=$('learnSearch').value;
 list.innerHTML=learnKind==='pokeEdge'?edgeListMarkup(view,learning,search):learnKind==='feature'?featureListMarkup(view,learning,search):learnListMarkup(learnKind,view,learning,search);list.scrollTop=top;
}
function sameLearned(kind){return kind==='move'?(a,b)=>a.id===b.id:pokemonEngine.sameAbility;}
// One Ability or Move to choose, with the button that adds or removes it.
function learnRowMarkup(kind,entry,view,known){
 const {element,id,note}=entry,isMove=kind==='move',same=sameLearned(kind),own=known.find(other=>same(other,entry)),name=element?.name||entry.name;
 const detail=isMove?[element?.type,element?.damageClass,element?.frequency]:[element?.activation,note],line=isMove?element&&pokemonMoveLine(element,view):element?.effect;
 return `<li class="learn-row ${isMove?typeClass(element?.type):''} ${own?'is-known':''}">${isMove?typeIcon(element?.type):''}<div><p><strong>${learnedLink(kind,entry)}</strong> ${esc([entry.group==='level'||entry.group==='later'||entry.species&&entry.species!==view.species?.name?moveOrigin(entry,view):'',...detail].filter(Boolean).join(' · '))}</p><small>${esc(line||'')}</small></div>${own?.ability||own?.source?`<span class="learn-fixed">BY ${esc(own.ability||own.source)}</span>`:`<button type="button" class="pokemon-action ${own?'is-primary':''}" data-learn-toggle data-learn-id="${esc(id)}" data-learn-name="${esc(name)}" data-learn-choice="${esc(entry.choice||'')}" data-focus-key="learn-${esc(id+(entry.choice||''))}" aria-pressed="${Boolean(own)}" aria-label="${esc(abilityName({...entry,name}))}">${own?'✓ KNOWN':'＋ LEARN'}</button>`}</li>`;
}
// What is known from another source comes first. The rest of the catalogue only answers a search.
function learnListMarkup(kind,view,{sources,options,moves,abilities,inherited},search=''){
 const isMove=kind==='move',known=isMove?moves.entries:abilities.entries,same=sameLearned(kind),query=search.trim().toLowerCase();
 const matches=({element})=>!query||[element?.name,element?.type,element?.damageClass,...(element?.keywords||[])].some(value=>String(value||'').toLowerCase().includes(query));
 const offered=learnedElements(kind,isMove?[...sources].map(([id,source])=>({id,...source})):options.map(option=>({...option,group:option.tier})));
 const others=known.filter(entry=>!offered.some(option=>same(option,entry))),rest=query.length>1?catalogFor(isMove?'moves':'abilities').map(element=>({id:element.id,element})).filter(entry=>!offered.some(({id})=>id===entry.id)&&!others.some(({id})=>id===entry.id)):[];
 const row=entry=>learnRowMarkup(kind,entry,view,known);
 const section=(title,entries,note='')=>{const shown=entries.filter(matches);return shown.length?`<h3>${esc(title)} <small>${esc([shown.length,note].filter(Boolean).join(' · '))}</small></h3><ul>${shown.map(row).join('')}</ul>`:'';};
 const groups=isMove?pokemonEngine.MOVE_GROUPS:Object.keys(pokemonEngine.ABILITY_TIERS),opens=group=>group==='inherited'?`${inherited.count} / ${inherited.limit} at Level ${view.level}`:group==='egg'?'only through its Inheritance Move List or a Feature':!isMove&&view.level<pokemonEngine.ABILITY_TIERS[group]?`from Level ${pokemonEngine.ABILITY_TIERS[group]}`:'';
 const ofGroup=group=>{const entries=offered.filter(entry=>entry.group===group);return group==='level'||group==='later'?entries.sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0)):entries;};
 return section('From another source',others)+groups.map(group=>section(LEARN_TITLES[group],ofGroup(group),opens(group))).join('')+section(isMove?'Other Moves of the rules':'Other Abilities of the rules',rest,'not in the lists of this species')||'<p class="pokemon-panel-empty">Nothing has this name.</p>';
}
// Prerequisites of a Poké Edge for this Pokémon, up to a Rank.
function pokeEdgeStatus(element,rank,view,{capabilities,moves}){
 const {pokemon,level,abilities,edges}=view,specials=new Set([...capabilities.special.map(link=>link.capability||link),...capabilities.added.keys()]);
 return window.PTUPrerequisiteEngine.evaluate({all:prerequisiteConditions(element,rank)},{pokemon:{
  level,statPoints:stat=>pokemon.statPoints[stat]||0,edgeName:id=>listElement('pokeEdge',{id})?.name,hasEdge:id=>edges.some(edge=>edge.id===id&&!edge.outOfRules),
  hasCapability:name=>{const element=listElement('capability',{name});return specials.has(element?.id)||capabilities.figures[element?.id]!==undefined;},
  hasAbilityKeyword:keyword=>abilities.some(({element,outOfRules})=>!outOfRules&&(element.keywords?.includes(keyword)||(keyword==='Connection'&&element.connection))),
  trainerHas:trainerHasCapability
 }});
}
// What can be chosen with a Poké Edge: [{value, label}].
function pokeEdgeOptions({choice},view,{moves,capabilities,skills}){
 const {species,abilities,level}=view,specials=new Set([...capabilities.special.map(link=>link.capability||link),...capabilities.added.keys()]),named=id=>({value:id,label:listElement('capability',{id}).name});
 switch(choice?.of){
  case 'skill':return skills.map(({name})=>({value:name,label:name}));
  case 'stat':return choice.options.map(value=>({value,label:value}));
  case 'connection':return abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection).map(({element})=>({value:element.id,label:`${element.name} (${element.connection})`}));
  case 'move':return moves.entries.filter(({element,outOfRules})=>!outOfRules&&element.ac>=choice.minAc).map(({element})=>({value:element.id,label:`${element.name} (AC ${element.ac})`}));
  case 'capability':return (choice.options||Object.keys(species?.capabilities?capabilities.figures:{}).filter(id=>listElement('capability',{id}).group===choice.group)).filter(id=>!choice.owned||specials.has(id)).map(named);
  case 'evolutionMove':return finalEvolutions(species).flatMap(final=>Object.entries(final.levelUpMoves||{}).filter(([at])=>Number(at)<=level).flatMap(([at,ids])=>ids.map(id=>({value:`${final.id}|${id}`,label:`${listElement('move',{id}).name} (${final.name}, Level ${at})`}))));
  default:return [];
 }
}
function finalEvolutions(species){return nextEvolutions(species).filter(({variant})=>!variant).flatMap(({species:next})=>{const further=finalEvolutions(next);return further.length?further:[next];});}
function pokeEdgeChoice({element,choice,species}){return element?.choice?.of==='evolutionMove'&&choice?`${species}|${choice}`:choice;}
// What doesn't follow the rules in the Poké Edges of a Pokémon.
function pokeEdgeProblems(view,learning){
 const {species,edges}=view,ruled=edges.filter(({outOfRules})=>!outOfRules),lessons=new Set(view.effects.lessons.map(lesson=>lesson.species)),total=STAT_NAMES.reduce((sum,stat)=>sum+(species?.baseStats[stat]||0),0);
 return [
  ...ruled.flatMap((edge,index)=>{
   const {element}=edge,{name,choice,repeatable,maxTimes=1}=element,status=edge.granted?null:pokeEdgeStatus(element,edge.rank,view,learning),value=pokeEdgeChoice(edge),earlier=ruled.slice(0,index).filter(({id})=>id===edge.id);
   return [
    status?.invalid&&`${name}: ${status.reason}. It is removed and its Tutor Points refunded (Core p. 204).`,
    choice&&!value&&`${name}: choose its ${choice.label}.`,
    choice&&value&&!pokeEdgeOptions(element,view,learning).some(option=>option.value===value)&&`${name}: its ${choice.label} no longer qualifies.`,
    value&&earlier.some(other=>pokeEdgeChoice(other)===value)&&`${name}: choose a different ${choice.label} each time.`,
    !repeatable&&earlier.length===maxTimes&&`${name} can be taken ${maxTimes===1?'once':`${maxTimes} times`}.`,
    element.applies?.baseStatTotal<=total&&`${name}: its species has a Base Stat Total of ${total}. It is removed and its Tutor Points refunded (Core p. 204).`
   ];
  }),
  lessons.size>1&&'Underdog’s Lessons must use the same Final Evolution each time (Core p. 205).',
  ...learning.skills.filter(({over})=>over).map(({name})=>`Skill Improvement in ${name} goes beyond Rank 6: it is refunded (Core p. 204).`)
 ].filter(Boolean);
}
// A Poké Edge of the Pokémon, with its choice.
function pokeEdgeCardMarkup(edge,index,view,learning){
 const {element,outOfRules,rank,granted}=edge,name=element?.name||edge.name,options=outOfRules?[]:pokeEdgeOptions(element,view,learning),value=pokeEdgeChoice(edge),known=options.some(option=>option.value===value),status=outOfRules||granted?null:pokeEdgeStatus(element,rank,view,learning);
 const cost=element?element.tutorPoints*rank:0,select=!outOfRules&&element.choice?`<select data-edge-choice="${index}" data-focus-key="edge-choice-${index}" aria-label="${esc(`${element.choice.label} of ${name}`)}"><option value="">Choose a ${esc(element.choice.label)}…</option>${value&&!known?`<option value="${esc(value)}" selected>${esc(value.split('|').at(-1))}: no longer qualifies</option>`:''}${options.map(option=>`<option value="${esc(option.value)}" ${option.value===value?'selected':''}>${esc(option.label)}</option>`).join('')}</select>`:'';
 return `<article class="pokemon-ability-card poke-edge-card"><p><strong>${outOfRules?esc(name):elementLink('pokeEdge',element.id)}</strong> ${esc([element?.tags&&`Rank ${rank}`,granted?'Free':`${cost} TP`,outOfRules&&'Not in these rules'].filter(Boolean).join(' · '))}</p>${select}<small>${esc(element?.effect||'')}</small>${status&&!status.ok?`<small class="${status.invalid?'is-unmet':'is-review'}">${esc(status.invalid?status.reason:`To check: ${status.review.join('; ')}`)}</small>`:''}<label class="pokemon-check-field"><input type="checkbox" data-edge-granted="${index}" data-focus-key="edge-granted-${index}" ${granted?'checked':''}> <small>Given by a Feature: free, without prerequisites</small></label><button type="button" class="pokemon-forget" data-edge-remove="${index}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button></article>`;
}
function pokeEdgesMarkup(view,learning){
 const {tutor}=learning,counter=(key,label,value,min)=>`<span class="tutor-counter">${label} <strong>${value}</strong><span class="counter-steps"><button type="button" data-tutor-step="${key}" data-delta="-1" data-focus-key="${key}-1" aria-label="Lower ${label}" ${value<=min?'disabled':''}>−</button><button type="button" data-tutor-step="${key}" data-delta="1" data-focus-key="${key}1" aria-label="Raise ${label}">＋</button></span></span>`;
 const tmKnown=tmMovesKnown(learning.moves.entries);
 return `<div class="tutor-ledger"><span>Poké Edges <strong>${tutor.edges}</strong></span><span>Features <strong>${tutor.features}</strong></span>${counter('tmPoints','TM Moves',tutor.tm,tmKnown)}${counter('otherPoints','Other',tutor.other,-99)}</div>${view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('')}${learning.automaticEdges.map(({element,source})=>`<article class="pokemon-ability-card"><p><strong>${elementLink('pokeEdge',element.id)}</strong> ${esc(`By ${source}`)}</p><small>${esc(element.effect)}</small></article>`).join('')}<button type="button" class="pokemon-learn-slot" data-learn="pokeEdge" data-focus-key="learn-edge-slot"><span aria-hidden="true">＋</span> TAKE A POKÉ EDGE</button>`;
}
function edgeListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase(),shown=catalogFor('pokeEdges').filter(edge=>!query||`${edge.name} ${edge.effect} ${edge.prerequisites}`.toLowerCase().includes(query));
 const taken=view.edges.map((edge,index)=>pokeEdgeCardMarkup(edge,index,view,learning)).join('');
 const row=edge=>{
  const own=view.edges.filter(({id})=>id===edge.id),ranks=Number(/\d+/.exec(edge.tags?.find(tag=>tag.startsWith('Ranked'))||'')?.[0])||1,rank=ranks>1?(own[0]?.rank||0)+1:1,full=ranks>1?rank>ranks:!edge.repeatable&&own.length>=(edge.maxTimes||1),status=pokeEdgeStatus(edge,Math.min(rank,ranks),view,learning);
  return `<li class="learn-row ${own.length?'is-known':''}"><div><p><strong>${elementLink('pokeEdge',edge.id)}</strong> ${edge.tutorPoints} TP${ranks>1?` · ${ranks} Ranks`:edge.repeatable?' · several times':edge.maxTimes?` · up to ${edge.maxTimes} times`:''}</p>${edge.prerequisites==='None'?'':`<small class="${status.ok?'is-met':status.invalid?'is-unmet':'is-review'}">${status.ok?`✓ ${esc(ranks>1?`Prerequisites of Rank ${Math.min(rank,ranks)}`:edge.prerequisites)}`:status.invalid?`✗ ${esc(status.missing.join('; '))}`:`To check: ${esc(status.review.join('; '))}`}</small>`}<small>${esc(edge.effect)}</small></div>${full?'<span class="learn-fixed">TAKEN</span>':`<button type="button" class="pokemon-action" data-edge-take="${esc(edge.id)}" data-focus-key="take-${esc(edge.id)}" aria-label="Take ${esc(edge.name)}">＋ ${ranks>1&&rank>1?`RANK ${rank}`:'TAKE'}</button>`}</li>`;
 };
 return (taken?`<h3>Taken <small>${view.edges.length}</small></h3><div class="poke-edge-taken">${taken}</div>`:'')+(window.PTU_CATALOG.pokeEdgeRules.categories.map(({name})=>{const list=shown.filter(edge=>edge.category===name);return list.length?`<h3>${esc(name)} <small>${list.length}</small></h3><ul>${list.map(row).join('')}</ul>`:'';}).join('')||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// Buttons and fields of the Poké Edges, in the tab and in the list. Each returns whether it was one of them.
function clickPokeEdge({dataset},pokemon){
 const edges=pokemon?.pokeEdges;
 if(dataset.edgeTake){
  const edge=listElement('pokeEdge',{id:dataset.edgeTake}),own=edges.find(({id})=>id===edge.id);
  updatePokemon(pokemon.id,{pokeEdges:edge.tags&&own?edges.map(entry=>entry===own?{...entry,rank:entry.rank+1}:entry):[...edges,{id:edge.id,name:edge.name}]});
 }else if(dataset.edgeRemove)updatePokemon(pokemon.id,{pokeEdges:edges.filter((_,index)=>index!==Number(dataset.edgeRemove))});
 else if(dataset.tutorStep){const key=dataset.tutorStep,{tutor}=pokemonLearning(pokemonView(pokemon));updatePokemon(pokemon.id,{[key]:(key==='tmPoints'?tutor.tm:tutor.other)+Number(dataset.delta)});}
 else return false;
 return true;
}
// The Move taught by a Poké Edge joins those the Pokémon knows.
function changePokeEdge({dataset,value,checked}){
 const pokemon=selectedPokemon(),index=Number(dataset.edgeChoice??dataset.edgeGranted);if(dataset.edgeChoice===undefined&&dataset.edgeGranted===undefined)return false;
 const parts=value.split('|'),change=dataset.edgeChoice===undefined?{granted:checked}:{choice:parts.at(-1),species:parts.length>1?parts[0]:''},move=change.species&&listElement('move',{id:change.choice});
 updatePokemon(pokemon.id,{pokeEdges:pokemon.pokeEdges.map((entry,place)=>place===index?{...entry,...change}:entry),...(move&&{moves:[...pokemon.moves,{id:move.id,name:move.name}]})});
 return true;
}
// What can be chosen when a Feature is used on a Pokémon: [{value, label}].
function featureUseOptions({element,chosen},view,{sources,moves}){
 const {choice}=element.onPokemon,nameOf=id=>listElement('move',{id}).name;
 switch(choice?.of){
  case 'grant':return pokemonGrants(element,chosen).flatMap(grant=>{
   if(grant.move)return [{value:grant.move,label:nameOf(grant.move)}];
   const {name}=listElement('ability',{id:grant.ability}),classOptions=catalogFor('classes').find(({id})=>id===element.classId)?.choice?.options.map(option=>option.name);
   const details=grant.detail==='chosen'?(chosen.length?chosen:classOptions):grant.detail?[grant.detail]:[];
   return details.length?details.map(detail=>({value:`${grant.ability}|${detail}`,label:`${name} (${detail})`})):[{value:grant.ability,label:name}];
  });
  case 'learn':{
   const ahead=choice.aheadByChosenSkills?view.level+chosen.reduce((sum,name)=>sum+rank(name),0):0;
   const listed=source=>moveGroups(source).find(group=>choice.from?.includes(group)),shownAs=(source,group=listed(source))=>group&&!['level','later'].includes(group)?{...source,group}:source;
   return [...sources].filter(([id,source])=>(!choice.options||choice.options.includes(id))&&(!choice.from||listed(source)||(source.group==='later'&&Number(source.at)<=ahead))).map(([id,source])=>({value:id,label:`${nameOf(id)} (${moveOrigin(shownAs(source),view)})`})).concat(choice.from?[]:choice.options.filter(id=>!sources.has(id)).map(id=>({value:id,label:nameOf(id)}))).sort((a,b)=>a.label.localeCompare(b.label));
  }
  case 'known':return moves.entries.filter(({element:move,outOfRules,ability})=>!outOfRules&&!ability&&(!choice.type||move.type===choice.type)&&(!choice.damageClass||move.damageClass===choice.damageClass)).map(({element:move})=>({value:move.id,label:move.name}));
  case 'baseStats':return pokemonEngine.spreadOptions(choice.spreads);
  case 'type':{
   const own=view.species?.types||[],types=connectionTypes();
   return types.flatMap(type=>[...(own.length<2&&!own.includes(type)?[{value:type,label:`${type} added`}]:[]),...own.filter(other=>other!==type).map(other=>({value:`${type}|${other}`,label:`${type} instead of ${other}`}))]);
  }
  default:return [];
 }
}
// The Type of Elemental Connection on the sheet, or every Type until it is chosen.
function connectionTypes(){const edge=state.edges.find(entry=>sameName(entry.name,'Elemental Connection')),type=edge?.type||edge?.choice;return type?[type]:[...new Set(catalogFor('moves').map(move=>move.type))].sort();}
// Names of the modifications listed by the Feature, such as those of Signature Technique (Core p. 76).
function modificationOptions(element){return (element.details||[]).flatMap(({title,items=[]})=>items.map(({name})=>({value:name,label:`${name} (${title})`})));}
function featureUseProblems({useResults:used}){
 return used.flatMap(({element,choice,choice2,forgotten},index)=>{
  const {name,onPokemon:rules}=element,same=used.filter(use=>use.element.id===element.id),nth=used.slice(0,index).filter(use=>use.element.id===element.id).length;
  return [
   rules.choice&&!choice&&`${name}: choose its ${rules.choice.label}.`,
   rules.modification&&!choice2&&!forgotten&&`${name}: choose its modification.`,
   rules.times&&nth===rules.times&&`${name} can be used ${rules.times===1?'once':`${rules.times} times`} on a Pokémon.`,
   rules.onlyOne&&nth===1&&same.filter(use=>use.active).length>1&&`${name}: only one at a time. The earlier Move must be forgotten.`
  ];
 }).filter(Boolean);
}
// A field to choose one of these options, with the chosen one even when it is no longer offered.
function useSelect(key,index,label,options,value,kept){
 return `<select data-${key}="${index}" data-focus-key="${key}-${index}" aria-label="${esc(label)}"><option value="">Choose: ${esc(label)}…</option>${value&&!options.some(option=>option.value===value)?`<option value="${esc(value)}" selected>${esc(kept)}</option>`:''}${options.map(option=>`<option value="${esc(option.value)}" ${option.value===value?'selected':''}>${esc(option.label)}</option>`).join('')}</select>`;
}
function tutorCost(rules){return rules.givesTutorPoints?`+${rules.givesTutorPoints} TP`:rules.tutorPoints?`${rules.tutorPoints} TP`:'Free';}
function featureUseMarkup(use,index,view,learning){
 const {element,outOfRules,choice,choice2}=use,name=element?.name||use.name,rules=outOfRules?{}:element.onPokemon,asked=rules.choice,result=outOfRules?null:view.useResults[view.uses.slice(0,index).filter(other=>!other.outOfRules).length];
 const field=!asked?'':asked.of==='text'?`<input type="text" maxlength="60" data-use-choice="${index}" data-focus-key="use-choice-${index}" aria-label="${esc(`${asked.label} of ${name}`)}" placeholder="${esc(asked.label)}" value="${esc(choice)}">`:useSelect('use-choice',index,asked.label,featureUseOptions(use,view,learning),choice,listElement('move',{id:choice})?.name||choice.replace('|',' · '));
 const note=!result||result.active?'':result.forgotten?'Forgotten: no effect any more.':'Replaced by a later use.';
 return `<article class="pokemon-ability-card poke-edge-card"><p><strong>${outOfRules?esc(name):`<button type="button" class="feature-rules-link" data-feature-rules="${esc(element.id)}">${esc(name)}</button>`}</strong> ${esc(outOfRules?'Not in these rules':result.gives?`+${result.gives} TP`:result.cost?`${result.cost} TP`:'Free')}</p>${field}${rules.modification?useSelect('use-detail',index,'modification',modificationOptions(element),choice2,choice2):''}<small>${esc(element?.effect||'')}</small>${note?`<small class="is-review">${note}</small>`:''}<button type="button" class="pokemon-forget" data-use-remove="${index}" aria-label="Remove ${esc(name)}" title="Remove ${esc(name)}">×</button></article>`;
}
function featureUsesMarkup(view,learning){
 const always=view.constant.map(({element})=>`<button type="button" class="feature-rules-link" data-feature-rules="${esc(element.id)}">${esc(element.name)}</button>`).join(' · ');
 return `${always?`<div class="tutor-ledger"><span>Always applied: ${always}</span></div>`:''}${view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('')}<button type="button" class="pokemon-learn-slot" data-learn="feature" data-focus-key="learn-feature-slot"><span aria-hidden="true">＋</span> USE A FEATURE</button>`;
}
// The Features to use on a Pokémon: those of the Trainer, then the others, that another Trainer may use.
function featureListMarkup(view,learning,search=''){
 const query=search.trim().toLowerCase(),owned=ownedFeatureIds(),usable=[...catalogFor('features'),...catalogFor('grantedFeatures')].filter(item=>item.onPokemon&&!item.onPokemon.always&&(!query||`${item.name} ${item.className||''} ${item.effect}`.toLowerCase().includes(query))).sort((a,b)=>a.name.localeCompare(b.name));
 const row=item=>{
  const times=view.uses.filter(({id})=>id===item.id).length,{times:limit}=item.onPokemon;
  return `<li class="learn-row ${times?'is-known':''}"><div><p><strong><button type="button" class="feature-rules-link" data-feature-rules="${esc(item.id)}">${esc(item.name)}</button></strong> ${esc([tutorCost(item.onPokemon),item.className,limit&&(limit===1?'once':`up to ${limit} times`),item.target].filter(Boolean).join(' · '))}</p><small>${esc(item.effect)}</small></div>${limit&&times>=limit?'<span class="learn-fixed">USED</span>':`<button type="button" class="pokemon-action" data-use-feature="${esc(item.id)}" data-focus-key="use-${esc(item.id)}" aria-label="Use ${esc(item.name)}">＋ USE</button>`}</li>`;
 };
 const section=(title,list)=>list.length?`<h3>${title} <small>${list.length}</small></h3><ul>${list.map(row).join('')}</ul>`:'',used=view.uses.map((use,index)=>featureUseMarkup(use,index,view,learning)).join('');
 return (used?`<h3>Used <small>${view.uses.length}</small></h3><div class="poke-edge-taken">${used}</div>`:'')+(section('Your Features',usable.filter(({id})=>owned.has(id)))+section('Features of other Trainers',usable.filter(({id})=>!owned.has(id)))||'<p class="pokemon-panel-empty">Nothing has this name.</p>');
}
// Records the uses of Features. The Move that one teaches is learned with it, and forgotten when the use is removed or changed.
function setFeatureUses(pokemon,features){
 const taught=list=>list.map(use=>taughtMove({...use,element:listFeature(use.id)})).filter(Boolean),before=taught(pokemon.features),after=taught(features);
 const kept=pokemon.moves.filter(({id})=>!before.includes(id)||after.includes(id)),added=after.filter(id=>!before.includes(id)&&!kept.some(move=>move.id===id));
 updatePokemon(pokemon.id,{features,moves:[...kept,...added.map(id=>({id,name:listElement('move',{id}).name}))]});
}
function clickFeatureUse({dataset},pokemon){
 if(dataset.useFeature){
  const element=listFeature(dataset.useFeature),view=pokemonView(pokemon),options=element.onPokemon.choice?featureUseOptions({element,chosen:chosenWith(element)},view,pokemonLearning(view)):[];
  setFeatureUses(pokemon,[...pokemon.features,{id:element.id,name:element.name,choice:options.length===1?options[0].value:'',choice2:''}]);
 }else if(dataset.useRemove)setFeatureUses(pokemon,pokemon.features.filter((_,index)=>index!==Number(dataset.useRemove)));
 else return false;
 return true;
}
function changeFeatureUse({dataset,value}){
 const field=dataset.useChoice!==undefined?'choice':dataset.useDetail!==undefined?'choice2':'';if(!field)return false;
 const pokemon=selectedPokemon(),index=Number(dataset.useChoice??dataset.useDetail);
 setFeatureUses(pokemon,pokemon.features.map((use,place)=>place===index?{...use,[field]:value.trim()}:use));
 return true;
}
function toggleLearned(pokemon,kind,link){
 const field=kind==='move'?'moves':'abilities',same=entry=>(link.id?entry.id===link.id:entry.name===link.name)&&(entry.choice||'')===(link.choice||''),list=pokemon[field];
 updatePokemon(pokemon.id,{[field]:list.some(same)?list.filter(entry=>!same(entry)):[...list,link]});
}
function learnLatestMoves(pokemon){
 const {sources,moves}=pokemonLearning(pokemonView(pokemon)),known=new Set(moves.entries.map(({id})=>id)),fresh=pokemonEngine.latestMoves(sources,Infinity).filter(id=>!known.has(id)).slice(0,Math.max(0,moves.limit-moves.count));
 updatePokemon(pokemon.id,{moves:[...pokemon.moves,...fresh.map(id=>({id,name:listElement('move',{id}).name}))]});
}
$('learnSearch').addEventListener('input',()=>{renderLearnDialog();$('learnList').scrollTop=0;});
learnDialog.addEventListener('click',event=>{
 if(event.target===learnDialog||event.target.closest('[data-close-learn]'))learnDialog.close();
 const button=event.target.closest('button');if(!button)return;
 if('learnToggle' in button.dataset)chooseLearned(button,learnKind,learnDialog,renderLearnDialog);
 else if(clickPokeEdge(button,selectedPokemon())||clickFeatureUse(button,selectedPokemon()))renderLearnDialog();
});
learnDialog.addEventListener('change',event=>{if(changePokeEdge(event.target)||changeFeatureUse(event.target))renderLearnDialog();});
// The button of a row adds or removes it, and keeps the focus once its list is drawn again.
function chooseLearned(button,kind,dialog,refresh){
 const {learnId:id,learnName:name,learnChoice:choice,focusKey}=button.dataset;
 toggleLearned(selectedPokemon(),kind,{id,name,choice});refresh();
 (dialog.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)||dialog.querySelector('button')).focus({preventScroll:true});
}

// Experience and evolution of the selected Pokémon. `from` is its Level before the Experience just gained, and `evolution` the index of
// the evolution being prepared, or null.
const growthDialog=$('growthDialog');
const growth={from:1,evolution:null};
function openGrowthDialog(from=pokemonView(selectedPokemon()).level){Object.assign(growth,{from,evolution:null});renderGrowthDialog();growthDialog.showModal();}
function renderGrowthDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),evolution=nextEvolutions(view.species)[growth.evolution];
 $('growthTitle').textContent=evolution?`${view.name} → ${evolution.species.name}`:pokemon.nickname||view.name;
 $('growthContent').innerHTML=evolution?evolutionMarkup(view,learning,evolution):growthMarkup(view,learning,growth.from);
}
// Level gained by a Pokémon: the window lists what it brings.
function gainExperience(pokemon,amount){
 const {level}=pokemonView(pokemon);updatePokemon(pokemon.id,{experience:Math.max(0,pokemon.experience+amount)});
 if(growthDialog.open)renderGrowthDialog();
 else if(pokemonView(selectedPokemon()).level>level)openGrowthDialog(level);
}
function growthMarkup(view,learning,from){
 const {pokemon,level,progress,species}=view,gains=pokemonEngine.levelGains(species,from,level),plural=(count,name)=>`+${count} ${name}${count>1?'s':''}`;
 const moves=learnedElements('move',gains.moves),evolutions=nextEvolutions(species),known=learning.moves.entries;
 const inheriting=pokemon.inheritance.length?learning.inherited.limit-pokemonEngine.inheritanceLimit(from,pokemon.firstInheritance):0;
 const gained=level<=from?'':`<section class="growth-gains"><h3>LEVEL ${from} → ${level}</h3><p>${[plural(gains.statPoints,'Stat Point'),gains.tutorPoints&&plural(gains.tutorPoints,'Tutor Point'),gains.abilities.length&&plural(gains.abilities.length,'Ability slot'),inheriting&&plural(inheriting,'Inheritance Move')].filter(Boolean).map(text=>`<strong>${text}</strong>`).join(' ')}${learning.abilities.open.length?'<button type="button" class="pokemon-action" data-learn="ability">CHOOSE AN ABILITY</button>':''}${inheriting?'<button type="button" class="pokemon-action" data-learn="move">CHOOSE AN INHERITANCE MOVE</button>':''}</p>${moves.length?`<h4>Moves learned by Level <small>${learning.moves.count} / ${learning.moves.limit} known</small></h4><ul class="learn-rows">${moves.map(entry=>learnRowMarkup('move',entry,view,known)).join('')}</ul>`:''}</section>`;
 const ready=({minLevel=0,move})=>!view.effects.stopsEvolution&&minLevel<=level&&(!move||known.some(({id})=>id===move));
 return `<form class="growth-experience" data-growth-experience><p>LEVEL <strong>${level}</strong> · EXP <strong>${pokemon.experience}${progress.next===null?' MAX':` / ${progress.next}`}</strong></p><label class="equipment-editor-field"><span>EXPERIENCE GAINED</span><input name="amount" type="number" inputmode="numeric" step="1" required></label><button type="submit" class="pokemon-action is-primary">ADD</button></form>${gained}
 <section><h3>EVOLUTION</h3>${view.effects.stopsEvolution&&evolutions.length?`<p class="growth-stopped">With ${esc(view.effects.stopsEvolution)}, it may no longer undergo Evolution (Core p. 204).</p>`:''}${evolutions.map(({step,species:next,variant},index)=>`<article class="growth-evolution ${typeClass(next.types[0])}">${speciesArt(next.id,next.types[0],{shiny:pokemon.shiny,small:true})}<div><p><strong>${elementLink('species',next.id)}</strong> ${next.types.map(pokemonTypeTag).join(' ')}</p><small>${[...evolutionNeeds(step,view,known),variant&&`${elementLink('rule',next.rule)}: if the Game Master allows it`].filter(Boolean).join(' · ')||'No condition'}</small></div><button type="button" class="pokemon-action ${ready(step)?'is-primary':''}" data-evolve="${index}" aria-label="Evolve into ${esc(next.name)}">EVOLVE…</button></article>`).join('')||'<p class="pokemon-panel-empty">This species has no further evolution.</p>'}</section>`;
}
// The only automatic Experience of a Trainer: catching, hatching or evolving a species they did not own before (Core p. 461).
function ownsSpecies(species){return state.pokemon.some(pokemon=>{const own=pokemonView(pokemon).species;return own&&(own.species||own.name)===(species?.species||species?.name);});}
function newSpeciesField(species){return `<label class="pokemon-check-field"><input name="newSpecies" type="checkbox" ${ownsSpecies(species)?'':'checked'}> +1 Trainer Experience <small>For a species you did not own before (Core p. 461)</small></label>`;}
function gainTrainerExperience(amount){state.experience=(Number(state.experience)||0)+amount;normalizeTrainerProgression();render();renderDerived();refreshPrerequisiteViews();save();}
// Conditions of an evolution. The sheet checks the Level and the Move; the rest is for the Game Master.
function evolutionNeeds(step,{level},known){
 const plain=text=>String(text||'').toLowerCase().replace(/[^a-z]/g,''),isItem=step.item&&plain(step.condition)===plain(listElement('item',{id:step.item}).name);
 const checked=(text,met)=>`<span class="${met?'is-met':'is-unmet'}">${met?'✓':'✗'} ${esc(text)}</span>`;
 return [step.minLevel&&checked(`Level ${step.minLevel}`,level>=step.minLevel),step.condition&&(step.move?checked(step.condition,known.some(({id})=>id===step.move)):!isItem&&esc(step.condition)),step.item&&elementLink('item',step.item)].filter(Boolean);
}
function evolutionMarkup(view,{moves},{step,species:next}){
 const {pokemon,species,level,stats}=view,after=pokemonView({...pokemon,speciesId:next.id,speciesName:next.name}),name=option=>abilityName({...option,element:listElement('ability',option)});
 const changes=pokemonEngine.evolveAbilities(species.abilities,next.abilities,pokemon.abilities).map(({ability,tier,options},index)=>{
  const same=options.length===1&&pokemonEngine.sameAbility(options[0],ability);if(same)return `<li><strong>${esc(name(ability))}</strong> <em>stays the same</em></li>`;
  const result=!tier?'<em>stays, as it comes from another source</em>':options.length>1?`<select name="ability-${index}" aria-label="New Ability for ${esc(name(ability))}">${options.map((option,place)=>`<option value="${place}">${esc(name(option))}</option>`).join('')}</select>`:`<strong>${esc(name(options[0]||ability))}</strong>`;
  return `<li><span>${esc(name(ability))}</span> → ${result}</li>`;
 }).join('');
 const offered=learnedElements('move',pokemonEngine.evolutionMoves(species,next,step.minLevel,level)).filter(({id})=>!moves.entries.some(entry=>entry.id===id));
 return `<form class="growth-form" data-growth-evolution>
 <p class="growth-needs">${evolutionNeeds(step,view,moves.entries).join(' · ')||'No condition'}</p>
 <h3>BASE STATS</h3><dl class="growth-stats">${STAT_NAMES.map(stat=>`<div><dt>${STAT_LABELS[stat]}</dt><dd>${stats[stat].base} → <strong>${after.stats[stat].base}</strong></dd></div>`).join('')}</dl>
 ${view.used?`<label class="pokemon-check-field"><input name="restat" type="checkbox" checked> Take back the ${view.used} Stat Points spent, to spread them again</label>`:''}
 <h3>ABILITIES</h3>${changes?`<ul class="growth-abilities">${changes}</ul>`:'<p class="pokemon-panel-empty">No Ability chosen yet.</p>'}
 <h3>MOVES TO LEARN NOW <small>${moves.count} / ${moves.limit} known</small></h3>${offered.map(entry=>`<label class="pokemon-check-field"><input type="checkbox" name="move" value="${esc(entry.id)}"> ${esc(entry.element.name)} <small>${esc([moveOrigin(entry,after),entry.element.type,entry.element.damageClass].filter(Boolean).join(' · '))}</small></label>`).join('')||'<p class="pokemon-panel-empty">None.</p>'}${offered.length&&!step.minLevel?'<p class="pokemon-panel-empty">This evolution has no minimum Level: the Game Master says which of these it can learn.</p>':''}
 ${newSpeciesField(next)}
 <footer class="equipment-card-form-actions"><button type="button" class="equipment-editor-cancel" data-growth-back>BACK</button><button type="submit" class="equipment-editor-save">EVOLVE</button></footer></form>`;
}
function evolvePokemon(pokemon,{species:next},{restat,abilityPlaces,moves}){
 const {species}=pokemonView(pokemon),link=(kind,{id,choice=''})=>({id,name:listElement(kind,{id}).name,choice});
 updatePokemon(pokemon.id,{
  speciesId:next.id,speciesName:next.name,...(restat&&{statPoints:{}}),
  abilities:pokemonEngine.evolveAbilities(species.abilities,next.abilities,pokemon.abilities).map(({ability,options},index)=>options.length?link('ability',options[abilityPlaces[index]||0]):ability),
  moves:[...pokemon.moves,...moves.map(id=>link('move',{id}))]
 });
}
growthDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target,fields=form.elements,pokemon=selectedPokemon();
 if('growthExperience' in form.dataset){
  const amount=Math.trunc(Number(fields.amount.value));if(!amount)return;
  growth.from=pokemonView(pokemon).level;gainExperience(pokemon,amount);growthDialog.querySelector('[name=amount]').focus();return;
 }
 const data=new FormData(form),abilityPlaces=pokemon.abilities.map((_,index)=>Number(data.get(`ability-${index}`)));
 evolvePokemon(pokemon,nextEvolutions(pokemonView(pokemon).species)[growth.evolution],{restat:Boolean(fields.restat?.checked),abilityPlaces,moves:data.getAll('move')});
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 growthDialog.close();
});
growthDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===growthDialog||button?.matches('[data-close-growth]'))growthDialog.close();
 else if(button?.matches('[data-learn-toggle]'))chooseLearned(button,'move',growthDialog,renderGrowthDialog);
 else if(button?.dataset.learn)openLearnDialog(button.dataset.learn);
 else if(button?.dataset.evolve||button?.matches('[data-growth-back]')){growth.evolution=button.dataset.evolve?Number(button.dataset.evolve):null;renderGrowthDialog();growthDialog.scrollTop=0;growthDialog.querySelector('#growthContent input, #growthContent button').focus({preventScroll:true});}
});
learnDialog.addEventListener('close',()=>{if(growthDialog.open)renderGrowthDialog();});

// Experience Training and the Experience of an encounter. `trainees` and `fighters` are the Pokémon ticked, the latter with the amount
// typed for each, or null for an equal share. `results` lists what was just given.
const trainingDialog=$('trainingDialog');
const training={trainees:new Set(),fighters:new Map(),results:[]};
// The Edges and Features of the Trainer that have a field, such as `experience`.
function ownedWith(field){
 const owned=new Set(edgesInRules().map(entry=>String(entry.name||'').trim().toLowerCase()));
 return [...catalogFor('edges').filter(edge=>owned.has(edge.name.toLowerCase())),...[...ownedFeatureIds()].map(listFeature)].filter(element=>element?.[field]);
}
function experienceElements(){return ownedWith('experience');}
// Every Pokémon can be trained again, and the eggs are one day older.
function newDay(){
 state.pokemon.forEach(pokemon=>{pokemon.trained=false;});state.eggs=pokemonEngine.ageEggs(state.eggs,eggCase().speed);save();
}
// What the window needs to know about each Pokémon, and the rules of this Trainer.
function trainingFacts(){
 const elements=experienceElements(),ranks=effectRanks(),levels=new Map(state.pokemon.map(pokemon=>[pokemon.id,pokemonView(pokemon).level])),highest=Math.max(0,...levels.values());
 return {rules:pokemonEngine.trainingRules(elements,skill=>ranks[skill]),levels,percentOf:id=>pokemonEngine.experiencePercent(levels.get(id),elements,highest)};
}
function openTrainingDialog(){
 training.trainees.clear();training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));training.results=[];
 renderTrainingDialog();trainingDialog.showModal();
}
function trainingRowMarkup(id,kind,extra){
 const view=pokemonView(pokemonById(id)),name=view.pokemon.nickname||view.name,done=kind==='trainee'&&view.pokemon.trained,checked=kind==='trainee'?training.trainees.has(id):training.fighters.has(id);
 return `<li class="learn-row training-row ${typeClass(view.types[0])} ${done?'is-known':''}"><label><input type="checkbox" data-${kind}="${esc(id)}" ${checked?'checked':''} ${done?'disabled':''}><span class="storage-mon-mark ${typeClass(view.types[0])}">${pokemonArt(view,true)}</span><span><strong>${esc(name)}</strong> Lv. ${view.level}</span></label>${done?'<span class="learn-fixed">TRAINED TODAY</span>':extra}</li>`;
}
function trainingMarkup({rules:{limit,bonus,extras}}){
 const trainee=id=>trainingRowMarkup(id,'trainee',`<b data-training-gain="${esc(id)}"></b>`),by=({skill,source})=>source?`${skill}, ${source}`:skill;
 const fighter=id=>trainingRowMarkup(id,'fighter',`<input type="number" inputmode="numeric" min="0" data-fighter-amount="${esc(id)}" aria-label="Experience for ${esc(pokemonById(id).nickname||pokemonView(pokemonById(id)).name)}"><b data-fighter-gain="${esc(id)}"></b>`);
 const field=(name,label,value,more='')=>`<label class="equipment-editor-field"><span>${label}</span><input name="${name}" type="number" inputmode="decimal" value="${value}" ${more}></label>`;
 const results=training.results.map(({id,name,amount,from,to})=>`<li><strong>${esc(name)}</strong> +${amount} EXP${to>from?` · Level ${from} → ${to} <button type="button" class="pokemon-action" data-see-growth="${esc(id)}" data-from="${from}">SEE THE LEVEL</button>`:''}</li>`).join('');
 return `${results?`<section class="growth-gains" role="status"><h3>EXPERIENCE GIVEN</h3><ul class="training-results">${results}</ul></section>`:''}
 <div class="training-percent">${field('percent','OTHER BONUS, IN %',0,'step="5"')}<small>For the Pokémon ticked, on top of the Edges and Features of this Trainer: Baby Food gives 20% at Level 15 or lower.</small></div>
 <section><h3>EXPERIENCE TRAINING <small id="trainingCount"></small> ${ruleLink('training-pokemon')}</h3>
  <p class="training-note">Once a day for each Pokémon: half its Level${bonus.value?`, +${bonus.value} (${esc(by(bonus))})`:''}${extras.map(extra=>`, +${extra.value} (${esc(extra.source)})`).join('')}. Up to ${limit.value} Pokémon a day (${esc(by(limit))}).</p>
  ${state.pokemonParty.length?`<ul class="learn-rows">${state.pokemonParty.map(trainee).join('')}</ul>`:'<p class="pokemon-panel-empty">The party is empty.</p>'}
  ${state.pokemonStorage.length?`<details class="rules-entry" data-training-storage><summary>In the storage <small>${state.pokemonStorage.length}</small></summary><ul class="learn-rows">${state.pokemonStorage.map(trainee).join('')}</ul></details>`:''}
  <p class="is-review" id="trainingWarning" hidden></p>
  <div class="training-actions"><button type="button" class="pokemon-action" data-new-day title="Every Pokémon can be trained again, and the eggs are one day older">NEW DAY</button><button type="button" class="pokemon-action is-primary" data-train></button></div>
 </section>
 <section><h3>AFTER AN ENCOUNTER ${ruleLink('pokemon-experience')}</h3>
  <div class="training-fields">${field('foes','DEFEATED POKÉMON · TOTAL LEVELS',0,'min="0"')}${field('foeTrainers','DEFEATED TRAINERS · TOTAL LEVELS',0,'min="0"')}${field('significance','SIGNIFICANCE · ×1 TO ×5',1,'min="0" step="0.5"')}${field('players','PLAYERS',1,'min="1"')}${field('share','YOUR EXPERIENCE','','min="0"')}</div>
  <p class="training-note">The Levels of Trainers count double. Your Experience is calculated: type another amount if the Game Master gives one.</p>
  ${state.pokemonParty.length?`<ul class="learn-rows">${state.pokemonParty.map(fighter).join('')}</ul>`:''}
  <p class="is-review" id="shareWarning" hidden></p>
  <div class="training-actions"><button type="button" class="pokemon-action is-primary" data-give-experience>GIVE THE EXPERIENCE</button></div>
 </section>`;
}
function ruleLink(id){return `<button type="button" class="feature-rules-link" data-rule-rules="${id}" aria-label="Read the rules: ${esc(listElement('rule',{id}).name)}">Rules</button>`;}
function renderTrainingDialog(){$('trainingContent').innerHTML=trainingMarkup(trainingFacts());refreshTrainingFigures();}
// What each Pokémon would gain with the values of the window.
function trainingPlan({rules,levels,percentOf}){
 const value=name=>Number($('trainingContent').querySelector(`[name=${name}]`).value)||0,shareField=$('trainingContent').querySelector('[name=share]'),percent=value('percent');
 const computed=pokemonEngine.encounterExperience({pokemon:value('foes'),trainers:value('foeTrainers'),significance:value('significance'),players:value('players')}),total=shareField.value===''?computed:Math.max(0,Math.floor(Number(shareField.value)||0));
 const raised=(id,amount)=>pokemonEngine.raisedExperience(amount,percentOf(id)+percent),shares=pokemonEngine.shareExperience(total,[...training.fighters.values()]);
 return {
  computed,total,left:total-shares.reduce((sum,amount)=>sum+amount,0),trainingGain:id=>raised(id,pokemonEngine.trainingExperience(levels.get(id),rules)),
  shares:new Map([...training.fighters.keys()].map((id,index)=>[id,{amount:shares[index],gain:raised(id,shares[index])}]))
 };
}
// Updates the figures without drawing the fields again, so that typing isn't interrupted.
function refreshTrainingFigures(){
 const facts=trainingFacts(),plan=trainingPlan(facts),content=$('trainingContent'),each=(name,change)=>content.querySelectorAll(`[data-${name}]`).forEach(change),warn=(id,text)=>{$(id).textContent=text;$(id).hidden=!text;};
 const done=state.pokemon.filter(pokemon=>pokemon.trained).length,count=training.trainees.size,limit=facts.rules.limit.value,apply=content.querySelector('[data-train]');
 $('trainingCount').textContent=`${done} / ${limit} today`;apply.textContent=`TRAIN ${count} POKÉMON`;apply.disabled=!count;
 warn('trainingWarning',done+count>limit?`${done+count} Pokémon for ${limit} a day.`:'');
 each('training-gain',node=>{node.textContent=`+${plan.trainingGain(node.dataset.trainingGain)} EXP`;});
 content.querySelector('[name=share]').placeholder=plan.computed;
 each('fighter-amount',node=>{const id=node.dataset.fighterAmount,share=plan.shares.get(id);node.disabled=!share;if(!share)node.value='';node.placeholder=share?share.amount:'';});
 each('fighter-gain',node=>{const share=plan.shares.get(node.dataset.fighterGain);node.textContent=share?`+${share.gain} EXP`:'—';});
 warn('shareWarning',plan.left>0&&training.fighters.size?`${plan.left} Experience left to share.`:plan.left<0?`${-plan.left} Experience more than what you have.`:'');
 content.querySelector('[data-give-experience]').disabled=![...plan.shares.values()].some(({gain})=>gain>0);
}
// Gives an amount to several Pokémon: Map id → amount. The window then says which ones gained a Level.
function giveExperience(amounts,changes={}){
 training.results=[...amounts].filter(([,amount])=>amount>0||changes.trained).map(([id,amount])=>{
  const pokemon=pokemonById(id),view=pokemonView(pokemon);updatePokemon(id,{...changes,experience:pokemon.experience+amount});
  return {id,name:pokemon.nickname||view.name,amount,from:view.level,to:pokemonView(pokemonById(id)).level};
 });
 training.trainees.clear();training.fighters=new Map(state.pokemonParty.map(id=>[id,null]));renderTrainingDialog();trainingDialog.scrollTop=0;
}
trainingDialog.addEventListener('input',({target})=>{
 const {trainee,fighter,fighterAmount}=target.dataset;
 if(trainee)training.trainees[target.checked?'add':'delete'](trainee);
 else if(fighter){if(target.checked)training.fighters.set(fighter,null);else training.fighters.delete(fighter);}
 else if(fighterAmount)training.fighters.set(fighterAmount,target.value===''?null:Math.max(0,Math.floor(Number(target.value)||0)));
 refreshTrainingFigures();
});
trainingDialog.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(event.target===trainingDialog||button?.matches('[data-close-training]'))trainingDialog.close();
 else if(button?.matches('[data-train]')){const {trainingGain}=trainingPlan(trainingFacts());giveExperience(new Map([...training.trainees].map(id=>[id,trainingGain(id)])),{trained:true});}
 else if(button?.matches('[data-give-experience]'))giveExperience(new Map([...trainingPlan(trainingFacts()).shares].map(([id,{gain}])=>[id,gain])));
 else if(button?.matches('[data-new-day]')){newDay();training.results=[];renderTrainingDialog();}
 else if(button?.dataset.seeGrowth){selectPokemon(button.dataset.seeGrowth);openGrowthDialog(Number(button.dataset.from));}
});
// An evolution or a nickname may have changed what the window shows.
growthDialog.addEventListener('close',()=>{if(trainingDialog.open)renderTrainingDialog();});

// Eggs: those that wait to hatch, how a new one is made and its hatching (Core pp. 213, 216). What makes eggs is data (`egg` on an Edge or a
// Feature). `draft` is the egg being prepared, and `hatching` the id of the one that hatches.
const nurseryDialog=$('nurseryDialog');
const nursery={draft:null,hatching:''};
function eggSources(){return [...catalogFor('edges'),...catalogFor('features')].filter(element=>element.egg);}
function eggSource(id){return eggSources().find(element=>element.id===id);}
function eggCase(){const item=catalogFor('items').find(entry=>entry.eggCase);return {places:0,speed:1,...item?.eggCase,item};}
function ownedCount(item){return state.equipmentInventory.reduce((sum,entry)=>sum+(item&&window.PTUItemEngine.findItem(catalogFor('items'),entry.name)?.item===item?Number(entry.quantity)||0:0),0);}
function eggSpecies({speciesId:id,speciesName:name}){return listElement('species',{id,name})||window.PTUVersionEngine.findElement(rulesCatalog,['species'],{id,name});}
// The lowest forms of an evolutionary line: what hatches from its eggs (Pokédex p. 8).
function hatchlings(species){const first=species?.evolution.find(step=>step.stage===1);return first?evolutionEntries(first):species?[species]:[];}
// A parent of the egg being prepared: a Pokémon of the sheet, or the species of another one, whose Moves aren't known.
function eggParentFacts(role,draft){
 const pokemon=pokemonById(draft[role]),view=pokemon&&pokemonView(pokemon),species=view?view.species:draft[role]==='other'?findSpecies(draft[`${role}Species`]):undefined;
 return species&&{species,gender:pokemon?pokemon.gender:role==='mother'?'Female':'Male',name:pokemon?.nickname||species.name,moves:view?pokemonLearning(view).moves.entries.filter(({outOfRules})=>!outOfRules).map(({id})=>id):[]};
}
// What an egg of this kind asks for, as [{label, met}]. met is null when the sheet can't tell. Nothing is blocked.
function eggNeeds(element,parents){
 if(!element)return [];
 const {tool,parents:breeding}=element.egg,machine=tool&&listElement('item',{id:tool}),[mother,father]=parents,found=mother&&father?pokemonEngine.breedingNeeds(mother,father):{genders:null,groups:null};
 return [
  {label:`${element.name} known`,met:ownedWith('egg').includes(element)},
  ...(machine?[{label:`${machine.name} in the inventory`,met:ownedCount(machine)>0}]:[]),
  ...(breeding?[{label:'A female and a male, or the Ditto Egg Group',met:found.genders},{label:'An Egg Group in common',met:found.groups}]:[])
 ];
}
function needsMarkup(needs){return needs.map(({label,met})=>`<span class="${met?'is-met':met===null?'is-review':'is-unmet'}">${met?'✓':met===null?'?':'✗'} ${esc(label)}</span>`).join(' ');}
// The species an egg can be of, or null when the player types it.
function eggChoices(element,parents){
 if(element?.egg.parents)return [...new Set(parents.flatMap(parent=>hatchlings(parent?.species)))];
 return element?.egg.species?.map(id=>listElement('species',{id})).filter(Boolean)||null;
}
// The first Fossil of the inventory that names a species.
function fossilSpecies(item){
 const names=state.equipmentInventory.map(({name})=>name).filter(name=>item&&window.PTUItemEngine.findItem(catalogFor('items'),name)?.item.id===item).map(name=>/\(([^()]*)\)\s*$/.exec(name)?.[1]);
 return names.map(name=>name&&findSpecies(name)).find(Boolean);
}
// Changes the egg being prepared. What depends on its parents or its species is worked out again.
function changeDraft(changes){
 const before=nursery.draft,draft={mother:'',father:'',motherSpecies:'',fatherSpecies:'',speciesId:'',hatchDays:'',inheritance:[],roll:'',...before,...changes},element=eggSource(draft.source),parents=['mother','father'].map(role=>element?.egg.parents&&eggParentFacts(role,draft)),choices=eggChoices(element,parents);
 if(draft.source!==before?.source&&!changes.speciesId)draft.speciesId=fossilSpecies(element?.egg.from)?.id||'';
 if(choices&&!choices.some(({id})=>id===draft.speciesId))draft.speciesId=choices[0]?.id||'';
 const species=listElement('species',{id:draft.speciesId});
 if(draft.speciesId!==before?.speciesId||draft.source!==before?.source)draft.hatchDays=element?.egg.hatchDays??species?.hatchDays??'';
 if(['source','mother','father','motherSpecies','fatherSpecies','speciesId'].some(key=>draft[key]!==before?.[key]))draft.inheritance=pokemonEngine.inheritanceList(species,parents.flatMap(parent=>parent?.moves||[])).map(id=>({id,name:listElement('move',{id}).name}));
 nursery.draft=draft;
}
function parentFieldMarkup(role,draft){
 const unfit=role==='mother'?'Male':'Female',own=state.pokemon.filter(pokemon=>pokemon.gender!==unfit),value=draft[role];
 return `<div class="equipment-editor-field"><label for="egg-${role}">${role==='mother'?'FEMALE':'MALE'}, OR THE ONE IN ITS ROLE</label><select id="egg-${role}" data-draft="${role}" data-focus-key="egg-${role}"><option value="">Choose…</option>${own.map(pokemon=>{const view=pokemonView(pokemon),mark={Female:' ♀',Male:' ♂'}[pokemon.gender]||'';return `<option value="${esc(pokemon.id)}" ${pokemon.id===value?'selected':''}>${esc(pokemon.nickname?`${pokemon.nickname} (${view.name})`:view.name)}${mark}</option>`;}).join('')}<option value="other" ${value==='other'?'selected':''}>Another Pokémon…</option></select>${value==='other'?`<input type="text" list="speciesNames" autocomplete="off" data-draft="${role}Species" data-focus-key="egg-${role}-species" value="${esc(draft[`${role}Species`])}" placeholder="Its species" aria-label="Species of the other Pokémon">`:''}</div>`;
}
function newEggMarkup(draft){
 const element=eggSource(draft.source),breeding=element?.egg.parents,parents=['mother','father'].map(role=>breeding&&eggParentFacts(role,draft)),choices=eggChoices(element,parents),species=listElement('species',{id:draft.speciesId});
 const speciesField=choices?`<div class="equipment-editor-field"><label for="egg-species">SPECIES OF THE EGG</label><span class="pokemon-nature-field"><select id="egg-species" data-draft="speciesId" data-focus-key="egg-species" ${choices.length?'':'disabled'}>${choices.map(({id,name})=>`<option value="${esc(id)}" ${id===draft.speciesId?'selected':''}>${esc(name)}</option>`).join('')||'<option value="">Parents first</option>'}</select>${breeding?`<button type="button" class="pokemon-action" data-roll-egg data-focus-key="egg-roll" ${parents.every(Boolean)?'':'disabled'}>ROLL 1D20</button>`:''}</span>${draft.roll?`<small role="status">${esc(draft.roll)}</small>`:''}</div>`
  :`<label class="equipment-editor-field"><span>SPECIES OF THE EGG</span><input type="text" list="speciesNames" autocomplete="off" data-draft="species" data-focus-key="egg-species" value="${esc(species?.name||'')}" placeholder="Search a species…"></label>`;
 return `<section><h3>NEW EGG ${element?elementRuleLink(element):''}</h3>
  <label class="equipment-editor-field"><span>WHERE IT COMES FROM</span><select data-draft="source" data-focus-key="egg-source">${eggSources().map(({id,name,egg})=>`<option value="${esc(id)}" ${id===draft.source?'selected':''}>${esc(egg.parents?`Two Pokémon (${name})`:egg.from?`A ${listElement('item',{id:egg.from}).name} (${name})`:name)}</option>`).join('')}<option value="" ${draft.source?'':'selected'}>Found, given or any other way</option></select></label>
  ${element?`<p class="egg-needs">${needsMarkup(eggNeeds(element,parents))}</p>`:''}
  <div class="training-fields">${breeding?parentFieldMarkup('mother',draft)+parentFieldMarkup('father',draft):''}${speciesField}<label class="equipment-editor-field"><span>DAYS TO HATCH, ON AVERAGE</span><input type="number" inputmode="decimal" min="0" step="any" name="hatchDays" value="${esc(draft.hatchDays)}" placeholder="Ask the Game Master"></label></div>
  <details class="rules-entry" data-egg-inheritance ${draft.inheritance.length?'open':''}><summary>Inheritance Move List <small>${draft.inheritance.length}</small></summary><div class="inheritance-field">${breeding?'<p class="training-note">The Egg Moves of the child, and those a TM teaches it, that either parent knows. Add those of a parent that isn’t on this sheet.</p>':''}${inheritanceMarkup(species,draft.inheritance)}</div></details>
  <div class="training-actions"><button type="button" class="pokemon-action is-primary" data-add-egg data-focus-key="egg-add" ${species?'':'disabled'}>ADD THE EGG</button></div></section>`;
}
// A button that opens the rules of what makes the egg.
function elementRuleLink({egg,id,name}){const rule=egg.parents?'breeding-pokemon':egg.from&&'pokemon-fossils';return rule?ruleLink(rule):`<button type="button" class="feature-rules-link" data-feature-rules="${esc(id)}" aria-label="Read the rules: ${esc(name)}">Rules</button>`;}
function eggMarkup(egg){
 const species=eggSpecies(egg),name=species?.name||egg.speciesName,ready=egg.hatchDays>0&&egg.days>=egg.hatchDays,type=species?.types[0],left=Math.round((egg.hatchDays-egg.days)*100)/100,warmer=eggCase().item;
 const field=(key,label)=>`<label><span>${label}</span><input type="number" inputmode="decimal" min="0" step="any" data-egg="${esc(egg.id)}" data-egg-value="${key}" data-focus-key="${key}-${esc(egg.id)}" value="${egg[key]||(key==='days'?0:'')}"></label>`;
 return `<li class="learn-row egg-row ${typeClass(type)} ${ready?'is-known':''}"><span class="storage-mon-mark ${typeClass(type)}">${speciesArt(species?.id,type,{small:true})}</span>
  <div><p><strong>${species?elementLinkOrName(species):esc(name)}</strong> ${ready?'Ready to hatch':egg.hatchDays?`${left} day${left===1?'':'s'} left`:'Hatch Rate unknown: ask the Game Master'}</p>${egg.parents?`<small>${esc(egg.parents)}</small>`:''}${egg.inheritance.length?`<small>Inheritance: ${esc(egg.inheritance.map(move=>move.name).join(', '))}</small>`:''}
   <div class="egg-days">${field('days','DAY')}${field('hatchDays','OF')}${warmer?`<label class="pokemon-check-field"><input type="checkbox" data-egg="${esc(egg.id)}" data-egg-value="warmer" data-focus-key="warmer-${esc(egg.id)}" ${egg.warmer?'checked':''}> ${esc(warmer.name)}</label>`:''}</div></div>
  <span class="egg-actions"><button type="button" class="pokemon-action ${ready?'is-primary':''}" data-hatch="${esc(egg.id)}" data-focus-key="hatch-${esc(egg.id)}">HATCH…</button><button type="button" class="pokemon-action is-danger" data-remove-egg="${esc(egg.id)}" aria-label="Remove the egg of ${esc(name)}">REMOVE</button></span></li>`;
}
function elementLinkOrName(species){return listElement('species',{id:species.id})?elementLink('species',species.id):esc(species.name);}
function nurseryMarkup(){
 const {item,places}=eggCase(),warm=state.eggs.filter(egg=>egg.warmer).length,room=places*ownedCount(item);
 return `<section><h3>YOUR EGGS <small>${state.eggs.length}</small></h3>${state.eggs.length?`<ul class="learn-rows">${state.eggs.map(eggMarkup).join('')}</ul>`:'<p class="pokemon-panel-empty">No egg is waiting to hatch.</p>'}
  ${warm>room?`<p class="is-review">${warm} egg${warm>1?'s':''} in an ${esc(item.name)}, and room for ${room} in those of the inventory.</p>`:''}
  ${state.eggs.length?'<div class="training-actions"><button type="button" class="pokemon-action" data-new-day data-focus-key="new-day" title="The eggs are one day older, and every Pokémon can be trained again">NEW DAY</button></div>':''}</section>
 ${newEggMarkup(nursery.draft)}`;
}
// Who decides a trait of the hatchling: {yours, text}.
function traitRule(element,trait){
 const wanted=element?.egg.choose?.[trait],skill=element?.egg.skill,yours=wanted===true||Boolean(wanted)&&rank(skill)>=RANKS.indexOf(wanted)+1;
 return {yours,text:yours?`Yours to choose${wanted===true?'':` (${wanted} ${skill})`}`:wanted?`The Game Master decides, or roll. Yours to choose at ${wanted} ${skill}.`:'The Game Master decides, or roll.'};
}
// A trait that is chosen or rolled. text: who decides, and yours when it is the player. none: what it says without any option.
function traitField(id,name,label,options,roll,{yours=false,text='',none='',value=''}={}){
 return `<div class="equipment-editor-field"><label for="${id}">${label}</label><span class="pokemon-nature-field"><select id="${id}" name="${name}" ${options.length?'':'disabled'}><option value="">${options.length?'Choose…':esc(none||'—')}</option>${options.map(([key,label])=>`<option value="${esc(key)}" ${key===value?'selected':''}>${esc(label)}</option>`).join('')}</select>${options.length?`<button type="button" class="pokemon-action" data-roll-trait="${name}">${roll}</button>`:''}</span><small class="${yours?'is-met':''}" data-trait-note="${name}">${esc(options.length?text:'')}</small></div>`;
}
function natureOptions(){return catalogFor('natures').map(nature=>[nature.id,natureLabel(nature)]);}
function abilityOption(option){return [`${option.id}|${option.choice}`,abilityName({...option,element:listElement('ability',option)})];}
function hatchMarkup(egg){
 const species=eggSpecies(egg),element=eggSource(egg.source),genders=pokemonEngine.genders(species?.genderRatio),abilities=pokemonEngine.abilityOptions({basic:species?.abilities.basic}),atHatching=ownedWith('onPokemon').filter(({onPokemon})=>onPokemon.atHatching&&onPokemon.atHatching===egg.source);
 const trait=(name,label,options,roll)=>traitField(`hatch-${name}`,name,label,options,roll,{...traitRule(element,name),none:species?.genderRatio});
 return `<form class="growth-form" data-hatching>
 <div class="training-fields">
  <label class="equipment-editor-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  <label class="equipment-editor-field"><span>LEVEL ON HATCHING</span><input name="level" type="number" inputmode="numeric" min="1" max="100" value="${egg.level}" required></label>
  ${trait('nature','NATURE',natureOptions(),'ROLL 2D6')}
  ${trait('ability','ABILITY',abilities.map(abilityOption),'ROLL')}
  ${trait('gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100')}
  <label class="equipment-editor-field"><span>LOYALTY · 0 TO 6</span><input name="loyalty" type="number" inputmode="numeric" min="0" max="6" value="${pokemonEngine.LOYALTY.hatched}"><small>Most hatchlings begin at ${pokemonEngine.LOYALTY.hatched} (Core p. 211).</small></label>
 </div>
 <div class="hatch-shiny"><label class="pokemon-check-field is-shiny"><input name="shiny" type="checkbox"> Shiny</label><button type="button" class="pokemon-action" data-roll-trait="shiny">ROLL 1D100</button><small data-trait-note="shiny">On 1 or 100, it is special in some way: the Game Master decides.</small></div>
 ${newSpeciesField(species)}
 ${atHatching.map(({id,name,onPokemon})=>`<label class="pokemon-check-field"><input name="feature" type="checkbox" value="${esc(id)}"> Use ${esc(name)} <small>${onPokemon.tutorPoints||0} Tutor Points</small></label>`).join('')}
 <details class="rules-entry" ${egg.inheritance.length?'open':''}><summary>Inheritance Move List <small>${egg.inheritance.length}</small></summary><div class="inheritance-field">${inheritanceMarkup(species,egg.inheritance)}${earlyInheritanceMarkup()}</div></details>
 <footer class="equipment-card-form-actions"><button type="button" class="equipment-editor-cancel" data-nursery-back>BACK</button><button type="submit" class="equipment-editor-save">HATCH</button></footer></form>`;
}
function renderNurseryDialog(){
 const key=document.activeElement?.dataset?.focusKey,egg=state.eggs.find(({id})=>id===nursery.hatching);
 $('nurseryTitle').textContent=egg?`Hatching: ${eggSpecies(egg)?.name||egg.speciesName}`:'Eggs';
 $('nurseryContent').innerHTML=egg?hatchMarkup(egg):nurseryMarkup();$('eggCount').textContent=state.eggs.length?` (${state.eggs.length})`:'';
 if(key)$('nurseryContent').querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
function openNurseryDialog(){nursery.hatching='';nursery.draft=null;changeDraft({source:eggSources().find(({egg})=>egg.parents)?.id||''});renderNurseryDialog();nurseryDialog.showModal();}
// What is typed in the draft and doesn't draw it again.
function keepDraft(){const content=$('nurseryContent'),days=content.querySelector('[name=hatchDays]');if(days&&!nursery.hatching)Object.assign(nursery.draft,{hatchDays:days.value,inheritance:readInheritance(content)});}
function setEggs(eggs){state.eggs=pokemonEngine.normalizeEggs(eggs);save();renderNurseryDialog();}
function addEgg(){
 keepDraft();const {draft}=nursery,species=listElement('species',{id:draft.speciesId}),element=eggSource(draft.source);if(!species)return;
 const names=element?.egg.parents?['mother','father'].map(role=>eggParentFacts(role,draft)?.name).filter(Boolean):[];
 nursery.draft=null;changeDraft({source:draft.source});
 setEggs([...state.eggs,{speciesId:species.id,speciesName:species.name,source:draft.source,parents:names.join(' × ')||element?.name||'',inheritance:draft.inheritance,level:element?.egg.level||1,hatchDays:draft.hatchDays}]);
 nurseryDialog.scrollTop=0;
}
// The Pokémon that comes out. values: what its form says. A Feature used on it may give its second Basic Ability (Core p. 146).
function hatchEgg(egg,{ability,features=[],level,...values}){
 const species=eggSpecies(egg),options=pokemonEngine.abilityOptions({basic:species?.abilities.basic}),uses=features.map(listFeature),extra=uses.some(({onPokemon})=>onPokemon.abilitySlots)&&options.length===2?options:options.filter(({id,choice})=>`${id}|${choice}`===ability);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{...values,speciesId:egg.speciesId,speciesName:egg.speciesName,experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),
  abilities:extra.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name})),features:uses.map(({id,name})=>({id,name,choice:'',choice2:''}))}));
 state.eggs=state.eggs.filter(({id})=>id!==egg.id);selectedPokemonId=state.pokemon.at(-1).id;
 renderPokemonParty();refreshPrerequisiteViews();save();
}
// Rolls a trait of a Pokémon that hatches or is caught, and says what came out.
function rollTrait(form,name,species){
 const field=form.elements[name],note=form.querySelector(`[data-trait-note="${name}"]`),roll=pokemonEngine.rollDie(100);
 if(name==='nature')field.value=pokemonEngine.rollNature(catalogFor('natures')).id;
 else if(name==='gender')field.value=pokemonEngine.rolledGender(species.genderRatio,roll);
 else if(name==='shiny')field.checked=pokemonEngine.rolledShiny(roll);
 else{
  // An Ability: not the one of another slot, while there is a choice.
  const taken=[...form.elements].filter(other=>other!==field&&/^ability/.test(other.name)).map(({value})=>value),all=[...field.options].filter(({value})=>value),free=all.filter(({value})=>!taken.includes(value)),from=free.length?free:all;
  field.value=from[pokemonEngine.rollDie(from.length)-1].value;
 }
 note.classList.remove('is-met');note.textContent=name==='gender'?`Rolled ${roll}: female on ${100-species.genderRatio} or less.`:name==='shiny'?`Rolled ${roll}: ${field.checked?'special in some way, the Game Master decides.':'not Shiny.'}`:`Rolled: ${field.selectedOptions[0].textContent}.`;
}
nurseryDialog.addEventListener('change',({target})=>{
 const {draft:key,egg:id,eggValue}=target.dataset;
 if('addInheritance' in target.dataset)addInheritance(target);
 else if(key){keepDraft();changeDraft({roll:'',...(key==='species'?{speciesId:findSpecies(target.value)?.id||''}:{[key]:target.value})});renderNurseryDialog();}
 else if(id){keepDraft();setEggs(state.eggs.map(egg=>egg.id===id?{...egg,[eggValue]:eggValue==='warmer'?target.checked:target.value}:egg));}
});
nurseryDialog.addEventListener('click',event=>{
 const button=event.target.closest('button'),egg=state.eggs.find(({id})=>id===(button?.dataset.hatch||button?.dataset.removeEgg||nursery.hatching));
 if(event.target===nurseryDialog||button?.matches('[data-close-nursery]'))nurseryDialog.close();
 else if(!button)return;
 else if('rollEgg' in button.dataset){
  const roll=pokemonEngine.rollDie(20),role=pokemonEngine.eggParent(roll);keepDraft();
  changeDraft({speciesId:hatchlings(eggParentFacts(role,nursery.draft).species)[0].id,roll:`Rolled ${roll}: the species of the ${role==='mother'?'female':'male'}.`});renderNurseryDialog();
 }
 else if('addEgg' in button.dataset)addEgg();
 else if('newDay' in button.dataset){keepDraft();newDay();renderNurseryDialog();}
 else if(button.dataset.hatch||'nurseryBack' in button.dataset){keepDraft();nursery.hatching=button.dataset.hatch||'';renderNurseryDialog();nurseryDialog.scrollTop=0;$('nurseryContent').querySelector('input,button')?.focus({preventScroll:true});}
 else if(button.dataset.removeEgg){if(confirm(`Remove the egg of ${egg.speciesName}?`)){keepDraft();setEggs(state.eggs.filter(other=>other!==egg));}}
 else if(button.dataset.rollTrait)rollTrait(button.form,button.dataset.rollTrait,eggSpecies(egg));
});
nurseryDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target,fields=form.elements,data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 hatchEgg(state.eggs.find(({id})=>id===nursery.hatching),{...Object.fromEntries(['nickname','nature','ability','gender','loyalty','level'].map(name=>[name,value(name)])),shiny:fields.shiny.checked,features:data.getAll('feature'),inheritance:readInheritance(form),firstInheritance:fields.firstInheritance?.checked?fields.firstInheritance.value:undefined});
 if(fields.newSpecies.checked)gainTrainerExperience(1);
 nurseryDialog.close();
});

// Captures (Core p. 214). `values` is what the window says of the wild Pokémon, the Ball and the rolls; it isn't saved. `caught` is true while
// the player completes the Pokémon just captured, and `missed` after an Accuracy Roll that fails. What changes a capture is data (`capture` on an item, an Edge or a Feature).
const captureDialog=$('captureDialog'),captureEngine=window.PTUCaptureEngine;
const NEW_CAPTURE={species:'',level:'5',gender:'',hitPoints:'above',shiny:false,legendary:false,conditions:[],injuries:'0',adjustment:'0',ball:'basic-ball',active:'',rounds:'0',asked:[],stacks:'0',accuracy:'0',other:'0',critical:false,roll:'',spend:true};
const capture={values:null,caught:false,missed:false,throwNote:''};
function captureBalls(){return catalogFor('items').filter(item=>item.modifier!==undefined);}
// What the Trainer has that changes a capture, except the Balls: [{element, variant}]. Those that ask for a higher Skill Rank are left out.
function captureElements(){
 const items=[...state.equipmentInventory.filter(({quantity})=>Number(quantity)>0).map(({name})=>bookItem(name)).map(found=>({element:found?.item,variant:found?.variant?.name})),...state.equipmentCards.map(card=>({element:gearItem(card),variant:card.itemVariant}))];
 const all=[...ownedWith('capture').map(element=>({element})),...items.filter(({element})=>element?.capture&&element.modifier===undefined)],enough=({skill}={})=>!skill||rank(skill.name)>=RANKS.indexOf(skill.rank)+1;
 const same=(a,b)=>a.element===b.element&&(a.element.capture.when?.typeOfVariant?a.variant===b.variant:true);
 return all.filter((entry,index)=>enough(entry.element.capture)&&all.findIndex(other=>same(other,entry))===index).map(({element,variant})=>({element,variant:element.capture.when?.typeOfVariant?variant:undefined}));
}
function evolutionsLeft(species){return Math.max(0,...nextEvolutions(species).map(({species:next})=>1+evolutionsLeft(next)));}
function speciesFamily(species){return [...new Set([species.species||species.name,...species.evolution.map(step=>step.species)])];}
function captureTarget({species:name,level,gender}){
 const species=findSpecies(name);if(!species)return null;
 const speeds=Object.entries(species.capabilities).filter(([id])=>listElement('capability',{id})?.group==='Movement').map(([,value])=>value);
 return {species,level:Math.max(1,Math.min(pokemonEngine.MAX_LEVEL,Math.floor(Number(level)||1))),types:species.types,gender:pokemonEngine.genders(species.genderRatio).length?gender:'Genderless',family:speciesFamily(species),
  stones:nextEvolutions(species).map(({step})=>step.item&&listElement('item',{id:step.item})?.group).filter(Boolean),weightClass:species.weightClass,movement:speeds.length?Math.max(...speeds):null,owned:ownsSpecies(species),evolutions:evolutionsLeft(species)};
}
// Everything the window shows, worked out from its values.
function captureFacts(values){
 const target=captureTarget(values),whole=name=>Math.trunc(Number(values[name])||0),ranks=effectRanks(),pokemon=pokemonById(values.active),view=pokemon&&pokemonView(pokemon);
 const active=view?.species&&{level:view.level,gender:pokemonEngine.genders(view.species.genderRatio).length?pokemon.gender:'Genderless',family:speciesFamily(view.species)},ball=captureBalls().find(({id})=>id===values.ball),others=captureElements();
 const throwing=captureEngine.modifiers({ball,others,asked:values.asked,rankOf:skill=>ranks[skill],rounds:Math.max(0,whole('rounds')),stacks:Math.max(0,whole('stacks')),critical:values.critical,other:whole('other'),target:target||{level:1,types:[],family:[],stones:[]},active:active||undefined});
 const hitPoints=throwing.hitPoints||values.hitPoints,rate=target&&captureEngine.captureRate({level:target.level,hitPoints,evolutions:target.evolutions,shiny:values.shiny,legendary:values.legendary,conditions:values.conditions,injuries:Math.max(0,whole('injuries')),adjustment:whole('adjustment')});
 const roll=Math.max(0,Math.min(100,whole('roll'))),blocked=values.hitPoints==='fainted'&&!throwing.fainted;
 return {target,ball,others,throwing,rate,roll,blocked,accuracy:throwing.accuracy+whole('accuracy'),range:Math.max(trainerCapabilities().throwing,throwing.range),
  chance:rate&&captureEngine.chance({level:state.level,modifier:throwing.total,rate:rate.rate}),result:rate&&roll&&!blocked?captureEngine.captureRoll({roll,level:state.level,modifier:throwing.total,rate:rate.rate}):null};
}
function ballOptions(chosen){
 const option=item=>{const count=ownedCount(item);return `<option value="${esc(item.id)}" ${item.id===chosen?'selected':''}>${esc(item.name)} (${esc(item.modifier)})${count?` × ${count}`:''}</option>`;},balls=captureBalls(),owned=balls.filter(item=>ownedCount(item)>0);
 return owned.length?`<optgroup label="In the bag">${owned.map(option).join('')}</optgroup><optgroup label="Others">${balls.filter(item=>!owned.includes(item)).map(option).join('')}</optgroup>`:balls.map(option).join('');
}
function captureMarkup(values){
 const number=(name,label,more='')=>`<label class="equipment-editor-field"><span>${label}</span><input name="${name}" type="number" inputmode="numeric" value="${esc(values[name])}" ${more}></label>`,check=(name,label,kind='')=>`<label class="pokemon-check-field ${kind}"><input name="${name}" type="checkbox" ${values[name]?'checked':''}> ${label}</label>`;
 const select=(name,label,options)=>`<label class="equipment-editor-field"><span>${label}</span><select name="${name}">${options}</select></label>`,option=(value,label,chosen)=>`<option value="${esc(value)}" ${value===chosen?'selected':''}>${esc(label)}</option>`;
 const condition=name=>`<label class="inheritance-move"><input type="checkbox" name="conditions" value="${esc(name)}" ${values.conditions.includes(name)?'checked':''}> ${esc(name)}</label>`;
 return `<form class="capture-form" data-capture autocomplete="off">
 <section><h3>THE WILD POKÉMON ${ruleLink('capturing-pokemon')}</h3>
  <div class="capture-target"><span class="storage-mon-mark" id="captureArt"></span><label class="equipment-editor-field"><span>SPECIES</span><input name="species" type="text" list="speciesNames" value="${esc(values.species)}" placeholder="Search a species…"></label>${number('level','LEVEL',`min="1" max="${pokemonEngine.MAX_LEVEL}"`)}</div>
  <div class="training-fields">${select('hitPoints','HIT POINTS',captureEngine.HIT_POINTS.map(({id,label})=>option(id,label,values.hitPoints)).join(''))}${select('gender','GENDER',['','Male','Female'].map(gender=>option(gender,gender||'Unknown',values.gender)).join(''))}${number('injuries','INJURIES','min="0" max="10"')}${number('adjustment','CAPTURE RATE · GAME MASTER','step="5"')}</div>
  <div class="capture-checks">${check('shiny','Shiny','is-shiny')}${check('legendary','Legendary')}</div>
  <div class="inheritance-moves" role="group" aria-label="Conditions">${captureEngine.CONDITIONS.flatMap(({names})=>names).map(condition).join('')}</div>
  <div class="capture-figures"><p>CAPTURE RATE <strong id="captureRate"></strong></p><ul id="captureRateLines"></ul></div>
 </section>
 <section><h3>THE POKÉ BALL</h3>
  <div class="training-fields">${select('ball','BALL',ballOptions(values.ball))}${select('active','YOUR ACTIVE POKÉMON',option('','None',values.active)+state.pokemonParty.map(id=>{const view=pokemonView(pokemonById(id));return option(id,`${view.pokemon.nickname||view.name} · Lv. ${view.level}`,values.active);}).join(''))}${number('rounds','ROUNDS SINCE THE ENCOUNTER BEGAN','min="0"')}${number('other','OTHER MODIFIER TO THE ROLL')}</div>
  <p class="training-note" id="captureBallNote"></p>
  <div class="capture-asks" id="captureAsks"></div>
  <div class="capture-figures"><p>CAPTURE ROLL <strong id="captureModifier"></strong></p><ul id="captureModifierLines"></ul></div>
 </section>
 <section><h3>THE THROW</h3>
  <p class="training-note" id="captureAim"></p>
  <div class="capture-rolls"><label class="equipment-editor-field"><span>OTHER BONUS TO ACCURACY</span><span class="pokemon-nature-field"><input name="accuracy" type="number" inputmode="numeric" value="${esc(values.accuracy)}"><button type="button" class="pokemon-action" data-capture-throw>ROLL 1D20</button></span></label>
   <label class="equipment-editor-field"><span>CAPTURE ROLL · 1D100</span><span class="pokemon-nature-field"><input name="roll" type="number" inputmode="numeric" min="1" max="100" value="${esc(values.roll)}" placeholder="Once it hits"><button type="button" class="pokemon-action" data-capture-roll>ROLL 1D100</button></span></label></div>
  <p class="training-note" id="captureThrowNote" role="status"></p>
  <div class="capture-checks">${check('critical','Natural 20 on the Accuracy Roll <small>−10</small>')}<label class="pokemon-check-field" id="captureSpend"><input name="spend" type="checkbox" ${values.spend?'checked':''}> Take the Ball out of the bag</label></div>
  <p class="capture-result" id="captureResult" role="status"></p>
  <div class="training-actions"><button type="button" class="pokemon-action" data-capture-reset>NEW TARGET</button><button type="button" class="pokemon-action" data-capture-swap hidden></button><button type="button" class="pokemon-action" data-capture-next>NEXT THROW</button><button type="button" class="pokemon-action" data-capture-caught></button></div>
 </section></form>`;
}
function readCapture(){
 const form=captureDialog.querySelector('[data-capture]');if(!form)return;
 const data=new FormData(form),lists=['conditions','asked'],checks=['shiny','legendary','critical','spend'],values=Object.keys(NEW_CAPTURE).filter(name=>name in form.elements||lists.includes(name)).map(name=>[name,lists.includes(name)?data.getAll(name):checks.includes(name)?data.has(name):String(data.get(name)??'')]);
 Object.assign(capture.values,Object.fromEntries(values));
}
function captureLines(lines){return lines.map(({label,value})=>`<li><span>${esc(label)}</span> <b>${signed(value)}</b></li>`).join('');}
function signed(value){return value<0?`−${-value}`:`+${value}`;}
// The questions about the Ball and what the Trainer has. Only one of each group applies.
function captureAsks({ball,others,throwing},values){
 const asks=[ball,...others.map(({element})=>element)].filter(element=>element?.capture?.ask);
 return asks.map(({id,name,capture:{ask,group=''}})=>`<label class="pokemon-check-field"><input type="checkbox" name="asked" value="${esc(id)}" data-group="${esc(group)}" ${values.asked.includes(id)?'checked':''}> ${esc(name)} <small>${esc(ask)}</small></label>`).join('')
  +(throwing.stacks?`<label class="equipment-editor-field"><span>${esc(others.find(({element})=>element.capture.stacks).element.name)} · STACKS SPENT, UP TO ${throwing.stacks}</span><input name="stacks" type="number" inputmode="numeric" min="0" max="${throwing.stacks}" value="${esc(values.stacks)}"></label>`:'');
}
// Updates what depends on the fields without drawing them again, so that typing isn't interrupted.
function refreshCapture(){
 const {values}=capture,facts=captureFacts(values),{target,ball,throwing,rate,result,blocked}=facts,content=$('captureContent'),form=content.querySelector('[data-capture]'),set=(id,html)=>{if($(id).innerHTML!==html)$(id).innerHTML=html;};
 const questions=captureAsks(facts,values),key=[ball?.id,throwing.stacks].join();if($('captureAsks').dataset.key!==key){$('captureAsks').innerHTML=questions;$('captureAsks').dataset.key=key;}
 $('captureArt').className=`storage-mon-mark ${typeClass(target?.types[0])}`;set('captureArt',speciesArt(target?.species.id,target?.types[0],{shiny:values.shiny,small:true}));
 form.elements.gender.disabled=target?.gender==='Genderless';
 $('captureRate').textContent=rate?rate.rate:'—';set('captureRateLines',rate?captureLines(rate.lines):'<li><span>Choose its species</span></li>');
 const applies={true:'<span class="is-met">✓ It applies.</span>',false:'<span class="is-unmet">✗ It doesn’t apply.</span>',null:'<span class="is-review">? Something is missing to tell.</span>'}[throwing.ball];
 set('captureBallNote',ball?`${elementLink('item',ball.id)} ${esc(ball.effect||'')} ${target&&applies||''}`:'');
 $('captureModifier').textContent=`1d100 − ${state.level}${throwing.total?` ${throwing.total<0?'−':'+'} ${Math.abs(throwing.total)}`:''}`;set('captureModifierLines',captureLines([{label:'Trainer Level',value:-state.level},...throwing.lines]));
 set('captureAim',`Standard Action · AC ${captureEngine.ACCURACY_CHECK} · range ${facts.range} m${facts.accuracy?` · ${signed(facts.accuracy)} to Accuracy`:''}${facts.chance&&!blocked?` · <strong>${facts.chance}%</strong> to capture it once the Ball hits`:''}`);
 set('captureThrowNote',esc(capture.throwNote));
 const swapped=captureEngine.swapDigits(facts.roll),swap=content.querySelector('[data-capture-swap]');swap.hidden=!(throwing.swapDigits&&facts.roll&&swapped<facts.roll);swap.textContent=`SWITCH THE DIGITS: ${swapped}`;
 $('captureSpend').hidden=!ball||!ownedCount(ball);
 $('captureResult').className=`capture-result ${result?result.captured?'is-caught':'is-free':''}`;
 $('captureResult').textContent=blocked?'A Pokémon with 0 Hit Points or less can’t be captured.':!result?'':result.natural?'A natural 100: it is captured!':`${facts.roll} − ${state.level}${throwing.total?` ${throwing.total<0?'−':'+'} ${Math.abs(throwing.total)}`:''} = ${result.total}, for a rate of ${rate.rate}: ${result.captured?'it is captured!':'it breaks free.'}`;
 const caught=content.querySelector('[data-capture-caught]');caught.disabled=!target;caught.textContent=result?.captured?'ADD THE POKÉMON…':'CAUGHT ANYWAY…';caught.classList.toggle('is-primary',Boolean(result?.captured));
}
// What is left to say about a Pokémon just captured. The Game Master decides most of it.
function caughtMarkup(values){
 const {target:{species,level},throwing}=captureFacts(values),genders=pokemonEngine.genders(species.genderRatio),tiers=Object.keys(pokemonEngine.ABILITY_TIERS),options=pokemonEngine.abilityOptions(species.abilities),slots=tiers.slice(0,pokemonEngine.abilitySlots(level)),text='The Game Master decides, or roll.';
 const loyalty=Math.min(pokemonEngine.LOYALTY.max,pokemonEngine.LOYALTY.start+throwing.loyalty),ball=captureBalls().find(({id})=>id===values.ball),injuries=Math.min(pokemonEngine.MAX_INJURIES,Math.max(0,Number(values.injuries)||0)+throwing.injuries);
 return `<form class="growth-form" data-caught>
 <div class="capture-target"><span class="storage-mon-mark ${typeClass(species.types[0])}">${speciesArt(species.id,species.types[0],{shiny:values.shiny,small:true})}</span><p><strong>${elementLink('species',species.id)}</strong> Level ${level} ${species.types.map(pokemonTypeTag).join(' ')}</p></div>
 <div class="training-fields">
  <label class="equipment-editor-field"><span>NICKNAME</span><input name="nickname" type="text" maxlength="40" autocomplete="off"></label>
  ${traitField('caught-nature','nature','NATURE',natureOptions(),'ROLL 2D6',{text})}
  ${slots.map((tier,index)=>traitField(`caught-ability-${index}`,`ability${index}`,slots.length>1?`ABILITY ${index+1} · ${index?'UP TO ':''}${tier.toUpperCase()}`:'ABILITY',options.filter(option=>tiers.indexOf(option.tier)<=index).map(abilityOption),'ROLL',{text})).join('')}
  ${traitField('caught-gender','gender','GENDER',genders.map(gender=>[gender,gender]),'ROLL 1D100',{text,none:species.genderRatio,value:values.gender})}
  <label class="equipment-editor-field"><span>LOYALTY · 0 TO 6</span><input name="loyalty" type="number" inputmode="numeric" min="0" max="${pokemonEngine.LOYALTY.max}" value="${loyalty}"><small>Most caught Pokémon begin at ${pokemonEngine.LOYALTY.start} (Core p. 211)${throwing.loyalty?`, and +${throwing.loyalty} with this Ball`:''}.</small></label>
  <label class="equipment-editor-field"><span>INJURIES</span><input name="injuries" type="number" inputmode="numeric" min="0" max="${pokemonEngine.MAX_INJURIES}" value="${injuries}"></label>
  <label class="equipment-editor-field"><span>HIT POINTS LOST</span><input name="damage" type="number" inputmode="numeric" min="0" value="0"><small>${throwing.heals?'This Ball heals it to its maximum.':'The damage it took in the encounter.'}</small></label>
 </div>
 ${ball?.effect?`<p class="training-note">${esc(ball.name)}: ${esc(ball.effect)}</p>`:''}
 <label class="pokemon-check-field"><input name="moves" type="checkbox" checked> Learn the latest Moves of its Level</label>
 ${newSpeciesField(species)}
 <footer class="equipment-card-form-actions"><button type="button" class="equipment-editor-cancel" data-capture-back>BACK</button><button type="submit" class="equipment-editor-save">ADD TO THE ${state.pokemonParty.length<pokemonEngine.PARTY_LIMIT?'PARTY':'STORAGE'}</button></footer></form>`;
}
function renderCaptureDialog(){
 $('captureTitle').textContent=capture.caught?`Captured: ${captureTarget(capture.values).species.name}`:'Capture';
 $('captureContent').innerHTML=capture.caught?caughtMarkup(capture.values):captureMarkup(capture.values);if(!capture.caught)refreshCapture();
}
function newCapture(){Object.assign(capture,{caught:false,missed:false,throwNote:'',values:{...NEW_CAPTURE,ball:captureBalls().find(item=>ownedCount(item)>0)?.id||NEW_CAPTURE.ball,active:state.pokemonParty[0]||''}});}
// The encounter goes on until NEW TARGET or a capture, even when the window is closed.
function openCaptureDialog(){if(!capture.values)newCapture();capture.caught=false;renderCaptureDialog();captureDialog.showModal();}
// The Ball just thrown leaves the bag.
function spendBall({ball,spend}){
 const item=captureBalls().find(({id})=>id===ball),owned=spend&&state.equipmentInventory.find(({name,quantity})=>Number(quantity)>0&&bookItem(name)?.item===item);
 if(owned){owned.quantity--;renderInventory();save();}
}
// A Ball that hit leaves its mark, such as the Injuries of a Devil Case, whether it captures the Pokémon or not.
function nextThrow(){
 const {values}=capture,{throwing}=captureFacts(values);spendBall(values);if(capture.missed)throwing.injuries=0;
 Object.assign(values,{injuries:String(Math.min(pokemonEngine.MAX_INJURIES,(Number(values.injuries)||0)+throwing.injuries)),roll:'',critical:false,stacks:'0',spend:true});Object.assign(capture,{missed:false,throwNote:''});renderCaptureDialog();
}
// Adds the Pokémon captured. abilities: the value of each slot, "id|choice".
function catchPokemon(values,{abilities,moves,...traits}){
 const {species,level}=captureTarget(values),options=pokemonEngine.abilityOptions(species.abilities),known=[...new Set(abilities)].map(value=>options.find(({id,choice})=>`${id}|${choice}`===value)).filter(Boolean);
 setPokemonRoster(pokemonEngine.add(pokemonRoster(),{...traits,speciesId:species.id,speciesName:species.name,shiny:values.shiny,experience:pokemonEngine.experienceFor(window.PTU_CATALOG.experienceChart,level),abilities:known.map(({id,choice})=>({id,choice,name:listElement('ability',{id}).name}))}));
 const pokemon=state.pokemon.at(-1);selectedPokemonId=pokemon.id;if(moves)learnLatestMoves(pokemon);
 spendBall(values);capture.values=null;capture.caught=false;renderPokemonParty();refreshPrerequisiteViews();save();
}
captureDialog.addEventListener('input',({target})=>{
 if(capture.caught||!target.closest('[data-capture]'))return;
 if(target.name==='asked'&&target.checked&&target.dataset.group)captureDialog.querySelectorAll('[name=asked]').forEach(other=>{if(other!==target&&other.dataset.group===target.dataset.group)other.checked=false;});
 if(target.name==='species')target.form.elements.legendary.checked=Boolean(findSpecies(target.value)?.legendary);
 readCapture();refreshCapture();
});
captureDialog.addEventListener('click',event=>{
 const button=event.target.closest('button'),{dataset={}}=button||{},field=name=>captureDialog.querySelector(`[name=${name}]`);
 if(event.target===captureDialog||'closeCapture' in dataset)captureDialog.close();
 else if('captureThrow' in dataset){
  const roll=pokemonEngine.rollDie(20),bonus=captureFacts(capture.values).accuracy,{total,critical,evasion}=captureEngine.throwBall(roll,bonus);
  // A Ball that misses usually lands without breaking (Core p. 214).
  capture.missed=evasion===null;field('critical').checked=critical;field('spend').checked=!capture.missed;readCapture();
  capture.throwNote=`Rolled ${roll}${bonus?` ${bonus<0?'−':'+'} ${Math.abs(bonus)} = ${total}`:''}: ${critical?'a Natural 20 always hits.':capture.missed?'it misses. The Ball usually lands without breaking.':`it hits if the Evasion of the target is ${evasion} or less.`}`;refreshCapture();
 }
 else if('captureRoll' in dataset){field('roll').value=pokemonEngine.rollDie(100);readCapture();refreshCapture();}
 else if('captureSwap' in dataset){field('roll').value=captureEngine.swapDigits(captureFacts(capture.values).roll);readCapture();refreshCapture();field('roll').focus({preventScroll:true});}
 else if('captureNext' in dataset){nextThrow();captureDialog.querySelector('[data-capture-throw]').focus();}
 else if('captureReset' in dataset){newCapture();renderCaptureDialog();captureDialog.scrollTop=0;field('species').focus({preventScroll:true});}
 else if('captureCaught' in dataset){capture.caught=true;renderCaptureDialog();captureDialog.scrollTop=0;field('nickname').focus({preventScroll:true});}
 else if('captureBack' in dataset){capture.caught=false;renderCaptureDialog();}
 else if(dataset.rollTrait)rollTrait(button.form,dataset.rollTrait,captureTarget(capture.values).species);
});
captureDialog.addEventListener('submit',event=>{
 event.preventDefault();const form=event.target;
 if(!('caught' in form.dataset))return;
 const data=new FormData(form),value=name=>String(data.get(name)||'').trim();
 catchPokemon(capture.values,{...Object.fromEntries(['nickname','nature','gender','loyalty','injuries','damage'].map(name=>[name,value(name)])),abilities:['ability0','ability1','ability2'].map(value),moves:data.has('moves')});
 if(data.has('newSpecies'))gainTrainerExperience(1);
 captureDialog.close();
});

// Where a dragged Pokémon would go. One of the party dropped on a box joins its end; inside the storage, two Pokémon swap.
let draggedPokemonId=null;
function pokemonDropTarget(element){
 const target=element instanceof Element?element.closest('[data-party-slot],[data-storage-slot],[data-storage-drop-box],[data-storage-box]'):null;
 if(!target||!draggedPokemonId)return null;
 if(target.dataset.partySlot!==undefined)return {target,list:'party',index:Number(target.dataset.partySlot)};
 if(target.dataset.storageSlot!==undefined&&state.pokemonStorage.includes(draggedPokemonId))return {target,list:'storage',index:Number(target.dataset.storageSlot)};
 return {target:target.closest('[data-storage-drop-box]')||target,list:'storage',index:state.pokemonStorage.length};
}
function allowedPokemonDrop(element){const place=pokemonDropTarget(element);return place&&pokemonEngine.move(pokemonRoster(),draggedPokemonId,place.list,place.index)?place:null;}
function markPokemonDropTarget(target){
 pokemonPartyView.querySelectorAll('.is-pokemon-drop-target').forEach(other=>{if(other!==target)other.classList.remove('is-pokemon-drop-target');});
 target?.classList.add('is-pokemon-drop-target');
}
const pokemonPartyView=$('partyManagement');
for(const view of [pokemonPartyView,$('hudPartyList')])view.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('button'):null,pokemon=selectedPokemon();
 if(!button)return;
 const {dataset}=button;
 if(dataset.selectPokemon)selectPokemon(dataset.selectPokemon);
 else if('addFromStorage' in dataset)addPartyPokemonFromStorage();
 else if('newPokemon' in dataset)openPokemonForm(null,findSpecies($('pokedexName').value)?.name||'');
 else if(dataset.storageBox!==undefined){if(selectPokemonStorageBox(Number(dataset.storageBox)))$(`pokemonStorageTab-${selectedStorageBoxIndex}`).focus();}
 else if('pokemonEntry' in dataset)openRules(`<section class="feature-rules"><h3>${esc(pokemonView(pokemon).name)}</h3>${speciesRulesMarkup(pokemonView(pokemon).species)}</section>`);
 else if(clickPokeEdge(button,pokemon)||clickFeatureUse(button,pokemon))return;
 else if('openTraining' in dataset)openTrainingDialog();
 else if('openNursery' in dataset)openNurseryDialog();
 else if('openCapture' in dataset)openCaptureDialog();
 else if(dataset.sceneForm)updatePokemon(pokemon.id,{form:dataset.sceneForm,formAbility:''});
 else if(dataset.shiftSpecies)evolvePokemon(pokemon,{species:listElement('species',{id:dataset.shiftSpecies})},{restat:false,abilityPlaces:[],moves:[]});
 else if('endForm' in dataset)updatePokemon(pokemon.id,{form:'',formAbility:''});
 else if('grow' in dataset)openGrowthDialog();
 else if(dataset.learn)openLearnDialog(dataset.learn);
 else if('learnLatest' in dataset)learnLatestMoves(pokemon);
 else if(dataset.forget)toggleLearned(pokemon,dataset.forget,{id:dataset.learnId,name:dataset.learnName,choice:dataset.learnChoice});
 else if('editPokemon' in dataset)openPokemonForm(pokemon);
 else if('storePokemon' in dataset){const list=state.pokemonParty.includes(pokemon.id)?'storage':'party';movePokemon(pokemon.id,list,pokemonRoster()[list].length);}
 else if('releasePokemon' in dataset){if(confirm(`Release ${pokemon.nickname||pokemonView(pokemon).name}? Its record is deleted.`)){setPokemonRoster(pokemonEngine.release(pokemonRoster(),pokemon.id));renderPokemonParty();refreshPrerequisiteViews();save();}}
 else if(dataset.pokemonStat){
  const stat=dataset.pokemonStat,{used,points}=pokemonView(pokemon),delta=Number(dataset.delta),added=(pokemon.statPoints[stat]||0)+delta;
  if(added>=0&&(delta<0||used<points))updatePokemon(pokemon.id,{statPoints:{...pokemon.statPoints,[stat]:added}});
 }else if(dataset.pokemonCounter)changePokemonCounter(pokemon,dataset.pokemonCounter,Number(dataset.delta));
});
// An Injury lowers the Hit Points to its new limit, and healing it doesn't give them back (Core p. 250).
function changePokemonCounter(pokemon,key,delta){
 const value=pokemon[key]+delta,{maxHp}=pokemonView(pokemon);
 updatePokemon(pokemon.id,{[key]:value,...(key==='injuries'&&{damage:Math.max(pokemon.damage,maxHp-pokemonEngine.injuredHitPoints(maxHp,Math.max(pokemon.injuries,value)))})});
}
pokemonPartyView.addEventListener('change',event=>{
 if(changePokeEdge(event.target)||changeFeatureUse(event.target))return;
 if('formAbility' in event.target.dataset){updatePokemon(selectedPokemon().id,{formAbility:event.target.value});return;}
 const key=event.target.dataset.pokemonValue,pokemon=selectedPokemon(),value=Number(event.target.value);if(!key)return;
 if(event.target.value===''||!Number.isFinite(value)){renderPokemonParty();return;}
 if(key==='experience')gainExperience(pokemon,value-pokemon.experience);
 else{const {maxHp,hpLimit}=pokemonView(pokemon);updatePokemon(pokemon.id,{damage:maxHp-Math.min(hpLimit,Math.floor(value))});}
});
pokemonPartyView.addEventListener('keydown',event=>{
 const target=event.target instanceof Element?event.target.closest('[data-storage-box]'):null;
 if(!target)return;
 const count=pokemonStorageBoxCount(),current=Number(target.dataset.storageBox),next={ArrowRight:(current+1)%count,ArrowLeft:(current-1+count)%count,Home:0,End:count-1}[event.key];
 if(next===undefined)return;
 event.preventDefault();selectPokemonStorageBox(next);$(`pokemonStorageTab-${next}`).focus();
});
pokemonPartyView.addEventListener('dragstart',event=>{
 const source=event.target instanceof Element?event.target.closest('[data-drag-pokemon]'):null;
 if(!source)return;
 draggedPokemonId=source.dataset.dragPokemon;
 event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedPokemonId);
 source.classList.add('is-dragging');
});
pokemonPartyView.addEventListener('dragend',()=>{
 draggedPokemonId=null;markPokemonDropTarget(null);
 pokemonPartyView.querySelectorAll('.is-dragging').forEach(source=>source.classList.remove('is-dragging'));
});
pokemonPartyView.addEventListener('dragover',event=>{
 const place=allowedPokemonDrop(event.target);markPokemonDropTarget(place?.target);
 if(place){event.preventDefault();event.dataTransfer.dropEffect='move';}
});
pokemonPartyView.addEventListener('dragleave',event=>{if(!pokemonPartyView.contains(event.relatedTarget))markPokemonDropTarget(null);});
pokemonPartyView.addEventListener('drop',event=>{
 const place=allowedPokemonDrop(event.target);if(!place)return;
 event.preventDefault();movePokemon(draggedPokemonId,place.list,place.index);
});
// A picture that can't be loaded leaves its place to the next one, or to the icon of the Type.
document.addEventListener('error',({target})=>{if(target instanceof HTMLImageElement&&target.classList.contains('pokemon-sprite')){
 missingPictures.add(target.getAttribute('src'));
 const {nextPicture}=target.dataset;
 if(nextPicture){target.removeAttribute('data-next-picture');target.removeAttribute('style');target.src=nextPicture;}else target.remove();
}},true);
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

