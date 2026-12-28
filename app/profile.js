// The profile of the Trainer: portrait, Classes, and the tags of what they have.

function renderProfile(){
 const classLabels=state.classes.map(classLabel).filter(Boolean),isNamed=({name})=>Boolean(String(name||'').trim());
 $('name').value=state.name||'';
 $('classSubtitle').textContent=classLabels.join(' / ').toUpperCase()||'UNASSIGNED TRAINER';
 $('avatarPreview').innerHTML=state.avatarData
  ?`<img src="${esc(state.avatarData)}" alt="Trainer portrait">`
  :'<div class="avatar-symbol">＋</div><span>SET TRAINER PORTRAIT</span>';
 $('profileMoney').textContent=`$${Number(state.money??5000).toLocaleString('en-US')}`;
 const features=[...profileFeatures().filter(isNamed),...gearEntries('features'),...featuresGivenByGear()];
 $('hudFeatures').innerHTML=profileTags(features,'NO FEATURES SELECTED');
 $('hudEdges').innerHTML=profileTags([...state.edges.filter(isNamed),...gearEntries('edges')],'NO EDGES SELECTED');
 const lasting=trainerAbilities(false),lastingCapabilities=trainerSpecialCapabilities(false);
 const abilities=[...trainerAbilities()].map(([element,sources])=>({element,sources,isGear:!lasting.has(element)}));
 const capabilities=[...trainerSpecialCapabilities()].map(([element,{sources,terrains}])=>
  ({element,sources,label:capabilityLabel(element,terrains),isGear:!lastingCapabilities.has(element)}));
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
// What only the gear worn gives is blue, as on the Combat Stats and the Skill Matrix.
function profileTags(entries,empty){
 const {maxRank,rankOf}=window.PTUFeatureEngine;
 const tag=entry=>{
  const item=listFeature(entry.featureId)||namedItem('features',entry),ranks=maxRank(item)>1?` ${rankOf(item,entry)}`:'';
  const {gear}=entry,label=esc(dotted(String(entry.name).trim()+ranks,entry.specialization));
  return `<span class="${classNames('summary-tag',gear&&'is-gear')}"${gear?` title="Given by ${esc(gear)}"`:''}>${gear?'✦ ':''}${label}</span>`;
 };
 return entries.map(tag).join('')||`<span class="summary-empty">${empty}</span>`;
}
// Tags that open the rules of an element. links: [{element, sources, label, isGear}].
function profileLinks(kind,links,empty){
 const tag=({element,sources,label=element.name,isGear})=>`<button type="button" class="${classNames('summary-tag',isGear&&'is-gear')}"
  data-${kind}-rules="${esc(element.id)}" title="Given by ${esc(sources.join(', '))}"
  aria-label="Read the rules of ${esc(label)}">${isGear?'✦ ':''}${esc(label)}</button>`;
 return links.map(tag).join('')||`<span class="summary-empty">${empty}</span>`;
}

$('portraitInput').addEventListener('change',async ({target})=>{
 const dataUrl=await compressImage(target.files?.[0],800,1000);
 target.value='';
 if(!dataUrl)return;
 state.avatarData=dataUrl;
 renderProfile();save();
});
