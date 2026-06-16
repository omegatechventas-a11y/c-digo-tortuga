#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Genera la guia docente de Turtle Code Quest desde los archivos JS del proyecto."""

from __future__ import annotations

import json
import re
from html import escape
from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    LongTable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table as RLTable,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
DOCS_DIR = ROOT / "docs"
DOCX_PATH = DOCS_DIR / "guia_docente_turtle_code_quest.docx"
PDF_PATH = DOCS_DIR / "guia_docente_turtle_code_quest.pdf"

TODAY_ES = "10 de junio de 2026"

WORLDS = [
    {
        "name": "Mundo 1",
        "subtitle": "Secuencias, orientación espacial y bucles",
        "file": ROOT / "mundo-1" / "game.js",
        "const": "levels",
        "first": 1,
        "item": "manzanas",
        "code": "NIEVE66",
    },
    {
        "name": "Mundo 2",
        "subtitle": "Depuración, predicción y condicionales",
        "file": ROOT / "mundo-2" / "game.js",
        "const": "LEVELS",
        "first": 67,
        "item": "hongos",
        "code": "SENSOR101",
    },
    {
        "name": "Mundo 3",
        "subtitle": "Procedimientos, patrones y misión final",
        "file": ROOT / "mundo-3" / "game.js",
        "const": "LEVELS",
        "first": 102,
        "item": "manzanas",
        "code": "CIMA136",
    },
]

COMMAND_LABELS = {
    "FORWARD": "FORWARD",
    "BACK": "BACK",
    "LEFT": "TURN LEFT",
    "RIGHT": "TURN RIGHT",
    "UTURN": "U-TURN",
    "REP2": "REPEAT 2",
    "REP3": "REPEAT 3",
    "END": "END REPEAT",
    "IF_CLEAR": "IF CLEAR",
    "IF_APPLE": "IF APPLE/MUSHROOM",
    "ELSE": "ELSE",
    "ENDIF": "END IF",
    "LINE2": "LINE2",
    "LINE3": "LINE3",
    "STEP_RIGHT": "STEP R",
    "STEP_LEFT": "STEP L",
}

TYPE_LABELS = {
    "normal": "Secuencia",
    "loop": "Bucle",
    "tour": "Guía",
    "debug": "Depuración",
    "predict": "Predicción",
    "conditional": "Condicional",
    "mission": "Misión",
    "function": "Procedimientos",
    "boss": "Boss final",
}

REFERENCES = [
    (
        "MEDUCA. Planes y programas de estudio",
        "https://www.meduca.gob.pa/planes-y-programas-de-estudio/",
    ),
    (
        "MEDUCA. Programa de Informática Primaria 2024",
        "https://guias.meduca.gob.pa/sites/default/files/2024-04/PROG-INFORMA%CC%81TICA-PRIMARIA%202024.pdf",
    ),
    (
        "MEDUCA. Programa de Informática Premedia 2024",
        "https://guias.meduca.gob.pa/sites/default/files/2024-04/PROG-INFORMA%CC%81TICA-PREMEDIA%202024.pdf",
    ),
    (
        "MEDUCA. Manual de orientaciones de Informática 2024",
        "https://guias.meduca.gob.pa/sites/default/files/2024-04/MANUAL-ORIENTACIONES%20DE%20INFORM%C3%81TICA-2024.pdf",
    ),
    (
        "Brennan y Resnick. Framework de pensamiento computacional",
        "https://scratched.gse.harvard.edu/ct/files/AERA2012.pdf",
    ),
    (
        "Wing. Computational Thinking",
        "https://dl.acm.org/doi/10.1145/1118178.1118215",
    ),
    (
        "Papert. Mindstorms: Children, Computers, and Powerful Ideas",
        "https://mindstorms.media.mit.edu/",
    ),
]


def extract_json_array(text: str, const_name: str) -> list[dict]:
    marker = re.search(rf"const\s+{re.escape(const_name)}\s*=", text)
    if not marker:
        raise ValueError(f"No se encontró const {const_name}")

    start = text.find("[", marker.start())
    if start < 0:
        raise ValueError(f"No se encontró arreglo para {const_name}")

    depth = 0
    in_string = False
    quote = ""
    escaped = False

    for index in range(start, len(text)):
        char = text[index]

        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                in_string = False
            continue

        if char in ("'", '"'):
            in_string = True
            quote = char
            continue

        if char == "[":
            depth += 1
        elif char == "]":
            depth -= 1
            if depth == 0:
                return json.loads(text[start : index + 1])

    raise ValueError(f"No se pudo cerrar el arreglo {const_name}")


def load_world_levels() -> list[dict]:
    loaded = []
    for world in WORLDS:
        levels = extract_json_array(world["file"].read_text(encoding="utf-8"), world["const"])
        loaded.append({**world, "levels": levels})
    return loaded


def visible_number(world: dict, level: dict, index: int) -> str:
    if "num" in level:
        return str(level["num"])
    return str(world["first"] + index)


def solution_for_level(level: dict) -> str:
    if level.get("type") == "tour":
        return "No requiere código: leer la guía y presionar Next."

    if level.get("type") == "predict":
        program = level.get("prefill") or level.get("solution") or []
        prediction = level.get("prediction") or "sin predicción declarada"
        return f"Predicción esperada: {prediction}. Programa: {format_commands(program)}"

    program = level.get("solution") or []
    if not program:
        return "Sin solución declarada en el HTML."
    return format_commands(program)


def format_commands(commands: list[str]) -> str:
    return " -> ".join(COMMAND_LABELS.get(command, command) for command in commands)


def infer_focus(level: dict) -> str:
    if level.get("type") == "tour":
        return "Orientación"
    commands = level.get("solution") or level.get("prefill") or []
    if any(command in commands for command in ("IF_CLEAR", "IF_APPLE", "ELSE", "ENDIF")):
        return "Condicionales"
    if any(command in commands for command in ("LINE2", "LINE3", "STEP_RIGHT", "STEP_LEFT")):
        return "Procedimientos"
    if any(command in commands for command in ("REP2", "REP3", "END")):
        return "Bucles"
    if level.get("type") == "debug":
        return "Depuración"
    if level.get("type") == "predict":
        return "Predicción"
    return "Secuencias"


def level_type_label(level: dict) -> str:
    base = TYPE_LABELS.get(level.get("type", ""), level.get("type", "Nivel"))
    if level.get("boss"):
        base = "Boss final"
    if level.get("secret"):
        base += " secreto"
    max_blocks = level.get("max")
    if isinstance(max_blocks, (int, float)) and max_blocks > 0:
        base += f" | máx. {int(max_blocks)}"
    return base


def set_font(run, size=None, bold=None, color=None, name="Calibri"):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:ascii"), name)
    run._element.rPr.rFonts.set(qn("w:hAnsi"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_margins(table, top=80, start=120, bottom=80, end=120):
    tbl_pr = table._tbl.tblPr
    margins = tbl_pr.first_child_found_in("w:tblCellMar")
    if margins is None:
        margins = OxmlElement("w:tblCellMar")
        tbl_pr.append(margins)
    for margin_name, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = margins.find(qn(f"w:{margin_name}"))
        if node is None:
            node = OxmlElement(f"w:{margin_name}")
            margins.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table, color="DADCE0", size="4"):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def set_table_layout(table, widths_in_inches):
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    tbl_pr = table._tbl.tblPr

    layout = tbl_pr.first_child_found_in("w:tblLayout")
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")

    width = tbl_pr.first_child_found_in("w:tblW")
    if width is None:
        width = OxmlElement("w:tblW")
        tbl_pr.append(width)
    width.set(qn("w:w"), "9360")
    width.set(qn("w:type"), "dxa")

    for row in table.rows:
        for cell, width_in in zip(row.cells, widths_in_inches):
            cell.width = Inches(width_in)
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.first_child_found_in("w:tcW")
            if tc_w is None:
                tc_w = OxmlElement("w:tcW")
                tc_pr.append(tc_w)
            tc_w.set(qn("w:w"), str(int(width_in * 1440)))
            tc_w.set(qn("w:type"), "dxa")
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    tr_pr.append(header)


def format_table_header(row):
    repeat_table_header(row)
    for cell in row.cells:
        set_cell_shading(cell, "E8EEF5")
        for paragraph in cell.paragraphs:
            paragraph.paragraph_format.space_after = Pt(0)
            for run in paragraph.runs:
                set_font(run, size=8.5, bold=True, color="1F4D78")


def format_table_body(table, code_col=None):
    for row in table.rows[1:]:
        for index, cell in enumerate(row.cells):
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.08
                for run in paragraph.runs:
                    if index == code_col:
                        set_font(run, size=7.6, name="Consolas")
                    else:
                        set_font(run, size=8.2)


def add_heading(doc: Document, text: str, level: int = 1):
    paragraph = doc.add_paragraph(style=f"Heading {level}")
    paragraph.add_run(text)
    return paragraph


def add_body(doc: Document, text: str):
    paragraph = doc.add_paragraph()
    paragraph.add_run(text)
    return paragraph


def add_bullet(doc: Document, text: str):
    paragraph = doc.add_paragraph(style="List Bullet")
    paragraph.add_run(text)
    return paragraph


def add_numbered(doc: Document, text: str):
    paragraph = doc.add_paragraph(style="List Number")
    paragraph.add_run(text)
    return paragraph


def add_callout(doc: Document, title: str, body: str):
    table = doc.add_table(rows=1, cols=1)
    set_table_layout(table, [6.5])
    set_table_borders(table, color="B7C9DD", size="8")
    set_cell_margins(table, top=120, start=160, bottom=120, end=160)
    cell = table.cell(0, 0)
    set_cell_shading(cell, "F4F6F9")
    paragraph = cell.paragraphs[0]
    paragraph.paragraph_format.space_after = Pt(2)
    run = paragraph.add_run(title)
    set_font(run, size=10.5, bold=True, color="1F4D78")
    paragraph.add_run("\n")
    run = paragraph.add_run(body)
    set_font(run, size=10)
    doc.add_paragraph()


def configure_document(doc: Document):
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.right_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)

    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.25

    heading_specs = {
        "Heading 1": (16, "2E74B5", 18, 10),
        "Heading 2": (13, "2E74B5", 14, 7),
        "Heading 3": (12, "1F4D78", 10, 5),
    }
    for style_name, (size, color, before, after) in heading_specs.items():
        style = styles[style_name]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True


def add_cover(doc: Document, loaded_worlds: list[dict]):
    title = doc.add_paragraph()
    title.paragraph_format.space_after = Pt(3)
    title.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = title.add_run("Guía docente de Turtle Code Quest")
    set_font(run, size=24, bold=True, color="0B2545")

    subtitle = doc.add_paragraph()
    subtitle.paragraph_format.space_after = Pt(12)
    run = subtitle.add_run("Clave de respuestas, códigos docentes y orientación pedagógica para primaria y premedia en Panamá")
    set_font(run, size=13, color="1F4D78")

    meta = [
        ("Proyecto", "turtle-code-quest"),
        ("Audiencia", "Docentes de primaria y premedia, incluyendo docentes sin experiencia previa en programación"),
        ("Cobertura", "Mundos 1, 2 y 3; niveles normales, guía inicial y niveles secretos hardcore"),
        ("Fecha de generación", TODAY_ES),
    ]
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Dato"
    table.cell(0, 1).text = "Descripción"
    for label, value in meta:
        cells = table.add_row().cells
        cells[0].text = label
        cells[1].text = value
    set_table_layout(table, [1.65, 4.85])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)

    total_levels = sum(len(world["levels"]) for world in loaded_worlds)
    total_secret = sum(1 for world in loaded_worlds for level in world["levels"] if level.get("secret"))
    add_callout(
        doc,
        "Uso reservado para docentes",
        (
            f"Esta guía contiene respuestas completas para {total_levels} niveles, incluidos {total_secret} niveles secretos. "
            "Debe usarse para preparación, mediación, recuperación de progreso y acompañamiento pedagógico; no se recomienda proyectar la clave completa al estudiantado."
        ),
    )


def add_pedagogy_sections(doc: Document):
    add_heading(doc, "Propósito pedagógico", 1)
    add_body(
        doc,
        (
            "Turtle Code Quest enseña pensamiento computacional mediante programación por bloques. "
            "El juego convierte ideas abstractas en acciones visibles: la tortuga avanza, gira, recoge objetos, evita obstáculos y regresa a una meta. "
            "Esto permite que el docente trabaje razonamiento espacial, secuenciación, depuración, patrones, condicionales y procedimientos sin exigir escritura de código textual."
        ),
    )
    add_body(
        doc,
        (
            "Para Panamá, la guía se alinea con el enfoque de Informática y Tecnologías de la Educación Básica General: aprendizaje activo, resolución de problemas, desarrollo de habilidades, actitudes y competencias digitales. "
            "En primaria se recomienda usar el juego como exploración guiada; en premedia puede emplearse como práctica formal de algoritmos, predicción y eficiencia."
        ),
    )

    add_heading(doc, "Fundamento científico y didáctico", 2)
    for item in [
        "Pensamiento computacional: resolver problemas mediante descomposición, patrones, abstracción, algoritmos y depuración.",
        "Construccionismo: el estudiante aprende mejor cuando construye, prueba y corrige un objeto visible; la tortuga funciona como objeto para pensar.",
        "Carga cognitiva: los bloques reducen barreras de sintaxis y permiten concentrarse en la lógica del problema.",
        "Evaluación formativa: cada ejecución da retroalimentación inmediata; el error se usa como evidencia para conversar, no como castigo.",
        "Aprendizaje gradual: primero secuencias cortas, luego bucles, predicción, condicionales y procedimientos.",
    ]:
        add_bullet(doc, item)

    add_heading(doc, "Cómo usarlo si nunca ha programado", 1)
    for step in [
        "Abra el mundo correspondiente en HTML5 o desde el paquete SCORM en Moodle.",
        "Lea el objetivo del nivel y observe hacia dónde mira la cabeza de la tortuga.",
        "Arrastre bloques al área de programa en el orden indicado por la solución o por la ruta que el grupo proponga.",
        "Presione WHEN RUN y observe el resultado antes de cambiar bloques.",
        "Si falla, pregunte primero: ¿salió del tablero, chocó, giró al lado incorrecto o faltó recoger/depositar algo?",
        "Use la clave docente solo para desbloquear el estancamiento o demostrar una estrategia eficiente.",
    ]:
        add_numbered(doc, step)

    add_heading(doc, "Reglas esenciales del juego", 2)
    rules = [
        ("FORWARD", "Avanza una casilla hacia la cabeza de la tortuga."),
        ("BACK", "Retrocede una casilla sin girar."),
        ("TURN LEFT / TURN RIGHT", "Solo giran; no avanzan."),
        ("REPEAT", "Repite un bloque de instrucciones y ayuda a reconocer patrones."),
        ("IF CLEAR / IF ITEM", "Permiten decidir según el camino o el objeto que está adelante."),
        ("LINE2 / LINE3 / STEP R / STEP L", "Procedimientos de Mundo 3 para comprimir rutas repetidas."),
    ]
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Bloque"
    table.cell(0, 1).text = "Qué significa para explicarlo en clase"
    for label, meaning in rules:
        cells = table.add_row().cells
        cells[0].text = label
        cells[1].text = meaning
    set_table_layout(table, [1.9, 4.6])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)

    add_heading(doc, "Códigos docentes para avanzar sin exigir 3 estrellas", 1)
    add_body(
        doc,
        (
            "Los códigos hardcore abren los niveles secretos de cada mundo sin exigir que el último nivel normal tenga 3 estrellas. "
            "No sustituyen la regla normal de avance nivel por nivel: para avanzar en niveles normales, el programa exige al menos 1 estrella, salvo niveles guía o explicativos."
        ),
    )
    codes = [
        ("Mundo 1", "NIEVE66"),
        ("Mundo 2", "SENSOR101"),
        ("Mundo 3", "CIMA136"),
        ("Código maestro", "HARDCORE2026"),
    ]
    table = doc.add_table(rows=1, cols=3)
    table.cell(0, 0).text = "Uso"
    table.cell(0, 1).text = "Código"
    table.cell(0, 2).text = "Procedimiento"
    for use, code in codes:
        cells = table.add_row().cells
        cells[0].text = use
        cells[1].text = code
        cells[2].text = "Botón Hardcore > escribir el código > Validar."
    set_table_layout(table, [1.4, 1.7, 3.4])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table, code_col=1)

    add_heading(doc, "Secuencia sugerida de clase", 1)
    class_flow = [
        ("Inicio | 5 min", "Explique el objetivo del mundo y modele un nivel sencillo pensando en voz alta."),
        ("Exploración guiada | 10 min", "El grupo predice la ruta antes de ejecutar. Use una cuadrícula dibujada si el grupo es de primaria."),
        ("Trabajo en parejas | 20-25 min", "Una persona programa y otra verifica; cambian roles cada dos niveles."),
        ("Pausa de depuración | 5 min", "El grupo nombra el error y decide una corrección antes de volver a ejecutar."),
        ("Cierre | 5-10 min", "Cada pareja explica una estrategia: secuencia, bucle, condicional o procedimiento."),
    ]
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Momento"
    table.cell(0, 1).text = "Acción docente"
    for moment, action in class_flow:
        cells = table.add_row().cells
        cells[0].text = moment
        cells[1].text = action
    set_table_layout(table, [1.55, 4.95])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)

    add_heading(doc, "Adaptación por etapa", 2)
    adaptations = [
        (
            "Primaria",
            "Use menos niveles por sesión, dibuje la cuadrícula en el tablero, verbalice izquierda/derecha desde la tortuga y permita ensayo con tarjetas de comandos.",
        ),
        (
            "Premedia",
            "Pida justificar la solución, comparar cantidad de bloques, detectar patrones y explicar por qué un condicional o procedimiento mejora el algoritmo.",
        ),
        (
            "Inclusión",
            "Permita parejas heterogéneas, lectura oral del objetivo, pausas de predicción y evidencias no escritas como explicación oral o dibujo de ruta.",
        ),
    ]
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Grupo"
    table.cell(0, 1).text = "Ajuste recomendado"
    for group, adjustment in adaptations:
        cells = table.add_row().cells
        cells[0].text = group
        cells[1].text = adjustment
    set_table_layout(table, [1.25, 5.25])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)

    add_heading(doc, "Evaluación formativa", 1)
    rubric = [
        (
            "Lectura del problema",
            "Identifica inicio, dirección, objetos, obstáculos y meta.",
            "Puede señalar en la pantalla o en una cuadrícula el plan antes de ejecutar.",
        ),
        (
            "Algoritmo",
            "Ordena bloques de manera lógica y ajustada al objetivo.",
            "Su programa completa el nivel o explica qué falta corregir.",
        ),
        (
            "Depuración",
            "Usa el error para cambiar una instrucción específica.",
            "Nombra si el problema fue giro, avance, obstáculo, condición o retorno.",
        ),
        (
            "Eficiencia",
            "Reconoce patrones y reduce bloques cuando corresponde.",
            "Usa REPEAT o procedimientos sin perder claridad.",
        ),
        (
            "Comunicación",
            "Explica la estrategia con vocabulario simple.",
            "Dice por qué eligió esa ruta y no solo qué bloques usó.",
        ),
    ]
    table = doc.add_table(rows=1, cols=3)
    table.cell(0, 0).text = "Criterio"
    table.cell(0, 1).text = "Qué observar"
    table.cell(0, 2).text = "Evidencia sencilla"
    for criterion, observe, evidence in rubric:
        cells = table.add_row().cells
        cells[0].text = criterion
        cells[1].text = observe
        cells[2].text = evidence
    set_table_layout(table, [1.35, 2.55, 2.6])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)

    add_heading(doc, "Errores frecuentes y mediación", 1)
    errors = [
        ("Confundir izquierda y derecha", "Pregunte: ¿izquierda de quién, tuya o de la tortuga? Gire físicamente una tarjeta con flecha."),
        ("Creer que TURN avanza", "Recuerde que TURN solo cambia dirección. Después del giro casi siempre hace falta FORWARD."),
        ("Probar al azar", "Pida predecir tres movimientos antes de ejecutar."),
        ("No cerrar REPEAT o IF", "Revise que todo bloque de apertura tenga su END correspondiente."),
        ("Querer 3 estrellas de inmediato", "Primero valide que llegue al objetivo; luego compare bloques para mejorar eficiencia."),
    ]
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Error del estudiante"
    table.cell(0, 1).text = "Intervención docente"
    for error, intervention in errors:
        cells = table.add_row().cells
        cells[0].text = error
        cells[1].text = intervention
    set_table_layout(table, [2.05, 4.45])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table)


def add_world_overview(doc: Document, loaded_worlds: list[dict]):
    add_heading(doc, "Resumen por mundo", 1)
    table = doc.add_table(rows=1, cols=4)
    table.cell(0, 0).text = "Mundo"
    table.cell(0, 1).text = "Niveles"
    table.cell(0, 2).text = "Aprendizaje central"
    table.cell(0, 3).text = "Código docente"
    for world in loaded_worlds:
        levels = world["levels"]
        secret_count = sum(1 for level in levels if level.get("secret"))
        cells = table.add_row().cells
        cells[0].text = world["name"]
        cells[1].text = f"{len(levels)} ({secret_count} secretos)"
        cells[2].text = world["subtitle"]
        cells[3].text = world["code"]
    set_table_layout(table, [1.0, 1.1, 3.4, 1.0])
    set_table_borders(table)
    set_cell_margins(table)
    format_table_header(table.rows[0])
    format_table_body(table, code_col=3)


def add_answer_key(doc: Document, loaded_worlds: list[dict]):
    doc.add_page_break()
    add_heading(doc, "Clave docente completa", 1)
    add_body(
        doc,
        (
            "Las respuestas siguientes usan los nombres de botones del juego. "
            "El símbolo -> indica el orden en que deben colocarse los bloques. "
            "En niveles de predicción, la respuesta principal es el resultado esperado; el programa indicado suele estar prellenado."
        ),
    )

    for world in loaded_worlds:
        add_heading(doc, f"{world['name']}: {world['subtitle']}", 2)
        table = doc.add_table(rows=1, cols=4)
        table.cell(0, 0).text = "Nivel"
        table.cell(0, 1).text = "Nombre"
        table.cell(0, 2).text = "Tipo"
        table.cell(0, 3).text = "Respuesta / código docente"

        for index, level in enumerate(world["levels"]):
            cells = table.add_row().cells
            number = visible_number(world, level, index)
            if level.get("secret"):
                number = f"{number} (secreto)"
            cells[0].text = number
            cells[1].text = level.get("name", f"Nivel {number}")
            cells[2].text = f"{level_type_label(level)}\n{infer_focus(level)}"
            cells[3].text = solution_for_level(level)

        set_table_layout(table, [0.7, 1.55, 1.25, 3.0])
        set_table_borders(table)
        set_cell_margins(table)
        format_table_header(table.rows[0])
        format_table_body(table, code_col=3)


def add_references(doc: Document):
    doc.add_page_break()
    add_heading(doc, "Fuentes consultadas", 1)
    add_body(
        doc,
        (
            "Estas fuentes sustentan la alineación curricular y el enfoque pedagógico de la guía. "
            f"Consulta realizada el {TODAY_ES}."
        ),
    )
    for label, url in REFERENCES:
        paragraph = doc.add_paragraph()
        paragraph.paragraph_format.space_after = Pt(4)
        run = paragraph.add_run(f"{label}. ")
        set_font(run, size=9.5, bold=True, color="1F4D78")
        run = paragraph.add_run(url)
        set_font(run, size=9.0, color="0B2545")


def pdf_styles():
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "TCQTitle",
            parent=base["Title"],
            fontName="Helvetica-Bold",
            fontSize=22,
            leading=26,
            textColor=colors.HexColor("#0B2545"),
            alignment=TA_LEFT,
            spaceAfter=8,
        ),
        "subtitle": ParagraphStyle(
            "TCQSubtitle",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=11.5,
            leading=15,
            textColor=colors.HexColor("#1F4D78"),
            spaceAfter=14,
        ),
        "h1": ParagraphStyle(
            "TCQH1",
            parent=base["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=15,
            leading=18,
            textColor=colors.HexColor("#2E74B5"),
            spaceBefore=12,
            spaceAfter=6,
        ),
        "h2": ParagraphStyle(
            "TCQH2",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=11.8,
            leading=14,
            textColor=colors.HexColor("#2E74B5"),
            spaceBefore=9,
            spaceAfter=5,
        ),
        "body": ParagraphStyle(
            "TCQBody",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=9.4,
            leading=12.2,
            spaceAfter=5,
        ),
        "small": ParagraphStyle(
            "TCQSmall",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=7.2,
            leading=8.6,
            spaceAfter=0,
        ),
        "header": ParagraphStyle(
            "TCQHeader",
            parent=base["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=7.3,
            leading=8.8,
            textColor=colors.HexColor("#1F4D78"),
            alignment=TA_LEFT,
        ),
        "code": ParagraphStyle(
            "TCQCode",
            parent=base["BodyText"],
            fontName="Courier",
            fontSize=6.2,
            leading=7.4,
            spaceAfter=0,
            splitLongWords=False,
        ),
        "footer": ParagraphStyle(
            "TCQFooter",
            parent=base["BodyText"],
            fontName="Helvetica",
            fontSize=7,
            leading=8,
            textColor=colors.HexColor("#555555"),
            alignment=TA_CENTER,
        ),
    }


def pdf_para(text: str, style: ParagraphStyle):
    html = escape(str(text)).replace("\n", "<br/>")
    return Paragraph(html, style)


def pdf_table(rows, widths, styles, code_cols=()):
    wrapped = []
    for row_index, row in enumerate(rows):
        wrapped_row = []
        for col_index, value in enumerate(row):
            if row_index == 0:
                style = styles["header"]
            elif col_index in code_cols:
                style = styles["code"]
            else:
                style = styles["small"]
            wrapped_row.append(pdf_para(value, style))
        wrapped.append(wrapped_row)

    table = LongTable(wrapped, colWidths=[width * inch for width in widths], repeatRows=1, hAlign="CENTER")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E8EEF5")),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#DADCE0")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    return table


def pdf_callout(text: str, styles):
    table = RLTable([[pdf_para(text, styles["body"])]], colWidths=[7.0 * inch])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F4F6F9")),
                ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#B7C9DD")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return table


def pdf_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(colors.HexColor("#555555"))
    text = f"Turtle Code Quest | Guía docente reservada | Página {doc.page}"
    canvas.drawCentredString(letter[0] / 2, 0.38 * inch, text)
    canvas.restoreState()


def build_pdf(loaded_worlds: list[dict]):
    styles = pdf_styles()
    story = []

    story.append(pdf_para("Guía docente de Turtle Code Quest", styles["title"]))
    story.append(
        pdf_para(
            "Clave de respuestas, códigos docentes y orientación pedagógica para primaria y premedia en Panamá",
            styles["subtitle"],
        )
    )

    meta_rows = [
        ["Dato", "Descripción"],
        ["Proyecto", "turtle-code-quest"],
        [
            "Audiencia",
            "Docentes de primaria y premedia, incluyendo docentes sin experiencia previa en programación",
        ],
        ["Cobertura", "Mundos 1, 2 y 3; niveles normales, guía inicial y niveles secretos hardcore"],
        ["Fecha de generación", TODAY_ES],
    ]
    story.append(pdf_table(meta_rows, [1.45, 5.55], styles))
    story.append(Spacer(1, 8))

    total_levels = sum(len(world["levels"]) for world in loaded_worlds)
    total_secret = sum(1 for world in loaded_worlds for level in world["levels"] if level.get("secret"))
    story.append(
        pdf_callout(
            (
                f"Uso reservado para docentes. Esta guía contiene respuestas completas para {total_levels} niveles, "
                f"incluidos {total_secret} niveles secretos. Debe usarse para preparación, mediación, recuperación de progreso "
                "y acompañamiento pedagógico; no se recomienda proyectar la clave completa al estudiantado."
            ),
            styles,
        )
    )
    story.append(Spacer(1, 8))

    story.append(pdf_para("Propósito pedagógico", styles["h1"]))
    story.append(
        pdf_para(
            (
                "Turtle Code Quest enseña pensamiento computacional mediante programación por bloques. El juego convierte ideas "
                "abstractas en acciones visibles: la tortuga avanza, gira, recoge objetos, evita obstáculos y regresa a una meta. "
                "Esto permite trabajar razonamiento espacial, secuenciación, depuración, patrones, condicionales y procedimientos "
                "sin exigir escritura de código textual."
            ),
            styles["body"],
        )
    )
    story.append(
        pdf_para(
            (
                "Para Panamá, la guía se alinea con el enfoque de Informática y Tecnologías de la Educación Básica General: "
                "aprendizaje activo, resolución de problemas, desarrollo de habilidades, actitudes y competencias digitales. "
                "En primaria se recomienda como exploración guiada; en premedia puede emplearse como práctica formal de algoritmos, "
                "predicción y eficiencia."
            ),
            styles["body"],
        )
    )

    story.append(pdf_para("Fundamento científico y didáctico", styles["h2"]))
    for item in [
        "Pensamiento computacional: descomposición, patrones, abstracción, algoritmos y depuración.",
        "Construccionismo: el estudiante aprende cuando construye, prueba y corrige un objeto visible.",
        "Carga cognitiva: los bloques reducen barreras de sintaxis y permiten concentrarse en la lógica.",
        "Evaluación formativa: la ejecución da retroalimentación inmediata; el error se usa como evidencia.",
        "Aprendizaje gradual: secuencias, bucles, predicción, condicionales y procedimientos.",
    ]:
        story.append(pdf_para(f"- {item}", styles["body"]))

    story.append(pdf_para("Cómo usarlo si nunca ha programado", styles["h1"]))
    for index, step in enumerate(
        [
            "Abra el mundo correspondiente en HTML5 o desde el paquete SCORM en Moodle.",
            "Lea el objetivo del nivel y observe hacia dónde mira la cabeza de la tortuga.",
            "Arrastre bloques al área de programa en el orden indicado por la solución o por la ruta que el grupo proponga.",
            "Presione WHEN RUN y observe el resultado antes de cambiar bloques.",
            "Si falla, pregunte: ¿salió del tablero, chocó, giró al lado incorrecto o faltó recoger/depositar algo?",
            "Use la clave docente solo para desbloquear el estancamiento o demostrar una estrategia eficiente.",
        ],
        start=1,
    ):
        story.append(pdf_para(f"{index}. {step}", styles["body"]))

    block_rows = [
        ["Bloque", "Qué significa para explicarlo en clase"],
        ["FORWARD", "Avanza una casilla hacia la cabeza de la tortuga."],
        ["BACK", "Retrocede una casilla sin girar."],
        ["TURN LEFT / TURN RIGHT", "Solo giran; no avanzan."],
        ["REPEAT", "Repite instrucciones y ayuda a reconocer patrones."],
        ["IF CLEAR / IF APPLE-MUSHROOM", "Decide según el camino o el objeto que está adelante."],
        ["LINE2 / LINE3 / STEP R / STEP L", "Procedimientos de Mundo 3 para comprimir rutas repetidas."],
    ]
    story.append(pdf_para("Reglas esenciales del juego", styles["h2"]))
    story.append(pdf_table(block_rows, [1.9, 5.1], styles, code_cols=(0,)))

    story.append(pdf_para("Códigos docentes para avanzar sin exigir 3 estrellas", styles["h1"]))
    story.append(
        pdf_para(
            (
                "Los códigos hardcore abren los niveles secretos de cada mundo sin exigir que el último nivel normal tenga 3 estrellas. "
                "No sustituyen la regla normal de avance nivel por nivel: para avanzar en niveles normales, el programa exige al menos 1 estrella, "
                "salvo niveles guía o explicativos."
            ),
            styles["body"],
        )
    )
    code_rows = [["Uso", "Código", "Procedimiento"]]
    for use, code in [("Mundo 1", "NIEVE66"), ("Mundo 2", "SENSOR101"), ("Mundo 3", "CIMA136"), ("Código maestro", "HARDCORE2026")]:
        code_rows.append([use, code, "Botón Hardcore > escribir el código > Validar."])
    story.append(pdf_table(code_rows, [1.35, 1.45, 4.2], styles, code_cols=(1,)))

    story.append(pdf_para("Secuencia sugerida de clase", styles["h1"]))
    flow_rows = [["Momento", "Acción docente"]]
    for moment, action in [
        ("Inicio | 5 min", "Explique el objetivo del mundo y modele un nivel sencillo pensando en voz alta."),
        ("Exploración guiada | 10 min", "El grupo predice la ruta antes de ejecutar; en primaria use una cuadrícula dibujada."),
        ("Trabajo en parejas | 20-25 min", "Una persona programa y otra verifica; cambian roles cada dos niveles."),
        ("Pausa de depuración | 5 min", "El grupo nombra el error y decide una corrección antes de volver a ejecutar."),
        ("Cierre | 5-10 min", "Cada pareja explica una estrategia: secuencia, bucle, condicional o procedimiento."),
    ]:
        flow_rows.append([moment, action])
    story.append(pdf_table(flow_rows, [1.5, 5.5], styles))

    story.append(pdf_para("Adaptación por etapa", styles["h2"]))
    adaptation_rows = [["Grupo", "Ajuste recomendado"]]
    for group, adjustment in [
        ("Primaria", "Use menos niveles por sesión, dibuje la cuadrícula, verbalice izquierda/derecha desde la tortuga y permita tarjetas de comandos."),
        ("Premedia", "Pida justificar la solución, comparar cantidad de bloques, detectar patrones y explicar por qué un condicional o procedimiento mejora el algoritmo."),
        ("Inclusión", "Permita parejas heterogéneas, lectura oral del objetivo, pausas de predicción y evidencias como explicación oral o dibujo de ruta."),
    ]:
        adaptation_rows.append([group, adjustment])
    story.append(pdf_table(adaptation_rows, [1.25, 5.75], styles))

    story.append(pdf_para("Evaluación formativa", styles["h1"]))
    rubric_rows = [["Criterio", "Qué observar", "Evidencia sencilla"]]
    for criterion, observe, evidence in [
        ("Lectura del problema", "Identifica inicio, dirección, objetos, obstáculos y meta.", "Señala el plan antes de ejecutar."),
        ("Algoritmo", "Ordena bloques de manera lógica y ajustada al objetivo.", "Completa el nivel o explica qué falta corregir."),
        ("Depuración", "Usa el error para cambiar una instrucción específica.", "Nombra si el problema fue giro, avance, obstáculo, condición o retorno."),
        ("Eficiencia", "Reconoce patrones y reduce bloques cuando corresponde.", "Usa REPEAT o procedimientos sin perder claridad."),
        ("Comunicación", "Explica la estrategia con vocabulario simple.", "Dice por qué eligió esa ruta y no solo qué bloques usó."),
    ]:
        rubric_rows.append([criterion, observe, evidence])
    story.append(pdf_table(rubric_rows, [1.3, 2.75, 2.95], styles))

    story.append(pdf_para("Errores frecuentes y mediación", styles["h1"]))
    error_rows = [["Error del estudiante", "Intervención docente"]]
    for error, intervention in [
        ("Confundir izquierda y derecha", "Pregunte: ¿izquierda de quién, tuya o de la tortuga? Gire físicamente una tarjeta con flecha."),
        ("Creer que TURN avanza", "Recuerde que TURN solo cambia dirección. Después del giro casi siempre hace falta FORWARD."),
        ("Probar al azar", "Pida predecir tres movimientos antes de ejecutar."),
        ("No cerrar REPEAT o IF", "Revise que todo bloque de apertura tenga su END correspondiente."),
        ("Querer 3 estrellas de inmediato", "Primero valide que llegue al objetivo; luego compare bloques para mejorar eficiencia."),
    ]:
        error_rows.append([error, intervention])
    story.append(pdf_table(error_rows, [2.0, 5.0], styles))

    story.append(pdf_para("Resumen por mundo", styles["h1"]))
    overview_rows = [["Mundo", "Niveles", "Aprendizaje central", "Código docente"]]
    for world in loaded_worlds:
        levels = world["levels"]
        secret_count = sum(1 for level in levels if level.get("secret"))
        overview_rows.append([world["name"], f"{len(levels)} ({secret_count} secretos)", world["subtitle"], world["code"]])
    story.append(pdf_table(overview_rows, [0.95, 1.1, 3.55, 1.4], styles, code_cols=(3,)))

    story.append(Spacer(1, 10))
    story.append(pdf_para("Clave docente completa", styles["h1"]))
    story.append(
        pdf_para(
            (
                "Las respuestas usan los nombres de botones del juego. El símbolo -> indica el orden de los bloques. "
                "En niveles de predicción, la respuesta principal es el resultado esperado; el programa indicado suele estar prellenado."
            ),
            styles["body"],
        )
    )

    for world in loaded_worlds:
        story.append(pdf_para(f"{world['name']}: {world['subtitle']}", styles["h2"]))
        answer_rows = [["Nivel", "Nombre", "Tipo", "Respuesta / código docente"]]
        for index, level in enumerate(world["levels"]):
            number = visible_number(world, level, index)
            if level.get("secret"):
                number = f"{number} (secreto)"
            answer_rows.append(
                [
                    number,
                    level.get("name", f"Nivel {number}"),
                    f"{level_type_label(level)}\n{infer_focus(level)}",
                    solution_for_level(level),
                ]
            )
        story.append(pdf_table(answer_rows, [0.72, 1.58, 1.25, 3.45], styles, code_cols=(3,)))
        story.append(Spacer(1, 8))

    story.append(Spacer(1, 10))
    story.append(pdf_para("Fuentes consultadas", styles["h1"]))
    story.append(pdf_para(f"Consulta realizada el {TODAY_ES}.", styles["body"]))
    ref_rows = [["Fuente", "Enlace"]]
    for label, url in REFERENCES:
        ref_rows.append([label, url])
    story.append(pdf_table(ref_rows, [2.3, 4.7], styles))

    pdf_doc = SimpleDocTemplate(
        str(PDF_PATH),
        pagesize=letter,
        rightMargin=0.7 * inch,
        leftMargin=0.7 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
        title="Guía docente de Turtle Code Quest",
        author="Turtle Code Quest",
    )
    pdf_doc.build(story, onFirstPage=pdf_footer, onLaterPages=pdf_footer)
    print(PDF_PATH)


def add_footer(doc: Document):
    for section in doc.sections:
        footer = section.footer.paragraphs[0]
        footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = footer.add_run("Turtle Code Quest | Guía docente reservada")
        set_font(run, size=8.5, color="555555")


def build_document():
    DOCS_DIR.mkdir(exist_ok=True)
    loaded_worlds = load_world_levels()

    doc = Document()
    configure_document(doc)
    add_cover(doc, loaded_worlds)
    add_pedagogy_sections(doc)
    add_world_overview(doc, loaded_worlds)
    add_answer_key(doc, loaded_worlds)
    add_references(doc)
    add_footer(doc)

    # Keep all later sections on the same page geometry.
    for section in doc.sections:
        section.start_type = WD_SECTION_START.NEW_PAGE

    doc.save(DOCX_PATH)
    print(DOCX_PATH)
    build_pdf(loaded_worlds)


if __name__ == "__main__":
    build_document()
