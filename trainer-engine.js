/* The figures of a PTU Trainer that only take numbers and tags (Core pp. 12-16, 58, 234, 250): Stats, Hit Points, Action Points and
 * Evasion. The sheet reads its Trainer and the catalogue, and gives them here.
 *   stats: {HP, Attack, Defense, 'Special Attack', 'Special Defense', Speed}, as numbers
 *   tags: the tags of a Class or a Feature, such as '+Speed', '[+Attack or Special Attack]' or '+Any Stat'
 */
(function(root){
  'use strict';
  const STATS=Object.freeze(['HP','Attack','Defense','Special Attack','Special Defense','Speed']);
  // 10 Injuries is death: a living Trainer has 9 at most (Core p. 250).
  const MAX_INJURIES=9;

  const noStats=()=>Object.fromEntries(STATS.map(stat=>[stat,0]));
  const sameStat=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();

  // What a Stat starts from, before any point: HP 10 and 5 in the others (Core p. 12).
  function baseStat(name){return name==='HP'?10:5;}

  // ---------- Stat tags (Core p. 58)

  // The Stats a tag names. An unknown name names none: '+Special' isn't guessed as a Stat.
  function statsOfTag(tag){
    const text=String(tag).replace(/[\[\]]/g,'').trim();
    if(!text.startsWith('+'))return [];
    if(/^\+Any Stat$/i.test(text))return [...STATS];
    const stats=text.slice(1).split(/\s+or\s+/i).map(name=>STATS.find(stat=>sameStat(stat,name)));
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

  root.PTUTrainerEngine=Object.freeze({
    STATS,MAX_INJURIES,baseStat,statsOfTag,statTagOptions,statTagBonuses,featureStatBonuses,effectiveStats,
    hitPoints,injuredHitPoints,actionPoints,evasion
  });
})(typeof window!=='undefined'?window:globalThis);
