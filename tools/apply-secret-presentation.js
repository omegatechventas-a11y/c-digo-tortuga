'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const WORLDS = [
  { file: 'mundo-1/game.js', style: 'mundo-1/styles.css', levelDecl: 'const L=levels[level];' },
  { file: 'mundo-2/game.js', style: 'mundo-2/styles.css', levelDecl: 'let L=LEVELS[level];' },
  { file: 'mundo-3/game.js', style: 'mundo-3/styles.css', levelDecl: 'let L=LEVELS[level];' },
];

const SECRET_PRESENTATION = `
const SECRET_AMBIENT={volume:.027,interval:1850,drones:[[110,'sawtooth',.07],[220,'triangle',.055],[440,'square',.025]],noise:{type:'bandpass',freq:1280,v:.012},motifs:[[[220,.07,'sawtooth',.026,0],[330,.07,'triangle',.024,150],[440,.08,'square',.022,310],[660,.1,'triangle',.02,520],[880,.12,'sine',.017,760]],[[196,.07,'sawtooth',.025,0],[294,.07,'triangle',.023,145],[392,.08,'square',.022,300],[587,.1,'triangle',.02,500],[784,.12,'sine',.017,740]],[[247,.07,'sawtooth',.025,0],[370,.07,'triangle',.023,150],[494,.08,'square',.021,305],[740,.1,'triangle',.019,520],[988,.12,'sine',.016,770]]]};
const BOSS_AMBIENT={volume:.033,interval:1320,drones:[[82.41,'sawtooth',.08],[164.81,'triangle',.065],[329.63,'square',.03],[659.25,'sine',.018]],noise:{type:'bandpass',freq:1650,v:.015},motifs:[[[165,.06,'sawtooth',.03,0],[247,.06,'square',.028,120],[330,.07,'triangle',.026,245],[494,.08,'square',.024,400],[659,.1,'triangle',.022,590],[988,.14,'sine',.018,820]],[[147,.06,'sawtooth',.03,0],[220,.06,'square',.028,120],[294,.07,'triangle',.026,245],[440,.08,'square',.024,400],[587,.1,'triangle',.022,590],[880,.14,'sine',.018,820]]]};
const BASE_AMBIENT={volume:AMBIENT.volume,interval:AMBIENT.interval,drones:AMBIENT.drones,noise:AMBIENT.noise,motifs:AMBIENT.motifs};
function copyAmbientTheme(src){AMBIENT.volume=src.volume;AMBIENT.interval=src.interval;AMBIENT.drones=src.drones;AMBIENT.noise=src.noise;AMBIENT.motifs=src.motifs}
function syncAmbientForLevel(L){let key=L&&L.secret?(L.boss?'boss':'secret'):'normal';if(window.__tcqAmbientKey===key)return;window.__tcqAmbientKey=key;copyAmbientTheme(key==='boss'?BOSS_AMBIENT:(key==='secret'?SECRET_AMBIENT:BASE_AMBIENT));if(soundOn&&ambientTimer){stopAmbient();startAmbient()}if(L&&L.secret&&soundOn)sSecretStinger(!!L.boss)}
function applySecretMode(L){document.body.classList.toggle('secret-mode',!!(L&&L.secret));document.body.classList.toggle('boss-mode',!!(L&&L.secret&&L.boss));syncAmbientForLevel(L)}
function sSecretStinger(boss=false){playNotes(boss?[[196,.09,'sawtooth',.05,0],[294,.09,'square',.048,130],[392,.1,'triangle',.045,265],[587,.14,'sine',.04,430],[784,.2,'triangle',.035,650]]:[[330,.07,'triangle',.045,0],[494,.08,'square',.04,105],[659,.1,'triangle',.038,230],[988,.14,'sine',.032,410]])}
function sFinale(){playNotes([[262,.12,'triangle',.055,0],[330,.12,'sine',.055,170],[392,.12,'triangle',.055,340],[523,.16,'sine',.052,540],[659,.18,'triangle',.048,780],[784,.22,'sine',.044,1040],[1046,.35,'triangle',.038,1320]])}
function finalCinematicHtml(L,q){return '<div class="endingScene"><div class="endingSky"><span></span><span></span><span></span></div><div class="endingTurtle">🐢</div><h3>Codigo maestro completado</h3><p>Superaste el ultimo reto secreto de este mundo. Tu programa recogio los objetivos, evito los obstaculos y demostro el concepto central del mundo.</p><div class="endingStats"><b>'+starText(q.stars)+'</b><span>'+q.label+'</span><span>'+q.metric+' '+q.unit+'</span></div><p class="endingClose">Fin del juego: la tortuga vuelve al portal con todos los desafios hardcore resueltos.</p></div>'}
function showFinalCinematic(L,q){scormSet('cmi.core.lesson_status','completed');sFinale();msg('Cinematica final',finalCinematicHtml(L,q));let box=document.querySelector('#modal .box');if(box)box.classList.add('endingBox')}
`;

const SECRET_CSS = `

/* ===== Secret hardcore presentation ===== */
body.secret-mode{background:#16202c}
body.secret-mode .app{background:linear-gradient(90deg,#090d18 0 105px,#273044 105px 48%,#242b37 48%) !important}
body.secret-mode .program{background:linear-gradient(180deg,#273044,#18202e) !important}
body.secret-mode .toolbar{background:#090d18 !important}
body.secret-mode .game{background:linear-gradient(#1a2840 0 34%,#344250 34% 72%,#141923 72%) !important}
body.secret-mode .game:before{background:radial-gradient(circle at 16% 90%,rgba(111,139,177,.34) 0 100px,transparent 101px),radial-gradient(circle at 80% 88%,rgba(95,121,161,.28) 0 125px,transparent 126px) !important;opacity:1 !important}
body.secret-mode .board{border-color:#d5e7ff !important;box-shadow:0 8px 0 #8293ac,0 0 34px rgba(166,207,255,.46),0 18px 28px #0006 !important;background:#2b3545 !important}
body.secret-mode .tile{background:#3d4b61 !important;border-color:#cce4ff44 !important}
body.secret-mode .tile:nth-child(even){background:#303d50 !important}
body.secret-mode .tile:after{background:#e8f4ff33 !important}
body.secret-mode .apple,body.secret-mode .mushroom{background:linear-gradient(180deg,#ffe88b,#f5a742) !important;box-shadow:inset 0 0 0 4px #fff0b8,0 0 18px rgba(255,217,94,.55) !important}
body.secret-mode .home{background:linear-gradient(180deg,#b9f4ff,#66b7ff) !important;box-shadow:inset 0 0 0 4px #e8fbff,0 0 18px rgba(112,196,255,.55) !important}
body.secret-mode .bush{background:radial-gradient(circle at 25% 18%,#8ca0bd 0 25%,transparent 26%),radial-gradient(circle at 58% 20%,#7389a8 0 28%,transparent 29%),radial-gradient(circle at 45% 60%,#52657f 0 42%,transparent 43%),#34445c !important;box-shadow:0 8px 0 #202c3d !important}
body.secret-mode .panel,body.secret-mode .workspace{box-shadow:0 0 0 3px rgba(205,229,255,.35),0 12px 28px #0005 !important}
body.secret-mode .badge{background:#ffe08a !important;color:#312100 !important}
body.boss-mode .game{background:linear-gradient(#250b22 0 34%,#42314c 34% 72%,#141018 72%) !important}
body.boss-mode .board{border-color:#ffd479 !important;box-shadow:0 8px 0 #9a5e20,0 0 42px rgba(255,185,82,.6),0 18px 28px #0008 !important}
body.boss-mode .tile{background:#4a334e !important;border-color:#ffd28c44 !important}
body.boss-mode .tile:nth-child(even){background:#39293f !important}
.endingBox{max-width:760px !important;background:#111827 !important;color:#f8fbff !important;border:3px solid #ffd479 !important;box-shadow:0 0 0 6px rgba(255,212,121,.18),0 18px 48px #000a !important}
.endingBox h2{margin-top:0;color:#ffd479}
.endingScene{text-align:center;position:relative;overflow:hidden;padding:4px 2px 8px}
.endingSky{height:84px;border-radius:16px;background:linear-gradient(180deg,#263a66,#151c31);position:relative;margin-bottom:8px}
.endingSky span{position:absolute;width:9px;height:9px;border-radius:50%;background:#ffeeb0;box-shadow:0 0 18px #ffeeb0}
.endingSky span:nth-child(1){left:18%;top:28px}.endingSky span:nth-child(2){left:52%;top:18px}.endingSky span:nth-child(3){right:18%;top:36px}
.endingTurtle{font-size:56px;line-height:1;margin-top:-46px;filter:drop-shadow(0 8px 0 #0005)}
.endingScene h3{font-size:28px;margin:10px 0 8px;color:#ffd479}
.endingScene p{max-width:620px;margin:8px auto;line-height:1.45}
.endingStats{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:14px 0}
.endingStats b,.endingStats span{background:#fff8e8;color:#172033;border-radius:10px;padding:8px 12px;font-weight:900}
.endingClose{color:#c8e2ff;font-weight:800}
`;

function findObjectEnd(text, start) {
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) inString = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  throw new Error('No se pudo cerrar objeto AMBIENT');
}

function insertSecretPresentation(text, file) {
  if (text.includes('const SECRET_AMBIENT=')) return text;
  const marker = 'const AMBIENT=';
  const markerIndex = text.indexOf(marker);
  if (markerIndex < 0) throw new Error(`No se encontro AMBIENT en ${file}`);
  const objectStart = text.indexOf('{', markerIndex);
  const objectEnd = findObjectEnd(text, objectStart);
  const insertAt = objectEnd + 1;
  return text.slice(0, insertAt) + SECRET_PRESENTATION + text.slice(insertAt);
}

function updateGame(world) {
  const fullPath = path.join(ROOT, world.file);
  let text = fs.readFileSync(fullPath, 'utf8');
  text = insertSecretPresentation(text, world.file);

  const renderNeedle = `function renderLevel(){if(level>visibleLevelLimit())level=visibleLevelLimit();${world.levelDecl}`;
  const renderReplacement = `function renderLevel(){if(level>visibleLevelLimit())level=visibleLevelLimit();${world.levelDecl}applySecretMode(L);`;
  if (!text.includes('applySecretMode(L);')) {
    if (!text.includes(renderNeedle)) throw new Error(`No se encontro renderLevel esperado en ${world.file}`);
    text = text.replace(renderNeedle, renderReplacement);
  }

  text = text.replaceAll("box.classList.remove('shopBox')", "box.classList.remove('shopBox','endingBox')");

  const world1Progress = "    if(q.stars>=1 || L.type==='tour'){\n      if(level<visibleLevelLimit()){localStorage.setItem(SAVE_LEVEL_KEY,level+1);scormSet('cmi.core.lesson_location',level+1)}\n      else{scormSet('cmi.core.lesson_status','completed')}\n    }";
  if (world.file.includes('mundo-1') && !text.includes('showFinalCinematic(L,q);')) {
    if (!text.includes(world1Progress)) throw new Error('No se encontro bloque de progreso de Mundo 1');
    text = text.replace(world1Progress, `${world1Progress}\n    if(q.stars>=1&&L.secret&&L.boss)showFinalCinematic(L,q);`);
  }

  const modalTail = "+visibleStarLimit()+extra);}function award";
  if (!world.file.includes('mundo-1') && !text.includes("if(q.stars>=1&&L.secret&&L.boss)showFinalCinematic(L,q);}function award")) {
    if (!text.includes(modalTail)) throw new Error(`No se encontro cierre de completeLevel en ${world.file}`);
    text = text.replace(modalTail, "+visibleStarLimit()+extra);if(q.stars>=1&&L.secret&&L.boss)showFinalCinematic(L,q);}function award");
  }

  fs.writeFileSync(fullPath, text, 'utf8');
}

function updateStyle(world) {
  const fullPath = path.join(ROOT, world.style);
  let text = fs.readFileSync(fullPath, 'utf8');
  if (!text.includes('Secret hardcore presentation')) {
    text += SECRET_CSS;
    fs.writeFileSync(fullPath, text, 'utf8');
  }
}

for (const world of WORLDS) {
  updateGame(world);
  updateStyle(world);
  console.log(`Presentacion secreta aplicada: ${world.file}`);
}
