import { BarChart3, BookOpen, BrainCircuit, CheckCircle2, CirclePlus, Database, FileText, Filter, Layers3, PlaySquare, Search, Settings2, ShieldCheck, XCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { moderateCourse } from "../actions";

type Props = { searchParams: Promise<{ error?: string; reviewed?: string; q?: string; status?: string; level?: string }> };
type Course = {
  id: string;
  title: string;
  summary: string;
  level: string;
  moderation_status: string;
  created_at: string;
  modules: { count: number }[];
  lessons: { count: number }[];
  cohorts: { id: string; cohort_memberships: { count: number }[] }[];
};

const statusLabel = (status: string) => status === "approved" ? "Publicado" : status === "pending" ? "En revisión" : status === "rejected" ? "Con cambios" : "Borrador";

function CourseIcon({ title }: { title: string }) {
  const normalizedTitle = title.toLocaleLowerCase("es");
  if (normalizedTitle.includes("power") || normalizedTitle.includes("datos")) return <BarChart3/>;
  if (normalizedTitle.includes("inteligencia") || normalizedTitle.includes("ia")) return <BrainCircuit/>;
  if (normalizedTitle.includes("sql") || normalizedTitle.includes("base")) return <Database/>;
  return <BookOpen/>;
}

export default async function AdminCoursesPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/courses");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");

  let query = supabase.from("courses")
    .select("id,title,summary,level,moderation_status,created_at,modules(count),lessons(count),cohorts(id,cohort_memberships(count))")
    .eq("cohorts.cohort_memberships.status", "active")
    .order("created_at", { ascending: false });
  if (filters.q?.trim()) query = query.ilike("title", `%${filters.q.trim()}%`);
  if (filters.status && filters.status !== "all") query = query.eq("moderation_status", filters.status);
  if (filters.level && filters.level !== "all") query = query.eq("level", filters.level);
  const { data } = await query;
  const courses = (data ?? []) as Course[];

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-courses-page">
    <AdminManagementHeading icon={<BookOpen/>} title="Gestión de cursos" description="Administra, organiza y da seguimiento a todos tus cursos en un solo lugar." action={<Link className="button" href="/admin/courses/new"><CirclePlus/>Nuevo curso</Link>}/>
    {filters.reviewed ? <p className="editor-notice"><CheckCircle2/>Revisión registrada correctamente.</p> : null}
    {filters.error ? <p className="studio-message">{filters.error}</p> : null}

    <section className="admin-directory">
      <form className="admin-directory__filters">
        <label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar por nombre del curso"/></label>
        <label className="admin-course-filter-select"><Filter/><select name="status" defaultValue={filters.status ?? "all"} aria-label="Filtrar por estado"><option value="all">Todos los estados</option><option value="approved">Publicados</option><option value="pending">En revisión</option><option value="draft">Borradores</option><option value="rejected">Con cambios</option></select></label>
        <label className="admin-course-filter-select"><Layers3/><select name="level" defaultValue={filters.level ?? "all"} aria-label="Filtrar por nivel"><option value="all">Todos los niveles</option><option value="Básico">Básico</option><option value="Intermedio">Intermedio</option><option value="Avanzado">Avanzado</option></select></label>
        <button className="button button--primary">Aplicar filtros</button>
        <span>{courses.length} {courses.length === 1 ? "curso" : "cursos"}</span>
      </form>

      {courses.length ? <div className="admin-table-wrap"><table className="admin-course-table admin-courses-table">
        <thead><tr><th>Curso</th><th>Programa / grupos</th><th>Estudiantes</th><th>Estado</th><th>Actualizado</th><th>Acción</th></tr></thead>
        <tbody>{courses.map((course) => {
          const students = course.cohorts.reduce((total, group) => total + (group.cohort_memberships?.[0]?.count ?? 0), 0);
          return <tr key={course.id}>
            <td><div className="admin-course-identity"><span className="admin-course-symbol"><CourseIcon title={course.title}/></span><div className="admin-course-title-cell"><strong>{course.title}</strong><span className="admin-course-metadata"><small><FileText/>{course.modules?.[0]?.count ?? 0} unidades</small><i/><small><PlaySquare/>{course.lessons?.[0]?.count ?? 0} clases</small></span></div></div></td>
            <td><span className="admin-count-pill">{course.cohorts.length} {course.cohorts.length === 1 ? "grupo" : "grupos"}</span></td>
            <td>{students}</td>
            <td><span className={`admin-status admin-status--${course.moderation_status}`}>{statusLabel(course.moderation_status)}</span></td>
            <td><time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(course.created_at))}</time></td>
            <td><Link className="admin-row-action" href={`/admin/courses/${course.id}`} aria-label={`Gestionar ${course.title}`}><Settings2/>Gestionar</Link></td>
          </tr>;
        })}</tbody>
      </table></div> : <div className="campus-empty"><BookOpen/><strong>No encontramos cursos</strong><p>Cambia los filtros o crea el primer curso de la plataforma.</p></div>}
    </section>

    {courses.some((course) => course.moderation_status === "pending") ? <section className="admin-review-strip"><div><span className="eyebrow">Revisión académica</span><h2>Cursos pendientes</h2></div>{courses.filter((course) => course.moderation_status === "pending").map((course) => <form action={moderateCourse} key={course.id}><input type="hidden" name="courseId" value={course.id}/><strong>{course.title}</strong><input name="note" placeholder="Observación opcional"/><button name="decision" value="rejected" className="button button--secondary"><XCircle/>Solicitar cambios</button><button name="decision" value="approved" className="button"><ShieldCheck/>Aprobar</button></form>)}</section> : null}
  </main></AppShell>;
}
