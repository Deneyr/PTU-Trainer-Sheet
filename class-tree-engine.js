/* Class trees: the links between the Features of a Class, and the place of each one.
 *   link: {from, to, rank, operator}, by Feature id. rank and operator come from the prerequisite
 *   graph: {nodes, links, rootId, width, height, error}. A node is the Feature with {x, y, width, height, depth, unmapped}
 * The root is the Feature that the Class itself gives. Each column is one step further from it.
 */
(function(root){
  'use strict';
  // In pixels. The nodes are drawn at this size.
  const NODE={width:184,height:156},GAP={x:44,y:18},PADDING={x:22,y:24};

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

  // Graph of the given Features. Links to the others are left out.
  function layout(features,allLinks,rootId){
    const ids=features.map(({id})=>id),links=allLinks.filter(({from,to})=>ids.includes(from)&&ids.includes(to));
    const parents=new Map(ids.map(id=>[id,links.filter(({to})=>to===id).map(({from})=>from)]));
    let depthOf;
    try{depthOf=depths(ids,parents,rootId);}catch(error){return {nodes:features,links:[],rootId,error:error.message};}

    const columns=columnsOf(features,depthOf,parents);
    const heightOf=rows=>rows*NODE.height+(rows-1)*GAP.y;
    const height=PADDING.y*2+heightOf(Math.max(...columns.map(({length})=>length)));
    const width=PADDING.x*2+columns.length*NODE.width+(columns.length-1)*GAP.x;
    const placeOf=id=>{
      const depth=depthOf.get(id),column=columns[depth],top=(height-heightOf(column.length))/2;
      return {x:PADDING.x+depth*(NODE.width+GAP.x),y:top+column.indexOf(id)*(NODE.height+GAP.y),...NODE,depth};
    };
    const nodes=features.map(feature=>({...feature,...placeOf(feature.id),unmapped:feature.id!==rootId&&!parents.get(feature.id).length}));
    return {nodes,links,rootId,width,height,error:null};
  }
  root.PTUClassTreeEngine=Object.freeze({links,layout});
})(typeof window!=='undefined'?window:globalThis);
