/* PTU Pokémon (Core pp. 198-203): level, Stats, Hit Points and the places of a Trainer's Pokémon.
 * A Pokémon only stores what its Trainer or the GM chooses:
 *   {id, speciesId, speciesName, nickname, gender, shiny, nature, experience, statPoints: {HP: 2, …},
 *    vitamins: {item id: number used}, loyalty, heldItem, notes, damage, injuries}
 * A roster is {pokemon: [those records], party: [ids], storage: [ids]}: each Pokémon is in one of the two lists.
 */
(function(root){
  'use strict';
  const STATS=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
  const MAX_LEVEL=100,PARTY_LIMIT=6,VITAMIN_LIMIT=5,MAX_INJURIES=10;
  // A caught Pokémon usually starts at 2 (Core p. 210).
  const LOYALTY={min:0,max:6,start:2};
  const GENDERS=['','Male','Female'];
  const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
  const whole=(value,min,max,fallback=min)=>{const number=Math.floor(Number(value));return value!==''&&value!==null&&Number.isFinite(number)?Math.max(min,Math.min(max,number)):fallback;};
  const text=value=>typeof value==='string'?value:'';

  // chart: {level: Experience needed}, the table of p. 203.
  function experienceFor(chart,level){return Number(chart?.[whole(level,1,MAX_LEVEL)])||0;}
  function levelFor(chart,experience){
    let level=1;
    while(level<MAX_LEVEL&&experience>=experienceFor(chart,level+1))level++;
    return level;
  }
  // Where a Pokémon is between its Level and the next one. `next` is null at the highest Level.
  function progress(chart,experience){
    const level=levelFor(chart,experience),from=experienceFor(chart,level),next=level<MAX_LEVEL?experienceFor(chart,level+1):null;
    return {level,from,next,ratio:next===null?1:(experience-from)/(next-from)};
  }

  function statPoints(level){return level+10;}
  function abilitySlots(level){return 1+(level>=20?1:0)+(level>=40?1:0);}
  function hitPoints(level,hp){return level+hp*3+10;}
  // A Pokémon can't be healed above this with its Injuries (Core p. 250).
  function injuredHitPoints(max,injuries){return Math.max(0,Math.floor(max*(MAX_INJURIES-injuries)/MAX_INJURIES));}
  function currentHitPoints(max,{damage=0,injuries=0}){return Math.min(injuredHitPoints(max,injuries),max-damage);}
  // Every 5 points give +1, up to +6 (Core p. 234).
  function evasion(stats){
    const of=name=>Math.max(0,Math.min(6,Math.floor(stats[name]/5)));
    return {physical:of('Defense'),special:of('Special Defense'),speed:of('Speed')};
  }

  // A Nature that raises and lowers the same Stat changes nothing. HP changes by 1 and the others by 2, to a minimum of 1 (Core p. 198).
  function natureChanges(nature){
    if(!nature||nature.raise===nature.lower)return {};
    const amount=stat=>stat==='HP'?1:2;
    return {[nature.raise]:amount(nature.raise),[nature.lower]:-amount(nature.lower)};
  }
  /* Base, added and total value of each Stat. `raised` holds what Vitamins add to the Base Stats: it comes after the Nature,
   * as when a Pokémon evolves (Core p. 202). */
  function stats({baseStats={},nature,raised={},statPoints:points={}}){
    const changes=natureChanges(nature);
    return Object.fromEntries(STATS.map(name=>{
      const base=Math.max(1,(Number(baseStats[name])||0)+(changes[name]||0))+(raised[name]||0),added=whole(points[name],0,Infinity);
      return [name,{base,added,total:base+added}];
    }));
  }
  /* Base Relations Rule (Core p. 198): a Stat with a higher base must stay higher. Equal ones are free.
   * Returns each pair that breaks it, as {higher, lower}. */
  function relationProblems(values){
    return STATS.flatMap(higher=>STATS.filter(lower=>values[higher].base>values[lower].base&&values[higher].total<=values[lower].total).map(lower=>({higher,lower})));
  }
  // Rolling 2d6 for the raised and the lowered Stat gives each of the 36 Natures the same chance (Core p. 199).
  function rollNature(natures,random=Math.random){return natures[Math.floor(random()*natures.length)];}

  // ratio: the share of males, or a word for a species without male and female, such as Genderless.
  function genders(ratio){
    if(typeof ratio==='string')return [];
    return GENDERS.filter(gender=>gender==='Male'?ratio!==0:gender&&ratio!==100);
  }

  function normalizePokemon(saved,id){
    const counts=(source,limit)=>Object.fromEntries(Object.entries(isObject(source)?source:{}).map(([key,value])=>[key,whole(value,0,limit)]).filter(([,value])=>value));
    return {
      id,speciesId:text(saved.speciesId),speciesName:text(saved.speciesName),nickname:text(saved.nickname),
      gender:GENDERS.includes(saved.gender)?saved.gender:'',shiny:saved.shiny===true,nature:text(saved.nature),
      experience:whole(saved.experience,0,Number.MAX_SAFE_INTEGER),
      statPoints:Object.fromEntries(Object.entries(counts(saved.statPoints,MAX_LEVEL*2)).filter(([name])=>STATS.includes(name))),
      vitamins:counts(saved.vitamins,99),
      loyalty:whole(saved.loyalty,LOYALTY.min,LOYALTY.max,LOYALTY.start),heldItem:text(saved.heldItem),notes:text(saved.notes),
      damage:whole(saved.damage,0,99999),injuries:whole(saved.injuries,0,MAX_INJURIES)
    };
  }
  function nextId(pokemon){return `pokemon-${1+Math.max(0,...pokemon.map(({id})=>Number(/^pokemon-(\d+)$/.exec(id)?.[1])||0))}`;}
  // Repairs saved or imported data: one id for each Pokémon, and each one in a single place.
  function normalizeRoster({pokemon,party,storage}={}){
    const list=[];
    for(const saved of Array.isArray(pokemon)?pokemon:[]){
      if(!isObject(saved)||!(text(saved.speciesId)||text(saved.speciesName)))continue;
      const free=/^[\w-]+$/.test(text(saved.id))&&!list.some(({id})=>id===saved.id);
      list.push(normalizePokemon(saved,free?saved.id:nextId([...list,...pokemon.filter(isObject)])));
    }
    const left=new Set(list.map(({id})=>id)),take=ids=>(Array.isArray(ids)?ids:[]).filter(id=>left.delete(id));
    const inParty=take(party),stored=take(storage);
    return {pokemon:list,party:inParty.slice(0,PARTY_LIMIT),storage:[...stored,...inParty.slice(PARTY_LIMIT),...left]};
  }
  // A new Pokémon joins the party, or the storage when the party is full.
  function add(roster,pokemon){
    const entry=normalizePokemon(pokemon,nextId(roster.pokemon)),place=roster.party.length<PARTY_LIMIT?'party':'storage';
    return {...roster,pokemon:[...roster.pokemon,entry],[place]:[...roster[place],entry.id]};
  }
  function release(roster,id){
    const without=ids=>ids.filter(other=>other!==id);
    return {pokemon:roster.pokemon.filter(entry=>entry.id!==id),party:without(roster.party),storage:without(roster.storage)};
  }
  /* Moves a Pokémon to a place of the party or of the storage. An occupied place swaps the two Pokémon, and the first free one
   * receives it. Returns null when the move isn't possible. */
  function move(roster,id,list,index){
    const from=['party','storage'].find(name=>roster[name].includes(id)),occupant=roster[list]?.[index];
    if(!from||occupant===id)return null;
    if(occupant){
      const swapped=ids=>ids.map(other=>other===id?occupant:other===occupant?id:other);
      return {...roster,party:swapped(roster.party),storage:swapped(roster.storage)};
    }
    if(from===list||index!==roster[list]?.length||(list==='party'&&index>=PARTY_LIMIT))return null;
    return {...roster,[from]:roster[from].filter(other=>other!==id),[list]:[...roster[list],id]};
  }
  root.PTUPokemonEngine=Object.freeze({
    STATS:Object.freeze(STATS),MAX_LEVEL,PARTY_LIMIT,VITAMIN_LIMIT,MAX_INJURIES,LOYALTY:Object.freeze(LOYALTY),
    experienceFor,levelFor,progress,statPoints,abilitySlots,hitPoints,injuredHitPoints,currentHitPoints,evasion,natureChanges,stats,relationProblems,rollNature,genders,
    normalizeRoster,add,release,move
  });
})(typeof window!=='undefined'?window:globalThis);
