import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock3, ExternalLink, Radio, Search, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Session = { id: string; title: string; starts_at: string; ends_at: string; meet_url: string; status: string };
type Assignment = { id: string; assignment_role: "primary" | "assistant"; cohorts: { id: string; name: string; status: string; starts_at: string; ends_at: string; schedule_text: string; courses: { slug: string; title: string; summary: string; level: string }; live_sessions: Session[] } };
type View = "current" | "completed";
type Filters = { view?: string; q?: string; status?: string; order?: string };

const coverSlugs = new Set(["python-desde-cero", "sql-bases-de-datos", "power-bi-practico", "ia-aplicada", "git-github", "desarrollo-web"]);
const shortDate = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Lima" });
const classDate = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Lima" });
const dayName = new Intl.DateTimeFormat("es-PE", { weekday: "short", timeZone: "America/Lima" });
const timeOnly = new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit", timeZone: "America/Lima" });

function coverFor(slug: string) { return `/images/course-heroes/${coverSlugs.has(slug) ? slug : "desarrollo-web"}.png`; }
function statusLabel(status: string) { if (status === "completed") return "Finalizado"; if (status === "in_progress") return "En curso"; if (status === "open") return "Inscripciones"; return "Programado"; }
function scheduleLabel(group: Assignment["cohorts"], sessions: Session[]) {
  if (group.schedule_text?.trim()) return group.schedule_text;
  const valid = sessions.filter((session) => session.status !== "cancelled");
  if (!valid.length) return "Horario por confirmar";
  const days = [...new Set(valid.map((session) => dayName.format(new Date(session.starts_at)).replace(".", "")))].slice(0, 2);
  return `${days.join(" y ")} · ${timeOnly.format(new Date(valid[0].starts_at))}`;
}
function queryHref(view: View, filters: Filters) { const params = new URLSearchParams(); if (view === "completed") params.set("view", "completed"); if (filters.q) params.set("q", filters.q); if (filters.status) params.set("status", filters.status); if (filters.order && filters.order !== "recent") params.set("order", filters.order); const query = params.toString(); return `/instructor/courses${query ? `?${query}` : ""}`; }

function AssignmentCard({ assignment }: { assignment: Assignment }) {
  const group = assignment.cohorts;
  const sessions = group.live_sessions.filter((session) => session.status !== "cancelled").toSorted((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
  const next = sessions.find((session) => session.status === "scheduled");
  return <article className="teacher-course-card-v2 teacher-course-card-v2--compact">
    <div className="teacher-course-compact__top">
      <div className="teacher-course-compact__image"><Image src={coverFor(group.courses.slug)} alt={`Portada de ${group.courses.title}`} fill sizes="(max-width: 650px) 104px, 168px"/></div>
      <div className="teacher-course-compact__identity"><div className="teacher-course-compact__title"><h2>{group.courses.title}</h2><span className={`teacher-course-state teacher-course-state--${group.status}`}>{group.status === "completed" ? <CheckCircle2/> : <Radio/>}{statusLabel(group.status)}</span></div><div className="teacher-course-compact__tags"><span className="teacher-course-compact__level">{group.courses.level === "Inicial" ? "Básico" : group.courses.level}</span><span className="teacher-course-compact__group"><Users/>{group.name}</span></div></div>
    </div>
    <dl className="teacher-course-compact__details"><div><dt><CalendarDays/>Fechas</dt><dd>{shortDate.format(new Date(group.starts_at))} – {shortDate.format(new Date(group.ends_at))}</dd></div><div><dt><Clock3/>Horario</dt><dd>{scheduleLabel(group, sessions)}</dd></div></dl>
    {group.status !== "completed" && next ? <div className="teacher-course-compact__next"><div><span>Próxima clase</span><strong>{next.title}</strong></div><time dateTime={next.starts_at}><CalendarDays aria-hidden="true"/>{classDate.format(new Date(next.starts_at))}</time></div> : null}
    <footer className="teacher-course-compact__actions"><Link className="button" href={`/instructor/groups/${group.id}`}>Gestionar aula <ArrowRight/></Link>{next ? <a className="button button--secondary" href={next.meet_url} target="_blank" rel="noreferrer">Ingresar a clase <ExternalLink/></a> : <Link className="button button--secondary" href={`/instructor/calendar?group=${group.id}`}><CalendarDays/>Ver calendario</Link>}</footer>
  </article>;
}

export default async function InstructorCoursesPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const view: View = filters.view === "completed" ? "completed" : "current";
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/instructor/courses");
  const { data, error } = await supabase.from("cohort_instructors").select("id,assignment_role,cohorts!inner(id,name,status,starts_at,ends_at,schedule_text,courses!inner(slug,title,summary,level),live_sessions(id,title,starts_at,ends_at,meet_url,status))").eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) throw new Error(`No se pudieron cargar los cursos asignados: ${error.message}`);
  let assignments = (data ?? []) as unknown as Assignment[];
  assignments = assignments.filter((item) => view === "completed" ? item.cohorts.status === "completed" : item.cohorts.status !== "completed" && item.cohorts.status !== "cancelled");
  if (filters.status && view === "current") assignments = assignments.filter((item) => item.cohorts.status === filters.status);
  const term = filters.q?.trim().toLocaleLowerCase("es");
  if (term) assignments = assignments.filter((item) => `${item.cohorts.courses.title} ${item.cohorts.name}`.toLocaleLowerCase("es").includes(term));
  assignments.sort((a, b) => filters.order === "name" ? a.cohorts.courses.title.localeCompare(b.cohorts.courses.title, "es") : filters.order === "oldest" ? +new Date(a.cohorts.starts_at) - +new Date(b.cohorts.starts_at) : +new Date(b.cohorts.starts_at) - +new Date(a.cohorts.starts_at));
  return <AppShell space="studio" userEmail={user.email}><main className="studio-page teacher-courses-page"><h1 className="sr-only">Cursos asignados</h1><nav className="teacher-course-tabs" aria-label="Estado de los cursos"><Link className={view === "current" ? "active" : ""} href={queryHref("current", filters)}><BookOpen aria-hidden="true"/>En curso</Link><Link className={view === "completed" ? "active" : ""} href={queryHref("completed", filters)}><CheckCircle2 aria-hidden="true"/>Finalizados</Link></nav><form className="teacher-course-filters"><label><Search/><span className="sr-only">Buscar curso o grupo</span><input name="q" defaultValue={filters.q} placeholder="Buscar curso o grupo"/></label>{view === "completed" ? <input type="hidden" name="view" value="completed"/> : null}<select name="status" defaultValue={filters.status ?? ""} disabled={view === "completed"} aria-label="Filtrar por estado"><option value="">Todos los estados</option><option value="in_progress">En curso</option><option value="open">Inscripciones</option><option value="draft">Programado</option></select><select name="order" defaultValue={filters.order ?? "recent"} aria-label="Ordenar cursos"><option value="recent">Más recientes</option><option value="oldest">Más antiguos</option><option value="name">Nombre A–Z</option></select><button className="button button--small">Aplicar</button></form>{assignments.length ? <section className="teacher-course-grid-v2">{assignments.map((assignment) => <AssignmentCard assignment={assignment} key={assignment.id}/>)}</section> : <div className="teacher-courses-empty"><BookOpen/><h2>{view === "completed" ? "Todavía no tienes cursos finalizados." : filters.q || filters.status ? "No encontramos cursos con estos filtros." : "Todavía no tienes grupos asignados."}</h2><p>{view === "completed" ? "Los grupos que finalices permanecerán disponibles en esta sección." : filters.q || filters.status ? "Prueba con otro término o elimina los filtros aplicados." : "Cuando administración te asigne un grupo, aparecerá en este espacio."}</p>{filters.q || filters.status ? <Link className="button button--secondary" href={view === "completed" ? "/instructor/courses?view=completed" : "/instructor/courses"}>Limpiar filtros</Link> : null}</div>}</main></AppShell>;
}
