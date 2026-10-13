import { BadgeCheck, BookOpen, CalendarDays, CircleHelp, ClipboardCheck, MessageCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell, PageHeading } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const guides = [
  { href: "/learn/courses", icon: BookOpen, title: "Acceder a un curso", text: "Abre Mis cursos y selecciona el curso asignado para consultar su aula." },
  { href: "/learn/calendar", icon: CalendarDays, title: "Ingresar a una clase", text: "Consulta el Calendario y usa el enlace de la clase programada." },
  { href: "/learn/activities", icon: ClipboardCheck, title: "Revisar actividades", text: "Encuentra las tareas publicadas, sus fechas y el estado de cada entrega." },
  { href: "/learn/certificates", icon: BadgeCheck, title: "Consultar certificados", text: "Visualiza, descarga y verifica los certificados emitidos a tu nombre." },
];

export default async function StudentHelpPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/learn/help");
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
  const supportMessage = encodeURIComponent(`Hola, necesito ayuda con mi cuenta RODOx (${user.email ?? "estudiante"}).`);
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${supportMessage}` : null;

  return <AppShell space="learn" userEmail={user.email}><main className="learn-page student-module-page student-help-page">
    <PageHeading section="Aula virtual · Ayuda" title="Centro de ayuda" description="Resuelve rápidamente las dudas más frecuentes sobre el uso de tu aula virtual."/>
    <section className="student-help-grid">{guides.map(({ href, icon: Icon, title, text }) => <Link href={href} key={href}><Icon/><div><h2>{title}</h2><p>{text}</p></div></Link>)}</section>
    <section className="student-help-note"><ShieldCheck/><div><span>Soporte académico</span><h2>¿Tienes un problema con tu cuenta o matrícula?</h2><p>Indica el correo con el que ingresas, el nombre del curso y una descripción breve del problema. Nunca compartas tu contraseña ni códigos de acceso.</p></div>{whatsappUrl ? <a className="button button--primary" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle/>Contactar por WhatsApp</a> : <small>El canal de WhatsApp será visible cuando administración lo configure.</small>}</section>
    <section className="student-help-faq"><div><CircleHelp/><h2>Preguntas frecuentes</h2></div>
      <details><summary>¿Por qué no veo un curso?</summary><p>El curso aparece cuando administración confirma tu matrícula y el grupo se encuentra habilitado. Si ya recibiste confirmación, cierra sesión e ingresa nuevamente.</p></details>
      <details><summary>¿Por qué no aparece una clase en el calendario?</summary><p>La clase debe pertenecer a uno de tus grupos. Revisa el rango de fechas y el filtro por curso; las clases canceladas permanecen visibles con su estado.</p></details>
      <details><summary>¿Cómo ingreso a una clase en vivo?</summary><p>Abre Calendario o la pestaña Clases del aula. El botón Ingresar estará disponible cuando la clase tenga un enlace autorizado.</p></details>
      <details><summary>¿Puedo modificar una actividad entregada?</summary><p>Puedes reemplazar el enlace mientras la actividad continúe abierta y el docente todavía no haya revisado la entrega.</p></details>
      <details><summary>¿Dónde encuentro mi certificado?</summary><p>En Certificados aparecen únicamente los documentos vigentes emitidos a tu nombre. Desde allí puedes verlos, descargarlos y copiar su código de verificación.</p></details>
      <details><summary>¿Qué hago si un material no abre?</summary><p>Comprueba tu conexión e intenta nuevamente. Si el recurso continúa inaccesible, comunica el curso, unidad y nombre del material a soporte.</p></details>
    </section>
  </main></AppShell>;
}
