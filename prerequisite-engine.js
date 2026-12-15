/* Evaluates prerequisite conditions from catalogue relations (see data/README.md).
 * A condition is an object whose first known key names its kind, for example
 *   {feature:'sage-sage'}  {skill:['Focus','Command'],rank:'Master'}  {any:[…]}
 * Results have three states: ok, invalid (confirmed unmet) and unknown (manual review).
 */
(function(root){
  'use strict';
  const RANKS=['Pathetic','Untrained','Novice','Adept','Expert','Master'];
  const MET=Object.freeze({ok:true,unknown:false,invalid:false,reason:'',missing:[],review:[]});
  const met=()=>({...MET,missing:[],review:[]});
  const unmet=(...missing)=>({ok:false,unknown:false,invalid:true,reason:`Unmet prerequisite: ${missing.join('; ')}`,missing,review:[]});
  const review=(...items)=>({ok:false,unknown:true,invalid:false,reason:'Prerequisite needs manual review',missing:[],review:items});
  const unique=list=>[...new Set(list)];

  function skillLabel(condition){
    const names=[].concat(condition.skill),count=condition.count||1;
    if(condition.skill==='any')return `${count} ${count>1?'Skills':'Skill'} at ${condition.rank} Rank`;
    if(names.length===1)return `${condition.rank} ${names[0]}`;
    return count>1?`${count} of ${names.join(', ')} at ${condition.rank} Rank`:`${condition.rank} ${names.join(' or ')}`;
  }

  const KINDS={
    all:(condition,context)=>{
      const failed=condition.all.map(child=>evaluate(child,context)).filter(result=>!result.ok);
      if(!failed.length)return met();
      const missing=unique(failed.flatMap(result=>result.missing)),reviewed=unique(failed.flatMap(result=>result.review));
      return missing.length?{...unmet(...missing),review:reviewed}:review(...reviewed);
    },
    any:(condition,context)=>{
      const results=condition.any.map(child=>evaluate(child,context));
      if(results.some(result=>result.ok))return met();
      const alternatives=results.map(result=>[...result.missing,...result.review].join(' + ')),detail=`One of: ${unique(alternatives).join(' / ')}`;
      return results.some(result=>result.unknown)?review(detail):unmet(detail);
    },
    feature:({feature,rank=1},context)=>{
      const name=context.featureName(feature),label=rank>1?`${name} Rank ${rank}`:name;
      if(!context.hasFeature(feature))return unmet(label);
      if(rank<=1)return met();
      // Ranks may not be recorded on the sheet: never report those as unmet.
      const owned=context.featureRank(feature);
      return owned==null?review(label):owned>=rank?met():unmet(label);
    },
    edge:({edge,choice},context)=>{
      const wanted=choice==='chosenType'?context.chosenType:choice,label=context.edgeName(edge)+(choice?` (${wanted||'Chosen Type'})`:'');
      if(!context.hasEdge(edge))return unmet(label);
      if(!choice)return met();
      const selected=context.edgeChoice(edge);
      if(!wanted||!selected)return review(label);
      return selected.toLowerCase()===wanted.toLowerCase()?met():unmet(label);
    },
    skill:(condition,context)=>{
      const names=condition.skill==='any'?context.skillNames:[].concat(condition.skill);
      const qualified=names.filter(name=>context.skillRank(name)>=RANKS.indexOf(condition.rank)+1).length;
      return qualified>=(condition.count||1)?met():unmet(skillLabel(condition));
    },
    typeLinkedSkill:({typeLinkedSkill:rank},context)=>context.typeLinkedSkills?.length
      ?evaluate({skill:context.typeLinkedSkills,rank},context):review(`${rank} in a Type-Linked Skill`),
    chosenType:({chosenType},context)=>!context.chosenType?review(`${chosenType} as Chosen Type`)
      :context.chosenType===chosenType?met():unmet(`${chosenType} as Chosen Type`),
    level:({level},context)=>context.trainerLevel>=level?met():unmet(`Trainer Level ${level}`),
    classFeatures:({classFeatures,count},context)=>{
      const owned=context.classFeatureCount(classFeatures);
      return owned>=count?met():unmet(`${count} ${context.className(classFeatures)} Features (${owned}/${count})`);
    },
    taggedFeatures:({taggedFeatures,count},context)=>{
      const owned=context.taggedFeatureCount(taggedFeatures);
      return owned>=count?met():unmet(`${count} [${taggedFeatures}] ${count>1?'Features':'Feature'} (${owned}/${count})`);
    },
    stat:({stat,min},context)=>context.statValue(stat)>=min?met():unmet(`${min} ${stat} Stat`),
    manual:({manual})=>review(manual)
  };
  const kindOf=condition=>Object.keys(KINDS).find(kind=>condition?.[kind]!==undefined);

  function evaluate(condition,context){
    const kind=kindOf(condition);
    return kind?KINDS[kind](condition,context):review('Unsupported prerequisite');
  }

  // Lowest Trainer Level at which the condition can be met.
  function requiredLevel(condition){
    if(condition?.level)return condition.level;
    if(condition?.all)return Math.max(1,...condition.all.map(requiredLevel));
    if(condition?.any?.length)return Math.min(...condition.any.map(requiredLevel));
    return 1;
  }

  // Every Feature a condition points to, for drawing dependency links.
  function featureLinks(condition,operator='AND'){
    if(condition?.feature)return [{id:condition.feature,rank:condition.rank||null,operator}];
    if(condition?.all)return condition.all.flatMap(child=>featureLinks(child,operator));
    if(condition?.any)return condition.any.flatMap(child=>featureLinks(child,'OR'));
    return [];
  }

  // Elements carrying a tag among the owned ones and everything they grant, each counted once.
  // The sheet doesn't record which `oneOf` grant was chosen: if an option is already owned it is taken as the
  // choice, otherwise the option giving the fewest elements is assumed.
  function countTagged(tag,ownedIds,tagsOf,grants={}){
    const found=new Set(),choices=[];
    const collect=(id,into)=>{
      if(into.has(id))return;
      into.add(id);
      for(const grant of grants[id]||[]){
        if(grant.oneOf)choices.push({options:grant.oneOf.map(grantId),into});
        else collect(grantId(grant),into);
      }
    };
    const tagged=ids=>[...ids].filter(id=>tagsOf(id)?.includes(tag)).length;
    for(const id of ownedIds)collect(id,found);
    const open=choices.filter(choice=>choice.into===found&&!choice.options.some(id=>found.has(id)));
    return tagged(found)+open.reduce((sum,{options})=>sum+Math.min(...options.map(id=>{
      const gained=new Set(found);collect(id,gained);return tagged(gained)-tagged(found);
    })),0);
  }
  const grantId=grant=>grant.feature||grant.order;

  root.PTUPrerequisiteEngine=Object.freeze({evaluate,requiredLevel,featureLinks,countTagged,kinds:Object.freeze(Object.keys(KINDS)),RANKS:Object.freeze(RANKS)});
})(typeof window!=='undefined'?window:globalThis);
