"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

async function authenticatedClient() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/instructor");
  return { supabase, user };
}

async function assignedGroup(courseId: string, cohortId: string) {
  const { supabase, user } = await authenticatedClient();
  const { data } = await supabase.from("cohort_instructors").select("cohort_id,cohorts!inner(course_id)").eq("cohort_id", cohortId).eq("user_id", user.id).single();
  if (!data || (data.cohorts as unknown as { course_id: string }).course_id !== courseId) redirect("/instructor/courses?error=No+tienes+acceso+a+ese+grupo");
  return { supabase, user };
}

function revalidateActivityViews(cohortId: string) {
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/instructor/activities");
  revalidatePath("/admin/activities");
  revalidatePath("/learn/activities");
}

function revalidateAnnouncementViews(cohortId: string) {
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/learn/[courseSlug]", "page");
}

function revalidateContentViews(cohortId: string) {
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/learn/[courseSlug]", "page");
}

function validHttpsUrl(value: string) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

function recordingProvider(value: string) {
  const host = new URL(value).hostname.toLowerCase();
  if (host === "youtu.be" || host.endsWith(".youtube.com") || host === "youtube.com") return "youtube";
  if (host === "drive.google.com" || host.endsWith(".drive.google.com")) return "drive";
  if (host === "vimeo.com" || host.endsWith(".vimeo.com")) return "vimeo";
  return "external";
}

function parseLimaDateTime(value: string) {
  if (!value) return new Date();
  const parsed = new Date(`${value}:00-05:00`);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}

function parseLimaFormDateTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}:00-05:00`);
  if (Number.isNaN(parsed.valueOf())) return null;
  const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(parsed).replace(" ", "T");
  return local === value ? parsed : null;
}

export async function createCourse(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const level = String(formData.get("level") ?? "Básico");
  if (title.length < 5 || summary.length < 20 || !["Básico", "Intermedio", "Avanzado"].includes(level)) redirect("/instructor/courses/new?error=Completa+el+título+y+el+resumen");
  const baseSlug = slugify(title) || "curso";
  const { data: collision } = await supabase.from("courses").select("id").eq("slug", baseSlug).maybeSingle();
  const slug = collision ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}` : baseSlug;
  const { data: course, error } = await supabase.from("courses").insert({ instructor_id: user.id, title, summary, level, slug, status: "draft" }).select("id").single();
  if (error || !course) redirect("/instructor/courses/new?error=No+se+pudo+crear+el+curso");
  await supabase.from("modules").insert({ course_id: course.id, title: "Introducción", description: "Presenta la experiencia y el resultado que construirá el estudiante.", position: 1 });
  redirect(`/instructor/courses/${course.id}?created=1`);
}

export async function updateCourse(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const level = String(formData.get("level") ?? "");
  const priceCents = Math.max(0, Math.round(Number(formData.get("price") ?? 0) * 100));
  if (title.length < 5 || summary.length < 20 || !["Básico", "Intermedio", "Avanzado"].includes(level)) redirect(`/instructor/courses/${courseId}?error=Revisa+los+datos+del+curso`);
  await supabase.from("courses").update({ title, summary, level, price_cents: priceCents, currency: "PEN" }).eq("id", courseId).eq("instructor_id", user.id);
  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(`/instructor/courses/${courseId}?saved=1`);
}

export async function addCohort(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const capacity = Number(formData.get("capacity") ?? 0);
  const { data: course } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).single();
  if (!course || name.length < 3 || !startsAt || !endsAt || capacity < 1 || new Date(endsAt) <= new Date(startsAt)) redirect(`/instructor/courses/${courseId}?error=Revisa+los+datos+del+grupo`);
  const { error } = await supabase.from("cohorts").insert({ course_id: courseId, name, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString(), capacity, status: "draft" });
  if (error) redirect(`/instructor/courses/${courseId}?error=No+se+pudo+crear+el+grupo`);
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function updateCohortStatus(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? ""); const cohortId = String(formData.get("cohortId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["draft", "open", "in_progress", "completed", "cancelled"].includes(status)) redirect(`/instructor/courses/${courseId}?error=Estado+del+grupo+inválido`);
  await supabase.from("cohorts").update({ status }).eq("id", cohortId).eq("course_id", courseId);
  const { data: course } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).single();
  if (!course) redirect("/instructor");
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function addLiveSession(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const moduleId = String(formData.get("moduleId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const meetUrl = String(formData.get("meetUrl") ?? "").trim();
  const validMeet = /^https:\/\/meet\.google\.com\/[a-z-]+(?:\?.*)?$/i.test(meetUrl);
  const status = String(formData.get("status") ?? "scheduled");
  const [{ data: cohort }, { data: module }] = await Promise.all([
    supabase.from("cohorts").select("starts_at,ends_at").eq("id", cohortId).single(),
    moduleId ? supabase.from("modules").select("id").eq("id", moduleId).eq("course_id", courseId).single() : Promise.resolve({ data: null }),
  ]);
  const start = parseLimaFormDateTime(startsAt); const end = parseLimaFormDateTime(endsAt);
  if (!cohort || !moduleId || !module || title.length < 3 || !start || !end || end <= start || start < new Date(cohort.starts_at) || end > new Date(cohort.ends_at) || !validMeet || status !== "scheduled") redirect(`/instructor/groups/${cohortId}?tab=classes&error=Revisa+la+clase,+las+fechas+y+el+enlace+de+Google+Meet`);
  const { error } = await supabase.from("live_sessions").insert({ course_id: courseId, cohort_id: cohortId, module_id: moduleId, title, description, starts_at: start.toISOString(), ends_at: end.toISOString(), meet_url: meetUrl });
  if (error) {
    console.error("Assigned instructor could not create live session", { code: error.code, message: error.message, courseId, cohortId });
    redirect(`/instructor/groups/${cohortId}?tab=classes&error=No+se+pudo+programar+la+clase`);
  }
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/learn/calendar");
  revalidatePath("/instructor/calendar");
  redirect(`/instructor/groups/${cohortId}?tab=classes&saved=1`);
}

export async function updateInstructorLiveSession(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const sessionId = String(formData.get("sessionId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const moduleId = String(formData.get("moduleId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim().slice(0, 1000);
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const meetUrl = String(formData.get("meetUrl") ?? "").trim();
  const status = String(formData.get("status") ?? "scheduled");
  const validMeet = /^https:\/\/meet\.google\.com\/[a-z-]+(?:\?.*)?$/i.test(meetUrl);
  const [{ data: cohort }, { data: module }, { data: session }] = await Promise.all([
    supabase.from("cohorts").select("starts_at,ends_at").eq("id", cohortId).eq("course_id", courseId).maybeSingle(),
    moduleId ? supabase.from("modules").select("id").eq("id", moduleId).eq("course_id", courseId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("live_sessions").select("id").eq("id", sessionId).eq("cohort_id", cohortId).eq("course_id", courseId).maybeSingle(),
  ]);
  const start = parseLimaFormDateTime(startsAt);
  const end = parseLimaFormDateTime(endsAt);
  const invalid = !session || !cohort || !moduleId || !module || title.length < 3 || !start || !end || end <= start || start < new Date(cohort.starts_at) || end > new Date(cohort.ends_at) || !validMeet || !["scheduled", "completed", "cancelled"].includes(status);
  if (invalid) redirect(`/instructor/groups/${cohortId}?tab=classes&error=Revisa+la+unidad,+las+fechas,+el+estado+y+el+enlace+de+Google+Meet`);

  const { data: updated, error } = await supabase.from("live_sessions").update({ module_id: moduleId, title, description, starts_at: start.toISOString(), ends_at: end.toISOString(), meet_url: meetUrl, status }).eq("id", sessionId).eq("cohort_id", cohortId).eq("course_id", courseId).select("id").maybeSingle();
  if (error || !updated) {
    console.error("Assigned instructor could not update live session", { code: error?.code, message: error?.message, courseId, cohortId, sessionId });
    redirect(`/instructor/groups/${cohortId}?tab=classes&error=No+se+pudo+actualizar+la+clase`);
  }
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/learn/calendar");
  revalidatePath("/learn/courses");
  revalidatePath("/instructor/calendar");
  redirect(`/instructor/groups/${cohortId}?tab=classes&saved=1`);
}

export async function addCourseRecording(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const liveSessionId = String(formData.get("liveSessionId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim().slice(0, 2000);
  const externalUrl = String(formData.get("externalUrl") ?? formData.get("youtubeUrl") ?? "").trim();
  const status = String(formData.get("status") ?? "published");
  const { data: session } = liveSessionId ? await supabase.from("live_sessions").select("id").eq("id", liveSessionId).eq("course_id", courseId).eq("cohort_id", cohortId).maybeSingle() : { data: null };
  if (title.length < 3 || title.length > 160 || !session || !validHttpsUrl(externalUrl) || externalUrl.length > 2000 || !["published", "hidden"].includes(status)) redirect(`/instructor/groups/${cohortId}?tab=content&error=Selecciona+la+clase+y+revisa+el+enlace+HTTPS`);
  const { error } = await supabase.from("course_recordings").insert({ course_id: courseId, cohort_id: cohortId, live_session_id: liveSessionId, title, description, youtube_url: externalUrl, provider: recordingProvider(externalUrl), status });
  if (error) redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+guardar+la+grabación`);
  revalidateContentViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=content&saved=1`);
}

export async function updateCourseRecording(formData: FormData) {
  const courseId=String(formData.get("courseId")??"");const cohortId=String(formData.get("cohortId")??"");const recordingId=String(formData.get("recordingId")??"");const liveSessionId=String(formData.get("liveSessionId")??"");const title=String(formData.get("title")??"").trim();const description=String(formData.get("description")??"").trim().slice(0,2000);const externalUrl=String(formData.get("externalUrl")??"").trim();const status=String(formData.get("status")??"published");
  const {supabase}=await assignedGroup(courseId,cohortId);
  const [{data:recording},{data:session}]=await Promise.all([supabase.from("course_recordings").select("id").eq("id",recordingId).eq("course_id",courseId).eq("cohort_id",cohortId).maybeSingle(),supabase.from("live_sessions").select("id").eq("id",liveSessionId).eq("course_id",courseId).eq("cohort_id",cohortId).maybeSingle()]);
  if(!recording||!session||title.length<3||title.length>160||!validHttpsUrl(externalUrl)||externalUrl.length>2000||!["published","hidden"].includes(status))redirect(`/instructor/groups/${cohortId}?tab=content&error=Revisa+los+datos+de+la+grabación`);
  const {data,error}=await supabase.from("course_recordings").update({live_session_id:liveSessionId,title,description,youtube_url:externalUrl,provider:recordingProvider(externalUrl),status,updated_at:new Date().toISOString()}).eq("id",recordingId).eq("course_id",courseId).eq("cohort_id",cohortId).select("id").maybeSingle();
  if(error||!data)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+actualizar+la+grabación`);revalidateContentViews(cohortId);redirect(`/instructor/groups/${cohortId}?tab=content&saved=1#recording-${recordingId}`);
}

export async function setCourseRecordingStatus(formData:FormData){const courseId=String(formData.get("courseId")??"");const cohortId=String(formData.get("cohortId")??"");const recordingId=String(formData.get("recordingId")??"");const status=String(formData.get("status")??"");if(!["published","hidden"].includes(status))redirect(`/instructor/groups/${cohortId}?tab=content&error=Estado+de+grabación+inválido`);const{supabase}=await assignedGroup(courseId,cohortId);const{data,error}=await supabase.from("course_recordings").update({status,updated_at:new Date().toISOString()}).eq("id",recordingId).eq("course_id",courseId).eq("cohort_id",cohortId).select("id").maybeSingle();if(error||!data)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+cambiar+el+estado`);revalidateContentViews(cohortId);redirect(`/instructor/groups/${cohortId}?tab=content&saved=1#recording-${recordingId}`);}

export async function deleteCourseRecording(formData:FormData){const courseId=String(formData.get("courseId")??"");const cohortId=String(formData.get("cohortId")??"");const recordingId=String(formData.get("recordingId")??"");const{supabase}=await assignedGroup(courseId,cohortId);const{data,error}=await supabase.from("course_recordings").delete().eq("id",recordingId).eq("course_id",courseId).eq("cohort_id",cohortId).select("id").maybeSingle();if(error||!data)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+eliminar+la+grabación`);revalidateContentViews(cohortId);redirect(`/instructor/groups/${cohortId}?tab=content&saved=1`);}

export async function addCourseAnnouncement(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const publishedAt = parseLimaDateTime(String(formData.get("publishedAt") ?? ""));
  const { data: unit } = await supabase.from("modules").select("id").eq("id", moduleId).eq("course_id", courseId).maybeSingle();
  if (!unit || title.length < 3 || title.length > 120 || body.length < 3 || body.length > 2000 || !["draft", "published"].includes(status) || !publishedAt) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=Revisa+la+unidad,+el+título,+el+mensaje+y+la+fecha`);
  const { error } = await supabase.from("course_announcements").insert({ course_id: courseId, cohort_id: cohortId, module_id: moduleId, title, body, status, is_pinned: false, published_at: publishedAt.toISOString() });
  if (error) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+guardar+el+aviso`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1`);
}

export async function updateCourseAnnouncement(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const publishedAt = parseLimaDateTime(String(formData.get("publishedAt") ?? ""));
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data: unit } = await supabase.from("modules").select("id").eq("id", moduleId).eq("course_id", courseId).maybeSingle();
  if (!unit || title.length < 3 || title.length > 120 || body.length < 3 || body.length > 2000 || !["draft", "published", "hidden"].includes(status) || !publishedAt) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=Revisa+la+configuración+del+aviso`);
  const { data, error } = await supabase.from("course_announcements").update({ module_id: moduleId, title, body, status, published_at: publishedAt.toISOString(), updated_at: new Date().toISOString() }).eq("id", announcementId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+actualizar+el+aviso`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1#announcement-${announcementId}`);
}

export async function setCourseAnnouncementStatus(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["draft", "published", "hidden"].includes(status)) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=Estado+de+aviso+inválido`);
  const { supabase } = await assignedGroup(courseId, cohortId);
  const updates: { status: string; updated_at: string; published_at?: string } = { status, updated_at: new Date().toISOString() };
  if (status === "published") updates.published_at = new Date().toISOString();
  const { data, error } = await supabase.from("course_announcements").update(updates).eq("id", announcementId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+cambiar+el+estado`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1#announcement-${announcementId}`);
}

export async function setCourseAnnouncementPinned(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");
  const isPinned = String(formData.get("isPinned") ?? "false") === "true";
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data, error } = await supabase.from("course_announcements").update({ is_pinned: isPinned, updated_at: new Date().toISOString() }).eq("id", announcementId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+actualizar+el+fijado`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1#announcement-${announcementId}`);
}

export async function duplicateCourseAnnouncement(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data: source } = await supabase.from("course_announcements").select("title,body,module_id").eq("id", announcementId).eq("course_id", courseId).eq("cohort_id", cohortId).maybeSingle();
  if (!source) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+encontró+el+aviso`);
  const title = `${source.title.slice(0, 112).trimEnd()} (copia)`;
  const { error } = await supabase.from("course_announcements").insert({ course_id: courseId, cohort_id: cohortId, module_id: source.module_id, title, body: source.body, status: "draft", is_pinned: false, published_at: new Date().toISOString() });
  if (error) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+duplicar+el+aviso`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1`);
}

export async function deleteCourseAnnouncement(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data, error } = await supabase.from("course_announcements").delete().eq("id", announcementId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=announcements&error=No+se+pudo+eliminar+el+aviso`);
  revalidateAnnouncementViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=announcements&saved=1`);
}

export async function createGroupActivity(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? ""); const cohortId = String(formData.get("cohortId") ?? "");
  const { supabase, user } = await assignedGroup(courseId, cohortId);
  const title = String(formData.get("title") ?? "").trim(); const description = String(formData.get("description") ?? "").trim();
  const activityType = String(formData.get("activityType") ?? "simple"); const status = String(formData.get("status") ?? "draft");
  const sessionId = String(formData.get("sessionId") ?? "") || null; const opensAt = String(formData.get("opensAt") ?? ""); const dueAt = String(formData.get("dueAt") ?? ""); const points = Number(formData.get("points") ?? 20);
  const [{ data: cohort }, { data: linkedSession }] = await Promise.all([
    supabase.from("cohorts").select("starts_at,ends_at").eq("id", cohortId).eq("course_id", courseId).maybeSingle(),
    supabase.from("live_sessions").select("id").eq("id", sessionId ?? "").eq("cohort_id", cohortId).eq("course_id", courseId).maybeSingle(),
  ]);
  const opens = opensAt ? parseLimaFormDateTime(opensAt) : null;
  const due = dueAt ? parseLimaFormDateTime(dueAt) : null;
  const invalidDates = Boolean((opensAt && !opens) || (dueAt && !due) || (opens && due && due <= opens) || (opens && cohort && (opens < new Date(cohort.starts_at) || opens > new Date(cohort.ends_at))) || (due && cohort && (due < new Date(cohort.starts_at) || due > new Date(cohort.ends_at))));
  if (!cohort || !sessionId || !linkedSession || title.length < 3 || description.length < 10 || !["task","quiz","project","simple"].includes(activityType) || !["draft","published"].includes(status) || !Number.isFinite(points) || points < 0 || points > 1000 || invalidDates) redirect(`/instructor/groups/${cohortId}?tab=activities&error=Completa+los+datos,+las+fechas+y+la+clase+obligatoria`);
  const { error } = await supabase.from("activities").insert({ course_id:courseId, cohort_id:cohortId, session_id:sessionId, title, description, activity_type:activityType, opens_at:opens?.toISOString()??null, due_at:due?.toISOString()??null, points, status, created_by:user.id });
  if (error) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+crear+la+actividad`);
  revalidateActivityViews(cohortId); redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1`);
}

export async function updateInstructorActivity(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const activityType = String(formData.get("activityType") ?? "simple");
  const sessionId = String(formData.get("sessionId") ?? "") || null;
  const opensAt = String(formData.get("opensAt") ?? "");
  const dueAt = String(formData.get("dueAt") ?? "");
  const pointsText = String(formData.get("points") ?? "").trim();
  const points = Number(pointsText);
  const status = String(formData.get("status") ?? "draft");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const [{ data: cohort }, { data: activity }, { data: linkedSession }, { data: gradedSubmissions }] = await Promise.all([
    supabase.from("cohorts").select("starts_at,ends_at").eq("id", cohortId).eq("course_id", courseId).maybeSingle(),
    supabase.from("activities").select("id").eq("id", activityId).eq("cohort_id", cohortId).eq("course_id", courseId).maybeSingle(),
    supabase.from("live_sessions").select("id").eq("id", sessionId ?? "").eq("cohort_id", cohortId).eq("course_id", courseId).maybeSingle(),
    supabase.from("activity_submissions").select("score").eq("activity_id", activityId).not("score", "is", null),
  ]);
  const opens = opensAt ? parseLimaFormDateTime(opensAt) : null;
  const due = dueAt ? parseLimaFormDateTime(dueAt) : null;
  const invalidDates = Boolean((opensAt && !opens) || (dueAt && !due) || (opens && due && due <= opens) || (opens && cohort && (opens < new Date(cohort.starts_at) || opens > new Date(cohort.ends_at))) || (due && cohort && (due < new Date(cohort.starts_at) || due > new Date(cohort.ends_at))));
  const scoreExceedsMaximum = (gradedSubmissions ?? []).some((submission) => Number(submission.score) > points);
  const invalid = !cohort || !activity || !sessionId || !linkedSession || title.length < 3 || description.length < 10 || !["task", "quiz", "project", "simple"].includes(activityType) || !["draft", "published", "in_review", "finalized", "hidden"].includes(status) || !pointsText || !Number.isFinite(points) || points < 0 || points > 1000 || scoreExceedsMaximum || invalidDates;
  if (invalid) redirect(`/instructor/groups/${cohortId}?tab=activities&error=Revisa+la+configuración+de+la+actividad`);

  const { data: updated, error } = await supabase.from("activities").update({ title, description, activity_type: activityType, session_id: sessionId, opens_at: opens?.toISOString() ?? null, due_at: due?.toISOString() ?? null, points, status, updated_at: new Date().toISOString() }).eq("id", activityId).eq("cohort_id", cohortId).eq("course_id", courseId).select("id").maybeSingle();
  if (error || !updated) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+actualizar+la+actividad`);
  revalidateActivityViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1`);
}

export async function setInstructorActivityStatus(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["draft", "published", "in_review", "finalized", "hidden"].includes(status)) redirect(`/instructor/groups/${cohortId}?tab=activities&error=Selecciona+un+estado+válido`);
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data, error } = await supabase.from("activities").update({ status, updated_at: new Date().toISOString() }).eq("id", activityId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+actualizar+el+estado`);
  revalidateActivityViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1#activity-${activityId}`);
}

export async function duplicateInstructorActivity(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  const { supabase, user } = await assignedGroup(courseId, cohortId);
  const { data: source } = await supabase.from("activities").select("title,description,activity_type,session_id,opens_at,due_at,points").eq("id", activityId).eq("course_id", courseId).eq("cohort_id", cohortId).maybeSingle();
  if (!source) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+encontró+la+actividad`);
  const copyTitle = `${source.title.slice(0, 132).trimEnd()} (copia)`;
  const { error } = await supabase.from("activities").insert({ ...source, course_id: courseId, cohort_id: cohortId, title: copyTitle, status: "draft", created_by: user.id });
  if (error) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+duplicar+la+actividad`);
  revalidateActivityViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1`);
}

export async function deleteInstructorActivity(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { count, error: countError } = await supabase.from("activity_submissions").select("id", { count: "exact", head: true }).eq("activity_id", activityId);
  if (countError) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+verificar+la+actividad`);
  if ((count ?? 0) > 0) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+puedes+eliminar+una+actividad+con+entregas.+Puedes+ocultarla`);
  const { data, error } = await supabase.from("activities").delete().eq("id", activityId).eq("course_id", courseId).eq("cohort_id", cohortId).select("id").maybeSingle();
  if (error || !data) redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+eliminar+la+actividad`);
  revalidateActivityViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1`);
}

export async function reviewActivitySubmission(formData: FormData) {
  const submissionId=String(formData.get("submissionId")??"");
  const courseId=String(formData.get("courseId")??"");
  const cohortId=String(formData.get("cohortId")??"");
  const activityId=String(formData.get("activityId")??"");
  const feedback=String(formData.get("feedback")??"").trim();
  const scoreText=String(formData.get("score")??"").trim();
  const score=Number(scoreText);
  const {supabase}=await assignedGroup(courseId,cohortId);
  const {data:submission}=await supabase.from("activity_submissions").select("id,activity_id,activities!inner(points,course_id,cohort_id)").eq("id",submissionId).eq("activity_id",activityId).eq("activities.course_id",courseId).eq("activities.cohort_id",cohortId).maybeSingle();
  const activity=Array.isArray(submission?.activities)?submission.activities[0]:submission?.activities;
  if(!submission||!activity||!scoreText||!Number.isFinite(score)||score<0||score>activity.points||feedback.length>2000)redirect(`/instructor/groups/${cohortId}?tab=activities&error=Revisa+la+calificación+y+los+datos+de+la+entrega`);
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/auth?next=/instructor");
  const {data:reviewed,error}=await supabase.from("activity_submissions").update({score,feedback,status:"reviewed",reviewed_at:new Date().toISOString(),reviewed_by:user.id}).eq("id",submissionId).eq("activity_id",activityId).select("id").maybeSingle();
  if(error||!reviewed)redirect(`/instructor/groups/${cohortId}?tab=activities&error=No+se+pudo+guardar+la+evaluación`);
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/learn/activities");
  redirect(`/instructor/groups/${cohortId}?tab=activities&saved=1`);
}

export async function saveInstructorAttendanceBulk(formData: FormData) {
  const courseId=String(formData.get("courseId")??"");
  const cohortId=String(formData.get("cohortId")??"");
  const sessionId=String(formData.get("sessionId")??"");
  const rawReturnTo=String(formData.get("returnTo")??"");
  const fallback=`/instructor/groups/${cohortId}?tab=attendance&session=${sessionId}`;
  const returnTo=rawReturnTo.startsWith("/instructor/attendance")||rawReturnTo.startsWith(`/instructor/groups/${cohortId}?`)?rawReturnTo:fallback;
  const target=(kind:"saved"|"error",message:string)=>{const url=new URL(returnTo,"http://rodox.local");url.searchParams.delete(kind==="saved"?"error":"saved");url.searchParams.set(kind,message);return `${url.pathname}${url.search}`;};
  const {supabase}=await assignedGroup(courseId,cohortId);
  const {data:{user}}=await supabase.auth.getUser();
  const [{data:session},{data:members},{data:existing}]=await Promise.all([
    supabase.from("live_sessions").select("id,starts_at,status").eq("id",sessionId).eq("course_id",courseId).eq("cohort_id",cohortId).maybeSingle(),
    supabase.from("cohort_memberships").select("user_id").eq("cohort_id",cohortId).eq("course_id",courseId).eq("status","active"),
    supabase.from("attendance_records").select("user_id,entered_at,exited_at").eq("session_id",sessionId),
  ]);
  const now=new Date();
  if(!user||!session||session.status==="cancelled"||new Date(session.starts_at)>now||!members?.length)redirect(target("error","La asistencia solo se habilita cuando inicia una clase válida con estudiantes activos"));
  const validStatuses=["present","late","early_departure","absent","excused"];
  const existingByUser=new Map((existing??[]).map((record)=>[record.user_id,record]));
  const markedAt=now.toISOString();
  const rows=members.map((member)=>{const status=String(formData.get(`status:${member.user_id}`)??"");const notes=String(formData.get(`notes:${member.user_id}`)??"").trim().slice(0,300);if(!validStatuses.includes(status))redirect(target("error","Selecciona un estado válido para cada estudiante"));const previous=existingByUser.get(member.user_id);const attended=["present","late","early_departure"].includes(status);return {session_id:sessionId,user_id:member.user_id,status,notes,entered_at:attended?(previous?.entered_at??markedAt):null,exited_at:status==="early_departure"?(previous?.exited_at??markedAt):null,marked_by:user.id,marked_at:markedAt};});
  const {error}=await supabase.from("attendance_records").upsert(rows,{onConflict:"session_id,user_id"});
  if(error){console.error("Bulk attendance save failed",{code:error.code,message:error.message,courseId,cohortId,sessionId});redirect(target("error","No se pudo guardar el registro de asistencia"));}
  revalidatePath(`/instructor/groups/${cohortId}`);
  revalidatePath("/instructor/attendance");
  revalidatePath("/admin/attendance");
  redirect(target("saved","1"));
}

export async function updateModule(formData: FormData) {
  const { supabase } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? ""); const moduleId = String(formData.get("moduleId") ?? "");
  const title = String(formData.get("title") ?? "").trim(); const description = String(formData.get("description") ?? "").trim();
  if (title.length < 3) redirect(`/instructor/courses/${courseId}?error=La+unidad+necesita+un+nombre`);
  await supabase.from("modules").update({ title, description }).eq("id", moduleId).eq("course_id", courseId);
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function updateLesson(formData: FormData) {
  const { supabase } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? ""); const lessonId = String(formData.get("lessonId") ?? "");
  const title = String(formData.get("title") ?? "").trim(); const description = String(formData.get("description") ?? "").trim(); const content = String(formData.get("content") ?? "").trim(); const duration = Number(formData.get("duration") ?? 0);
  if (title.length < 3 || content.length < 10) redirect(`/instructor/courses/${courseId}?error=Revisa+el+contenido+de+la+lección`);
  await supabase.from("lessons").update({ title, description, content, duration_minutes: duration > 0 ? duration : null }).eq("id", lessonId).eq("course_id", courseId);
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function moveCurriculumItem(formData: FormData) {
  const { supabase } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? ""); const itemId = String(formData.get("itemId") ?? "");
  const kind = String(formData.get("kind") ?? ""); const direction = String(formData.get("direction") ?? "");
  await supabase.rpc("move_curriculum_item", { item_kind: kind, item_uuid: itemId, direction });
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function deleteCurriculumItem(formData: FormData) {
  const { supabase } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? ""); const itemId = String(formData.get("itemId") ?? ""); const kind = String(formData.get("kind") ?? "");
  if (String(formData.get("confirmation") ?? "") !== "ELIMINAR") redirect(`/instructor/courses/${courseId}?error=Escribe+ELIMINAR+para+confirmar`);
  if (kind === "module") {
    const { count } = await supabase.from("modules").select("id", { count: "exact", head: true }).eq("course_id", courseId);
    if ((count ?? 0) <= 1) redirect(`/instructor/courses/${courseId}?error=El+curso+debe+conservar+al+menos+una+unidad`);
    await supabase.from("modules").delete().eq("id", itemId).eq("course_id", courseId);
  } else if (kind === "lesson") {
    await supabase.from("lessons").delete().eq("id", itemId).eq("course_id", courseId);
  }
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function updateCourseAsset(formData:FormData){
  const courseId=String(formData.get("courseId")??"");const cohortId=String(formData.get("cohortId")??"");const assetId=String(formData.get("assetId")??"");const title=String(formData.get("title")??"").trim();const status=String(formData.get("status")??"published");
  if(title.length<1||title.length>180||!["published","hidden"].includes(status))redirect(`/instructor/groups/${cohortId}?tab=content&error=Revisa+el+nombre+y+estado+del+material`);
  const{supabase}=await assignedGroup(courseId,cohortId);const{data,error}=await supabase.from("course_assets").update({title,status,updated_at:new Date().toISOString()}).eq("id",assetId).eq("course_id",courseId).select("id").maybeSingle();if(error||!data)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+actualizar+el+material`);revalidateContentViews(cohortId);redirect(`/instructor/groups/${cohortId}?tab=content&saved=1#asset-${assetId}`);
}

export async function setCourseAssetStatus(formData:FormData){const courseId=String(formData.get("courseId")??"");const cohortId=String(formData.get("cohortId")??"");const assetId=String(formData.get("assetId")??"");const status=String(formData.get("status")??"");if(!["published","hidden"].includes(status))redirect(`/instructor/groups/${cohortId}?tab=content&error=Estado+de+material+inválido`);const{supabase}=await assignedGroup(courseId,cohortId);const{data,error}=await supabase.from("course_assets").update({status,updated_at:new Date().toISOString()}).eq("id",assetId).eq("course_id",courseId).select("id").maybeSingle();if(error||!data)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+cambiar+el+estado`);revalidateContentViews(cohortId);redirect(`/instructor/groups/${cohortId}?tab=content&saved=1#asset-${assetId}`);}

export async function deleteCourseAsset(formData: FormData) {
  const courseId = String(formData.get("courseId") ?? ""); const assetId = String(formData.get("assetId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const { supabase } = await assignedGroup(courseId, cohortId);
  const { data: asset } = await supabase.from("course_assets").select("id,storage_path").eq("id", assetId).eq("course_id", courseId).maybeSingle();
  if (!asset) redirect(`/instructor/groups/${cohortId}?tab=content&error=Recurso+no+encontrado`);
  const { data: deleted, error } = await supabase.from("course_assets").delete().eq("id", asset.id).eq("course_id",courseId).select("id").maybeSingle();
  if(error||!deleted)redirect(`/instructor/groups/${cohortId}?tab=content&error=No+se+pudo+eliminar+el+material`);
  const removed = await supabase.storage.from("course-assets").remove([asset.storage_path]);
  if(removed.error)console.error("Deleted asset metadata but storage cleanup failed",{code:removed.error.name,message:removed.error.message,assetId,courseId});
  revalidateContentViews(cohortId);
  redirect(`/instructor/groups/${cohortId}?tab=content&saved=1`);
}

export async function addModule(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const { data: course } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).single();
  if (!course || title.length < 3) redirect(`/instructor/courses/${courseId}?error=Escribe+un+nombre+de+unidad`);
  const { data: last } = await supabase.from("modules").select("position").eq("course_id", courseId).order("position", { ascending: false }).limit(1).maybeSingle();
  await supabase.from("modules").insert({ course_id: courseId, title, description, position: (last?.position ?? 0) + 1 });
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function addLesson(formData: FormData) {
  const { supabase, user } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const duration = Number(formData.get("duration") ?? 0);
  const { data: module } = await supabase.from("modules").select("id,course_id,courses!inner(instructor_id)").eq("id", moduleId).eq("course_id", courseId).single();
  const owner = module && (module.courses as unknown as { instructor_id: string }).instructor_id === user.id;
  if (!owner || title.length < 3 || content.length < 10) redirect(`/instructor/courses/${courseId}?error=Completa+el+contenido+de+la+lección`);
  const { data: last } = await supabase.from("lessons").select("position").eq("module_id", moduleId).order("position", { ascending: false }).limit(1).maybeSingle();
  await supabase.from("lessons").insert({ course_id: courseId, module_id: moduleId, title, description, content, position: (last?.position ?? 0) + 1, duration_minutes: duration > 0 ? duration : null });
  revalidatePath(`/instructor/courses/${courseId}`);
}

export async function togglePublish(formData: FormData) {
  const { supabase } = await authenticatedClient();
  const courseId = String(formData.get("courseId") ?? "");
  const { data, error } = await supabase.rpc("submit_course_for_review", { course_uuid: courseId });
  if (error || !data) redirect(`/instructor/courses/${courseId}?error=Agrega+una+lección+o+revisa+el+estado+del+curso`);
  revalidatePath("/instructor");
  revalidatePath(`/instructor/courses/${courseId}`);
  redirect(`/instructor/courses/${courseId}?submitted=1`);
}
