/* Retraining on the sheet (Core p. 22): the RETRAINING section of the Level window lists the dated choices by Level, and its window
 * retrains one. The rules are in app/retraining.js; this file only draws them and passes the player's answers. */

const retrainDialog=$('retrainDialog');
// The Retraining open in the window: its choice, as retrainChoices() gave it, what can take its place (worked out once, as it
// judges the whole Trainer at that Level), the one chosen, the player's answer, and the search.
const retraining={choice:null,offer:[],pick:-1,confirmed:false,search:''};

// ---------- The section of the Level window

const RETRAIN_KINDS={classes:'Class',features:'Feature',edges:'Edge',stats:'Stat point'};
function retrainSectionMarkup(){
 const choices=retrainChoices(),{dated,total}=datedShare(),levels=[...new Set(choices.map(choice=>choice.level))];
 const rows=levels.map(level=>advanceList(`Level ${level}`,choices.map((choice,index)=>({choice,index}))
  .filter(({choice})=>choice.level===level).map(retrainRow))).join('');
 return '<section class="level-section"><h3>RETRAINING</h3>'
  +'<p class="advance-rule">You may spend 2 Trainer Experience to Retrain a Feature, 1 to Retrain an Edge, and 1 to move one Stat '
  +'Point to another Stat. <small>(Core p. 22)</small></p>'
  +advanceCounts([[`BANK ${experienceBank()} XP`],[`DATED CHOICES ${choices.length}`]])+rows
  +`<p class="advance-note">${dated} of ${total} choices are dated: those made while their Level was guided, after START CREATION `
  +'or LEVEL UP. The sheet checks their order, and only they are retrained here, as what replaces them takes their place. The '
  +'others count as made before them, and are changed in the tabs.</p></section>';
}
// A choice, with its cost, and its button or why it stays.
function retrainRow({choice,index}){
 const {cost,blockers,toCheck}=retrainStatus(choice),focus=`retrain-${index}`;
 const reasons=blockers.map(reason=>problemLine(`${capitalized(reason)}.`)).join('')
  +(toCheck.length?`<p class="advance-note">To check: ${esc(toCheck.join(', '))} may need it.</p>`:'');
 const button=blockers.length?'<span class="learn-fixed">LOCKED</span>'
  :`<button type="button" class="pokemon-action" data-retrain-open="${index}" data-focus-key="${focus}" `
  +`aria-label="Retrain ${esc(choice.name)}">↺ RETRAIN</button>`;
 return advanceRow({name:choice.name,facts:`${RETRAIN_KINDS[choice.type]} · ${cost} XP`,extra:reasons,button});
}
function capitalized(text){return text.charAt(0).toUpperCase()+text.slice(1);}

// ---------- The window

function openRetrain(index){
 const choice=retrainChoices()[Number(index)];
 if(!choice)return;
 Object.assign(retraining,{choice,offer:retrainReplacements(choice),pick:-1,confirmed:false,search:''});
 levelDialog.close();
 renderRetrainDialog();
 retrainDialog.showModal();
}
// Drawn again after each answer. The focus stays where it was, as in the CREATION window.
function renderRetrainDialog(){
 const {choice,confirmed}=retraining,key=document.activeElement?.dataset?.focusKey,question=retrainQuestion(choice);
 const {cost}=retrainStatus(choice),chosen=retraining.offer[retraining.pick];
 $('retrainTitle').textContent=`${choice.name} · Level ${choice.level}`;
 const rules=question.rules.map(rule=>`<p class="advance-rule">${esc(rule)} <small>(Core p. ${question.page})</small></p>`).join('');
 $('retrainContent').innerHTML=rules
  +`<label class="check-field"><input type="checkbox" data-retrain-confirm data-focus-key="confirm" ${confirmed?'checked':''}> `
  +`${esc(question.ask)}</label>`
  +`<h4 class="advance-list-title">What takes its place at Level ${choice.level}</h4>`
  +'<label class="form-field advance-search"><span>SEARCH</span><input type="search" data-retrain-search data-focus-key="search" '
  +`placeholder="Name, category or text" value="${esc(retraining.search)}" autocomplete="off"></label>`
  +replacementList()
  +`<footer class="window-actions"><span class="advance-note">The bank holds ${experienceBank()} XP.</span>`
  +'<button type="button" data-retrain-back>BACK</button>'
  +`<button type="button" class="is-primary" data-retrain-apply ${confirmed&&chosen?'':'disabled'}>RETRAIN · ${cost} XP</button></footer>`;
 if(key)retrainDialog.querySelector(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({preventScroll:true});
}
function replacementList(){
 const rows=retraining.offer.map((one,index)=>({one,index})).filter(({one})=>matchesRetrainSearch(one)).map(replacementRow);
 if(rows.length)return `<ul class="learn-rows">${rows.join('')}</ul>`;
 return `<p class="advance-note">${retraining.offer.length?'Nothing matches this search.':'Nothing could take its place at that Level.'}</p>`;
}
// A replacement, with the rules a click away, and CHOOSE or CHOSEN.
function replacementRow({one,index}){
 const item=replacementItem(one),isChosen=index===retraining.pick;
 const button=`<button type="button" class="${classNames('pokemon-action',isChosen&&'is-primary')}" data-retrain-pick="${index}" `
  +`data-focus-key="pick-${index}" aria-pressed="${isChosen}">${isChosen?'✓ CHOSEN':'CHOOSE'}</button>`;
 return advanceRow({
  id:one.type==='classes'?classRootFeature(item)?.id:item?.id,name:one.name,facts:`${replacementKind(one,item)}${checkNote(one.check)}`,
  text:item&&one.type!=='classes'?rulesText(item):item?.description||'',button
 });
}
function replacementItem({type,id}){
 if(type==='stats')return null;
 return type==='features'?listFeature(id):catalogFor(type).find(element=>element.id===id);
}
function replacementKind(one,item){
 if(one.type==='stats')return 'Stat';
 if(one.type==='classes')return 'Class';
 if(one.entry)return 'One more Rank';
 if(one.classEntry)return classLabel(one.classEntry);
 return item?.category||'Edge';
}
function matchesRetrainSearch(one){
 const query=retraining.search.trim().toLowerCase(),item=replacementItem(one);
 return !query||[one.name,item?.category,item&&rulesText(item)].some(text=>String(text||'').toLowerCase().includes(query));
}
// The bank pays, the replacement takes the place, and the Level window shows what is dated now.
function applyRetraining(){
 const {choice,offer,pick,confirmed}=retraining,refusal=retrain(choice,offer[pick],{confirmed});
 if(refusal){alert(refusal);return;}
 retrainDialog.close();
 openLevel();
}
function backToLevel(){
 retrainDialog.close();
 openLevel();
}

onAction('click',{
 retrainOpen:openRetrain,
 retrainPick:index=>{retraining.pick=Number(index);renderRetrainDialog();},
 retrainApply:applyRetraining,
 retrainBack:backToLevel,
 closeRetrain:()=>retrainDialog.close()
});
onAction('change',{retrainConfirm:(_,{checked})=>{retraining.confirmed=checked;renderRetrainDialog();}});
onAction('input',{retrainSearch:(_,{value})=>{retraining.search=value;renderRetrainDialog();}});
retrainDialog.addEventListener('click',({target})=>{if(target===retrainDialog)retrainDialog.close();});
