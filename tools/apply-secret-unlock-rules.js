'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const WORLDS = [
  {
    name: 'Mundo 1',
    dir: 'mundo-1',
    html: 'turtle_code_quest_v13_3_frente_corregido_html5.html',
    code: 'NIEVE66',
  },
  {
    name: 'Mundo 2',
    dir: 'mundo-2',
    html: 'turtle_code_quest_67_101_v8_15_frente_corregido_html5.html',
    code: 'SENSOR101',
  },
  {
    name: 'Mundo 2.1',
    dir: 'mundo-2-1',
    html: 'turtle_code_quest_2_1_if_misiones_html5.html',
    code: 'IFMISION250',
  },
  {
    name: 'Mundo 3',
    dir: 'mundo-3',
    html: 'turtle_code_quest_102_136_v5_11_frente_corregido_html5.html',
    code: 'CIMA136',
  },
];

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error(`No existe el archivo requerido: ${path.relative(ROOT, file)}`);
  return fs.readFileSync(file, 'utf8');
}

function assertIncludes(text, value, label) {
  if (!text.includes(value)) throw new Error(`Falta ${label}: ${value}`);
}

function verifyHtml(world, file) {
  const html = readRequired(file);
  assertIncludes(html, 'id="hardcoreBtn"', `${world.name} boton Hardcore`);
  assertIncludes(html, 'id="continueBtn"', `${world.name} boton Continuar`);
  assertIncludes(html, 'id="badge"', `${world.name} indicador de nivel`);
}

function verifyScript(world) {
  const script = readRequired(path.join(ROOT, world.dir, 'game.js'));
  const required = [
    ['function secretStart()', 'inicio de niveles secretos'],
    ['function visibleLevelLimit()', 'limite visible de niveles'],
    ['function hardcoreCodeUnlocked()', 'codigo hardcore guardado'],
    ['function teacherAccessUnlocked()', 'codigo docente de navegacion guardado'],
    ['function openHardcoreAccess()', 'modal de codigo hardcore'],
    ['function validateHardcoreCode()', 'validacion de codigo hardcore'],
    [world.code, `codigo docente ${world.code}`],
    ['HARDCORE2026', 'codigo maestro docente'],
    ['DOCENTE2026', 'codigo docente de navegacion libre'],
    ['TEACHER_ACCESS_KEY', 'clave local de navegacion docente'],
  ];

  required.forEach(([needle, label]) => assertIncludes(script, needle, `${world.name} ${label}`));
}

function main() {
  WORLDS.forEach((world) => {
    const worldDir = path.join(ROOT, world.dir);
    verifyHtml(world, path.join(worldDir, world.html));
    verifyHtml(world, path.join(worldDir, 'index.html'));
    verifyScript(world);
    console.log(`${world.name}: reglas de secretos verificadas.`);
  });
}

main();
