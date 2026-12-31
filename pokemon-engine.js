/* PTU Pokémon (Core pp. 198-203): level, Stats, Hit Points, Abilities, Moves and the places of a Trainer's Pokémon.
 * A Pokémon only stores what its Trainer or the GM chooses:
 *   {id, speciesId, speciesName, nickname, gender, shiny, nature, experience, statPoints: {HP: 2, …},
 *    vitamins: {item id: number used}, suppressants: {Stat: number used}, poffins: {Contest Stat: number eaten}, loyalty, heldItem, notes, image (https address of a picture chosen by the player), damage, injuries,
 *    abilities: [{id, name, choice}], moves: [{id, name}], pokeEdges: [{id, name, rank, choice, species, granted}],
 *    form and formAbility: the form of this Scene, by its name in the species, and the Ability ("id|choice") that replaces one it already had,
 *    trained: whether it had its Experience Training today,
 *    seenLevel: the Level up to which its player saw what its Levels bring, or 0 when nothing is left to see (seenFrom()),
 *    inheritance: [{id, name}], its Inheritance Move List, and firstInheritance: the Level of the first one it can learn,
 *    features: [{id, name, choice, choice2}], the Features used on it,
 *    tmPoints and otherPoints: Tutor Points spent on TMs and in any other way, skills: {Skill the GM assigned: roll},
 *    background: {name, raised: [Skills], lowered: [Skills]}}
 * An egg is {id, speciesId, speciesName, source: id of the Edge or Feature that made it, parents: their names, inheritance: [{id, name}],
 *    level on hatching, hatchDays (0 when unknown), days already spent, warmer: whether it is in an Egg Warmer}.
 * A roster is {pokemon: [those records], party: [ids], storage: [ids]}: each Pokémon is in one of the two lists.
 */
(function(root){
  'use strict';
  const STATS=['HP','Attack','Defense','Special Attack','Special Defense','Speed'];
  const MAX_LEVEL=100,PARTY_LIMIT=6,VITAMIN_LIMIT=5,MAX_INJURIES=10,MOVE_LIMIT=6,TAUGHT_LIMIT=3;
  // A caught Pokémon usually starts at 2, and most of those hatched from eggs at 3 (Core pp. 210-211).
  const LOYALTY={min:0,max:6,start:2,hatched:3};
  const FIRST_INHERITANCE=20;
  const SKILL_ROLL=/^[1-6]d6([+-]\d+)?$/;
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
  // Every 5 points give +1, up to +6. Abilities such as Instinct add to it, up to +9 from all sources (Core p. 234).
  function evasion(stats,bonus=0){
    const of=name=>Math.max(0,Math.min(9,Math.min(6,Math.floor(stats[name]/5))+bonus));
    return {physical:of('Defense'),special:of('Special Defense'),speed:of('Speed')};
  }

  // A Nature that raises and lowers the same Stat changes nothing. HP changes by 1 and the others by 2, to a minimum of 1 (Core p. 198).
  function natureChanges(nature){
    if(!nature||nature.raise===nature.lower)return {};
    const amount=stat=>stat==='HP'?1:2;
    return {[nature.raise]:amount(nature.raise),[nature.lower]:-amount(nature.lower)};
  }
  // The flavor a Pokémon likes and the one it dislikes, from its Nature (Core p. 200). A neutral one has no preference.
  const FLAVORS={HP:'Salty',Attack:'Spicy',Defense:'Sour','Special Attack':'Dry','Special Defense':'Bitter',Speed:'Sweet'};
  function flavors(nature){return nature&&nature.raise!==nature.lower?{likes:FLAVORS[nature.raise],dislikes:FLAVORS[nature.lower]}:null;}
  /* Base, added and total value of each Stat. `raised` holds what changes the Base Stats (raisedBaseStats()): it comes after the Nature,
   * as when a Pokémon evolves (Core p. 202). Neither the Nature nor the Suppressants take one under 1. */
  function stats({baseStats={},nature,raised={},statPoints:points={}}){
    const changes=natureChanges(nature);
    return Object.fromEntries(STATS.map(name=>{
      const natural=Math.max(1,(Number(baseStats[name])||0)+(changes[name]||0)),base=Math.max(1,natural+(raised[name]||0)),added=whole(points[name],0,Infinity);
      return [name,{base,added,total:base+added}];
    }));
  }
  /* Base Relations Rule (Core p. 198): a Stat with a higher base must stay higher. Equal ones are free.
   * rules: what changes it for a Pokémon, each part being optional:
   *   freed: the Stats that don't need to stay higher any more (Attack Conflict, Core p. 204), with what frees them: {stat: [names]}
   *   inflated: those that may go above the others (Stat Ace, Core p. 112), the same way
   *   out: the Stats that the rules version leaves out: they hold nothing back, and nothing holds them back
   * The rule is about the points: what a form of the Scene changes doesn't count (Core p. 206). */
  function mustStayAbove(values,higher,lower,{freed={},inflated={},out=[]}){
    return !out.includes(higher)&&!out.includes(lower)&&!freed[higher]&&!inflated[lower]&&values[higher].base>values[lower].base;
  }
  // The Stats that one holds back: they must stay under it.
  function heldBackBy(values,stat,rules={}){return STATS.filter(lower=>mustStayAbove(values,stat,lower,rules));}
  function withPoints({base,added}){return base+added;}
  // Remembers what frees or raises a Stat, once by name: a Feature can come from the Trainer and from the gear.
  function addSource(sources,stat,name){if(!sources[stat]?.includes(name))sources[stat]=[...(sources[stat]||[]),name];}
  // Each pair that breaks the rule, as {higher, lower}.
  function relationProblems(values,rules={}){
    const isBroken=(higher,lower)=>withPoints(values[higher])<=withPoints(values[lower]);
    return STATS.flatMap(higher=>heldBackBy(values,higher,rules).filter(lower=>isBroken(higher,lower)).map(lower=>({higher,lower})));
  }
  /* How far each Stat can be raised for now, as {max, by}: `by` is the lowest of the Stats that must stay above it.
   * null for a Stat that nothing limits. */
  function relationLimits(values,rules={}){
    return Object.fromEntries(STATS.map(stat=>{
      const above=STATS.filter(higher=>mustStayAbove(values,higher,stat,rules));
      const [by]=above.sort((a,b)=>withPoints(values[a])-withPoints(values[b]));
      return [stat,by?{max:withPoints(values[by])-1,by}:null];
    }));
  }
  // The Stats by Base, from the highest, as [{base, stats}]: equal ones are together. names: those to sort.
  function relationTiers(values,names=STATS){
    const bases=[...new Set(names.map(stat=>values[stat].base))].sort((a,b)=>b-a);
    return bases.map(base=>({base,stats:names.filter(stat=>values[stat].base===base)}));
  }
  // Rolling 2d6 for the raised and the lowered Stat gives each of the 36 Natures the same chance (Core p. 199).
  function rollNature(natures,random=Math.random){return natures[Math.floor(random()*natures.length)];}

  // ratio: the share of males, or a word for a species without male and female, such as Genderless.
  function genders(ratio){
    if(typeof ratio==='string')return [];
    return GENDERS.filter(gender=>gender==='Male'?ratio!==0:gender&&ratio!==100);
  }

  // Level at which each tier of Abilities opens: one more Ability each time, of this tier or of a lower one (Core p. 200).
  const ABILITY_TIERS={basic:1,advanced:20,high:40};
  const sameAbility=(a,b)=>a.id===b.id&&(a.choice||'')===(b.choice||'');
  // The Abilities of one place of an entry: it may let choose between two.
  function placeOptions(entry,tier,note=''){
    if(typeof entry==='string')return [{id:entry,choice:'',tier,note}];
    return entry.options?entry.options.flatMap(option=>placeOptions(option,tier,entry.note)):[{id:entry.ability,choice:entry.choice||'',tier,note}];
  }
  // Every Ability a species can have, as {id, choice, tier, note}.
  function abilityOptions(abilities={}){
    const all=Object.keys(ABILITY_TIERS).flatMap(tier=>(abilities[tier]||[]).flatMap(entry=>placeOptions(entry,tier)));
    return all.filter((option,index)=>all.findIndex(other=>sameAbility(other,option))===index);
  }
  /* Gives each known Ability of the species a slot of its Level. Those that don't fit one must come from a Feature or another effect.
   * An Ability outside the lists of the species, or given by a Poké Edge (`source`), has no tier and uses no slot.
   * `extra`: more slots, for any Ability open at this Level (Ability Mastery, Core p. 204). A species with a single Basic Ability fills them with
   * an Advanced one before Level 20 (Fossil Restoration, Core p. 146). */
  function abilityPlan(options,known,level,extra=0){
    const tiers=Object.keys(ABILITY_TIERS),opened=tiers.slice(0,abilitySlots(level)),free=[...opened,...Array(extra).fill(opened.length<2&&options.filter(({tier})=>tier==='basic').length===1?'advanced':opened.at(-1))],entries=known.map(ability=>({...ability,tier:ability.source?'':options.find(option=>sameAbility(option,ability))?.tier||'',fits:true}));
    for(const tier of tiers)for(const entry of entries.filter(other=>other.tier===tier)){
      const slot=free.findIndex(place=>tiers.indexOf(place)>=tiers.indexOf(tier));
      if(slot<0)entry.fits=false;else free.splice(slot,1);
    }
    return {entries,open:free};
  }

  /* Where a Pokémon learns a Move, the best way first. Moves learned by Level, inherited ones and Heart Scale Moves, marked (N), are natural;
   * those of TMs and Tutors are taught (Core p. 200). An Egg Move only comes from the Inheritance Move List (Core p. 213) or from a Feature,
   * so any other way is better. `later` is a Level it hasn't reached. */
  const MOVE_GROUPS=['level','inherited','heartScale','tm','tutor','tmTutor','egg','later'],TAUGHT=['tm','tutor','tmTutor'];
  const MOVE_LISTS={egg:'eggMoves',heartScale:'heartScaleMoves',tm:'tmMoves',tutor:'tutorMoves',tmTutor:'tmTutorMoves'};
  /* family: the species, then those it evolved from, whose Moves it may have kept.
   * Returns a Map: Move id → {group, at, species, also}, where `at` is the Level, or Evo for a Move learned on evolving, and `also` holds the
   * other groups that have it. */
  function moveSources(family,level){
    const sources=new Map(),add=(id,source)=>{
      const known=sources.get(id),{also:before=[],...best}=known&&MOVE_GROUPS.indexOf(source.group)>=MOVE_GROUPS.indexOf(known.group)?known:{...source,also:known?.also};
      const also=[...new Set([...before,source.group,known?.group])].filter(group=>group&&group!==best.group);
      sources.set(id,{...best,...(also.length&&{also})});
    };
    for(const species of family){
      for(const [at,ids] of Object.entries(species.levelUpMoves||{}))for(const id of ids)add(id,{group:at==='Evo'||Number(at)<=level?'level':'later',at,species:species.name});
      for(const [group,list] of Object.entries(MOVE_LISTS))for(const id of species[list]||[])add(id,{group,species:species.name});
    }
    return sources;
  }
  // Inheritance Moves a Pokémon can have learned: one at Level 20 and every 10 Levels after (Core p. 213). first: the Level of the first one.
  function inheritanceLimit(level,first=FIRST_INHERITANCE){return Math.max(level<FIRST_INHERITANCE?0:Math.floor(level/10)-1,level>=first?1:0);}
  /* The same sources with those of the Inheritance Move List. known: ids of the Moves learned in the usual way. A Move of the list is inherited
   * while its Level allows one more; those that nothing else teaches come first, and the others keep their own way. */
  function inheritMoves(sources,inheritance,known,limit){
    const all=new Map(sources),open=inheritance.filter(({id})=>id&&sources.get(id)?.group!=='level'),others=({id})=>['egg','later',undefined].includes(sources.get(id)?.group)?0:1;
    const learned=open.filter(({id})=>known.includes(id)).sort((a,b)=>others(a)-others(b)),inherited=learned.slice(0,limit);
    for(const move of open){
      const {group,also=[]}=sources.get(move.id)||{};
      if(!learned.includes(move)||inherited.includes(move))all.set(move.id,{group:'inherited',also:[group,...also].filter(Boolean)});
      else if(!group||group==='later')all.set(move.id,{group:'egg'});
    }
    return all;
  }
  // What the child inherits: the Egg Moves of its species, and those a TM teaches it, that either parent knows (Core p. 213).
  function inheritanceList(child,known){const open=['eggMoves','tmMoves','tmTutorMoves'].flatMap(list=>child?.[list]||[]);return [...new Set(known)].filter(id=>open.includes(id));}

  /* The Moves of a Pokémon with where each one comes from. `connected` holds those that an Ability with Connection teaches, as {id, name, ability, free}:
   * they can't be forgotten, and take a place unless they are free (Core pp. 204, 310). `count` is the number of places taken.
   * `lessons` holds the Moves a Feature taught: Map id → {feature, natural}. A Feature that asks for Tutor Points is a Tutor, until the
   * Pokémon can learn the Move naturally (Core p. 200). `free`: other Moves without a place. */
  function movePlan(sources,known,connected=[],lessons=new Map(),free=[]){
    const entries=[...connected,...known.filter(move=>!connected.some(other=>other.id===move.id))].map(move=>{
      if(move.ability)return move;
      const source=sources.get(move.id),lesson=lessons.get(move.id),natural=source&&['level','inherited','heartScale'].includes(source.group)||lesson?.natural;
      return {...move,...source,...(free.includes(move.id)&&{free:true}),...(lesson&&{feature:lesson.feature}),taught:lesson?!natural:TAUGHT.includes(source?.group)};
    });
    return {entries,count:entries.filter(({free:without})=>!without).length,taught:entries.filter(({taught})=>taught).length};
  }
  // The last Moves learned by Level, the latest first.
  function latestMoves(sources,count){
    const level=({at})=>at==='Evo'?0:Number(at);
    return [...sources].filter(([,{group}])=>group==='level').sort(([,a],[,b])=>level(b)-level(a)).slice(0,count).map(([id])=>id);
  }
  /* A damaging Move of the Type of its user has +2 Damage Base (Core p. 236). Some Moves have no fixed Damage Base, and those of a Weapon
   * never have STAB (Core p. 287). types: those of the user, none for a Trainer.
   * given: [{types, moves}], the Types and the ids of the Moves that its Features and Abilities give STAB on. */
  function damageBase(move,types,given=[]){
    const canHave=typeof move.damageBase==='number'&&!move.weaponRank;
    const stab=canHave&&[{types},...given].some(on=>Boolean(on.types?.includes(move.type)||on.moves?.includes(move.id)));
    return {value:stab?move.damageBase+2:move.damageBase,stab};
  }

  // Breeding (Core p. 213). The egg is of the species of the female on 5 or more on 1d20, and of the male on 4 or less.
  function rollDie(sides,random=Math.random){return 1+Math.floor(random()*sides);}
  function eggParent(roll){return roll>=5?'mother':'father';}
  // Gender for 1d100: female up to the share of females of the species. '' for a species without genders.
  function rolledGender(ratio,roll){return genders(ratio).length?roll<=100-ratio?'Female':'Male':'';}
  function rolledShiny(roll){return roll===1||roll===100;}
  /* Whether two Pokémon can breed, as {genders, groups}: true, false, or null when a gender isn't known. mother and father: {species, gender}.
   * The Ditto Egg Group breeds with any other Pokémon, as either the male or the female (Pokédex p. 8). */
  const HERMAPHRODITE='Hermaphrodite',NO_EGGS='Undiscovered';
  function breedingNeeds(mother,father){
    const groups=({species})=>species.eggGroups.filter(group=>group!==NO_EGGS),ditto=[mother,father].some(parent=>groups(parent).includes('Ditto'));
    const fits=({species,gender},wanted)=>species.genderRatio===HERMAPHRODITE||(genders(species.genderRatio).length>0&&(gender?gender===wanted:null)),both=[fits(mother,'Female'),fits(father,'Male')];
    return {genders:ditto||(both.includes(false)?false:both.includes(null)?null:true),groups:ditto||groups(mother).some(group=>groups(father).includes(group))};
  }
  // A day goes by for the eggs. speed: days that one in an Egg Warmer counts for (Core p. 298).
  function ageEggs(eggs,speed){return eggs.map(egg=>({...egg,days:egg.days+(egg.warmer?speed:1)}));}

  // 1 Tutor Point on hatching, then 1 at each Level divisible by 5 (Core p. 202).
  function tutorPoints(level){return 1+Math.floor(level/5);}
  // What a Pokémon gains between two Levels (Core p. 202). `abilities` holds the tiers that open.
  function levelGains(species,from,to){
    const gained=level=>level>from&&level<=to;
    return {
      statPoints:statPoints(to)-statPoints(from),tutorPoints:tutorPoints(to)-tutorPoints(from),
      abilities:Object.keys(ABILITY_TIERS).filter(tier=>gained(ABILITY_TIERS[tier])),
      moves:Object.entries(species?.levelUpMoves||{}).filter(([at])=>gained(Number(at))).flatMap(([at,ids])=>ids.map(id=>({id,group:'level',at,species:species.name})))
    };
  }
  /* The Level from which a Pokémon has Levels to see: seenLevel, or its own Level when nothing is left to see (0). A save made before
   * seenLevel existed has none, so that the past of a Pokémon is never offered at once. */
  function seenFrom(seenLevel,level){return Math.min(seenLevel||level,level);}
  // seenLevel after its Experience took a Pokémon from Level `before` to `after`: the Levels gained wait to be seen, and a Level lost
  // under what was seen leaves nothing to see.
  function seenAfter(seenLevel,before,after){
    const from=seenFrom(seenLevel,before);
    return after>from?from:0;
  }
  /* What a Pokémon still has to choose (Core p. 202): Stat points to spend, Ability slots open (abilityPlan().open), and the Moves
   * learned by Level since `seen`, the Level up to which its player saw them, that it doesn't know. Learning a Move is never
   * required, so those it was offered before `seen` aren't asked again. points: its Stat points, used: those spent. */
  function choicesLeft({species,level,seen=level,points=0,used=0,abilitiesOpen=0,known=[]}){
    const moves=levelGains(species,Math.min(seen,level),level).moves.filter(({id})=>!known.some(move=>move.id===id));
    const left={statPoints:Math.max(0,points-used),abilities:abilitiesOpen,moves};
    return {...left,count:left.statPoints+left.abilities+moves.length};
  }
  /* What each Ability becomes on evolving: the one in the same place of the new form (Core p. 202), as {ability, tier, options}.
   * Several options are left to the player: a place with a choice, or any of the tier when the new form doesn't have this place.
   * An Ability outside the lists of the species has none and stays. */
  function evolveAbilities(from={},to={},known=[]){
    return known.map(ability=>{
      for(const tier of Object.keys(ABILITY_TIERS)){
        const index=(from[tier]||[]).findIndex(entry=>placeOptions(entry,tier).some(option=>sameAbility(option,ability)));
        if(index<0)continue;
        const places=to[tier]||[],options=(places[index]?[places[index]]:places).flatMap(entry=>placeOptions(entry,tier));
        return {ability,tier,options:options.some(option=>sameAbility(option,ability))&&places[index]?options.filter(option=>sameAbility(option,ability)):options};
      }
      return {ability,tier:'',options:[]};
    });
  }
  /* Moves a Pokémon can learn at once when it evolves: those its new form learns on evolving, at this very Level, or under the minimum Level of
   * the evolution that the previous form could not learn yet. Snorlax can learn Belly Drum, from Level 17, which Munchlax only learns at 44
   * (Core p. 202). Without a minimum Level, those up to its Level. */
  function evolutionMoves(from,to,minLevel,level){
    const before=new Set(Object.entries(from?.levelUpMoves||{}).filter(([at])=>at==='Evo'||Number(at)<=level).flatMap(([,ids])=>ids)),sources=new Map();
    for(const [at,ids] of Object.entries(to.levelUpMoves||{}))for(const id of ids)
      if(!sources.has(id)&&(at==='Evo'||Number(at)===level||(Number(at)<(minLevel||level)&&!before.has(id))))sources.set(id,{id,group:'level',at,species:to.name});
    return [...sources.values()];
  }

  /* What the Poké Edges of a Pokémon change, from the `applies` of each one (Core pp. 204-205).
   * edges: [{element, rank, choice, species}], where `species` is the Final Evolution of Underdog's Lessons. */
  function edgeEffects(edges,baseStats={}){
    const effects={baseStats:0,statPoints:0,restricted:{points:0,stats:[]},freed:{},abilitySlots:0,freeConnections:[],ac:{},capabilities:{},skills:{},lessons:[],stopsEvolution:''};
    const total=STATS.reduce((sum,stat)=>sum+(baseStats[stat]||0),0),add=(values,key,amount)=>{if(key)values[key]=(values[key]||0)+amount;};
    for(const {element,rank=1,choice,species} of edges){
      const applies=element.applies||{};
      effects.baseStats+=applies.baseStats||0;effects.abilitySlots+=applies.abilitySlots||0;
      if(applies.statPoints){effects.statPoints+=applies.statPoints*rank;effects.restricted.points+=applies.statPoints*rank;effects.restricted.stats=applies.statPointsIn||STATS;}
      if(applies.baseStatTotal)effects.statPoints+=Math.max(0,applies.baseStatTotal-total);
      if(applies.freesRelations&&choice)addSource(effects.freed,choice,element.name);
      if(applies.freesConnectedMove&&choice)effects.freeConnections.push(choice);
      if(applies.teachesMove&&choice)effects.lessons.push({species,move:choice});
      if(applies.stopsEvolution)effects.stopsEvolution=element.name;
      add(effects.ac,applies.ac&&choice,applies.ac);add(effects.capabilities,applies.capability&&choice,applies.capability);add(effects.skills,applies.skillRanks&&choice,applies.skillRanks);
    }
    return effects;
  }
  /* The Features used on a Pokémon, from the `onPokemon` of each one, with what each use costs and whether it still has an effect.
   * uses: [{element, choice}]. knows(id): whether it knows a Move. levelUp: Set of the Moves its species learns by Level. */
  function featureUses(uses,{knows=()=>true,levelUp=new Set()}={}){
    return uses.map((use,index)=>{
      const rules=use.element.onPokemon,move=['learn','known'].includes(rules.choice?.of)&&use.choice,replaced=rules.lastOnly&&uses.slice(index+1).some(({element})=>element.id===use.element.id),forgotten=Boolean(move)&&!knows(move);
      const cost=rules.freeFromLevelUp&&levelUp.has(move)?0:(rules.tutorPoints||0)-(replaced||forgotten?rules.refund||0:0);
      return {...use,active:!replaced&&!forgotten,forgotten,cost,gives:rules.givesTutorPoints||0};
    });
  }
  /* What Features change on a Pokémon. list: [{element, choice, chosen}], those always there and the active uses. `chosen` holds the options
   * chosen with the Class of the Feature. */
  function featureEffects(list,level){
    const effects={stats:Object.fromEntries(STATS.map(stat=>[stat,0])),inflated:{},moveLimit:0,taughtLimit:0,vitaminLimit:0,poffinLimit:0,contestDice:{},abilitySlots:0,freeMoves:[],moveTypes:{},types:[]};
    list.forEach(({element,choice='',chosen=[]},index)=>{
      const rules=element.onPokemon,nth=list.slice(0,index+1).filter(other=>other.element.id===element.id).length;
      if(rules.baseStats&&(!rules.baseStatsAfter||nth===rules.baseStatsAfter))for(const stat of STATS)effects.stats[stat]+=rules.baseStats;
      for(const stat of rules.stat==='chosen'?chosen:rules.stat?[rules.stat]:[]){
        if(!(stat in effects.stats))continue;
        effects.stats[stat]+=(rules.statBonus||0)+(rules.statPerTenLevels||0)*Math.floor(level/10);
        if(rules.ignoresRelations)addSource(effects.inflated,stat,element.name);
      }
      if(rules.choice?.of==='baseStats')for(const [stat,amount] of parseSpread(choice))effects.stats[stat]+=amount;
      for(const name of rules.contestDice?chosen:[]){
        const {dice=0,from=[]}=effects.contestDice[name]||{};
        effects.contestDice[name]={dice:dice+rules.contestDice,from:[...from,element.name]};
      }
      for(const key of ['moveLimit','taughtLimit','vitaminLimit','poffinLimit','abilitySlots'])effects[key]+=rules[key]||0;
      if(rules.freesMove&&rules.choice?.of==='known'&&choice)effects.freeMoves.push(choice);
      if(rules.changesMoveType&&choice&&chosen.length)effects.moveTypes[choice]=chosen[0];
      if(rules.choice?.of==='type'&&choice){const [type,replaced='']=choice.split('|');effects.types.push({type,replaced});}
    });
    return effects;
  }

  /* ---------- What the Features of the Trainer and the Poké Edges give a Pokémon
   * grants: the links of one element in relations.grants of the catalogue. grantsOf(id): those of any element. */

  // What identifies an evolutionary line: the first species of it.
  function familyOf(species){return species?.evolution?.find(step=>step.stage===1)?.species||species?.species||species?.name;}
  // Whether the family chosen with a Feature (Species Savant) is that of a species. The player writes it freely.
  function inChosenFamily(species,chosen){
    const names=[species?.name,species?.species,...(species?.evolution||[]).map(step=>step.species)].filter(Boolean).map(name=>name.toLowerCase());
    return chosen.some(text=>names.some(name=>` ${text.toLowerCase().replace(/[,/()]/g,' ')} `.includes(` ${name} `)));
  }
  // Whether a Feature that always changes the Pokémon of the Trainer changes this species. entry: {element, chosen}.
  function concernsSpecies({element:{onPokemon:rules},chosen},species){
    return (!rules.species||rules.species===species?.id)&&(!rules.chosenFamily||inChosenFamily(species,chosen));
  }
  // Abilities, Moves and Capabilities that a Feature gives to a Pokémon for good. With a [Branch] Class, only those of the chosen options.
  function pokemonGrants(grants=[],chosen=[]){
    return grants.filter(grant=>grant.pokemon&&!grant.temporary&&(!grant.choice||!chosen.length||chosen.includes(grant.choice)));
  }
  // The Ability a use of a Feature gives, as [{id, name, choice, source}]: the one chosen, or the only one.
  function grantedAbility({element,choice},grants){
    const abilities=pokemonGrants(grants).filter(grant=>grant.ability);
    const [id,detail='']=choice?choice.split('|'):element.onPokemon.choice?[]:[abilities[0]?.ability];
    return abilities.some(grant=>grant.ability===id)?[{id,name:'',choice:detail,source:element.name}]:[];
  }
  /* Abilities that Poké Edges and Features give, except those the Pokémon already has with the same choice.
   * edges: [{element}] of its Poké Edges in the rules. useResults: the uses of Features, from featureUses(). */
  function givenAbilities(pokemon,edges,useResults,grantsOf){
    const fromEdges=edges.flatMap(({element})=>grantsOf(element.id).filter(grant=>grant.ability)
      .map(grant=>({id:grant.ability,name:'',source:element.name})));
    const isKnown=(ability,others)=>others.some(own=>own.id===ability.id&&(own.choice||'')===(ability.choice||''));
    const given=[...fromEdges,...useResults.flatMap(use=>grantedAbility(use,grantsOf(use.element.id)))];
    return given.filter((ability,index)=>!isKnown(ability,[...pokemon.abilities,...given.slice(0,index)]));
  }
  /* What changes the Base Stats: Poké Edges (effects of edgeEffects()), Features (applied, of featureEffects()) and Vitamins raise them. A
   * Stat Suppressant, or a Suppressant Berry, lowers one by 1 (Core pp. 283, 299): they aren't Vitamins, and have no limit.
   * vitaminStat(id): the Stat that an item raises, if it is a Vitamin. */
  function raisedBaseStats(pokemon,effects,applied,vitaminStat){
    const raised=Object.fromEntries(STATS.map(stat=>[stat,effects.baseStats+applied.stats[stat]]));
    for(const [id,count] of Object.entries(pokemon.vitamins)){
      const stat=vitaminStat(id);
      if(stat)raised[stat]=(raised[stat]||0)+count;
    }
    for(const [stat,count] of Object.entries(pokemon.suppressants||{}))raised[stat]-=count;
    return raised;
  }
  /* The figures of a Pokémon from what raises its Stats, and its form of the Scene if any: Stats, Hit Points, Evasion and Stat points.
   * abilities: [{element, outOfRules}], whose evasionBonus adds to its Evasion. */
  function figures({pokemon,species,nature,form,level,raised,effects,abilities}){
    const changed=changeStats(stats({baseStats:species?.baseStats,nature,raised,statPoints:pokemon.statPoints}),form?.statChanges);
    const totals=Object.fromEntries(STATS.map(name=>[name,changed[name].total])),maxHp=hitPoints(level,totals.HP);
    const evasionBonus=abilities.reduce((sum,{element,outOfRules})=>sum+(!outOfRules&&element.evasionBonus||0),0);
    return {
      stats:changed,totals,maxHp,hp:currentHitPoints(maxHp,pokemon),hpLimit:injuredHitPoints(maxHp,pokemon.injuries),
      evasion:evasion(totals,evasionBonus),
      points:statPoints(level)+effects.statPoints,used:STATS.reduce((sum,stat)=>sum+changed[stat].added,0)
    };
  }
  // The Combat Stat that matches each Contest Stat (Core pp. 112, 262).
  const CONTEST_STATS={Beauty:'Special Attack',Cool:'Attack',Cute:'Speed',Smart:'Special Defense',Tough:'Defense'};
  // One Poffin, plus one for every 5 Levels, up to 6 at Level 25 (Core p. 262). extra: what the Trainer adds, such as Grace (Core p. 53).
  function poffinLimit(level,extra=0){return Math.min(6,1+Math.floor(level/5))+extra;}
  /* The Contest Stats of a Pokémon, as {eaten, limit, stats}: a die for every 10 points of the matching Combat Stat, up to 3, and one for
   * each Poffin (Core p. 262). applied: {poffinLimit, contestDice: {name: {dice, from}}} of featureEffects(), whose dice count as if
   * they came from Poffins (Style Expert, Core p. 115). A Contest Stat never has more dice from Poffins than the limit. */
  function contest({poffins={}},level,totals,applied){
    const limit=poffinLimit(level,applied.poffinLimit);
    const stats=Object.entries(CONTEST_STATS).map(([name,stat])=>{
      const eaten=poffins[name]||0,{dice:given=0,from:givenBy=[]}=applied.contestDice[name]||{};
      const fromStat=Math.min(3,Math.floor(totals[stat]/10)),fromPoffins=Math.min(eaten,limit);
      return {name,stat,total:totals[stat],eaten,fromStat,fromPoffins,given,givenBy,dice:fromStat+fromPoffins+given};
    });
    return {eaten:stats.reduce((sum,{eaten})=>sum+eaten,0),limit,stats};
  }
  // What the prerequisites of the Trainer read of a Pokémon (PTUPrerequisiteEngine, ownedPokemon).
  // view: {types, totals, species, abilities, contest}. poffinDice: those of each Contest Stat that count as coming from Poffins.
  function prerequisiteFacts({types,totals,species,abilities,contest:{stats}},pokemon){
    const abilityKeywords=abilities.flatMap(({element,outOfRules})=>!outOfRules&&element.keywords||[]);
    const poffinDice=Object.fromEntries(stats.map(({name,fromPoffins,given})=>[name,fromPoffins+given]));
    return {
      types,totals,speciesId:species?.id,family:familyOf(species),moves:pokemon.moves.map(move=>move.id||move.name),abilityKeywords,poffinDice
    };
  }

  // ---------- What a Pokémon learns, and what it can do

  // The Moves that the keyword Connection of an Ability teaches (Core p. 310). A Poké Edge can make them free. moveNamed(name): the Move.
  function connectedMoves(abilities,effects,moveNamed){
    return abilities.filter(({element,outOfRules})=>!outOfRules&&element.connection).map(({element})=>{
      const move=moveNamed(element.connection);
      return {id:move.id,name:move.name,ability:element.name,free:effects.freeConnections.includes(element.id)};
    });
  }
  // The Moves known that come from a TM. One taught by a Feature was paid with it (Core p. 200).
  function tmMovesKnown(entries){return entries.filter(({group,feature})=>!feature&&(group==='tm'||group==='tmTutor')).length;}
  // Every list that has a Move, the best way to learn it first.
  function moveGroups(source){return source?[source.group,...(source.also||[])]:[];}
  // The Move that a use of a Feature teaches, if it does.
  function taughtMove({element,choice},grants){
    const of=element?.onPokemon?.choice?.of;
    return of==='learn'||(of==='grant'&&pokemonGrants(grants).some(({move})=>move===choice))?choice:'';
  }
  // The Moves that Features taught: Map id → {feature, natural}. sources: Map of each Move → where the Pokémon can learn it.
  function featureLessons(used,sources,grantsOf){
    const taught=use=>taughtMove(use,grantsOf(use.element.id));
    return new Map(used.filter(use=>use.active&&taught(use)).map(use=>{
      const {natural}=use.element.onPokemon,id=taught(use);
      const isNatural=Array.isArray(natural)?moveGroups(sources.get(id)).some(group=>natural.includes(group)):Boolean(natural);
      return [id,{feature:use.element.name,natural:isNatural}];
    }));
  }
  /* Underdog's Lessons opens one Move of a Final Evolution as if learned by Level, and its TM and Tutor lists (Core p. 205).
   * lessons: [{species, move}] of edgeEffects(). speciesById(id): the species of the catalogue. */
  function lessonLists(lessons,speciesById){
    return lessons.map(({species:id,move})=>{
      const species=speciesById(id),at=Object.entries(species?.levelUpMoves||{}).find(([,ids])=>ids.includes(move))?.[0];
      if(!species)return null;
      const {name,tmMoves,tutorMoves,tmTutorMoves,heartScaleMoves}=species;
      return {name,levelUpMoves:at?{[at]:[move]}:{},tmMoves,tutorMoves,tmTutorMoves,heartScaleMoves};
    }).filter(Boolean);
  }
  /* Capabilities of a Pokémon. figures: {id: value}. special: the links its species prints, and added: Map of the others → what gives
   * them for good. view: {species, abilities, effects, edges, constant}; moves: [{element, outOfRules}].
   * figureIds: {value: id} of the Capabilities with a figure. */
  function capabilitiesOf({species,abilities,effects,edges,constant},moves,grantsOf,figureIds){
    const owned=[...abilities,...moves].filter(({outOfRules})=>!outOfRules).map(({element})=>element);
    const special=species?.specialCapabilities||[],printed=new Set(special.map(link=>link.capability||link)),added=new Map();
    const give=(id,source)=>{if(!printed.has(id))added.set(id,[...(added.get(id)||[]),source]);};
    for(const element of owned)for(const {capability,temporary} of element.capabilities||[])if(!temporary)give(capability,element.name);
    for(const {element,outOfRules} of edges){
      if(!outOfRules)for(const {capability} of grantsOf(element.id))if(capability)give(capability,element.name);
    }
    for(const {element} of constant)for(const {capability} of pokemonGrants(grantsOf(element.id)))if(capability)give(capability,element.name);
    return {figures:capabilityFigures(species?.capabilities,owned,figureIds,effects.capabilities),special,added};
  }
  /* Forms a Pokémon takes until the end of the Scene, such as its Mega Evolutions (Core p. 206). Their changes are added to its current
   * Stats, and may break Base Relations. The forms with Base Stats of their own aren't among them. */
  function sceneForms(species){return (species?.forms||[]).filter(({statChanges})=>statChanges);}
  function isMega(form){return form.name.startsWith('Mega Evolution');}
  function changeStats(stats,changes={}){
    return Object.fromEntries(STATS.map(name=>{const changed=changes[name]||0;return [name,{...stats[name],changed,total:Math.max(0,stats[name].total+changed)}];}));
  }
  /* The Ability a form adds. One the Pokémon already has can't be gained twice: it gains another that it can naturally have instead
   * (Core p. 206), among the options returned. known and natural: [{id, choice}]. chosen: "id|choice". */
  function formAbility({ability},known,natural,chosen){
    if(!known.some(({id})=>id===ability))return {ability:ability&&{id:ability,choice:''},options:[]};
    const options=natural.filter(option=>!known.some(own=>sameAbility(own,option)));
    return {ability:options.find(({id,choice})=>`${id}|${choice}`===chosen),options};
  }
  // A Mega Stone is specific to one species and form. kind: what its name says in brackets, such as "Charizard X". Nothing is taken as right.
  function stoneFits(kind,species,form){
    const letter=name=>/ ([XYZ])$/i.exec(name)?.[1].toUpperCase(),said=kind.toLowerCase();
    return !kind||([species.name,species.species].some(name=>name&&said.includes(name.toLowerCase()))&&(!letter(kind)||letter(kind)===letter(form.name)));
  }
  /* Experience Training (Core p. 202). elements: the Edges and Features of the Trainer, whose `experience` can change it.
   * rankOf(skill): a Rank from 1, 8 for a Virtuoso. Returns the best Skill for the number of Pokémon a day and for the bonus. */
  function trainingRules(elements,rankOf){
    const rules=elements.flatMap(({name,experience})=>experience?[{name,...experience}]:[]),best=list=>list.reduce((first,other)=>other.value>first.value?other:first);
    const trained=rank=>rank>6?15:rank>4?10:rank>2?5:0;
    return {
      limit:best([{skill:'Command'},...rules.flatMap(({name,trainingLimit})=>trainingLimit?[{...trainingLimit,source:name}]:[])].map(({skill,times=1,source})=>({skill,source,value:rankOf(skill)*times}))),
      bonus:best([{skill:'Command'},...rules.flatMap(({name,trainingSkills=[]})=>trainingSkills.map(skill=>({skill,source:name})))].map(({skill,source})=>({skill,source,value:trained(rankOf(skill))}))),
      extras:rules.flatMap(({name,trainingBonus})=>trainingBonus?[{source:name,value:trainingBonus}]:[])
    };
  }
  function trainingExperience(level,{bonus,extras}){return Math.floor(level/2)+bonus.value+extras.reduce((sum,{value})=>sum+value,0);}
  // Percentages add up (Core p. 219). highest: the highest Level among the Pokémon of the Trainer.
  function experiencePercent(level,elements,highest){
    return elements.reduce((sum,{experience:{percent=0,under=Infinity,withAbove=0}={}})=>sum+(level<under&&highest>withAbove?percent:0),0);
  }
  function raisedExperience(amount,percent){return Math.max(0,Math.floor(amount*(100+percent)/100));}
  /* Experience of each player after an encounter (Core p. 460). pokemon and trainers: the total Levels of those defeated. */
  function encounterExperience({pokemon=0,trainers=0,significance=1,players=1}){
    // Rounded first, so that 30 × 1.1 isn't 33.000000000000004.
    return Math.floor(Math.round((pokemon+2*trainers)*significance*1000)/1000/Math.max(1,players));
  }
  // Shares what the player didn't set by hand. amounts: a number, or null for an equal share. The first ones take the rest.
  function shareExperience(total,amounts){
    const open=amounts.filter(amount=>amount===null).length,left=Math.max(0,total-amounts.reduce((sum,amount)=>sum+(amount||0),0));
    let place=0;return amounts.map(amount=>amount??Math.floor(left/open)+(place++<left%open?1:0));
  }
  // Types of a Pokémon once Features added or replaced some (Type Sync, GoT p. 47). It can't have more than two (Core p. 468).
  function changeTypes(types,changes){
    return changes.reduce((list,{type,replaced})=>[...new Set(list.includes(replaced)?list.map(own=>own===replaced?type:own):list.length<2?[...list,type]:list)],types);
  }
  // Ways to raise Base Stats, such as +2 to two of them. spreads: [[number of Stats, amount]]. A value reads "Attack+2,Speed+2".
  function spreadOptions(spreads){
    const pick=(count,from=0)=>count?STATS.slice(from).flatMap((stat,index)=>pick(count-1,from+index+1).map(rest=>[stat,...rest])):[[]];
    return spreads.flatMap(([count,amount])=>pick(count).map(stats=>({value:stats.map(stat=>`${stat}+${amount}`).join(','),label:count===STATS.length?`+${amount} to every Base Stat`:`+${amount} ${stats.join(`, +${amount} `)}`})));
  }
  function parseSpread(value){return value.split(',').map(part=>part.split('+')).filter(([stat,amount])=>STATS.includes(stat)&&Number(amount)>0).map(([stat,amount])=>[stat,Number(amount)]);}
  // Level-Up Stat points outside the Stats a Mixed Sweeper can raise: the ones it gives can't go there.
  function misplacedPoints(points,spent,{points:given,stats}){
    const outside=STATS.filter(stat=>!stats.includes(stat)).reduce((sum,stat)=>sum+(spent[stat]||0),0);
    return given?Math.max(0,outside-(points-given)):0;
  }
  /* Figures of the Capabilities of a Pokémon. `sources` are its Abilities and Moves, whose bonuses are named by the `value` of a Capability in
   * `ids`. An Ability may raise a Capability that is already there instead of giving it (Levitate, Core p. 223). */
  function capabilityFigures(printed={},sources,ids,added={}){
    const figures={...printed};
    for(const {capabilityBonuses={},capabilityIncreases={}} of sources)for(const [value,bonus] of Object.entries(capabilityBonuses)){const id=ids[value];if(id)figures[id]=figures[id]===undefined?bonus:figures[id]+(capabilityIncreases[value]??bonus);}
    for(const [id,bonus] of Object.entries(added))figures[id]=(figures[id]||0)+bonus;
    return figures;
  }
  // Ranks a Skill roll such as 2d6+1 up or down. Only its dice change, from 1 to 6.
  function rankSkill(roll,ranks){return String(roll).replace(/^(\d+)(?=d6)/,dice=>Math.max(1,Math.min(6,Number(dice)+ranks)));}
  /* Skills of a Pokémon: those of its species and those the Game Master assigned, changed by its Skill Background (Core p. 201) and its
   * Poké Edges. `change` is the number of Ranks from the printed roll, and `over` a Rank that would go beyond 6 (Core p. 204). */
  function skillRolls(printed={},assigned={},{raised=[],lowered=[]}={},improved={}){
    return Object.entries({...printed,...assigned}).map(([name,roll])=>{
      const normal=rankSkill(roll,(raised.includes(name)?1:0)-(lowered.includes(name)?1:0)),ranks=improved[name]||0,final=rankSkill(normal,ranks);
      return {name,roll:final,change:parseInt(final,10)-parseInt(roll,10),over:parseInt(normal,10)+ranks>6};
    });
  }
  // A Skill Background raises one to three Skills and lowers as many (Core p. 201).
  function backgroundProblem({raised,lowered},skills){
    const all=[...raised,...lowered],without=all.filter(name=>!skills.includes(name));
    if(!all.length)return '';
    if(raised.length!==lowered.length)return `raise and lower the same number of Skills (${raised.length} raised, ${lowered.length} lowered)`;
    if(new Set(all).size!==all.length)return 'choose each Skill once';
    return without.length?`this Pokémon has no ${without.join(' or ')} Skill`:'';
  }
  /* Tutor Points of a Pokémon (Core pp. 202, 300). A Move forgotten for another TM Move costs nothing more, so `tmPoints` keeps the most it
   * ever knew. `uses` are those of featureUses(). `otherPoints` is what
   * the player enters, under 0 for points gained. */
  function tutorLedger(level,{tmPoints,otherPoints},{given=0,edges=[],tmMoves=0,uses=[]}){
    const total=tutorPoints(level)+given+uses.reduce((sum,{gives})=>sum+gives,0),features=uses.reduce((sum,{cost})=>sum+cost,0),spent=edges.reduce((sum,{element,rank=1,granted})=>sum+(granted||!element?0:element.tutorPoints*rank),0),tm=Math.max(tmPoints,tmMoves);
    return {total,edges:spent,tm,features,other:otherPoints,left:total-spent-tm-features-otherPoints};
  }

  // Links to elements of the catalogue, each one once. The name is kept for a version that doesn't have the id.
  function normalizeLinks(saved,fields){
    const links=(Array.isArray(saved)?saved:[]).filter(isObject).map(link=>Object.fromEntries(fields.map(field=>[field,text(link[field])]))).filter(({id,name})=>id||name),key=link=>JSON.stringify([link.id||link.name,link.choice||'']);
    return links.filter((link,index)=>links.findIndex(other=>key(other)===key(link))===index);
  }
  // A Poké Edge can be taken several times, with another choice: two that look the same are kept, and reported.
  function normalizeEdges(saved){
    return (Array.isArray(saved)?saved:[]).filter(entry=>isObject(entry)&&(text(entry.id)||text(entry.name))).map(entry=>({id:text(entry.id),name:text(entry.name),rank:whole(entry.rank,1,9),choice:text(entry.choice),species:text(entry.species),granted:entry.granted===true}));
  }
  // A Feature can be used several times on a Pokémon.
  function normalizeUses(saved){
    return (Array.isArray(saved)?saved:[]).filter(use=>isObject(use)&&(text(use.id)||text(use.name))).map(use=>Object.fromEntries(['id','name','choice','choice2'].map(field=>[field,text(use[field])])));
  }
  const isAddress=value=>/^https:\/\/\S+$/i.test(value);
  // From this number on, the pictures are those of the forms: they aren't numbers of the Pokédex.
  const FIRST_FORM=10000;
  // A form without a picture of its own has that of its species.
  function pictureOf(sprites,id,form){return sprites?.forms?.[id]?.[form]??sprites?.species[id];}
  /* Address of the picture of a species, or '' without one. sprites: {source, species: {id: number or address}}.
   * small: the light one, for the places where it is tiny. */
  function spriteUrl(sprites,id,{shiny=false,small=false,form=''}={}){
    const picture=pictureOf(sprites,id,form);
    return typeof picture==='string'?picture:picture?`${sprites.source}/${small?'':'other/home/'}${shiny?'shiny/':''}${picture}.png`:'';
  }
  /* Address of the large illustration of a species, or '' without one: they are only of the usual colours. sprites.artwork: {source,
   * except: [numbers without one], names: {number: name of its file}}, the name being otherwise the number in four digits. */
  function artworkUrl(sprites,id,form=''){
    const picture=pictureOf(sprites,id,form),{source,except=[],names={}}=sprites?.artwork||{};
    if(!source||typeof picture!=='number'||except.includes(picture))return '';
    const file=names[picture]||(picture<FIRST_FORM&&String(picture).padStart(4,'0'));
    return file?`${source}/${file}.png`:'';
  }
  // Address of the round icon of a Type, or '' without one. sprites.types: {source, numbers: {Type: number}}.
  function typeIconUrl(sprites,type){
    const {source,numbers}=sprites?.types||{};
    return numbers?.[type]?`${source}/${numbers[type]}.png`:'';
  }
  /* How to enlarge and centre a small picture so that the Pokémon fills its place without being cut: {scale, x, y}, where x and y are
   * percentages of its size. undefined without a frame: the picture is then shown as it is. */
  const SMALL_PICTURE=96,FILL=.96;
  function spriteFit(sprites,id,form=''){
    const frame=sprites?.frames?.[pictureOf(sprites,id,form)];if(!frame)return undefined;
    const [left,top,width,height]=frame,scale=FILL*SMALL_PICTURE/Math.max(width,height),shift=(start,size)=>(.5-(start+size/2)/SMALL_PICTURE)*scale*100;
    return {scale,x:shift(left,width),y:shift(top,height)};
  }
  function normalizePokemon(saved,id){
    const names=list=>(Array.isArray(list)?list:[]).filter(name=>typeof name==='string'&&name),background=isObject(saved.background)?saved.background:{};
    const ofStats=(source,limit)=>Object.fromEntries(Object.entries(counts(source,limit)).filter(([name])=>STATS.includes(name)));
    const counts=(source,limit)=>Object.fromEntries(Object.entries(isObject(source)?source:{}).map(([key,value])=>[key,whole(value,0,limit)]).filter(([,value])=>value));
    return {
      id,speciesId:text(saved.speciesId),speciesName:text(saved.speciesName),nickname:text(saved.nickname),
      gender:GENDERS.includes(saved.gender)?saved.gender:'',shiny:saved.shiny===true,nature:text(saved.nature),
      experience:whole(saved.experience,0,Number.MAX_SAFE_INTEGER),
      statPoints:ofStats(saved.statPoints,MAX_LEVEL*2),
      vitamins:counts(saved.vitamins,99),suppressants:ofStats(saved.suppressants,99),
      poffins:Object.fromEntries(Object.entries(counts(saved.poffins,99)).filter(([name])=>name in CONTEST_STATS)),
      loyalty:whole(saved.loyalty,LOYALTY.min,LOYALTY.max,LOYALTY.start),heldItem:text(saved.heldItem),notes:text(saved.notes),image:isAddress(text(saved.image))?text(saved.image):'',
      damage:whole(saved.damage,0,99999),injuries:whole(saved.injuries,0,MAX_INJURIES),
      abilities:normalizeLinks(saved.abilities,['id','name','choice']),moves:normalizeLinks(saved.moves,['id','name']),
      pokeEdges:normalizeEdges(saved.pokeEdges),features:normalizeUses(saved.features),trained:saved.trained===true,seenLevel:whole(saved.seenLevel,0,MAX_LEVEL,0),form:text(saved.form),formAbility:text(saved.formAbility),inheritance:normalizeLinks(saved.inheritance,['id','name']),firstInheritance:whole(saved.firstInheritance,1,FIRST_INHERITANCE,FIRST_INHERITANCE),tmPoints:whole(saved.tmPoints,0,99),otherPoints:whole(saved.otherPoints,-99,99,0),
      skills:Object.fromEntries(Object.entries(isObject(saved.skills)?saved.skills:{}).filter(([,roll])=>SKILL_ROLL.test(roll))),
      background:{name:text(background.name),raised:names(background.raised).slice(0,3),lowered:names(background.lowered).slice(0,3)}
    };
  }
  function nextId(entries,prefix='pokemon'){return `${prefix}-${1+Math.max(0,...entries.map(({id})=>Number(String(id).startsWith(`${prefix}-`)&&String(id).slice(prefix.length+1))||0))}`;}
  function normalizeEggs(saved){
    const eggs=[];
    for(const egg of Array.isArray(saved)?saved:[]){
      if(!isObject(egg)||!(text(egg.speciesId)||text(egg.speciesName)))continue;
      const free=/^[\w-]+$/.test(text(egg.id))&&!eggs.some(({id})=>id===egg.id),days=value=>Math.round(Math.min(9999,Math.max(0,Number(value)||0))*100)/100;
      eggs.push({id:free?egg.id:nextId([...eggs,...saved.filter(isObject)],'egg'),speciesId:text(egg.speciesId),speciesName:text(egg.speciesName),source:text(egg.source),parents:text(egg.parents),
        inheritance:normalizeLinks(egg.inheritance,['id','name']),level:whole(egg.level,1,MAX_LEVEL),hatchDays:days(egg.hatchDays),days:days(egg.days),warmer:egg.warmer===true});
    }
    return eggs;
  }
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
    STATS:Object.freeze(STATS),MAX_LEVEL,PARTY_LIMIT,VITAMIN_LIMIT,MAX_INJURIES,MOVE_LIMIT,TAUGHT_LIMIT,MOVE_GROUPS:Object.freeze(MOVE_GROUPS),FIRST_INHERITANCE,ABILITY_TIERS:Object.freeze(ABILITY_TIERS),LOYALTY:Object.freeze(LOYALTY),
    experienceFor,levelFor,progress,statPoints,abilitySlots,hitPoints,injuredHitPoints,currentHitPoints,evasion,natureChanges,flavors,stats,relationProblems,relationLimits,relationTiers,heldBackBy,rollNature,genders,
    sameAbility,abilityOptions,abilityPlan,moveSources,inheritanceLimit,inheritMoves,inheritanceList,movePlan,latestMoves,damageBase,
    spriteUrl,artworkUrl,spriteFit,typeIconUrl,sceneForms,isMega,changeStats,formAbility,stoneFits,trainingRules,trainingExperience,experiencePercent,raisedExperience,encounterExperience,shareExperience,edgeEffects,featureUses,featureEffects,familyOf,inChosenFamily,concernsSpecies,pokemonGrants,grantedAbility,givenAbilities,raisedBaseStats,figures,
    CONTEST_STATS:Object.freeze(CONTEST_STATS),poffinLimit,contest,prerequisiteFacts,connectedMoves,tmMovesKnown,moveGroups,taughtMove,featureLessons,lessonLists,capabilitiesOf,changeTypes,spreadOptions,misplacedPoints,capabilityFigures,skillRolls,backgroundProblem,tutorLedger,tutorPoints,levelGains,seenFrom,seenAfter,choicesLeft,evolveAbilities,evolutionMoves,
    rollDie,eggParent,rolledGender,rolledShiny,breedingNeeds,ageEggs,normalizeEggs,normalizeRoster,add,release,move
  });
})(typeof window!=='undefined'?window:globalThis);
