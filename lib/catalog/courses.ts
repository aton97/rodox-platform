import { BarChart3, BookOpen, Bot, Code2, Database, GitBranch, Terminal, type LucideIcon } from "lucide-react";

export type PublicGroup = { name: string; schedule: string; starts_at: string; ends_at: string; seats_left: number; teacher: string | null };
export type PublicModule = { title: string; description: string; lessons: string[] };
export type PublicCourse = {
  slug: string;
  title: string;
  summary: string;
  level: string;
  price_cents: number;
  list_price_cents: number | null;
  currency: string;
  academic_hours: number;
  modules: PublicModule[];
  groups: PublicGroup[];
};

type Theme = { matches: RegExp; category: string; icon: LucideIcon; accent: "blue" | "cyan" | "green" | "amber"; hero: string; photo: string };

// Imagen, color y categoría según el tema del curso.
const themes: Theme[] = [
  { matches: /python/, category: "Programación", icon: Terminal, accent: "blue", hero: "/images/course-heroes/python-desde-cero.png", photo: "/images/live/course-python.png" },
  { matches: /power-?bi/, category: "Analítica", icon: BarChart3, accent: "amber", hero: "/images/course-heroes/power-bi-practico.png", photo: "/images/course-heroes/power-bi-practico.png" },
  { matches: /sql|bases?-de-datos/, category: "Datos", icon: Database, accent: "cyan", hero: "/images/course-heroes/sql-bases-de-datos.png", photo: "/images/live/course-sql.png" },
  { matches: /git/, category: "Herramientas", icon: GitBranch, accent: "green", hero: "/images/course-heroes/git-github.png", photo: "/images/live/course-git.png" },
  { matches: /(^|-)ia(-|$)|inteligencia-artificial/, category: "Inteligencia artificial", icon: Bot, accent: "blue", hero: "/images/course-heroes/ia-aplicada.png", photo: "/images/course-heroes/ia-aplicada.png" },
  { matches: /(^|-)web(-|$)|html|javascript/, category: "Desarrollo", icon: Code2, accent: "cyan", hero: "/images/course-heroes/desarrollo-web.png", photo: "/images/course-heroes/desarrollo-web.png" },
];
const defaultTheme: Theme = { matches: /$/, category: "Tecnología", icon: BookOpen, accent: "blue", hero: "/images/live/hero-live-python.png", photo: "/images/live/hero-live-python.png" };

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function courseTheme(course: Pick<PublicCourse, "slug" | "title">): Theme {
  const text = `${normalize(course.title)}-${course.slug}`;
  return themes.find((theme) => theme.matches.test(text)) ?? defaultTheme;
}

const lima = { timeZone: "America/Lima" } as const;
export const formatStart = (value: string) => new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", ...lima }).format(new Date(value));
/** Con el día de la semana: "lunes 18 de enero". */
export const formatStartDay = (value: string) => new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", ...lima }).format(new Date(value)).replace(",", "");
export const formatRange = (group: PublicGroup) => `${formatStart(group.starts_at)} al ${new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", year: "numeric", ...lima }).format(new Date(group.ends_at))}`;

export function formatPrice(cents: number, currency: string) {
  const amount = new Intl.NumberFormat("es-PE", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100);
  return `${currency === "PEN" ? "S/" : currency} ${amount}`;
}

export function groupAvailability(group: PublicGroup | undefined) {
  if (!group) return "Próximamente";
  if (group.seats_left === 0) return "Grupo completo";
  return `${group.seats_left} ${group.seats_left === 1 ? "vacante" : "vacantes"}`;
}

/** Primero los cursos con un grupo abierto, del inicio más cercano al más lejano. */
export function byNextStart(a: PublicCourse, b: PublicCourse) {
  const start = (course: PublicCourse) => course.groups[0] ? new Date(course.groups[0].starts_at).getTime() : Infinity;
  const [first, second] = [start(a), start(b)];
  return first === second ? a.title.localeCompare(b.title, "es") : first - second;
}
