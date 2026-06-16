'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function coordKey([row, col]) {
  return `${row},${col}`;
}

function assertLevel(level, itemField) {
  const occupied = new Set((level.blocks || []).map(coordKey));
  for (const item of level[itemField] || []) {
    if (occupied.has(coordKey(item))) {
      throw new Error(`${level.name}: item overlaps a block at ${coordKey(item)}`);
    }
  }
  if (occupied.has(coordKey(level.start))) {
    throw new Error(`${level.name}: start overlaps a block`);
  }
  if (level.home && occupied.has(coordKey(level.home))) {
    throw new Error(`${level.name}: home overlaps a block`);
  }
}

function extractArraySpan(text, constName) {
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
      if (depth === 0) return { start, end: i + 1 };
    }
  }

  throw new Error(`No se pudo cerrar el arreglo ${constName}`);
}

function updateLevels(file, constName, itemField, additions) {
  const fullPath = path.join(ROOT, file);
  let text = fs.readFileSync(fullPath, 'utf8');
  const span = extractArraySpan(text, constName);
  const levels = JSON.parse(text.slice(span.start, span.end));
  const baseLevels = levels.filter((level) => !level.secret);

  additions.forEach((level) => assertLevel(level, itemField));

  const nextLevels = [...baseLevels, ...additions];
  const json = JSON.stringify(nextLevels);
  text = text.slice(0, span.start) + json + text.slice(span.end);
  fs.writeFileSync(fullPath, text, 'utf8');
  return nextLevels.length;
}

function replaceRequired(file, replacements) {
  const fullPath = path.join(ROOT, file);
  let text = fs.readFileSync(fullPath, 'utf8');

  for (const [from, to] of replacements) {
    if (text.includes(from)) {
      text = text.replaceAll(from, to);
    } else if (!text.includes(to)) {
      // Some separated builds already contain these fixes or no longer carry the legacy text.
    }
  }

  fs.writeFileSync(fullPath, text, 'utf8');
}

const world1File = 'mundo-1/game.js';
const world2File = 'mundo-2/game.js';
const world3File = 'mundo-3/game.js';

const world1Secrets = [
  {
    type: 'normal',
    secret: true,
    size: 6,
    name: 'Nivel secreto 67: Ruta nevada extrema',
    start: [5, 0],
    dir: 'E',
    apples: [[5, 2], [3, 2], [3, 4], [1, 4], [1, 2]],
    blocks: [[5, 3], [4, 0], [4, 1], [4, 3], [4, 4], [3, 0], [3, 1], [2, 2], [2, 3], [2, 5], [1, 0], [0, 2], [0, 4], [5, 5]],
    need: 5,
    max: 14,
    desc: 'MODO SECRETO HARDCORE: secuencia precisa en un corredor nevado. Debes leer la orientacion de la tortuga, anticipar cada giro y recoger 5 manzanas sin pasos de sobra.',
    solution: ['FORWARD', 'FORWARD', 'LEFT', 'FORWARD', 'FORWARD', 'RIGHT', 'FORWARD', 'FORWARD', 'LEFT', 'FORWARD', 'FORWARD', 'LEFT', 'FORWARD', 'FORWARD'],
  },
  {
    type: 'loop',
    secret: true,
    size: 6,
    name: 'Nivel secreto 68: Escalera de copos',
    start: [5, 0],
    dir: 'E',
    apples: [[4, 1], [3, 2], [2, 3], [0, 3]],
    blocks: [[5, 3], [4, 0], [4, 3], [3, 0], [3, 4], [2, 1], [2, 4], [1, 1], [1, 4], [0, 1], [0, 5], [5, 5]],
    need: 4,
    max: 10,
    desc: 'MODO SECRETO HARDCORE: identifica el patron de escalera y repitelo. El objetivo es usar bucles para compactar un zigzag, no copiar pasos sueltos.',
    solution: ['REP3', 'FORWARD', 'LEFT', 'FORWARD', 'RIGHT', 'END', 'LEFT', 'REP2', 'FORWARD', 'END'],
  },
  {
    type: 'loop',
    secret: true,
    size: 7,
    boss: true,
    name: 'Jefe final secreto: La espiral helada extrema',
    start: [0, 0],
    dir: 'E',
    apples: [[0, 3], [3, 3], [3, 0], [6, 0], [6, 2]],
    blocks: [[1, 1], [1, 2], [2, 1], [2, 5], [3, 5], [4, 2], [4, 3], [4, 4], [5, 2], [5, 4], [6, 4], [0, 5]],
    need: 5,
    max: 19,
    desc: 'MODO SECRETO HARDCORE: boss de bucles. Planea una espiral larga, combina tramos repetidos y ajusta el ultimo avance sin perder el limite de bloques.',
    solution: ['REP3', 'FORWARD', 'END', 'RIGHT', 'REP3', 'FORWARD', 'END', 'RIGHT', 'REP3', 'FORWARD', 'END', 'LEFT', 'REP3', 'FORWARD', 'END', 'LEFT', 'REP2', 'FORWARD', 'END'],
  },
];

const world2Secrets = [
  {
    num: 'S1',
    type: 'conditional',
    secret: true,
    name: 'Secreto S1: Borde bajo nieve',
    size: 6,
    start: [0, 0],
    dir: 'N',
    mushrooms: [[2, 0], [2, 2], [4, 2]],
    blocks: [[0, 1], [1, 1], [3, 1], [1, 3], [2, 4], [4, 3], [5, 0], [5, 4]],
    need: 3,
    home: null,
    max: 21,
    desc: 'MODO SECRETO HARDCORE: el primer sensor mira al borde del tablero. Usa IF/ELSE para cambiar de direccion y luego IF MUSHROOM para avanzar solo cuando el hongo esta al frente.',
    solution: ['IF_CLEAR', 'FORWARD', 'ELSE', 'UTURN', 'ENDIF', 'IF_CLEAR', 'FORWARD', 'ENDIF', 'IF_APPLE', 'FORWARD', 'ENDIF', 'LEFT', 'FORWARD', 'IF_APPLE', 'FORWARD', 'ENDIF', 'RIGHT', 'FORWARD', 'IF_APPLE', 'FORWARD', 'ENDIF'],
    prefill: [],
    allowed: 'conditional',
    prediction: null,
  },
  {
    num: 'S2',
    type: 'conditional',
    secret: true,
    name: 'Secreto S2: Cruce bloqueado',
    size: 6,
    start: [5, 0],
    dir: 'E',
    mushrooms: [[5, 1], [3, 1], [3, 4], [1, 4]],
    blocks: [[5, 2], [4, 0], [4, 2], [2, 1], [2, 5], [1, 1], [0, 3], [5, 5], [3, 0]],
    need: 4,
    home: null,
    max: 25,
    desc: 'MODO SECRETO HARDCORE: el segundo paso esta bloqueado. Lee el frente, usa ELSE para subir por la ruta alterna y valida los hongos antes de avanzar.',
    solution: ['IF_APPLE', 'FORWARD', 'ENDIF', 'IF_CLEAR', 'FORWARD', 'ELSE', 'LEFT', 'ENDIF', 'FORWARD', 'FORWARD', 'RIGHT', 'IF_CLEAR', 'FORWARD', 'ENDIF', 'IF_CLEAR', 'FORWARD', 'ENDIF', 'IF_APPLE', 'FORWARD', 'ENDIF', 'LEFT', 'FORWARD', 'IF_APPLE', 'FORWARD', 'ENDIF'],
    prefill: [],
    allowed: 'conditional',
    prediction: null,
  },
  {
    num: 'SB',
    type: 'conditional',
    secret: true,
    boss: true,
    name: 'Jefe final secreto: El puente de sensores extremos',
    size: 7,
    start: [6, 0],
    dir: 'N',
    mushrooms: [[5, 0], [4, 0], [4, 2], [2, 2], [2, 5], [0, 5]],
    blocks: [[3, 0], [3, 1], [5, 1], [5, 2], [5, 3], [4, 4], [1, 2], [1, 4], [3, 5], [6, 3], [2, 0], [2, 6], [6, 6]],
    need: 6,
    home: [0, 0],
    max: 33,
    desc: 'MODO SECRETO HARDCORE: boss de sensores. Debes capturar 6 hongos y volver al portal, usando IF CLEAR, IF MUSHROOM y ELSE para resolver bloqueos reales.',
    solution: ['IF_CLEAR', 'FORWARD', 'ENDIF', 'IF_APPLE', 'FORWARD', 'ENDIF', 'IF_CLEAR', 'FORWARD', 'ELSE', 'RIGHT', 'ENDIF', 'FORWARD', 'FORWARD', 'LEFT', 'FORWARD', 'FORWARD', 'RIGHT', 'FORWARD', 'FORWARD', 'FORWARD', 'IF_CLEAR', 'FORWARD', 'ELSE', 'LEFT', 'ENDIF', 'FORWARD', 'FORWARD', 'LEFT', 'FORWARD', 'FORWARD', 'FORWARD', 'FORWARD', 'FORWARD'],
    prefill: [],
    allowed: 'conditional',
    prediction: null,
  },
];

const world3Secrets = [
  {
    num: 'S1',
    type: 'function',
    secret: true,
    name: 'Secreto S1: Procedimientos bajo presion',
    size: 6,
    start: [5, 0],
    dir: 'E',
    apples: [[5, 2], [3, 2], [3, 5], [1, 5]],
    blocks: [[4, 0], [4, 1], [5, 4], [2, 2], [2, 3], [4, 4], [0, 5], [0, 3], [0, 1]],
    need: 4,
    home: [1, 1],
    max: 12,
    desc: 'MODO SECRETO HARDCORE: captura 4 frutas y depositalas. El reto es reconocer cuando conviene LINE2, LINE3 y STEP LEFT para comprimir la ruta.',
    solution: ['LINE2', 'STEP_LEFT', 'FORWARD', 'RIGHT', 'LINE3', 'STEP_LEFT', 'FORWARD', 'STEP_LEFT', 'LINE3'],
    prefill: [],
    allowed: 'function',
    prediction: null,
    depositMission: 'capture-deposit-v1',
    patternGoal: ['LINE2', 'STEP_LEFT', 'LINE3'],
    optimalMax: 9,
  },
  {
    num: 'S2',
    type: 'mission',
    secret: true,
    name: 'Secreto S2: Lectura avanzada',
    size: 6,
    start: [5, 5],
    dir: 'W',
    apples: [[5, 4], [5, 3], [3, 3], [3, 1], [1, 1]],
    blocks: [[4, 4], [4, 2], [2, 3], [2, 2], [5, 1], [1, 3], [0, 0], [0, 4], [3, 5]],
    need: 5,
    home: [2, 5],
    max: 18,
    desc: 'MODO SECRETO HARDCORE: mezcla sensores y procedimientos. Captura 5 frutas, evita repetir casillas de mas y termina en el deposito.',
    solution: ['IF_APPLE', 'FORWARD', 'ENDIF', 'IF_CLEAR', 'FORWARD', 'ENDIF', 'STEP_RIGHT', 'FORWARD', 'STEP_LEFT', 'FORWARD', 'STEP_RIGHT', 'FORWARD', 'UTURN', 'LINE2', 'STEP_LEFT', 'LINE2', 'STEP_LEFT', 'STEP_RIGHT'],
    prefill: [],
    allowed: 'mixed',
    prediction: null,
    depositMission: 'capture-deposit-v1',
    patternGoal: ['IF_APPLE', 'IF_CLEAR', 'STEP_RIGHT', 'STEP_LEFT', 'LINE2'],
    optimalMax: 18,
  },
  {
    num: 'BOSS',
    type: 'mission',
    secret: true,
    boss: true,
    name: 'Jefe final secreto: La cima del Codigo',
    size: 7,
    start: [6, 0],
    dir: 'E',
    apples: [[6, 2], [4, 2], [4, 5], [1, 5], [1, 1]],
    blocks: [[6, 4], [5, 0], [5, 1], [5, 4], [3, 2], [3, 4], [2, 1], [2, 3], [2, 6], [0, 2], [0, 5]],
    need: 5,
    home: [0, 6],
    max: 24,
    desc: 'MODO SECRETO HARDCORE: boss final integrado. Debes capturar todo, volver al deposito y demostrar funciones, condicionales, secuencias y lectura de obstaculos.',
    solution: ['LINE2', 'STEP_LEFT', 'FORWARD', 'RIGHT', 'LINE3', 'LEFT', 'IF_CLEAR', 'LINE3', 'ELSE', 'FORWARD', 'ENDIF', 'LEFT', 'LINE3', 'FORWARD', 'STEP_RIGHT', 'STEP_LEFT', 'STEP_LEFT', 'STEP_LEFT', 'LINE3', 'LINE2', 'STEP_LEFT'],
    prefill: [],
    allowed: 'mixed',
    prediction: null,
    depositMission: 'capture-deposit-v1',
    patternGoal: ['LINE2', 'STEP_LEFT', 'LINE3', 'STEP_RIGHT', 'IF_CLEAR', 'ELSE'],
    optimalMax: 21,
  },
];

const world1Count = updateLevels(world1File, 'levels', 'apples', world1Secrets);
const world2Count = updateLevels(world2File, 'LEVELS', 'mushrooms', world2Secrets);
const world3Count = updateLevels(world3File, 'LEVELS', 'apples', world3Secrets);

replaceRequired(world1File, [
  [`Nivel 1/${world1Count}`, 'Nivel 1/66'],
  [`0/${world1Count * 3}`, '0/198'],
  ['badge.textContent=`Nivel ${level+1}/${levels.length}`', 'badge.textContent=levelBadgeText()'],
  ["scormSet('cmi.core.score.raw',Math.round(level/65*100))", "scormSet('cmi.core.score.raw',Math.round(level/(levels.length-1)*100))"],
  ['level=Math.min(65,level+1);', 'level=Math.min(levels.length-1,level+1);'],
  ['level=Math.min(65,Math.max(0,parseInt(saved)))', 'level=Math.min(levels.length-1,Math.max(0,parseInt(saved)))'],
]);

replaceRequired(world2File, [
  ["const TOTAL='67-101 + secretos';", "const TOTAL='67-101';const SECRET_TOTAL='67-101 + secretos';"],
  [`0/${world2Count * 3}`, '0/105'],
]);

replaceRequired(world3File, [
  ["const TOTAL='102-136 + secretos';", "const TOTAL='102-136';const SECRET_TOTAL='102-136 + secretos';"],
  [`0/${world3Count * 3}`, '0/105'],
  ["b.style.display=L.allowed==='conditional'?'flex':'none'", "b.style.display=['conditional','mixed'].includes(L.allowed)?'flex':'none'"],
  ["b.style.display=L.allowed==='function'?'flex':'none'", "b.style.display=['function','mixed'].includes(L.allowed)?'flex':'none'"],
]);

console.log(`Mundo 1: ${world1Count} niveles`);
console.log(`Mundo 2: ${world2Count} niveles`);
console.log(`Mundo 3: ${world3Count} niveles`);
