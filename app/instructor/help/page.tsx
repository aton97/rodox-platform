import { BookOpen, CircleHelp, Mail } from "lucide-react";
import { redirect } from "next/navigation";
import { AppShell, PageHeading } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function InstructorHelpPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/instructor/help");
  return <AppShell space="studio" userEmail={user.email}><main className="studio-page teacher-global-page">
    <PageHeading section="Soporte docente" title="Ayuda" description="Encuentra orientación para gestionar tus aulas asignadas."/>
    <section className="teacher-help-grid"><article><BookOpen/><div><h2>Gestión del aula</h2><p>Las unidades y clases son definidas por coordinación. Como docente puedes publicar recursos, actividades, avisos y registrar asistencia.</p></div></article><article><CircleHelp/><div><h2>¿Tienes un inconveniente?</h2><p>Indica el curso, grupo y acción que estabas realizando para que soporte pueda ayudarte con mayor rapidez.</p></div></article><article><Mail/><div><h2>Coordinación académica</h2><p>Solicita a administración cualquier cambio de programa, fechas, matrícula o asignación docente.</p></div></article></section>
  </main></AppShell>;
}
