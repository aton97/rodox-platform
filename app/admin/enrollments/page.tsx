import { BookOpenCheck, CirclePlus, GraduationCap, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WithdrawModal } from "@/components/admin/withdraw-modal";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { withdrawStudentFromCohort } from "../actions";

type Membership = { id: string; user_id: string; course_id: string; cohort_id: string; status: string; joined_at: string };
type Profile = { id: string; full_name: string };
type Cohort = { id: string; name: string };
type Course = { id: string; title: string };
type Props = { searchParams: Promise<{ q?: string; status?: string; enrolled?: string; saved?: string; error?: string }> };

const statusLabels: Record<string, string> = { active: "Activa", completed: "Completada", cancelled: "Retirada" };

export default async function AdminEnrollmentsPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/enrollments");

  const { data: own } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (own?.platform_role !== "admin") redirect("/learn/courses");

  let query = supabase
    .from("cohort_memberships")
    .select("id,user_id,course_id,cohort_id,status,joined_at")
    .order("joined_at", { ascending: false });
  if (filters.status && statusLabels[filters.status]) query = query.eq("status", filters.status);

  const { data, error } = await query;
  if (error) throw new Error(`No se pudieron cargar las matrículas: ${error.message}`);
  let memberships = (data ?? []) as Membership[];

  const userIds = [...new Set(memberships.map((membership) => membership.user_id))];
  const cohortIds = [...new Set(memberships.map((membership) => membership.cohort_id))];
  const courseIds = [...new Set(memberships.map((membership) => membership.course_id))];
  const [profilesResult, cohortsResult, coursesResult] = await Promise.all([
    userIds.length ? supabase.from("profiles").select("id,full_name").in("id", userIds) : Promise.resolve({ data: [], error: null }),
    cohortIds.length ? supabase.from("cohorts").select("id,name").in("id", cohortIds) : Promise.resolve({ data: [], error: null }),
    courseIds.length ? supabase.from("courses").select("id,title").in("id", courseIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const relatedError = profilesResult.error ?? cohortsResult.error ?? coursesResult.error;
  if (relatedError) throw new Error(`No se pudieron cargar los datos de las matrículas: ${relatedError.message}`);

  const profileMap = new Map(((profilesResult.data ?? []) as Profile[]).map((profile) => [profile.id, profile]));
  const cohortMap = new Map(((cohortsResult.data ?? []) as Cohort[]).map((cohort) => [cohort.id, cohort]));
  const courseMap = new Map(((coursesResult.data ?? []) as Course[]).map((course) => [course.id, course]));

  if (filters.q?.trim()) {
    const term = filters.q.toLocaleLowerCase("es");
    memberships = memberships.filter((membership) => {
      const student = profileMap.get(membership.user_id);
      const group = cohortMap.get(membership.cohort_id);
      const course = courseMap.get(membership.course_id);
      return `${student?.full_name} ${group?.name} ${course?.title}`.toLocaleLowerCase("es").includes(term);
    });
  }

  memberships.sort((a, b) =>
    (courseMap.get(a.course_id)?.title ?? "").localeCompare(courseMap.get(b.course_id)?.title ?? "", "es")
    || new Date(b.joined_at).getTime() - new Date(a.joined_at).getTime()
  );

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-enrollments-page">
    <header className="admin-enrollments-heading">
      <span className="admin-enrollments-heading__icon"><GraduationCap/></span>
      <div><h1>Gestión de matrículas</h1><p>Administra las matrículas de tus estudiantes y su historial.</p></div>
      <Link className="button button--primary" href="/admin/enrollments/new"><CirclePlus/>Nueva matrícula</Link>
    </header>
    {filters.enrolled ? <p className="editor-notice">Matrícula registrada correctamente.</p> : null}
    {filters.saved === "withdrawn" ? <p className="editor-notice">Estudiante retirado. Se conservan sus notas y su asistencia.</p> : null}
    {filters.error ? <p className="studio-message">{filters.error}</p> : null}
    <section className="admin-directory">
      <form className="admin-directory__filters admin-enrollments-filters">
        <label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar estudiante, curso o grupo"/></label>
        <select name="status" defaultValue={filters.status ?? ""}><option value="">Todos los estados</option><option value="active">Activas</option><option value="completed">Completadas</option><option value="cancelled">Retiradas</option></select>
        <button className="button button--small">Filtrar</button><span>{memberships.length} matrículas</span>
      </form>
      {memberships.length ? <div className="admin-table-wrap"><table className="admin-course-table admin-enrollments-table">
        <colgroup><col className="admin-enrollments-col-student"/><col/><col/><col/><col className="admin-enrollments-col-status"/><col className="admin-enrollments-col-action"/></colgroup>
        <thead><tr><th>Estudiante</th><th>Curso</th><th>Grupo</th><th>Fecha de alta</th><th>Estado</th><th>Acción</th></tr></thead>
        <tbody>{memberships.map((membership) => {
          const student = profileMap.get(membership.user_id);
          const group = cohortMap.get(membership.cohort_id);
          const course = courseMap.get(membership.course_id);
          return <tr key={membership.id}>
            <td><div className="admin-enrollment-identity"><span className="admin-course-symbol"><GraduationCap/></span><div><strong>{student?.full_name || "Estudiante RODOx"}</strong><small>Acceso individual</small></div></div></td>
            <td>{course?.title ?? "Curso"}</td><td>{group?.name ?? "Grupo"}</td>
            <td><time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(membership.joined_at))}</time></td>
            <td><span className={`admin-status admin-status--${membership.status === "active" ? "approved" : "draft"}`}>{statusLabels[membership.status] ?? membership.status}</span></td>
            <td>{membership.status === "active" ? <WithdrawModal action={withdrawStudentFromCohort} fields={{ membershipId: membership.id, cohortId: membership.cohort_id }} title="Retirar estudiante" description={`${student?.full_name || "Este estudiante"} dejará ${group?.name ?? "el grupo"}.`} note="Perderá el acceso al curso y se liberará su vacante. Se conservan sus notas, asistencia y certificados, y podrás volver a matricularlo."/> : "—"}</td>
          </tr>;
        })}</tbody>
      </table></div> : <div className="campus-empty"><BookOpenCheck/><strong>No hay matrículas para mostrar</strong><p>Crea una matrícula o ajusta los filtros.</p></div>}
    </section>
  </main></AppShell>;
}
