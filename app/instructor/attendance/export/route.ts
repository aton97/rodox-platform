import { createServerSupabaseClient } from "@/lib/supabase/server";

type Assignment={cohort_id:string;cohorts:{name:string;courses:{title:string}}};
type RecordRow={user_id:string;status:string;notes:string;entered_at:string|null;exited_at:string|null;marked_at:string};
type Session={id:string;cohort_id:string;title:string;starts_at:string;status:string;attendance_records:RecordRow[]};

function csv(value:unknown){const raw=String(value??"");const safe=/^[=+\-@]/.test(raw)?`'${raw}`:raw;return `"${safe.replaceAll('"','""')}"`;}

export async function GET(request:Request){
 const supabase=await createServerSupabaseClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return new Response("No autorizado",{status:401});
 const {data:rawAssignments,error:assignmentError}=await supabase.from("cohort_instructors").select("cohort_id,cohorts!inner(name,courses!inner(title))").eq("user_id",user.id);
 if(assignmentError)return new Response("No se pudieron validar tus grupos",{status:500});
 const assignments=(rawAssignments??[]) as unknown as Assignment[];
 const cohortIds=assignments.map((assignment)=>assignment.cohort_id);
 const url=new URL(request.url);const requestedGroup=url.searchParams.get("group");const selectedGroup=requestedGroup&&cohortIds.includes(requestedGroup)?requestedGroup:null;const allowedCohorts=selectedGroup?[selectedGroup]:cohortIds;
 if(!allowedCohorts.length)return new Response("No tienes grupos asignados",{status:403});
 const {data:rawSessions,error:sessionsError}=await supabase.from("live_sessions").select("id,cohort_id,title,starts_at,status,attendance_records(user_id,status,notes,entered_at,exited_at,marked_at)").in("cohort_id",allowedCohorts).order("starts_at",{ascending:false});
 if(sessionsError)return new Response("No se pudo exportar la asistencia",{status:500});
 const sessions=(rawSessions??[]) as unknown as Session[];const now=new Date();const state=url.searchParams.get("state")??"all";const term=(url.searchParams.get("q")??"").trim().toLocaleLowerCase("es");const sessionId=url.searchParams.get("session");const fromText=url.searchParams.get("from");const toText=url.searchParams.get("to");const from=fromText&&/^\d{4}-\d{2}-\d{2}$/.test(fromText)?new Date(`${fromText}T00:00:00-05:00`):null;const to=toText&&/^\d{4}-\d{2}-\d{2}$/.test(toText)?new Date(`${toText}T23:59:59-05:00`):null;const groupById=new Map(assignments.map((assignment)=>[assignment.cohort_id,assignment.cohorts]));
 const sessionState=(session:Session)=>session.status==="cancelled"?"cancelled":new Date(session.starts_at)>now?"upcoming":session.attendance_records.length?"registered":"pending";
 const visible=sessions.filter((session)=>{const group=groupById.get(session.cohort_id);const date=new Date(session.starts_at);const haystack=`${session.title} ${group?.name??""} ${group?.courses.title??""}`.toLocaleLowerCase("es");return (!sessionId||session.id===sessionId)&&(state==="all"||sessionState(session)===state)&&(!term||haystack.includes(term))&&(!from||date>=from)&&(!to||date<=to);});
 const userIds=[...new Set(visible.flatMap((session)=>session.attendance_records.map((record)=>record.user_id)))];const {data:profiles,error:profilesError}=userIds.length?await supabase.from("profiles").select("id,full_name").in("id",userIds):{data:[],error:null};if(profilesError)return new Response("No se pudieron cargar los estudiantes",{status:500});const profileById=new Map((profiles??[]).map((profile)=>[profile.id,profile.full_name]));
 const labels:Record<string,string>={present:"Presente",late:"Tardanza",early_departure:"Salida anticipada",absent:"Ausente",excused:"Justificada"};
 const rows=["Estudiante,Curso,Grupo,Clase,Fecha de clase,Estado,Entrada,Salida,Observación,Actualizado",...visible.flatMap((session)=>{const group=groupById.get(session.cohort_id);return session.attendance_records.map((record)=>[profileById.get(record.user_id)??"Estudiante RODOx",group?.courses.title,group?.name,session.title,session.starts_at,labels[record.status]??record.status,record.entered_at,record.exited_at,record.notes,record.marked_at].map(csv).join(","));})];
 return new Response(`\uFEFF${rows.join("\r\n")}`,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=asistencia-docente-rodox.csv","Cache-Control":"no-store"}});
}
