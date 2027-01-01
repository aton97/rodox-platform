import { ArrowLeft, BarChart3, BookOpen, CalendarDays, CheckCircle2, ChevronDown, Clock3, Download, ExternalLink, FileText, Info, Megaphone, MessageSquare, Pin, PlayCircle, Radio, Search, Video } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/dashboard/app-shell";
import { CenteredModal } from "@/components/ui/centered-modal";
import { AnnouncementReadMarker } from "@/components/learn/announcement-read-marker";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { submitStudentActivity } from "@/app/learn/actions";

type Props={params:Promise<{courseSlug:string}>;searchParams:Promise<{tab?:string;group?:string;saved?:string;error?:string;activityState?:string;activityQ?:string}>};
type Asset={id:string;title:string;kind:string;size_bytes:number;storage_path:string};
type Lesson={id:string;title:string;description:string;position:number;course_assets:Asset[]};
type Module={id:string;title:string;description:string;position:number;lessons:Lesson[]};
type Session={id:string;title:string;description:string;starts_at:string;ends_at:string;meet_url:string;module_id:string|null;status:"scheduled"|"completed"|"cancelled"};
type Recording={id:string;title:string;description:string;youtube_url:string;published_at:string;live_session_id:string|null};
type Announcement={id:string;title:string;body:string;published_at:string;is_pinned:boolean;module_id:string|null};
type Activity={id:string;title:string;description:string;activity_type:string;opens_at:string|null;due_at:string|null;points:number;status:string;lesson_id:string|null;session_id:string|null;activity_submissions:{status:string;score:number|null;feedback:string;submission_url:string;submitted_at:string|null}[]};

const tabs=[{id:"content",label:"Contenido",icon:BookOpen},{id:"classes",label:"Clases",icon:CalendarDays},{id:"activities",label:"Actividades",icon:FileText},{id:"announcements",label:"Avisos",icon:Megaphone},{id:"information",label:"Información",icon:Info}] as const;
const safeUrl=(value:string)=>{try{const url=new URL(value);return url.protocol==="https:"?url.toString():null}catch{return null}};
const fileSize=(bytes:number)=>bytes<1048576?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1048576).toFixed(1)} MB`;
const dateTime=(value:string)=>new Intl.DateTimeFormat("es-PE",{dateStyle:"long",timeStyle:"short", timeZone: "America/Lima"}).format(new Date(value));

export default async function ActiveCoursePage({params,searchParams}:Props){
 const [{courseSlug},query]=await Promise.all([params,searchParams]);
 const activeTab=tabs.some((tab)=>tab.id===query.tab)?query.tab!:"content";
 const supabase=await createServerSupabaseClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/auth?next=/learn/${courseSlug}`);
 const {data:course}=await supabase.from("courses").select("id,title,summary,level").eq("slug",courseSlug).single();
 if(!course)notFound();
 let membershipQuery=supabase.from("cohort_memberships").select("id,cohorts!inner(id,name,status,course_id,starts_at,ends_at)").eq("user_id",user.id).eq("status","active").eq("cohorts.course_id",course.id).in("cohorts.status",["open","in_progress","completed"]);
 if(query.group)membershipQuery=membershipQuery.eq("cohort_id",query.group);
 const {data:membership,error:membershipError}=await membershipQuery.limit(1).maybeSingle();
 if(membershipError)throw new Error(`No se pudo validar la matrícula del aula: ${membershipError.message}`);
 if(!membership)redirect("/learn/courses");
 const group=Array.isArray(membership.cohorts)?membership.cohorts[0]:membership.cohorts;
 if(!group)redirect("/learn/courses");
 const [modulesResult,sessionsResult,recordingsResult,announcementsResult,activitiesResult,announcementReadsResult]=await Promise.all([
  supabase.from("modules").select("id,title,description,position,lessons(id,title,description,position,course_assets(id,title,kind,size_bytes,storage_path))").eq("course_id",course.id).order("position").order("position",{referencedTable:"lessons"}),
  supabase.from("live_sessions").select("id,title,description,starts_at,ends_at,meet_url,module_id,status").eq("cohort_id",group.id).order("starts_at"),
  supabase.from("course_recordings").select("id,title,description,youtube_url,published_at,live_session_id").eq("cohort_id",group.id).eq("status","published").order("published_at",{ascending:false}),
  supabase.from("course_announcements").select("id,title,body,published_at,is_pinned,module_id").eq("course_id",course.id).or(`cohort_id.is.null,cohort_id.eq.${group.id}`).eq("status","published").lte("published_at",new Date().toISOString()).order("is_pinned",{ascending:false}).order("published_at",{ascending:false}),
  supabase.from("activities").select("id,title,description,activity_type,opens_at,due_at,points,status,lesson_id,session_id,activity_submissions(status,score,feedback,submission_url,submitted_at)").eq("cohort_id",group.id).in("status",["published","in_review","finalized"]).order("due_at"),
  supabase.from("announcement_reads").select("announcement_id").eq("user_id",user.id),
 ]);
 const modules=(modulesResult.data??[]) as Module[],sessions=(sessionsResult.data??[]) as Session[],recordings=(recordingsResult.data??[]) as Recording[],announcements=(announcementsResult.data??[]) as Announcement[],activities=(activitiesResult.data??[]) as Activity[];
 const readAnnouncementIds=new Set((announcementReadsResult.data??[]).map((receipt)=>receipt.announcement_id));
 const unreadAnnouncementIds=announcements.filter((announcement)=>!readAnnouncementIds.has(announcement.id)).map((announcement)=>announcement.id);
 const assets=modules.flatMap((module)=>module.lessons.flatMap((lesson)=>lesson.course_assets));
 const signed=assets.length?await supabase.storage.from("course-assets").createSignedUrls(assets.map((asset)=>asset.storage_path),3600):{data:[]};
 const signedAssetUrls=new Map((signed.data??[]).map((item,index)=>[assets[index]?.id,item.signedUrl]));
 const assetUrls={get:(id:string):string=>signedAssetUrls.get(id)??""};
 const tabHref=(tab:string)=>`/learn/${courseSlug}?group=${group.id}&tab=${tab}`;
 return <AppShell space="learn" userEmail={user.email}><main className="student-classroom">
  <header className="student-classroom__header"><div className="student-classroom__breadcrumb"><Link href="/learn/courses"><ArrowLeft/>Volver a mis cursos</Link><span>/</span><strong>{course.title}</strong></div></header>
  <nav className="student-classroom__tabs" aria-label="Secciones del aula">{tabs.map((tab)=>{const Icon=tab.icon;return <Link href={tabHref(tab.id)} key={tab.id} className={activeTab===tab.id?"active":undefined} aria-current={activeTab===tab.id?"page":undefined}><Icon/>{tab.label}{tab.id==="announcements"&&unreadAnnouncementIds.length?<span className="student-tab-badge" aria-label={`${unreadAnnouncementIds.length} ${unreadAnnouncementIds.length===1?"aviso nuevo":"avisos nuevos"}`}>{unreadAnnouncementIds.length>99?"99+":unreadAnnouncementIds.length}</span>:null}</Link>})}</nav>
  {activeTab==="content"?<section className="student-classroom__panel"><PanelHeading eyebrow="Contenido" title="Contenido del curso" description="Consulta las clases, materiales y grabaciones publicadas."/>{modules.length?<div className="student-content-tree">{modules.map((module,moduleIndex)=>{const moduleSessions=sessions.filter((session)=>session.module_id===module.id);return <details key={module.id}><summary><span>{String(moduleIndex+1).padStart(2,"0")}</span><div><small>Unidad {moduleIndex+1}</small><strong>{module.title}</strong><em>{module.lessons.length} clases · {module.lessons.reduce((count,lesson)=>count+lesson.course_assets.length,0)} materiales</em></div></summary><div className="student-content-tree__body">{module.description?<p className="student-content-tree__description">{module.description === "Primer módulo del programa definido por administración." ? "Primera unidad del programa definido por administración." : module.description}</p>:null}{module.lessons.length?module.lessons.map((lesson,lessonIndex)=>{const live=moduleSessions[lessonIndex];const lessonRecordings=live?recordings.filter((recording)=>recording.live_session_id===live.id):[];return <article className="student-session" key={lesson.id}><header><span>{lessonIndex+1}</span><div><small>Clase {lessonIndex+1}</small><h3>{lesson.title}</h3>{lesson.description?<p>{lesson.description}</p>:null}</div></header>{live?<div className="student-session__live"><CalendarDays/><span><strong>Clase en vivo</strong><time>{dateTime(live.starts_at)}</time></span>{safeUrl(live.meet_url)?<a href={live.meet_url} target="_blank" rel="noopener noreferrer">Abrir enlace <ExternalLink/></a>:null}</div>:null}{lesson.course_assets.length||lessonRecordings.length?<div className="student-session__resources">{lesson.course_assets.map((asset)=>assetUrls.get(asset.id)?<a href={assetUrls.get(asset.id)} target="_blank" rel="noopener noreferrer" key={asset.id}><FileText/><span><strong>{asset.title}</strong><small>{asset.kind} · {fileSize(asset.size_bytes)}</small></span><Download/></a>:null)}{lessonRecordings.map((recording)=>safeUrl(recording.youtube_url)?<a href={recording.youtube_url} target="_blank" rel="noopener noreferrer" key={recording.id}><PlayCircle/><span><strong>{recording.title}</strong><small>Grabación publicada</small></span><ExternalLink/></a>:null)}</div>:<p className="student-session__empty">No hay recursos publicados en esta clase.</p>}</article>}):<Empty icon={<BookOpen/>} title="Esta unidad aún no tiene clases publicadas."/>}</div></details>})}</div>:<Empty icon={<BookOpen/>} title="Aún no hay contenido publicado." text="Cuando el equipo académico agregue unidades y clases, aparecerán aquí."/>}</section>:null}
  {activeTab==="classes"?<ClassesPanel sessions={sessions} recordings={recordings}/>:null}
  {activeTab==="activities"?<ActivitiesPanel activities={activities} modules={modules} sessions={sessions} returnTo={tabHref("activities")} saved={query.saved==="1"} error={query.error} courseSlug={courseSlug} groupId={group.id} activeState={query.activityState} searchTerm={query.activityQ}/>:null}
  {activeTab==="announcements"?<AnnouncementsPanel announcements={announcements} modules={modules} unreadAnnouncementIds={unreadAnnouncementIds}/>:null}
  {activeTab==="information"?<section className="student-classroom__panel"><PanelHeading eyebrow="Información" title="Información del curso" description={course.summary}/><dl className="student-course-information"><div><dt>Nivel</dt><dd>{course.level}</dd></div><div><dt>Grupo</dt><dd>{group.name}</dd></div><div><dt>Modalidad</dt><dd>100% en vivo</dd></div><div><dt>Estado</dt><dd>{group.status==="completed"?"Finalizado":"En curso"}</dd></div></dl></section>:null}
 </main></AppShell>;
}

function AnnouncementsPanel({announcements,modules,unreadAnnouncementIds}:{announcements:Announcement[];modules:Module[];unreadAnnouncementIds:string[]}){
 const grouped=new Map(modules.map((unit)=>[unit.id,[] as Announcement[]]));
 const unassigned:Announcement[]=[];
 const unread=new Set(unreadAnnouncementIds);
 for(const announcement of announcements){
  const unitAnnouncements=announcement.module_id?grouped.get(announcement.module_id):undefined;
  if(unitAnnouncements)unitAnnouncements.push(announcement);else unassigned.push(announcement);
 }
 const renderAnnouncement=(announcement:Announcement)=><article className={announcement.is_pinned?"is-pinned":undefined} key={announcement.id}><Megaphone/><div><div className="student-announcement-card__labels">{unread.has(announcement.id)?<span className="student-announcement-new">Nuevo</span>:null}{announcement.is_pinned?<span className="student-announcement-pin"><Pin/>Aviso fijado</span>:null}</div><h3>{announcement.title}</h3><p>{announcement.body}</p><time>{dateTime(announcement.published_at)}</time></div></article>;
 return <section className="student-classroom__panel student-announcements"><AnnouncementReadMarker announcementIds={unreadAnnouncementIds}/><PanelHeading eyebrow="Avisos" title="Avisos del curso" description="Comunicaciones organizadas por unidad para tu curso y grupo."/>{announcements.length?<div className="student-announcement-units">{modules.map((unit,index)=>{const unitAnnouncements=grouped.get(unit.id)??[];return unitAnnouncements.length?<details className="student-announcement-unit" key={unit.id}><summary><span>{String(index+1).padStart(2,"0")}</span><div><small>Unidad {index+1}</small><strong>{unit.title}</strong></div><em>{unitAnnouncements.length} {unitAnnouncements.length===1?"aviso":"avisos"}</em><ChevronDown/></summary><div className="student-announcement-unit__list student-simple-list student-announcement-list">{unitAnnouncements.map(renderAnnouncement)}</div></details>:null})}{unassigned.length?<details className="student-announcement-unit student-announcement-unit--unassigned"><summary><span>—</span><div><small>Organización pendiente</small><strong>Sin unidad asignada</strong></div><em>{unassigned.length} {unassigned.length===1?"aviso":"avisos"}</em><ChevronDown/></summary><div className="student-announcement-unit__list student-simple-list student-announcement-list">{unassigned.map(renderAnnouncement)}</div></details>:null}</div>:<Empty icon={<Megaphone/>} title="No hay avisos publicados."/>}</section>;
}

function PanelHeading({eyebrow,title,description,aside}:{eyebrow:string;title:string;description:string;aside?:string}){return <div className="student-classroom__panel-heading"><div><span>{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{aside?<strong>{aside}</strong>:null}</div>}
function Empty({icon,title,text}:{icon:React.ReactNode;title:string;text?:string}){return <div className="student-classroom__empty">{icon}<h3>{title}</h3>{text?<p>{text}</p>:null}</div>}

const activityLabels:Record<string,string>={task:"Tarea",quiz:"Cuestionario",project:"Proyecto",simple:"Actividad"};

function ActivitiesPanel({activities,modules,sessions,returnTo,saved,error,courseSlug,groupId,activeState,searchTerm}:{activities:Activity[];modules:Module[];sessions:Session[];returnTo:string;saved:boolean;error?:string;courseSlug:string;groupId:string;activeState?:string;searchTerm?:string}){
 const selectedState=["pending","submitted","finalized"].includes(activeState??"")?activeState:"all";
 const term=searchTerm?.trim().toLocaleLowerCase("es")??"";
 const activityState=(activity:Activity)=>activity.status==="finalized"||activity.activity_submissions?.[0]?.status==="reviewed"?"finalized":activity.activity_submissions?.length?"submitted":"pending";
 const moduleById=new Map(modules.map((module)=>[module.id,module]));
 const moduleBySession=new Map(sessions.map((session)=>[session.id,session.module_id]));
 const moduleByLesson=new Map(modules.flatMap((module)=>module.lessons.map((lesson)=>[lesson.id,module.id] as const)));
 const moduleForActivity=(activity:Activity)=>moduleById.get((activity.session_id?moduleBySession.get(activity.session_id):null)??(activity.lesson_id?moduleByLesson.get(activity.lesson_id):null)??"");
 const visible=activities.filter((activity)=>(selectedState==="all"||activityState(activity)===selectedState)&&(!term||`${activity.title} ${activity.description} ${moduleForActivity(activity)?.title??""}`.toLocaleLowerCase("es").includes(term)));
 const grouped=new Map(modules.map((module)=>[module.id,[] as Activity[]]));
 const unassigned:Activity[]=[];
 for(const activity of visible){const activityModule=moduleForActivity(activity);if(activityModule)grouped.get(activityModule.id)?.push(activity);else unassigned.push(activity)}
 const filterHref=(state:string)=>`/learn/${courseSlug}?group=${groupId}&tab=activities${state!=="all"?`&activityState=${state}`:""}${searchTerm?`&activityQ=${encodeURIComponent(searchTerm)}`:""}`;
 return <section className="student-classroom__panel student-activities"><PanelHeading eyebrow="Actividades" title="Actividades del curso" description="Consulta las indicaciones, entrega tus trabajos y revisa los resultados."/>
  {saved?<p className="student-action-message is-success" role="status">Tu entrega se guardó correctamente.</p>:null}{error?<p className="student-action-message is-error" role="alert">{error}</p>:null}
  <div className="student-classroom-filters"><nav aria-label="Estado de actividades"><Link className={selectedState==="all"?"active":""} href={filterHref("all")}>Todas</Link><Link className={selectedState==="pending"?"active":""} href={filterHref("pending")}>Pendientes</Link><Link className={selectedState==="submitted"?"active":""} href={filterHref("submitted")}>Entregadas</Link><Link className={selectedState==="finalized"?"active":""} href={filterHref("finalized")}>Finalizadas</Link></nav><form><input type="hidden" name="group" value={groupId}/><input type="hidden" name="tab" value="activities"/>{selectedState!=="all"?<input type="hidden" name="activityState" value={selectedState}/>:null}<label><Search/><span className="sr-only">Buscar actividad</span><input name="activityQ" defaultValue={searchTerm} placeholder="Buscar actividad"/></label><button className="button button--secondary">Buscar</button></form></div>
  {visible.length?<div className="student-activity-modules">{modules.map((module,index)=>{const moduleActivities=grouped.get(module.id)??[];return moduleActivities.length?<section className="student-activity-module" aria-labelledby={`activity-module-${module.id}`} key={module.id}><header><span>{String(index+1).padStart(2,"0")}</span><div><small>Unidad {index+1}</small><h3 id={`activity-module-${module.id}`}>{module.title}</h3></div><em>{moduleActivities.length} {moduleActivities.length===1?"actividad":"actividades"}</em></header><div className="student-activity-module__list">{moduleActivities.map((activity)=><ActivityEntry key={activity.id} activity={activity} moduleLabel={`Unidad ${index+1}`} returnTo={returnTo}/>)}</div></section>:null})}{unassigned.length?<section className="student-activity-module student-activity-module--unassigned" aria-labelledby="unassigned-activities"><header><span>—</span><div><small>Organización pendiente</small><h3 id="unassigned-activities">Sin unidad asignada</h3></div><em>{unassigned.length} {unassigned.length===1?"actividad":"actividades"}</em></header><div className="student-activity-module__list">{unassigned.map((activity)=><ActivityEntry key={activity.id} activity={activity} moduleLabel="Sin unidad asignada" returnTo={returnTo}/>)}</div></section>:null}</div>:<Empty icon={<FileText/>} title="No hay actividades con estos filtros." text="Prueba otra búsqueda o consulta un estado diferente."/>}
 </section>;
}

function ActivityEntry({activity,moduleLabel,returnTo}:{activity:Activity;moduleLabel:string;returnTo:string}){
 const submission=activity.activity_submissions?.[0];
 const reviewed=submission?.status==="reviewed";
 const finalized=activity.status==="finalized";
 const state=reviewed?"Revisada":submission?"Entregada":finalized?"Cerrada":"Pendiente";
 return <details className={`student-activity-entry student-activity-entry--${state.toLowerCase()}`}><summary><span className="student-activity-entry__icon"><FileText/></span><span className="student-activity-entry__name"><small>{moduleLabel} · {activityLabels[activity.activity_type]??"Actividad"}</small><strong>{activity.title}</strong></span><b className={`student-activity-state student-activity-state--${state.toLowerCase()}`}>{state}</b><ChevronDown className="student-activity-entry__chevron"/></summary><div className="student-activity-entry__body">
  <p>{activity.description||"Revisa las indicaciones publicadas por tu docente."}</p>
  <dl><div><dt>Tipo</dt><dd>{activityLabels[activity.activity_type]??"Actividad"}</dd></div><div><dt>Apertura</dt><dd>{activity.opens_at?dateTime(activity.opens_at):"Disponible"}</dd></div><div><dt>Entrega</dt><dd>{activity.due_at?dateTime(activity.due_at):"Sin fecha límite"}</dd></div></dl>
  {reviewed&&submission?<ReviewedActivityResult activity={activity} submission={submission}/>:submission?<div className="student-submission-summary"><CheckCircle2/><span><strong>Entrega registrada</strong><small>{submission.submitted_at?dateTime(submission.submitted_at):"Enviada"}</small></span>{safeUrl(submission.submission_url)?<a href={submission.submission_url} target="_blank" rel="noopener noreferrer">Ver entrega <ExternalLink/></a>:null}</div>:null}
  {!reviewed&&!finalized?<details className="student-delivery-form"><summary>{submission?"Actualizar entrega":"Entregar actividad"}</summary><form action={submitStudentActivity}><input type="hidden" name="activityId" value={activity.id}/><input type="hidden" name="returnTo" value={returnTo}/><label><span>Enlace de tu trabajo</span><input name="submissionUrl" type="url" inputMode="url" defaultValue={submission?.submission_url??""} placeholder="https://drive.google.com/..." required/></label><p>Comparte un enlace HTTPS con permisos de lectura para el docente.</p><button type="submit">{submission?"Guardar nueva versión":"Confirmar entrega"}</button></form></details>:null}
 </div></details>;
}

function ReviewedActivityResult({activity,submission}:{activity:Activity;submission:Activity["activity_submissions"][number]}){
 const submissionUrl=safeUrl(submission.submission_url);
 return <div className="student-review-access">
  <span><CheckCircle2/><span><strong>Entrega revisada</strong><small>La nota y los comentarios están disponibles.</small></span></span>
  <CenteredModal triggerLabel="Ver resultado" title="Resultado de la actividad" description={activityLabels[activity.activity_type]??"Actividad"} closeLabel="Cerrar resultado" variant="result">
   <div className="student-review-modal">
    <p className="student-review-modal__activity">{activity.title}</p>
    <section className="student-review-modal__score"><span className="student-review-modal__icon"><BarChart3/></span><div><h3>Calificación obtenida</h3><p><strong>{submission.score===null?"Sin nota":submission.score}</strong>{submission.score!==null?<span> / {activity.points} puntos</span>:null}</p></div></section>
    <section className="student-review-modal__feedback"><span className="student-review-modal__icon"><MessageSquare/></span><div><h3>Retroalimentación del docente</h3><p>{submission.feedback||"El docente no dejó comentarios adicionales."}</p></div></section>
    <footer><span><CalendarDays/>{submission.submitted_at?`Entrega enviada el ${dateTime(submission.submitted_at)}`:"Entrega registrada"}</span>{submissionUrl?<a href={submissionUrl} target="_blank" rel="noopener noreferrer">Ver mi entrega <ExternalLink/></a>:null}</footer>
   </div>
  </CenteredModal>
 </div>;
}

function ClassesPanel({sessions,recordings}:{sessions:Session[];recordings:Recording[]}){
 const next=sessions.find((session)=>session.status==="scheduled");
 const upcoming=sessions.filter((session)=>session.status==="scheduled"&&session.id!==next?.id);
 const history=[...sessions].filter((session)=>session.status!=="scheduled").reverse();
 return <section className="student-classroom__panel student-classes"><PanelHeading eyebrow="Clases" title="Clases en vivo y grabaciones" description="Consulta tus próximas clases y revisa el historial del grupo."/>
  {next?<article className="student-next-class"><div className="student-next-class__icon"><Video/></div><div><span><Radio/>Próxima clase</span><h3>{next.title}</h3><p>{next.description||"Clase en vivo programada para tu grupo."}</p><time><CalendarDays/>{dateTime(next.starts_at)}<Clock3/>{duration(next.starts_at,next.ends_at)}</time></div>{safeUrl(next.meet_url)?<a href={next.meet_url} target="_blank" rel="noopener noreferrer">Ingresar a la clase <ExternalLink/></a>:<span className="student-next-class__pending">Enlace pendiente</span>}</article>:<Empty icon={<CalendarDays/>} title="No hay una próxima clase programada." text="Las nuevas clases aparecerán aquí cuando sean publicadas."/>}
  {upcoming.length?<ClassSection title="Próximas clases" sessions={upcoming} recordings={recordings}/>:null}
  {history.length?<ClassSection title="Historial de clases" sessions={history} recordings={recordings}/>:null}
  {!sessions.length?null:recordings.some((recording)=>!recording.live_session_id)?<section className="student-class-section"><header><span>Grabaciones adicionales</span><strong>{recordings.filter((recording)=>!recording.live_session_id).length}</strong></header><div className="student-recording-list">{recordings.filter((recording)=>!recording.live_session_id).map((recording)=>safeUrl(recording.youtube_url)?<a href={recording.youtube_url} target="_blank" rel="noopener noreferrer" key={recording.id}><PlayCircle/><span><strong>{recording.title}</strong><small>Publicada el {dateTime(recording.published_at)}</small></span><ExternalLink/></a>:null)}</div></section>:null}
 </section>;
}

function ClassSection({title,sessions,recordings}:{title:string;sessions:Session[];recordings:Recording[]}){return <section className="student-class-section"><header><span>{title}</span><strong>{sessions.length}</strong></header><div>{sessions.map((session)=>{const recording=recordings.find((item)=>item.live_session_id===session.id);const cancelled=session.status==="cancelled";return <article className={cancelled?"is-cancelled":undefined} key={session.id}><div className="student-class-date"><strong>{new Intl.DateTimeFormat("es-PE",{day:"2-digit", timeZone: "America/Lima"}).format(new Date(session.starts_at))}</strong><span>{new Intl.DateTimeFormat("es-PE",{month:"short", timeZone: "America/Lima"}).format(new Date(session.starts_at))}</span></div><div><span className={`student-class-state student-class-state--${session.status}`}>{cancelled?"Cancelada":session.status==="completed"?"Finalizada":"Programada"}</span><h3>{session.title}</h3><p><Clock3/>{dateTime(session.starts_at)} · {duration(session.starts_at,session.ends_at)}</p></div><nav>{recording&&safeUrl(recording.youtube_url)?<a href={recording.youtube_url} target="_blank" rel="noopener noreferrer"><PlayCircle/>Ver grabación</a>:!cancelled&&session.status==="scheduled"&&safeUrl(session.meet_url)?<a href={session.meet_url} target="_blank" rel="noopener noreferrer"><Video/>Ingresar</a>:<span><CheckCircle2/>{cancelled?"Sin acceso":"Sin grabación"}</span>}</nav></article>})}</div></section>}

function duration(start:string,end:string){const minutes=Math.max(0,Math.round((new Date(end).getTime()-new Date(start).getTime())/60000));return minutes>=60?`${Math.floor(minutes/60)} h${minutes%60?` ${minutes%60} min`:""}`:`${minutes} min`}
