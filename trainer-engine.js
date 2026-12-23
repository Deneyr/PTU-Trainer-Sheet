/* The figures of a PTU Trainer that only take numbers, tags and elements (Core pp. 12-16, 58, 234, 250, 310): Stats, Hit Points,
 * Action Points, Evasion, and the Abilities, Moves and Special Capabilities it has. The sheet reads its Trainer and the catalogue, and
 * gives them here.
 *   stats: {HP, Attack, Defense, 'Special Attack', 'Special Defense', Speed}, as numbers
 *   tags: the tags of a Class or a Feature, such as '+Speed', '[+Attack or Special Attack]' or '+Any Stat'
 */
(function(root){
  'use strict';
  const STATS=Object.freeze(['HP','Attack','Defense','Special Attack','Special Defense','Speed']);
  // 10 Injuries is death: a living Trainer has 9 at most (Core p. 250).
  const MAX_INJURIES=9;

  const noStats=()=>Object.fromEntries(STATS.map(stat=>[stat,0]));
  // Names are compared without case or the spaces around them.
  const sameName=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();

  // What a Stat starts from, before any point: HP 10 and 5 in the others (Core p. 12).
  function baseStat(name){return name==='HP'?10:5;}

  // ---------- Stat tags (Core p. 58)

  // The Stats a tag names. An unknown name names none: '+Special' isn't guessed as a Stat.
  function statsOfTag(tag){
    const text=String(tag).replace(/[\[\]]/g,'').trim();
    if(!text.startsWith('+'))return [];
    if(/^\+Any Stat$/i.test(text))return [...STATS];
    const stats=text.slice(1).split(/\s+or\s+/i).map(name=>STATS.find(stat=>sameName(stat,name)));
    return stats.every(Boolean)?stats:[];
  }
  // The Stats to choose from, when a tag leaves the choice.
  function statTagOptions(tags){
    return [...new Set((tags||[]).map(statsOfTag).filter(stats=>stats.length>1).flat())];
  }
  // +1 for each tag: to its Stat, or to the one chosen among those it names.
  function statTagBonuses(tags,choice){
    const bonuses=noStats();
    for(const stats of (tags||[]).map(statsOfTag)){
      const raised=stats.length===1?stats[0]:stats.find(stat=>stat===choice);
      if(raised)bonuses[raised]++;
    }
    return bonuses;
  }
  /* What the Stat tags of the Classes and Features add, each Stat apart.
   *   classes: [{tags, choiceTags, statChoice}]: choiceTags are those of the option chosen with the Class (an Oath, an Embrace)
   *   features: [{tags, classIndex, statChoices, milestoneStats}], without the root Feature of each Class, which is its Class.
   *     classIndex: its Class in classes, if any. statChoices: the Stat chosen at each Rank it has.
   *     milestoneStats: [{stat, options, amount}], for a Feature that gives Stats at the milestones it was taken for. */
  function featureStatBonuses({classes=[],features=[]}){
    const total=noStats();
    const add=(tags,choice)=>{
      const bonuses=statTagBonuses(tags,choice);
      STATS.forEach(stat=>{total[stat]+=bonuses[stat];});
    };
    for(const cls of classes)add([...(cls.tags||[]),...(cls.choiceTags||[])],cls.statChoice||'');
    // The tags of a Class choice apply to every Feature of that Class, and each Rank applies all the tags again.
    for(const feature of features){
      const tags=[...(feature.tags||[]),...(classes[feature.classIndex]?.choiceTags||[])];
      for(const choice of feature.statChoices||[])add(tags,choice||'');
      for(const {stat,options,amount} of feature.milestoneStats||[])if(options.includes(stat))total[stat]+=amount;
    }
    return total;
  }
  // The Stats with their bonuses: allocated, then each {Stat: bonus} given.
  function effectiveStats(allocated,...bonuses){
    return Object.fromEntries(STATS.map(stat=>[stat,bonuses.reduce((sum,bonus)=>sum+(bonus?.[stat]||0),allocated[stat])]));
  }

  // ---------- Hit Points, Action Points and Evasion

  // Trainer Hit Points = Level × 2 + HP × 3 + 10 (Core p. 16).
  function hitPoints(level,hp){return level*2+hp*3+10;}
  // Each Injury takes away a tenth of the maximum, rounded down (Core p. 250). Whole numbers, as 1-0.9 isn't 0.1 in JavaScript.
  function injuredHitPoints(max,injuries){
    const count=Math.max(0,Math.min(MAX_INJURIES,Math.floor(Number(injuries)||0)));
    return Math.max(0,Math.floor(max*(10-count)/10));
  }
  // 5, plus 1 more for every 5 Trainer Levels (Core p. 16).
  function actionPoints(level){return 5+Math.floor(level/5);}
  /* The Stat divided by 5 gives at most +6. bonus: what Abilities such as Instinct and Shields add. Evasion from all sources never
   * raises an Accuracy Check by more than +9 (Core pp. 16, 234). */
  function evasion(stats,bonus=0){
    const of=name=>Math.min(9,Math.min(6,Math.floor(stats[name]/5))+bonus);
    return {physical:of('Defense'),special:of('Special Defense'),speed:of('Speed')};
  }

  // ---------- Abilities, Moves and Special Capabilities
  /* A link is what an Edge or a Feature gives, as PTUFeatureEngine.linkedElements() returns it, with:
   *   element: the Ability, Move or Capability of the catalogue it names, if any; source: the name of what gives it. */

  // What the Trainer has: chosen, for the Trainer and not a Pokémon, and for good unless temporary is asked.
  function ownedLinks(links,{temporary=false}={}){
    return links.filter(link=>link.element&&link.chosen&&!link.pokemon&&(temporary||!link.temporary));
  }
  // Each element → the names of what gives it, once each.
  function elementSources(links){
    const owned=new Map();
    for(const {element,source} of links)owned.set(element,[...new Set([...(owned.get(element)||[]),source])]);
    return owned;
  }
  /* The Moves with those that the keyword Connection of an Ability teaches (Core p. 310).
   *   moves: Map of each Move → its sources. moveNamed(name): the Move of the catalogue with this name. */
  function withConnections(moves,abilities,moveNamed){
    const all=new Map(moves);
    for(const ability of abilities){
      const move=ability.connection&&moveNamed(ability.connection);
      if(move)all.set(move,[...(all.get(move)||[]),ability.name]);
    }
    return all;
  }
  /* Each Special Capability → {sources, terrains}. given: [{element, source, terrains}]. A Naturewalk whose terrains are still to
   * choose (an empty list) gives nothing yet. */
  function specialCapabilities(given){
    const owned=new Map();
    for(const {element,terrains,source} of given){
      if(terrains&&!terrains.length)continue;
      const known=owned.get(element)||{sources:[],terrains:[]};
      owned.set(element,{sources:[...new Set([...known.sources,source])],terrains:[...new Set([...known.terrains,...(terrains||[])])]});
    }
    return owned;
  }
  // Whether the Trainer has a Special Capability: true, false, or undefined when it is only for a time.
  function hasCapability(name,lasting,temporary){
    if(lasting.some(element=>element.name===name))return true;
    return temporary.some(element=>element.name===name)?undefined:false;
  }
  /* The Moves the Trainer knows. learned: those the sheet works out. written: those of the equipped Weapons and the ones entered by hand,
   * each a Move of the catalogue or a bare {name}: once each by name, and none that is already learned. */
  function knownMoves(learned,written){
    const isFirst=(move,index,list)=>list.findIndex(other=>sameName(other.name,move.name))===index;
    return {learned,written:written.filter((move,index,list)=>!learned.includes(move)&&isFirst(move,index,list))};
  }

  root.PTUTrainerEngine=Object.freeze({
    STATS,MAX_INJURIES,baseStat,statsOfTag,statTagOptions,statTagBonuses,featureStatBonuses,effectiveStats,
    hitPoints,injuredHitPoints,actionPoints,evasion,
    ownedLinks,elementSources,withConnections,specialCapabilities,hasCapability,knownMoves
  });
})(typeof window!=='undefined'?window:globalThis);
