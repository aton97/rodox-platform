import { ArrowDownUp, BadgeCheck, BookOpen, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Download, ExternalLink, ListFilter, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; course?: string; order?: string; page?: string }> };
type Certificate = { id: string; course_id: string; cohort_id: string | null; serial_number: string; issued_at: string | null };
const PAGE_SIZE = 10;

export default async function StudentCertificatesPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/learn/certificates");
  const { data, error } = await supabase.from("certificates").select("id,course_id,cohort_id,serial_number,issued_at").eq("user_id", user.id).eq("status", "issued").order("issued_at", { ascending: filters.order === "oldest" });
  if (error) throw new Error(`No se pudieron cargar los certificados: ${error.message}`);
  const certificates = (data ?? []) as Certificate[];
  const courseIds = [...new Set(certificates.map((item) => item.course_id))];
  const cohortIds = [...new Set(certificates.map((item) => item.cohort_id).filter((item): item is string => Boolean(item)))];
  const [{ data: courses }, { data: cohorts }] = await Promise.all([
    courseIds.length ? supabase.from("courses").select("id,title").in("id", courseIds).order("title") : Promise.resolve({ data: [] }),
    cohortIds.length ? supabase.from("cohorts").select("id,name").in("id", cohortIds) : Promise.resolve({ data: [] }),
  ]);
  const courseMap = new Map((courses ?? []).map((item) => [item.id, item.title]));
  const cohortMap = new Map((cohorts ?? []).map((item) => [item.id, item.name]));
  const term = filters.q?.trim().toLowerCase() ?? "";
  const filtered = certificates.filter((certificate) => {
    const searchable = `${courseMap.get(certificate.course_id) ?? ""} ${certificate.serial_number}`.toLowerCase();
    return (!filters.course || certificate.course_id === filters.course) && (!term || searchable.includes(term));
  });
  const requestedPage = Math.max(1, Number.parseInt(filters.page ?? "1", 10) || 1);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.course) params.set("course", filters.course);
    if (filters.order) params.set("order", filters.order);
    params.set("page", String(target));
    return `/learn/certificates?${params.toString()}`;
  };
  return <AppShell space="learn" userEmail={user.email}><main className="learn-page student-certificate-page">
    <h1 className="sr-only">Certificados</h1>
    <section className="student-certificate-directory">
      <form className="student-certificate-filters"><label><span className="sr-only">Buscar certificado</span><Search aria-hidden="true"/><input name="q" defaultValue={filters.q} placeholder="Buscar por curso o código"/></label><div className="student-certificate-select"><BookOpen aria-hidden="true"/><select name="course" defaultValue={filters.course ?? ""} aria-label="Filtrar por curso"><option value="">Todos los cursos</option>{(courses ?? []).map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select><ChevronDown className="student-certificate-select__chevron" aria-hidden="true"/></div><div className="student-certificate-select"><ArrowDownUp aria-hidden="true"/><select name="order" defaultValue={filters.order ?? "newest"} aria-label="Ordenar certificados"><option value="newest">Más recientes</option><option value="oldest">Más antiguos</option></select><ChevronDown className="student-certificate-select__chevron" aria-hidden="true"/></div><button className="button button--secondary"><ListFilter aria-hidden="true"/>Filtrar</button></form>
      {rows.length ? <div className="student-certificate-table-wrap"><table className="student-certificate-table"><thead><tr><th>Certificado</th><th>Curso y grupo</th><th>Fecha de emisión</th><th>Código de verificación</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{rows.map((certificate) => <tr key={certificate.id}><td><span className="student-certificate-name"><BadgeCheck/><strong>Certificado</strong></span></td><td><span className="student-certificate-course"><strong>{courseMap.get(certificate.course_id) ?? "Curso RODOx"}</strong><small>{certificate.cohort_id ? cohortMap.get(certificate.cohort_id) ?? "Grupo" : "Sin grupo"}</small></span></td><td>{certificate.issued_at ? <time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(certificate.issued_at))}</time> : "Sin fecha"}</td><td><code>{certificate.serial_number}</code></td><td><span className="student-certificate-status"><CircleCheck/>Emitido</span></td><td><div className="student-certificate-actions"><Link title="Ver certificado" href={`/certificates/${certificate.serial_number}`} target="_blank"><ExternalLink/><span>Ver</span></Link><Link title="Descargar certificado" href={`/certificates/${certificate.serial_number}`} target="_blank"><Download/><span>Descargar</span></Link></div></td></tr>)}</tbody></table></div> : <div className="campus-empty"><BadgeCheck/><strong>Aún no tienes certificados emitidos</strong><p>Cuando administración confirme la aprobación de un curso, aparecerá aquí.</p></div>}
      {filtered.length ? <footer className="student-certificate-pagination"><span>Mostrando {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} de {filtered.length}</span><nav aria-label="Paginación de certificados"><Link aria-disabled={page === 1} className={page === 1 ? "is-disabled" : ""} href={pageHref(Math.max(1, page - 1))}><ChevronLeft/><span className="sr-only">Página anterior</span></Link><strong>{page}</strong><Link aria-disabled={page === totalPages} className={page === totalPages ? "is-disabled" : ""} href={pageHref(Math.min(totalPages, page + 1))}><ChevronRight/><span className="sr-only">Página siguiente</span></Link></nav></footer> : null}
    </section>
  </main></AppShell>;
}
