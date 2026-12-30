// The background image and its window, the logo, and the images chosen by the player.
// One visit in 100 shows the shiny logo instead of the one in index.html.
const SHINY_LOGO={src:'assets/logo/logo-shiny.webp',odds:1/100};
function drawLogo(random=Math.random){
 if(random()<SHINY_LOGO.odds)$('siteLogo').src=SHINY_LOGO.src;
}
const WALLPAPER_KEY='ptu-trainer-wallpaper-v1';
const wallpaperCatalog=Array.isArray(window.PTU_BACKGROUNDS)?window.PTU_BACKGROUNDS:[];
const defaultWallpaper=wallpaperCatalog.find(item=>item.default===true)||null;
const defaultWallpaperPath=defaultWallpaper?.src||'';
// dataUrl: an image of the player, which hides the bundled one of imagePath. opacity: from 0 to 100.
function defaultLook(){return {dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};}
function opacityOf(value){
 const opacity=Number(value);
 return Number.isFinite(opacity)?opacity:defaultLook().opacity;
}
let wallpaper=defaultLook();
function applyWallpaper(){
 const value=clamp(opacityOf(wallpaper.opacity),0,100);
 document.documentElement.style.setProperty('--wallpaper-opacity',String(value/100));
 const imageSource=wallpaper.dataUrl||wallpaper.imagePath||'';
 if(imageSource){document.documentElement.style.setProperty('--user-wallpaper',`url("${imageSource}")`);}
 else document.documentElement.style.removeProperty('--user-wallpaper');
 const preview=$('wallpaperPreview'),empty=$('wallpaperPreviewEmpty');
 preview.classList.toggle('has-image',Boolean(imageSource));
 preview.style.backgroundImage=imageSource?`linear-gradient(115deg,#18232acc,#18232a55),url("${imageSource}")`:'';
 empty.hidden=Boolean(imageSource);
 document.querySelectorAll('[data-wallpaper-path]').forEach(card=>{
  card.classList.toggle('selected',card.dataset.wallpaperPath===wallpaper.imagePath&&!wallpaper.dataUrl);
 });
 $('wallpaperIntensity').value=String(value);
 $('wallpaperIntensityValue').textContent=`${value}%`;
}
function saveWallpaper(){
 try{localStorage.setItem(WALLPAPER_KEY,JSON.stringify(wallpaper));}
 catch{alert('The background image could not be saved. Try a smaller image.');}
}
function renderWallpaperCatalog(query=''){
 const empty=$('wallpaperGalleryEmpty'),term=String(query||'').trim().toLowerCase();
 const matches=wallpaperCatalog.filter(({name,category,tags=[]})=>[name,category,...tags].join(' ').toLowerCase().includes(term));
 $('wallpaperGallery').replaceChildren(...matches.map(wallpaperCard));
 empty.hidden=matches.length>0;
 empty.textContent=wallpaperCatalog.length?'NO MATCHING BACKGROUNDS':'NO BACKGROUNDS IN THE LIBRARY YET';
 applyWallpaper();
}
function wallpaperCard({name,category,src,thumbnail}){
 const card=document.createElement('button');
 card.type='button';
 card.className='wallpaper-card';
 card.dataset.wallpaperPath=src;
 card.setAttribute('aria-label',`Use background: ${name}`);
 card.innerHTML=`<img src="${esc(thumbnail||src)}" alt="" loading="lazy"><span>${esc(name)}</span><small>${esc(category||'BACKGROUND')}</small>`;
 card.addEventListener('click',()=>chooseWallpaper(src));
 return card;
}
// Path of a saved bundled wallpaper: its file may have changed format since. One that is gone gives way to the default.
function bundledWallpaperPath(path){
 const stem=value=>String(value||'').replace(/\.[^./]+$/,'');
 return (wallpaperCatalog.find(item=>item.src===path)||wallpaperCatalog.find(item=>stem(item.src)===stem(path)))?.src||defaultWallpaperPath;
}
function loadWallpaper(){
 const text=value=>typeof value==='string'?value:'';
 try{
  const saved=JSON.parse(localStorage.getItem(WALLPAPER_KEY)),dataUrl=text(saved?.dataUrl);
  if(saved&&typeof saved==='object'){
   wallpaper={dataUrl,imagePath:dataUrl?'':bundledWallpaperPath(text(saved.imagePath)),opacity:opacityOf(saved.opacity)};
  }
 }catch{wallpaper=defaultLook();}
 applyWallpaper();
}
// Resizes and compresses an image in the browser so that it fits in localStorage. Returns '' after telling the user why it failed.
// fallback: the format for a browser that can't write WebP. It gives a PNG by itself, which is far heavier but may be transparent.
// fill: the image fills the size, cut around its centre, instead of being kept whole within it.
async function compressImage(file,maxWidth,maxHeight,{fallback='image/jpeg',fill=false}={}){
 if(!file)return '';
 if(!file.type.startsWith('image/')){alert('Please select an image file.');return '';}
 if(file.size>15*1024*1024){alert('Please choose an image smaller than 15 MB.');return '';}
 try{
  const bitmap=await createImageBitmap(file),frame=pictureFrame(bitmap,maxWidth,maxHeight,fill);
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
  canvas.width=frame.width;canvas.height=frame.height;
  context.imageSmoothingQuality='high';
  context.drawImage(bitmap,frame.left,frame.top,frame.drawnWidth,frame.drawnHeight);
  bitmap.close?.();
  const dataUrl=canvas.toDataURL('image/webp',.76);
  return dataUrl.startsWith('data:image/webp')?dataUrl:canvas.toDataURL(fallback,.78);
 }catch{alert('This image could not be processed by the browser.');return '';}
}
// The size of the reduced image, and where the original is drawn in it. It is never enlarged.
function pictureFrame({width,height},maxWidth,maxHeight,fill){
 const ratios=[maxWidth/width,maxHeight/height],scale=Math.min(1,fill?Math.max(...ratios):Math.min(...ratios));
 const drawnWidth=Math.max(1,Math.round(width*scale)),drawnHeight=Math.max(1,Math.round(height*scale));
 const frame={width:Math.min(maxWidth,drawnWidth),height:Math.min(maxHeight,drawnHeight),drawnWidth,drawnHeight};
 return {...frame,left:(frame.width-drawnWidth)/2,top:(frame.height-drawnHeight)/2};
}
function chooseWallpaper(path){
 wallpaper={...wallpaper,dataUrl:'',imagePath:path};
 applyWallpaper();saveWallpaper();
}
function setWallpaperOpacity(value){
 wallpaper.opacity=Number(value);
 applyWallpaper();saveWallpaper();
}
// The bundled default comes back, and the saved choice is forgotten.
function resetWallpaper(){
 wallpaper=defaultLook();
 applyWallpaper();
 localStorage.removeItem(WALLPAPER_KEY);
}
async function readWallpaper(file){
 const dataUrl=await compressImage(file,1920,1400);
 if(!dataUrl)return;
 wallpaper={...wallpaper,dataUrl,imagePath:''};
 applyWallpaper();saveWallpaper();
}

$('wallpaperBtn').addEventListener('click',()=>{
 $('wallpaperDialog').showModal();
 renderWallpaperCatalog($('wallpaperSearch').value);
});
$('wallpaperSearch').addEventListener('input',({target})=>renderWallpaperCatalog(target.value));
$('wallpaperInput').addEventListener('change',async ({target})=>{
 await readWallpaper(target.files?.[0]);
 target.value='';
});
$('wallpaperIntensity').addEventListener('input',({target})=>setWallpaperOpacity(target.value));
$('wallpaperReset').addEventListener('click',resetWallpaper);
renderWallpaperCatalog();
loadWallpaper();
drawLogo();
