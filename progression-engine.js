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
  // The one of every even Level, and the bonus.
  const EDGES_OF_A_BONUS_LEVEL=2;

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

  /* edges: those that use a slot, as {skill: is it a Skill Edge, requiredLevel, takenAt: the Level it is dated with, if any}.
   * guided: the Level being chosen now, or 0. A bonus Edge is a Skill Edge the Trainer qualified for at that Level, other than the
   * one of the Rank it opens: its required Level is lower.
   * When the Edges of its Level are known (it is guided, or both of them are dated), one of these is the bonus: a Skill Edge of
   * another Level can't stand for it. Those bonuses are filled first. For the others, an Edge dated before the bonus isn't it, and
   * each bonus accepts whatever an earlier one does, so filling them in order fills as many as possible. */
  function bonusEdgeProblem(edges=[],level=1,chosen={},guided=0){
    const datedAt=at=>edges.filter(edge=>edge.takenAt===at),isKnown=at=>at===guided||datedAt(at).length>=EDGES_OF_A_BONUS_LEVEL;
    const bonuses=bonusEdges(level),left=edges.filter(edge=>edge.skill),filled=new Set();
    const isOfLevel=(edge,at)=>isKnown(at)?edge.takenAt===at:!edge.takenAt||edge.takenAt>=at;
    for(const bonus of [...bonuses.filter(({level:at})=>isKnown(at)),...bonuses.filter(({level:at})=>!isKnown(at))]){
      const index=left.findIndex(edge=>edge.requiredLevel<bonus.level&&isOfLevel(edge,bonus.level));
      if(index<0)continue;
      left.splice(index,1);
      filled.add(bonus);
    }
    const open=bonuses.filter(bonus=>!filled.has(bonus));
    const regular=slots(level,chosen).edges-bonuses.length,excess=edges.length-(bonuses.length-open.length)-regular;
    return {open,excess:Math.max(0,Math.min(open.length,excess))};
  }

  /* The Feature slot of a Level 5, 30 or 40 milestone only takes a General Feature: "Gain one General Feature for which you qualify"
   * (Core p. 19). features: the regular Feature slots used; general: those of them that General Features use. Returns the slots that
   * Classes and Class Features may use, and excess: how many of them use a milestone's slot. */
  function classFeatureSlots(features=0,general=0,level=1,chosen={}){
    const open=slots(level,chosen).features-taken(level,chosen,'feature').length;
    return {open,excess:Math.max(0,features-general-open)};
  }

  /* What the Trainer still has to choose at this Level: only what is missing, as what is over a limit is a problem, not a choice.
   *   edges: those that use a slot, as in bonusEdgeProblem(). features: the regular Feature slots used, general of them by General
   *   Features. training: Training Features taken. guided: the Level being chosen now, or 0.
   * milestones: the Levels whose bonus isn't chosen. stats: the points to spend, attackStats of them only for the two Attacks.
   * bonusEdges: the bonus Skill Edges among the Edges to take, as {level, rank}. classFeatures: the Features left that a Class or a
   * Class Feature may take, the others being General ones (classFeatureSlots()). count: every choice left, 0 when all is done. */
  function choicesLeft({level=1,chosen={},extras={},edges=[],features=0,general=0,training=0,guided=0}={}){
    const slot=slots(level,chosen),points=allocation(extras,level,chosen),edgesLeft=Math.max(0,slot.edges-edges.length);
    const stats=Math.max(0,points.total-points.used),featuresLeft=Math.max(0,slot.features-features);
    const classOpen=classFeatureSlots(features,general,level,chosen).open-(features-general);
    const left={
      milestones:milestones(level).filter(milestone=>!milestone.choices.includes(chosen?.[milestone.level])).map(milestone=>milestone.level),
      stats,attackStats:Math.min(stats,points.attackLeft),
      edges:edgesLeft,bonusEdges:bonusEdgeProblem(edges,level,chosen,guided).open.slice(0,edgesLeft),
      features:featuresLeft,classFeatures:Math.max(0,Math.min(featuresLeft,classOpen)),
      trainingFeatures:Math.max(0,slot.trainingFeatures-training)
    };
    return {...left,count:left.milestones.length+stats+edgesLeft+left.features+left.trainingFeatures};
  }
  /* What the dated choices take at each Level beyond what that Level gives (Core pp. 13-15, 19). A choice is dated with the Level it
   * was made at when that Level was guided; the others count as made before, so they are never judged.
   *   edges, features: the Levels of the Edges and of the Feature Ranks that use a slot, the free Training Feature included.
   *   stats: the Stat points, as {stat, level}.
   * Each problem is {kind, level, count, allowed}: kind is edges, features, stats, freeStats (points that milestone Stat points
   * leave to the two Attacks) or creationStat (more than 5 in one Stat at creation, with `stat`). A Level above the Trainer's isn't
   * judged: its choices come from before a correction lowered the Level, which the sheet reports by their names. */
  function datedProblems({level=1,chosen={},edges=[],features=[],stats=[]}={}){
    const problems=[];
    // What a Level adds to a figure. Level 1 gives the whole creation.
    const gained=(figure,at)=>figure(at)-(at>1?figure(at-1):0);
    const levels=[...new Set([...edges,...features,...stats.map(point=>point.level)])].filter(at=>at<=level).sort((a,b)=>a-b);
    for(const at of levels){
      const count=list=>list.filter(one=>one===at).length,points=stats.filter(point=>point.level===at);
      const over=(kind,used,allowed)=>{if(used>allowed)problems.push({kind,level:at,count:used,allowed});};
      over('edges',count(edges),gained(l=>slots(l,chosen).edges,at));
      over('features',count(features),gained(l=>slots(l,chosen).features+slots(l,chosen).trainingFeatures,at));
      const total=gained(l=>statPoints(l,chosen).total,at),attack=gained(l=>statPoints(l,chosen).attack,at);
      over('stats',points.length,total);
      over('freeStats',points.filter(point=>!ATTACK_STATS.includes(point.stat)).length,total-attack);
      if(at===1)for(const stat of new Set(points.map(point=>point.stat))){
        const spent=points.filter(point=>point.stat===stat).length;
        if(spent>CREATION_STAT_CAP)problems.push({kind:'creationStat',level:1,stat,count:spent,allowed:CREATION_STAT_CAP});
      }
    }
    return problems;
  }
  /* What Retraining costs in Trainer Experience (Core p. 22): 2 for a Feature (a Class is one, Core p. 58), 1 for an Edge, 1 to move
   * a Stat point. kind: classes, features, edges or stats. bank: the Experience Bank, which pays it: "You must have the appropriate
   * amount of Trainer Experience to spend; you cannot 'go back' a level to do so." Returns {cost, affordable}. */
  const RETRAIN_COSTS=Object.freeze({classes:2,features:2,edges:1,stats:1});
  function retrainCost(kind,bank=0){
    const cost=RETRAIN_COSTS[kind];
    if(!cost)throw Error(`Nothing of kind ${kind} is retrained`);
    return {cost,affordable:(Number(bank)||0)>=cost};
  }
  /* The Stats a dated Stat point can move to by Retraining (Core p. 22). Its Level keeps what it gave: a milestone point still goes
   * to Attack or Special Attack (Core p. 19, decided by the user for Retraining), and the creation keeps at most 5 in one Stat
   * (Core p. 15). No Stat passes its limit. extras: the points of each Stat above its base. log: the dated points, {stat, level}.
   * index: the point moved. A move never adds a problem to its Level or to the whole allocation. */
  function statMoveTargets({level=1,chosen={},extras={},log=[],index}={}){
    const point=log[index];
    if(!point)return [];
    const problemsAt=points=>datedProblems({level,chosen,stats:points}).filter(problem=>problem.level===point.level).length;
    const before=allocation(extras,level,chosen),problems=problemsAt(log);
    return Object.keys(extras).filter(stat=>{
      if(stat===point.stat)return false;
      const moved={...extras,[point.stat]:extras[point.stat]-1,[stat]:(Number(extras[stat])||0)+1};
      const after=allocation(moved,level,chosen);
      const dated=log.map((one,at)=>at===index?{...one,stat}:one);
      return moved[stat]<=before.limits[stat]&&after.freeExcess<=before.freeExcess&&problemsAt(dated)<=problems;
    });
  }
  root.PTUProgressionEngine=Object.freeze({
    milestones,statPoints,allocation,slots,bonusEdges,bonusEdgeProblem,classFeatureSlots,choicesLeft,datedProblems,retrainCost,statMoveTargets,MAX_LEVEL,
    ATTACK_STATS:Object.freeze(ATTACK_STATS),RETRAIN_COSTS
  });
})(typeof window!=='undefined'?window:globalThis);
