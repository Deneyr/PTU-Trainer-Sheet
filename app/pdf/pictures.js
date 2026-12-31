/* The pictures of the PDF. On paper they are much larger than on the screen, and a PDF reader shows the pixels of one that is too small:
 * each one is drawn again here at the size of its place, smoothly. */

// How many pixels of a picture for each pixel of the page, and the most that a picture has.
const PDF_DENSITY=3,PDF_LARGEST=2000;
const PICTURE_WAIT=20000,PICTURES_AT_ONCE=6;
// A picture enlarged or reduced less than this is right as it is.
const PICTURE_CLOSE_ENOUGH=[.8,1.15];

// Fills every place of the document, a few at once. A picture that can't be loaded leaves what is behind it.
async function drawPictures(body,onProgress){
 const bitmaps=new Map(),urls=[];
 const bitmapOf=address=>{
  if(!bitmaps.has(address))bitmaps.set(address,loadBitmap(address));
  return bitmaps.get(address);
 };
 const jobs=[
  ...[...body.querySelectorAll('[data-picture]')].map(place=>()=>fillPicture(place,bitmapOf,urls)),
  ...[...body.querySelectorAll('.gear-picture')].map(image=>()=>redrawItem(image,bitmapOf,urls)),
  ...[...body.querySelectorAll('[data-scene]')].map(place=>()=>fillScene(place,bitmapOf,urls))
 ];
 let next=0,done=0;
 const work=async()=>{
  while(next<jobs.length){
   await jobs[next++]();
   onProgress(++done/jobs.length);
  }
 };
 await Promise.all(Array.from({length:PICTURES_AT_ONCE},work));
 for(const loading of bitmaps.values())loading.then(bitmap=>bitmap.close(),()=>{});
 return urls;
}
async function loadBitmap(address){
 const answer=await fetch(address,{signal:AbortSignal.timeout(PICTURE_WAIT),referrerPolicy:'no-referrer'});
 if(!answer.ok)throw Error(`${answer.status} ${address}`);
 return createImageBitmap(await answer.blob());
}
/* Gives an image its address, and waits until it is loaded. Fails when it can't be. decode() would wait for ever while the tab is hidden, as
 * nothing is drawn then. */
function loadImage(image,address){
 return new Promise((done,fail)=>{
  image.onload=()=>done(image);
  image.onerror=()=>fail(Error(`Not a picture: ${address}`));
  setTimeout(()=>fail(Error(`Too long: ${address}`)),PICTURE_WAIT);
  image.referrerPolicy='no-referrer';
  image.src=address;
 });
}
function newImage(address,place){return loadImage(place.ownerDocument.createElement('img'),address);}

// ---------- One place

async function fillPicture(place,bitmapOf,urls){
 for(const address of JSON.parse(place.dataset.picture)){
  try{
   const bitmap=await bitmapOf(address),url=await redrawn(bitmap,shownWidth(bitmap,place));
   urls.push(url);
   place.replaceChildren(await newImage(url,place));
   if(place.dataset.ground)standOn(place,bitmap);
   return;
  }catch{
   // Another site may show a picture without letting a page read it: it is then used as it is.
   const image=await newImage(address,place).catch(()=>null);
   if(image)return place.replaceChildren(image);
  }
 }
}
// The width that a picture takes in its place, where it is whole.
function shownWidth({width,height},{clientWidth,clientHeight}){return Math.min(clientWidth,clientHeight*width/height);}
// The picture of an item of the bag or of the gear, over its icon.
async function redrawItem(image,bitmapOf,urls){
 try{
  const bitmap=await bitmapOf(image.getAttribute('src')),url=await redrawn(bitmap,shownWidth(bitmap,image.parentElement));
  urls.push(url);
  await loadImage(image,url);
  image.nextElementSibling?.remove();
 }catch{image.remove();}
}
async function fillScene(place,bitmapOf,urls){
 let address=place.dataset.scene;
 try{
  const bitmap=await bitmapOf(address);
  // The scenery covers its place: its shortest side decides. It is soft, so half of the density is enough.
  const width=Math.max(place.clientWidth,place.clientHeight*bitmap.width/bitmap.height)/2;
  address=await redrawn(bitmap,width,{isOpaque:true});
  urls.push(address);
 }catch{/* A page opened from the disk can't read its own files, but shows them. */}
 // An image, as nothing tells when a background is loaded: the page could be printed without it.
 const image=await newImage(address,place).catch(()=>null);
 if(image)place.replaceChildren(image);
}

// ---------- The drawing

async function redrawn(bitmap,shown,{isOpaque=false}={}){
 const width=Math.max(1,Math.round(Math.min(shown*PDF_DENSITY,PDF_LARGEST))),ratio=width/bitmap.width,[less,more]=PICTURE_CLOSE_ENOUGH;
 const isKept=ratio>less&&ratio<more,size=isKept?bitmap.width:width;
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:!isOpaque});
 canvas.width=size;
 canvas.height=Math.max(1,Math.round(size*bitmap.height/bitmap.width));
 context.imageSmoothingQuality='high';
 context.drawImage(bitmap,0,0,canvas.width,canvas.height);
 if(ratio>=more&&!isOpaque)firmUp(context,canvas,ratio);
 const blob=await new Promise(done=>isOpaque?canvas.toBlob(done,'image/jpeg',.86):canvas.toBlob(done));
 return URL.createObjectURL(blob);
}
// Enlarging blurs: this gives back some contrast to the drawing, and a clean outline.
function firmUp(context,{width,height},ratio){
 const image=context.getImageData(0,0,width,height),{data}=image,before=new Uint8ClampedArray(data);
 const reach=Math.max(1,Math.round(ratio*.6)),row=width*4,gain=.275,slope=Math.max(1,ratio*.75);
 const beside=[-reach*4,reach*4,-reach*row,reach*row];
 for(let y=reach;y<height-reach;y++)for(let x=reach;x<width-reach;x++){
  const at=y*row+x*4;
  // Only inside the drawing: its outline has nothing to be compared with.
  if(before[at+3]<250||beside.some(step=>before[at+step+3]<=250))continue;
  for(let part=at;part<at+3;part++){
   data[part]=before[part]+gain*(before[part]*4-beside.reduce((sum,step)=>sum+before[part+step],0));
  }
 }
 for(let at=3;at<data.length;at+=4){
  if(!before[at]||before[at]===255)continue;
  const sharp=Math.min(1,Math.max(0,(before[at]/255-.55)*slope+.5));
  data[at]=255*sharp*sharp*(3-2*sharp);
 }
 context.putImageData(image,0,0);
}
/* Moves a picture so that the feet of what it shows are on the ground: illustrations leave some room under them, never the same. */
const GROUND_SAMPLE=200;
function standOn(place,bitmap){
 const {width,height}=bitmap,canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:true});
 canvas.width=canvas.height=GROUND_SAMPLE;
 context.drawImage(bitmap,0,0,GROUND_SAMPLE,GROUND_SAMPLE);
 const {data}=context.getImageData(0,0,GROUND_SAMPLE,GROUND_SAMPLE);
 let last=data.length-1;
 while(last>3&&data[last]<=128)last-=4;
 const lowest=(Math.floor(last/4/GROUND_SAMPLE)+1)/GROUND_SAMPLE,shownHeight=shownWidth(bitmap,place)*height/width;
 // The picture is in the middle of its place.
 const feet=(place.clientHeight-shownHeight)/2+lowest*shownHeight;
 place.style.top=`${Number(place.dataset.ground)-feet}px`;
}