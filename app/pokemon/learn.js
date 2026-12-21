// The list of Abilities or Moves to choose from. It stays open, and each choice is saved at once.
// It also lists the Poké Edges (poke-edges.js) and the Features used on a Pokémon (features.js).
let learnKind='move',learnPaid=0;
const learnDialog=$('learnDialog');
const LEARN_TITLES={
 level:'Learned by Level',inherited:'Inheritance Moves',egg:'Egg Moves',heartScale:'Heart Scale Moves · natural',tm:'TM/HM Moves · taught',
 tutor:'Tutor Moves · taught',tmTutor:'TM/Tutor Moves · taught',later:'Later Levels',
 basic:'Basic Abilities',advanced:'Advanced Abilities',high:'High Abilities'
};
// learnPaid keeps the Tutor Points paid for TM Moves when the list opens: trying Moves in it costs nothing more.
function openLearnDialog(kind){
 learnKind=kind;
 learnPaid=pokemonLearning(pokemonView(selectedPokemon())).tutor.tm;
 const [title,placeholder]={
  move:['MOVES','Name, Type or class…'],ability:['ABILITIES','Name or keyword…'],pokeEdge:['POKÉ EDGES','Name or rules…'],
  feature:['FEATURES','Name, Class or rules…']
 }[kind];
 $('learnSearch').value='';
 $('learnEyebrow').textContent=title;
 $('learnSearch').placeholder=placeholder;
 $('learnHint').hidden=['pokeEdge','feature'].includes(kind);
 renderLearnDialog();
 $('learnList').scrollTop=0;
 learnDialog.showModal();
}
// The list keeps its place when it is drawn again.
function renderLearnDialog(){
 const pokemon=selectedPokemon(),view=pokemonView(pokemon),learning=pokemonLearning(view),list=$('learnList'),top=list.scrollTop;
 const search=$('learnSearch').value;
 $('learnTitle').textContent=pokemon.nickname||view.name;
 $('learnCount').textContent=learnCountText(view,learning);
 if(learnKind==='pokeEdge')list.innerHTML=edgeListMarkup(view,learning,search);
 else if(learnKind==='feature')list.innerHTML=featureListMarkup(view,learning,search);
 else list.innerHTML=learnListMarkup(learnKind,view,learning,search);
 list.scrollTop=top;
}
// What the Pokémon has left to spend: Moves, Tutor Points or Abilities.
function learnCountText(view,{moves,tutor,abilities}){
 if(learnKind==='move')return `${moves.count} / ${moves.limit} Moves, ${moves.taught} / ${moves.taughtLimit} from TMs and Tutors`;
 if(['pokeEdge','feature'].includes(learnKind))return `${tutor.left} of ${tutor.total} Tutor Points left`;
 return `${view.abilities.length} known, ${abilities.open.length} to choose at Level ${view.level}`;
}
function sameLearned(kind){return kind==='move'?(a,b)=>a.id===b.id:pokemonEngine.sameAbility;}

// ---------- The list

// What is known from another source comes first. The rest of the catalogue only answers a search.
function learnListMarkup(kind,view,{sources,options,moves,abilities,inherited},search=''){
 const isMove=kind==='move',known=isMove?moves.entries:abilities.entries,same=sameLearned(kind),query=search.trim().toLowerCase();
 const offered=learnedElements(kind,isMove?[...sources].map(([id,source])=>({id,...source})):options.map(option=>({...option,group:option.tier})));
 const others=known.filter(entry=>!offered.some(option=>same(option,entry)));
 const rest=query.length>1?unlistedElements(kind,offered,others):[];
 const section=(title,entries,note='')=>learnSection(kind,view,known,title,entries.filter(entry=>learnMatches(entry,query)),note);
 const groups=isMove?pokemonEngine.MOVE_GROUPS:Object.keys(pokemonEngine.ABILITY_TIERS);
 const listed=groups.map(group=>section(LEARN_TITLES[group],offeredInGroup(offered,group),learnGroupNote(group,isMove,view,inherited))).join('');
 const restTitle=isMove?'Other Moves of the rules':'Other Abilities of the rules';
 return section('From another source',others)+listed+section(restTitle,rest,'not in the lists of this species')
  ||'<p class="pokemon-panel-empty">Nothing has this name.</p>';
}
// The search looks in the name, the Type, the class and the keywords.
function learnMatches({element},query){
 const values=[element?.name,element?.type,element?.damageClass,...(element?.keywords||[])];
 return !query||values.some(value=>String(value||'').toLowerCase().includes(query));
}
// The elements of the rules that no list of the species offers, and that the Pokémon doesn't know.
function unlistedElements(kind,offered,others){
 return catalogFor(kind==='move'?'moves':'abilities').map(element=>({id:element.id,element}))
  .filter(entry=>!offered.some(({id})=>id===entry.id)&&!others.some(({id})=>id===entry.id));
}
// A list with its title, the number of rows shown and a note. It is left out when nothing in it answers the search.
function learnSection(kind,view,known,title,shown,note){
 if(!shown.length)return '';
 const rows=shown.map(entry=>learnRowMarkup(kind,entry,view,known)).join('');
 return `<h3>${esc(title)} <small>${esc(dotted(shown.length,note))}</small></h3><ul>${rows}</ul>`;
}
// Moves learned by Level are in the order of their Levels.
function offeredInGroup(offered,group){
 const entries=offered.filter(entry=>entry.group===group);
 return group==='level'||group==='later'?entries.sort((a,b)=>(Number(a.at)||0)-(Number(b.at)||0)):entries;
}
// What opens a list: the Inheritance Moves left (Core p. 213), the way to Egg Moves, or the Level of a tier of Abilities (Core p. 200).
function learnGroupNote(group,isMove,{level},inherited){
 if(group==='inherited')return `${inherited.count} / ${inherited.limit} at Level ${level}`;
 if(group==='egg')return 'only through its Inheritance Move List or a Feature';
 const tier=pokemonEngine.ABILITY_TIERS[group];
 return !isMove&&level<tier?`from Level ${tier}`:'';
}
// One Ability or Move to choose, with the button that adds or removes it. One given by something else can't be removed here.
function learnRowMarkup(kind,entry,view,known){
 const {element,note}=entry,isMove=kind==='move',same=sameLearned(kind),own=known.find(other=>same(other,entry));
 const detail=isMove?[element?.type,element?.damageClass,element?.frequency]:[element?.activation,note];
 const line=isMove?element&&pokemonMoveLine(element,view):element?.effect;
 // The origin is told when the title of the list doesn't: a Level, or a species before this one.
 const toldOrigin=entry.group==='level'||entry.group==='later'||entry.species&&entry.species!==view.species?.name;
 const facts=esc(dotted(toldOrigin?moveOrigin(entry,view):'',...detail));
 const text=`<div><p><strong>${learnedLink(kind,entry)}</strong> ${facts}</p><small>${esc(line||'')}</small></div>`;
 const giver=own?.ability||own?.source,action=giver?`<span class="learn-fixed">BY ${esc(giver)}</span>`:learnToggleButton(entry,own);
 return `<li class="learn-row ${isMove?typeClass(element?.type):''} ${own?'is-known':''}">${isMove?typeIcon(element?.type):''}${text}${action}</li>`;
}
function learnToggleButton(entry,own){
 const {id}=entry,choice=entry.choice||'',name=entry.element?.name||entry.name;
 return `<button type="button" class="pokemon-action ${own?'is-primary':''}" data-learn-toggle data-learn-id="${esc(id)}" `
  +`data-learn-name="${esc(name)}" data-learn-choice="${esc(choice)}" data-focus-key="learn-${esc(id+choice)}" aria-pressed="${Boolean(own)}" `
  +`aria-label="${esc(abilityName({...entry,name}))}">${own?'✓ KNOWN':'＋ LEARN'}</button>`;
}

// ---------- Choosing

// link: {id, name, choice}. An Ability is the same only with the same choice.
function toggleLearned(pokemon,kind,link){
 const field=kind==='move'?'moves':'abilities',list=pokemon[field];
 const same=entry=>(link.id?entry.id===link.id:entry.name===link.name)&&(entry.choice||'')===(link.choice||'');
 updatePokemon(pokemon.id,{[field]:list.some(same)?list.filter(entry=>!same(entry)):[...list,link]});
}
// The last Moves learned by Level, as many as there are free places.
function learnLatestMoves(pokemon){
 const {sources,moves}=pokemonLearning(pokemonView(pokemon)),known=new Set(moves.entries.map(({id})=>id));
 const fresh=pokemonEngine.latestMoves(sources,Infinity).filter(id=>!known.has(id)).slice(0,Math.max(0,moves.limit-moves.count));
 updatePokemon(pokemon.id,{moves:[...pokemon.moves,...fresh.map(id=>({id,name:listElement('move',{id}).name}))]});
}
// The button of a row adds or removes it, and keeps the focus once its list is drawn again.
function chooseLearned(button,kind,dialog,refresh){
 const {learnId:id,learnName:name,learnChoice:choice,focusKey}=button.dataset;
 toggleLearned(selectedPokemon(),kind,{id,name,choice});
 refresh();
 (dialog.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)||dialog.querySelector('button')).focus({preventScroll:true});
}
$('learnSearch').addEventListener('input',()=>{
 renderLearnDialog();
 $('learnList').scrollTop=0;
});
learnDialog.addEventListener('click',event=>{
 if(event.target===learnDialog||event.target.closest('[data-close-learn]'))learnDialog.close();
 const button=event.target.closest('button');
 if(!button)return;
 if('learnToggle' in button.dataset)chooseLearned(button,learnKind,learnDialog,renderLearnDialog);
 else if(clickPokeEdge(button,selectedPokemon())||clickFeatureUse(button,selectedPokemon()))renderLearnDialog();
});
learnDialog.addEventListener('change',event=>{if(changePokeEdge(event.target)||changeFeatureUse(event.target))renderLearnDialog();});
