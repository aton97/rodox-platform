import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, List, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Assignment = { cohort_id: string; cohorts: { name: string; course_id: string; courses: { title: string } } };
type Session = {
  id: string;
  cohort_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  meet_url: string;
  status: "scheduled" | "completed" | "cancelled";
};
type CalendarEvent = Session & { groupName: string; courseTitle: string; startsAt: Date; endsAt: Date };
type CalendarQuery = { week?: string; course?: string; view?: string };

const TIME_ZONE = "America/Lima";
const dayLabel = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "2-digit", timeZone: TIME_ZONE });
const longDayLabel = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const monthLabel = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: TIME_ZONE });
const timeLabel = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
const limaMinutes = (value: Date) => { const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }).formatToParts(value).filter((part) => part.type !== "literal").map((part) => [part.type, part.value])); return Number(parts.hour) * 60 + Number(parts.minute); };

function dateKey(value: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE }).formatToParts(value).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function limaMidnight(date: string) {
  return new Date(`${date}T05:00:00.000Z`);
}

function validWeek(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = limaMidnight(value);
  return !Number.isNaN(parsed.valueOf()) && dateKey(parsed) === value ? parsed : null;
}

function safeMeetUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function statusLabel(status: Session["status"]) {
  return status === "cancelled" ? "Cancelada" : status === "completed" ? "Finalizada" : "Programada";
}

export default async function InstructorCalendarPage({ searchParams }: { searchParams: Promise<CalendarQuery> }) {
  const query = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/instructor/calendar");

  const { data: rawAssignments, error: assignmentError } = await supabase.from("cohort_instructors").select("cohort_id,cohorts!inner(name,course_id,courses!inner(title))").eq("user_id", user.id);
  if (assignmentError) throw new Error("No se pudieron cargar los grupos asignados.");
  const assignments = (rawAssignments ?? []) as unknown as Assignment[];
  const courses = [...new Map(assignments.map((item) => [item.cohorts.course_id, { id: item.cohorts.course_id, title: item.cohorts.courses.title }])).values()].sort((a, b) => a.title.localeCompare(b.title, "es"));
  const selectedCourse = courses.some((course) => course.id === query.course) ? query.course ?? "" : "";
  const cohortIds = assignments.filter((item) => !selectedCourse || item.cohorts.course_id === selectedCourse).map((item) => item.cohort_id);

  const today = new Date();
  const anchor = validWeek(query.week) ?? limaMidnight(dateKey(today));
  const weekStart = new Date(anchor);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000);
  const days = Array.from({ length: 7 }, (_, index) => new Date(weekStart.getTime() + index * 86_400_000));
  const previousWeek = new Date(weekStart.getTime() - 7 * 86_400_000);
  const followingWeek = new Date(weekEnd);
  const view = query.view === "agenda" ? "agenda" : "week";
  const linkFor = (date: Date, nextView = view) => {
    const params = new URLSearchParams({ week: dateKey(date), view: nextView });
    if (selectedCourse) params.set("course", selectedCourse);
    return `/instructor/calendar?${params.toString()}`;
  };

  const { data: rawSessions, error: sessionsError } = cohortIds.length
    ? await supabase.from("live_sessions").select("id,cohort_id,title,starts_at,ends_at,meet_url,status").in("cohort_id", cohortIds).gte("starts_at", weekStart.toISOString()).lt("starts_at", weekEnd.toISOString()).order("starts_at")
    : { data: [], error: null };
  if (sessionsError) throw new Error("No se pudo cargar el calendario docente.");
  const groupById = new Map(assignments.map((item) => [item.cohort_id, item.cohorts]));
  const events = ((rawSessions ?? []) as Session[]).flatMap<CalendarEvent>((session) => {
    const group = groupById.get(session.cohort_id);
    return group ? [{ ...session, groupName: group.name, courseTitle: group.courses.title, startsAt: new Date(session.starts_at), endsAt: new Date(session.ends_at) }] : [];
  });
  const eventsByDay = new Map(days.map((day) => [dateKey(day), events.filter((event) => dateKey(event.startsAt) === dateKey(day))]));
  const daysWithClasses = days.filter((day) => (eventsByDay.get(dateKey(day))?.length ?? 0) > 0);
  const timeSlots = [...new Map(events.map((event) => [limaMinutes(event.startsAt), event.startsAt])).entries()].sort(([a], [b]) => a - b);

  return <AppShell space="studio" userEmail={user.email}><main className="calendar-page student-calendar-page teacher-calendar-page teacher-calendar-page--student-layout">
    <h1 className="sr-only">Calendario</h1>
    <section className="student-calendar-controls"><Link className="button button--secondary" href={linkFor(today)}>Hoy</Link><div><Link href={linkFor(previousWeek)} aria-label="Semana anterior"><ChevronLeft/></Link><strong>{monthLabel.format(weekStart)}</strong><span>{dayLabel.format(weekStart)} – {dayLabel.format(days[6])}</span><Link href={linkFor(followingWeek)} aria-label="Semana siguiente"><ChevronRight/></Link></div><form><input type="hidden" name="week" value={dateKey(weekStart)}/><input type="hidden" name="view" value={view}/><select name="course" defaultValue={selectedCourse} aria-label="Filtrar por curso"><option value="">Todos los cursos</option>{courses.map((course)=><option value={course.id} key={course.id}>{course.title}</option>)}</select><button className="button button--secondary">Filtrar</button></form><nav aria-label="Vista del calendario"><Link href={linkFor(weekStart,"week")} className={view==="week"?"active":undefined} aria-current={view==="week"?"page":undefined}><CalendarDays/>Semana</Link><Link href={linkFor(weekStart,"agenda")} className={view==="agenda"?"active":undefined} aria-current={view==="agenda"?"page":undefined}><List/>Agenda</Link></nav><small>Zona horaria: Lima (GMT-5) · {events.length} {events.length===1?"clase":"clases"} esta semana</small></section>
    {view==="agenda"?<section className="student-calendar-agenda" aria-label="Agenda de clases">{days.map((day)=>{const dayEvents=eventsByDay.get(dateKey(day))??[];return <article key={dateKey(day)}><header><CalendarDays/><strong>{longDayLabel.format(day)}</strong></header>{dayEvents.length?<div>{dayEvents.map((event)=>{const meetUrl=event.status==="scheduled"?safeMeetUrl(event.meet_url):null;return <div className={event.status==="cancelled"?"is-cancelled":undefined} key={event.id}><time>{timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</time><span><b>{event.courseTitle}</b><strong>{event.title}</strong><small>{event.groupName} · {statusLabel(event.status)}</small></span><nav className="teacher-calendar-row-actions"><Link href={`/instructor/groups/${event.cohort_id}?tab=classes`}>Ver grupo</Link>{meetUrl?<a href={meetUrl} target="_blank" rel="noopener noreferrer"><Video/>Ingresar<ExternalLink/></a>:null}</nav></div>})}</div>:<p>Sin clases programadas.</p>}</article>})}</section>:<section className="weekly-calendar teacher-weekly-calendar" aria-label="Vista semanal de clases"><div className="weekly-calendar__corner">Hora</div>{days.map((day)=><div className="weekly-calendar__day" key={dateKey(day)}>{dayLabel.format(day)}</div>)}<div className="weekly-calendar__times" style={{gridTemplateRows:`repeat(${Math.max(timeSlots.length,1)},1fr)`}}>{timeSlots.length?timeSlots.map(([minutes,date])=><span key={minutes}>{timeLabel.format(date)}</span>):<span>—</span>}</div>{days.map((day,index)=><div className="weekly-calendar__column" key={dateKey(day)}>{(eventsByDay.get(dateKey(day))??[]).map((event)=>{const meetUrl=event.status==="scheduled"?safeMeetUrl(event.meet_url):null;return <article key={event.id} className={`weekly-event weekly-event--${index%2?"cyan":"blue"} ${event.status==="cancelled"?"is-cancelled":""}`}><span><Video/>{statusLabel(event.status)}</span><strong>{event.courseTitle}</strong><p>{event.title}</p><small>{event.groupName} · {timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</small><nav className="teacher-weekly-event__actions"><Link href={`/instructor/groups/${event.cohort_id}?tab=classes`}>Ver grupo</Link>{meetUrl?<a href={meetUrl} target="_blank" rel="noopener noreferrer">Ingresar</a>:null}</nav></article>})}</div>)}{!events.length?<div className="weekly-calendar__empty"><CalendarDays/><strong>No hay clases en esta semana</strong><span>Usa la navegación para consultar otra fecha.</span></div>:null}</section>}
    {view==="week"?<section className="student-calendar-mobile-agenda" aria-label="Agenda semanal para móvil">{daysWithClasses.map((day)=><article key={dateKey(day)}><header><CalendarDays/><strong>{longDayLabel.format(day)}</strong></header><div>{(eventsByDay.get(dateKey(day))??[]).map((event)=>{const meetUrl=event.status==="scheduled"?safeMeetUrl(event.meet_url):null;return <div className={event.status==="cancelled"?"is-cancelled":undefined} key={event.id}><time>{timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</time><span><b>{event.courseTitle}</b><strong>{event.title}</strong><small>{event.groupName} · {statusLabel(event.status)}</small></span><nav className="teacher-calendar-row-actions"><Link href={`/instructor/groups/${event.cohort_id}?tab=classes`}>Ver grupo</Link>{meetUrl?<a href={meetUrl} target="_blank" rel="noopener noreferrer"><Video/>Ingresar</a>:null}</nav></div>})}</div></article>)}{!events.length?<div className="campus-empty"><CalendarDays/><strong>No hay clases en esta semana</strong></div>:null}</section>:null}
  </main></AppShell>;
}
