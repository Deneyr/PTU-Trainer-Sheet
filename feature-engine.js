/* PTU Feature acquisitions: Ranks (Core p. 58) and Features given by other Features.
 * An acquisition entry stores its Rank in `rank` (1 when absent) and one Stat choice per Rank.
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
  // grants: catalogue relations.grants; choiceFor(id): option chosen for the Class of that Feature.
  function grantedFeatures(ownedIds,grants={},choiceFor=()=>null){
    const granted=new Map(),queue=[...ownedIds];
    while(queue.length){
      const source=queue.shift();
      for(const grant of grants[source]||[]){
        const id=grant.byChoice?grant.byChoice[choiceFor(source)]:grant.feature;
        if(!id||granted.has(id))continue;
        granted.set(id,source);queue.push(id);
      }
    }
    return granted;
  }

  root.PTUFeatureEngine=Object.freeze({maxRank,rankOf,statChoiceKey,grantedFeatures});
})(typeof window!=='undefined'?window:globalThis);
