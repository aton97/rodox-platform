import { Bell, Building2, CheckCircle2, Clock3, GraduationCap, KeyRound, LockKeyhole, Mail, MapPin, Phone, Save, Settings, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { updateAcademicSettings, updateAdminProfileSettings, updateInstitutionSettings, updateNotificationSettings } from "@/app/admin/actions";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type SettingsTab = "profile" | "institution" | "academic" | "notifications" | "security";
type Props = { searchParams: Promise<{ tab?: string; saved?: string; error?: string }> };
type PlatformSettings = {
  institution_name: string; institution_email: string; institution_phone: string; institution_address: string; timezone: string; locale: string;
  default_group_capacity: number; default_class_duration_minutes: number; minimum_attendance_percent: number; passing_grade: number; allow_late_submissions: boolean;
  notify_new_enrollment: boolean; notify_class_changes: boolean; notify_pending_submissions: boolean; notify_certificate_issued: boolean;
};

const tabs: { id: SettingsTab; label: string; description: string; icon: typeof Settings }[] = [
  { id: "profile", label: "Perfil", description: "Tu información administrativa", icon: UserRound },
  { id: "institution", label: "Institución", description: "Datos generales de RODOx", icon: Building2 },
  { id: "academic", label: "Académica", description: "Valores predeterminados", icon: GraduationCap },
  { id: "notifications", label: "Notificaciones", description: "Alertas de operación", icon: Bell },
  { id: "security", label: "Seguridad", description: "Acceso y contraseña", icon: ShieldCheck },
];

export default async function AdminSettingsPage({ searchParams }: Props) {
  const params = await searchParams;
  const activeTab = tabs.some((tab) => tab.id === params.tab) ? params.tab as SettingsTab : "profile";
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/settings");
  const [{ data: profile }, { data: settings, error: settingsError }] = await Promise.all([
    supabase.from("profiles").select("full_name,platform_role").eq("id", user.id).single(),
    supabase.from("platform_settings").select("institution_name,institution_email,institution_phone,institution_address,timezone,locale,default_group_capacity,default_class_duration_minutes,minimum_attendance_percent,passing_grade,allow_late_submissions,notify_new_enrollment,notify_class_changes,notify_pending_submissions,notify_certificate_issued").eq("id", "default").single(),
  ]);
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  if (settingsError || !settings) throw new Error("No se pudo cargar la configuración de la plataforma.");
  const platform = settings as PlatformSettings;

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-settings-page">
    <AdminManagementHeading icon={<Settings />} title="Configuración" description="Administra los datos generales, preferencias académicas y seguridad de la plataforma." />
    <section className="admin-settings-layout">
      <nav className="admin-settings-tabs" aria-label="Secciones de configuración">
        {tabs.map(({ id, label, description, icon: Icon }) => <Link key={id} href={`/admin/settings?tab=${id}`} className={activeTab === id ? "is-active" : ""} aria-current={activeTab === id ? "page" : undefined}>
          <span><Icon /></span><div><strong>{label}</strong><small>{description}</small></div>
        </Link>)}
      </nav>
      <div className="admin-settings-content">
        {params.saved ? <p className="admin-settings-feedback admin-settings-feedback--success"><CheckCircle2 />{params.saved}</p> : null}
        {params.error ? <p className="admin-settings-feedback admin-settings-feedback--error"><ShieldCheck />{params.error}</p> : null}

        {activeTab === "profile" ? <SettingsPanel eyebrow="Cuenta administradora" title="Perfil personal" description="Mantén actualizado el nombre que se muestra en la administración." icon={<UserRound />}>
          <form action={updateAdminProfileSettings} className="admin-settings-form">
            <label className="admin-settings-field"><span>Nombre completo</span><div><UserRound /><input name="fullName" defaultValue={profile.full_name ?? ""} required minLength={3} maxLength={100} /></div></label>
            <label className="admin-settings-field"><span>Correo de acceso</span><div><Mail /><input value={user.email ?? ""} readOnly aria-readonly="true" /></div><small>El correo de acceso se gestiona desde Seguridad.</small></label>
            <div className="admin-settings-summary"><ShieldCheck /><div><strong>Perfil administrador</strong><p>Este perfil puede configurar la plataforma y administrar la operación académica.</p></div></div>
            <SettingsFooter />
          </form>
        </SettingsPanel> : null}

        {activeTab === "institution" ? <SettingsPanel eyebrow="Identidad de la plataforma" title="Información institucional" description="Estos datos identifican a la organización en comunicaciones y documentos." icon={<Building2 />}>
          <form action={updateInstitutionSettings} className="admin-settings-form admin-settings-form--two-columns">
            <label className="admin-settings-field admin-settings-field--wide"><span>Nombre de la institución</span><div><Building2 /><input name="institutionName" defaultValue={platform.institution_name} required maxLength={120} /></div></label>
            <label className="admin-settings-field"><span>Correo institucional</span><div><Mail /><input name="institutionEmail" type="email" defaultValue={platform.institution_email} placeholder="contacto@rodox.edu" /></div></label>
            <label className="admin-settings-field"><span>Teléfono</span><div><Phone /><input name="institutionPhone" defaultValue={platform.institution_phone} placeholder="+51 999 999 999" maxLength={30} /></div></label>
            <label className="admin-settings-field admin-settings-field--wide"><span>Dirección</span><div><MapPin /><input name="institutionAddress" defaultValue={platform.institution_address} placeholder="Ciudad, región y país" maxLength={180} /></div></label>
            <label className="admin-settings-field"><span>Zona horaria</span><div><Clock3 /><select name="timezone" defaultValue={platform.timezone}><option value="America/Lima">Lima (UTC-5)</option><option value="America/Bogota">Bogotá (UTC-5)</option><option value="America/Mexico_City">Ciudad de México</option><option value="America/Santiago">Santiago</option><option value="Europe/Madrid">Madrid</option></select></div></label>
            <label className="admin-settings-field"><span>Idioma y región</span><div><Settings /><select name="locale" defaultValue={platform.locale}><option value="es-PE">Español (Perú)</option><option value="es-CO">Español (Colombia)</option><option value="es-MX">Español (México)</option><option value="es-CL">Español (Chile)</option><option value="es-ES">Español (España)</option></select></div></label>
            <SettingsFooter />
          </form>
        </SettingsPanel> : null}

        {activeTab === "academic" ? <SettingsPanel eyebrow="Operación académica" title="Valores predeterminados" description="Define los valores iniciales usados al crear grupos, clases y evaluaciones." icon={<GraduationCap />}>
          <form action={updateAcademicSettings} className="admin-settings-form admin-settings-form--two-columns">
            <label className="admin-settings-field"><span>Capacidad por grupo</span><div><GraduationCap /><input name="defaultGroupCapacity" type="number" min="1" max="500" defaultValue={platform.default_group_capacity} /></div><small>Podrás modificarla al crear cada grupo.</small></label>
            <label className="admin-settings-field"><span>Duración de clase</span><div><Clock3 /><input name="defaultClassDurationMinutes" type="number" min="15" max="480" step="15" defaultValue={platform.default_class_duration_minutes} /></div><small>Valor expresado en minutos.</small></label>
            <label className="admin-settings-field"><span>Asistencia mínima</span><div><CheckCircle2 /><input name="minimumAttendancePercent" type="number" min="0" max="100" defaultValue={platform.minimum_attendance_percent} /></div><small>Porcentaje requerido para completar el curso.</small></label>
            <label className="admin-settings-field"><span>Nota aprobatoria</span><div><GraduationCap /><input name="passingGrade" type="number" min="0" max="20" step="0.5" defaultValue={platform.passing_grade} /></div><small>Escala configurada de 0 a 20.</small></label>
            <label className="admin-settings-toggle admin-settings-field--wide"><input type="checkbox" name="allowLateSubmissions" defaultChecked={platform.allow_late_submissions} /><span aria-hidden="true" /><div><strong>Permitir entregas fuera de fecha</strong><small>Los docentes podrán recibir actividades después del cierre establecido.</small></div></label>
            <SettingsFooter />
          </form>
        </SettingsPanel> : null}

        {activeTab === "notifications" ? <SettingsPanel eyebrow="Alertas administrativas" title="Notificaciones" description="Selecciona qué novedades operativas deben notificarse al administrador." icon={<Bell />}>
          <form action={updateNotificationSettings} className="admin-settings-form admin-settings-notifications">
            <NotificationToggle name="notifyNewEnrollment" title="Nueva matrícula" description="Recibir una alerta cuando se matricule un estudiante." defaultChecked={platform.notify_new_enrollment} />
            <NotificationToggle name="notifyClassChanges" title="Cambios en clases" description="Avisar cuando una clase sea reprogramada o cancelada." defaultChecked={platform.notify_class_changes} />
            <NotificationToggle name="notifyPendingSubmissions" title="Entregas pendientes" description="Mostrar recordatorios sobre actividades próximas a vencer." defaultChecked={platform.notify_pending_submissions} />
            <NotificationToggle name="notifyCertificateIssued" title="Emisión de certificados" description="Confirmar cada certificado emitido o anulado." defaultChecked={platform.notify_certificate_issued} />
            <SettingsFooter />
          </form>
        </SettingsPanel> : null}

        {activeTab === "security" ? <SettingsPanel eyebrow="Protección de la cuenta" title="Seguridad y acceso" description="Revisa tu cuenta y administra la contraseña de acceso." icon={<ShieldCheck />}>
          <div className="admin-settings-security">
            <article><span><Mail /></span><div><small>Correo de acceso</small><strong>{user.email}</strong><p>{user.email_confirmed_at ? "Correo verificado" : "Verificación pendiente"}</p></div><CheckCircle2 /></article>
            <article><span><KeyRound /></span><div><small>Contraseña</small><strong>Protege tu cuenta</strong><p>Utiliza una contraseña única y actualízala de forma periódica.</p></div><Link className="button button--secondary" href="/auth/update-password"><LockKeyhole />Cambiar contraseña</Link></article>
            <aside><ShieldCheck /><div><strong>Sesión protegida</strong><p>El acceso a Configuración está restringido a perfiles administradores y cada cambio se valida en el servidor.</p></div></aside>
          </div>
        </SettingsPanel> : null}
      </div>
    </section>
  </main></AppShell>;
}

function SettingsPanel({ eyebrow, title, description, icon, children }: { eyebrow: string; title: string; description: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <section className="admin-settings-panel"><header><span>{icon}</span><div><small>{eyebrow}</small><h2>{title}</h2><p>{description}</p></div></header>{children}</section>;
}

function SettingsFooter() { return <footer className="admin-settings-actions"><button className="button button--primary" type="submit"><Save />Guardar cambios</button></footer>; }

function NotificationToggle({ name, title, description, defaultChecked }: { name: string; title: string; description: string; defaultChecked: boolean }) {
  return <label className="admin-settings-toggle"><input type="checkbox" name={name} defaultChecked={defaultChecked} /><span aria-hidden="true" /><div><strong>{title}</strong><small>{description}</small></div></label>;
}
