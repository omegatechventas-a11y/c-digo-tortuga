'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const WORLDS = [
  {
    name: 'Mundo 1',
    dir: 'mundo-1',
    html: 'turtle_code_quest_v13_3_frente_corregido_html5.html',
    title: 'Turtle Code Quest Mundo 1',
  },
  {
    name: 'Mundo 2',
    dir: 'mundo-2',
    html: 'turtle_code_quest_67_101_v8_15_frente_corregido_html5.html',
    title: 'Turtle Code Quest Mundo 2',
  },
  {
    name: 'Mundo 3',
    dir: 'mundo-3',
    html: 'turtle_code_quest_102_136_v5_11_frente_corregido_html5.html',
    title: 'Turtle Code Quest Mundo 3',
  },
];

const BUTTON_LABELS = {
  run: 'Ejecutar programa',
  continueBtn: 'Continuar desde el nivel guardado',
  hardcoreBtn: 'Abrir modo hardcore docente',
  worldGuideBtn: 'Abrir guia del mundo',
  shopBtn: 'Abrir tienda',
  soundBtn: 'Activar o desactivar sonido',
  fullBtn: 'Alternar pantalla completa',
  pause: 'Pausar y ver ayuda',
  prev: 'Nivel anterior',
  next: 'Siguiente nivel',
  reset: 'Reiniciar nivel',
  showSol: 'Ver pista docente',
};

const EXTRA_CSS = `

/* ===== Mejoras de accesibilidad y estabilidad visual ===== */
button:focus-visible,
.tool:focus-visible,
.small:focus-visible,
.topbtn:focus-visible,
.run:focus-visible{
  outline:3px solid #fff;
  outline-offset:3px;
}
.status{
  min-height:2.1em;
}
@media (prefers-reduced-motion: reduce){
  *,
  *::before,
  *::after{
    animation-duration:.01ms !important;
    animation-iteration-count:1 !important;
    scroll-behavior:auto !important;
    transition-duration:.01ms !important;
  }
}
`;

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function write(file, text) {
  fs.writeFileSync(file, text, 'utf8');
}

function extractTag(html, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = re.exec(html);
  if (!match) return null;
  return { full: match[0], inner: match[1] };
}

function ensureFinalNewline(text) {
  return text.endsWith('\n') ? text : `${text}\n`;
}

function improveCss(css) {
  if (css.includes('Mejoras de accesibilidad y estabilidad visual')) {
    return ensureFinalNewline(css.trim());
  }
  return ensureFinalNewline(`${css.trim()}${EXTRA_CSS}`);
}

function addButtonAttributes(attrs, id) {
  let nextAttrs = attrs;

  if (!/\btype\s*=/.test(nextAttrs)) {
    nextAttrs = ` type="button"${nextAttrs}`;
  }

  const label = BUTTON_LABELS[id];
  if (label && !/\baria-label\s*=/.test(nextAttrs)) {
    nextAttrs = `${nextAttrs} aria-label="${label}"`;
  }

  return nextAttrs;
}

function improveHtml(html, world) {
  let next = html;

  next = next.replace(/<style\b[^>]*>[\s\S]*?<\/style>/i, '<link rel="stylesheet" href="styles.css">');
  next = next.replace(/<script\b[^>]*>[\s\S]*?<\/script>/i, '<script src="game.js"></script>');

  next = next.replace(
    /<div class="app"(?![^>]*\brole=)([^>]*)>/,
    `<div class="app" role="application" aria-label="${world.title}"$1>`,
  );
  next = next.replace(
    /<div class="status" id="status"(?![^>]*\baria-live=)([^>]*)><\/div>/,
    '<div class="status" id="status" aria-live="polite"$1></div>',
  );
  next = next.replace(
    /<div class="modal" id="modal"(?![^>]*\brole=)([^>]*)>/,
    '<div class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"$1>',
  );

  next = next.replace(/<button\b([^>]*)>/g, (match, attrs) => {
    const idMatch = /\bid="([^"]+)"/.exec(attrs);
    const newAttrs = addButtonAttributes(attrs, idMatch ? idMatch[1] : null);
    return `<button${newAttrs}>`;
  });

  next = next.replace(
    /<button([^>]*)onclick="closeModal\(\)"([^>]*)>/g,
    (match, before, after) => {
      let attrs = `${before}onclick="closeModal()"${after}`;
      if (!/\baria-label\s*=/.test(attrs)) attrs = `${attrs} aria-label="Cerrar mensaje"`;
      if (!/\btype\s*=/.test(attrs)) attrs = ` type="button"${attrs}`;
      return `<button${attrs}>`;
    },
  );

  return ensureFinalNewline(next.trim());
}

function improveTeacherHints(js, world) {
  let next = js;

  if (world.dir === 'mundo-1' && !next.includes('function teacherHintHtml')) {
    const helper = "function teacherHintHtml(L,solution){let objective=L.need?('recoger '+L.need+' objetivo(s)'):'completar el reto';return '<p><b>Pista 1:</b> Antes de ejecutar, marca mentalmente la ruta para '+objective+'.</p><p><b>Pista 2:</b> FORWARD siempre sigue la cabeza de la tortuga; revisa cada giro antes de avanzar.</p><details><summary>Ver solucion docente</summary><div class=\"qualityTag\" style=\"margin-top:8px\">'+solution+'</div></details><br><b>3 estrellas:</b> completa el objetivo respetando el limite de bloques del nivel.'}";
    const oldHandler = "showSol.onclick=()=>{let L=levels[level],sol=L.solution&&L.solution.length?L.solution.map(x=>label[x]).join(' → '):'Completa el tour y presiona Next.';msg('Teacher Hint',sol+'<br><br><b>3 estrellas:</b> completa el objetivo respetando el límite de bloques del nivel.')};";
    const newHandler = "showSol.onclick=()=>{sClick();let L=levels[level],sol=L.solution&&L.solution.length?L.solution.map(x=>label[x]).join(' → '):'Completa el tour y presiona Next.';msg('Pista docente',teacherHintHtml(L,sol))};";
    if (!next.includes(oldHandler)) throw new Error('Mundo 1: no se encontro el manejador de Hint para mejorar.');
    next = next.replace(oldHandler, `${helper}\n${newHandler}`);
  }

  if (world.dir === 'mundo-2' && !next.includes('function teacherHintHtml')) {
    const helper = "function teacherHintHtml(L,solution){let topic=L.allowed==='conditional'?'observa los sensores IF antes de mover la tortuga':'lee la prediccion y simula el programa paso a paso';return '<p><b>Pista 1:</b> '+topic+'.</p><p><b>Pista 2:</b> En este mundo importa explicar por que una condicion se cumple o no antes de avanzar.</p><details><summary>Ver solucion docente</summary><div class=\"qualityTag\" style=\"margin-top:8px\">'+solution+'</div></details><br>La solucion optima da 3 estrellas.'}";
    const oldHandler = "showSol.onclick=()=>msg('Teacher Hint',(LEVELS[level].solution||[]).map(c=>labels[c]||c).join(' → ')+'<br><br>La solución óptima da 3 estrellas.');";
    const newHandler = "showSol.onclick=()=>{sClick();let L=LEVELS[level],sol=(L.solution||[]).map(c=>labels[c]||c).join(' → ');msg('Pista docente',teacherHintHtml(L,sol))};";
    if (!next.includes(oldHandler)) throw new Error('Mundo 2: no se encontro el manejador de Hint para mejorar.');
    next = next.replace(oldHandler, `${helper}\n${newHandler}`);
  }

  return next;
}

function splitWorld(world) {
  const dir = path.join(ROOT, world.dir);
  const htmlPath = path.join(dir, world.html);
  const cssPath = path.join(dir, 'styles.css');
  const jsPath = path.join(dir, 'game.js');
  const indexPath = path.join(dir, 'index.html');

  const html = read(htmlPath);
  const style = extractTag(html, 'style');
  const script = extractTag(html, 'script');

  if (!style || !script) {
    throw new Error(`${world.name}: el HTML no tiene bloques <style> y <script> para separar.`);
  }

  const css = improveCss(style.inner);
  const js = ensureFinalNewline(improveTeacherHints(script.inner.trim(), world));
  const splitHtml = improveHtml(html, world);

  write(cssPath, css);
  write(jsPath, js);
  write(htmlPath, splitHtml);
  write(indexPath, splitHtml);

  console.log(`${world.name}: HTML, CSS y JS separados.`);
}

function main() {
  WORLDS.forEach(splitWorld);
}

main();
