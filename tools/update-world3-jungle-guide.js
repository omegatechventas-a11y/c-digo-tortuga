'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORLD_DIR = path.join(ROOT, 'mundo-3');
const HTML_FILES = [
  path.join(WORLD_DIR, 'index.html'),
  path.join(WORLD_DIR, 'turtle_code_quest_102_136_v5_11_frente_corregido_html5.html'),
];
const CSS_FILE = path.join(WORLD_DIR, 'styles.css');
const JS_FILE = path.join(WORLD_DIR, 'game.js');

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error(`No existe: ${path.relative(ROOT, file)}`);
  return fs.readFileSync(file, 'utf8');
}

function assertIncludes(text, needle, label) {
  if (!text.includes(needle)) throw new Error(`Falta ${label}: ${needle}`);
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
      if (depth === 0) return JSON.parse(text.slice(start, i + 1));
    }
  }

  throw new Error(`No se pudo leer ${constName}`);
}

function verifyLaunchers() {
  HTML_FILES.forEach((file) => {
    const html = readRequired(file);
    assertIncludes(html, 'href="styles.css"', `${path.basename(file)} enlace CSS`);
    assertIncludes(html, 'src="game.js"', `${path.basename(file)} enlace JS`);
    assertIncludes(html, 'id="worldGuideBtn"', `${path.basename(file)} boton Guia Mundo 3`);
  });
}

function verifyStyles() {
  const css = readRequired(CSS_FILE);
  [
    'Mundo 3 final: playfield jungle arcade amplio sin rotulos',
    'Mundo 3 pedagogia: procedimientos claros',
    'Mundo 3 mision: captura y deposito',
    '.world3Intro',
  ].forEach((needle) => assertIncludes(css, needle, 'estilos Mundo 3'));
}

function verifyScript() {
  const script = readRequired(JS_FILE);
  [
    'window.world3PatternHint',
    'function showWorld3Guide',
    'world3IsGuideLevel',
    'Procedimiento requerido',
    'captura y deposito',
    "showSol.onclick=()=>{sClick();msg('Pista de patron'",
  ].forEach((needle) => assertIncludes(script, needle, 'logica Mundo 3'));

  const levels = extractArray(script, 'LEVELS');
  if (!levels[0] || levels[0].intro !== 'world3-procedures') {
    throw new Error('El primer nivel del Mundo 3 debe ser la guia de procedimientos.');
  }

  const upgraded = levels.filter((level) => level.depositMission || level.patternGoal);
  if (upgraded.length < 20) {
    throw new Error(`Se esperaban niveles de Mundo 3 actualizados; solo se detectaron ${upgraded.length}.`);
  }
}

function main() {
  verifyLaunchers();
  verifyStyles();
  verifyScript();
  console.log('Mundo 3 verificado: guia inicial, procedimientos y mision captura/deposito estan integrados.');
}

main();
