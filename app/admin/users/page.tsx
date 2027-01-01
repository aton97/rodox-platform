import { CirclePlus, Filter, GraduationCap, Search, ShieldCheck, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RoleUpdateForm } from "@/components/admin/role-update-form";
import { AppShell } from "@/components/dashboard/app-shell";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; role?: string; accountCreated?: string; roleUpdated?: string; error?: string }> };
type Profile = { id: string; full_name: string; platform_role: string; created_at: string };
const roleLabel = (role: string) => role === "admin" ? "Administrador" : role === "instructor" ? "Docente" : "Estudiante";

export default async function AdminUsersPage({ searchParams }: Props) {
  const filters = await searchParams; const supabase = await createServerSupabaseClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/users"); const { data: own } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single(); if (own?.platform_role !== "admin") redirect("/learn/courses");
  let query = supabase.from("profiles").select("id,full_name,platform_role,created_at").order("created_at", { ascending: false });
  if (filters.role && ["member", "instructor", "admin"].includes(filters.role)) query = query.eq("platform_role", filters.role); if (filters.q?.trim()) query = query.ilike("full_name", `%${filters.q.trim()}%`);
  const { data, error: profilesError } = await query;
  if (profilesError) { console.error("Admin users query failed", profilesError); throw new Error("No se pudo cargar el directorio de usuarios."); }
  const profiles = (data ?? []) as Profile[];
  const profileIds = profiles.map((profile) => profile.id);
  const { data: memberships, error: membershipsError } = profileIds.length ? await supabase.from("cohort_memberships").select("user_id").eq("status", "active").in("user_id", profileIds) : { data: [], error: null };
  if (membershipsError) { console.error("Admin user memberships query failed", membershipsError); throw new Error("No se pudo cargar el conteo de grupos de los usuarios."); }
  const membershipCount = new Map<string, number>();
  for (const membership of memberships ?? []) membershipCount.set(membership.user_id, (membershipCount.get(membership.user_id) ?? 0) + 1);
  const admin = createSupabaseAdminClient(); const { data: authData } = admin ? await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }) : { data: { users: [] } }; const authById = new Map((authData?.users ?? []).map((account) => [account.id, account]));
  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-users-page">
    <header className="admin-users-heading">
      <span className="admin-users-heading__icon"><Users /></span>
      <div><h1>Gestión de usuarios</h1><p>Administra los usuarios de la plataforma, sus perfiles y permisos.</p></div>
      <div className="admin-users-heading__actions"><span className="admin-users-count"><Users />{profiles.length} {profiles.length === 1 ? "usuario" : "usuarios"}</span><Link className="button button--primary" href="/admin/users/new"><CirclePlus/>Crear usuario</Link></div>
    </header>
    {filters.accountCreated || filters.roleUpdated ? <p className="editor-notice">Operación registrada correctamente.</p> : null}{filters.error ? <p className="studio-message">{filters.error}</p> : null}
    <section className="admin-directory"><form className="admin-directory__filters admin-users-filters"><label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar por nombre"/></label><select name="role" defaultValue={filters.role ?? ""} aria-label="Filtrar por perfil"><option value="">Todos los perfiles</option><option value="member">Estudiantes</option><option value="instructor">Docentes</option><option value="admin">Administradores</option></select><button className="button button--primary"><Filter />Filtrar</button></form>
      {profiles.length ? <div className="admin-table-wrap"><table className="admin-course-table admin-users-table"><thead><tr><th>Usuario</th><th>Perfil</th><th>Estado</th><th>Grupos</th><th>Último acceso</th><th>Acción</th></tr></thead><tbody>{profiles.map((profile) => { const account = authById.get(profile.id); const name = profile.full_name || "Miembro RODOx"; const Icon = profile.platform_role === "admin" ? ShieldCheck : profile.platform_role === "instructor" ? UserRound : GraduationCap; return <tr key={profile.id}><td><div className="admin-user-identity"><span className={`admin-user-avatar admin-user-avatar--${profile.platform_role}`}><Icon/></span><div><strong>{name}</strong><small>{account?.email ?? "Correo no disponible"}</small></div></div></td><td><span className={`admin-status admin-user-role admin-status--${profile.platform_role}`}><Icon />{roleLabel(profile.platform_role)}</span></td><td><span className="admin-status admin-user-active">Activo</span></td><td>{membershipCount.get(profile.id) ?? 0}</td><td><time>{account?.last_sign_in_at ? new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(account.last_sign_in_at)) : "Sin ingreso"}</time></td><td><RoleUpdateForm profileId={profile.id} currentRole={profile.platform_role} personName={name}/></td></tr>; })}</tbody></table></div> : <div className="campus-empty"><Users/><strong>No encontramos usuarios</strong><p>Ajusta los filtros o registra una persona.</p></div>}
    </section>
  </main></AppShell>;
}
