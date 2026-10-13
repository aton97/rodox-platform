import { ArrowRight, CalendarClock, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, FileText, Layers3, ListFilter, Search, Tags, UserCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Filters = { q?: string; cohort?: string; type?: string; status?: string; review?: string; page?: string };
type Assignment = {
  cohort_id: string;
  cohorts: { id: string; name: string; status: string; courses: { id: string; title: string } | { id: string; title: string }[] | null } | null;
};
type Activity = {
  id: string;
  cohort_id: string;
  title: string;
  description: string;
  activity_type: string;
  status: string;
  due_at: string | null;
  points: number;
};
type Submission = { activity_id: string; status: string };

const typeLabels: Record<string, string> = { task: "Tarea", quiz: "Cuestionario", project: "Proyecto", simple: "Actividad" };
const statusLabels: Record<string, string> = { draft: "Borrador", published: "Publicada", in_review: "En revisión", finalized: "Finalizada", hidden: "Oculta" };
const PAGE_SIZE = 10;

export default async function InstructorActivitiesPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/instructor/activities");

  const { data: assignmentData, error: assignmentError } = await supabase
    .from("cohort_instructors")
    .select("cohort_id,cohorts!inner(id,name,status,courses!inner(id,title))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (assignmentError) throw new Error("No se pudieron cargar los grupos asignados.");

  const assignments = (assignmentData ?? []) as unknown as Assignment[];
  const cohortIds = assignments.map((assignment) => assignment.cohort_id);
  const { data: activityData, error: activityError } = cohortIds.length
    ? await supabase.from("activities").select("id,cohort_id,title,description,activity_type,status,due_at,points").in("cohort_id", cohortIds).order("created_at", { ascending: false })
    : { data: [], error: null };
  if (activityError) throw new Error("No se pudieron cargar las actividades del docente.");

  const activities = (activityData ?? []) as Activity[];
  const activityIds = activities.map((activity) => activity.id);
  const { data: submissionData, error: submissionError } = activityIds.length
    ? await supabase.from("activity_submissions").select("activity_id,status").in("activity_id", activityIds)
    : { data: [], error: null };
  if (submissionError) throw new Error("No se pudieron cargar las entregas de actividades.");

  const submissions = (submissionData ?? []) as Submission[];
  const cohortMap = new Map(assignments.map((assignment) => [assignment.cohort_id, assignment.cohorts]));
  const deliveryCounts = new Map<string, { total: number; pending: number }>();
  for (const submission of submissions) {
    const current = deliveryCounts.get(submission.activity_id) ?? { total: 0, pending: 0 };
    current.total += 1;
    if (submission.status !== "reviewed") current.pending += 1;
    deliveryCounts.set(submission.activity_id, current);
  }

  const term = filters.q?.trim().toLocaleLowerCase("es") ?? "";
  const visibleActivities = activities.filter((activity) => {
    const cohort = cohortMap.get(activity.cohort_id);
    const course = cohort && (Array.isArray(cohort.courses) ? cohort.courses[0] : cohort.courses);
    const counts = deliveryCounts.get(activity.id) ?? { total: 0, pending: 0 };
    const searchable = `${activity.title} ${activity.description} ${cohort?.name ?? ""} ${course?.title ?? ""}`.toLocaleLowerCase("es");
    return (!term || searchable.includes(term))
      && (!filters.cohort || activity.cohort_id === filters.cohort)
      && (!filters.type || activity.activity_type === filters.type)
      && (!filters.status || activity.status === filters.status)
      && (!filters.review || (filters.review === "pending" ? counts.pending > 0 : counts.total > 0 && counts.pending === 0));
  });
  const pendingReviews = submissions.filter((submission) => submission.status !== "reviewed").length;
  const published = activities.filter((activity) => ["published", "in_review"].includes(activity.status)).length;
  const requestedPage = Math.max(1, Number.parseInt(filters.page ?? "1", 10) || 1);
  const totalPages = Math.max(1, Math.ceil(visibleActivities.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const rows = visibleActivities.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hrefFor = (nextPage: number) => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.cohort) params.set("cohort", filters.cohort);
    if (filters.type) params.set("type", filters.type);
    if (filters.status) params.set("status", filters.status);
    if (filters.review) params.set("review", filters.review);
    params.set("page", String(nextPage));
    return `/instructor/activities?${params.toString()}`;
  };

  return <AppShell space="studio" userEmail={user.email}><main className="studio-page instructor-activities-page">
    <h1 className="sr-only">Actividades</h1>
    <section className="instructor-activity-directory">
      <header><div><span>Vista general</span><h2>Actividades y entregas</h2><p>Consulta las actividades de tus grupos y revisa el avance de las entregas.</p></div><div className="instructor-activity-directory__actions"><p>{published} publicadas · {pendingReviews} por revisar · {submissions.length - pendingReviews} evaluadas</p><Link className="button" href="/instructor/courses">Crear desde un grupo</Link></div></header>
      <form className="instructor-activity-filters">
        <label><Search/><span className="sr-only">Buscar actividad</span><input name="q" defaultValue={filters.q} placeholder="Buscar actividad, curso o grupo"/></label>
        <div className="instructor-activity-select"><UsersRound/><select name="cohort" defaultValue={filters.cohort ?? ""} aria-label="Filtrar por grupo"><option value="">Todos los grupos</option>{assignments.map((assignment) => <option value={assignment.cohort_id} key={assignment.cohort_id}>{assignment.cohorts?.name ?? "Grupo asignado"}</option>)}</select><ChevronDown/></div>
        <div className="instructor-activity-select"><Tags/><select name="type" defaultValue={filters.type ?? ""} aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>{Object.entries(typeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><ChevronDown/></div>
        <div className="instructor-activity-select"><CheckCircle2/><select name="status" defaultValue={filters.status ?? ""} aria-label="Filtrar por estado"><option value="">Todos los estados</option>{Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><ChevronDown/></div>
        <div className="instructor-activity-select"><UserCheck/><select name="review" defaultValue={filters.review ?? ""} aria-label="Filtrar por revisión"><option value="">Todas las entregas</option><option value="pending">Con revisiones pendientes</option><option value="reviewed">Revisiones completadas</option></select><ChevronDown/></div>
        <button className="button"><ListFilter/>Aplicar filtros</button>
        {(filters.q || filters.cohort || filters.type || filters.status || filters.review) ? <Link href="/instructor/activities">Limpiar</Link> : null}
      </form>
      {rows.length ? <div className="instructor-activity-table-wrap"><table className="instructor-activity-table"><thead><tr><th>Actividad</th><th>Curso y grupo</th><th>Fecha de cierre</th><th>Entregas</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{rows.map((activity) => {
        const cohort = cohortMap.get(activity.cohort_id);
        const course = cohort && (Array.isArray(cohort.courses) ? cohort.courses[0] : cohort.courses);
        const counts = deliveryCounts.get(activity.id) ?? { total: 0, pending: 0 };
        const ActivityIcon = activity.activity_type === "simple" ? ClipboardCheck : FileText;
        return <tr key={activity.id}>
          <td data-label="Actividad"><span className={`instructor-activity-title instructor-activity-title--${activity.activity_type}`}><ActivityIcon/><span><small>{typeLabels[activity.activity_type] ?? "Actividad"}</small><strong>{activity.title}</strong></span></span></td>
          <td data-label="Curso y grupo"><span className="instructor-activity-course"><strong>{course?.title ?? "Curso RODOx"}</strong><small>{cohort?.name ?? "Grupo asignado"}</small></span></td>
          <td data-label="Fecha de cierre">{activity.due_at?<time><CalendarClock/>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(activity.due_at))}</time>:<span className="instructor-activity-no-date">Sin fecha límite</span>}</td>
          <td data-label="Entregas"><span className="instructor-activity-deliveries"><strong>{counts.total} {counts.total === 1 ? "entrega" : "entregas"}</strong><small className={counts.pending ? "has-pending" : ""}>{counts.pending} por revisar</small></span></td>
          <td data-label="Estado"><b className={`teacher-activity-status teacher-activity-status--${activity.status}`}>{statusLabels[activity.status] ?? activity.status}</b></td>
          <td data-label="Acción"><Link className="instructor-table-action" href={`/instructor/groups/${activity.cohort_id}?tab=activities#activity-${activity.id}`}><span>{counts.pending ? "Revisar entregas" : "Gestionar actividad"}</span><ArrowRight/></Link></td>
        </tr>;
      })}</tbody></table></div> : <div className="campus-empty"><Layers3/><strong>{activities.length ? "No hay actividades con estos filtros" : "Todavía no tienes actividades"}</strong><p>{activities.length ? "Ajusta o limpia los filtros para ampliar los resultados." : "Entra a uno de tus grupos asignados y publica la primera actividad."}</p><Link className="button" href={activities.length ? "/instructor/activities" : "/instructor/courses"}>{activities.length ? "Limpiar filtros" : "Ir a mis grupos"}</Link></div>}
      {visibleActivities.length ? <footer className="instructor-activity-pagination"><span>Mostrando {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, visibleActivities.length)} de {visibleActivities.length}</span><nav aria-label="Paginación de actividades"><Link aria-disabled={page === 1} className={page === 1 ? "is-disabled" : ""} href={hrefFor(Math.max(1, page - 1))}><ChevronLeft/><span className="sr-only">Página anterior</span></Link><strong>{page}</strong><Link aria-disabled={page === totalPages} className={page === totalPages ? "is-disabled" : ""} href={hrefFor(Math.min(totalPages, page + 1))}><ChevronRight/><span className="sr-only">Página siguiente</span></Link></nav></footer> : null}
    </section>
  </main></AppShell>;
}
