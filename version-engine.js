/* Rules versions. The catalogue holds the first version in full, and `versions` lists them all, oldest first: each one
 * after the first has the `changes` from its parent, as made by diff(). The parent is the version before it on the trunk,
 * or the one named in `from`: that makes a custom version, beside the trunk, which no other one builds on.
 *   a list:  {set: [elements added or replaced], remove: [keys], order: [keys], only when the order can't be deduced}
 *   a map:   {set: {key: value}, remove: [keys]}
 */
(function(root){
  'use strict';
  const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const keyOf=element=>element.id??element.name;
  // `relations` is a map of maps: each kind of link is compared apart.
  const isNested=name=>name==='relations';
  const unpublished=name=>name==='versions';

  // New elements go last, unless `order` says otherwise.
  function applyList(list=[],{set=[],remove=[],order}){
    const gone=new Set(remove),elements=new Map(list.filter(element=>!gone.has(keyOf(element))).map(element=>[keyOf(element),element]));
    for(const element of set)elements.set(keyOf(element),element);
    return order?order.map(key=>elements.get(key)):[...elements.values()];
  }
  function applyMap(map={},{set={},remove=[]}){
    const gone=new Set(remove);
    return {...Object.fromEntries(Object.entries(map).filter(([key])=>!gone.has(key))),...set};
  }
  function applyChanges(catalog,changes={}){
    const result={...catalog};
    for(const [name,change] of Object.entries(changes)){
      if(isNested(name))result[name]=Object.fromEntries(Object.entries(catalog[name]).map(([kind,map])=>[kind,change[kind]?applyMap(map,change[kind]):map]));
      else result[name]=Array.isArray(catalog[name])?applyList(catalog[name],change):applyMap(catalog[name],change);
    }
    return result;
  }

  function diffList(before,after){
    const old=new Map(before.map(element=>[keyOf(element),element])),keys=after.map(keyOf),kept=new Set(keys);
    const set=after.filter(element=>!same(old.get(keyOf(element)),element)),remove=[...old.keys()].filter(key=>!kept.has(key));
    const change={...(set.length&&{set}),...(remove.length&&{remove})};
    return same(applyList(before,change).map(keyOf),keys)?change:{...change,order:keys};
  }
  function diffMap(before,after){
    const set=Object.fromEntries(Object.entries(after).filter(([key,value])=>!same(before[key],value))),remove=Object.keys(before).filter(key=>!(key in after));
    return {...(Object.keys(set).length&&{set}),...(remove.length&&{remove})};
  }
  const withoutEmpty=changes=>Object.fromEntries(Object.entries(changes).filter(([,change])=>Object.keys(change).length));
  // What leads from one full catalogue to the next.
  function diff(before,after){
    const compare=(a,b)=>Array.isArray(b)?diffList(a,b):diffMap(a,b);
    return withoutEmpty(Object.fromEntries(Object.entries(after).filter(([name,value])=>!unpublished(name)&&(Array.isArray(value)||isObject(value))).map(([name,value])=>[name,
      isNested(name)?withoutEmpty(Object.fromEntries(Object.entries(value).map(([kind,map])=>[kind,diffMap(before[name][kind],map)]))):compare(before[name],value)])));
  }

  function versionsOf(base){return base?.versions||[];}
  function findVersion(base,id){return versionsOf(base).find(version=>version.id===id);}
  const isCustom=version=>Boolean(version.from);
  function parentOf(versions,version){
    const earlier=versions.slice(0,versions.indexOf(version)).filter(other=>!isCustom(other));
    return isCustom(version)?earlier.find(({id})=>id===version.from):earlier.at(-1);
  }
  const newest=base=>versionsOf(base).filter(version=>!isCustom(version)).at(-1);
  const built=new WeakMap();
  // The full catalogue of a version. One this site doesn't know yet reads as the newest of the trunk.
  function catalogAt(base,id){
    const versions=versionsOf(base),version=findVersion(base,id)||newest(base),parent=version&&parentOf(versions,version);
    if(!parent)return base;
    if(!built.has(base))built.set(base,new Map());
    const cache=built.get(base);
    if(!cache.has(version))cache.set(version,applyChanges(catalogAt(base,parent.id),version.changes));
    return cache.get(version);
  }
  /* Version of a Trainer being loaded: its own; the first one for a save made before versions existed; for a new Trainer,
   * the one preferred on this site, or else the newest of the trunk. */
  function startingVersion(base,saved,preferred){
    const versions=versionsOf(base);
    if(saved?.rulesVersion)return saved.rulesVersion;
    if(Object.keys(saved||{}).length)return versions[0]?.id;
    return findVersion(base,preferred)?.id??newest(base)?.id;
  }
  // An element as its newest version knows it, even when the version in use doesn't have it. A custom version only gives what
  // the trunk doesn't have. types: names of catalogue lists.
  function findElement(base,types,{id,name}){
    const wanted=String(name||'').trim().toLowerCase(),matches=element=>id?element.id===id:Boolean(wanted)&&element.name.toLowerCase()===wanted;
    const latest=[...versionsOf(base)].reverse();
    for(const version of [...latest.filter(version=>!isCustom(version)),...latest.filter(isCustom)]){
      const catalog=catalogAt(base,version.id);
      for(const type of types){const element=(catalog[type]||[]).find(matches);if(element)return element;}
    }
    return undefined;
  }
  root.PTUVersionEngine=Object.freeze({applyChanges,diff,versionsOf,findVersion,isCustom,parentOf,catalogAt,startingVersion,findElement});
})(typeof window!=='undefined'?window:globalThis);
