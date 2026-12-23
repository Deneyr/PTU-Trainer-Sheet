/* PTU Feature acquisitions: Ranks (Core p. 58), Features given by other Features, and
 * Features or Edges picked through them. An acquisition entry stores its Rank in `rank`
 * (1 when absent) and one Stat choice per Rank. A picked element is an ordinary entry that
 * also names its source: {grantedBy: Feature id, pick: pick id}.
 */
(function(root){
  'use strict';

  function maxRank(item){
    return Number((item?.tags||[]).map(tag=>/^Ranked (\d+)$/.exec(tag)?.[1]).find(Boolean))||1;
  }
  function rankOf(item,entry){
    return Math.max(1,Math.min(maxRank(item),Math.floor(Number(entry?.rank))||1));
  }
  // Each Rank applies the tags again, so a "+Any Stat" tag is chosen once per Rank.
  function statChoiceKey(rank){
    return rank>1?`statChoice${rank}`:'statChoice';
  }

  // Features given by the owned ones, directly or not: Map of granted id → id of the Feature giving it.
  // grants: catalogue relations.grants; choicesFor(id): options chosen for the Class of that Feature;
  // qualifies(id): whether the prerequisites of a Feature granted "if qualified" are met.
  function grantedFeatures(ownedIds,grants={},choicesFor=()=>[],qualifies=()=>false){
    const granted=new Map(),queue=[...ownedIds];
    while(queue.length){
      const source=queue.shift();
      for(const grant of grants[source]||[]){
        const ids=grant.byChoice?choicesFor(source).map(choice=>grant.byChoice[choice]):[grant.feature];
        for(const id of ids){
          if(!id||granted.has(id)||(grant.ifQualified&&!qualifies(id)))continue;
          granted.set(id,source);queue.push(id);
        }
      }
    }
    return granted;
  }

  /* Abilities or Moves linked to an element: [{id, name, option, choice, rank, pokemon, temporary, chosen}]. kind: 'ability' or
   * 'move'. choice: its options, or those of its Class for a Class Feature. own: options chosen for it; ofClass: options chosen
   * with its Class; rank: the Rank owned. An element is `chosen` when nothing is left to choose for it. */
  function linkedElements(kind,{choice,grants=[],own=[],ofClass=[],rank=1}={}){
    const options=(choice?.options||[]).map(option=>({name:choice.of===kind?option.name:option[kind],option,chosen:own.includes(option.name)&&(!option.classChoice||ofClass.includes(option.classChoice))}));
    const given=grants.filter(grant=>grant[kind]).map(({[kind]:id,...link})=>({id,...link,chosen:(!link.choice||ofClass.includes(link.choice))&&(link.rank||1)<=rank}));
    return [...options.filter(link=>link.name),...given];
  }

  const pickType=pick=>pick.edges?'edges':'features';
  // Skill conditions naming one of the given Skills, reduced to those Skills.
  function skillConditions(condition,skills){
    if(condition.skill){const own=[].concat(condition.skill).filter(name=>skills.includes(name));return own.length?[{skill:own,rank:condition.rank}]:[];}
    return (condition.all||condition.any||[]).flatMap(child=>skillConditions(child,skills));
  }
  // Whether a pick of a [Branch] Class is made in each of its specializations.
  const followsSpecialization=pick=>pick[pickType(pick)].some(option=>option.specialization==='chosen');
  // Options of a pick, in printed order: [{id, requires}]. items: catalogue Edges or Features.
  // conditionsOf(item): its prerequisites. chosen: {classId, names} of the specialization it is made in.
  function pickOptions(pick,items,{conditionsOf=()=>[],chosen}={}){
    return pick[pickType(pick)].flatMap(option=>{
      if(option.specialization)return items.filter(item=>chosen&&item.classId===chosen.classId&&chosen.names.includes(item.specialization)).map(item=>({id:item.id}));
      if(option.prerequisiteSkill)return items.flatMap(item=>{
        const conditions=conditionsOf(item),met=skillConditions({all:conditions},option.prerequisiteSkill);
        return met.length?[{id:item.id,requires:[...conditions,{any:met}]}]:[];
      });
      if(typeof option==='string')return [{id:option}];
      if(option.category)return items.filter(item=>option.category==='any'||item.category===option.category).map(item=>({id:item.id}));
      return [{id:option.feature,requires:option.requires}];
    });
  }
  // times: how many times the Feature is owned, counting each Rank.
  function pickAllowance(pick,times,statMilestones=0){
    return (pick.count||1)*times*(pick.per==='statMilestone'?statMilestones:1);
  }
  const isPick=(entry,featureId,pickId)=>entry?.grantedBy===featureId&&entry.pick===pickId;
  /* Whether a Feature gives another one: in its grants (relations.grants of the catalogue), or as an option of one of its picks.
   * For drawing the links of a Class tree. */
  function givesFeature(source,id,grants=[]){
    const options=(source.picks||[]).flatMap(pick=>pick.features||[]);
    return grants.some(grant=>grant.feature===id)||options.some(option=>option===id||option.feature===id);
  }
  root.PTUFeatureEngine=Object.freeze({maxRank,rankOf,statChoiceKey,grantedFeatures,linkedElements,pickType,followsSpecialization,pickOptions,pickAllowance,isPick,givesFeature});
})(typeof window!=='undefined'?window:globalThis);
