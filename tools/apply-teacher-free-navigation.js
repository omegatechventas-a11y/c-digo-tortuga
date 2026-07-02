'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEACHER_CODE = 'DOCENTE2026';

const WORLDS = [
  {
    name: 'Mundo 1',
    file: 'mundo-1/game.js',
    levelVar: 'levels',
    starVar: 'levelStars',
    storageKeyLiteral: "'tcq_v12_teacher_access'",
    nextGuardFrom: "if(L.type!=='tour' && parseInt(levelStars[level]||0)<1){",
    nextGuardTo: "if(!teacherAccessUnlocked() && L.type!=='tour' && parseInt(levelStars[level]||0)<1){",
  },
  {
    name: 'Mundo 2',
    file: 'mundo-2/game.js',
    levelVar: 'LEVELS',
    starVar: 'stars',
    storageKeyLiteral: "STORAGE+'_teacher_access'",
    nextGuardFrom: "if(level>=highestUnlockedLevel()||parseInt(stars[level]||0)<1){",
    nextGuardTo: "if(!teacherAccessUnlocked()&&(level>=highestUnlockedLevel()||parseInt(stars[level]||0)<1)){",
  },
  {
    name: 'Mundo 3',
    file: 'mundo-3/game.js',
    levelVar: 'LEVELS',
    starVar: 'stars',
    storageKeyLiteral: "STORAGE+'_teacher_access'",
    nextGuardFrom: "if(level>=highestUnlockedLevel()||(!world3IsGuideLevel(LEVELS[level])&&parseInt(stars[level]||0)<1)){",
    nextGuardTo: "if(!teacherAccessUnlocked()&&(level>=highestUnlockedLevel()||(!world3IsGuideLevel(LEVELS[level])&&parseInt(stars[level]||0)<1))){",
  },
];

function replaceOnce(text, from, to, label) {
  if (!text.includes(from)) {
    if (text.includes(to)) return text;
    throw new Error(`No se encontro ${label}`);
  }
  return text.split(from).join(to);
}

function findFunction(text, functionName) {
  const marker = `function ${functionName}(`;
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`No se encontro ${marker}`);

  const bodyStart = text.indexOf('{', start);
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = bodyStart; i < text.length; i += 1) {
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
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return { start, end: i + 1, source: text.slice(start, i + 1) };
    }
  }

  throw new Error(`No se pudo cerrar ${marker}`);
}

function replaceFunction(text, functionName, nextSource) {
  const current = findFunction(text, functionName);
  return `${text.slice(0, current.start)}${nextSource}${text.slice(current.end)}`;
}

function teacherAccessFunction(starVar) {
  return `function teacherAccessUnlocked(){return localStorage.getItem(TEACHER_ACCESS_KEY)==='1'||${starVar}.__teacherAccess===1||${starVar}.__teacherAccess==='1'}`;
}

function openHardcoreAccessFunction() {
  return `function openHardcoreAccess(){sClick();if(teacherAccessUnlocked()){msg('Acceso docente activo','El modo docente ya esta activo. Puedes navegar todos los niveles de este mundo sin depender de estrellas o copas.');return}let info='<p>Ingresa un codigo docente. <b>${TEACHER_CODE}</b> libera la navegacion completa del mundo para revisar clases, niveles y secretos sin completar estrellas.</p><p>Los codigos hardcore siguen funcionando solo para abrir niveles secretos.</p>';if(secretsUnlocked())info+='<p><b>Nota:</b> el modo hardcore ya esta activo, pero aun puedes ingresar el codigo docente para liberar la navegacion completa.</p>';msg('Codigo docente',info+'<input id="hardcoreCodeInput" autocomplete="off" placeholder="Codigo docente" style="width:100%;box-sizing:border-box;margin-top:10px;padding:10px;border-radius:8px;border:2px solid #b9d7c5;font-size:16px;text-transform:uppercase"><div id="hardcoreCodeFeedback" style="min-height:22px;margin-top:8px;color:#b00020;font-weight:700"></div>');let btn=document.querySelector('#modal button');if(btn){btn.textContent='Validar';btn.onclick=validateHardcoreCode}setTimeout(()=>{let input=document.getElementById('hardcoreCodeInput');if(input)input.focus()},60)}`;
}

function validateHardcoreCodeFunction(world) {
  const { levelVar, starVar } = world;
  return `function validateHardcoreCode(){let input=document.getElementById('hardcoreCodeInput'),code=normalizeHardcoreCode(input&&input.value);if(TEACHER_ACCESS_CODES.includes(code)){localStorage.setItem(TEACHER_ACCESS_KEY,'1');localStorage.setItem(HARDCORE_UNLOCK_KEY,'1');${starVar}.__teacherAccess=1;${starVar}.__hardcoreCode=1;saveStars();level=Math.min(visibleLevelLimit(),Math.max(0,level));renderLevel();msg('Acceso docente activo','Codigo correcto. Ya puedes usar Previous y Next para navegar todos los niveles de este mundo sin estrellas ni copas.');return}if(HARDCORE_CODES.includes(code)){localStorage.setItem(HARDCORE_UNLOCK_KEY,'1');${starVar}.__hardcoreCode=1;saveStars();let first=secretStart();level=Math.min(${levelVar}.length-1,first);renderLevel();msg('Hardcore desbloqueado','Codigo correcto. Se abrio el primer nivel secreto de este mundo.')}else{let feedback=document.getElementById('hardcoreCodeFeedback');if(feedback)feedback.textContent='Codigo incorrecto. Solicita el codigo actualizado a tu docente.';if(input)input.select()}}`;
}

function patchConstants(text, world) {
  if (text.includes('const TEACHER_ACCESS_KEY=')) return text;

  const hardcoreCodes = /const HARDCORE_CODES=\[[^\]]+\];/.exec(text);
  if (!hardcoreCodes) throw new Error(`${world.name}: no se encontro HARDCORE_CODES`);

  const teacherConstants = `${hardcoreCodes[0]}const TEACHER_ACCESS_KEY=${world.storageKeyLiteral};const TEACHER_ACCESS_CODES=['${TEACHER_CODE}'];`;
  return `${text.slice(0, hardcoreCodes.index)}${teacherConstants}${text.slice(hardcoreCodes.index + hardcoreCodes[0].length)}`;
}

function patchUnlockHelpers(text, world) {
  let next = text;

  if (!next.includes('function teacherAccessUnlocked()')) {
    next = next.replace(
      'function hardcoreCodeUnlocked(){',
      `${teacherAccessFunction(world.starVar)}\nfunction hardcoreCodeUnlocked(){`,
    );
  }

  const secretFrom = world.levelVar === 'levels'
    ? `function secretsUnlocked(){let s=secretStart();return s>=levels.length||parseInt(levelStars[s-1]||0)>=3||hardcoreCodeUnlocked()}`
    : `function secretsUnlocked(){let s=secretStart();return s>=LEVELS.length||parseInt(stars[s-1]||0)>=3||hardcoreCodeUnlocked()}`;
  const secretTo = world.levelVar === 'levels'
    ? `function secretsUnlocked(){let s=secretStart();return s>=levels.length||parseInt(levelStars[s-1]||0)>=3||hardcoreCodeUnlocked()||teacherAccessUnlocked()}`
    : `function secretsUnlocked(){let s=secretStart();return s>=LEVELS.length||parseInt(stars[s-1]||0)>=3||hardcoreCodeUnlocked()||teacherAccessUnlocked()}`;
  next = replaceOnce(next, secretFrom, secretTo, `${world.name} secretsUnlocked`);

  const visibleFrom = world.levelVar === 'levels'
    ? `function visibleLevelLimit(){return secretsUnlocked()?levels.length-1:secretStart()-1}`
    : `function visibleLevelLimit(){return secretsUnlocked()?LEVELS.length-1:secretStart()-1}`;
  const visibleTo = world.levelVar === 'levels'
    ? `function visibleLevelLimit(){return teacherAccessUnlocked()?levels.length-1:(secretsUnlocked()?levels.length-1:secretStart()-1)}`
    : `function visibleLevelLimit(){return teacherAccessUnlocked()?LEVELS.length-1:(secretsUnlocked()?LEVELS.length-1:secretStart()-1)}`;
  next = replaceOnce(next, visibleFrom, visibleTo, `${world.name} visibleLevelLimit`);

  if (world.levelVar === 'LEVELS') {
    next = replaceOnce(
      next,
      'function highestUnlockedLevel(){let cap=visibleLevelLimit(),n=0;',
      'function highestUnlockedLevel(){if(teacherAccessUnlocked())return visibleLevelLimit();let cap=visibleLevelLimit(),n=0;',
      `${world.name} highestUnlockedLevel`,
    );
  }

  return next;
}

function patchNavigation(text, world) {
  return replaceOnce(text, world.nextGuardFrom, world.nextGuardTo, `${world.name} next guard`);
}

function patchGame(world) {
  const file = path.join(ROOT, world.file);
  let source = fs.readFileSync(file, 'utf8');

  source = patchConstants(source, world);
  source = patchUnlockHelpers(source, world);
  source = replaceFunction(source, 'openHardcoreAccess', openHardcoreAccessFunction());
  source = replaceFunction(source, 'validateHardcoreCode', validateHardcoreCodeFunction(world));
  source = patchNavigation(source, world);

  fs.writeFileSync(file, source.endsWith('\n') ? source : `${source}\n`, 'utf8');
  console.log(`${world.name}: acceso docente aplicado.`);
}

function main() {
  WORLDS.forEach(patchGame);
  console.log(`Codigo docente global: ${TEACHER_CODE}`);
}

main();
