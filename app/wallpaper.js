// The background image and its window, the logo, and the images chosen by the player.
// One visit in 100 shows the shiny logo instead of the one in index.html.
const SHINY_LOGO={src:'assets/logo/logo-shiny.webp',odds:1/100};
function drawLogo(random=Math.random){if(random()<SHINY_LOGO.odds)$('siteLogo').src=SHINY_LOGO.src;}
const WALLPAPER_KEY='ptu-trainer-wallpaper-v1';
const wallpaperCatalog=Array.isArray(window.PTU_BACKGROUNDS)?window.PTU_BACKGROUNDS:[];
const defaultWallpaper=wallpaperCatalog.find(item=>item.default===true)||null;
const defaultWallpaperPath=defaultWallpaper?.src||'';
let wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};
function applyWallpaper(){
 const rawOpacity=Number(wallpaper.opacity);
 const value=Math.max(0,Math.min(100,Number.isFinite(rawOpacity)?rawOpacity:80));
 document.documentElement.style.setProperty('--wallpaper-opacity',String(value/100));
 const imageSource=wallpaper.dataUrl||wallpaper.imagePath||'';
 if(imageSource){document.documentElement.style.setProperty('--user-wallpaper',`url("${imageSource}")`);}
 else document.documentElement.style.removeProperty('--user-wallpaper');
 const preview=$('wallpaperPreview'),empty=$('wallpaperPreviewEmpty');
 if(preview){preview.classList.toggle('has-image',!!imageSource);preview.style.backgroundImage=imageSource?`linear-gradient(115deg,#18232acc,#18232a55),url("${imageSource}")`:'';}
 if(empty)empty.hidden=!!imageSource;
 document.querySelectorAll('[data-wallpaper-path]').forEach(card=>card.classList.toggle('selected',card.dataset.wallpaperPath===wallpaper.imagePath&&!wallpaper.dataUrl));
 if($('wallpaperIntensity'))$('wallpaperIntensity').value=String(value);
 if($('wallpaperIntensityValue'))$('wallpaperIntensityValue').textContent=`${value}%`;
}
function saveWallpaper(){try{localStorage.setItem(WALLPAPER_KEY,JSON.stringify(wallpaper));}catch(error){alert('The background image could not be saved. Try a smaller image.');}}
function renderWallpaperCatalog(query=''){
 const grid=$('wallpaperGallery'),empty=$('wallpaperGalleryEmpty');if(!grid)return;
 const term=String(query||'').trim().toLowerCase();
 const matches=wallpaperCatalog.filter(item=>[item.name,item.category,...(item.tags||[])].join(' ').toLowerCase().includes(term));
 grid.replaceChildren();
 matches.forEach(item=>{const card=document.createElement('button');card.type='button';card.className='wallpaper-card';card.dataset.wallpaperPath=item.src;card.setAttribute('aria-label',`Use background: ${item.name}`);
 const image=document.createElement('img');image.src=item.thumbnail||item.src;image.alt='';image.loading='lazy';const label=document.createElement('span');label.textContent=item.name;const category=document.createElement('small');category.textContent=item.category||'BACKGROUND';card.append(image,label,category);card.addEventListener('click',()=>{wallpaper={...wallpaper,dataUrl:'',imagePath:item.src};applyWallpaper();saveWallpaper();});grid.append(card);});
 if(empty){empty.hidden=matches.length>0;empty.textContent=wallpaperCatalog.length?'NO MATCHING BACKGROUNDS':'NO BACKGROUNDS IN THE LIBRARY YET';}
 applyWallpaper();
}
// Path of a saved bundled wallpaper: its file may have changed format since. One that is gone gives way to the default.
function bundledWallpaperPath(path){
 const stem=value=>String(value||'').replace(/\.[^./]+$/,'');
 return (wallpaperCatalog.find(item=>item.src===path)||wallpaperCatalog.find(item=>stem(item.src)===stem(path)))?.src||defaultWallpaperPath;
}
function loadWallpaper(){try{const saved=JSON.parse(localStorage.getItem(WALLPAPER_KEY)||'null');if(saved&&typeof saved==='object'){const dataUrl=typeof saved.dataUrl==='string'?saved.dataUrl:'';const imagePath=typeof saved.imagePath==='string'?saved.imagePath:'';wallpaper={dataUrl,imagePath:dataUrl?'':bundledWallpaperPath(imagePath),opacity:Number.isFinite(Number(saved.opacity))?Number(saved.opacity):80};}}catch{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};}applyWallpaper();}
// Resizes and compresses an image in the browser so that it fits in localStorage. Returns '' after telling the user why it failed.
async function compressImage(file,maxWidth,maxHeight){
 if(!file)return '';
 if(!file.type.startsWith('image/')){alert('Please select an image file.');return '';}
 if(file.size>15*1024*1024){alert('Please choose an image smaller than 15 MB.');return '';}
 try{
  const bitmap=await createImageBitmap(file),scale=Math.min(1,maxWidth/bitmap.width,maxHeight/bitmap.height),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  const dataUrl=canvas.toDataURL('image/webp',.76);
  return dataUrl.startsWith('data:image/webp')?dataUrl:canvas.toDataURL('image/jpeg',.78);
 }catch(error){alert('This image could not be processed by the browser.');return '';}
}
async function readWallpaper(file){
 const dataUrl=await compressImage(file,1920,1400);if(!dataUrl)return;
 wallpaper.dataUrl=dataUrl;wallpaper.imagePath='';applyWallpaper();saveWallpaper();
}

$('wallpaperBtn').addEventListener('click',()=>{$('wallpaperDialog').showModal();renderWallpaperCatalog($('wallpaperSearch')?.value||'');});
$('wallpaperSearch').addEventListener('input',e=>renderWallpaperCatalog(e.target.value));
$('wallpaperInput').addEventListener('change',async e=>{await readWallpaper(e.target.files?.[0]);e.target.value='';});
$('wallpaperIntensity').addEventListener('input',e=>{wallpaper.opacity=Number(e.target.value);applyWallpaper();saveWallpaper();});
$('wallpaperReset').addEventListener('click',()=>{wallpaper={dataUrl:'',imagePath:defaultWallpaperPath,opacity:80};applyWallpaper();localStorage.removeItem(WALLPAPER_KEY);});
renderWallpaperCatalog();
loadWallpaper();
drawLogo();
