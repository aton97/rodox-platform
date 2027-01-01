import { BadgeCheck, ChevronLeft, ExternalLink, History } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell, PageHeading } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ certificateId: string }> };
const eventLabels: Record<string, string> = { issued: "Certificado emitido", revoked: "Certificado anulado", reissued: "Certificado reemitido" };

export default async function CertificateHistoryPage({ params }: Props) {
  const { certificateId } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=/admin/certificates/${certificateId}`);
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  const { data: certificate } = await supabase.from("certificates").select("id,user_id,course_id,cohort_id,serial_number,status,issued_at,revoked_at").eq("id", certificateId).maybeSingle();
  if (!certificate) notFound();
  const [{ data: person }, { data: course }, { data: cohort }, { data: events }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", certificate.user_id).single(),
    supabase.from("courses").select("title").eq("id", certificate.course_id).single(),
    certificate.cohort_id ? supabase.from("cohorts").select("name").eq("id", certificate.cohort_id).single() : Promise.resolve({ data: null }),
    supabase.from("certificate_events").select("id,event_type,actor_id,created_at").eq("certificate_id", certificate.id).order("created_at", { ascending: false }),
  ]);
  const actorIds = [...new Set((events ?? []).map((event) => event.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id,full_name").in("id", actorIds) : { data: [] };
  const actorMap = new Map((actors ?? []).map((actor) => [actor.id, actor.full_name]));
  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace">
    <PageHeading section="Administración / Certificados" title="Historial del certificado" description="Trazabilidad completa de emisión y cambios de estado." action={<Link className="button button--secondary" href="/admin/certificates"><ChevronLeft />Volver</Link>} />
    <section className="certificate-history-layout">
      <article className="certificate-history-summary"><BadgeCheck /><span>{certificate.status === "issued" ? "Vigente" : "Anulado"}</span><h2>{person?.full_name ?? "Estudiante"}</h2><p>{course?.title ?? "Curso"} · {cohort?.name ?? "Sin grupo"}</p><code>{certificate.serial_number}</code><Link className="button button--primary" href={`/certificates/${certificate.serial_number}`} target="_blank">Ver certificado <ExternalLink /></Link></article>
      <article className="certificate-event-log"><header><History /><div><span>REGISTRO OPERATIVO</span><h2>Movimientos</h2></div></header>{events?.length ? <ol>{events.map((event) => <li key={event.id}><i /><div><strong>{eventLabels[event.event_type] ?? event.event_type}</strong><span>{actorMap.get(event.actor_id) ?? "Sistema RODOx"}</span></div><time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(event.created_at))}</time></li>)}</ol> : <p>Este certificado es anterior a la activación del historial operativo.</p>}</article>
    </section>
  </main></AppShell>;
}
