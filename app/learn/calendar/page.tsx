import { CalendarDays, ChevronLeft, ChevronRight, Clock3, List, Video } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/dashboard/app-shell";

type Course = { title: string; slug: string };
type LiveSession = { id: string; title: string; description: string; starts_at: string; ends_at: string; meet_url: string; status: "scheduled" | "completed" | "cancelled" };
type Cohort = { id: string; name: string; courses: Course | Course[] | null; live_sessions: LiveSession[] };
type Membership = { cohorts: Cohort | Cohort[] | null };
type CalendarEvent = { id: string; title: string; course?: Course; cohort: Cohort; startsAt: Date; endsAt: Date; meetUrl: string; status: LiveSession["status"] };
type Props = { searchParams: Promise<{ week?: string; course?: string; view?: string }> };

const TIME_ZONE = "America/Lima";
const dayLabel = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "2-digit", timeZone: TIME_ZONE });
const longDay = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE });
const monthLabel = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: TIME_ZONE });
const timeLabel = new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });
const limaDateParts = (value: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE }).formatToParts(value).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
const limaMinutes = (value: Date) => { const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TIME_ZONE }).formatToParts(value).filter((part) => part.type !== "literal").map((part) => [part.type, part.value])); return Number(parts.hour) * 60 + Number(parts.minute); };
const safeUrl = (value: string) => { try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : null; } catch { return null; } };
const dateParam = (value: Date) => { const parts = limaDateParts(value); return `${parts.year}-${parts.month}-${parts.day}`; };
const dateKey = dateParam;
const limaDate = (isoDate: string) => new Date(`${isoDate}T05:00:00.000Z`);

export default async function CalendarPage({ searchParams }: Props) {
  const query = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/learn/calendar");
  const { data, error } = await supabase.from("cohort_memberships").select("cohorts!inner(id,name,courses!inner(title,slug),live_sessions(id,title,description,starts_at,ends_at,meet_url,status))").eq("user_id", user.id).eq("status", "active").order("joined_at");
  if (error) throw new Error(`No se pudo cargar el calendario del estudiante: ${error.message}`);
  const memberships = (data ?? []) as unknown as Membership[];
  const allEvents = memberships.flatMap<CalendarEvent>((membership) => {
    const cohort = Array.isArray(membership.cohorts) ? membership.cohorts[0] : membership.cohorts;
    if (!cohort) return [];
    const course = Array.isArray(cohort.courses) ? cohort.courses[0] : cohort.courses ?? undefined;
    return (cohort.live_sessions ?? []).map((session) => ({ id: session.id, title: session.title, cohort, course, startsAt: new Date(session.starts_at), endsAt: new Date(session.ends_at), meetUrl: session.meet_url, status: session.status }));
  }).toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const courses = [...new Map(allEvents.filter((event) => event.course).map((event) => [event.course!.slug, event.course!])).values()];
  const events = query.course ? allEvents.filter((event) => event.course?.slug === query.course) : allEvents;
  const now = new Date();
  const nextEvent = events.find((event) => event.status === "scheduled" && event.endsAt >= now);
  const requestedWeek = query.week && /^\d{4}-\d{2}-\d{2}$/.test(query.week) ? limaDate(query.week) : null;
  const anchor = requestedWeek && !Number.isNaN(requestedWeek.getTime()) ? requestedWeek : nextEvent?.startsAt ?? now;
  const anchorDate = limaDate(dateParam(anchor));
  const weekStart = new Date(anchorDate); weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => new Date(weekStart.getTime() + index * 86_400_000));
  const weekEnd = new Date(weekStart.getTime() + 7 * 86_400_000 - 1);
  const weekEvents = events.filter((event) => event.startsAt >= weekStart && event.startsAt <= weekEnd);
  const timeSlots = [...new Map(weekEvents.map((event) => [limaMinutes(event.startsAt), event.startsAt])).entries()].sort(([a], [b]) => a - b);
  const previousWeek = new Date(weekStart.getTime() - 7 * 86_400_000);
  const followingWeek = new Date(weekStart.getTime() + 7 * 86_400_000);
  const linkFor = (date: Date, view = query.view ?? "week") => `/learn/calendar?week=${dateParam(date)}&view=${view}${query.course ? `&course=${encodeURIComponent(query.course)}` : ""}`;
  const statusLabel = (status: LiveSession["status"]) => status === "cancelled" ? "Cancelada" : status === "completed" ? "Finalizada" : "Próxima";
  const agenda = (query.view ?? "week") === "agenda";

  return <AppShell space="learn" userEmail={user.email}><main className="calendar-page student-calendar-page">
    <h1 className="sr-only">Calendario</h1>
    <section className="student-calendar-controls"><Link className="button button--secondary" href={linkFor(now)}>Hoy</Link><div><Link href={linkFor(previousWeek)} aria-label="Semana anterior"><ChevronLeft/></Link><strong>{monthLabel.format(weekStart)}</strong><span>{dayLabel.format(weekStart)} – {dayLabel.format(days[6])}</span><Link href={linkFor(followingWeek)} aria-label="Semana siguiente"><ChevronRight/></Link></div><form><input type="hidden" name="week" value={dateParam(weekStart)}/><input type="hidden" name="view" value={agenda ? "agenda" : "week"}/><select name="course" defaultValue={query.course ?? ""} aria-label="Filtrar por curso"><option value="">Todos los cursos</option>{courses.map((course) => <option value={course.slug} key={course.slug}>{course.title}</option>)}</select><button className="button button--secondary">Filtrar</button></form><nav aria-label="Vista del calendario"><Link className={!agenda ? "active" : ""} href={linkFor(weekStart, "week")}><CalendarDays/>Semana</Link><Link className={agenda ? "active" : ""} href={linkFor(weekStart, "agenda")}><List/>Agenda</Link></nav><small>Zona horaria: Lima (GMT-5)</small></section>
    {agenda ? <section className="student-calendar-agenda">{days.map((day) => { const dayEvents = weekEvents.filter((event) => dateKey(event.startsAt) === dateKey(day)); return <article key={day.toISOString()}><header><CalendarDays/><strong>{longDay.format(day)}</strong></header>{dayEvents.length ? <div>{dayEvents.map((event) => <div className={event.status === "cancelled" ? "is-cancelled" : ""} key={event.id}><time>{timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</time><span><b>{event.course?.title ?? "Curso RODOx"}</b><strong>{event.title}</strong><small>{event.cohort.name} · {statusLabel(event.status)}</small></span>{event.status === "scheduled" && safeUrl(event.meetUrl) ? <a href={safeUrl(event.meetUrl)!} target="_blank" rel="noopener noreferrer"><Video/>Ingresar</a> : null}</div>)}</div> : <p>Sin clases programadas.</p>}</article>})}</section> : <section className="weekly-calendar" aria-label="Vista semanal de clases"><div className="weekly-calendar__corner">Hora</div>{days.map((day) => <div className="weekly-calendar__day" key={day.toISOString()}>{dayLabel.format(day)}</div>)}<div className="weekly-calendar__times" style={{ gridTemplateRows: `repeat(${Math.max(timeSlots.length, 1)},1fr)` }}>{timeSlots.length ? timeSlots.map(([minutes, date]) => <span key={minutes}>{timeLabel.format(date)}</span>) : <span>—</span>}</div>{days.map((day, index) => <div className="weekly-calendar__column" key={day.toISOString()}>{weekEvents.filter((event) => dateKey(event.startsAt) === dateKey(day)).map((event) => <article key={event.id} className={`weekly-event weekly-event--${index % 2 ? "cyan" : "blue"} ${event.status === "cancelled" ? "is-cancelled" : ""}`}><span><Video/>{statusLabel(event.status)}</span><strong>{event.course?.title ?? "Curso RODOx"}</strong><p>{event.title}</p><small>{timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</small>{event.status === "scheduled" && safeUrl(event.meetUrl) ? <a href={safeUrl(event.meetUrl)!} target="_blank" rel="noopener noreferrer">Ingresar</a> : null}</article>)}</div>)}{!weekEvents.length ? <div className="weekly-calendar__empty"><CalendarDays/><strong>No hay clases en esta semana</strong><span>Usa la navegación para consultar otra fecha.</span></div> : null}</section>}
    {!agenda ? <section className="student-calendar-mobile-agenda" aria-label="Agenda semanal para móvil">{days.map((day) => { const dayEvents = weekEvents.filter((event) => dateKey(event.startsAt) === dateKey(day)); return dayEvents.length ? <article key={day.toISOString()}><header><CalendarDays/><strong>{longDay.format(day)}</strong></header><div>{dayEvents.map((event) => <div className={event.status === "cancelled" ? "is-cancelled" : ""} key={event.id}><time>{timeLabel.format(event.startsAt)} – {timeLabel.format(event.endsAt)}</time><span><b>{event.course?.title ?? "Curso RODOx"}</b><strong>{event.title}</strong><small>{event.cohort.name} · {statusLabel(event.status)}</small></span>{event.status === "scheduled" && safeUrl(event.meetUrl) ? <a href={safeUrl(event.meetUrl)!} target="_blank" rel="noopener noreferrer"><Video/>Ingresar</a> : null}</div>)}</div></article> : null; })}{!weekEvents.length ? <div className="campus-empty"><CalendarDays/><strong>No hay clases en esta semana</strong></div> : null}</section> : null}
    {nextEvent ? <aside className="student-calendar-next"><span><Clock3/>Próxima clase</span><strong>{nextEvent.title}</strong><p>{nextEvent.course?.title} · {longDay.format(nextEvent.startsAt)}, {timeLabel.format(nextEvent.startsAt)}</p>{safeUrl(nextEvent.meetUrl) ? <a href={safeUrl(nextEvent.meetUrl)!} target="_blank" rel="noopener noreferrer">Ingresar a la clase</a> : null}</aside> : null}
  </main></AppShell>;
}
