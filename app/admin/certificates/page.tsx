import { Award, BadgeCheck, ExternalLink, Filter, History, Info, Search, Settings2, UserRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { issueCertificate, issueCertificatesBulk, revokeCertificate } from "@/app/admin/actions";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { ConfirmCertificateButton, CopyCertificateLink } from "@/components/certificates/certificate-actions";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; course?: string; cohort?: string; status?: string; period?: string; error?: string; saved?: string; issued?: string; skipped?: string; unqualified?: string }> };
type Certificate = { id: string; user_id: string; course_id: string; cohort_id: string | null; serial_number: string; status: string; issued_at: string | null };
type Membership = { user_id: string; course_id: string; cohort_id: string };
const labels: Record<string, string> = { pending: "Por emitir", issued: "Emitido", revoked: "Anulado" };

export default async function AdminCertificatesPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/certificates");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");

  const [{ data: courses }, { data: cohorts }, { data: memberships }, { data: certificateData }] = await Promise.all([
    supabase.from("courses").select("id,title").order("title"),
    supabase.from("cohorts").select("id,name,course_id,period,status").order("starts_at", { ascending: false }),
    supabase.from("cohort_memberships").select("user_id,course_id,cohort_id").eq("status", "active"),
    supabase.from("certificates").select("id,user_id,course_id,cohort_id,serial_number,status,issued_at").order("created_at", { ascending: false }),
  ]);
  const memberRows = (memberships ?? []) as Membership[];
  const certificates = (certificateData ?? []) as Certificate[];
  const userIds = [...new Set([...memberRows.map((item) => item.user_id), ...certificates.map((item) => item.user_id)])];
  const { data: people } = userIds.length ? await supabase.from("profiles").select("id,full_name").in("id", userIds) : { data: [] };
  const personMap = new Map((people ?? []).map((item) => [item.id, item.full_name]));
  const courseMap = new Map((courses ?? []).map((item) => [item.id, item.title]));
  const cohortMap = new Map((cohorts ?? []).map((item) => [item.id, item]));
  const certificateMap = new Map<string, Certificate>();
  for (const certificate of certificates) {
    const key = `${certificate.user_id}:${certificate.cohort_id}`;
    if (certificate.cohort_id && !certificateMap.has(key)) certificateMap.set(key, certificate);
  }
  // Los certificados de estudiantes retirados siguen visibles para consultarlos o anularlos.
  const activeKeys = new Set(memberRows.map((item) => `${item.user_id}:${item.cohort_id}`));
  const withdrawnRows = [...certificateMap].filter(([key]) => !activeKeys.has(key)).map(([, item]) => ({ user_id: item.user_id, course_id: item.course_id, cohort_id: item.cohort_id }) as Membership);
  const rows = [...memberRows, ...withdrawnRows].map((membership) => ({ membership, certificate: certificateMap.get(`${membership.user_id}:${membership.cohort_id}`) })).filter(({ membership, certificate }) => {
    const group = cohortMap.get(membership.cohort_id);
    const text = `${personMap.get(membership.user_id) ?? ""} ${courseMap.get(membership.course_id) ?? ""} ${group?.name ?? ""} ${certificate?.serial_number ?? ""}`.toLowerCase();
    const state = certificate?.status ?? "pending";
    return (group?.status === "completed" || Boolean(certificate)) && (!filters.q || text.includes(filters.q.toLowerCase())) && (!filters.course || membership.course_id === filters.course) && (!filters.cohort || membership.cohort_id === filters.cohort) && (!filters.status || filters.status === "all" || state === filters.status) && (!filters.period || group?.period === filters.period);
  });
  const periods = [...new Set((cohorts ?? []).map((item) => item.period).filter(Boolean))];

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-certificates-page">
    <AdminManagementHeading icon={<Award/>} title="Gestión de certificados" description="Emite, consulta y administra los certificados de tus estudiantes." action={<a className="button button--primary" href="#certificados"><BadgeCheck/>Emitir certificados</a>}/>
    {filters.error ? <p className="admin-feedback admin-feedback--error">{filters.error}</p> : null}
    {filters.saved ? <p className="admin-feedback">{filters.saved === "bulk" ? `Emisión masiva completada: ${filters.issued ?? 0} emitidos, ${filters.skipped ?? 0} omitidos y ${filters.unqualified ?? 0} sin la nota o asistencia mínima.` : "La operación se completó correctamente."}</p> : null}
    <section id="certificados" className="admin-directory certificate-directory">
      <div className="certificate-toolbar"><p className="certificate-note"><Info />Cada certificado incluye un código único y una página pública de verificación.</p><div><Link className="button button--secondary" href="/admin/certificates/templates"><Settings2 />Plantillas</Link><form id="bulk-certificates" action={issueCertificatesBulk}><button className="button button--primary">Emitir selección</button></form></div></div>
      <form className="admin-directory__filters certificate-filters">
        <label className="admin-search"><Search /><input name="q" defaultValue={filters.q} placeholder="Buscar estudiante, curso o código" /></label>
        <select name="course" defaultValue={filters.course ?? ""}><option value="">Todos los cursos</option>{(courses ?? []).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        <select name="cohort" defaultValue={filters.cohort ?? ""}><option value="">Todos los grupos</option>{(cohorts ?? []).filter((item) => !filters.course || item.course_id === filters.course).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select name="status" defaultValue={filters.status ?? "all"}><option value="all">Todos los estados</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <select name="period" defaultValue={filters.period ?? ""}><option value="">Todos los periodos</option>{periods.map((period) => <option key={period} value={period}>{period}</option>)}</select>
        <button className="button button--secondary"><Filter />Filtrar</button><span>{rows.length} {rows.length === 1 ? "registro" : "registros"}</span>
      </form>
      {rows.length ? <div className="admin-table-wrap"><table className="admin-course-table certificate-table"><thead><tr><th><span className="sr-only">Seleccionar</span></th><th>Estudiante</th><th>Curso y grupo</th><th>Emisión</th><th>Código</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
        {rows.map(({ membership, certificate }) => { const group = cohortMap.get(membership.cohort_id); const state = certificate?.status ?? "pending"; return <tr key={`${membership.user_id}:${membership.cohort_id}`}>
          <td><input aria-label={`Seleccionar a ${personMap.get(membership.user_id) ?? "estudiante"}`} form="bulk-certificates" name="certificateSelection" type="checkbox" value={`${membership.user_id}|${membership.course_id}|${membership.cohort_id}`} disabled={certificate?.status === "issued" || !activeKeys.has(`${membership.user_id}:${membership.cohort_id}`)} /></td>
          <td><div className="certificate-student"><span><UserRound /></span><div><strong>{personMap.get(membership.user_id) ?? "Estudiante"}</strong><small>{activeKeys.has(`${membership.user_id}:${membership.cohort_id}`) ? "Matrícula activa" : "Matrícula retirada"}</small></div></div></td>
          <td><span className="admin-table-detail"><strong>{courseMap.get(membership.course_id) ?? "Curso"}</strong><small>{group?.name ?? "Grupo"}</small></span></td>
          <td>{certificate?.issued_at ? <time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(certificate.issued_at))}</time> : "Pendiente"}</td>
          <td><code className={certificate?.serial_number ? "" : "is-pending"}>{certificate?.serial_number ?? "Se asignará al emitir"}</code></td>
          <td><span className={`admin-status admin-status--${state}`}>{labels[state] ?? state}</span></td>
          <td>{!certificate || certificate.status === "pending" ? <form action={issueCertificate}><input type="hidden" name="userId" value={membership.user_id} /><input type="hidden" name="courseId" value={membership.course_id} /><input type="hidden" name="cohortId" value={membership.cohort_id} /><button className="admin-table-action certificate-issue-action"><BadgeCheck />Emitir</button></form> : <div className="certificate-actions"><Link className="certificate-view-link" title={certificate.status === "revoked" ? "Ver certificado anulado" : "Ver certificado"} href={`/certificates/${certificate.serial_number}`} target="_blank"><ExternalLink />Ver certificado</Link><CopyCertificateLink serial={certificate.serial_number} /><Link className="admin-table-action" href={`/admin/certificates/${certificate.id}`}><History />Historial</Link>{certificate.status === "revoked" ? <form action={issueCertificate}><input type="hidden" name="userId" value={membership.user_id} /><input type="hidden" name="courseId" value={membership.course_id} /><input type="hidden" name="cohortId" value={membership.cohort_id} /><button className="admin-table-action"><BadgeCheck />Reemitir</button></form> : <form action={revokeCertificate}><input type="hidden" name="certificateId" value={certificate.id} /><ConfirmCertificateButton>Anular</ConfirmCertificateButton></form>}</div>}</td>
        </tr>; })}
      </tbody></table></div> : <div className="campus-empty"><BadgeCheck /><strong>No hay certificados con estos filtros</strong><p>Los estudiantes de grupos finalizados aparecerán aquí para su emisión.</p></div>}
    </section>
  </main></AppShell>;
}
