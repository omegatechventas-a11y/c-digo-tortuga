'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const WORLDS = [
  {
    script: path.join(ROOT, 'mundo-1', 'game.js'),
    styles: path.join(ROOT, 'mundo-1', 'styles.css'),
  },
  {
    script: path.join(ROOT, 'mundo-2', 'game.js'),
    styles: path.join(ROOT, 'mundo-2', 'styles.css'),
  },
  {
    script: path.join(ROOT, 'mundo-3', 'game.js'),
    styles: path.join(ROOT, 'mundo-3', 'styles.css'),
  },
];

const ASSETS = {
  inicial: path.join(ROOT, 'assets', 'turtles', 'tortuga-inicial.png'),
  exploradora: path.join(ROOT, 'assets', 'turtles', 'tortuga-exploradora.png'),
  junior: path.join(ROOT, 'assets', 'turtles', 'tortuga-junior.png'),
  programadora: path.join(ROOT, 'assets', 'turtles', 'tortuga-programadora.png'),
};

const TRANSPARENCY_CSS = `

/* ===== Fix transparencia tortugas tienda: PNG reales sin fondo ===== */
.turtle.custom-skin,
.turtle.custom-skin .shape{
  background:transparent !important;
  background-image:none !important;
}
.turtle.custom-skin .shape{
  overflow:visible !important;
  border:0 !important;
  box-shadow:none !important;
}
.turtle.custom-skin .shape>img.moveSprite{
  display:block !important;
  width:100% !important;
  height:100% !important;
  object-fit:contain !important;
  background:transparent !important;
}
.shopImg{
  background:transparent !important;
}
`;

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function dataUri(file) {
  if (!fs.existsSync(file)) throw new Error(`No existe el asset: ${file}`);
  return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
}

function readArrayLiteral(text, marker) {
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`No se encontro ${marker}`);
  const jsonStart = start + marker.length;
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = jsonStart; i < text.length; i += 1) {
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
      if (depth === 0) {
        return {
          before: text.slice(0, jsonStart),
          json: text.slice(jsonStart, i + 1),
          after: text.slice(i + 1),
        };
      }
    }
  }

  throw new Error(`No se pudo leer ${marker}`);
}

function assetKeyForSkin(skin) {
  const text = normalize(`${skin.id} ${skin.name}`);
  if (text.includes('explor')) return 'exploradora';
  if (text.includes('junior')) return 'junior';
  if (text.includes('program')) return 'programadora';
  if (!skin.id || text.includes('inicial') || text.includes('classic')) return 'inicial';
  return null;
}

function updateSkins(script, uris) {
  const parts = readArrayLiteral(script, 'const SKINS=');
  const skins = JSON.parse(parts.json);
  let updated = 0;

  skins.forEach((skin) => {
    const key = assetKeyForSkin(skin);
    if (!key || !uris[key]) return;
    skin.img = uris[key];
    skin.moveImg = uris[key];
    updated += 1;
  });

  return {
    script: `${parts.before}${JSON.stringify(skins)}${parts.after}`,
    updated,
  };
}

function installTransparencyCss(css) {
  if (css.includes('Fix transparencia tortugas tienda: PNG reales sin fondo')) return css;
  return `${css.trimEnd()}${TRANSPARENCY_CSS}\n`;
}

function main() {
  const uris = Object.fromEntries(Object.entries(ASSETS).map(([key, file]) => [key, dataUri(file)]));

  WORLDS.forEach((world) => {
    let script = fs.readFileSync(world.script, 'utf8');
    let css = fs.readFileSync(world.styles, 'utf8');
    const result = updateSkins(script, uris);
    css = installTransparencyCss(css);
    fs.writeFileSync(world.script, result.script, 'utf8');
    fs.writeFileSync(world.styles, css, 'utf8');
    console.log(`${path.relative(ROOT, world.script)}: ${result.updated} skins actualizadas.`);
  });
}

main();
