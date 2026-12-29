/* Class trees: the links between the Features of a Class, and the place of each one.
 *   link: {from, to, rank, operator}, by Feature id. rank and operator come from the prerequisite
 *   graph: {nodes, links, rootId, columns, rows, error}. columns, rows: the size of its grid
 *   A node is the Feature with {column, row, level, rails, unmapped}. The nodes follow each other as in an indented list:
 *     column, row: its place in the grid. A column is centred, so a row can be a half
 *     level, rails: its place in the list, where each Feature is under one of those it needs. A rail is a line on its left,
 *       {at, from, to, isEnd}: at the level `at`, the links from a Feature to others. isEnd: it stops here, at this Feature
 * The root is the Feature that the Class itself gives. Each column is one step further from it. The size of a node is up to the page.
 */
(function(root){
  'use strict';
  /* Links of each Feature to those it needs.
   * needed(feature): its prerequisite Features, as {id, rank, operator}
   * gives(feature, id): true when a Feature gives this one */
  function links(features,rootId,{needed,gives}){
    const isShown=id=>features.some(feature=>feature.id===id);
    // What another Feature of the Class gives, such as an Archive, is linked to the first one giving it.
    const inTree=link=>isShown(link.id)?link:{...link,id:features.find(feature=>gives(feature,link.id))?.id};
    return features.filter(feature=>feature.id!==rootId).map(feature=>{
      const found=needed(feature).map(inTree).filter(({id},index,list)=>
        id!==feature.id&&isShown(id)&&list.findIndex(other=>other.id===id)===index);
      // Any other Feature already needs the root. One that needs no Feature hangs from the root.
      const others=found.filter(({id})=>id!==rootId);
      return (others.length?others:found.length?found:[{id:rootId}]).map(({id,rank,operator})=>({from:id,to:feature.id,rank,operator}));
    }).flat();
  }

  // Steps between the root and each Feature, along the longest way: Feature id → number. Throws when the links turn in circles.
  function depths(ids,parents,rootId){
    const known=new Map([[rootId,0]]),visiting=new Set();
    function depth(id){
      if(known.has(id))return known.get(id);
      if(visiting.has(id))throw new Error(`Dependency cycle at ${id}`);
      visiting.add(id);
      const value=1+Math.max(0,...parents.get(id).map(depth));
      visiting.delete(id);
      known.set(id,value);
      return value;
    }
    ids.forEach(depth);
    return known;
  }

  // Features of each column, from top to bottom. Each one is near the middle of those it needs, so that few links cross.
  function columnsOf(features,depthOf,parents){
    const columns=[],rowOf=new Map();
    features.forEach((feature,index)=>(columns[depthOf.get(feature.id)]??=[]).push({id:feature.id,index}));
    return columns.map(column=>{
      const middle=({id,index})=>{
        const needed=parents.get(id);
        return needed.length?needed.reduce((sum,parent)=>sum+(rowOf.get(parent)??0),0)/needed.length:index;
      };
      const ids=column.map(item=>({...item,middle:middle(item)})).sort((a,b)=>a.middle-b.middle||a.index-b.index).map(({id})=>id);
      ids.forEach((id,row)=>rowOf.set(id,row));
      return ids;
    });
  }

  /* The Features as an indented list: {id, level, rails} of each one, from top to bottom.
   * children: Map of Feature id → ids of those placed under it. */
  function outlineOf(children,rootId){
    const list=[];
    function add(id,level,rails){
      list.push({id,level,rails});
      const under=children.get(id)||[];
      under.forEach((child,index)=>{
        const later=under.slice(index+1),passing=later.length?[{at:level,from:id,to:later,isEnd:false}]:[];
        // The lines of the Features above go on beside this one, as long as they lead further down.
        const above=rails.filter(({isEnd})=>!isEnd);
        add(child,level+1,[...above,...passing,{at:level,from:id,to:[child],isEnd:true}]);
      });
    }
    add(rootId,0,[]);
    return list;
  }

  // Graph of the given Features. Links to the others are left out.
  function layout(features,allLinks,rootId){
    const ids=features.map(({id})=>id),links=allLinks.filter(({from,to})=>ids.includes(from)&&ids.includes(to));
    const parents=new Map(ids.map(id=>[id,links.filter(({to})=>to===id).map(({from})=>from)]));
    let depthOf;
    try{depthOf=depths(ids,parents,rootId);}catch(error){return {nodes:features,links:[],rootId,error:error.message};}

    const columns=columnsOf(features,depthOf,parents),rows=Math.max(...columns.map(({length})=>length));
    // In the list, a Feature is under the one just before it on the longest way. Without any, it is under the root.
    const children=new Map();
    for(const id of columns.flat().filter(id=>id!==rootId)){
      const parent=parents.get(id).find(one=>depthOf.get(one)===depthOf.get(id)-1)??rootId;
      children.set(parent,[...(children.get(parent)||[]),id]);
    }
    const nodes=outlineOf(children,rootId).map(({id,level,rails})=>{
      const column=depthOf.get(id),row=columns[column].indexOf(id)+(rows-columns[column].length)/2;
      return {...features.find(feature=>feature.id===id),column,row,level,rails,unmapped:id!==rootId&&!parents.get(id).length};
    });
    return {nodes,links,rootId,columns:columns.length,rows,error:null};
  }
  root.PTUClassTreeEngine=Object.freeze({links,layout});
})(typeof window!=='undefined'?window:globalThis);
