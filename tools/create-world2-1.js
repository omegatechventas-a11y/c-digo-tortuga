'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(ROOT, 'mundo-2');
const TARGET_DIR = path.join(ROOT, 'mundo-2-1');
const ALT_HTML = 'turtle_code_quest_2_1_if_misiones_html5.html';

const DIRS = ['N', 'E', 'S', 'W'];
const MOVE = {
  N: [-1, 0],
  E: [0, 1],
  S: [1, 0],
  W: [0, -1],
};

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function key(pos) {
  return `${pos[0]},${pos[1]}`;
}

function parseKey(value) {
  return value.split(',').map(Number);
}

function inside(size, pos) {
  return pos[0] >= 0 && pos[0] < size && pos[1] >= 0 && pos[1] < size;
}

function add(pos, dir) {
  const d = MOVE[dir];
  return [pos[0] + d[0], pos[1] + d[1]];
}

function turnCommands(from, to) {
  const a = DIRS.indexOf(from);
  const b = DIRS.indexOf(to);
  const delta = (b - a + 4) % 4;
  if (delta === 0) return [];
  if (delta === 1) return ['RIGHT'];
  if (delta === 3) return ['LEFT'];
  return ['UTURN'];
}

function sample(list, random) {
  return list[Math.floor(random() * list.length)];
}

function createPath(index, random) {
  const size = index < 12 ? 5 : index < 34 ? 6 : 7;
  const moveTarget = Math.min(size * size - 4, 8 + Math.floor(index * 0.55));

  for (let attempt = 0; attempt < 2500; attempt += 1) {
    let start = [
      1 + Math.floor(random() * (size - 2)),
      1 + Math.floor(random() * (size - 2)),
    ];
    if (index % 4 === 0) start = [size - 1, Math.floor(random() * size)];
    if (index % 4 === 1) start = [Math.floor(random() * size), 0];
    if (index % 4 === 2) start = [0, Math.floor(random() * size)];
    if (index % 4 === 3) start = [Math.floor(random() * size), size - 1];

    const pathCells = [start];
    const used = new Set([key(start)]);
    const dirs = [];
    let pos = start;
    let prevDir = sample(DIRS, random);
    let turns = 0;

    while (dirs.length < moveTarget) {
      const choices = DIRS
        .map((dir) => ({ dir, next: add(pos, dir) }))
        .filter(({ dir, next }) => inside(size, next)
          && !used.has(key(next))
          && ((DIRS.indexOf(dir) - DIRS.indexOf(prevDir) + 4) % 4 !== 2 || random() < 0.2));

      if (!choices.length) break;

      choices.sort((a, b) => {
        const ac = a.dir === prevDir ? -0.25 : random();
        const bc = b.dir === prevDir ? -0.25 : random();
        return ac - bc;
      });

      const chosen = choices[0];
      if (chosen.dir !== prevDir) turns += 1;
      dirs.push(chosen.dir);
      pathCells.push(chosen.next);
      used.add(key(chosen.next));
      pos = chosen.next;
      prevDir = chosen.dir;
    }

    const minTurns = index < 10 ? 2 : index < 30 ? 4 : 6;
    if (dirs.length >= moveTarget - 2 && turns >= minTurns) return { size, pathCells, dirs };
  }

  throw new Error(`No se pudo generar ruta para nivel ${201 + index}`);
}

function chooseItems(pathCells, count) {
  const candidates = pathCells.slice(1, -1);
  const chosen = [];
  for (let i = 1; i <= count; i += 1) {
    const at = Math.floor((i * candidates.length) / (count + 1));
    chosen.push(candidates[Math.min(candidates.length - 1, at)]);
  }
  return [...new Map(chosen.map((pos) => [key(pos), pos])).values()];
}

function buildSolution(size, pathCells, dirs, itemKeys, random, index) {
  const solution = [];
  const pathSet = new Set(pathCells.map(key));
  const blockSet = new Set();
  let pos = pathCells[0];
  let dir = dirs[0];
  let falseTurns = 0;
  let wrappedMoves = 0;

  for (let i = 0; i < dirs.length; i += 1) {
    const desired = dirs[i];
    if (dir !== desired) {
      const ahead = add(pos, dir);
      const aheadKey = key(ahead);
      const canBlockAhead = inside(size, ahead) && !pathSet.has(aheadKey);
      if (canBlockAhead) blockSet.add(aheadKey);
      const falseSensor = !inside(size, ahead) || blockSet.has(aheadKey);
      const turns = turnCommands(dir, desired);
      if (falseSensor && turns.length) {
        solution.push('IF_CLEAR', 'FORWARD', 'ELSE', ...turns, 'ENDIF');
        falseTurns += 1;
      } else {
        solution.push(...turns);
      }
      dir = desired;
    }

    const next = pathCells[i + 1];
    if (itemKeys.has(key(next))) {
      solution.push('IF_APPLE', 'FORWARD', 'ELSE', 'RIGHT', 'ENDIF');
    } else if (index > 4 && (wrappedMoves < Math.ceil(index / 12) || random() < 0.38)) {
      solution.push('IF_CLEAR', 'FORWARD', 'ENDIF');
      wrappedMoves += 1;
    } else {
      solution.push('FORWARD');
    }
    pos = next;
  }

  if (falseTurns < 1 || !solution.includes('IF_APPLE')) return null;

  return { solution, blockSet, falseTurns };
}

function addDistractors(size, pathCells, blockSet, itemKeys, home, random, index) {
  const blocked = new Set(blockSet);
  const reserved = new Set(pathCells.map(key));
  reserved.add(key(home));
  itemKeys.forEach((item) => reserved.add(item));

  const target = Math.min(size * size - reserved.size, 3 + Math.floor(index / 4));
  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const k = `${r},${c}`;
      if (!reserved.has(k) && !blocked.has(k)) cells.push(k);
    }
  }

  while (blocked.size < blockSet.size + target && cells.length) {
    const pick = Math.floor(random() * cells.length);
    blocked.add(cells.splice(pick, 1)[0]);
  }
  return [...blocked].map(parseKey);
}

function count(solution, cmd) {
  return solution.filter((item) => item === cmd).length;
}

function missionText(index, need, boss) {
  if (boss) {
    return 'Boss final de Mundo 2.1: infiltra el castillo de lava, captura las 6 llaves de sensor y depositalas en el portal. Debes combinar IF CLEAR, IF ITEM y ELSE para vencer al Rey del Caparazon de Lava.';
  }
  const bands = [
    'Mision de patrulla: captura los cristales de codigo y depositalos en el portal. Lee cada sensor antes de avanzar.',
    'Mision de rescate: hay lava y rutas falsas. Usa IF CLEAR para decidir cuando girar y IF ITEM para capturar objetivos.',
    'Mision de fortaleza: el camino no es directo. Planifica la entrega, evita bloques y usa ELSE cuando el frente este cerrado.',
    'Mision de castillo: varios sensores deben trabajar juntos. Captura todos los objetivos y vuelve al portal sin desperdiciar bloques.',
  ];
  const band = index < 12 ? 0 : index < 27 ? 1 : index < 41 ? 2 : 3;
  return `${bands[band]} Objetivos: ${need}.`;
}

function simulate(level, program) {
  const state = {
    pos: [...level.start],
    dir: level.dir,
    got: 0,
    collected: new Set(),
  };

  function collectIfNeeded() {
    const here = key(state.pos);
    if (level.mushrooms.some((item) => key(item) === here) && !state.collected.has(here)) {
      state.collected.add(here);
      state.got += 1;
    }
  }

  function clearAhead() {
    const next = add(state.pos, state.dir);
    return inside(level.size, next) && !level.blocks.some((block) => key(block) === key(next));
  }

  function itemAhead() {
    const next = add(state.pos, state.dir);
    return level.mushrooms.some((item) => key(item) === key(next));
  }

  function match(start) {
    let depth = 0;
    let elseIndex = -1;
    for (let i = start + 1; i < program.length; i += 1) {
      const cmd = program[i];
      if (cmd === 'IF_CLEAR' || cmd === 'IF_APPLE') depth += 1;
      if (cmd === 'ENDIF' && depth === 0) return { end: i, elseIndex };
      if (cmd === 'ENDIF') depth -= 1;
      if (cmd === 'ELSE' && depth === 0) elseIndex = i;
    }
    throw new Error('IF sin ENDIF');
  }

  function execCommand(cmd) {
    if (cmd === 'LEFT') {
      state.dir = DIRS[(DIRS.indexOf(state.dir) + 3) % 4];
      return true;
    }
    if (cmd === 'RIGHT') {
      state.dir = DIRS[(DIRS.indexOf(state.dir) + 1) % 4];
      return true;
    }
    if (cmd === 'UTURN') {
      state.dir = DIRS[(DIRS.indexOf(state.dir) + 2) % 4];
      return true;
    }
    if (cmd !== 'FORWARD' && cmd !== 'BACK') throw new Error(`Comando no soportado: ${cmd}`);
    const d = MOVE[state.dir];
    const next = cmd === 'FORWARD'
      ? [state.pos[0] + d[0], state.pos[1] + d[1]]
      : [state.pos[0] - d[0], state.pos[1] - d[1]];
    if (!inside(level.size, next)) return false;
    if (level.blocks.some((block) => key(block) === key(next))) return false;
    state.pos = next;
    collectIfNeeded();
    return true;
  }

  function execBlock(start, end) {
    let i = start;
    while (i < end) {
      const cmd = program[i];
      if (cmd === 'IF_CLEAR' || cmd === 'IF_APPLE') {
        const found = match(i);
        const ok = cmd === 'IF_CLEAR' ? clearAhead() : itemAhead();
        const trueEnd = found.elseIndex >= 0 ? found.elseIndex : found.end;
        if (ok) {
          if (!execBlock(i + 1, trueEnd)) return false;
        } else if (found.elseIndex >= 0 && !execBlock(found.elseIndex + 1, found.end)) {
          return false;
        }
        i = found.end + 1;
        continue;
      }
      if (cmd === 'ELSE' || cmd === 'ENDIF') return false;
      if (!execCommand(cmd)) return false;
      i += 1;
    }
    return true;
  }

  const ok = execBlock(0, program.length);
  const atHome = state.pos[0] === level.home[0] && state.pos[1] === level.home[1];
  return ok && state.got >= level.need && atHome;
}

function generateLevels() {
  const random = rng(0x2a1f2026);
  const levels = [];
  const signatures = new Set();

  for (let index = 0; index < 50; index += 1) {
    const boss = index === 49;
    let level = null;
    for (let attempt = 0; attempt < 2000 && !level; attempt += 1) {
      const path = createPath(index + attempt * 0.01, random);
      const need = boss ? 6 : Math.min(6, 2 + Math.floor(index / 10));
      const items = chooseItems(path.pathCells, need);
      const itemKeys = new Set(items.map(key));
      const built = buildSolution(path.size, path.pathCells, path.dirs, itemKeys, random, index);
      if (!built) continue;

      const home = path.pathCells[path.pathCells.length - 1];
      const blocks = addDistractors(path.size, path.pathCells, built.blockSet, itemKeys, home, random, index);
      const signature = `${path.size}|${path.pathCells.map(key).join(';')}|${items.map(key).join(';')}`;
      if (signatures.has(signature)) continue;

      const solution = built.solution;
      const current = {
        num: 201 + index,
        type: 'conditional',
        name: boss
          ? 'Nivel 250: Boss final - Rey del Caparazon de Lava'
          : `Nivel ${201 + index}: Mision IF ${index + 1}`,
        size: path.size,
        start: path.pathCells[0],
        dir: path.dirs[0],
        mushrooms: items,
        blocks,
        need: items.length,
        home,
        max: solution.length + (index < 15 ? 3 : index < 35 ? 2 : 1),
        desc: missionText(index, items.length, boss),
        solution,
        prefill: [],
        allowed: 'conditional',
        prediction: null,
        mission: 'capture-deposit-if',
        minIfClear: Math.max(1, Math.floor(count(solution, 'IF_CLEAR') * 0.65)),
        minIfApple: Math.max(1, Math.floor(count(solution, 'IF_APPLE') * 0.8)),
        minElse: Math.max(1, Math.floor(count(solution, 'ELSE') * 0.5)),
        itemIcon: boss ? '&#128273;' : '&#9670;',
        homeIcon: boss ? '&#127984;' : '&#9873;',
        boss,
      };
      if (simulate(current, solution)) {
        level = current;
        signatures.add(signature);
      }
    }
    if (!level) throw new Error(`No se pudo crear nivel ${201 + index}`);
    levels.push(level);
  }
  return levels;
}

function extractArray(text, constName) {
  const marker = new RegExp(`const\\s+${constName}\\s*=`).exec(text);
  if (!marker) throw new Error(`No se encontro const ${constName}`);
  const start = text.indexOf('[', marker.index);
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
    if (ch === '[') depth += 1;
    if (ch === ']') {
      depth -= 1;
      if (depth === 0) return { start, end: i + 1 };
    }
  }
  throw new Error(`No se pudo cerrar ${constName}`);
}

function replaceFunction(text, name, replacement) {
  const idx = text.indexOf(`function ${name}(`);
  if (idx < 0) throw new Error(`No se encontro funcion ${name}`);
  const open = text.indexOf('{', idx);
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) inString = false;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inString = true;
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(0, idx) + replacement + text.slice(i + 1);
    }
  }
  throw new Error(`No se pudo cerrar funcion ${name}`);
}

function updateGame(levels) {
  let game = fs.readFileSync(path.join(SOURCE_DIR, 'game.js'), 'utf8');
  const array = extractArray(game, 'LEVELS');
  game = game.slice(0, array.start) + JSON.stringify(levels) + game.slice(array.end);

  game = game.replace(
    "const STORAGE='turtle_code_quest_67_101';const TOTAL='67-101';const SECRET_TOTAL='67-101 + secretos';const HARDCORE_UNLOCK_KEY=STORAGE+'_hardcore_unlock';const HARDCORE_CODES=['SENSOR101','HARDCORE2026'];",
    "const STORAGE='turtle_code_quest_2_1_if_missions';const TOTAL='201-250';const SECRET_TOTAL='201-250';const HARDCORE_UNLOCK_KEY=STORAGE+'_hardcore_unlock';const HARDCORE_CODES=['IFMISION250','HARDCORE2026'];",
  );

  game = game.replace(/IF MUSHROOM AHEAD/g, 'IF ITEM AHEAD');
  game = game.replace(/IF MUSHROOM/g, 'IF ITEM');
  game = game.replace(/mushroomCount\.textContent='0\/'\+L\.need/g, "mushroomCount.textContent='0/'+L.need");
  game = game.replace("if(L.num===67 && !localStorage.getItem(STORAGE+'_world2_intro_seen')){localStorage.setItem(STORAGE+'_world2_intro_seen','1');setTimeout(world2Intro,500)}", "if(L.num===201 && !localStorage.getItem(STORAGE+'_world21_intro_seen')){localStorage.setItem(STORAGE+'_world21_intro_seen','1');setTimeout(world2Intro,500)}");
  game = game.replace("if(L.num===87 && !localStorage.getItem(STORAGE+'_cond_guide_seen')){localStorage.setItem(STORAGE+'_cond_guide_seen','1');setTimeout(conditionalGuide,500)}", '');
  game = game.replace("lessonBtn.onclick=()=>{sClick();let L=LEVELS[level];if(L.num<87)world2Intro();else conditionalGuide()};", "lessonBtn.onclick=()=>{sClick();world2Intro()};");
  game = game.replace(/if\(q\.stars>=1&&L\.secret&&L\.boss\)showFinalCinematic\(L,q\);/g, 'if(q.stars>=1&&L.boss)showFinalCinematic(L,q);');

  game = replaceFunction(game, 'syncAmbientForLevel', "function syncAmbientForLevel(L){let key=L&&L.boss?'boss':(L&&L.secret?'secret':'normal');if(window.__tcqAmbientKey===key)return;window.__tcqAmbientKey=key;copyAmbientTheme(key==='boss'?BOSS_AMBIENT:(key==='secret'?SECRET_AMBIENT:BASE_AMBIENT));if(soundOn&&ambientTimer){stopAmbient();startAmbient()}if((L&&L.secret||L&&L.boss)&&soundOn)sSecretStinger(!!L.boss)}");
  game = replaceFunction(game, 'applySecretMode', "function applySecretMode(L){document.body.classList.toggle('secret-mode',!!(L&&L.secret));document.body.classList.toggle('boss-mode',!!(L&&L.boss));syncAmbientForLevel(L)}");
  game = replaceFunction(game, 'renderBoard', "function renderBoard(){let L=LEVELS[level],s=L.size,itemIcon=L.itemIcon||'&#9670;',homeIcon=L.homeIcon||'&#9873;';board.style.gridTemplateColumns=`repeat(${s},1fr)`;board.style.gridTemplateRows=`repeat(${s},1fr)`;board.innerHTML='';for(let r=0;r<s;r++)for(let c=0;c<s;c++){let t=document.createElement('div');t.className='tile';t.dataset.r=r;t.dataset.c=c;if(L.home&&L.home[0]===r&&L.home[1]===c){t.classList.add('home');t.innerHTML='<span class=\"item\">'+homeIcon+'</span>'}if(L.mushrooms.some(a=>a[0]===r&&a[1]===c)){t.classList.add('mushroom');t.innerHTML='<span class=\"item\">'+itemIcon+'</span>'}if(L.blocks.some(b=>b[0]===r&&b[1]===c))t.innerHTML='<div class=\"bush\"></div>';board.appendChild(t)}board.appendChild(turtle);applySkin()}");
  game = replaceFunction(game, 'missingRequiredBlocks', "function missingRequiredBlocks(L){let req=requiredBlocksForLevel(L),missing=req.filter(c=>!seq.includes(c));let countCmd=c=>seq.filter(x=>x===c).length;if(L.minIfClear&&countCmd('IF_CLEAR')<L.minIfClear&&!missing.includes('IF_CLEAR'))missing.push('IF_CLEAR');if(L.minIfApple&&countCmd('IF_APPLE')<L.minIfApple&&!missing.includes('IF_APPLE'))missing.push('IF_APPLE');if(L.minElse&&countCmd('ELSE')<L.minElse&&!missing.includes('ELSE'))missing.push('ELSE');return missing}");
  game = replaceFunction(game, 'teacherHintHtml', "function teacherHintHtml(L,solution){return '<p><b>Pista 1:</b> Este mundo no valida solo llegar: debes capturar los objetivos, volver al portal y usar sensores IF suficientes.</p><p><b>Pista 2:</b> IF CLEAR decide si el frente esta libre; IF ITEM decide si conviene capturar; ELSE debe resolver el caso contrario.</p><details><summary>Ver solucion docente</summary><div class=\"qualityTag\" style=\"margin-top:8px\">'+solution+'</div></details><br>La solucion optima da 3 estrellas.'}");
  game = replaceFunction(game, 'finalCinematicHtml', "function finalCinematicHtml(L,q){return '<div class=\"endingScene\"><div class=\"endingSky\"><span></span><span></span><span></span></div><div class=\"endingTurtle\">&#128034;</div><h3>Castillo IF conquistado</h3><p>Superaste el boss final del Mundo 2.1. Tu programa capturo las llaves de sensor, evito la lava y deposito la mision en el portal usando condicionales.</p><div class=\"endingStats\"><b>'+starText(q.stars)+'</b><span>'+q.label+'</span><span>'+q.metric+' '+q.unit+'</span></div><p class=\"endingClose\">Fin del mundo alterno: la tortuga vuelve con dominio real de IF, ELSE y sensores.</p></div>'}");

  return game;
}

function updateHtml(html) {
  return html
    .replace(/<title>.*?<\/title>/, '<title>Turtle Code Quest Mundo 2.1 IF Misiones</title>')
    .replace(/aria-label="Turtle Code Quest Mundo 2"/g, 'aria-label="Turtle Code Quest Mundo 2.1"')
    .replace(/IF MUSHROOM/g, 'IF ITEM')
    .replace(/ðŸ„/g, '&#9670;')
    .replace(/🍄/g, '&#9670;')
    .replace(/0\/105/g, '0/150');
}

function updateStyles(css) {
  return `${css}

/* ===== Mundo 2.1: misiones IF de captura y deposito ===== */
body .boardWrap::before{
  content:"IF MISSIONS" !important;
}
body .panel b::after{
  content:"";
}
body .home .item,
body .mushroom .item{
  font-weight:900;
}
body.boss-mode .app{
  background:linear-gradient(90deg,#071015 0 105px,#401818 105px 48%,#291016 48%) !important;
}
body.boss-mode .program{
  background:linear-gradient(180deg,#461b1b,#241014) !important;
}
body.boss-mode .toolbar{
  background:#071015 !important;
}
body.boss-mode .game{
  background:linear-gradient(#2a0b18 0 38%,#641f1f 38% 68%,#211014 68% 100%) !important;
}
body.boss-mode .game::before{
  background:
    radial-gradient(circle at 12% 88%,rgba(255,118,38,.45) 0 70px,transparent 72px),
    radial-gradient(circle at 86% 88%,rgba(255,82,28,.38) 0 90px,transparent 92px),
    linear-gradient(transparent 0 74%,rgba(255,128,35,.28) 74% 100%) !important;
}
body.boss-mode .boardWrap{
  border-color:#8d2a16 !important;
  background:linear-gradient(#3d1421 0 18%,#5a1c20 18% 84%,#2b1214 84% 100%) !important;
  box-shadow:0 8px 0 #3a130c,0 0 44px rgba(255,106,42,.5),0 18px 30px rgba(0,0,0,.45) !important;
}
body.boss-mode .boardWrap::before{
  content:"CASTILLO IF" !important;
  background:linear-gradient(#bc3c23,#6f1b16) !important;
  color:#ffe7a6 !important;
  border-color:#ffb15a !important;
}
body.boss-mode .board{
  border-color:#ffb15a !important;
  background:#4a1d26 !important;
}
body.boss-mode .tile{
  background:linear-gradient(180deg,rgba(255,185,92,.12),rgba(0,0,0,.12)),#5a2430 !important;
  border-color:rgba(255,194,120,.35) !important;
}
body.boss-mode .tile:nth-child(even){
  background:linear-gradient(180deg,rgba(255,185,92,.16),rgba(0,0,0,.16)),#46202a !important;
}
body.boss-mode .mushroom .item,
body.boss-mode .home .item{
  filter:drop-shadow(0 0 10px rgba(255,220,120,.75)) drop-shadow(0 5px 3px rgba(0,0,0,.45)) !important;
}
body.boss-mode .bush{
  background:linear-gradient(#1d1d24,#0d0d12) !important;
  border-color:#ff7b35 !important;
  box-shadow:0 6px 0 #5a1a0f,0 0 12px rgba(255,92,30,.45) !important;
}

/* El tablero de Mundo 2.1 no debe mostrar marco ni rotulo externo. */
body .boardWrap,
body.boss-mode .boardWrap,
body.secret-mode .boardWrap{
  background:transparent !important;
  border:0 !important;
  box-shadow:none !important;
  padding:0 !important;
  overflow:visible !important;
}
body .boardWrap::before,
body .boardWrap::after,
body.boss-mode .boardWrap::before,
body.boss-mode .boardWrap::after,
body.secret-mode .boardWrap::before,
body.secret-mode .boardWrap::after{
  display:none !important;
  content:none !important;
}
body .board,
body.boss-mode .board,
body.secret-mode .board{
  position:relative !important;
  inset:auto !important;
  width:100% !important;
  height:100% !important;
}
`;
}

function main() {
  const levels = generateLevels();
  if (levels.length !== 50) throw new Error('El Mundo 2.1 debe tener 50 niveles.');

  fs.mkdirSync(TARGET_DIR, { recursive: true });

  const game = updateGame(levels);
  const html = updateHtml(fs.readFileSync(path.join(SOURCE_DIR, 'index.html'), 'utf8'));
  const css = updateStyles(fs.readFileSync(path.join(SOURCE_DIR, 'styles.css'), 'utf8'));

  fs.writeFileSync(path.join(TARGET_DIR, 'game.js'), game, 'utf8');
  fs.writeFileSync(path.join(TARGET_DIR, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(TARGET_DIR, ALT_HTML), html, 'utf8');
  fs.writeFileSync(path.join(TARGET_DIR, 'styles.css'), css, 'utf8');

  console.log(`Mundo 2.1 creado con ${levels.length} niveles.`);
  console.log(`Boss final: ${levels[levels.length - 1].name}`);
}

main();
