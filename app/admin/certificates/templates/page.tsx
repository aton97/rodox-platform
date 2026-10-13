import { BadgeCheck, ChevronLeft, Settings2 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { updateCertificateTemplate } from "@/app/admin/actions";
import { AppShell, PageHeading } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ course?: string; error?: string; saved?: string }> };

export default async function CertificateTemplatesPage({ searchParams }: Props) {
  const query = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/certificates/templates");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  const [{ data: courses }, { data: templates }] = await Promise.all([
    supabase.from("courses").select("id,title").order("title"),
    supabase.from("certificate_templates").select("course_id,title,signer_name,signer_role,academic_hours,minimum_score,minimum_attendance"),
  ]);
  const selectedCourseId = query.course || courses?.[0]?.id || "";
  const selectedCourse = courses?.find((course) => course.id === selectedCourseId);
  const template = templates?.find((item) => item.course_id === selectedCourseId);

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace">
    <PageHeading section="Administración / Certificados" title="Plantillas de certificado" description="Define la identidad académica que se aplicará a cada curso." action={<Link className="button button--secondary" href="/admin/certificates"><ChevronLeft />Volver</Link>} />
    {query.error ? <p className="admin-feedback admin-feedback--error">{query.error}</p> : null}
    {query.saved ? <p className="admin-feedback">La plantilla se guardó correctamente.</p> : null}
    <section className="certificate-template-layout">
      <aside className="certificate-template-courses"><h2>Cursos</h2>{courses?.map((course) => <Link key={course.id} className={course.id === selectedCourseId ? "is-active" : ""} href={`/admin/certificates/templates?course=${course.id}`}><BadgeCheck />{course.title}</Link>)}</aside>
      <form action={updateCertificateTemplate} className="certificate-template-form">
        <header><Settings2 /><div><span>PLANTILLA ACADÉMICA</span><h2>{selectedCourse?.title ?? "Selecciona un curso"}</h2></div></header>
        <input type="hidden" name="courseId" value={selectedCourseId} />
        <div className="certificate-template-grid">
          <label>Título del documento<input name="title" required minLength={5} defaultValue={template?.title ?? "Certificado de aprobación"} /></label>
          <label>Horas académicas<input name="academicHours" required type="number" min="1" max="1000" defaultValue={template?.academic_hours ?? 16} /></label>
          <label>Nombre del firmante<input name="signerName" required defaultValue={template?.signer_name ?? "CEO DE RODOX"} /></label>
          <label>Cargo del firmante<input name="signerRole" required defaultValue={template?.signer_role ?? "CEO DE RODOX"} /></label>
          <label>Nota mínima (%)<input name="minimumScore" required type="number" min="0" max="100" defaultValue={template?.minimum_score ?? 70} /></label>
          <label>Asistencia mínima (%)<input name="minimumAttendance" required type="number" min="0" max="100" defaultValue={template?.minimum_attendance ?? 80} /></label>
        </div>
        <footer><p>Los cambios se reflejan en los certificados de este curso, incluidos los ya emitidos; su código y trazabilidad se conservan.</p><button className="button button--primary" disabled={!selectedCourseId}>Guardar plantilla</button></footer>
      </form>
    </section>
  </main></AppShell>;
}
