// The General Features, by category. Those of a Class are taken from its tree.

// The categories in the order they are shown.
const FEATURE_CATEGORIES={
 'Pokémon Raising and Battling':{icon:'◈',subtitle:'POKÉMON CARE & DEVELOPMENT'},
 Training:{icon:'✦',subtitle:'DUAL-USE · TRAINING / ORDERS'},
 Orders:{icon:'⚔',subtitle:'COMMANDS & BATTLEFIELD TACTICS'},
 Combat:{icon:'◆',subtitle:'TRAINER COMBAT OPTIONS'},
 Other:{icon:'◇',subtitle:'GENERAL UTILITY & SUPPORT'}
};
function generalFeatures(){return catalogFor('features').filter(({category})=>category!=='Class Feature');}
// Also shown here: a Feature that isn't in the catalogue, and one whose Class the Trainer no longer has.
function isGeneralFeatureEntry(entry){
 const item=namedItem('features',entry);
 const isGeneral=item?item.category!=='Class Feature'&&!entry.classId:!entry.grantedBy||isOutOfRules('features',entry);
 return isGeneral||isOrphan(entry);
}

function drawGeneralFeatures(entries){
 const groups=Object.entries(FEATURE_CATEGORIES).map(([category,{icon,subtitle}])=>{
  const own=entries.filter(({item,orphan})=>(!orphan&&item?.category||'Other')===category);
  if(!own.length)return '';
  const count=`${own.length} FEATURE${own.length===1?'':'S'}`;
  return buildGroup({icon,subtitle,title:category,count,body:own.map(judged=>elementCard(judged)).join('')});
 });
 $('featuresList').innerHTML=groups.join('')||`<div class="build-group-empty">
  <span>＋</span><strong>NO GENERAL FEATURES SELECTED</strong><small>Search the catalogue above to add a Feature.</small>
 </div>`;
 $('featuresAddControl').innerHTML=addByNameControl({
  id:'featureToAdd',listId:'featureCatalogOptions',label:'GENERAL FEATURE',prompt:'Search a General Feature or Order…',
  items:generalFeatures(),action:'data-feature-add',button:'ADD FEATURE'
 });
}

function addFeature(){
 const entry=({id,name})=>({name,featureId:id,level:state.level});
 addNamed($('featureToAdd'),{list:generalFeatures(),owned:state.features,entry});
}
onAction('click',{featureAdd:addFeature});
