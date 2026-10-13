import { CalendarDays, CheckCircle2, ChevronDown, Clock3, Download, GraduationCap, ListFilter, Search, UserCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { AttendanceRosterForm } from "@/components/instructor/attendance-register";
import { CenteredModal } from "@/components/ui/centered-modal";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props={searchParams:Promise<{q?:string;group?:string;state?:string;from?:string;to?:string;saved?:string;error?:string}>};
type Assignment={cohort_id:string;cohorts:{id:string;name:string;course_id:string;courses:{title:string}}};
type Attendance={user_id:string;status:string;notes:string};
type Session={id:string;course_id:string;cohort_id:string;title:string;starts_at:string;status:string;attendance_records:Attendance[]};
type Membership={cohort_id:string;user_id:string};

export default async function InstructorAttendancePage({searchParams}:Props) {
  const query=await searchParams;
  const supabase=await createServerSupabaseClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/auth?next=/instructor/attendance");
  const {data:rawAssignments,error:assignmentError}=await supabase.from("cohort_instructors").select("cohort_id,cohorts!inner(id,name,course_id,courses!inner(title))").eq("user_id",user.id);
  if(assignmentError)throw new Error("No se pudieron cargar los grupos asignados.");
  const assignments=(rawAssignments??[]) as unknown as Assignment[];
  const cohortIds=assignments.map((item)=>item.cohort_id);
  const [{data:rawSessions,error:sessionsError},{data:memberships,error:membershipsError}]=cohortIds.length?await Promise.all([
    supabase.from("live_sessions").select("id,course_id,cohort_id,title,starts_at,status,attendance_records(user_id,status,notes)").in("cohort_id",cohortIds).order("starts_at",{ascending:false}),
    supabase.from("cohort_memberships").select("cohort_id,user_id").in("cohort_id",cohortIds).eq("status","active"),
  ]):[{data:[],error:null},{data:[],error:null}];
  if(sessionsError||membershipsError)throw new Error("No se pudo cargar la asistencia de tus grupos.");
  const sessions=(rawSessions??[]) as unknown as Session[];
  const memberIds=[...new Set((memberships??[]).map((membership)=>membership.user_id))];
  const {data:profiles,error:profilesError}=memberIds.length?await supabase.from("profiles").select("id,full_name").in("id",memberIds):{data:[],error:null};
  if(profilesError)throw new Error("No se pudieron cargar los estudiantes.");
  const profileById=new Map((profiles??[]).map((profile)=>[profile.id,profile.full_name]));
  const groupById=new Map(assignments.map((item)=>[item.cohort_id,item.cohorts]));
  const allowedStates=["upcoming","pending","registered","cancelled"];
  const state=allowedStates.includes(query.state??"")?query.state!:"all";
  const selectedGroup=cohortIds.includes(query.group??"")?query.group!:"all";
  const term=query.q?.trim().toLocaleLowerCase("es")??"";
  const from=query.from&&/^\d{4}-\d{2}-\d{2}$/.test(query.from)?new Date(`${query.from}T00:00:00-05:00`):null;
  const to=query.to&&/^\d{4}-\d{2}-\d{2}$/.test(query.to)?new Date(`${query.to}T23:59:59-05:00`):null;
  const now=new Date();
  const sessionState=(session:Session)=>session.status==="cancelled"?"cancelled":new Date(session.starts_at)>now?"upcoming":session.attendance_records.length?"registered":"pending";
  const visible=sessions.filter((session)=>{const group=groupById.get(session.cohort_id);const haystack=`${session.title} ${group?.name??""} ${group?.courses.title??""}`.toLocaleLowerCase("es");const date=new Date(session.starts_at);return (selectedGroup==="all"||session.cohort_id===selectedGroup)&&(state==="all"||sessionState(session)===state)&&(!term||haystack.includes(term))&&(!from||date>=from)&&(!to||date<=to);});
  const sessionsByCourse=new Map<string,{title:string;sessions:Session[]}>();
  for(const session of visible){const group=groupById.get(session.cohort_id);const courseTitle=group?.courses.title??"Curso RODOx";const current=sessionsByCourse.get(session.course_id)??{title:courseTitle,sessions:[]};current.sessions.push(session);sessionsByCourse.set(session.course_id,current)}
  const courseGroups=[...sessionsByCourse.entries()].sort(([,a],[,b])=>a.title.localeCompare(b.title,"es"));
  const registeredCount=visible.filter((session)=>sessionState(session)==="registered").length;
  const pendingCount=visible.filter((session)=>sessionState(session)==="pending").length;
  const upcomingCount=visible.filter((session)=>sessionState(session)==="upcoming").length;
  const params=new URLSearchParams();if(term)params.set("q",query.q!.trim());if(selectedGroup!=="all")params.set("group",selectedGroup);if(state!=="all")params.set("state",state);if(query.from)params.set("from",query.from);if(query.to)params.set("to",query.to);const returnTo=`/instructor/attendance${params.size?`?${params}`:""}`;const exportHref=`/instructor/attendance/export${params.size?`?${params}`:""}`;
  return <AppShell space="studio" userEmail={user.email}><main className="studio-page teacher-global-page teacher-global-attendance">
    <h1 className="sr-only">Asistencia</h1>
    {query.saved?<p className="studio-message studio-message--success" role="status">La asistencia del grupo se guardó correctamente.</p>:null}{query.error?<p className="studio-message" role="alert">{query.error}</p>:null}
    <section className="teacher-compact-panel teacher-attendance-directory" aria-labelledby="attendance-list-title"><header><div><UserCheck/><div><span>Control de asistencia</span><h2 id="attendance-list-title">Clases y registros</h2><p>Consulta las clases por curso y abre el registro cuando la clase haya iniciado.</p></div></div><div className="teacher-attendance-directory__actions"><p>{registeredCount} registradas · {pendingCount} pendientes · {upcomingCount} próximas</p><Link className="button button--secondary" href={exportHref}><Download/>Exportar CSV</Link></div></header>
      <form className="teacher-global-attendance-filters"><label><Search/><span className="sr-only">Buscar clase o grupo</span><input name="q" defaultValue={query.q} placeholder="Buscar clase, curso o grupo"/></label><div className="teacher-attendance-filter-select"><UsersRound/><select name="group" defaultValue={selectedGroup} aria-label="Filtrar por grupo"><option value="all">Todos los grupos</option>{assignments.map((assignment)=><option key={assignment.cohort_id} value={assignment.cohort_id}>{assignment.cohorts.courses.title} · {assignment.cohorts.name}</option>)}</select><ChevronDown/></div><div className="teacher-attendance-filter-select"><CheckCircle2/><select name="state" defaultValue={state} aria-label="Filtrar por estado"><option value="all">Todos los estados</option><option value="upcoming">Próximas</option><option value="pending">Pendientes</option><option value="registered">Registradas</option><option value="cancelled">Canceladas</option></select><ChevronDown/></div><label><span>Desde</span><input name="from" type="date" defaultValue={query.from}/></label><label><span>Hasta</span><input name="to" type="date" defaultValue={query.to}/></label><button className="button"><ListFilter/>Aplicar filtros</button>{params.size?<Link href="/instructor/attendance">Limpiar filtros</Link>:null}</form>
      {courseGroups.length?<div className="teacher-attendance-courses">{courseGroups.map(([courseId,course],courseIndex)=><section className="teacher-attendance-course" key={courseId} aria-labelledby={`attendance-course-${courseId}`}><header><span>{String(courseIndex+1).padStart(2,"0")}</span><GraduationCap/><div><small>Curso</small><h3 id={`attendance-course-${courseId}`}>{course.title}</h3></div><strong>{course.sessions.length} {course.sessions.length===1?"clase":"clases"}</strong></header><div className="teacher-attendance-course__table-wrap"><table className="teacher-attendance-course__table"><thead><tr><th>Fecha y hora</th><th>Clase</th><th>Grupo</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{course.sessions.map((session)=>{const group=groupById.get(session.cohort_id);const records=new Map(session.attendance_records.map((record)=>[record.user_id,record]));const students=((memberships??[]) as Membership[]).filter((membership)=>membership.cohort_id===session.cohort_id).map((membership)=>{const record=records.get(membership.user_id);return {userId:membership.user_id,fullName:profileById.get(membership.user_id)??"Estudiante RODOx",status:record?.status};});const currentState=sessionState(session);const canEdit=currentState==="pending"||currentState==="registered";return <tr key={session.id}><td data-label="Fecha y hora"><time dateTime={session.starts_at}><CalendarDays/><span><strong>{new Intl.DateTimeFormat("es-PE",{dateStyle:"medium",timeZone:"America/Lima"}).format(new Date(session.starts_at))}</strong><small>{new Intl.DateTimeFormat("es-PE",{hour:"2-digit",minute:"2-digit",timeZone:"America/Lima"}).format(new Date(session.starts_at))}</small></span></time></td><td data-label="Clase"><strong className="teacher-attendance-class-title">{session.title}</strong></td><td data-label="Grupo"><span className="teacher-attendance-group"><strong>{group?.name??"Grupo asignado"}</strong><small>{course.title}</small></span></td><td data-label="Estado"><span className={`teacher-row-note teacher-attendance-state teacher-attendance-state--${currentState}`}>{currentState==="registered"?`${session.attendance_records.length} registros`:currentState==="pending"?"Pendiente":currentState==="cancelled"?"Cancelada":"Próxima clase"}</span></td><td data-label="Acción">{canEdit?<CenteredModal triggerLabel={currentState==="registered"?"Editar registro":"Registrar asistencia"} title="Listado de alumnos" description={`${course.title} · ${group?.name} · ${session.title}`} variant="roster" headerIcon={<UserCheck/>}><AttendanceRosterForm courseId={session.course_id} cohortId={session.cohort_id} sessionId={session.id} sessionTitle={session.title} sessionStartsAt={session.starts_at} students={students} canEdit returnTo={returnTo}/></CenteredModal>:<span className="teacher-row-disabled"><Clock3/>{currentState==="cancelled"?"No disponible":"Disponible al iniciar"}</span>}</td></tr>})}</tbody></table></div></section>)}</div>:<div className="teacher-empty-inline"><CalendarDays/><strong>No hay clases con estos filtros</strong><p>Prueba otro grupo, estado o rango de fechas.</p></div>}
    </section>
  </main></AppShell>;
}
