import { Filter, Inbox, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; type?: string }> };
type Lead = { id: string; full_name: string; email: string; whatsapp: string | null; profile_type: string; interests: string | null; message: string | null; created_at: string };

const LIMIT = 500;
const typeLabels: Record<string, string> = { learner: "Quiere aprender", instructor: "Quiere enseñar" };

export default async function AdminLeadsPage({ searchParams }: Props) {
  const filters = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/leads");
  const { data: own } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (own?.platform_role !== "admin") redirect("/learn/courses");

  let query = supabase.from("interest_leads").select("id,full_name,email,whatsapp,profile_type,interests,message,created_at").order("created_at", { ascending: false }).limit(LIMIT);
  if (filters.type && typeLabels[filters.type]) query = query.eq("profile_type", filters.type);
  const { data, error } = await query;
  if (error) throw new Error(`No se pudieron cargar los interesados: ${error.message}`);
  const term = filters.q?.trim().toLocaleLowerCase("es");
  const leads = ((data ?? []) as Lead[]).filter((lead) => !term || `${lead.full_name} ${lead.email} ${lead.whatsapp} ${lead.interests}`.toLocaleLowerCase("es").includes(term));

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-leads-page">
    <AdminManagementHeading icon={<Inbox/>} title="Interesados" description="Personas que dejaron sus datos en la web pública."/>
    <section className="admin-directory">
      <form className="admin-directory__filters">
        <label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar por nombre, contacto o curso"/></label>
        <select name="type" defaultValue={filters.type ?? ""} aria-label="Filtrar por interés"><option value="">Todos</option>{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <button className="button button--primary"><Filter/>Filtrar</button><span>{leads.length} {leads.length === 1 ? "persona" : "personas"}</span>
      </form>
      {leads.length ? <div className="admin-table-wrap"><table className="admin-course-table">
        <thead><tr><th>Persona</th><th>WhatsApp</th><th>Interés</th><th>Mensaje</th><th>Fecha</th></tr></thead>
        <tbody>{leads.map((lead) => <tr key={lead.id}>
          <td><span className="admin-table-detail"><strong>{lead.full_name}</strong><small><a href={`mailto:${lead.email}`}>{lead.email}</a></small></span></td>
          <td>{lead.whatsapp || "—"}</td>
          <td><span className="admin-table-detail">{lead.interests || "Sin especificar"}<small>{typeLabels[lead.profile_type]}</small></span></td>
          <td className="admin-leads-message">{lead.message || "—"}</td>
          <td><time>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(lead.created_at))}</time></td>
        </tr>)}</tbody>
      </table></div> : <div className="campus-empty"><Inbox/><strong>No hay interesados para mostrar</strong><p>Aquí aparecerán quienes completen el formulario de la web.</p></div>}
      {(data?.length ?? 0) === LIMIT ? <p className="admin-form-note">Se muestran los {LIMIT} registros más recientes.</p> : null}
    </section>
  </main></AppShell>;
}
