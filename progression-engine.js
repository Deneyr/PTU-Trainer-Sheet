/* PTU Trainer advancement (Core pp. 13-15, 19-21): milestones, Stat points, and the Edge and Feature slots of each Level.
 *   chosen: the bonus taken at each milestone, {5: 'stats', 10: 'edges', …}
 *   extras: the Stat points spent in each Stat above its baseline, {HP: 2, Attack: 5, …}
 */
(function(root){
  'use strict';
  const MAX_LEVEL=50,CREATION_POINTS=10,CREATION_STAT_CAP=5;
  // Milestone Stat points are only for these two Stats.
  const ATTACK_STATS=['Attack','Special Attack'];
  // A milestone gives its Stat points on each even Level after it, until the next one. Level 5 also gives those of Levels 2 and 4.
  const MILESTONES=[
    {level:5,until:10,retroactive:2,choices:['stats','feature']},
    {level:10,until:20,choices:['stats','edges']},
    {level:20,until:30,choices:['stats','edges']},
    {level:30,until:40,choices:['stats','edges','feature']},
    {level:40,until:50,choices:['stats','edges','feature']}
  ];
  // These Levels open a Skill Rank and give a bonus Skill Edge, which can't reach that Rank.
  const BONUS_EDGES=[{level:2,rank:'Adept'},{level:6,rank:'Expert'},{level:12,rank:'Master'}];

  function trainerLevel(level){return Math.max(1,Math.min(MAX_LEVEL,Math.floor(Number(level)||1)));}
  function milestones(level){return MILESTONES.filter(milestone=>trainerLevel(level)>=milestone.level);}
  function taken(level,chosen,bonus){return milestones(level).filter(milestone=>milestone.choices.includes(bonus)&&chosen?.[milestone.level]===bonus);}
  function bonusEdges(level){return BONUS_EDGES.filter(bonus=>trainerLevel(level)>=bonus.level);}

  // total: every Stat point of the Trainer. attack: the part that must go to Attack or Special Attack.
  function statPoints(level,chosen={}){
    const current=trainerLevel(level);
    const attack=taken(level,chosen,'stats').reduce((sum,{level:start,until,retroactive=0})=>sum+retroactive+Math.floor(Math.min(current,until)/2)-Math.floor(start/2),0);
    return {total:CREATION_POINTS+current-1+attack,attack};
  }

  /* Judges the final allocation, as the Level of each point isn't recorded. An allocation is possible when no Stat exceeds
   * the 5 points of creation plus all those gained since, and the other Stats leave the milestone points to the two Attacks. */
  function allocation(extras={},level=1,chosen={}){
    const {total,attack}=statPoints(level,chosen),names=Object.keys(extras);
    const sum=list=>list.reduce((value,name)=>value+(Number(extras[name])||0),0);
    const used=sum(names),free=total-attack,freeUsed=sum(names.filter(name=>!ATTACK_STATS.includes(name)));
    const limits=Object.fromEntries(names.map(name=>[name,CREATION_STAT_CAP+trainerLevel(level)-1+(ATTACK_STATS.includes(name)?attack:0)]));
    return {
      used,total,attack,limits,
      freeExcess:Math.max(0,freeUsed-free),
      // Points left that only Attack and Special Attack can take.
      attackLeft:Math.max(0,total-used-Math.max(0,free-freeUsed)),
      canRaise:name=>used<total&&extras[name]<limits[name]&&(ATTACK_STATS.includes(name)||freeUsed<free)
    };
  }

  function slots(level,chosen={}){
    const current=trainerLevel(level);
    return {
      edges:4+Math.floor(current/2)+bonusEdges(level).length+taken(level,chosen,'edges').length*2,
      features:4+Math.floor((current-1)/2)+taken(level,chosen,'feature').length,
      trainingFeatures:1
    };
  }

  /* edges: those that use a slot, as {skill: is it a Skill Edge, requiredLevel}. A bonus Edge is a Skill Edge the Trainer
   * qualified for at that Level, other than the one of the Rank it opens: its required Level is lower.
   * Each bonus accepts whatever an earlier one does, so filling them in order fills as many as possible. */
  function bonusEdgeProblem(edges=[],level=1,chosen={}){
    const bonuses=bonusEdges(level),left=edges.filter(edge=>edge.skill),open=[];
    bonuses.forEach(bonus=>{const index=left.findIndex(edge=>edge.requiredLevel<bonus.level);if(index<0)open.push(bonus);else left.splice(index,1);});
    const regular=slots(level,chosen).edges-bonuses.length,excess=edges.length-(bonuses.length-open.length)-regular;
    return {open,excess:Math.max(0,Math.min(open.length,excess))};
  }

  /* What the Trainer still has to choose at this Level: only what is missing, as what is over a limit is a problem, not a choice.
   *   edges: those that use a slot, as in bonusEdgeProblem(). features: the regular Feature slots used. training: Training Features taken.
   * milestones: the Levels whose bonus isn't chosen. stats: the points to spend, attackStats of them only for the two Attacks.
   * bonusEdges: the bonus Skill Edges among the Edges to take, as {level, rank}. count: every choice left, 0 when all is done. */
  function choicesLeft({level=1,chosen={},extras={},edges=[],features=0,training=0}={}){
    const slot=slots(level,chosen),points=allocation(extras,level,chosen),edgesLeft=Math.max(0,slot.edges-edges.length);
    const stats=Math.max(0,points.total-points.used);
    const left={
      milestones:milestones(level).filter(milestone=>!milestone.choices.includes(chosen?.[milestone.level])).map(milestone=>milestone.level),
      stats,attackStats:Math.min(stats,points.attackLeft),
      edges:edgesLeft,bonusEdges:bonusEdgeProblem(edges,level,chosen).open.slice(0,edgesLeft),
      features:Math.max(0,slot.features-features),trainingFeatures:Math.max(0,slot.trainingFeatures-training)
    };
    return {...left,count:left.milestones.length+stats+edgesLeft+left.features+left.trainingFeatures};
  }
  root.PTUProgressionEngine=Object.freeze({
    milestones,statPoints,allocation,slots,bonusEdges,bonusEdgeProblem,choicesLeft,MAX_LEVEL,ATTACK_STATS:Object.freeze(ATTACK_STATS)
  });
})(typeof window!=='undefined'?window:globalThis);
