# Turtle Code Quest - Proyecto educativo de programacion 7°

## Objetivo
Juego educativo HTML5/SCORM para enseñar programacion a estudiantes de 7° mediante secuencias, orientacion espacial, giros, bucles, depuracion, prediccion, condicionales, funciones/procedimientos y misiones integradas.

## Estructura actual
- `mundo-1/`: Mundo 1 con `index.html`, `styles.css`, `game.js` y paquete SCORM.
- `mundo-2/`: Mundo 2 con `index.html`, `styles.css`, `game.js` y paquete SCORM.
- `mundo-2-1/`: Mundo 2.1 alterno con 50 misiones IF, captura/deposito, vidas y boss final.
- `mundo-3/`: Mundo 3 con `index.html`, `styles.css`, `game.js` y paquete SCORM.
- Cada mundo conserva su archivo HTML con el nombre original como lanzador alterno.
- Los ZIP SCORM lanzan `index.html` e incluyen `styles.css`, `game.js` y el HTML original.

## Versiones actuales
- Mundo 1: niveles 1-66 + 3 niveles secretos hardcore.
- Mundo 2: niveles 67-101 + 3 niveles secretos hardcore.
- Mundo 2.1: niveles 201-250, alterno hardcore pedagogico de condicionales con misiones de captura/deposito.
- Mundo 3: niveles 102-136 + 3 niveles secretos hardcore, incluyendo Boss final.

## Reglas pedagogicas importantes
1. FORWARD siempre avanza hacia la cabeza de la tortuga.
2. TURN LEFT y TURN RIGHT solo giran, no avanzan.
3. BACK retrocede una casilla.
4. Las rutas alternas validas deben recibir 3 estrellas si cumplen el objetivo y respetan el limite de bloques.
5. No se debe permitir avanzar con 0 estrellas, excepto niveles explicativos.
6. Nivel 36 es explicativo de bucles.
7. Mundo 2 debe tener intro explicativa porque el estudiante viene del nivel 66.
8. Desde nivel 87 se introducen condicionales.
9. La guia y la intro deben ser responsive, sobrias y sin emojis excesivos.
10. La tortuga debe verse en el tablero y la cara debe representar el frente real del movimiento.
11. Los niveles secretos se desbloquean al terminar cada mundo con 3 estrellas en el ultimo nivel normal o al ingresar un codigo hardcore docente.
12. El Boss final debe integrar funciones/procedimientos, condicionales, secuencias y retorno a meta sin perder el objetivo educativo.

## Codigos hardcore docentes
- Mundo 1: `NIEVE66`
- Mundo 2: `SENSOR101`
- Mundo 2.1: `IFMISION250`
- Mundo 3: `CIMA136`
- Codigo maestro para cualquier mundo: `HARDCORE2026`

## Codigo docente de navegacion libre
- Cualquier mundo: `DOCENTE2026`
- Permite al docente usar Previous y Next para navegar todos los niveles del mundo sin depender de estrellas/copas.
- Tambien deja visibles los niveles secretos para revision docente.

## Reglas visuales
- En tienda se conserva la imagen bonita frontal/lateral de cada tortuga.
- En movimiento se usa la imagen vista superior/top-down.
- Tortuga inicial: gratuita.
- Exploradora: 50 estrellas.
- Junior: 100 estrellas.
- Programadora: 180 estrellas.
- No romper el diseño infantil.
- Mantener botones de accion en ingles.

## Mejoras integradas
- HTML, CSS y JavaScript separados por mundo.
- `index.html` como entrada estable para SCORM/Moodle.
- Paquetes SCORM actualizados para incluir `styles.css` y `game.js`.
- Pistas docentes menos directas: la solucion completa queda en un desplegable.
- Mejoras basicas de accesibilidad: `aria-live`, dialogo modal, etiquetas en botones y foco visible.
- Prueba automatica de soluciones para todos los niveles.
- Verificacion de reglas de niveles secretos y codigos hardcore.

## Herramientas de mantenimiento
- Ejecutar `tools/split-world-assets.js` si se recibe una nueva version monolitica y se necesita separar HTML/CSS/JS otra vez.
- Ejecutar `tools/package-scorm.ps1` para regenerar los ZIP SCORM de Moodle despues de editar cualquier mundo.
- Ejecutar `tools/apply-secret-levels.js` para regenerar los niveles secretos en `game.js`.
- Ejecutar `tools/improve-world1-progression.js` para regenerar la progresion graduada del Mundo 1.
- Ejecutar `tools/apply-secret-unlock-rules.js` para verificar que los secretos y codigos hardcore siguen integrados.
- Ejecutar `tests/run-verify-level-solutions.ps1` para comprobar que todos los niveles tienen solucion valida.

## Tareas futuras sugeridas
- Crear un generador de niveles.
- Crear pruebas visuales para abrir cada mundo y detectar errores de carga.
- Externalizar imagenes grandes a archivos de assets si Moodle lo permite en todos los cursos.
- Crear un archivo JSON de configuracion para niveles, skins y reglas.
