import { ChevronDown, ClipboardCheck, Download, FolderKanban, Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { setAdminActivityStatus } from "@/app/admin/actions";
import { AdminManagementHeading } from "@/components/admin/management-heading";
import { AppShell } from "@/components/dashboard/app-shell";
import { CenteredModal } from "@/components/ui/centered-modal";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { searchParams: Promise<{ q?: string; status?: string; type?: string; course?: string; cohort?: string }> };
type Activity = { id:string; title:string; activity_type:string; status:string; opens_at:string|null; due_at:string|null; course_id:string; cohort_id:string|null; created_by:string };
const statusLabels:Record<string,string>={draft:"Borrador",published:"Publicada",in_review:"En revisión",finalized:"Finalizada",hidden:"Oculta"};
const typeLabels:Record<string,string>={task:"Tarea",quiz:"Cuestionario",project:"Proyecto",simple:"Actividad"};

export default async function AdminActivitiesPage({searchParams}:Props){
 const filters=await searchParams; const supabase=await createServerSupabaseClient(); const {data:{user}}=await supabase.auth.getUser(); if(!user)redirect("/auth?next=/admin/activities");
 const {data:profile}=await supabase.from("profiles").select("platform_role").eq("id",user.id).single(); if(profile?.platform_role!=="admin")redirect("/learn/courses");
 const [{data:courses},{data:cohorts}]=await Promise.all([supabase.from("courses").select("id,title").order("title"),supabase.from("cohorts").select("id,name,course_id").order("starts_at",{ascending:false})]);
 let query=supabase.from("activities").select("id,title,activity_type,status,opens_at,due_at,course_id,cohort_id,created_by").order("created_at",{ascending:false});
 if(filters.q?.trim())query=query.ilike("title",`%${filters.q.trim()}%`); if(filters.status&&filters.status!=="all")query=query.eq("status",filters.status); if(filters.type&&filters.type!=="all")query=query.eq("activity_type",filters.type); if(filters.course)query=query.eq("course_id",filters.course); if(filters.cohort)query=query.eq("cohort_id",filters.cohort);
 const {data}=await query; const activities=(data??[]) as Activity[]; const ids=activities.map(a=>a.id); const creatorIds=[...new Set(activities.map(a=>a.created_by))];
 const [{data:submissions},{data:creators}]=await Promise.all([ids.length?supabase.from("activity_submissions").select("activity_id").in("activity_id",ids):Promise.resolve({data:[]}),creatorIds.length?supabase.from("profiles").select("id,full_name").in("id",creatorIds):Promise.resolve({data:[]})]);
 const courseMap=new Map((courses??[]).map(i=>[i.id,i.title])); const cohortMap=new Map((cohorts??[]).map(i=>[i.id,i.name])); const creatorMap=new Map((creators??[]).map(i=>[i.id,i.full_name])); const counts=new Map<string,number>(); for(const s of submissions??[])counts.set(s.activity_id,(counts.get(s.activity_id)??0)+1);
 activities.sort((a,b)=>(courseMap.get(a.course_id)??"").localeCompare(courseMap.get(b.course_id)??"","es")||a.title.localeCompare(b.title,"es"));
 const activitiesByCourse=new Map<string,{id:string;title:string;activities:Activity[]}>();
 for(const activity of activities){const existing=activitiesByCourse.get(activity.course_id);if(existing)existing.activities.push(activity);else activitiesByCourse.set(activity.course_id,{id:activity.course_id,title:courseMap.get(activity.course_id)??"Curso",activities:[activity]});}
 const courseGroups=[...activitiesByCourse.values()].sort((a,b)=>a.title.localeCompare(b.title,"es"));

 return <AppShell space="admin" userEmail={user.email}><main className="admin-page admin-workspace admin-reference-module admin-activities-page">
  <AdminManagementHeading icon={<ClipboardCheck/>} title="Gestión de actividades" description="Supervisa las tareas y evaluaciones publicadas en los grupos." action={<Link className="button button--secondary" href="/admin/activities/export"><Download/>Exportar listado</Link>}/>
  <section className="admin-directory">
   <form className="admin-directory__filters">
    <label className="admin-search"><Search/><input name="q" defaultValue={filters.q} placeholder="Buscar actividad"/></label>
    <select name="course" defaultValue={filters.course??""} aria-label="Filtrar por curso"><option value="">Todos los cursos</option>{(courses??[]).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select>
    <select name="cohort" defaultValue={filters.cohort??""} aria-label="Filtrar por grupo"><option value="">Todos los grupos</option>{(cohorts??[]).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select>
    <select name="type" defaultValue={filters.type??"all"} aria-label="Filtrar por tipo"><option value="all">Todos los tipos</option>{Object.entries(typeLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    <select name="status" defaultValue={filters.status??"all"} aria-label="Filtrar por estado"><option value="all">Todos los estados</option>{Object.entries(statusLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
    <button className="button button--primary">Filtrar</button><span>{activities.length} actividades</span>
   </form>
   {courseGroups.length?<div className="admin-activity-course-list">{courseGroups.map(course=><details className="admin-activity-course" key={course.id}>
    <summary><span className="admin-activity-course__icon"><FolderKanban/></span><span><strong>{course.title}</strong><small>{course.activities.length} {course.activities.length===1?"actividad":"actividades"}</small></span><span className="admin-activity-course__toggle"><ChevronDown/></span></summary>
    <div className="admin-activity-course__table-wrap"><table className="admin-activities-table"><thead><tr><th>Actividad</th><th>Grupo</th><th>Docente</th><th>Disponibilidad</th><th>Entregas</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{course.activities.map(activity=>{
     return <tr key={activity.id}>
      <td><div className="admin-activity-identity"><span><ClipboardCheck/></span><span><strong>{activity.title}</strong><small>{typeLabels[activity.activity_type]??"Actividad"}</small></span></div></td>
      <td><strong>{activity.cohort_id?cohortMap.get(activity.cohort_id)??"Grupo":"Sin grupo"}</strong></td>
      <td>{creatorMap.get(activity.created_by)??"Equipo académico"}</td>
      <td><span className="admin-table-detail"><strong>{activity.opens_at?new Intl.DateTimeFormat("es-PE",{dateStyle:"medium", timeZone: "America/Lima"}).format(new Date(activity.opens_at)):"Disponible"}</strong><small>{activity.due_at?`Cierra ${new Intl.DateTimeFormat("es-PE",{dateStyle:"medium", timeZone: "America/Lima"}).format(new Date(activity.due_at))}`:"Sin cierre"}</small></span></td>
      <td>{counts.get(activity.id)??0}</td>
      <td><span className={`admin-status admin-status--${activity.status}`}>{statusLabels[activity.status]??activity.status}</span></td>
      <td><div className="admin-activity-manage"><CenteredModal triggerLabel="Gestionar" title="Gestionar actividad" description={`Actualiza el estado de ${activity.title}.`} closeLabel="Cerrar gestión de actividad" headerIcon={<ClipboardCheck/>}><form className="teacher-modal-form admin-activity-status-modal-form" action={setAdminActivityStatus}><input type="hidden" name="activityId" value={activity.id}/><input type="hidden" name="returnTo" value="/admin/activities"/><div className="admin-activity-status-modal-form__context"><span><ClipboardCheck/></span><div><small>{typeLabels[activity.activity_type]??"Actividad"}</small><strong>{activity.title}</strong><p>{course.title} · {activity.cohort_id?cohortMap.get(activity.cohort_id)??"Grupo":"Sin grupo"}</p></div></div><label className="teacher-modal-form__wide">Estado de la actividad<select name="status" defaultValue={activity.status} autoFocus>{Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button button--primary" type="submit">Actualizar estado</button></footer></form></CenteredModal></div></td>
     </tr>;
    })}</tbody></table></div>
   </details>)}</div>:<div className="campus-empty"><ClipboardCheck/><strong>No hay actividades con estos filtros</strong><p>Cuando el docente publique actividades para un grupo, aparecerán aquí para supervisión.</p></div>}
  </section>
 </main></AppShell>;
}
