import { ArrowLeft, CirclePlus, ShieldCheck, UserRoundCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminCourse } from "@/app/admin/actions";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ error?: string }> };

export default async function AdminNewCoursePage({ searchParams }: Props) {
  const { error } = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/courses/new");
  const { data: ownProfile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (ownProfile?.platform_role !== "admin") redirect("/learn/courses");
  const { data: instructors } = await supabase.from("profiles").select("id,full_name,platform_role").eq("platform_role", "instructor").order("full_name");

  return <AppShell space="admin" userEmail={user.email}><main className="new-course-page admin-workspace">
    <Link className="context-back" href="/admin/courses"><ArrowLeft/>Volver al catálogo</Link>
    <header className="new-course-heading"><h1>Crear curso</h1><p>Configura la información principal del curso y asigna un responsable.</p></header>
    <div className="new-course-layout"><form className="course-creation-form" action={createAdminCourse}>
      <div className="form-section-heading"><span>01</span><div><h2>Información y responsable</h2><p>Estos datos formarán la base del curso y su aula virtual.</p></div></div>
      {error ? <p className="studio-message">{error}</p> : null}
      <label><span className="course-field-label">Título del curso <b>*</b></span><input name="title" required minLength={5} maxLength={90} placeholder="Ej. Excel Intermedio" autoFocus/></label>
      <label><span className="course-field-label">Descripción <b>*</b></span><textarea name="summary" required minLength={20} maxLength={280} rows={5} placeholder="Describe el resultado concreto que alcanzará el estudiante."/></label>
      <label><span className="course-field-label">Nivel <b>*</b></span><select name="level" defaultValue="Básico"><option>Básico</option><option>Intermedio</option><option>Avanzado</option></select></label>
      <label><span className="course-field-label">Docente asignado <b>*</b></span><select name="instructorId" required><option value="">Selecciona un docente</option>{instructors?.map((instructor) => <option value={instructor.id} key={instructor.id}>{instructor.full_name || "Docente RODOx"}</option>)}</select><span className="course-field-help">Solo aparecerán perfiles configurados como instructor.</span></label>
      <div className="form-actions"><Link className="button button--secondary" href="/admin/courses">Cancelar</Link><button className="button button--primary"><CirclePlus/>Crear y asignar</button></div>
    </form><aside className="creation-guide"><ShieldCheck/><span className="eyebrow">Responsabilidades claras</span><h2>Administración controla el curso</h2><ul><li><ShieldCheck/><div><strong>Administrador</strong><span>Crea, configura, asigna, programa y define precios.</span></div></li><li><UserRoundCheck/><div><strong>Docente</strong><span>Sube materiales, grabaciones de YouTube y avisos.</span></div></li></ul></aside></div>
  </main></AppShell>;
}
