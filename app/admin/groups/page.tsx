import { ArrowRight, BookOpen, CirclePlus, Filter, Search, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Group = { id: string; course_id: string; name: string; period: string; section: string; schedule_text: string; status: string; starts_at: string; ends_at: string; capacity: number; courses: { title: string } | { title: string }[] | null; cohort_memberships: { count: number }[] };
type InstructorAssignment = { cohort_id: string; user_id: string; assignment_role: string };
type Profile = { id: string; full_name: string };

function groupStatus(status: string) {
  if (status === "in_progress") return "En curso";
  if (status === "open") return "Inscripciones";
  if (status === "completed") return "Finalizado";
  return "Borrador";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Lima" }).format(new Date(value));
}

type Props = { searchParams: Promise<{ q?: string; status?: string; created?: string }> };
export default async function AdminGroupsPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/groups");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  let query = supabase.from("cohorts").select("id,course_id,name,period,section,schedule_text,status,starts_at,ends_at,capacity,courses(title),cohort_memberships(count)").eq("cohort_memberships.status", "active").order("starts_at", { ascending: false });
  if (filters.status) query = query.eq("status", filters.status);
  const { data, error } = await query;
  if (error) throw new Error(`No se pudieron cargar los grupos: ${error.message}`);
  let groups = (data ?? []) as Group[];
  if (filters.q?.trim()) { const term = filters.q.toLocaleLowerCase("es"); groups = groups.filter((group) => { const course = Array.isArray(group.courses) ? group.courses[0] : group.courses; return `${group.name} ${course?.title}`.toLocaleLowerCase("es").includes(term); }); }
  const groupIds = groups.map((group) => group.id);
  const { data: assignmentData } = groupIds.length ? await supabase.from("cohort_instructors").select("cohort_id,user_id,assignment_role").in("cohort_id", groupIds) : { data: [] };
  const assignments = (assignmentData ?? []) as InstructorAssignment[];
  const instructorIds = [...new Set(assignments.map((assignment) => assignment.user_id))];
  const { data: profileData } = instructorIds.length ? await supabase.from("profiles").select("id,full_name").in("id", instructorIds) : { data: [] };
  const profileMap = new Map(((profileData ?? []) as Profile[]).map((item) => [item.id, item.full_name]));

  groups.sort((a,b)=>{const courseA=Array.isArray(a.courses)?a.courses[0]:a.courses;const courseB=Array.isArray(b.courses)?b.courses[0]:b.courses;return (courseA?.title??"").localeCompare(courseB?.title??"","es")||a.name.localeCompare(b.name,"es")});
  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-groups-page">
    <AdminManagementHeading icon={<Users/>} title="Gestión de grupos" description="Organiza fechas, capacidad y estudiantes sin mezclar la configuración del curso." action={<Link className="button" href="/admin/groups/new"><CirclePlus/>Crear grupo</Link>}/>
    {filters.created ? <p className="editor-notice">Grupo creado correctamente.</p> : null}
    {groups.length ? <section className="admin-directory">
      <form className="admin-directory__filters"><label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar grupo o curso"/></label><label className="admin-group-filter-select"><Filter/><select name="status" defaultValue={filters.status ?? ""} aria-label="Filtrar por estado"><option value="">Todos los estados</option><option value="draft">Borrador</option><option value="open">Inscripciones</option><option value="in_progress">En curso</option><option value="completed">Finalizado</option></select></label><button className="button button--primary">Filtrar</button><span>{groups.length} grupos</span></form>
      <div className="admin-table-wrap"><table className="admin-course-table admin-groups-table">
        <thead><tr><th>Curso</th><th>Grupo</th><th>Responsable</th><th>Periodo y horario</th><th>Matrícula</th><th>Estado</th><th>Acción</th></tr></thead>
        <tbody>{groups.map((group) => {
          const course = Array.isArray(group.courses) ? group.courses[0] : group.courses;
          const students = group.cohort_memberships?.[0]?.count ?? 0;
          const responsible = assignments.find((assignment) => assignment.cohort_id === group.id && assignment.assignment_role === "primary") ?? assignments.find((assignment) => assignment.cohort_id === group.id);
          return <tr key={group.id}>
            <td><div className="admin-group-course-cell"><span className="admin-course-symbol"><BookOpen/></span><span><strong>{course?.title ?? "Curso"}</strong><small>Curso asignado</small></span></div></td>
            <td><span className="admin-table-detail admin-group-name"><strong>{group.name}</strong><small>{group.section || "Sección por completar"}</small></span></td>
            <td><span className="admin-table-detail">{responsible ? profileMap.get(responsible.user_id) || "Docente RODOx" : "Sin asignar"}<small>{responsible?.assignment_role === "primary" ? "Docente principal" : responsible ? "Equipo responsable" : "Requiere responsable"}</small></span></td>
            <td><span className="admin-table-detail">{group.period || "Por completar"}<small>{group.schedule_text || `${formatDate(group.starts_at)} — ${formatDate(group.ends_at)}`}</small></span></td>
            <td><span className="admin-table-detail">{students}/{group.capacity}<small>{Math.max(group.capacity - students, 0)} vacantes</small></span></td>
            <td><span className={`admin-status admin-status--${group.status}`}>{groupStatus(group.status)}</span></td>
            <td><Link className="admin-table-action" href={`/admin/groups/${group.id}`}>Gestionar <ArrowRight/></Link></td>
          </tr>;
        })}</tbody>
      </table></div>
    </section> : <div className="campus-empty"><Users/><strong>Aún no hay grupos</strong><p>Crea una edición y vincúlala con uno de los cursos existentes.</p><Link className="button" href="/admin/groups/new">Crear grupo</Link></div>}
  </main></AppShell>;
}
