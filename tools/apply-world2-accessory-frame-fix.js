const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORLD_FILES = [
  path.join(ROOT, 'mundo-2', 'game.js'),
  path.join(ROOT, 'mundo-2-1', 'game.js'),
];
const STYLE_FILES = [
  path.join(ROOT, 'mundo-2', 'styles.css'),
  path.join(ROOT, 'mundo-2-1', 'styles.css'),
];

const ACCESSORIES = `const ACCESSORIES=[{"id":"","name":"Sin accesorio","cost":0,"className":"","color":""},{"id":"red-jump-cap","name":"Gorra roja de salto","cost":180,"className":"hat-red","color":"#ef3434"},{"id":"green-jump-cap","name":"Gorra verde de salto","cost":180,"className":"hat-green","color":"#2ebc59"}];`;

function findBalanced(text, start, openChar, closeChar) {
  const open = text.indexOf(openChar, start);
  if (open < 0) throw new Error(`No se encontro ${openChar}`);
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        quote = '';
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === openChar) depth++;
    if (ch === closeChar) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  throw new Error(`No se encontro cierre para ${openChar}`);
}

function replaceFunction(text, name, replacement) {
  const marker = `function ${name}(`;
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`No se encontro funcion ${name}`);
  const end = findBalanced(text, start, '{', '}');
  return text.slice(0, start) + replacement + text.slice(end);
}

function removeFunction(text, name) {
  const marker = `function ${name}(`;
  let start = text.indexOf(marker);
  while (start >= 0) {
    const end = findBalanced(text, start, '{', '}');
    text = text.slice(0, start) + text.slice(end);
    start = text.indexOf(marker);
  }
  return text;
}

function insertOrReplaceAccessories(text) {
  if (text.includes('const ACCESSORIES=')) {
    const start = text.indexOf('const ACCESSORIES=');
    const arrayStart = text.indexOf('[', start);
    const arrayEnd = findBalanced(text, arrayStart, '[', ']');
    let end = arrayEnd;
    if (text[end] === ';') end++;
    return text.slice(0, start) + ACCESSORIES + text.slice(end);
  }

  const skinsStart = text.indexOf('const SKINS=');
  if (skinsStart < 0) throw new Error('No se encontro const SKINS');
  const arrayStart = text.indexOf('[', skinsStart);
  const arrayEnd = findBalanced(text, arrayStart, '[', ']');
  let insertAt = arrayEnd;
  if (text[insertAt] === ';') insertAt++;
  return text.slice(0, insertAt) + ACCESSORIES + text.slice(insertAt);
}

function patchGame(file) {
  let game = fs.readFileSync(file, 'utf8');
  game = insertOrReplaceAccessories(game);
  game = removeFunction(game, 'ensureShopDefaults');
  game = removeFunction(game, 'buyAccessory');
  game = replaceFunction(
    game,
    'availableStars',
    "function ensureShopDefaults(){if(!shop||typeof shop!=='object')shop={skin:'',owned:[''],spent:0,accessory:'',ownedAccessories:['']};if(!Array.isArray(shop.owned))shop.owned=[''];if(!shop.owned.includes(''))shop.owned.unshift('');if(!Array.isArray(shop.ownedAccessories))shop.ownedAccessories=[''];if(!shop.ownedAccessories.includes(''))shop.ownedAccessories.unshift('');if(shop.accessory==null)shop.accessory=''}function availableStars(){ensureShopDefaults();return totalStars()-(parseInt(shop.spent)||0)}"
  );
  game = replaceFunction(
    game,
    'saveShop',
    "function saveShop(){ensureShopDefaults();localStorage.setItem(STORAGE+'_shop',JSON.stringify(shop));applySkin()}"
  );
  game = replaceFunction(
    game,
    'applySkin',
    `function applySkin(){
  if(!turtle)return;
  ensureShopDefaults();
  let s=SKINS.find(x=>x.id===(shop.skin||''))||SKINS[0];
  let a=ACCESSORIES.find(x=>x.id===(shop.accessory||''))||ACCESSORIES[0];
  turtle.className='turtle custom-skin '+(s.id||'classic-skin')+(a.className?' has-accessory '+a.className:'');
  let sh=turtle.querySelector('.shape');
  if(!sh){
    sh=document.createElement('div');
    sh.className='shape';
    turtle.appendChild(sh);
  }
  sh.style.backgroundImage='none';
  sh.innerHTML='<img class="moveSprite" alt="tortuga" src="'+(s.moveImg||s.img)+'">'+(a.id?'<span class="turtleAccessory '+a.className+'" aria-hidden="true"></span>':'');
}`
  );
  game = replaceFunction(
    game,
    'buySkin',
    "function buySkin(id,cost){ensureShopDefaults();if(shop.owned.includes(id)){shop.skin=id;saveShop();openShop();return}if(availableStars()<cost){msg('Tienda','Te faltan copas para esta tortuga.<br><b>Disponibles:</b> '+availableStars()+' 🏆');return}shop.spent=(parseInt(shop.spent)||0)+cost;shop.owned.push(id);shop.skin=id;saveShop();openShop()}"
  );
  game = replaceFunction(
    game,
    'openShop',
    `function buyAccessory(id,cost){ensureShopDefaults();if(shop.ownedAccessories.includes(id)){shop.accessory=id;saveShop();openShop();return}if(availableStars()<cost){msg('Tienda','Te faltan copas para este accesorio.<br><b>Disponibles:</b> '+availableStars()+' 🏆');return}shop.spent=(parseInt(shop.spent)||0)+cost;shop.ownedAccessories.push(id);shop.accessory=id;saveShop();openShop()}
function openShop(){ensureShopDefaults();let html='<div class="shopHeader"><div><span class="shopTitle">Tienda de tortugas</span><div class="shopSub">Canjea skins y accesorios con tus copas. Los accesorios funcionan con cualquier tortuga.</div></div><div class="shopStars"><span>Saldo disponible</span><b>'+availableStars()+' 🏆</b></div></div>'+'<div class="shopNote">Primero elige la tortuga y luego su accesorio. Las gorras rojas y verdes cuestan 180 🏆 cada una y se equipan sobre cualquier skin desbloqueada.</div><div class="shopSectionTitle">Tortugas</div><div class="shopGrid">';SKINS.forEach(s=>{let owned=(shop.owned||['']).includes(s.id);let usingSkin=(shop.skin||'')===s.id;let cta=owned?(usingSkin?'Usando':'Usar'):'Canjear';let tagClass=s.cost===0?'free':(owned?'owned':'locked');let tagText=s.cost===0?'Gratis':(owned?'Desbloqueada':'Premium');html+='<div class="shopItem '+(usingSkin?'active':'')+'"><div class="shopImgWrap"><img class="shopImg" src="'+s.img+'" alt="'+s.name+'"></div><div class="shopName">'+s.name+'</div><div class="shopPrice">'+(s.cost===0?'Gratis':s.cost+' 🏆')+'</div><span class="shopTag '+tagClass+'">'+tagText+'</span><button data-id="'+s.id+'" data-cost="'+s.cost+'" onclick="buySkin(this.dataset.id,parseInt(this.dataset.cost))">'+cta+'</button></div>'});html+='</div><div class="shopSectionTitle">Accesorios</div><div class="shopGrid shopAccessoryGrid">';ACCESSORIES.forEach(a=>{let owned=(shop.ownedAccessories||['']).includes(a.id);let usingAcc=(shop.accessory||'')===a.id;let cta=owned?(usingAcc?'Usando':'Usar'):'Canjear';let tagClass=a.cost===0?'free':(owned?'owned':'locked');let tagText=a.cost===0?'Gratis':(owned?'Desbloqueado':'Premium');let preview=a.id?'<div class="shopAccessoryPreview '+a.className+'"></div>':'<div class="shopAccessoryPreview noAccessory">Sin<br>gorra</div>';html+='<div class="shopItem shopAccessoryItem '+(usingAcc?'active':'')+'"><div class="shopImgWrap">'+preview+'</div><div class="shopName">'+a.name+'</div><div class="shopPrice">'+(a.cost===0?'Gratis':a.cost+' 🏆')+'</div><span class="shopTag '+tagClass+'">'+tagText+'</span><button data-id="'+a.id+'" data-cost="'+a.cost+'" onclick="buyAccessory(this.dataset.id,parseInt(this.dataset.cost))">'+cta+'</button></div>'});html+='</div>';msg('🛒 Tienda de tortugas',html);let box=document.querySelector('#modal .box');if(box)box.classList.add('shopBox');let btn=document.querySelector('#modal button');if(btn)btn.textContent='Cerrar'}`
  );
  fs.writeFileSync(file, game, 'utf8');
  console.log(`patched ${path.relative(ROOT, file)}`);
}

const CSS_PATCH_START = '/* ===== Tablero limpio y accesorios de tienda Mundo 2 / 2.1 ===== */';
const CSS_PATCH_END = '/* ===== Fin tablero limpio y accesorios Mundo 2 / 2.1 ===== */';

const cssPatch = `

${CSS_PATCH_START}
.boardWrap,
body.boss-mode .boardWrap,
body.secret-mode .boardWrap{
  background:transparent !important;
  border:0 !important;
  box-shadow:none !important;
  padding:0 !important;
  overflow:visible !important;
}
.boardWrap::before,
.boardWrap::after,
body .boardWrap::before,
body .boardWrap::after,
body.boss-mode .boardWrap::before,
body.boss-mode .boardWrap::after,
body.secret-mode .boardWrap::before,
body.secret-mode .boardWrap::after{
  display:none !important;
  content:none !important;
}
.board,
body.boss-mode .board,
body.secret-mode .board{
  position:relative !important;
  inset:auto !important;
  width:100% !important;
  height:100% !important;
  border:5px solid rgba(74,125,32,.82) !important;
  border-radius:18px !important;
  box-shadow:0 8px 0 rgba(48,92,20,.82),0 18px 28px rgba(0,0,0,.24) !important;
}
body.boss-mode .board{
  border-color:#ffb15a !important;
  box-shadow:0 8px 0 rgba(93,34,16,.92),0 0 32px rgba(255,106,42,.36),0 18px 28px rgba(0,0,0,.34) !important;
}
body.secret-mode .board{
  border-color:#d5e7ff !important;
  box-shadow:0 8px 0 rgba(130,147,172,.9),0 0 28px rgba(166,207,255,.38),0 18px 28px rgba(0,0,0,.34) !important;
}
.turtle.custom-skin .shape>.turtleAccessory{
  display:block !important;
}
.turtleAccessory{
  position:absolute;
  left:30%;
  top:8%;
  width:40%;
  height:24%;
  border-radius:50% 50% 40% 40%;
  z-index:5;
  pointer-events:none;
  border:2px solid rgba(71,31,16,.78);
  box-shadow:inset 0 3px 0 rgba(255,255,255,.35),0 3px 0 rgba(0,0,0,.2);
  filter:drop-shadow(0 3px 2px rgba(0,0,0,.28));
}
.turtleAccessory::before{
  content:"";
  position:absolute;
  left:-18%;
  right:-18%;
  bottom:-20%;
  height:38%;
  border-radius:50%;
  background:inherit;
  border:inherit;
  border-top:0;
}
.turtleAccessory.hat-red,
.shopAccessoryPreview.hat-red{
  background:linear-gradient(180deg,#ff6f5d 0%,#ee3434 52%,#b91724 100%);
}
.turtleAccessory.hat-green,
.shopAccessoryPreview.hat-green{
  background:linear-gradient(180deg,#77dd79 0%,#2ebc59 52%,#16823b 100%);
}
.shopSectionTitle{
  margin:16px 0 8px;
  color:#124260;
  font-size:18px;
  font-weight:900;
}
.shopAccessoryGrid .shopItem{
  min-height:230px !important;
}
.shopAccessoryItem .shopImgWrap{
  aspect-ratio:1.35/1 !important;
}
.shopAccessoryPreview{
  position:relative;
  width:88px;
  height:50px;
  border-radius:50% 50% 38% 38%;
  border:4px solid rgba(71,31,16,.75);
  box-shadow:inset 0 8px 0 rgba(255,255,255,.32),0 7px 0 rgba(0,0,0,.16);
}
.shopAccessoryPreview::before{
  content:"";
  position:absolute;
  left:-20px;
  right:-20px;
  bottom:-11px;
  height:22px;
  border-radius:50%;
  background:inherit;
  border:4px solid rgba(71,31,16,.75);
  border-top:0;
}
.shopAccessoryPreview.noAccessory{
  width:100px;
  height:64px;
  border:2px dashed #b9cfe2;
  background:#f3f9ff;
  color:#557087;
  display:flex;
  align-items:center;
  justify-content:center;
  font-size:13px;
  font-weight:900;
  line-height:1.05;
  box-shadow:none;
}
.shopAccessoryPreview.noAccessory::before{
  display:none;
}
${CSS_PATCH_END}
`;

function removeExistingCssPatch(css) {
  let start = css.indexOf(CSS_PATCH_START);
  while (start >= 0) {
    const markedEnd = css.indexOf(CSS_PATCH_END, start);
    if (markedEnd >= 0) {
      css = css.slice(0, start) + css.slice(markedEnd + CSS_PATCH_END.length);
    } else {
      const legacyTail = '.shopAccessoryPreview.noAccessory::before';
      const tail = css.indexOf(legacyTail, start);
      if (tail < 0) {
        css = css.slice(0, start);
      } else {
        const close = css.indexOf('}', tail);
        css = css.slice(0, start) + css.slice(close + 1);
      }
    }
    start = css.indexOf(CSS_PATCH_START);
  }
  return css.trimEnd();
}

function patchCss(file) {
  let css = fs.readFileSync(file, 'utf8');
  css = removeExistingCssPatch(css);
  css += cssPatch;
  fs.writeFileSync(file, css, 'utf8');
  console.log(`patched ${path.relative(ROOT, file)}`);
}

for (const file of WORLD_FILES) patchGame(file);
for (const file of STYLE_FILES) patchCss(file);
