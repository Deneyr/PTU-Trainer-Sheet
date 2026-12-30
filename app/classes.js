// The Classes tab: one tab for each Class of the Trainer, and the card of the selected one.

let selectedClassIndex=0;
const ELEMENTAL_TYPES=[
 'Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'
];
// The colours of each group of the book, among the tones that the styles share with the decks.
const CLASS_TONES={
 Introductory:'skill','Battling Style':'training','Specialist Team':'gear',Professional:'pokemon',Fighter:'combat',Supernatural:'other',
 'Game of Throhs':'accessory'
};
function classTone(item){return `tone-${CLASS_TONES[item?.group]||'own'}`;}
// A Class without an icon of its own has that of its group.
function classIcon(item){
 const group=CLASS_TONES[item?.group]?item.group:'Other';
 return gameIcon(iconName('classes',item?.id)||iconName('classGroups',group));
}
function classGroup(item){return item?.group||item?.category||'SPECIALIZATION';}

function drawClasses(entries){
 if(!entries.some(({index})=>index===selectedClassIndex))selectedClassIndex=entries[0]?.index||0;
 const selected=entries.find(({index})=>index===selectedClassIndex),sources=pickSources();
 const add=entries.length<CLASS_SLOTS?'<button type="button" class="class-tab is-add" data-add-class>＋ ADD CLASS</button>':'';
 $('classTabs').innerHTML=`<div class="class-tabs-track" role="tablist" aria-label="Selected Classes">
  ${entries.map(judged=>classTab(judged,sources)).join('')}${add}</div>`;
 $('classesList').innerHTML=selected?classSheet(selected,sources):`<div class="class-tabs-empty">
  <span>＋</span><strong>NO CLASS SELECTED</strong><small>Add a Class to begin building this Trainer specialization.</small>
 </div>`;
}
// What prevents a Class, besides its prerequisites: as the lines of “missing”.
function classProblems({item,tooEarly,options}){return [...(tooEarly?[`Trainer Level ${requiredLevel(item)}`]:[]),...options];}
// What a Class meets: “invalid”, “review”, or “met”.
function classStatus(judged){
 if(isUnmet(judged)||classProblems(judged).length)return 'invalid';
 return needsReview(judged)?'review':'met';
}

// ---------- The tabs

const CLASS_MARKS={invalid:['!','Something is wrong'],review:['?','To choose or confirm'],met:['✓','']};
/* A tab: that of a Class, or the first one of the CREATION and LEVEL UP window. attributes: those of its button. detail: under the name.
 * taken, total: the slots of its gauge. status: invalid, review or met. */
function classTabButton({attributes,tone,emblem,name,detail,taken=0,total=0,status,isActive}){
 const [mark,meaning]=CLASS_MARKS[status]||['',''],look=classNames('class-tab',tone,isActive&&'is-active',status&&`status-${status}`);
 return `<button type="button" role="tab" class="${look}" ${attributes} aria-selected="${isActive}">
  <span class="deck-medal">${emblem}</span>
  <span class="class-tab-copy"><strong>${esc(name)}</strong><small>${esc(detail)}</small>${total?gaugeMarks(taken,total):''}</span>
  <span class="class-tab-status"><span aria-hidden="true">${mark}</span><span class="visually-hidden">${meaning}</span></span>
  <span class="class-tab-ghost" aria-hidden="true">${emblem}</span>
 </button>`;
}
// What the tab of a Class shows, here and in the window. sources: pickSources().
function classTabFacts(judged,sources){
 const {entry,index,item,outOfRules}=judged,tone=classTone(item),emblem=classIcon(item);
 if(!item){
  const detail=outOfRules?'NOT IN THESE RULES':'SELECT A CLASS';
  return {tone,emblem,name:entry.name||'NEW CLASS',detail,status:outOfRules?'invalid':undefined};
 }
 const {taken,total,status}=classProgress(item,index,sources),names=specializationNames(entry).join(', ').toUpperCase();
 // Its Features depend on its specialization: until it is chosen, there is nothing to count.
 const isWaiting=!names&&window.PTUSpecializationEngine.isBranch(item);
 return {
  tone,emblem,name:item.name,taken,total:isWaiting?0:total,
  detail:names||(isWaiting?`CHOOSE A ${item.choice.label.toUpperCase()}`:`${taken} / ${total} FEATURES`),
  status:[classStatus(judged),status].find(one=>one==='invalid')||(needsReview(judged)?'review':status)
 };
}
function classTab(judged,sources){
 const {index}=judged,attributes=`id="class-tab-${index}" data-class-tab="${index}" data-focus-key="class-tab-${index}" aria-controls="classesList"`;
 return classTabButton({...classTabFacts(judged,sources),attributes,isActive:index===selectedClassIndex});
}

// ---------- The selected Class

// sources: pickSources().
function classSheet(judged,sources){
 return `<article class="${classNames('class-sheet',classTone(judged.item))}">${classBanner(judged)}${outOfRulesNotice(judged)}
  ${judged.item?classContent(judged,sources):''}</article>`;
}
// A star of the crest, around x and y.
function crestStar(x,y,size){
 const far=size*.86,near=size*.14;
 const sides=[[near,far,size,size],[-far,near,-size,size],[-near,-far,-size,-size],[far,-near,size,-size]];
 return `<path d="M${x} ${y-size}${sides.map(side=>`q${side.join(' ')}`).join('')}z"/>`;
}
// The metal frame around the emblem, in the tone of the Class.
function classCrest(){
 const metal=[['0','hi'],['.3','tone'],['.52','lo'],['.72','tone'],['1','hi']],stop=([at,look])=>`<stop offset="${at}" class="metal-${look}"/>`;
 return `<svg class="class-crest-frame" viewBox="-14 -14 140 148" aria-hidden="true">
  <defs><linearGradient id="crest-metal" x2=".7" y2="1">${metal.map(stop).join('')}</linearGradient>
   <radialGradient id="crest-face" cx=".5" cy=".3" r=".8">${[['0','face'],['1','deep']].map(stop).join('')}</radialGradient></defs>
  <path class="crest-metal" d="M56 0 110 31V89L56 120 2 89V31Z"/>
  <path class="crest-metal" d="M36-1 56-13 76-1 70 3 56-5 42 3ZM36 121 56 133 76 121 70 117 56 125 42 117Z"/>
  <path class="crest-groove" d="M56 7 104 34.5V85.5L56 113 8 85.5V34.5Z"/>
  <path class="crest-metal" d="M56 10 101 36V84L56 110 11 84V36Z"/><path class="crest-face" d="M56 14 97.5 38V82L56 106 14.5 82V38Z"/>
  <path class="crest-shine" d="M56 14 97.5 38V52Q56 74 14.5 52V38Z"/>
  <g class="crest-stars">${crestStar(108,18,9)}${crestStar(2,16,6)}${crestStar(6,104,5)}${crestStar(112,92,4)}</g>
 </svg>`;
}
/* Who the Class is: its emblem, its group, its name and its description, on the picture of the player or on its emblem in filigree.
 * The picture is already checked by normalizeClassPictures(). */
function classBanner(judged){
 const {entry,index,item}=judged,group=classGroup(item),page=item?pageReference({source:item.source,sourcePage:item.classFeaturePage}):'';
 // A supplement can be a group of its own: its name is then only written once.
 const kicker=page.startsWith(group)?page:dotted(group,page),specialization=item?specializationNames(entry).join(' · '):'';
 const scenery=entry.image?`<span class="class-banner-picture" style="background-image:url('${entry.image}')"></span>`
  :`<span class="class-banner-ghost" aria-hidden="true">${classIcon(item)}</span>`;
 const about=item?.introduction?`<details class="class-introduction"><summary>ABOUT THIS CLASS</summary>
  <p>${esc(item.introduction)}</p></details>`:'';
 return `<header class="${classNames('class-banner',entry.image&&'has-picture')}">${scenery}
  <span class="class-crest" aria-hidden="true"><span class="class-crest-rays"></span>${classCrest()}${classIcon(item)}</span>
  <div class="class-header-copy"><small>${esc(kicker)}</small>${entryName(judged)}
   ${specialization&&`<span class="class-specialization">${esc(specialization)}</span>`}</div>
  <div class="class-banner-text">${item?.description?`<p>${esc(item.description)}</p>`:''}
   <div class="class-banner-tools">${about}${item?classPictureControls(entry,index):''}</div></div>
  <button type="button" class="class-remove" data-remove="classes" data-index="${index}" aria-label="Remove ${esc(item?.name||'Class slot')}"
   title="Remove Class">×</button>
 </header>`;
}
function classPictureControls(entry,index){
 const remove=`<button type="button" class="class-picture-button" data-class-picture-remove="${index}">REMOVE PICTURE</button>`;
 return `<label class="class-picture-button">${entry.image?'CHANGE PICTURE':'＋ PICTURE'}<input type="file" class="visually-hidden"
  accept="image/png,image/jpeg,image/webp" data-class-picture="${index}"></label>${entry.image?remove:''}`;
}
// A picture of the player is made small, as it is kept in the save. It fills this size, wider than the banner ever shows it: kept whole, a
// portrait would be much narrower, and blurred once stretched. The limit is above what compressImage() gives at this size.
const CLASS_PICTURE={width:960,height:540,maxLength:500000};
function normalizeClassPictures(){
 state.classes.forEach(entry=>{
  const image=window.PTUEquipmentEngine.pictureOf(entry.image,CLASS_PICTURE.maxLength);
  if(image)entry.image=image;
  else delete entry.image;
 });
}
async function readClassPicture(index,field){
 const entry=state.classes[Number(index)],{width,height}=CLASS_PICTURE;
 const image=await compressImage(field.files?.[0],width,height,{fill:true});
 field.value='';
 if(image)setClassPicture(entry,image);
}
function setClassPicture(entry,image){
 entry.image=image;
 normalizeClassPictures();
 renderEntries('classes');save();
}

function classContent(judged,sources){
 const {entry,index,item}=judged;
 return `${classFacts(item,entry)}
  <div class="class-choices">${statChoiceControl(item,entry,'classes',index)}${choiceControl(item,entry,'classes',index)}</div>
  ${classRequirements(judged)}${classSourceNote(item)}${levelWarning(judged)}${classCoverageNote(item)}
  ${renderClassTree(item,index,{sources})}`;
}
// Its roles, out of 5, and its Skills with the Rank of the Trainer.
function classFacts(item,entry){
 const role=([name,points])=>`<div class="class-role"><span>${esc(name)}</span><span class="visually-hidden">${points} out of 5</span>
  ${gaugeMarks(points,5)}</div>`;
 const part=(title,content)=>content?`<div><h4>${title}</h4>${content}</div>`:'';
 return `<div class="class-facts">${part('ROLES',Object.entries(item.roles||{}).map(role).join(''))}
  ${part('ASSOCIATED SKILLS',classSkills(item,entry))}</div>${optionSkillsMap(item)}`;
}
function classSkills(item,entry){
 const chosen=classChoiceOptions(item,entry).flatMap(option=>option.skills||[]),names=chosen.length?chosen:item.skills||[];
 if(!names.length)return item.skillsLabel?`<p>${esc(item.skillsLabel)}</p>`:'';
 // Those that an option decides are only named, until it is chosen.
 const line=name=>{
  const skill=byName(catalogFor('skills'),name),dice=skill?wornRank(skill.name):0;
  return `<div class="class-skill">${gameIcon(iconName('skills',skill?.id))}<span>${esc(name)}
   ${dice?`<small>${esc(RANKS[dice-1].toUpperCase())} · ${dice}d6</small>`:''}</span></div>`;
 };
 return `<div class="class-skills">${names.map(line).join('')}</div>`;
}
// The Skills that depend on the option chosen with the Class, such as the Type of a Type Ace.
function optionSkillsMap({choice}){
 const linked=(choice?.options||[]).filter(option=>option.skills);
 if(!linked.length)return '';
 const lines=linked.map(({name,skills})=>`<div><strong>${esc(name)}</strong><span>${esc(skills.join(' / '))}</span></div>`);
 return `<details class="class-type-skill-map">
  <summary>SKILLS LINKED TO EACH ${esc(choice.label.toUpperCase())} · ${linked.length}</summary>
  <div class="class-type-skill-grid">${lines.join('')}</div>
 </details>`;
}
function classRequirements(judged){
 const {item,check,options}=judged,status=classStatus(judged),[mark]=CLASS_MARKS[status];
 const pending=check.review?.length?'REQUIREMENTS TO CONFIRM':'REQUIREMENTS WAITING FOR A CHOICE';
 const text={invalid:'REQUIREMENTS NOT MET',review:pending,met:'REQUIREMENTS MET'}[status];
 const missing=[...(check.missing||[]),...classProblems(judged)],needs=missingPrerequisiteMarkup({missing});
 return `<div class="class-card-prereq is-${status}"><b>${mark} ${text}</b>
  <span>Entry: <strong>${esc(item.prerequisites||'None')}</strong></span>${needs}${prerequisitePendingMarkup(check,!options.length)}
 </div>`;
}
function classSourceNote(item){
 const notes=[item.prerequisiteNotes,classRootFeature(item)?.dataNote].filter(Boolean).join(' ');
 return notes?`<div class="class-source-note"><strong>SOURCE NOTE</strong><span>${esc(notes)}</span></div>`:'';
}
function classCoverageNote({featureTreeStatus}){
 return featureTreeStatus==='transcribed'?'':`<div class="catalog-coverage-note">
  <strong>CLASS FEATURE TREE NOT YET TRANSCRIBED</strong>
  <span>Only the base Class Feature is indexed for this Class. Branch Features and their dependencies are not included yet.</span>
 </div>`;
}
onAction('change',{classPicture:readClassPicture});
onAction('click',{classPictureRemove:index=>setClassPicture(state.classes[Number(index)],'')});
