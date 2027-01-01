import { BookOpen, CalendarDays, ChevronDown, ExternalLink, Filter, Monitor, Search, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; course?: string; state?: string }> };
type Relation<T> = T | T[] | null;
type Session = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  meet_url: string;
  course_id: string;
  cohort_id: string;
  status: "scheduled" | "completed" | "cancelled";
  courses: Relation<{ title: string }>;
  cohorts: Relation<{ name: string }>;
  modules: Relation<{ title: string }>;
};

function one<T>(value: Relation<T>) { return Array.isArray(value) ? value[0] : value; }
function sessionState(session: Session) {
  if (session.status === "cancelled") return { key: "cancelled", label: "Cancelada" };
  if (session.status === "completed") return { key: "completed", label: "Completada" };
  const now = Date.now();
  if (new Date(session.ends_at).getTime() < now) return { key: "finished", label: "Finalizada" };
  if (new Date(session.starts_at).getTime() <= now) return { key: "live", label: "En vivo" };
  return { key: "scheduled", label: "Programada" };
}

export default async function AdminClassesPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/classes");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");

  const [{ data: sessionsData }, { data: coursesData }] = await Promise.all([
    supabase.from("live_sessions").select("id,title,description,starts_at,ends_at,meet_url,course_id,cohort_id,status,courses(title),cohorts(name),modules(title)").order("starts_at", { ascending: false }),
    supabase.from("courses").select("id,title").order("title"),
  ]);
  let sessions = (sessionsData ?? []) as unknown as Session[];
  if (filters.q?.trim()) {
    const search = filters.q.trim().toLocaleLowerCase("es");
    sessions = sessions.filter((session) => `${session.title} ${one(session.courses)?.title ?? ""} ${one(session.cohorts)?.name ?? ""}`.toLocaleLowerCase("es").includes(search));
  }
  if (filters.course && filters.course !== "all") sessions = sessions.filter((session) => session.course_id === filters.course);
  if (filters.state && filters.state !== "all") sessions = sessions.filter((session) => sessionState(session).key === filters.state);

  sessions.sort((a,b)=>(one(a.courses)?.title??"").localeCompare(one(b.courses)?.title??"","es")||new Date(b.starts_at).getTime()-new Date(a.starts_at).getTime());
  const sessionsByCourse = new Map<string, { id: string; title: string; sessions: Session[] }>();
  for (const session of sessions) {
    const existing = sessionsByCourse.get(session.course_id);
    if (existing) existing.sessions.push(session);
    else sessionsByCourse.set(session.course_id, { id: session.course_id, title: one(session.courses)?.title ?? "Curso", sessions: [session] });
  }
  const courseGroups = [...sessionsByCourse.values()].sort((a, b) => a.title.localeCompare(b.title, "es"));

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-classes-page">
    <AdminManagementHeading icon={<CalendarDays/>} title="Gestión de clases" description="Consulta y controla todas las clases en vivo desde una sola agenda."/>
    <section className="admin-directory">
      <form className="admin-directory__filters">
        <label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar clase, curso o grupo"/></label>
        <label className="admin-class-filter-select"><BookOpen/><select name="course" defaultValue={filters.course ?? "all"} aria-label="Filtrar por curso"><option value="all">Todos los cursos</option>{(coursesData ?? []).map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}</select></label>
        <label className="admin-class-filter-select"><Filter/><select name="state" defaultValue={filters.state ?? "all"} aria-label="Filtrar por estado"><option value="all">Todos los estados</option><option value="scheduled">Programadas</option><option value="live">En vivo</option><option value="completed">Completadas</option><option value="cancelled">Canceladas</option><option value="finished">Finalizadas por fecha</option></select></label>
        <button className="button button--primary">Aplicar filtros</button><span>{sessions.length} clases</span>
      </form>
      {courseGroups.length ? <div className="admin-class-course-list">{courseGroups.map((course) => <details className="admin-class-course" key={course.id}>
        <summary><span className="admin-class-course__icon"><Monitor/></span><span><strong>{course.title}</strong><small>{course.sessions.length} {course.sessions.length === 1 ? "clase" : "clases"}</small></span><span className="admin-class-course__toggle"><ChevronDown/></span></summary>
        <div className="admin-class-course__table-wrap"><table className="admin-classes-table"><thead><tr><th>Clase</th><th>Grupo</th><th>Fecha</th><th>Horario</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{course.sessions.map((session) => {
          const state = sessionState(session);
          return <tr key={session.id}>
            <td><div className="admin-class-identity"><span><Video/></span><span><strong>{session.title}</strong><small>{one(session.modules)?.title ?? "Sin unidad relacionada"}</small></span></div></td>
            <td><strong>{one(session.cohorts)?.name ?? "Grupo"}</strong></td>
            <td>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(session.starts_at))}</td>
            <td>{new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit", timeZone: "America/Lima" }).format(new Date(session.starts_at))} – {new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit", timeZone: "America/Lima" }).format(new Date(session.ends_at))}</td>
            <td><span className={`admin-status admin-status--${state.key}`}>{state.label}</span></td>
            <td><span className="admin-class-actions"><Link className="admin-table-action" href={`/admin/groups/${session.cohort_id}#schedule`}>Gestionar</Link>{session.status !== "cancelled" ? <a className="admin-table-action" href={session.meet_url} target="_blank" rel="noreferrer">Meet <ExternalLink/></a> : null}</span></td>
          </tr>;
        })}</tbody></table></div>
      </details>)}</div> : <div className="campus-empty"><CalendarDays/><strong>No hay clases para estos filtros</strong><p>Programa una clase dentro del curso y su grupo correspondiente.</p><Link className="button" href="/admin/courses">Ir a cursos</Link></div>}
    </section>
  </main></AppShell>;
}
