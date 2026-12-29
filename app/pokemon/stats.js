/* The Stats of a Pokémon as bars, in the dossier and in the window of a Level up, with what the Base Relations Rule leaves to each one:
 * “This order must be maintained when adding Stat Points.” (Core p. 198). Nothing is blocked: what would break it is marked. */

// ---------- Their order

// The order chosen by the player, for every Pokémon of this browser: by Base, unless they prefer the usual one.
const STAT_ORDER_KEY='ptu-pokemon-stat-order-v1';
const STAT_ORDERS={stat:'STAT ORDER',base:'BASE ORDER'};
let statOrder=savedStatOrder();
function savedStatOrder(){try{return localStorage.getItem(STAT_ORDER_KEY)==='stat'?'stat':'base';}catch{return 'base';}}
function chooseStatOrder(order){
 statOrder=order;
 // Without storage, the choice lasts as long as the page.
 try{localStorage.setItem(STAT_ORDER_KEY,order);}catch{}
 renderPokemonParty();
 if(!growthDialog.open)return;
 renderGrowthDialog();
 growthDialog.querySelector(`[data-stat-order="${order}"]`)?.focus();
}
function statOrderMarkup(){
 const button=([order,label])=>`<button type="button" data-stat-order="${order}" data-focus-key="stat-order-${order}" `
  +`aria-pressed="${statOrder===order}">${label}</button>`;
 return `<div class="stat-relations-head"><h4>BASE RELATIONS</h4><div class="stat-order" role="group" aria-label="Order of the Stats">`
  +`${Object.entries(STAT_ORDERS).map(button).join('')}</div></div>`;
}

// ---------- The bars

function statBarsMarkup(view){
 const {stats,used,points,relations}=view,highest=Math.max(15,...STAT_NAMES.map(stat=>stats[stat].total));
 const limits=pokemonEngine.relationLimits(stats,relations);
 const rows=list=>list.map(stat=>statRowMarkup(view,stat,{highest,limit:limits[stat]})+statFreedomMarkup(stat,relations)).join('');
 const body=statOrder==='stat'?rows(STAT_NAMES):statTiersMarkup(view,limits,rows);
 const total=`<p class="pokemon-stat-points ${used>points?'is-over':''}">STAT POINTS <strong>${used} / ${points}</strong></p>`;
 return `<div class="pokemon-stat-bars">${statOrderMarkup()}${body}${relationNoteMarkup(view,limits)}${total}</div>`;
}
// The Stats by Base, then those that the rules version leaves out of the Base Relations.
function statTiersMarkup({stats,relations:{freed,out}},limits,rows){
 const tiers=pokemonEngine.relationTiers(stats,STAT_NAMES.filter(stat=>!out.includes(stat)));
 const isLimited=tier=>Boolean(tier?.stats.some(stat=>limits[stat]));
 const inside=tiers.map((tier,index)=>{
  // Freed, a Stat holds nothing back: what limits the next Base is above it, so the arrow goes past it.
  const isOpen=tier.stats.every(stat=>freed[stat]),isPassed=isOpen&&isLimited(tiers[index+1]);
  return statTierMarkup(tier,rows,classNames('stat-tier',isLimited(tier)&&'is-limited',isOpen&&'is-open',isPassed&&'is-passed'));
 }).join('');
 if(!out.length)return inside;
 const outside=pokemonEngine.relationTiers(stats,out).map(tier=>statTierMarkup(tier,rows,'stat-tier is-open')).join('');
 return `${inside}<div class="stat-outside"><p class="stat-freedom">${gameIcon(iconName('interface','unlocked'))}`
  +`<strong>OUT OF THE BASE RELATIONS</strong> ${esc(rulesVersionName(state.rulesVersion))}</p>${outside}</div>`;
}
function statTierMarkup({base,stats},rows,look){
 return `<div class="${look}"><span class="stat-tier-base" title="Base ${base}, with the Nature and what raises it">`
  +`<span class="visually-hidden">Base</span>${base}</span><div class="stat-tier-rows">${rows(stats)}</div></div>`;
}
// Where a Stat stands under its limit: 'broken' over it, 'full' at it, '' when a point can be added. What a form changes doesn't count.
function relationStanding({base,added},limit){
 const own=base+added;
 return !limit||own<limit.max?'':own>limit.max?'broken':'full';
}
/* One Stat: the Base, the points added, then what a form changes. highest: what fills a bar.
 * limit: that of relationLimits(), null without one. */
function statRowMarkup({stats,nature,used,points},stat,{highest,limit}){
 const {base,added,changed,total}=stats[stat],change=pokemonEngine.natureChanges(nature)[stat]||0,standing=relationStanding(stats[stat],limit);
 const key=stat.toLowerCase().replace(' ','-'),label=stat.toUpperCase().replace('SPECIAL','SP.'),width=value=>barPercent(value/highest);
 const reason=limit?`${limit.by} has a higher Base and must stay above (Core p. 198)`:'';
 const step=(delta,verb,{disabled,breaks=false})=>`<button type="button" data-pokemon-stat="${stat}" `
  +`data-delta="${delta}" data-focus-key="${key}${delta}" ${breaks?`class="breaks-relation" title="${reason}"`:''} `
  +`aria-label="${verb} one point ${delta>0?'to':'from'} ${stat}${breaks?`: ${reason}`:''}" ${disabled?'disabled':''}>${delta<0?'−':'＋'}</button>`;
 const bar=`<i style="width:${width(Math.min(base,total))}"></i><i class="is-added" style="width:${width(Math.min(added,total-base))}"></i>`
  +(changed>0?`<i class="is-changed" style="width:${width(changed)}"></i>`:'')
  +(limit&&limit.max<highest?`<span class="pokemon-stat-limit" style="left:${width(limit.max)}"></span>`:'');
 const sum=`${base}${added?` + ${added}`:''}${changed?` ${changed>0?'+':'−'} ${Math.abs(changed)}`:''}`;
 const mark=change?changeMark(change,' by its Nature'):'';
 const look=classNames('pokemon-stat-row',`stat-${key}`,standing==='broken'&&'is-broken',standing==='full'&&'is-at-limit');
 const isSpent=used>=points,max=limit?`<span class="pokemon-stat-max" title="${reason}">MAX ${limit.max}</span>`:'';
 return `<div class="${look}"><strong>${label}${mark}</strong>${step(-1,'Remove',{disabled:!added})}`
  +`<span class="pokemon-stat-bar" aria-hidden="true">${bar}</span>${step(1,'Add',{disabled:isSpent,breaks:!isSpent&&Boolean(standing)})}`
  +`<b>${total}</b><small>${sum}</small>${max}</div>`;
}

// ---------- What is said about the relations

// Under a Stat, what changes the Base Relations for it, and by what. By Base, those left out of them are already under a heading.
function statFreedomMarkup(stat,{freed,inflated,out}){
 const isOut=out.includes(stat),said=(text,sources)=>`<p class="stat-freedom">${gameIcon(iconName('interface','unlocked'))}`
  +`<strong>${text}</strong> ${esc(sources.join(', '))}</p>`;
 if(isOut)return statOrder==='stat'?said('OUT OF THE BASE RELATIONS',[rulesVersionName(state.rulesVersion)]):'';
 return (freed[stat]?said('NO LONGER A LIMIT',freed[stat]):'')+(inflated[stat]?said('NOT LIMITED',inflated[stat]):'');
}

/* While points are left, which Stat to raise first: only the first limit reached, from the highest Base, as raising that one often opens
 * the others. What is already broken is reported with the problems. */
function relationNoteMarkup({stats,used,points},limits){
 if(used>=points)return '';
 const full=pokemonEngine.relationTiers(stats).flatMap(tier=>tier.stats).filter(stat=>relationStanding(stats[stat],limits[stat])==='full');
 if(!full.length)return '';
 const {by}=limits[full[0]],names=full.filter(stat=>limits[stat].by===by).join(', ');
 return `<p class="stat-relation-note">＋ ${names}: ${by} has a higher Base, so it must stay above. Raise it first.</p>`;
}
// Stats that break the Base Relations, after the Nature and what frees them (Core p. 198).
function relationProblemTexts({stats,relations}){
 return pokemonEngine.relationProblems(stats,relations)
  .map(({higher,lower})=>`Base Relations: ${higher} must stay higher than ${lower} (Core p. 198).`);
}

onAction('click',{statOrder:chooseStatOrder});
