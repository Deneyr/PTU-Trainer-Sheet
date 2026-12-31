// The pages of the Classes and Features in the PDF: a banner for each Class, then the full text of each Feature.

// The colours of the Classes, in their order: pdf.css.
const CLASS_HUES=4;
function classHue(index){return index<0?'is-general':`is-class-${index%CLASS_HUES+1}`;}

function featuresChapter(){
 const entries=pdfFeatures(),features=entries.filter(({item})=>item?.category!=='Recipe'),recipes=entries.filter(entry=>!features.includes(entry));
 const plural=(count,word)=>`${count} ${word}${count===1?'':(word.endsWith('s')?'es':'s')}`,{classes}=state;
 const line=`${plural(classes.length,'Class')}  /  ${plural(features.length,'Feature')}`,title='Classes & Features';
 const hero=pdfHead(title,line)+(classes.length?`<div class="banners">${classes.map(pdfClassBanner).join('')}</div>`:'');
 const cards=list=>list.map(pdfFeatureCard);
 return {look:'features',hero,title,top:classes.length?292:PDF_CONTINUED_TOP,areas:[
  {columns:2,items:cards(features)},{columns:2,items:recipes.length?[pdfTitle('Recipes'),...cards(recipes)]:[]}
 ]};
}
function pdfClassBanner(entry,index){
 const cls=classOf(entry),options=[entry.choice,entry.choice2].filter(Boolean).join(' · ');
 return `<div class="banner ${classHue(index)}"><i>${classIcon(cls)}</i>
  <div>${pdfFitted('banner-name',cls?.name||entry.name,26)}<p>${esc(options)}</p></div></div>`;
}
/* Every Feature: [{entry, item, index}]. index: its Class, or -1. Those of a Class follow each other, the one that carries its name
 * first; the General Features come last, with those of the gear. */
function pdfFeatures(){
 const recipes=[...grantedFeatureIds().keys()].map(listFeature).filter(({category})=>category==='Recipe').map(({id,name})=>({name,featureId:id}));
 const listed=[...profileFeatures(),...recipes,...gearEntries('features'),...featuresGivenByGear()].filter(({name})=>String(name||'').trim());
 const found=listed.map(entry=>{
  const item=featureOf(entry),classEntry=item&&classEntryOf(item,entry);
  return {entry,item,index:state.classes.indexOf(classEntry)};
 });
 const isRoot=({entry,index})=>index>=0&&sameName(entry.name,state.classes[index].name),order=({index})=>index<0?state.classes.length:index;
 return found.sort((a,b)=>order(a)-order(b)||isRoot(b)-isRoot(a));
}
function pdfFeatureCard({entry,item,index}){
 const {maxRank,rankOf}=window.PTUFeatureEngine,{choiceKeys}=window.PTUSpecializationEngine;
 const rankText=item&&maxRank(item)>1?` ${rankOf(item,entry)}`:'';
 const stats=[entry.statChoice,entry.statChoice2].filter(Boolean).map(stat=>`+1 ${stat}`),keys=item?.choice?choiceKeys(item,maxRank(item)):[];
 const chosen=[entry.specialization,...keys.map(key=>entry[key]),...stats,entry.gear&&`By ${entry.gear}`].filter(Boolean).join(' · ');
 return `<article class="feature ${classHue(index)}"><h3>${esc(item?.name||entry.name)}${rankText} <small>${esc(item?.activation||'')}</small></h3>
  ${chosen?`<p class="chosen">${esc(chosen)}</p>`:''}<p>${pdfRules(rulesText(item))}</p></article>`;
}