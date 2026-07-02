'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORLD_DIR = path.join(ROOT, 'mundo-2');
const GAME_PATH = path.join(WORLD_DIR, 'game.js');
const CSS_PATH = path.join(WORLD_DIR, 'styles.css');
const HTML_PATHS = [
  path.join(WORLD_DIR, 'index.html'),
  path.join(WORLD_DIR, 'turtle_code_quest_67_101_v8_15_frente_corregido_html5.html'),
];

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function write(file, text) {
  fs.writeFileSync(file, text, text.endsWith('\n') ? 'utf8' : 'utf8');
}

function extractArray(text, constName) {
  const marker = new RegExp(`const\\s+${constName}\\s*=`).exec(text);
  if (!marker) throw new Error(`No se encontro const ${constName}`);

  const start = text.indexOf('[', marker.index);
  if (start < 0) throw new Error(`No se encontro arreglo para ${constName}`);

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
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) return { start, end: i + 1, text: text.slice(start, i + 1) };
    }
  }

  throw new Error(`No se pudo cerrar el arreglo ${constName}`);
}

function replaceOnce(text, from, to, label) {
  if (!text.includes(from)) throw new Error(`No se encontro bloque para reemplazar: ${label}`);
  return text.replace(from, to);
}

function updateLevels(source) {
  const extracted = extractArray(source, 'LEVELS');
  const levels = JSON.parse(extracted.text);

  const replacements = new Map([
    [77, {
      name: 'Nivel 77: Prediccion directa',
      size: 5,
      start: [4, 0],
      dir: 'N',
      mushrooms: [[1, 0]],
      blocks: [],
      need: 1,
      home: null,
      max: 5,
      desc: 'Lee una ruta recta de tres avances y predice si alcanza el hongo sin tocar bordes ni obstaculos.',
      solution: ['FORWARD', 'FORWARD', 'FORWARD'],
      prefill: ['FORWARD', 'FORWARD', 'FORWARD'],
      prediction: 'success',
    }],
    [78, {
      name: 'Nivel 78: Se queda corto',
      size: 5,
      start: [4, 0],
      dir: 'N',
      mushrooms: [[1, 0]],
      blocks: [[2, 3]],
      need: 1,
      home: null,
      max: 6,
      desc: 'El programa avanza, pero no todo avance completa el objetivo. Predice si la tortuga recoge el hongo.',
      solution: ['FORWARD', 'FORWARD'],
      prefill: ['FORWARD', 'FORWARD'],
      prediction: 'missing',
    }],
    [79, {
      name: 'Nivel 79: Borde despues de girar',
      size: 5,
      start: [0, 0],
      dir: 'E',
      mushrooms: [[0, 2]],
      blocks: [[2, 2], [4, 4]],
      need: 1,
      home: null,
      max: 6,
      desc: 'Ahora hay un giro antes de avanzar. Observa hacia donde queda mirando la tortuga antes de predecir.',
      solution: ['LEFT', 'FORWARD'],
      prefill: ['LEFT', 'FORWARD'],
      prediction: 'out',
    }],
    [80, {
      name: 'Nivel 80: Choque anunciado',
      size: 5,
      start: [4, 0],
      dir: 'N',
      mushrooms: [[2, 0]],
      blocks: [[3, 0], [1, 3]],
      need: 1,
      home: null,
      max: 5,
      desc: 'El frente parece directo, pero hay un obstaculo inmediato. Predice el resultado antes de ejecutar.',
      solution: ['FORWARD'],
      prefill: ['FORWARD'],
      prediction: 'crash',
    }],
    [81, {
      name: 'Nivel 81: Giro que si funciona',
      size: 5,
      start: [4, 0],
      dir: 'N',
      mushrooms: [[3, 2]],
      blocks: [[2, 0], [4, 3], [1, 1]],
      need: 1,
      home: null,
      max: 8,
      desc: 'Predice una ruta con avance, giro y dos pasos laterales. El reto es seguir el frente real de la tortuga.',
      solution: ['FORWARD', 'RIGHT', 'FORWARD', 'FORWARD'],
      prefill: ['FORWARD', 'RIGHT', 'FORWARD', 'FORWARD'],
      prediction: 'success',
    }],
    [82, {
      name: 'Nivel 82: Sobrepasar el objetivo',
      size: 5,
      start: [1, 3],
      dir: 'E',
      mushrooms: [[1, 4]],
      blocks: [[0, 2], [2, 2], [3, 4]],
      need: 1,
      home: null,
      max: 6,
      desc: 'La tortuga puede recoger un hongo y aun asi fallar si el programa sigue avanzando fuera del tablero.',
      solution: ['FORWARD', 'FORWARD'],
      prefill: ['FORWARD', 'FORWARD'],
      prediction: 'out',
    }],
    [83, {
      name: 'Nivel 83: Obstaculo despues del giro',
      size: 5,
      start: [4, 1],
      dir: 'N',
      mushrooms: [[3, 3]],
      blocks: [[3, 2], [1, 0], [2, 4]],
      need: 1,
      home: null,
      max: 7,
      desc: 'No basta con revisar la primera casilla. Simula el giro y predice si el siguiente avance es seguro.',
      solution: ['FORWARD', 'RIGHT', 'FORWARD'],
      prefill: ['FORWARD', 'RIGHT', 'FORWARD'],
      prediction: 'crash',
    }],
    [84, {
      name: 'Nivel 84: Ruta incompleta con giro',
      size: 5,
      start: [4, 0],
      dir: 'E',
      mushrooms: [[4, 2]],
      blocks: [[3, 1], [2, 3], [1, 4]],
      need: 1,
      home: null,
      max: 6,
      desc: 'El programa termina en una casilla valida, pero debes decidir si eso basta para cumplir el objetivo.',
      solution: ['FORWARD'],
      prefill: ['FORWARD'],
      prediction: 'missing',
    }],
    [85, {
      name: 'Nivel 85: BACK tambien cuenta',
      size: 5,
      start: [2, 2],
      dir: 'E',
      mushrooms: [[2, 1], [3, 1]],
      blocks: [[2, 3], [1, 1], [4, 4]],
      need: 2,
      home: null,
      max: 7,
      desc: 'Predice una ruta que usa BACK. Recuerda que BACK retrocede segun la direccion actual de la cabeza.',
      solution: ['BACK', 'LEFT', 'BACK'],
      prefill: ['BACK', 'LEFT', 'BACK'],
      prediction: 'success',
    }],
    [86, {
      name: 'Nivel 86: Prediccion integrada',
      size: 5,
      start: [4, 4],
      dir: 'N',
      mushrooms: [[3, 4], [3, 2]],
      blocks: [[2, 4], [4, 2], [2, 2], [1, 1]],
      need: 2,
      home: null,
      max: 8,
      desc: 'Cierre de prediccion: sigue cuatro comandos, recoge dos hongos y comprueba si la ruta completa el objetivo.',
      solution: ['FORWARD', 'LEFT', 'FORWARD', 'FORWARD'],
      prefill: ['FORWARD', 'LEFT', 'FORWARD', 'FORWARD'],
      prediction: 'success',
    }],
  ]);

  for (const level of levels) {
    if (!replacements.has(level.num)) continue;
    Object.assign(level, {
      type: 'predict',
      allowed: 'basic',
      ...replacements.get(level.num),
    });
  }

  const nextArray = JSON.stringify(levels);
  return `${source.slice(0, extracted.start)}${nextArray}${source.slice(extracted.end)}`;
}

function updateGameJs(source) {
  let next = updateLevels(source);

  next = replaceOnce(
    next,
    "executedSteps=0,revisitCount=0,visitedCells=new Set();let stars=",
    "executedSteps=0,revisitCount=0,visitedCells=new Set(),lives=3;let stars=",
    'variable lives',
  );

  if (!next.includes('function updateLives()')) {
    const livesHelpers = "function updateLives(){if(typeof livesCount==='undefined'||!livesCount)return;let full='\\u2665'.repeat(Math.max(0,lives)),empty='\\u2661'.repeat(Math.max(0,3-lives));livesCount.textContent=full+empty}function loseLife(reason){lives=Math.max(0,lives-1);updateLives();sErr();if(lives<=0){fail(reason+' Te quedaste sin corazones.');msg('Sin corazones','Perdiste los <b>3 corazones</b>. El nivel se reiniciara para que puedas intentarlo otra vez desde el inicio.');let btn=document.querySelector('#modal button');if(btn)btn.onclick=()=>{closeModal();renderLevel()};return false}fail(reason+' Perdiste un corazon. Te quedan '+lives+'/3.');return true}";
    next = replaceOnce(next, 'function renderLevel(){', `${livesHelpers}function renderLevel(){`, 'helpers de vidas');
  }

  next = replaceOnce(
    next,
    "got=0;collected=new Set();pred=null;running=false;seq=L.prefill?[...L.prefill]:[];",
    "got=0;collected=new Set();pred=null;running=false;lives=3;updateLives();seq=L.prefill?[...L.prefill]:[];",
    'reinicio de vidas en renderLevel',
  );

  next = replaceOnce(
    next,
    "run.onclick=async()=>{sClick();let L=LEVELS[level];",
    "run.onclick=async()=>{sClick();if(running)return;let L=LEVELS[level];",
    'proteccion de doble ejecucion',
  );

  next = replaceOnce(
    next,
    "else{fail(res.msg);sErr()}return}",
    "else{loseLife(res.msg)}return}",
    'fallo de ejecucion descuenta vida',
  );

  next = replaceOnce(
    next,
    "fail('Llegaste a la meta, pero faltó usar los bloques del tema.');sErr();msg('Faltan bloques obligatorios','Completaste la ruta, pero este nivel solo se valida si usas estos bloques del tema:<br><br><b>'+blocks+'</b><br><br>Vuelve a intentarlo usando la lógica de condicionales.');return",
    "if(loseLife('Llegaste a la meta, pero falto usar los bloques del tema.'))msg('Faltan bloques obligatorios','Completaste la ruta, pero este nivel solo se valida si usas estos bloques del tema:<br><br><b>'+blocks+'</b><br><br>Vuelve a intentarlo usando la logica de condicionales.');return",
    'fallo por bloques obligatorios descuenta vida',
  );

  next = replaceOnce(
    next,
    "else{fail('Faltan objetivos por completar.');sErr()}};",
    "else{loseLife('Faltan objetivos por completar.')}};",
    'objetivo incompleto descuenta vida',
  );

  next = replaceOnce(
    next,
    "function finishPredict(outcome){let earned=pred===outcome?3:1;if(pred===outcome){success('Predicci\\u00f3n correcta.');sWin(earned)}else{fail('La predicci\\u00f3n no coincidi\\u00f3. Resultado real: '+outcome);sErr()}award(earned);msg('Resultado de predicci\\u00f3n','Predicci\\u00f3n: <b>'+pred+'</b><br>Resultado real: <b>'+outcome+'</b><br>Estrellas: '+starText(earned));}",
    "function finishPredict(outcome){if(pred===outcome){let earned=3;success('Predicci\\u00f3n correcta.');sWin(earned);award(earned);msg('Resultado de predicci\\u00f3n','Predicci\\u00f3n: <b>'+pred+'</b><br>Resultado real: <b>'+outcome+'</b><br>Estrellas: '+starText(earned));return}if(loseLife('La predicci\\u00f3n no coincidi\\u00f3. Resultado real: '+outcome)){msg('Predicci\\u00f3n incorrecta','Predicci\\u00f3n: <b>'+pred+'</b><br>Resultado real: <b>'+outcome+'</b><br><br>Perdiste un coraz\\u00f3n. Ajusta tu lectura del programa y vuelve a intentarlo.')}}",
    'prediccion incorrecta descuenta vida',
  );

  next = replaceOnce(
    next,
    "5. Las rutas alternas correctas cuentan si respetan el límite de bloques.",
    "5. Las rutas alternas correctas cuentan si respetan el límite de bloques.<br>\n      6. Tienes <b>3 corazones</b>: cada error pierde uno y al perderlos todos el nivel se reinicia.",
    'regla de vidas en introduccion',
  );

  return next;
}

function updateCss(source) {
  if (source.includes('Sistema de vidas Mundo 2')) return source;
  return `${source.trim()}\n\n/* ===== Sistema de vidas Mundo 2 ===== */\n.counter.livesCounter{\n  min-width:116px;\n  background:#fff4f6;\n  color:#8f1426;\n}\n.counter.livesCounter .ico{\n  color:#e5394f;\n  font-size:24px;\n}\n#livesCount{\n  min-width:60px;\n  color:#e5394f;\n  font-size:21px;\n  letter-spacing:1px;\n  text-align:center;\n}\n@media(max-width:1080px){\n  .counter.livesCounter{min-width:106px}\n  #livesCount{font-size:18px;min-width:52px}\n}\n@media(max-width:1180px){\n  .hud{gap:5px !important;padding-right:72px !important;justify-content:flex-end !important}\n  .hud .counter{min-width:0 !important;width:88px !important;max-width:88px !important;flex:0 0 88px !important;height:48px !important;font-size:15px !important;gap:4px !important}\n  .hud .counter .ico{font-size:20px !important}\n  .counter.livesCounter{min-width:0 !important;width:88px !important;flex-basis:88px !important}\n  #livesCount{font-size:15px;min-width:38px;letter-spacing:0}\n}\n@media(max-width:960px){\n  .hud{gap:4px !important;padding-right:64px !important}\n  .hud .counter{width:78px !important;max-width:78px !important;flex-basis:78px !important;font-size:13px !important}\n  .hud .counter .ico{font-size:18px !important}\n  .counter.livesCounter{width:78px !important;flex-basis:78px !important}\n  #livesCount{font-size:13px;min-width:34px}\n}\n`;
}

function updateHtml(source) {
  if (source.includes('id="livesCount"')) return source;
  const marker = '<div class="counter"><span class="ico">⭐</span><span id="scoreCount">0/3</span></div>';
  const addition = `${marker}<div class="counter livesCounter" aria-label="Vidas"><span class="ico">&hearts;</span><span id="livesCount">&hearts;&hearts;&hearts;</span></div>`;
  if (!source.includes(marker)) throw new Error('No se encontro el contador de estrellas para insertar vidas.');
  return source.replace(marker, addition);
}

function main() {
  write(GAME_PATH, updateGameJs(read(GAME_PATH)));
  write(CSS_PATH, updateCss(read(CSS_PATH)));
  for (const htmlPath of HTML_PATHS) {
    write(htmlPath, updateHtml(read(htmlPath)));
  }
  console.log('Mundo 2 actualizado: niveles 77-86 y sistema de vidas.');
}

main();
