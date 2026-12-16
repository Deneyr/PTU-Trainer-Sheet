/* PTU Class choices and [Branch] Classes (Core pp. 58, 65).
 *
 * A Class may ask for options (`choice` in the catalogue), stored on its entry in `choice`, `choice2`…
 * A [Branch] Class can be taken again with other options: each entry of that Class is one specialization
 * and uses one Class slot. Its Features are of two kinds:
 *   - those of a single branch name it in the catalogue (`specialization: Bug`), and are taken once;
 *   - those tagged [Branch] are taken again in each specialization, so their entry records which one.
 */
(function(root){
  'use strict';

  const LEGACY_FIELDS=['specializationId','specializationType','classInstanceId','classInstanceType','chosenType','legacyMigration'];
  const isBranch=item=>Boolean(item?.tags?.includes('Branch'));
  const isRoot=item=>Boolean(item?.tags?.includes('Class'));
  // Entry fields holding the options of a Class or Feature. Most choices ask for a single one. ranks: highest Rank of the Feature.
  const choiceKeys=(item,ranks=1)=>Array.from({length:Math.max(item?.choice?.count||1,...Object.values(item?.choice?.countByFeatures||{}))*ranks},(_,index)=>index?`choice${index+1}`:'choice');
  // How many options a Class asks for now. Some grow with the Features of the Class: {2: 2} means two from 2 Features.
  function choiceCount(cls,classFeatures=0){
    const {count=1,countByFeatures={}}=cls?.choice||{};
    return Math.max(count,...Object.entries(countByFeatures).filter(([needed])=>classFeatures>=Number(needed)).map(([,total])=>total));
  }

  function chosenOptions(cls,entry){
    const names=Object.entries(entry||{}).filter(([key])=>/^choice\d*$/.test(key)).map(([,name])=>name);
    return (cls?.choice?.options||[]).filter(option=>names.includes(option.name));
  }
  // Free text options, such as the weapon type of Weapon of Choice: the different ones already written.
  function writtenOptions(item,entry){
    const texts=choiceKeys(item).map(key=>String(entry?.[key]||'').trim()).filter(Boolean);
    return texts.filter((text,index)=>texts.findIndex(other=>other.toLowerCase()===text.toLowerCase())===index);
  }
  // A Ranked Feature asks for its options again at each Rank. Rank at which the option of that position is chosen.
  const choiceRank=(item,index)=>Math.floor(index/(item.choice.count||1))+1;
  // A Feature taken again in each specialization of its Class.
  const isRepeatable=(cls,feature)=>isBranch(cls)&&isBranch(feature)&&!isRoot(feature);

  // Specialization an acquired Feature works under: null when it doesn't depend on one, '' when not recorded.
  function specializationOf(cls,feature,entry){
    if(!isBranch(cls)||isRoot(feature))return null;
    return feature.specialization||entry?.specialization||'';
  }
  // Whether a Class entry is the one a specialization refers to. Until it has options, it keeps unrecorded ones.
  function holds(cls,classEntry,specialization){
    if(specialization===null)return true;
    const names=chosenOptions(cls,classEntry).map(option=>option.name);
    return specialization?names.includes(specialization):!names.length;
  }

  /* Brings older saves to one Class entry per specialization. They kept a single entry for all of them,
   * and Type Ace recorded its Types apart (legacySpecializations: [{id, type}]).
   * classOf and featureOf return the catalogue item of an entry. Returns new lists.
   */
  function migrate({classes,features,legacySpecializations=[]},{classOf,featureOf}){
    const typeById=new Map(legacySpecializations.map(item=>[item.id,item.type])),revealed=new Map();
    const reveal=(cls,name)=>{
      if(!cls.choice.options.some(option=>option.name===name))return '';
      revealed.set(cls.id,[...(revealed.get(cls.id)||[]),name]);return name;
    };
    let entries=classes.map(source=>{
      const {selectedSpecializationId,typeAceRootStateVersion,classInstanceId,chosenType,...entry}=source,cls=classOf(source);
      if(!isBranch(cls))return source;
      if(classInstanceId&&chosenType)typeById.set(classInstanceId,chosenType);
      if(chosenType&&!entry.choice&&cls.choice.options.some(option=>option.name===chosenType))entry.choice=chosenType;
      return entry;
    });
    const owned=features.flatMap(source=>{
      const feature=featureOf(source),cls=feature?.classId&&classes.map(classOf).find(item=>item?.id===feature.classId);
      if(!isBranch(cls)||source.grantedBy)return [source];
      const entry={...source},recorded=entry.specialization||entry.specializationType||entry.classInstanceType||typeById.get(entry.specializationId||entry.classInstanceId)||entry.chosenType;
      LEGACY_FIELDS.forEach(field=>delete entry[field]);
      const name=reveal(cls,feature.specialization||recorded);
      // The Class entry now stands for its Class Feature.
      if(isRoot(feature))return [];
      if(isRepeatable(cls,feature)&&name)entry.specialization=name;
      return [entry];
    });
    for(const cls of new Set(classes.map(classOf).filter(isBranch))){
      const keys=choiceKeys(cls),own=entries.filter(entry=>classOf(entry)?.id===cls.id),held=new Set(own.flatMap(entry=>chosenOptions(cls,entry).map(option=>option.name)));
      const missing=[...new Set(revealed.get(cls.id)||[])].filter(name=>!held.has(name));
      own.forEach(entry=>keys.filter(key=>!entry[key]&&missing.length).forEach(key=>{entry[key]=missing.shift();}));
      const added=[];
      while(missing.length)added.push({name:cls.name,level:own[0].level,...Object.fromEntries(keys.filter(()=>missing.length).map(key=>[key,missing.shift()]))});
      const last=entries.indexOf(own[own.length-1]);
      entries=[...entries.slice(0,last+1),...added,...entries.slice(last+1)];
      const first=chosenOptions(cls,own[0])[0]?.name;
      if(first)owned.filter(entry=>!entry.specialization&&featureOf(entry)?.classId===cls.id&&isRepeatable(cls,featureOf(entry))).forEach(entry=>{entry.specialization=first;});
    }
    return {classes:entries,features:owned};
  }

  root.PTUSpecializationEngine=Object.freeze({isBranch,isRepeatable,choiceKeys,choiceCount,choiceRank,chosenOptions,writtenOptions,specializationOf,holds,migrate});
})(typeof window!=='undefined'?window:globalThis);
