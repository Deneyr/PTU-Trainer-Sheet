// The cover of the PDF: the first Pokémon of the party in large, the Trainer, the party and the Classes.

const COVER_GROUND=742;

function coverChapter(party){
 const [lead]=party,{trainerId,level}=state,name=trainerTitle(),[first,...rest]=name.split(/\s+/);
 const hero=`${pdfScene(lead?typeSceneUrl(lead.types[0]):'assets/backgrounds/background.webp')}<div class="cover-shade"></div>
  <div class="cover-blade is-wide"></div><div class="cover-blade is-thin"></div><div class="cover-night"></div>
  ${pdfFitted('cover-ghost',first,340)}
  <img class="cover-logo" src="assets/logo/logo.webp" alt=""><p class="cover-game label">Pokémon Tabletop<br>United</p>
  <p class="cover-file label">Trainer dossier<br><b>${esc(trainerId)}</b></p>
  ${lead?`<div class="cover-shadow"></div>${pdfPokemonPicture(lead,'cover-lead',COVER_GROUND)}`:''}
  <div class="${classNames('cover-trainer',!lead&&'is-alone')}">${coverPortrait()}</div>
  ${pdfFitted('cover-first',first,120)}${pdfFitted('cover-last',rest.join(' '),33)}
  <div class="cover-level"><p class="label">Level</p><b>${level}</b></div>
  <div class="cover-party">${party.map(coverMember).join('')}</div>
  <div class="cover-classes">${state.classes.map(coverClass).join('')}</div>`;
 return {look:'cover',hero,top:PDF_CONTINUED_TOP,title:name,areas:[]};
}
// The portrait that the player chose, or the silhouette of the gear board.
function coverPortrait(){
 return state.avatarData?`<img class="is-portrait" src="${esc(state.avatarData)}" alt="">`:`<img src="${chosenSilhouette().src}" alt="">`;
}
function coverMember(view){
 // The kind of a variant, in brackets after its name, has no room here.
 const {types,level}=view,title=pdfPokemonName(view).replace(/ \(.*\)$/,'');
 return `<div class="cover-member">${pdfScene(typeSceneUrl(types[0],false))}${pdfPokemonPicture(view,'cover-member-art')}
  <div class="cover-member-name">${pdfFitted('cover-member-title',title,16)}<small>Lv ${level}</small></div></div>`;
}
function coverClass(entry){
 const cls=classOf(entry);
 return `<span><i>${classIcon(cls)}</i>${esc(cls?.name||entry.name)}</span>`;
}