/* The Contest Stats of the selected Pokémon and the Poffins it ate (Core p. 262), in a panel under its dossier: inside it, unfolding
 * the panel would stretch the scenery. Contests aren't the heart of the game: it is folded as long as nothing uses it (decided by the user). */

// What the player folded or opened, by the id of the Pokémon. Never saved.
const contestFolds=new Map();
function isContestOpen({pokemon,contest:{eaten,stats}}){
 return contestFolds.get(pokemon.id)??(eaten>0||stats.some(({given})=>given>0));
}
function foldContest(){
 const view=pokemonView(selectedPokemon());
 contestFolds.set(view.pokemon.id,!isContestOpen(view));
 renderPokemonParty();
}
function contestMarkup(view){
 const isOpen=isContestOpen(view);
 return `<h2 class="pokemon-card-title">
  <button type="button" data-contest-fold aria-expanded="${isOpen}" data-focus-key="contest-fold">
   CONTEST STATS ${poffinGaugeMarkup(view.contest)}</button></h2>
  ${isOpen?contestStatsMarkup(view.contest):''}`;
}
// How many Poffins it ate, read while the panel is folded.
function poffinGaugeMarkup({eaten,limit}){
 return `<span class="poffin-gauge${eaten>limit?' is-over':''}">POFFINS <strong>${eaten} / ${limit}</strong>`
  +`${contestDice('poffin',Math.min(eaten,limit))}${contestDice('free',Math.max(0,limit-eaten))}</span>`;
}
// Marks for a number of dice. from: where they come from, which gives their colour.
function contestDice(from,count){return `<i class="contest-die is-${from}" aria-hidden="true"></i>`.repeat(count);}
function contestStatsMarkup({stats}){
 const givers=[...new Set(stats.flatMap(({givenBy})=>givenBy))];
 const legend=[['stat','Combat Stat'],['poffin','Poffins'],...givers.map(name=>['given',name])];
 return `<div class="contest-stats"><div class="contest-tiles">${stats.map(contestStatMarkup).join('')}</div>
  <div class="contest-legend">${legend.map(([from,label])=>`<span>${contestDice(from,1)} ${esc(label)}</span>`).join('')}</div></div>`;
}
// A tile, or a line where the panel is narrow: the styles place its parts.
function contestStatMarkup({name,stat,total,eaten,fromStat,fromPoffins,given,givenBy,dice}){
 const step=(delta,label)=>`<button type="button" data-poffin="${name}" data-delta="${delta}" data-focus-key="poffin-${name}${delta}" `
  +`aria-label="${label} ${name} Poffin" ${eaten+delta<0?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 const from=[[fromStat,stat],[fromPoffins,'Poffins'],[given,givenBy.join(', ')]];
 const sources=from.filter(([count])=>count).map(([count,source])=>`${count} from ${source}`);
 return `<div class="contest-stat is-${name.toLowerCase()}"><strong>${name.toUpperCase()}</strong>
  <small>${esc(STAT_LABELS[stat])} ${total}</small>
  <span class="contest-dice" title="${esc(sources.join(', '))}">${contestDice('stat',fromStat)}${contestDice('poffin',fromPoffins)}`
  +`${contestDice('given',given)}</span>
  <span class="counter-steps">${step(-1,'Remove a')}<b>${eaten}</b>${step(1,'Give a')}</span>
  <b class="contest-total">${dice}<small>d6</small></b></div>`;
}
// Poffins past the limit have no effect. Nothing is blocked.
function contestProblems({contest:{eaten,limit}}){
 return eaten>limit?[`${eaten} Poffins eaten. Only ${limit} have an effect (Core p. 262).`]:[];
}
function stepPoffin(pokemon,name,delta){
 updatePokemon(pokemon.id,{poffins:{...pokemon.poffins,[name]:(pokemon.poffins[name]||0)+delta}});
}
onAction('click',{
 contestFold:foldContest,
 poffin:(name,{dataset})=>stepPoffin(selectedPokemon(),name,Number(dataset.delta))
});
