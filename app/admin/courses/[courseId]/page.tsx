import { BookOpen, CalendarDays, CheckCircle2, ChevronDown, CirclePlus, Clock3, ExternalLink, EyeOff, FilePlus2, Layers3, Pencil, Users, Video } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createAdminCohort, createAdminLesson, createAdminLiveSession, createAdminModule, hideAdminCourse, publishAdminCourse, updateAdminCourse } from "@/app/admin/actions";
import { AppShell } from "@/components/dashboard/app-shell";
import { CenteredModal } from "@/components/ui/centered-modal";
import { formatPrice } from "@/lib/catalog/courses";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ courseId: string }>; searchParams: Promise<{ error?: string; saved?: string; created?: string; tab?: string }> };
type Lesson = { id: string; title: string; position: number };
type Module = { id: string; title: string; position: number; lessons: Lesson[] };
type Session = { id: string; title: string; starts_at: string; ends_at: string };
type Cohort = { id: string; name: string; status: string; capacity: number; starts_at: string; ends_at: string; cohort_memberships: { count: number }[]; live_sessions: Session[] };

const statusText = (status: string) => status === "approved" ? "Publicado" : status === "pending" ? "En revisión" : status === "rejected" ? "Con cambios" : "Borrador";

export default async function AdminCourseSetupPage({ params, searchParams }: Props) {
  const { courseId } = await params;
  const notice = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=/admin/courses/${courseId}`);
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  const { data: course, error: courseError } = await supabase.from("courses")
    .select("id,slug,title,summary,level,price_cents,list_price_cents,moderation_status,instructor_id,modules(id,title,position,lessons(id,title,position)),cohorts(id,name,status,capacity,starts_at,ends_at,cohort_memberships(count),live_sessions(id,title,starts_at,ends_at))")
    .eq("cohorts.cohort_memberships.status", "active")
    .eq("id", courseId)
    .order("position", { referencedTable: "modules" })
    .order("position", { referencedTable: "modules.lessons" })
    .single();
  if (courseError) throw new Error(`No se pudo cargar la ficha administrativa del curso: ${courseError.message}`);
  if (!course) notFound();
  const modules = (course.modules ?? []) as Module[];
  const cohorts = (course.cohorts ?? []) as Cohort[];
  const activeTab = notice.tab === "grupos" || notice.tab === "cronograma" ? notice.tab : "programa";
  const tabHref = (tab: "programa" | "grupos" | "cronograma") => `/admin/courses/${course.id}?tab=${tab}`;

  return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-course-editor">
    <section className="admin-course-hero">
      <div className="admin-course-hero__crumbs"><Link href="/admin/courses">Cursos</Link><span>/</span><span>{course.title}</span></div>
      <div className="admin-course-hero__body"><span className="admin-course-symbol"><BookOpen/></span><div><h1>{course.title}</h1><p>{course.summary}</p><small>{course.level} · {course.price_cents ? formatPrice(course.price_cents, "PEN") : "Precio sin definir"}</small><b className={`admin-status admin-status--${course.moderation_status}`}>{statusText(course.moderation_status)}</b></div>{course.moderation_status!=="approved"?<form action={publishAdminCourse} className="admin-course-publish"><input type="hidden" name="courseId" value={course.id}/><button className="button" type="submit">Publicar curso</button><small>Lo muestra en la web pública con sus grupos en inscripción.</small></form>:<form action={hideAdminCourse} className="admin-course-publish"><input type="hidden" name="courseId" value={course.id}/><span className="admin-course-published"><CheckCircle2/>Curso publicado</span><button className="admin-course-link" type="submit"><EyeOff/>Ocultar de la web</button></form>}</div>
      <div className="admin-course-hero__tools"><CenteredModal triggerLabel="Editar ficha y precio" triggerIcon={<Pencil/>} title="Editar ficha del curso" description="Estos datos aparecen en la web pública y en el aula." closeLabel="Cerrar edición del curso" headerIcon={<BookOpen/>}><form className="teacher-modal-form admin-program-modal-form" action={updateAdminCourse}><input type="hidden" name="courseId" value={course.id}/><label className="teacher-modal-form__wide">Título<input name="title" defaultValue={course.title} required minLength={5} maxLength={140}/></label><label className="teacher-modal-form__wide">Descripción<textarea name="summary" rows={4} defaultValue={course.summary} required minLength={20} maxLength={600}/></label><label>Nivel<select name="level" defaultValue={course.level}><option>Básico</option><option>Intermedio</option><option>Avanzado</option></select></label><label>Precio (S/)<input name="price" type="number" min={0} max={100000} step="0.01" defaultValue={course.price_cents ? course.price_cents / 100 : ""} placeholder="Vacío: «Consulta el precio»"/></label><label className="teacher-modal-form__wide">Precio regular (S/), opcional<input name="listPrice" type="number" min={0} max={100000} step="0.01" defaultValue={course.list_price_cents ? course.list_price_cents / 100 : ""} placeholder="Se muestra tachado junto al precio"/></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><Pencil/>Guardar ficha</button></footer></form></CenteredModal>{course.moderation_status === "approved" ? <Link className="admin-course-link" href={`/courses/${course.slug}`} target="_blank"><ExternalLink/>Ver en la web</Link> : null}</div>
    </section>

    <nav className="admin-course-tabs" aria-label="Secciones del curso">
      <Link href={tabHref("programa")} className={activeTab === "programa" ? "active" : undefined} aria-current={activeTab === "programa" ? "page" : undefined}>Programa</Link>
      <Link href={tabHref("grupos")} className={activeTab === "grupos" ? "active" : undefined} aria-current={activeTab === "grupos" ? "page" : undefined}>Grupos ({cohorts.length})</Link>
      <Link href={tabHref("cronograma")} className={activeTab === "cronograma" ? "active" : undefined} aria-current={activeTab === "cronograma" ? "page" : undefined}>Cronograma</Link>
    </nav>
    {notice.error ? <p className="studio-message">{notice.error}</p> : null}
    {notice.saved || notice.created ? <p className="editor-notice"><CheckCircle2/>Configuración guardada correctamente.</p> : null}

    {activeTab === "programa" ? <section className="admin-editor-section" id="programa">
      <header><div><span className="eyebrow">Programa académico</span><h2>Unidades y clases</h2><p>Organiza el sílabo que verá el estudiante dentro de su aula.</p></div><CenteredModal triggerLabel="Agregar unidad" triggerIcon={<CirclePlus/>} title="Nueva unidad" description="Completa la información para crear una nueva unidad." closeLabel="Cerrar nueva unidad" headerIcon={<FilePlus2/>}><form className="teacher-modal-form admin-program-modal-form" action={createAdminModule}><input type="hidden" name="courseId" value={course.id}/><label className="teacher-modal-form__wide">Nombre de la unidad<input name="title" required minLength={3} maxLength={140} placeholder="Ej. Fundamentos de bases de datos" autoFocus/></label><label className="teacher-modal-form__wide">Descripción<textarea name="description" rows={4} maxLength={1000} placeholder="Describe brevemente el contenido de esta unidad."/></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><CirclePlus/>Crear unidad</button></footer></form></CenteredModal></header>
      <div className="admin-program-list">{modules.map((module, index) => <details key={module.id} open={index === 0}>
        <summary><span>{String(module.position).padStart(2, "0")}</span><div><strong>Unidad {module.position} · {module.title}</strong><small>{module.lessons.length} {module.lessons.length === 1 ? "clase" : "clases"}</small></div><ChevronDown/></summary>
        <div className="admin-session-list">{module.lessons.map((lesson) => <article key={lesson.id}><span>{lesson.position}</span><strong>{lesson.title}</strong><CheckCircle2/></article>)}
          {!module.lessons.length ? <p>Aún no hay clases en esta unidad.</p> : null}
          <div className="admin-add-session-trigger"><CenteredModal triggerLabel="Nueva clase" triggerIcon={<CirclePlus/>} title="Nueva clase" description="Completa la información para crear una nueva clase." closeLabel="Cerrar nueva clase" headerIcon={<BookOpen/>}><form className="teacher-modal-form admin-program-modal-form" action={createAdminLesson}><input type="hidden" name="courseId" value={course.id}/><input type="hidden" name="moduleId" value={module.id}/><label className="teacher-modal-form__wide">Título<input name="title" required minLength={3} maxLength={160} placeholder="Ej. Conceptos básicos de programación" autoFocus/></label><label className="teacher-modal-form__wide">Descripción<textarea name="description" rows={4} maxLength={1500} placeholder="Describe brevemente los contenidos de esta clase."/></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><CirclePlus/>Crear clase</button></footer></form></CenteredModal></div>
        </div>
      </details>)}</div>
      {!modules.length ? <div className="campus-empty"><Layers3/><strong>El programa aún está vacío</strong><p>Agrega la primera unidad para comenzar.</p></div> : null}
    </section> : null}

    {activeTab === "grupos" ? <section className="admin-editor-section" id="grupos">
      <header><div><span className="eyebrow">Ediciones del curso</span><h2>Grupos</h2><p>Define fechas, capacidad y estado para cada edición.</p></div><CenteredModal triggerLabel="Crear grupo" triggerIcon={<CirclePlus/>} title="Nuevo grupo" description="Completa la información para crear un nuevo grupo." closeLabel="Cerrar nuevo grupo" headerIcon={<Users/>}><form className="teacher-modal-form admin-group-modal-form" action={createAdminCohort}><input type="hidden" name="courseId" value={course.id}/><label>Nombre<input name="name" required minLength={3} maxLength={120} placeholder="Grupo agosto 2026" autoFocus/></label><label>Periodo académico<input name="period" required maxLength={40} placeholder="Ej. 2026-II"/></label><label>Sección<input name="section" required maxLength={80} placeholder="Ej. Sección A"/></label><label>Días y horario<input name="scheduleText" required maxLength={160} placeholder="Lun. y Mié. · 7:00 p. m."/></label><label>Inicio<input name="startsAt" type="datetime-local" required/></label><label>Fin<input name="endsAt" type="datetime-local" required/></label><label>Vacantes<input name="capacity" type="number" min="1" max="500" defaultValue="20" required/></label><label>Estado<select name="status" defaultValue="open"><option value="draft">Borrador</option><option value="open">Inscripciones abiertas</option><option value="in_progress">En curso</option></select></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><CirclePlus/>Crear grupo</button></footer></form></CenteredModal></header>
      <div className="admin-group-list">{cohorts.map((cohort) => <article key={cohort.id}><span><Users/></span><div><strong>{cohort.name}</strong><small>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(cohort.starts_at))} — {new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(cohort.ends_at))}</small></div><b>{cohort.cohort_memberships?.[0]?.count ?? 0}/{cohort.capacity} estudiantes</b><em className={`admin-status admin-status--${cohort.status}`}>{cohort.status === "in_progress" ? "En curso" : cohort.status === "open" ? "Inscripciones" : "Borrador"}</em></article>)}</div>
      {!cohorts.length ? <div className="campus-empty"><Users/><strong>No hay grupos creados</strong><p>Crea una edición para habilitar matrículas y clases en vivo.</p></div> : null}
    </section> : null}

    {activeTab === "cronograma" ? <section className="admin-editor-section" id="cronograma">
      <header><div><span className="eyebrow">Clases en vivo</span><h2>Cronograma</h2><p>Programa las clases y agrega el enlace correspondiente de Google Meet.</p></div>{cohorts.length ? <CenteredModal triggerLabel="Programar clase" triggerIcon={<CirclePlus/>} title="Programar clase" description="Completa la información para programar una nueva clase." closeLabel="Cerrar programación de clase" headerIcon={<Video/>}><form className="teacher-modal-form admin-group-modal-form admin-schedule-modal-form" action={createAdminLiveSession}><input type="hidden" name="courseId" value={course.id}/><label>Grupo<select name="cohortId" required defaultValue="" autoFocus><option value="" disabled>Selecciona un grupo</option>{cohorts.map((cohort) => <option value={cohort.id} key={cohort.id}>{cohort.name}</option>)}</select></label><label>Unidad<select name="moduleId" defaultValue=""><option value="">Sin unidad</option>{modules.map((module) => <option value={module.id} key={module.id}>{module.title}</option>)}</select></label><label className="teacher-modal-form__wide">Título<input name="title" required minLength={3} maxLength={160} placeholder="Escribe el título de la clase"/></label><label>Inicio<input name="startsAt" type="datetime-local" required/></label><label>Fin<input name="endsAt" type="datetime-local" required/></label><label className="teacher-modal-form__wide">Google Meet<input name="meetUrl" type="url" required placeholder="https://meet.google.com/abc-defg-hij"/></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" type="submit"><Video/>Programar clase</button></footer></form></CenteredModal> : null}</header>
      <div className="admin-schedule-list">{cohorts.flatMap((cohort) => cohort.live_sessions.map((session) => <article key={session.id}><span><CalendarDays/></span><div><small>{cohort.name}</small><strong>{session.title}</strong></div><time><Clock3/>{new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(session.starts_at))}</time></article>))}</div>
      {!cohorts.length ? <div className="campus-empty"><Users/><strong>Crea primero un grupo</strong><p>Las clases deben pertenecer a una edición del curso.</p></div> : cohorts.every((cohort) => !cohort.live_sessions.length) ? <div className="campus-empty"><CalendarDays/><strong>No hay clases programadas</strong><p>Usa “Programar clase” para crear la primera clase.</p></div> : null}
    </section> : null}
  </main></AppShell>;
}
