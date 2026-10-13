import { BarChart3, Bot, Code2, Database, GitBranch, Terminal, type LucideIcon } from "lucide-react";

export type CourseCategory = "Programación" | "Datos" | "Herramientas" | "Analítica" | "Inteligencia artificial" | "Desarrollo";
export type CourseLevel = "Básico" | "Intermedio";
export type CourseFormat = "Curso en vivo" | "Taller en vivo";

export type CatalogCourse = {
  slug: string;
  title: string;
  category: CourseCategory;
  level: CourseLevel;
  format: CourseFormat;
  summary: string;
  outcome: string;
  skills: string[];
  icon: LucideIcon;
  accent: "blue" | "cyan" | "green" | "amber";
  featured?: boolean;
};

export const catalogCourses: CatalogCourse[] = [
  {
    slug: "python-desde-cero",
    title: "Python desde cero",
    category: "Programación",
    level: "Básico",
    format: "Curso en vivo",
    summary: "Aprende los fundamentos de programación resolviendo problemas reales paso a paso.",
    outcome: "Construirás tu primer proyecto funcional con Python.",
    skills: ["Python", "Lógica", "Funciones"],
    icon: Terminal,
    accent: "blue",
    featured: true,
  },
  {
    slug: "sql-bases-de-datos",
    title: "SQL y Bases de Datos",
    category: "Datos",
    level: "Básico",
    format: "Curso en vivo",
    summary: "Entiende cómo se organiza la información y aprende a consultarla con criterio.",
    outcome: "Diseñarás y consultarás una base de datos relacional.",
    skills: ["SQL", "PostgreSQL", "Modelado"],
    icon: Database,
    accent: "cyan",
    featured: true,
  },
  {
    slug: "git-github",
    title: "Git & GitHub",
    category: "Herramientas",
    level: "Básico",
    format: "Taller en vivo",
    summary: "Domina el flujo de trabajo que usan los equipos para construir software juntos.",
    outcome: "Publicarás un proyecto con historial y colaboración real.",
    skills: ["Git", "GitHub", "Colaboración"],
    icon: GitBranch,
    accent: "green",
  },
  {
    slug: "power-bi-practico",
    title: "Power BI práctico",
    category: "Analítica",
    level: "Básico",
    format: "Curso en vivo",
    summary: "Convierte datos dispersos en decisiones claras mediante visualizaciones útiles.",
    outcome: "Crearás un dashboard listo para presentar.",
    skills: ["Power BI", "DAX", "Storytelling"],
    icon: BarChart3,
    accent: "amber",
  },
  {
    slug: "ia-aplicada",
    title: "IA aplicada",
    category: "Inteligencia artificial",
    level: "Intermedio",
    format: "Taller en vivo",
    summary: "Pasa de probar herramientas de IA a integrarlas en un flujo de trabajo concreto.",
    outcome: "Construirás una solución pequeña asistida por IA.",
    skills: ["IA generativa", "Prompts", "Automatización"],
    icon: Bot,
    accent: "blue",
    featured: true,
  },
  {
    slug: "desarrollo-web",
    title: "Desarrollo Web",
    category: "Desarrollo",
    level: "Básico",
    format: "Curso en vivo",
    summary: "Comprende la web desde sus bases y crea una experiencia responsive desde cero.",
    outcome: "Publicarás una interfaz web adaptable y accesible.",
    skills: ["HTML", "CSS", "JavaScript"],
    icon: Code2,
    accent: "cyan",
  },
];

export const categories = ["Todos", ...new Set(catalogCourses.map((course) => course.category))];
