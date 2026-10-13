from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from pathlib import Path
from datetime import date

OUT = Path(r"C:\Users\USUARIO\Documents\Codex\2026-08-18\vamo\outputs\Informe_Ejecutivo_RODOx_Agosto_2026.docx")
OUT.parent.mkdir(parents=True, exist_ok=True)

NAVY = "10233F"
BLUE = "2E61F2"
CYAN = "1AB8E5"
GREEN = "1D8A5B"
AMBER = "B7791F"
RED = "B94343"
INK = "192536"
MUTED = "627187"
PALE = "F3F6FA"
PALE_BLUE = "EAF0FF"
PALE_GREEN = "E9F6EF"
PALE_AMBER = "FFF6DF"
WHITE = "FFFFFF"
BORDER = "D9E1EA"

doc = Document()
sec = doc.sections[0]
sec.page_width = Inches(8.5)
sec.page_height = Inches(11)
sec.top_margin = Inches(0.82)
sec.bottom_margin = Inches(0.78)
sec.left_margin = Inches(0.86)
sec.right_margin = Inches(0.86)
sec.header_distance = Inches(0.35)
sec.footer_distance = Inches(0.35)

def set_font(run, size=None, bold=None, color=INK, italic=None, name="Aptos"):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    if size is not None: run.font.size = Pt(size)
    if bold is not None: run.bold = bold
    if italic is not None: run.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Aptos"
normal.font.size = Pt(10.2)
normal.font.color.rgb = RGBColor.from_string(INK)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.12

for name, size, color, before, after in [
    ("Title", 25, NAVY, 0, 6),
    ("Subtitle", 12.5, MUTED, 0, 16),
    ("Heading 1", 17, NAVY, 16, 7),
    ("Heading 2", 12.5, BLUE, 11, 4),
    ("Heading 3", 10.5, INK, 8, 3),
]:
    st = styles[name]
    st.font.name = "Aptos Display" if name in ("Title", "Heading 1") else "Aptos"
    st.font.size = Pt(size)
    st.font.bold = name != "Subtitle"
    st.font.color.rgb = RGBColor.from_string(color)
    st.paragraph_format.space_before = Pt(before)
    st.paragraph_format.space_after = Pt(after)
    st.paragraph_format.keep_with_next = True

if "Kicker" not in styles:
    kicker = styles.add_style("Kicker", WD_STYLE_TYPE.PARAGRAPH)
else: kicker = styles["Kicker"]
kicker.font.name = "Aptos"
kicker.font.size = Pt(8.5)
kicker.font.bold = True
kicker.font.color.rgb = RGBColor.from_string(CYAN)
kicker.paragraph_format.space_after = Pt(7)

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcPr.append(shd)
    shd.set(qn("w:fill"), fill)

def set_cell_margins(cell, top=120, start=120, bottom=120, end=120):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = tcPr.first_child_found_in("w:tcMar")
    if tcMar is None:
        tcMar = OxmlElement("w:tcMar")
        tcPr.append(tcMar)
    for tag, value in (("top",top),("start",start),("bottom",bottom),("end",end)):
        node = tcMar.find(qn(f"w:{tag}"))
        if node is None:
            node = OxmlElement(f"w:{tag}")
            tcMar.append(node)
        node.set(qn("w:w"), str(value)); node.set(qn("w:type"), "dxa")

def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)

def set_table_widths(table, widths):
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    total = sum(widths)
    tblPr = table._tbl.tblPr
    tblW = tblPr.find(qn("w:tblW"))
    if tblW is None:
        tblW = OxmlElement("w:tblW"); tblPr.append(tblW)
    tblW.set(qn("w:w"), str(int(total * 1440))); tblW.set(qn("w:type"), "dxa")
    tblInd = tblPr.find(qn("w:tblInd"))
    if tblInd is None:
        tblInd = OxmlElement("w:tblInd"); tblPr.append(tblInd)
    tblInd.set(qn("w:w"), "0"); tblInd.set(qn("w:type"), "dxa")
    grid = table._tbl.tblGrid
    for child in list(grid): grid.remove(child)
    for width in widths:
        col = OxmlElement("w:gridCol"); col.set(qn("w:w"), str(int(width*1440))); grid.append(col)
    for row in table.rows:
        for i, cell in enumerate(row.cells):
            cell.width = Inches(widths[i])
            tcW = cell._tc.get_or_add_tcPr().find(qn("w:tcW"))
            if tcW is None:
                tcW = OxmlElement("w:tcW"); cell._tc.get_or_add_tcPr().append(tcW)
            tcW.set(qn("w:w"), str(int(widths[i]*1440))); tcW.set(qn("w:type"), "dxa")
            set_cell_margins(cell)

def add_table(headers, rows, widths, status_col=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    set_table_widths(table, widths)
    hdr = table.rows[0]
    set_repeat_table_header(hdr)
    for i, h in enumerate(headers):
        shade(hdr.cells[i], NAVY)
        p = hdr.cells[i].paragraphs[0]; p.paragraph_format.space_after = Pt(0)
        r = p.add_run(h); set_font(r, 8.5, True, WHITE)
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            cells[i].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            p = cells[i].paragraphs[0]; p.paragraph_format.space_after = Pt(0); p.paragraph_format.line_spacing = 1.05
            r = p.add_run(str(value)); set_font(r, 8.3, i == 0)
            if status_col is not None and i == status_col:
                val = str(value).lower()
                fill = PALE_GREEN if "complet" in val or "disponible" in val or "aprob" in val else PALE_AMBER if "parcial" in val or "pendiente" in val or "local" in val else "FCECEC"
                shade(cells[i], fill)
        set_table_widths(table, widths)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table

def add_bullet(text, level=0):
    p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text); set_font(r, 9.8)
    return p

def add_number(text):
    p = doc.add_paragraph(style="List Number")
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(text); set_font(r, 9.8)
    return p

def add_callout(label, text, fill=PALE_BLUE, accent=BLUE):
    t = doc.add_table(rows=1, cols=1); t.style = "Table Grid"; set_table_widths(t, [6.78])
    set_repeat_table_header(t.rows[0])
    c = t.cell(0,0); shade(c, fill); set_cell_margins(c, 190, 210, 190, 210)
    p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(0)
    a = p.add_run(label.upper()+"  "); set_font(a, 8.5, True, accent)
    b = p.add_run(text); set_font(b, 10.2, True, INK)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)

def add_page_break(): doc.add_page_break()

# Running header/footer
header = sec.header
hp = header.paragraphs[0]
hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
hr = hp.add_run("RODOx  |  Informe ejecutivo de situación")
set_font(hr, 8, True, MUTED)
footer = sec.footer
fp = footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
fr = fp.add_run("Documento interno de gestión  •  Agosto 2026")
set_font(fr, 8, False, MUTED)

# Cover / memo masthead
p = doc.add_paragraph(style="Kicker"); p.add_run("INFORME EJECUTIVO")
p = doc.add_paragraph(style="Title"); p.add_run("RODOx — Situación actual y ruta a producción")
p = doc.add_paragraph(style="Subtitle"); p.add_run("Evaluación funcional, tecnológica y de preparación operativa de la plataforma")

meta = [
    ("Proyecto", "RODOx — plataforma de aprendizaje tecnológico"),
    ("Corte", "23 de agosto de 2026"),
    ("Entorno evaluado", "Desarrollo local"),
    ("Estado", "MVP funcional avanzado / preproducción"),
    ("Siguiente hito", "Fase 8F — observabilidad, pruebas y despliegue"),
]
for label, value in meta:
    p = doc.add_paragraph(); p.paragraph_format.space_after = Pt(2)
    r = p.add_run(f"{label}: "); set_font(r, 9.5, True, NAVY)
    r = p.add_run(value); set_font(r, 9.5, False, INK)

doc.add_paragraph().paragraph_format.space_after = Pt(7)
add_callout("Conclusión ejecutiva", "RODOx ya no es solo una landing: es un MVP integral que cubre captación, catálogo, autenticación, aprendizaje, creación de cursos, moderación, cohortes y una base segura de pagos. El producto funciona y compila localmente; todavía no está listo para operar comercialmente en producción.")

doc.add_heading("Indicadores de situación", level=1)
add_table(["Indicador", "Resultado", "Lectura ejecutiva"], [
    ("Cobertura funcional del MVP", "Alta (~80%)", "Los flujos centrales ya existen de extremo a extremo."),
    ("Preparación para producción", "Media-baja (~45%)", "Faltan despliegue, observabilidad, QA automatizada y operación real."),
    ("Rutas compiladas", "20", "Landing, producto, roles, pagos y webhook."),
    ("Migraciones de base de datos", "11", "Esquema versionado con seguridad RLS y funciones transaccionales."),
    ("Validación técnica actual", "Aprobada", "TypeScript y build de producción completados el 23/08/2026."),
], [1.75, 1.35, 3.68])

add_page_break()
doc.add_heading("1. Situación actual", level=1)
add_callout("Semáforo general", "AMARILLO — base de producto sólida y demostrable en local; salida pública condicionada a cerrar controles de producción.", PALE_AMBER, AMBER)

doc.add_heading("Qué existe hoy", level=2)
add_table(["Área", "Capacidad implementada", "Estado"], [
    ("Sitio público", "Landing profesional, propuesta de valor, secciones comerciales y formulario de interesados.", "Completo"),
    ("Catálogo", "Búsqueda, filtros, tarjetas y detalle dinámico de cursos.", "Completo"),
    ("Identidad", "Registro, inicio y cierre de sesión con Supabase Auth y rutas protegidas.", "Completo local"),
    ("Aula", "Cursos inscritos, reproducción de lecciones, navegación y progreso.", "Completo MVP"),
    ("Calendario", "Agenda de cohortes y fechas del estudiante.", "Completo MVP"),
    ("Studio", "Creación de cursos, editor por etapas, módulos, lecciones y ordenamiento.", "Completo MVP"),
    ("Recursos", "Archivos privados asociados a lecciones con políticas de acceso.", "Completo local"),
    ("Cohortes", "Capacidad, estados, reservas y matrícula transaccional.", "Completo MVP"),
    ("Administración", "Métricas, usuarios, revisión y aprobación/rechazo de cursos.", "Completo MVP"),
    ("Pagos", "Checkout, reservas, registros de pago y webhook seguro preparados.", "Parcial / desactivado"),
], [1.25, 4.45, 1.08], status_col=2)

doc.add_heading("Experiencia y diseño", level=2)
add_bullet("Sistema visual oscuro consistente con tipografía Inter, jerarquía reducida y componentes de navegación compartidos.")
add_bullet("Separación clara entre los espacios Aprender, Crear y Gestionar.")
add_bullet("Navegación lateral en escritorio y panel desplegable en móvil.")
add_bullet("Studio reorganizado: listado, creación y edición de cursos son flujos independientes.")
add_bullet("Editor estructurado en Información, Contenido y recursos, Cohortes y Publicación.")

add_page_break()
doc.add_heading("2. Arquitectura y tecnologías utilizadas", level=1)
add_table(["Capa", "Tecnología", "Uso en RODOx"], [
    ("Frontend y servidor web", "Next.js 16.3.1 — App Router", "Rutas públicas y protegidas, Server Components, Server Actions y webhook."),
    ("Interfaz", "React 19.2.8", "Componentes reutilizables, navegación y formularios interactivos."),
    ("Lenguaje", "TypeScript 6.0.2", "Tipado estricto y validación de compilación."),
    ("Estilos", "Tailwind CSS 4 + CSS global", "Tokens, layouts responsive y sistema visual propio."),
    ("Tipografía", "Inter Variable", "Jerarquía tipográfica uniforme y legibilidad."),
    ("Iconografía", "Lucide React", "Iconos consistentes en navegación, estados y acciones."),
    ("Backend administrado", "Supabase", "Auth, PostgreSQL, Storage, cliente SSR y políticas de acceso."),
    ("Base de datos", "PostgreSQL", "Cursos, módulos, lecciones, progreso, cohortes, pagos y moderación."),
    ("Seguridad de datos", "Row Level Security (RLS)", "Aislamiento por usuario, instructor, estudiante y administrador."),
    ("Validación", "Zod 4", "Validación estructurada de entradas."),
    ("Pagos", "Stripe 22.5", "Checkout y procesamiento por webhook preparados, aún sin llaves reales."),
    ("Infraestructura local", "Docker Desktop + Supabase CLI", "Ejecución del stack de Supabase en puertos locales dedicados."),
    ("Calidad", "ESLint + TypeScript + Next build", "Controles estáticos y compilación de producción."),
], [1.42, 2.05, 3.31])

doc.add_heading("Modelo de datos principal", level=2)
add_bullet("Captación: interest_leads.")
add_bullet("Identidad y aprendizaje: profiles, courses, modules, lessons, enrollments y lesson_progress.")
add_bullet("Gobierno editorial: moderation_events y funciones de moderación.")
add_bullet("Operación por cohortes: cohorts, cohort_memberships y reservas transaccionales.")
add_bullet("Contenido privado: course_assets y bucket privado en Supabase Storage.")
add_bullet("Facturación: payment_records y checkout_reservations.")

add_page_break()
doc.add_heading("3. Qué falta para una salida profesional", level=1)
doc.add_heading("Prioridad 0 — indispensable antes de publicar", level=2)
add_table(["Pendiente", "Resultado requerido", "Riesgo si se omite"], [
    ("Infraestructura productiva", "Crear Supabase Cloud y proyecto Vercel; configurar dominios y ambientes.", "La plataforma seguirá limitada al equipo local."),
    ("Stripe real", "Llaves productivas, productos/precios, endpoint público, firma de webhook y pruebas de reembolso.", "Pagos incompletos o inconsistentes."),
    ("Pruebas automatizadas", "Unitarias, integración y E2E para acceso, matrícula, progreso, publicación y pagos.", "Regresiones no detectadas."),
    ("Observabilidad", "Errores, logs, métricas, alertas y trazabilidad de checkout/webhook.", "Incidentes invisibles y soporte reactivo."),
    ("Seguridad y datos", "Auditoría RLS, gestión de secretos, backups, recuperación y límites de carga.", "Exposición o pérdida de información."),
    ("QA multidispositivo", "Chrome, Edge, Safari, móvil real y revisión completa de accesibilidad WCAG.", "Experiencia inconsistente o excluyente."),
    ("Operación legal", "Términos, privacidad, cookies, política de reembolso y tratamiento de datos.", "Riesgo comercial y regulatorio."),
], [1.45, 3.55, 1.78])

doc.add_heading("Prioridad 1 — consolidación del producto", level=2)
add_bullet("Onboarding de perfiles y definición explícita de rol: estudiante, instructor y administrador.")
add_bullet("Recuperación de contraseña, verificación de correo y plantillas transaccionales.")
add_bullet("Panel de analítica de aprendizaje: avance, finalización, abandono y actividad por cohorte.")
add_bullet("Mejoras de gestión: duplicar cursos, previsualización antes de publicar y archivos de portada.")
add_bullet("Certificados, evaluaciones, comentarios o comunidad, según la propuesta comercial final.")
add_bullet("SEO técnico definitivo: dominio real, sitemap, robots, Open Graph dinámico y analítica.")

doc.add_heading("Prioridad 2 — escala y diferenciación", level=2)
add_bullet("Procesamiento especializado de video, CDN y control de consumo de almacenamiento.")
add_bullet("Notificaciones, recordatorios de cohortes y comunicaciones automatizadas.")
add_bullet("Recomendaciones personalizadas, rutas de aprendizaje y búsqueda avanzada.")
add_bullet("PWA o aplicaciones móviles solo después de validar adopción y recurrencia web.")

add_page_break()
doc.add_heading("4. Riesgos y controles", level=1)
add_table(["Riesgo", "Nivel", "Control recomendado"], [
    ("Interpretar el build exitoso como preparación productiva", "Alto", "Usar un checklist formal de lanzamiento y criterios de aceptación por ambiente."),
    ("Pagos reales sin reconciliación ni alertas", "Alto", "Idempotencia, registro de eventos, reintentos, conciliación y pruebas de webhook."),
    ("Cambios que rompan flujos existentes", "Alto", "Suite E2E en CI para los recorridos críticos."),
    ("Permisos incorrectos en datos o archivos", "Alto", "Pruebas negativas de RLS y revisión de políticas antes del despliegue."),
    ("Diseño inconsistente al crecer", "Medio", "Consolidar tokens y componentes en un sistema de diseño documentado."),
    ("Sobrecarga operativa del administrador", "Medio", "Alertas, filtros, auditoría y colas de trabajo con estados claros."),
    ("Costos de video/storage no controlados", "Medio", "Cuotas, métricas, compresión, CDN y políticas de retención."),
], [2.25, 0.72, 3.81])

doc.add_heading("Limitaciones de esta evaluación", level=2)
add_bullet("La evaluación se basa en el código, migraciones, configuración y build local disponibles al corte.")
add_bullet("No existe evidencia de pruebas automatizadas en el repositorio.")
add_bullet("El estado del stack Supabase no pudo consultarse en esta ejecución porque el CLI intentó escribir su archivo de telemetría fuera del espacio permitido. Esto no invalida el build, pero deja el servicio local sin confirmación operativa en este corte.")
add_bullet("No se ha verificado un despliegue remoto ni un cobro real; ambos se consideran pendientes.")

add_page_break()
doc.add_heading("5. Hoja de ruta ejecutiva recomendada", level=1)
add_table(["Etapa", "Objetivo", "Entregables", "Criterio de salida"], [
    ("1. Estabilizar", "Cerrar calidad del MVP", "E2E críticos, accesibilidad, seguridad RLS y checklist QA.", "Cero bloqueadores en flujos centrales."),
    ("2. Productivizar", "Crear ambientes remotos", "Supabase Cloud, Vercel, secretos, dominio, backups y monitoreo.", "Staging estable y observable."),
    ("3. Monetizar", "Activar pagos controladamente", "Stripe, webhook, reconciliación, reembolsos y alertas.", "Pago de prueba y recuperación ante fallos."),
    ("4. Lanzar beta", "Validar con usuarios reales", "Cohorte piloto, soporte, analítica y feedback estructurado.", "Uso repetido y satisfacción medible."),
    ("5. Escalar", "Priorizar con evidencia", "Mejoras de aprendizaje, contenido y automatización según métricas.", "Roadmap guiado por adopción y retención."),
], [0.95, 1.35, 2.85, 1.63])

doc.add_heading("Decisiones recomendadas para esta semana", level=2)
add_number("Aprobar que el siguiente hito sea preparación de producción, no incorporación de más funciones visuales.")
add_number("Definir si el primer lanzamiento será gratuito, pagado o híbrido; esta decisión condiciona Stripe, cohortes y soporte.")
add_number("Seleccionar proveedor y responsables de Vercel, Supabase Cloud, dominio, correo y monitoreo.")
add_number("Fijar los cinco flujos E2E obligatorios: acceso, matrícula, progreso, creación/publicación y pago.")
add_number("Planificar una beta cerrada con una cohorte pequeña antes de una apertura pública.")

add_callout("Recomendación final", "RODOx debe tratarse desde ahora como un producto en preproducción. La prioridad estratégica es convertir la funcionalidad existente en una operación confiable, medible y segura; añadir nuevas características debe quedar subordinado a esa meta.", PALE_GREEN, GREEN)

doc.add_heading("Anexo — rutas disponibles", level=1)
routes = [
    ("/", "Landing principal"), ("/courses", "Catálogo"), ("/courses/[slug]", "Detalle del curso"),
    ("/auth", "Acceso y registro"), ("/learn", "Aula del estudiante"),
    ("/learn/[courseSlug]/[lessonId]", "Lección y progreso"), ("/learn/calendar", "Calendario"),
    ("/instructor", "Studio"), ("/instructor/courses/new", "Creación de curso"),
    ("/instructor/courses/[courseId]", "Editor del curso"), ("/admin", "Administración"),
    ("/payments/success", "Resultado de pago"), ("/api/webhooks/stripe", "Webhook de Stripe"),
]
add_table(["Ruta", "Propósito"], routes, [2.8, 3.98])

doc.add_heading("Fuentes internas revisadas", level=2)
add_bullet("package.json, README.md, configuración de Next.js/TypeScript/ESLint y variables de entorno de ejemplo.")
add_bullet("Rutas de app/, componentes y acciones de servidor.")
add_bullet("Once migraciones SQL de Supabase, incluyendo RLS, Storage, cohortes, moderación y pagos.")
add_bullet("Verificación ejecutada el 23/08/2026: TypeScript y build de Next.js aprobados; 20 rutas generadas.")

# Keep rows and headings tidy
for table in doc.tables:
    for row in table.rows:
        row._tr.get_or_add_trPr()
        for cell in row.cells:
            for p in cell.paragraphs:
                p.paragraph_format.keep_together = True

doc.core_properties.title = "Informe Ejecutivo RODOx — Agosto 2026"
doc.core_properties.subject = "Situación actual, tecnologías, brechas y hoja de ruta"
doc.core_properties.author = "RODOx"
doc.core_properties.keywords = "RODOx, informe ejecutivo, MVP, Next.js, Supabase, Stripe"
doc.save(OUT)
print(OUT)
