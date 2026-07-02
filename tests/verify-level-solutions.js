#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const WORLDS = [
  {
    name: 'Mundo 1',
    file: 'mundo-1/game.js',
    constName: 'levels',
    itemField: 'apples',
    firstLevel: 1,
  },
  {
    name: 'Mundo 2',
    file: 'mundo-2/game.js',
    constName: 'LEVELS',
    itemField: 'mushrooms',
    firstLevel: 67,
  },
  {
    name: 'Mundo 2.1',
    file: 'mundo-2-1/game.js',
    constName: 'LEVELS',
    itemField: 'mushrooms',
    firstLevel: 201,
  },
  {
    name: 'Mundo 3',
    file: 'mundo-3/game.js',
    constName: 'LEVELS',
    itemField: 'apples',
    firstLevel: 102,
  },
];

const DIRS = ['N', 'E', 'S', 'W'];
const MOVE = {
  N: [-1, 0],
  E: [0, 1],
  S: [1, 0],
  W: [0, -1],
};

function key(pos) {
  return `${pos[0]},${pos[1]}`;
}

function coordHas(list, pos) {
  return Array.isArray(list) && list.some((item) => item[0] === pos[0] && item[1] === pos[1]);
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
      if (depth === 0) return text.slice(start, i + 1);
    }
  }

  throw new Error(`No se pudo cerrar el arreglo ${constName}`);
}

function loadLevels(world) {
  const file = path.join(ROOT, world.file);
  const html = fs.readFileSync(file, 'utf8');
  return JSON.parse(extractArray(html, world.constName));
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
      for (let i = 0; i < block.repeat; i += 1) {
        stack[stack.length - 1].cmds.push(...block.cmds);
      }
      continue;
    }

    stack[stack.length - 1].cmds.push(cmd);
  }

  if (stack.length > 1) return { error: 'REPEAT sin END' };
  return { cmds: stack[0].cmds };
}

function findMatch(commands, index) {
  let depth = 0;
  let elseIndex = -1;

  for (let i = index + 1; i < commands.length; i += 1) {
    const cmd = commands[i];
    if (cmd === 'IF_CLEAR' || cmd === 'IF_APPLE') depth += 1;
    if (cmd === 'ENDIF' && depth === 0) return { end: i, elseIndex };
    if (cmd === 'ENDIF') depth -= 1;
    if (cmd === 'ELSE' && depth === 0) elseIndex = i;
  }

  return { error: 'IF sin ENDIF' };
}

function requiredBlocksForLevel(level) {
  const expectsConditional = level.type === 'conditional'
    || level.allowed === 'conditional'
    || level.allowed === 'mixed';
  if (!expectsConditional) return [];

  const solution = level.solution || [];
  const required = [];
  if (solution.includes('IF_CLEAR')) required.push('IF_CLEAR');
  if (solution.includes('IF_APPLE')) required.push('IF_APPLE');
  if (solution.includes('ELSE')) required.push('ELSE');
  if ((solution.includes('IF_CLEAR') || solution.includes('IF_APPLE')) && solution.includes('ENDIF')) {
    required.push('ENDIF');
  }

  return [...new Set(required)];
}

function missingMinimumCounts(level, solution) {
  const missing = [];
  const count = (cmd) => solution.filter((item) => item === cmd).length;
  if (level.minIfClear && count('IF_CLEAR') < level.minIfClear) missing.push(`IF_CLEAR x${level.minIfClear}`);
  if (level.minIfApple && count('IF_APPLE') < level.minIfApple) missing.push(`IF_APPLE x${level.minIfApple}`);
  if (level.minElse && count('ELSE') < level.minElse) missing.push(`ELSE x${level.minElse}`);
  return missing;
}

function createState(level) {
  return {
    pos: [...level.start],
    dir: level.dir,
    got: 0,
    collected: new Set(),
    steps: 0,
  };
}

function collectIfNeeded(level, world, state) {
  const items = level[world.itemField] || [];
  const posKey = key(state.pos);
  if (coordHas(items, state.pos) && !state.collected.has(posKey)) {
    state.collected.add(posKey);
    state.got += 1;
  }
}

function nextCell(state) {
  const delta = MOVE[state.dir];
  return [state.pos[0] + delta[0], state.pos[1] + delta[1]];
}

function clearAhead(level, state) {
  const next = nextCell(state);
  if (next[0] < 0 || next[0] >= level.size || next[1] < 0 || next[1] >= level.size) return false;
  return !coordHas(level.blocks || [], next);
}

function itemAhead(level, world, state) {
  return coordHas(level[world.itemField] || [], nextCell(state));
}

function executeCommand(level, world, state, cmd) {
  if (cmd === 'STEP_RIGHT') {
    return executeMany(level, world, state, ['RIGHT', 'FORWARD']);
  }
  if (cmd === 'STEP_LEFT') {
    return executeMany(level, world, state, ['LEFT', 'FORWARD']);
  }
  if (cmd === 'LINE2') {
    return executeMany(level, world, state, ['FORWARD', 'FORWARD']);
  }
  if (cmd === 'LINE3') {
    return executeMany(level, world, state, ['FORWARD', 'FORWARD', 'FORWARD']);
  }

  if (cmd === 'LEFT') {
    state.dir = DIRS[(DIRS.indexOf(state.dir) + 3) % 4];
    state.steps += 1;
    return { ok: true };
  }
  if (cmd === 'RIGHT') {
    state.dir = DIRS[(DIRS.indexOf(state.dir) + 1) % 4];
    state.steps += 1;
    return { ok: true };
  }
  if (cmd === 'UTURN') {
    state.dir = DIRS[(DIRS.indexOf(state.dir) + 2) % 4];
    state.steps += 1;
    return { ok: true };
  }

  if (cmd !== 'FORWARD' && cmd !== 'BACK') {
    return { ok: false, outcome: 'invalid', reason: `Comando no soportado en ejecucion directa: ${cmd}` };
  }

  const delta = MOVE[state.dir];
  const row = cmd === 'FORWARD' ? state.pos[0] + delta[0] : state.pos[0] - delta[0];
  const col = cmd === 'FORWARD' ? state.pos[1] + delta[1] : state.pos[1] - delta[1];

  if (row < 0 || row >= level.size || col < 0 || col >= level.size) {
    return { ok: false, outcome: 'out', reason: 'La tortuga sale del tablero' };
  }
  if (coordHas(level.blocks || [], [row, col])) {
    return { ok: false, outcome: 'crash', reason: 'La tortuga choca con un obstaculo' };
  }

  state.pos = [row, col];
  state.steps += 1;
  collectIfNeeded(level, world, state);
  return { ok: true };
}

function executeMany(level, world, state, commands) {
  for (const cmd of commands) {
    const result = executeCommand(level, world, state, cmd);
    if (!result.ok) return result;
  }
  return { ok: true };
}

function executeBlock(level, world, state, commands, start, end) {
  let i = start;

  while (i < end) {
    const cmd = commands[i];

    if (cmd === 'IF_CLEAR' || cmd === 'IF_APPLE') {
      const match = findMatch(commands, i);
      if (match.error) return { ok: false, outcome: 'invalid', reason: match.error };

      const conditionOk = cmd === 'IF_CLEAR' ? clearAhead(level, state) : itemAhead(level, world, state);
      const trueEnd = match.elseIndex >= 0 ? match.elseIndex : match.end;
      const result = conditionOk
        ? executeBlock(level, world, state, commands, i + 1, trueEnd)
        : match.elseIndex >= 0
          ? executeBlock(level, world, state, commands, match.elseIndex + 1, match.end)
          : { ok: true };

      if (!result.ok) return result;
      i = match.end + 1;
      continue;
    }

    if (cmd === 'ELSE' || cmd === 'ENDIF') {
      return { ok: false, outcome: 'invalid', reason: `${cmd} sin IF correspondiente` };
    }

    const result = executeCommand(level, world, state, cmd);
    if (!result.ok) return result;
    i += 1;
  }

  return { ok: true };
}

function successState(level, state) {
  const atHome = !level.home || (state.pos[0] === level.home[0] && state.pos[1] === level.home[1]);
  return state.got >= level.need && atHome;
}

function simulateProgram(level, world, program) {
  const expansion = expandLoops(program);
  if (expansion.error) return { ok: false, outcome: 'invalid', reason: expansion.error };

  const state = createState(level);
  const run = executeBlock(level, world, state, expansion.cmds, 0, expansion.cmds.length);
  const complete = run.ok && successState(level, state);

  return {
    ok: run.ok && complete,
    outcome: run.ok ? (complete ? 'success' : 'missing') : run.outcome,
    reason: run.reason || (complete ? 'OK' : 'Faltan objetivos'),
    rawLines: program.length,
    executedSteps: state.steps,
    got: state.got,
    need: level.need,
    finalPos: state.pos,
    finalDir: state.dir,
  };
}

function visibleLevelNumber(world, level, index) {
  return level.num || world.firstLevel + index;
}

function validateLevel(world, level, index) {
  const number = visibleLevelNumber(world, level, index);

  if (level.type === 'tour') {
    return { ok: true, warning: null, message: `${world.name} nivel ${number}: tour explicativo` };
  }

  const program = level.type === 'predict'
    ? (Array.isArray(level.prefill) && level.prefill.length ? level.prefill : level.solution)
    : level.solution;

  if (!Array.isArray(program) || program.length === 0) {
    return { ok: false, message: `${world.name} nivel ${number}: no tiene solucion declarada` };
  }

  if (world.name === 'Mundo 2' || world.name === 'Mundo 2.1') {
    const missing = requiredBlocksForLevel(level).filter((cmd) => !program.includes(cmd));
    if (missing.length) {
      return {
        ok: false,
        message: `${world.name} nivel ${number}: la solucion declarada no usa bloques obligatorios (${missing.join(', ')})`,
      };
    }

    const missingCounts = missingMinimumCounts(level, program);
    if (missingCounts.length) {
      return {
        ok: false,
        message: `${world.name} nivel ${number}: la solucion declarada no alcanza los minimos de sensores (${missingCounts.join(', ')})`,
      };
    }
  }

  const result = simulateProgram(level, world, program);
  const max = Number(level.max);
  const warning = Number.isFinite(max) && program.length > max
    ? `${world.name} nivel ${number}: solucion declarada usa ${program.length} lineas y el maximo es ${max}`
    : null;

  if (level.type === 'predict') {
    if (!level.prediction) {
      return { ok: false, warning, message: `${world.name} nivel ${number}: nivel predict sin prediction esperada` };
    }
    if (result.outcome !== level.prediction) {
      return {
        ok: false,
        warning,
        message: `${world.name} nivel ${number}: prediction=${level.prediction}, resultado simulado=${result.outcome}`,
      };
    }
    return { ok: true, warning, message: `${world.name} nivel ${number}: prediccion valida (${result.outcome})` };
  }

  if (!result.ok) {
    return {
      ok: false,
      warning,
      message: `${world.name} nivel ${number}: solucion falla (${result.reason}; outcome=${result.outcome}; items=${result.got}/${result.need})`,
    };
  }

  return {
    ok: true,
    warning,
    message: `${world.name} nivel ${number}: OK (${result.rawLines} lineas, ${result.executedSteps} pasos)`,
  };
}

function main() {
  const failures = [];
  const warnings = [];
  let checked = 0;

  for (const world of WORLDS) {
    const levels = loadLevels(world);
    console.log(`${world.name}: verificando ${levels.length} niveles...`);

    levels.forEach((level, index) => {
      checked += 1;
      const result = validateLevel(world, level, index);
      if (!result.ok) failures.push(result.message);
      if (result.warning) warnings.push(result.warning);
    });
  }

  if (warnings.length) {
    console.log('\nAdvertencias:');
    warnings.forEach((warning) => console.log(`- ${warning}`));
  }

  if (failures.length) {
    console.error('\nFALLARON SOLUCIONES:');
    failures.forEach((failure) => console.error(`- ${failure}`));
    process.exitCode = 1;
    return;
  }

  console.log(`\nOK: ${checked} niveles tienen al menos una solucion valida simulada.`);
}

main();
