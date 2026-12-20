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
