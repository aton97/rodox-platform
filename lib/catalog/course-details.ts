export type CourseDetail = {
  outcome: string;
  skills: string[];
  promise: string;
  audience: string[];
  prerequisites: string[];
  applications: { title: string; description: string }[];
  modules: { title: string; description: string; topics: string[] }[];
};

const courseDetails: Record<string, CourseDetail> = {
  "python-desde-cero": detail("Construirás tu primer proyecto funcional con Python.", ["Python", "Lógica", "Funciones"], "Construye una base sólida de programación y conviértela en un proyecto que puedas explicar.", ["Personas que empiezan en programación", "Estudiantes que quieren reforzar lógica", "Perfiles que buscan automatizar tareas"], ["No necesitas experiencia previa", "Una computadora para practicar"], [["Automatización", "Crea pequeños programas para simplificar tareas repetitivas."], ["Análisis de datos", "Prepara información y construye soluciones que faciliten decisiones."], ["Proyectos digitales", "Desarrolla la lógica necesaria para continuar hacia web, datos o IA."]], [
    ["Pensar como programador", "Descompón problemas y traduce ideas en instrucciones.", ["Variables", "Tipos de datos", "Condicionales"]],
    ["Construir con Python", "Organiza soluciones que puedas leer, probar y mejorar.", ["Funciones", "Colecciones", "Manejo de errores"]],
    ["Proyecto aplicado", "Integra lo aprendido en una herramienta funcional.", ["Diseño de solución", "Implementación", "Presentación"]],
  ]),
  "sql-bases-de-datos": detail("Diseñarás y consultarás una base de datos relacional.", ["SQL", "PostgreSQL", "Modelado"], "Pasa de hojas dispersas a información estructurada que puedas consultar con confianza.", ["Estudiantes de tecnología y análisis", "Personas que trabajan con información", "Quienes quieren iniciar en datos"], ["No necesitas experiencia con bases de datos", "Pensamiento lógico básico"], [["Reportes de negocio", "Consulta información comercial, operativa o financiera con precisión."], ["Analítica de datos", "Prepara conjuntos de datos confiables para análisis y visualización."], ["Desarrollo de sistemas", "Diseña la estructura que sostiene aplicaciones y productos digitales."]], [
    ["Modelar información", "Representa entidades, relaciones y reglas con claridad.", ["Tablas", "Relaciones", "Claves"]],
    ["Consultar con SQL", "Obtén respuestas precisas a partir de datos relacionados.", ["SELECT", "Filtros", "JOIN"]],
    ["Caso práctico", "Diseña y consulta una base de datos completa.", ["Modelo relacional", "Consultas", "Hallazgos"]],
  ]),
  "git-github": detail("Publicarás un proyecto con historial y colaboración real.", ["Git", "GitHub", "Colaboración"], "Trabaja con versiones, recupera cambios y colabora sin miedo a romper el proyecto.", ["Estudiantes que crean sus primeros proyectos", "Equipos universitarios", "Personas que empiezan en desarrollo"], ["Una computadora", "Un proyecto pequeño para versionar"], [["Portafolio profesional", "Publica proyectos ordenados que demuestren cómo trabajas."], ["Trabajo en equipo", "Coordina cambios, revisiones y entregas sin perder avances."], ["Proyectos de software", "Mantén un historial confiable y recupera versiones cuando lo necesites."]], [
    ["Controlar cambios", "Comprende el historial y toma decisiones seguras.", ["Repositorio", "Commit", "Ramas"]],
    ["Colaborar en GitHub", "Integra cambios con un flujo entendible.", ["Remotos", "Pull requests", "Conflictos"]],
    ["Proyecto publicado", "Entrega un repositorio profesional y documentado.", ["README", "Flujo colaborativo", "Buenas prácticas"]],
  ]),
  "power-bi-practico": detail("Crearás un dashboard listo para presentar.", ["Power BI", "DAX", "Storytelling"], "Transforma datos en una historia visual útil para tomar decisiones.", ["Estudiantes de análisis y negocios", "Personas que preparan reportes", "Perfiles que quieren mejorar su portafolio"], ["Manejo básico de hojas de cálculo", "Power BI Desktop instalado"], [["Gestión comercial", "Visualiza ventas, clientes y cumplimiento de objetivos."], ["Control operativo", "Convierte indicadores dispersos en un tablero de seguimiento."], ["Presentaciones ejecutivas", "Comunica hallazgos con una narrativa visual clara."]], [
    ["Preparar los datos", "Limpia y organiza información antes de visualizarla.", ["Power Query", "Calidad", "Modelo"]],
    ["Diseñar indicadores", "Construye métricas que respondan preguntas reales.", ["DAX básico", "KPIs", "Contexto"]],
    ["Dashboard final", "Comunica hallazgos con jerarquía y claridad.", ["Visualización", "Storytelling", "Presentación"]],
  ]),
  "ia-aplicada": detail("Construirás una solución pequeña asistida por IA.", ["IA generativa", "Prompts", "Automatización"], "Convierte una necesidad concreta en un flujo asistido por inteligencia artificial.", ["Estudiantes con bases tecnológicas", "Personas que ya usan herramientas de IA", "Perfiles interesados en automatización"], ["Conceptos básicos de programación", "Disposición para experimentar y evaluar resultados"], [["Productividad personal", "Diseña asistentes para investigar, organizar y producir mejor."], ["Procesos de negocio", "Integra IA en tareas repetitivas manteniendo control y validación."], ["Prototipos digitales", "Construye soluciones pequeñas para comprobar una idea rápidamente."]], [
    ["Definir el problema", "Detecta dónde la IA aporta valor y dónde no.", ["Casos de uso", "Criterios", "Riesgos"]],
    ["Diseñar el flujo", "Combina instrucciones, contexto y validación.", ["Prompts", "Estructura", "Evaluación"]],
    ["Prototipo aplicado", "Construye y presenta una solución pequeña.", ["Integración", "Pruebas", "Mejora"]],
  ]),
  "desarrollo-web": detail("Publicarás una interfaz web adaptable y accesible.", ["HTML", "CSS", "JavaScript"], "Crea una interfaz web responsive entendiendo cada decisión, no copiando una plantilla.", ["Personas que empiezan en desarrollo web", "Estudiantes que quieren ordenar sus bases", "Diseñadores que quieren llevar interfaces a código"], ["No necesitas experiencia previa", "Editor de código y navegador moderno"], [["Portafolios", "Presenta tu trabajo con una experiencia adaptable y profesional."], ["Landing pages", "Construye páginas claras para productos, servicios o proyectos."], ["Interfaces digitales", "Convierte diseños en componentes accesibles e interactivos."]], [
    ["Estructurar la web", "Construye contenido semántico y accesible.", ["HTML", "Semántica", "Accesibilidad"]],
    ["Diseñar interfaces", "Convierte una idea visual en un sistema adaptable.", ["CSS", "Responsive", "Componentes"]],
    ["Dar comportamiento", "Añade interacción sin perder claridad.", ["JavaScript", "DOM", "Proyecto final"]],
  ]),
};

function detail(outcome: string, skills: string[], promise: string, audience: string[], prerequisites: string[], applications: [string, string][], modules: [string, string, string[]][]): CourseDetail {
  return { outcome, skills, promise, audience, prerequisites, applications: applications.map(([title, description]) => ({ title, description })), modules: modules.map(([title, description, topics]) => ({ title, description, topics })) };
}

const aliases: Record<string, string> = { "power-bi": "power-bi-practico" };

/** Textos de apoyo del curso. Ignora el sufijo que recibe un título repetido ("python-desde-cero-3f9a1c"). */
export function courseDetail(slug: string): CourseDetail | undefined {
  const base = slug.replace(/-[0-9a-f]{6}$/, "");
  return courseDetails[slug] ?? courseDetails[base] ?? courseDetails[aliases[base] ?? ""];
}

const isPlaceholder = (description: string) => /^Primer[oa]? (unidad|módulo) del programa definido por administración\.$/.test(description);

/** El programa del panel. Si solo tiene la unidad inicial vacía, usa el de la ficha. */
export function courseProgram(modules: { title: string; description: string; lessons: string[] }[], detail?: CourseDetail) {
  const own = modules.filter((module) => module.lessons.length || !isPlaceholder(module.description));
  if (own.length) return own.map((module) => ({ title: module.title, description: isPlaceholder(module.description) ? "" : module.description, topics: module.lessons }));
  return detail?.modules ?? [];
}
