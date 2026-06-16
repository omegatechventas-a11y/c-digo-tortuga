'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILE = 'mundo-1/game.js';
const FULL_PATH = path.join(ROOT, FILE);
const DIRS = ['N', 'E', 'S', 'W'];
const MOVE = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };

function key(pos) {
  return `${pos[0]},${pos[1]}`;
}

function same(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

function manhattan(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
}

function hasCoord(list, pos) {
  return list.some((item) => same(item, pos));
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

function loadLevels() {
  const text = fs.readFileSync(FULL_PATH, 'utf8');
  const span = extractArraySpan(text, 'levels');
  return {
    text,
    span,
    levels: JSON.parse(text.slice(span.start, span.end)),
  };
}

function saveLevels(text, span, levels) {
  fs.writeFileSync(FULL_PATH, text.slice(0, span.start) + JSON.stringify(levels) + text.slice(span.end), 'utf8');
}

function createRng(seed) {
  let state = seed >>> 0;
  return {
    next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
    int(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    pick(list) {
      return list[this.int(0, list.length - 1)];
    },
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = this.int(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function turnCommands(from, to) {
  const a = DIRS.indexOf(from);
  const b = DIRS.indexOf(to);
  const diff = (b - a + 4) % 4;
  if (diff === 0) return [];
  if (diff === 1) return ['RIGHT'];
  if (diff === 3) return ['LEFT'];
  return ['UTURN'];
}

function directionBetween(a, b) {
  if (b[0] === a[0] - 1 && b[1] === a[1]) return 'N';
  if (b[0] === a[0] + 1 && b[1] === a[1]) return 'S';
  if (b[0] === a[0] && b[1] === a[1] + 1) return 'E';
  if (b[0] === a[0] && b[1] === a[1] - 1) return 'W';
  throw new Error(`Celdas no adyacentes: ${a} -> ${b}`);
}

function commandsForPath(pathCells, startDir) {
  const commands = [];
  let dir = startDir;

  for (let i = 1; i < pathCells.length; i += 1) {
    const nextDir = directionBetween(pathCells[i - 1], pathCells[i]);
    commands.push(...turnCommands(dir, nextDir), 'FORWARD');
    dir = nextDir;
  }

  return commands;
}

function randomPath(size, moves, rng) {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const start = [rng.int(0, size - 1), rng.int(0, size - 1)];
    const pathCells = [start];
    const used = new Set([key(start)]);

    while (pathCells.length <= moves) {
      const current = pathCells[pathCells.length - 1];
      const options = rng.shuffle(DIRS.map((dir) => {
        const delta = MOVE[dir];
        return [current[0] + delta[0], current[1] + delta[1]];
      }).filter((pos) => (
        pos[0] >= 0
        && pos[0] < size
        && pos[1] >= 0
        && pos[1] < size
        && !used.has(key(pos))
      )));

      if (!options.length) break;
      const next = options[0];
      pathCells.push(next);
      used.add(key(next));
    }

    if (pathCells.length === moves + 1) return pathCells;
  }

  return null;
}

function pickMilestones(pathCells, need) {
  const maxIndex = pathCells.length - 1;
  const indexes = [];

  for (let i = 1; i <= need; i += 1) {
    let idx = Math.round((i / need) * maxIndex);
    idx = Math.max(2, Math.min(maxIndex, idx));
    while (indexes.includes(idx) && idx < maxIndex) idx += 1;
    while (indexes.includes(idx) && idx > 2) idx -= 1;
    indexes.push(idx);
  }

  return [...new Set(indexes)].sort((a, b) => a - b).map((idx) => pathCells[idx]);
}

function randomBlocks(size, pathCells, apples, count, rng) {
  const forbidden = new Set([...pathCells.map(key), ...apples.map(key)]);
  const candidates = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const id = `${row},${col}`;
      if (!forbidden.has(id)) candidates.push([row, col]);
    }
  }

  return rng.shuffle(candidates).slice(0, Math.min(count, candidates.length));
}

function expandLoops(commands) {
  const stack = [{ repeat: 1, cmds: [] }];

  for (const cmd of commands) {
    if (cmd === 'REP2' || cmd === 'REP3') {
      stack.push({ repeat: cmd === 'REP2' ? 2 : 3, cmds: [] });
      continue;
    }

    if (cmd === 'END') {
      if (stack.length === 1) return { error: 'END sin REPEAT' };
      const block = stack.pop();
      for (let i = 0; i < block.repeat; i += 1) stack[stack.length - 1].cmds.push(...block.cmds);
      continue;
    }

    stack[stack.length - 1].cmds.push(cmd);
  }

  if (stack.length > 1) return { error: 'REPEAT sin END' };
  return { cmds: stack[0].cmds };
}

function simulate(level, commands) {
  const expanded = expandLoops(commands);
  if (expanded.error) return { ok: false, reason: expanded.error, got: 0 };

  let pos = [...level.start];
  let dir = level.dir;
  const collected = new Set();
  let got = 0;

  for (const cmd of expanded.cmds) {
    if (cmd === 'LEFT') {
      dir = DIRS[(DIRS.indexOf(dir) + 3) % 4];
      continue;
    }
    if (cmd === 'RIGHT') {
      dir = DIRS[(DIRS.indexOf(dir) + 1) % 4];
      continue;
    }
    if (cmd === 'UTURN') {
      dir = DIRS[(DIRS.indexOf(dir) + 2) % 4];
      continue;
    }

    if (cmd !== 'FORWARD' && cmd !== 'BACK') return { ok: false, reason: `Comando no soportado: ${cmd}`, got };

    const delta = MOVE[dir];
    const row = cmd === 'FORWARD' ? pos[0] + delta[0] : pos[0] - delta[0];
    const col = cmd === 'FORWARD' ? pos[1] + delta[1] : pos[1] - delta[1];

    if (row < 0 || row >= level.size || col < 0 || col >= level.size) return { ok: false, reason: 'sale del tablero', got };
    if (hasCoord(level.blocks || [], [row, col])) return { ok: false, reason: 'choca con bloque', got };

    pos = [row, col];
    const posKey = key(pos);
    if (hasCoord(level.apples || [], pos) && !collected.has(posKey)) {
      collected.add(posKey);
      got += 1;
    }
  }

  return { ok: got >= level.need, got, pos, dir };
}

function countBits(n) {
  let count = 0;
  while (n) {
    count += n & 1;
    n >>= 1;
  }
  return count;
}

function optimalAtomic(level) {
  if (level.type === 'tour') return 0;

  const apples = (level.apples || []).map(key);
  const blocks = new Set((level.blocks || []).map(key));
  let startMask = 0;
  apples.forEach((apple, index) => {
    if (apple === key(level.start)) startMask |= (1 << index);
  });

  const queue = [{ row: level.start[0], col: level.start[1], dir: level.dir, mask: startMask, dist: 0 }];
  const seen = new Set([`${level.start[0]},${level.start[1]},${level.dir},${startMask}`]);

  for (let cursor = 0; cursor < queue.length && cursor < 30000; cursor += 1) {
    const state = queue[cursor];
    if (countBits(state.mask) >= level.need) return state.dist;

    for (const action of ['LEFT', 'RIGHT', 'UTURN', 'FORWARD', 'BACK']) {
      let row = state.row;
      let col = state.col;
      let dir = state.dir;
      let mask = state.mask;

      if (action === 'LEFT') dir = DIRS[(DIRS.indexOf(dir) + 3) % 4];
      else if (action === 'RIGHT') dir = DIRS[(DIRS.indexOf(dir) + 1) % 4];
      else if (action === 'UTURN') dir = DIRS[(DIRS.indexOf(dir) + 2) % 4];
      else {
        const delta = MOVE[dir];
        if (action === 'FORWARD') {
          row += delta[0];
          col += delta[1];
        } else {
          row -= delta[0];
          col -= delta[1];
        }

        if (row < 0 || row >= level.size || col < 0 || col >= level.size) continue;
        if (blocks.has(`${row},${col}`)) continue;
        apples.forEach((apple, index) => {
          if (apple === `${row},${col}`) mask |= (1 << index);
        });
      }

      const id = `${row},${col},${dir},${mask}`;
      if (!seen.has(id)) {
        seen.add(id);
        queue.push({ row, col, dir, mask, dist: state.dist + 1 });
      }
    }
  }

  return Infinity;
}

function normalSpec(levelNumber) {
  const size = levelNumber <= 10 ? 4 : levelNumber <= 24 ? 5 : 6;
  const need = levelNumber <= 7 ? 1 : levelNumber <= 14 ? 2 : levelNumber <= 21 ? 3 : levelNumber <= 28 ? 4 : 5;
  const minOptimal = Math.min(size * size - 2, 2 + Math.ceil(levelNumber * 0.45) + Math.max(0, need - 1));
  const moves = Math.min(size * size - 3, minOptimal + 2 + (levelNumber % 3));
  const blockCount = Math.min(size * size - moves - 2, Math.floor(size * size * 0.18) + Math.floor(levelNumber / 6));
  return { size, need, minOptimal, moves, blockCount };
}

function loopSpec(levelNumber) {
  const offset = levelNumber - 37;
  const size = offset < 6 ? 4 : offset < 18 ? 5 : 6;
  const need = offset < 6 ? 1 : offset < 12 ? 2 : offset < 18 ? 3 : offset < 24 ? 4 : 5;
  const segmentCount = offset < 6 ? 1 : offset < 12 ? 2 : offset < 18 ? 3 : offset < 24 ? 4 : 5;
  const minOptimal = Math.min(size * size - 3, 2 + Math.floor(offset * 0.42) + Math.max(0, need - 1));
  const blockCount = Math.min(size * size - 4, Math.floor(size * size * 0.16) + Math.floor(offset / 7));
  return { size, need, segmentCount, minOptimal, blockCount };
}

function buildLoopSolution(levelNumber) {
  const spec = loopSpec(levelNumber);
  const raw = [];
  const turns = ['RIGHT', 'RIGHT', 'LEFT', 'RIGHT'];

  for (let segment = 0; segment < spec.segmentCount; segment += 1) {
    const repeat = ((levelNumber + segment) % 3 === 0) ? 'REP3' : 'REP2';
    raw.push(repeat, 'FORWARD', 'END');
    if (segment < spec.segmentCount - 1) raw.push(turns[segment % turns.length]);
  }

  return raw;
}

function pathForCommands(size, start, startDir, commands) {
  const expanded = expandLoops(commands);
  if (expanded.error) return null;

  let pos = [...start];
  let dir = startDir;
  const pathCells = [pos];
  const seen = new Set([key(pos)]);

  for (const cmd of expanded.cmds) {
    if (cmd === 'LEFT') {
      dir = DIRS[(DIRS.indexOf(dir) + 3) % 4];
      continue;
    }
    if (cmd === 'RIGHT') {
      dir = DIRS[(DIRS.indexOf(dir) + 1) % 4];
      continue;
    }
    if (cmd === 'UTURN') {
      dir = DIRS[(DIRS.indexOf(dir) + 2) % 4];
      continue;
    }
    if (cmd !== 'FORWARD') return null;

    const delta = MOVE[dir];
    pos = [pos[0] + delta[0], pos[1] + delta[1]];
    if (pos[0] < 0 || pos[0] >= size || pos[1] < 0 || pos[1] >= size) return null;
    if (seen.has(key(pos))) return null;
    pathCells.push(pos);
    seen.add(key(pos));
  }

  return pathCells;
}

function validateCandidate(level, minOptimal) {
  const result = simulate(level, level.solution);
  if (!result.ok) return false;
  if ((level.apples || []).some((apple) => manhattan(apple, level.start) <= 1)) return false;
  if (optimalAtomic(level) < minOptimal) return false;
  return true;
}

function generateNormalLevel(original, levelNumber, rng) {
  const spec = normalSpec(levelNumber);

  for (let attempt = 0; attempt < 5000; attempt += 1) {
    const pathCells = randomPath(spec.size, spec.moves, rng);
    if (!pathCells) continue;

    const startDir = rng.pick(DIRS);
    const solution = commandsForPath(pathCells, startDir);
    if (solution.length > 34) continue;

    const apples = pickMilestones(pathCells, spec.need);
    if (apples.length !== spec.need) continue;

    const blocks = randomBlocks(spec.size, pathCells, apples, spec.blockCount, rng);
    const level = {
      type: 'normal',
      size: spec.size,
      name: original.name,
      start: pathCells[0],
      dir: startDir,
      apples,
      blocks,
      need: spec.need,
      max: solution.length + 2,
      desc: `Recoge ${spec.need} ${spec.need === 1 ? 'manzana' : 'manzanas'}. La ruta exige planear mas pasos que el nivel anterior: observa el frente de la tortuga, gira con precision y evita los arbustos.`,
      solution,
    };

    const localMinOptimal = Math.min(spec.minOptimal, Math.max(2, pathCells.length - 1));
    if (validateCandidate(level, localMinOptimal)) return level;
  }

  throw new Error(`No se pudo generar nivel normal ${levelNumber}`);
}

function generateLoopLevel(original, levelNumber, rng) {
  const spec = loopSpec(levelNumber);
  const solution = buildLoopSolution(levelNumber);

  for (let attempt = 0; attempt < 5000; attempt += 1) {
    const start = [rng.int(0, spec.size - 1), rng.int(0, spec.size - 1)];
    const dir = rng.pick(DIRS);
    const pathCells = pathForCommands(spec.size, start, dir, solution);
    if (!pathCells) continue;

    const apples = pickMilestones(pathCells, spec.need);
    if (apples.length !== spec.need) continue;

    const blocks = randomBlocks(spec.size, pathCells, apples, spec.blockCount, rng);
    const level = {
      type: 'loop',
      size: spec.size,
      name: original.name,
      start,
      dir,
      apples,
      blocks,
      need: spec.need,
      max: solution.length + 2,
      desc: `Reto de bucles: recoge ${spec.need} ${spec.need === 1 ? 'manzana' : 'manzanas'} usando REPEAT. La solucion esperada compacta movimientos repetidos y evita escribir cada paso a mano.`,
      solution,
    };

    const localMinOptimal = Math.min(spec.minOptimal, Math.max(2, Math.floor((pathCells.length - 1) * 0.45)));
    if (validateCandidate(level, localMinOptimal)) return level;
  }

  throw new Error(`No se pudo generar nivel de bucles ${levelNumber}`);
}

function main() {
  const { text, span, levels } = loadLevels();
  const rng = createRng(0xC0DECAFE);
  const nextLevels = [...levels];

  for (let index = 0; index < 35; index += 1) {
    nextLevels[index] = generateNormalLevel(levels[index], index + 1, rng);
  }

  for (let index = 36; index < 66; index += 1) {
    nextLevels[index] = generateLoopLevel(levels[index], index + 1, rng);
  }

  saveLevels(text, span, nextLevels);
  console.log('Mundo 1: niveles 1-35 y 37-66 regenerados con progresion gradual.');
}

main();
