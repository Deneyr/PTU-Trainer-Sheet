// The profile of the Trainer: portrait, Classes, and the tags of what they have.

function renderProfile(){
 const classLabels=state.classes.map(classLabel).filter(Boolean),isNamed=({name})=>Boolean(String(name||'').trim());
 $('name').value=state.name||'';
 $('classSubtitle').textContent=classLabels.join(' / ').toUpperCase()||'UNASSIGNED TRAINER';
 $('avatarPreview').innerHTML=state.avatarData
  ?`<img src="${esc(state.avatarData)}" alt="Trainer portrait">`
  :'<div class="avatar-symbol">＋</div><span>SET TRAINER PORTRAIT</span>';
 $('profileMoney').textContent=`$${Number(state.money??5000).toLocaleString('en-US')}`;
 $('hudFeatures').innerHTML=profileTags(profileFeatures().filter(isNamed),'NO FEATURES SELECTED');
 $('hudEdges').innerHTML=profileTags(state.edges.filter(isNamed),'NO EDGES SELECTED');
 const abilities=[...trainerAbilities()].map(([element,sources])=>({element,sources}));
 const capabilities=[...trainerSpecialCapabilities()].map(([element,{sources,terrains}])=>
  ({element,sources,label:capabilityLabel(element,terrains)}));
 $('hudAbilities').innerHTML=profileLinks('ability',abilities,'NO ABILITIES');
 $('hudCapabilities').innerHTML=profileLinks('capability',capabilities,'NO SPECIAL CAPABILITIES');
}
// The Features of the save, then those that use no slot: the ones of the Classes themselves, and those that other Features give.
function profileFeatures(){
 const shown=[...state.features];
 for(const entry of state.classes){
  const root=classRootFeature(classOf(entry)),isBought=root&&state.features.some(feature=>featureOf(feature)?.id===root.id);
  if(root&&!isBought)shown.push({name:root.name,featureId:root.id,specialization:specializationNames(entry).join(', ')});
 }
 for(const id of grantedFeatureIds().keys()){
  const {name,category}=listFeature(id);
  // A Recipe isn't a Feature: it is listed with its Class.
  if(category!=='Recipe'&&!shown.some(({featureId})=>featureId===id))shown.push({name,featureId:id});
 }
 return shown;
}
function profileTags(entries,empty){
 const {maxRank,rankOf}=window.PTUFeatureEngine;
 const tag=entry=>{
  const item=listFeature(entry.featureId)||namedItem('features',entry),ranks=maxRank(item)>1?` ${rankOf(item,entry)}`:'';
  return `<span class="summary-tag">${esc(dotted(String(entry.name).trim()+ranks,entry.specialization))}</span>`;
 };
 return entries.map(tag).join('')||`<span class="summary-empty">${empty}</span>`;
}
// Tags that open the rules of an element. links: [{element, sources, label}].
function profileLinks(kind,links,empty){
 const tag=({element,sources,label=element.name})=>`<button type="button" class="summary-tag" data-${kind}-rules="${esc(element.id)}"
  title="Given by ${esc(sources.join(', '))}" aria-label="Read the rules of ${esc(label)}">${esc(label)}</button>`;
 return links.map(tag).join('')||`<span class="summary-empty">${empty}</span>`;
}

$('portraitInput').addEventListener('change',async ({target})=>{
 const dataUrl=await compressImage(target.files?.[0],800,1000);
 target.value='';
 if(!dataUrl)return;
 state.avatarData=dataUrl;
 renderProfile();save();
});
