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
  // A Class may ask for several options, such as the two Mentor Skills.
  function classChoiceKey(number){
    return number>1?`choice${number}`:'choice';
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

  const pickType=pick=>pick.edges?'edges':'features';
  // Options of a pick, in printed order: [{id, requires}]. items: catalogue Edges or Features.
  function pickOptions(pick,items){
    return pick[pickType(pick)].flatMap(option=>{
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

  root.PTUFeatureEngine=Object.freeze({maxRank,rankOf,statChoiceKey,classChoiceKey,grantedFeatures,pickType,pickOptions,pickAllowance,isPick});
})(typeof window!=='undefined'?window:globalThis);
