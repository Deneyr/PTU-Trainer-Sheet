// The Classes tab: one tab for each Class of the Trainer, and the card of the selected one.

let selectedClassIndex=0;
const ELEMENTAL_TYPES=[
 'Bug','Dark','Dragon','Electric','Fairy','Fighting','Fire','Flying','Ghost','Grass','Ground','Ice','Normal','Poison','Psychic','Rock','Steel','Water'
];
const CLASS_ICON_MAP={
 'ace trainer':'🎖','capture specialist':'🎯','commander':'⚔','coordinator':'🎭','hobbyist':'🧩','mentor':'🧭',
 'cheerleader':'📣','duelist':'⚔️','enduring soul':'🛡','juggler':'🤹','rider':'🏇','taskmaster':'📋','trickster':'🃏',
 'stat ace':'📈','style expert':'💠','type ace':'🔷',
 'chef':'🍳','chronicler':'📜','fashionista':'👑','researcher':'🔬','survivalist':'🌲',
 'athlete':'🏃','dancer':'💃','hunter':'🏹','martial artist':'🥋','musician':'🎼','provocateur':'🎤','rogue':'🗡','roughneck':'🥊','tumbler':'🤸',
 'aura guardian':'✨','channeler':'🔮','hex maniac':'☠️','ninja':'🥷','oracle':'👁','sage':'📖','telekinetic':'🌀','telepath':'🧠','warper':'🪄',
 'berserker':'🪓','rune master':'ᚱ','arcanist':'⚗️','fortress':'🏰','marksman':'🏹','skirmisher':'💨','swarmlord':'🐝',
 'shade caller':'🌑','herald of pride':'🦚','spark master':'⚡','glamour weaver':'🪡','fire bringer':'🔥','wind runner':'🌬',
 'apparition':'👻','druid':'🍃','earth shaker':'⛰','frost touched':'❄️','prism':'🌈','miasmic':'☣️','stone warrior':'🪨',
 'steelheart':'⚙️','maelstrom':'🌊'
};
function classIcon(item){
 const isIntroductory=String(item?.group||item?.category||'').toLowerCase().includes('intro');
 return CLASS_ICON_MAP[String(item?.name||'').toLowerCase()]||(isIntroductory?'✦':'◈');
}

function drawClasses(entries){
 if(!entries.some(({index})=>index===selectedClassIndex))selectedClassIndex=entries[0]?.index||0;
 const selected=entries.find(({index})=>index===selectedClassIndex);
 $('classTabs').innerHTML=`<div class="class-tabs-track" role="tablist" aria-label="Selected Classes">${entries.map(classTab).join('')}
  <button type="button" class="class-add-tab" data-add-class><span>＋</span><strong>ADD CLASS</strong></button>
 </div>`;
 $('classesList').innerHTML=selected?entryCard(selected,selected.item?classContent(selected):''):`<div class="class-tabs-empty">
  <span>＋</span><strong>NO CLASS SELECTED</strong><small>Add a Class to begin building this Trainer specialization.</small>
 </div>`;
}
// What prevents a Class, besides its prerequisites: as the lines of “missing”.
function classProblems({entry,item,tooEarly,statMissing}){
 return [
  tooEarly&&`Trainer Level ${requiredLevel(item)}`,classChoiceIssue(item,entry),statMissing&&'Choose the Stat increased by this Class Feature'
 ].filter(Boolean);
}
// What a Class meets: “invalid”, “review”, or “met”.
function classStatus(judged){
 if(isUnmet(judged)||classProblems(judged).length)return 'invalid';
 return needsReview(judged)?'review':'met';
}
function classNumber(index){return String(index+1).padStart(2,'0');}

function classTab(judged){
 const {entry,index,item,outOfRules}=judged,isSelected=index===selectedClassIndex;
 const status=outOfRules?'invalid':classStatus(judged),mark={invalid:'!',review:'?',met:item?'●':'＋'}[status];
 // Long names are cut, so the specialization has its own line.
 const specialization=specializationNames(entry).join(', ').toUpperCase(),unknown=outOfRules?'NOT IN THESE RULES':'SELECT A CLASS';
 const detail=item?specialization||`CLASS ${classNumber(index)}`:unknown;
 const look=classNames('class-select-tab',isSelected&&'is-active',status==='invalid'&&'is-invalid',needsReview(judged)&&'needs-review');
 return `<div class="class-tab-item">
  <button type="button" role="tab" id="class-tab-${index}" class="${look}" data-class-tab="${index}"
   aria-controls="classesList" aria-selected="${isSelected}">
   <span class="class-tab-emblem">${classIcon(item)}</span>
   <span class="class-tab-copy"><strong>${esc(item?.name||entry.name||'NEW CLASS')}</strong><small>${esc(detail)}</small></span>
   <span class="class-tab-status" aria-hidden="true">${mark}</span>
  </button>
  <button type="button" class="class-tab-remove" data-remove="classes" data-index="${index}"
   aria-label="Remove ${esc(item?.name||'Class slot')}" title="Remove Class">×</button>
 </div>`;
}
function classCardHeader(judged){
 const {index,item}=judged,number=classNumber(index);
 return `<div class="class-entry-header">
  <span class="class-header-emblem" aria-hidden="true">${classIcon(item)}</span>
  <div class="class-header-copy">
   <span class="class-header-index">${number}</span>
   <small>ACTIVE CLASS ${number} · ${esc(classGroup(item))}</small>${entryName(judged)}
  </div>${removeButton(judged)}
 </div>`;
}
function classGroup(item){return item?.group||item?.category||'SPECIALIZATION';}

function classContent(judged){
 const {entry,index,item}=judged,page=pageReference({source:item.source,sourcePage:item.classFeaturePage}).toUpperCase();
 return `<div class="class-card-meta"><span>${esc(classGroup(item))}</span><span>${esc(page)}</span></div>
  ${classPresentation(item,entry)}
  ${statChoiceControl(item,entry,'classes',index)}${choiceControl(item,entry,'classes',index)}
  ${classRequirements(judged)}${classSourceNote(item)}${levelWarning(judged)}${classCoverageNote(item)}
  <div class="class-tree-shell">${renderClassTree(item,index)}</div>`;
}
function classPresentation(item,entry){
 const line=(label,text)=>`<div class="class-card-skills"><span>${label}</span><strong>${esc(text)}</strong></div>`;
 const roles=Object.entries(item.roles||{}).map(([role,points])=>`${role} ${points}/5`).join(' · ');
 const chosenSkills=classChoiceOptions(item,entry).flatMap(option=>option.skills||[]);
 const skills=chosenSkills.join(', ')||item.skillsLabel||(item.skills||[]).join(', ');
 return `${item.description?`<p class="class-card-description">${esc(item.description)}</p>`:''}
  ${item.introduction?`<details class="class-introduction"><summary>ABOUT THIS CLASS</summary><p>${esc(item.introduction)}</p></details>`:''}
  ${line('ROLES',roles)}${skills?line('ASSOCIATED SKILLS',skills):''}${optionSkillsMap(item)}`;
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
 const {item,check}=judged;
 const [look,text]={
  invalid:['unmet','REQUIREMENTS NOT MET'],review:['review','MANUAL REVIEW REQUIRED'],met:['met','REQUIREMENTS MET']
 }[classStatus(judged)];
 const missing=[...(check.missing||[]),...classProblems(judged)];
 return `<div class="class-card-prereq">
  <span>ENTRY REQUIREMENTS</span><strong>${esc(item.prerequisites||'None')}</strong>
  <span class="class-requirement-status ${look}">${text}</span>
  ${missingPrerequisiteMarkup({missing})}${prerequisiteReviewMarkup(check)}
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
