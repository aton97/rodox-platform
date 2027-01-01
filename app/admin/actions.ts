"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseLimaInput } from "@/lib/datetime";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

async function adminClient() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin/courses");
  const { data: profile } = await supabase.from("profiles").select("platform_role").eq("id", user.id).single();
  if (profile?.platform_role !== "admin") redirect("/learn/courses");
  return { supabase, user };
}

function groupReturnPath(formData: FormData, fallback: string) {
  const requested = String(formData.get("returnTo") ?? "");
  return /^\/admin\/groups\/[0-9a-f-]+(?:\?tab=(?:schedule|students))?$/i.test(requested) ? requested : fallback;
}

function appendQuery(path: string, query: string) {
  return `${path}${path.includes("?") ? "&" : "?"}${query}`;
}

function settingsRedirect(tab: string, message: string, kind: "saved" | "error" = "saved"): never {
  redirect(`/admin/settings?tab=${tab}&${kind}=${encodeURIComponent(message)}`);
}

function requiredNumber(formData: FormData, key: string, minimum: number, maximum: number) {
  const value = Number(formData.get(key));
  return Number.isFinite(value) && value >= minimum && value <= maximum ? value : null;
}

export async function updateAdminProfileSettings(formData: FormData) {
  const { supabase, user } = await adminClient();
  const fullName = String(formData.get("fullName") ?? "").trim();
  if (fullName.length < 3 || fullName.length > 100) settingsRedirect("profile", "Escribe un nombre válido.", "error");
  const { error } = await supabase.from("profiles").update({ full_name: fullName, updated_at: new Date().toISOString() }).eq("id", user.id);
  if (error) settingsRedirect("profile", "No se pudo actualizar el perfil.", "error");
  revalidatePath("/admin/settings");
  settingsRedirect("profile", "Perfil actualizado correctamente.");
}

export async function updateInstitutionSettings(formData: FormData) {
  const { supabase, user } = await adminClient();
  const institutionName = String(formData.get("institutionName") ?? "").trim();
  const institutionEmail = String(formData.get("institutionEmail") ?? "").trim();
  const institutionPhone = String(formData.get("institutionPhone") ?? "").trim();
  const institutionAddress = String(formData.get("institutionAddress") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "America/Lima");
  const locale = String(formData.get("locale") ?? "es-PE");
  if (institutionName.length < 2 || institutionName.length > 120) settingsRedirect("institution", "Escribe un nombre institucional válido.", "error");
  if (institutionEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(institutionEmail)) settingsRedirect("institution", "El correo institucional no es válido.", "error");
  if (![/^America\/Lima$/, /^America\/Bogota$/, /^America\/Mexico_City$/, /^America\/Santiago$/, /^Europe\/Madrid$/].some((pattern) => pattern.test(timezone))) settingsRedirect("institution", "Selecciona una zona horaria válida.", "error");
  if (!["es-PE", "es-CO", "es-MX", "es-CL", "es-ES"].includes(locale)) settingsRedirect("institution", "Selecciona una región válida.", "error");
  const { error } = await supabase.from("platform_settings").update({ institution_name: institutionName, institution_email: institutionEmail, institution_phone: institutionPhone, institution_address: institutionAddress, timezone, locale, updated_at: new Date().toISOString(), updated_by: user.id }).eq("id", "default");
  if (error) settingsRedirect("institution", "No se pudo guardar la información institucional.", "error");
  revalidatePath("/admin/settings");
  settingsRedirect("institution", "Información institucional guardada.");
}

export async function updateAcademicSettings(formData: FormData) {
  const { supabase, user } = await adminClient();
  const capacity = requiredNumber(formData, "defaultGroupCapacity", 1, 500);
  const duration = requiredNumber(formData, "defaultClassDurationMinutes", 15, 480);
  const attendance = requiredNumber(formData, "minimumAttendancePercent", 0, 100);
  const passingGrade = requiredNumber(formData, "passingGrade", 0, 20);
  if (capacity === null || duration === null || attendance === null || passingGrade === null) settingsRedirect("academic", "Revisa los valores académicos ingresados.", "error");
  const { error } = await supabase.from("platform_settings").update({ default_group_capacity: capacity, default_class_duration_minutes: duration, minimum_attendance_percent: attendance, passing_grade: passingGrade, allow_late_submissions: formData.get("allowLateSubmissions") === "on", updated_at: new Date().toISOString(), updated_by: user.id }).eq("id", "default");
  if (error) settingsRedirect("academic", "No se pudo guardar la configuración académica.", "error");
  revalidatePath("/admin/settings");
  settingsRedirect("academic", "Configuración académica guardada.");
}

export async function updateNotificationSettings(formData: FormData) {
  const { supabase, user } = await adminClient();
  const { error } = await supabase.from("platform_settings").update({
    notify_new_enrollment: formData.get("notifyNewEnrollment") === "on",
    notify_class_changes: formData.get("notifyClassChanges") === "on",
    notify_pending_submissions: formData.get("notifyPendingSubmissions") === "on",
    notify_certificate_issued: formData.get("notifyCertificateIssued") === "on",
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  }).eq("id", "default");
  if (error) settingsRedirect("notifications", "No se pudieron guardar las notificaciones.", "error");
  revalidatePath("/admin/settings");
  settingsRedirect("notifications", "Preferencias de notificación guardadas.");
}

export async function createAdminCourse(formData: FormData) {
  const { supabase } = await adminClient();
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const level = String(formData.get("level") ?? "Básico");
  const instructorId = String(formData.get("instructorId") ?? "");
  if (title.length < 5 || summary.length < 20 || !instructorId || !["Básico", "Intermedio", "Avanzado"].includes(level)) redirect("/admin/courses/new?error=Completa+los+datos+y+asigna+un+docente");
  const baseSlug = slugify(title) || "curso";
  const { data: collision } = await supabase.from("courses").select("id").eq("slug", baseSlug).maybeSingle();
  const slug = collision ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}` : baseSlug;
  const { data: course, error } = await supabase.from("courses").insert({ instructor_id: instructorId, title, summary, level, slug, status: "draft" }).select("id").single();
  if (error || !course) redirect(`/admin/courses/new?error=${encodeURIComponent(error?.message || "No se pudo crear el curso")}`);
  const { error: moduleError } = await supabase.from("modules").insert({ course_id: course.id, title: "Introducción", description: "Primera unidad del programa definido por administración.", position: 1 });
  if (moduleError) redirect(`/admin/courses/${course.id}?created=1&error=${encodeURIComponent("El curso se creó, pero no se pudo agregar la unidad inicial")}`);
  revalidatePath("/admin");
  revalidatePath("/instructor");
  redirect(`/admin/courses/${course.id}?created=1`);
}

export async function publishAdminCourse(formData: FormData) {
  const { supabase, user } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) redirect("/admin/courses?error=Curso+inválido");
  const { error } = await supabase.from("courses").update({
    status: "published",
    moderation_status: "approved",
    moderation_note: "Publicado directamente por administración.",
    reviewed_at: new Date().toISOString(),
    reviewed_by: user.id,
  }).eq("id", courseId);
  if (error) redirect(`/admin/courses/${courseId}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/courses");
  revalidatePath("/learn/courses");
  redirect(`/admin/courses/${courseId}?saved=publication`);
}

export async function updateAdminCourse(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) redirect("/admin/courses?error=Curso+inválido");
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  const level = String(formData.get("level") ?? "");
  const price = requiredNumber(formData, "price", 0, 100000);
  const listPrice = requiredNumber(formData, "listPrice", 0, 100000);
  const fail = (message: string): never => redirect(`/admin/courses/${courseId}?error=${encodeURIComponent(message)}`);
  if (title.length < 5 || title.length > 140 || summary.length < 20 || summary.length > 600 || !["Básico", "Intermedio", "Avanzado"].includes(level)) fail("Revisa el título, la descripción y el nivel del curso.");
  if (price === null || listPrice === null) return fail("Ingresa un precio válido.");
  if (listPrice && (!price || listPrice <= price)) fail("El precio regular debe ser mayor que el precio actual.");
  const { data, error } = await supabase.from("courses").update({ title, summary, level, price_cents: Math.round(price * 100), list_price_cents: listPrice ? Math.round(listPrice * 100) : null, currency: "PEN" }).eq("id", courseId).select("id");
  if (error) console.error("Admin course update failed", { code: error.code, message: error.message, courseId });
  if (error || !data.length) fail("No se pudo guardar la ficha del curso.");
  revalidatePath("/admin/courses"); revalidatePath(`/admin/courses/${courseId}`); revalidatePath("/learn/courses");
  redirect(`/admin/courses/${courseId}?saved=course`);
}

export async function hideAdminCourse(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(courseId)) redirect("/admin/courses?error=Curso+inválido");
  const { data, error } = await supabase.from("courses").update({ status: "draft", moderation_status: "not_submitted", moderation_note: "", reviewed_at: null, reviewed_by: null }).eq("id", courseId).select("id");
  if (error || !data.length) redirect(`/admin/courses/${courseId}?error=${encodeURIComponent("No se pudo ocultar el curso.")}`);
  revalidatePath("/admin/courses"); revalidatePath(`/admin/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?saved=hidden`);
}

export async function createAdminModule(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!courseId || title.length < 3) redirect(`/admin/courses/${courseId}?tab=programa&error=Escribe+el+nombre+de+la+unidad`);
  const { data: last } = await supabase.from("modules").select("position").eq("course_id", courseId).order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("modules").insert({ course_id: courseId, title, description, position: (last?.position ?? 0) + 1 });
  if (error) redirect(`/admin/courses/${courseId}?tab=programa&error=No+se+pudo+crear+la+unidad`);
  revalidatePath(`/admin/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?tab=programa&saved=module`);
}

export async function createAdminLesson(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!courseId || !moduleId || title.length < 3) redirect(`/admin/courses/${courseId}?tab=programa&error=Completa+la+unidad+y+la+clase`);
  const { data: last } = await supabase.from("lessons").select("position").eq("module_id", moduleId).order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("lessons").insert({ course_id: courseId, module_id: moduleId, title, description, content: description || title, position: (last?.position ?? 0) + 1 });
  if (error) redirect(`/admin/courses/${courseId}?tab=programa&error=No+se+pudo+crear+la+clase+del+programa`);
  revalidatePath(`/admin/courses/${courseId}`); revalidatePath(`/instructor/courses/${courseId}`);
  redirect(`/admin/courses/${courseId}?tab=programa&saved=lesson`);
}

export async function createAdminCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const capacity = Number(formData.get("capacity") ?? 0);
  const status = String(formData.get("status") ?? "draft");
  const period = String(formData.get("period") ?? "").trim();
  const section = String(formData.get("section") ?? "").trim();
  const scheduleText = String(formData.get("scheduleText") ?? "").trim();
  const fromGroups = String(formData.get("fromGroups") ?? "") === "1";
  const errorPath = fromGroups ? "/admin/groups/new" : `/admin/courses/${courseId}?tab=grupos`;
  const redirectWithError: (message: string) => never = (message) => redirect(appendQuery(errorPath, `error=${encodeURIComponent(message)}`));
  const startDate = parseLimaInput(startsAt);
  const endDate = parseLimaInput(endsAt);

  if (!courseId) redirectWithError("Selecciona el curso del grupo.");
  if (name.length < 3) redirectWithError("El nombre del grupo debe tener al menos 3 caracteres.");
  if (!period) redirectWithError("Completa el periodo académico del grupo.");
  if (!section) redirectWithError("Completa la sección del grupo.");
  if (!scheduleText) redirectWithError("Completa los días y el horario del grupo.");
  if (!startDate) redirectWithError("Selecciona una fecha de inicio válida.");
  if (!endDate) redirectWithError("Selecciona una fecha de finalización válida.");
  if (endDate <= startDate) redirectWithError("La fecha de finalización debe ser posterior a la fecha de inicio.");
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) redirectWithError("La capacidad debe ser un número entre 1 y 500.");
  if (!["draft", "open", "in_progress"].includes(status)) redirectWithError("Selecciona un estado válido para el grupo.");

  const { data: cohort, error } = await supabase.from("cohorts").insert({ course_id: courseId, name, period, section, modality: "live", schedule_text: scheduleText, starts_at: startDate.toISOString(), ends_at: endDate.toISOString(), capacity, status }).select("id").single();
  if (error || !cohort) {
    console.error("Admin cohort creation failed", { code: error?.code, message: error?.message, details: error?.details, hint: error?.hint });
    redirect(appendQuery(errorPath, `error=${encodeURIComponent("No se pudo crear el grupo. Verifica los datos e inténtalo nuevamente.")}`));
  }
  revalidatePath(`/admin/courses/${courseId}`); revalidatePath(`/instructor/courses/${courseId}`);
  revalidatePath("/admin/groups");
  if (fromGroups) redirect(`/admin/groups/${cohort.id}?created=1`);
  redirect(`/admin/courses/${courseId}?tab=grupos&saved=cohort`);
}

export async function createAdminLiveSession(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const meetUrl = String(formData.get("meetUrl") ?? "").trim();
  const sessionStart = parseLimaInput(startsAt); const sessionEnd = parseLimaInput(endsAt);
  const returnTo = groupReturnPath(formData, `/admin/courses/${courseId}?tab=cronograma`);
  if (!courseId || !cohortId || title.length < 3 || !sessionStart || !sessionEnd || sessionEnd <= sessionStart || !/^https:\/\/meet\.google\.com\/[a-z-]+(?:\?.*)?$/i.test(meetUrl)) redirect(appendQuery(returnTo, "error=Revisa+la+clase+y+el+enlace+de+Google+Meet"));
  const { data: cohort } = await supabase.from("cohorts").select("id,course_id,starts_at,ends_at,status").eq("id", cohortId).single();
  if (!cohort || cohort.course_id !== courseId || ["completed", "cancelled"].includes(cohort.status) || sessionStart < new Date(cohort.starts_at) || sessionEnd > new Date(cohort.ends_at)) redirect(appendQuery(returnTo, "error=La+clase+debe+estar+dentro+del+periodo+activo+del+grupo"));
  const { error } = await supabase.from("live_sessions").insert({ course_id: courseId, cohort_id: cohortId, module_id: moduleId, title, starts_at: sessionStart.toISOString(), ends_at: sessionEnd.toISOString(), meet_url: meetUrl, status: "scheduled" });
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+programar+la+clase"));
  revalidatePath(`/admin/courses/${courseId}`); revalidatePath(`/instructor/courses/${courseId}`); revalidatePath(`/instructor/groups/${cohortId}`); revalidatePath("/learn/calendar"); revalidatePath("/learn/courses");
  revalidatePath(returnTo.split("?")[0]);
  redirect(appendQuery(returnTo, "saved=session"));
}

export async function updateAdminLiveSession(formData: FormData) {
  const { supabase } = await adminClient();
  const sessionId = String(formData.get("sessionId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const moduleId = String(formData.get("moduleId") ?? "") || null;
  const title = String(formData.get("title") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const meetUrl = String(formData.get("meetUrl") ?? "").trim();
  const sessionStart = parseLimaInput(startsAt); const sessionEnd = parseLimaInput(endsAt);
  const returnTo = `/admin/groups/${cohortId}?tab=schedule`;
  if (!sessionId || !cohortId || title.length < 3 || !sessionStart || !sessionEnd || sessionEnd <= sessionStart || !/^https:\/\/meet\.google\.com\/[a-z-]+(?:\?.*)?$/i.test(meetUrl)) redirect(appendQuery(returnTo, "error=Revisa+los+datos+de+la+clase"));
  const { data: cohort } = await supabase.from("cohorts").select("starts_at,ends_at,status").eq("id", cohortId).single();
  if (!cohort || ["completed", "cancelled"].includes(cohort.status) || sessionStart < new Date(cohort.starts_at) || sessionEnd > new Date(cohort.ends_at)) redirect(appendQuery(returnTo, "error=La+clase+debe+estar+dentro+del+periodo+activo+del+grupo"));
  const { error } = await supabase.from("live_sessions").update({ module_id: moduleId, title, starts_at: sessionStart.toISOString(), ends_at: sessionEnd.toISOString(), meet_url: meetUrl }).eq("id", sessionId).eq("cohort_id", cohortId);
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+reprogramar+la+clase"));
  revalidatePath(returnTo.split("?")[0]); revalidatePath("/admin/classes"); revalidatePath(`/instructor/groups/${cohortId}`); revalidatePath("/learn/calendar"); revalidatePath("/learn/courses");
  redirect(appendQuery(returnTo, "saved=session"));
}

export async function setAdminLiveSessionStatus(formData: FormData) {
  const { supabase } = await adminClient();
  const sessionId = String(formData.get("sessionId") ?? ""); const cohortId = String(formData.get("cohortId") ?? "");
  const status = String(formData.get("status") ?? ""); const returnTo = `/admin/groups/${cohortId}?tab=schedule`;
  if (!sessionId || !cohortId || !["scheduled", "completed", "cancelled"].includes(status)) redirect(appendQuery(returnTo, "error=Estado+de+clase+inválido"));
  const { error } = await supabase.from("live_sessions").update({ status }).eq("id", sessionId).eq("cohort_id", cohortId);
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+actualizar+el+estado+de+la+clase"));
  revalidatePath(returnTo.split("?")[0]); revalidatePath("/admin/classes"); revalidatePath(`/instructor/groups/${cohortId}`); revalidatePath("/learn/calendar"); revalidatePath("/learn/courses");
  redirect(appendQuery(returnTo, "saved=session"));
}

export async function setAdminActivityStatus(formData: FormData) {
  const { supabase } = await adminClient();
  const activityId = String(formData.get("activityId") ?? "");
  const status = String(formData.get("status") ?? "");
  const requested = String(formData.get("returnTo") ?? "/admin/activities");
  const returnTo = requested.startsWith("/admin/activities") ? requested : "/admin/activities";
  if (!activityId || !["draft", "published", "in_review", "finalized", "hidden"].includes(status)) redirect(`${returnTo}?error=Estado+de+actividad+inválido`);
  const { error } = await supabase.from("activities").update({ status, updated_at: new Date().toISOString() }).eq("id", activityId);
  if (error) redirect(`${returnTo}?error=No+se+pudo+actualizar+la+actividad`);
  revalidatePath("/admin/activities"); revalidatePath("/learn/courses");
  redirect(`${returnTo}?saved=activity`);
}

export async function saveAdminAttendance(formData: FormData) {
  const { supabase, user } = await adminClient();
  const sessionId = String(formData.get("sessionId") ?? ""); const cohortId = String(formData.get("cohortId") ?? ""); const userId = String(formData.get("userId") ?? "");
  const status = String(formData.get("status") ?? ""); const enteredAt = String(formData.get("enteredAt") ?? ""); const exitedAt = String(formData.get("exitedAt") ?? ""); const notes = String(formData.get("notes") ?? "").trim().slice(0, 300);
  const returnTo = `/admin/attendance?cohort=${encodeURIComponent(cohortId)}&session=${encodeURIComponent(sessionId)}`;
  if (!sessionId || !cohortId || !userId || !["present", "late", "early_departure", "absent", "excused"].includes(status)) redirect(`${returnTo}&error=Registro+inválido`);
  const [{ data: session }, { data: membership }] = await Promise.all([supabase.from("live_sessions").select("id,cohort_id").eq("id", sessionId).single(), supabase.from("cohort_memberships").select("id").eq("cohort_id", cohortId).eq("user_id", userId).eq("status", "active").maybeSingle()]);
  if (!session || session.cohort_id !== cohortId || !membership) redirect(`${returnTo}&error=El+estudiante+no+pertenece+a+esta+clase`);
  const entered = enteredAt ? parseLimaInput(enteredAt) : null; const exited = exitedAt ? parseLimaInput(exitedAt) : null;
  if ((enteredAt && !entered) || (exitedAt && !exited) || (entered && exited && exited < entered)) redirect(`${returnTo}&error=Revisa+las+horas+de+entrada+y+salida`);
  const payload = { session_id: sessionId, user_id: userId, status, notes, entered_at: entered?.toISOString() ?? null, exited_at: exited?.toISOString() ?? null, marked_by: user.id, marked_at: new Date().toISOString() };
  const { error } = await supabase.from("attendance_records").upsert(payload, { onConflict: "session_id,user_id" });
  if (error) redirect(`${returnTo}&error=No+se+pudo+guardar+la+asistencia`);
  revalidatePath("/admin/attendance"); redirect(`${returnTo}&saved=attendance`);
}

export async function setAdminBulkAttendance(formData: FormData) {
  const { supabase, user } = await adminClient();
  const sessionId = String(formData.get("sessionId") ?? ""); const cohortId = String(formData.get("cohortId") ?? ""); const status = String(formData.get("status") ?? "present");
  const returnTo = `/admin/attendance?cohort=${encodeURIComponent(cohortId)}&session=${encodeURIComponent(sessionId)}`;
  if (!sessionId || !cohortId || !["present", "late", "early_departure", "absent", "excused"].includes(status)) redirect(`${returnTo}&error=Acción+masiva+inválida`);
  const [{ data: session }, { data: members }] = await Promise.all([supabase.from("live_sessions").select("id,cohort_id").eq("id", sessionId).single(), supabase.from("cohort_memberships").select("user_id").eq("cohort_id", cohortId).eq("status", "active")]);
  if (!session || session.cohort_id !== cohortId) redirect(`${returnTo}&error=La+clase+no+pertenece+al+grupo`);
  const now = new Date().toISOString(); const rows = (members ?? []).map((member) => ({ session_id: sessionId, user_id: member.user_id, status, notes: "", entered_at: status === "present" || status === "late" ? now : null, exited_at: null, marked_by: user.id, marked_at: now }));
  if (rows.length) { const { error } = await supabase.from("attendance_records").upsert(rows, { onConflict: "session_id,user_id" }); if (error) redirect(`${returnTo}&error=No+se+pudo+aplicar+la+asistencia`); }
  revalidatePath("/admin/attendance"); redirect(`${returnTo}&saved=bulk-attendance`);
}

type CertificateRequirement = { user_id: string; attendance_percent: number; score_percent: number; minimum_attendance: number; minimum_score: number; eligible: boolean };

async function certificateRequirements(supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>, cohortId: string) {
  const { data, error } = await supabase.rpc("certificate_eligibility", { cohort_uuid: cohortId });
  if (error) { console.error("Certificate eligibility check failed", { code: error.code, message: error.message, cohortId }); return null; }
  return new Map(((data ?? []) as CertificateRequirement[]).map((row) => [row.user_id, row]));
}

export async function issueCertificate(formData: FormData) {
  const { supabase } = await adminClient();
  const userId = String(formData.get("userId") ?? "");
  const courseId = String(formData.get("courseId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const returnTo = "/admin/certificates";
  if (!userId || !courseId || !cohortId) redirect(`${returnTo}?error=Selecciona+un+estudiante+matriculado`);
  const [{ data: membership }, { data: cohort }] = await Promise.all([
    supabase.from("cohort_memberships").select("id").eq("user_id", userId).eq("course_id", courseId).eq("cohort_id", cohortId).eq("status", "active").maybeSingle(),
    supabase.from("cohorts").select("id,course_id,status").eq("id", cohortId).maybeSingle(),
  ]);
  if (!membership) redirect(`${returnTo}?error=La+matrícula+no+está+activa`);
  if (!cohort || cohort.course_id !== courseId || cohort.status !== "completed") redirect(`${returnTo}?error=Solo+se+emiten+certificados+de+grupos+finalizados`);
  const { data: existing } = await supabase.from("certificates").select("id,status").eq("user_id", userId).eq("course_id", courseId).in("status", ["pending", "issued"]).maybeSingle();
  if (existing?.status === "issued") redirect(`${returnTo}?error=El+estudiante+ya+tiene+un+certificado+emitido`);
  const requirements = await certificateRequirements(supabase, cohortId);
  const requirement = requirements?.get(userId);
  if (!requirement) redirect(`${returnTo}?error=No+se+pudo+verificar+la+nota+y+la+asistencia`);
  if (!requirement.eligible) redirect(`${returnTo}?error=${encodeURIComponent(`No cumple los requisitos: nota ${requirement.score_percent}% (mínimo ${requirement.minimum_score}%) y asistencia ${requirement.attendance_percent}% (mínimo ${requirement.minimum_attendance}%).`)}`);
  let { data: template, error: templateError } = await supabase.from("certificate_templates").select("id").eq("course_id", courseId).maybeSingle();
  if (!template && !templateError) {
    const result = await supabase.from("certificate_templates").insert({ course_id: courseId, title: "Certificado de aprobación", signer_name: "CEO DE RODOX", signer_role: "CEO DE RODOX", minimum_score: 70, minimum_attendance: 80, academic_hours: 16 }).select("id").single();
    template = result.data;
    templateError = result.error;
  }
  if (templateError || !template) redirect(`${returnTo}?error=No+se+pudo+preparar+la+plantilla`);
  const payload = { user_id: userId, course_id: courseId, cohort_id: cohortId, template_id: template.id, status: "issued", issued_at: new Date().toISOString(), revoked_at: null };
  const result = await supabase.from("certificates").insert(payload);
  if (result.error) redirect(`${returnTo}?error=${encodeURIComponent(result.error.message || "No se pudo emitir el certificado")}`);
  revalidatePath(returnTo); revalidatePath("/learn/certificates");
  redirect(`${returnTo}?saved=issued`);
}

export async function revokeCertificate(formData: FormData) {
  const { supabase } = await adminClient();
  const certificateId = String(formData.get("certificateId") ?? "");
  if (!certificateId) redirect("/admin/certificates?error=Certificado+inválido");
  const { error } = await supabase.from("certificates").update({ status: "revoked", revoked_at: new Date().toISOString() }).eq("id", certificateId).eq("status", "issued");
  if (error) redirect("/admin/certificates?error=No+se+pudo+anular+el+certificado");
  revalidatePath("/admin/certificates"); revalidatePath("/learn/certificates");
  redirect("/admin/certificates?saved=revoked");
}

export async function issueCertificatesBulk(formData: FormData) {
  const { supabase } = await adminClient();
  const selections = formData.getAll("certificateSelection").map(String).slice(0, 200);
  if (!selections.length) redirect("/admin/certificates?error=Selecciona+al+menos+un+estudiante");

  let issued = 0;
  let skipped = 0;
  let unqualified = 0;
  const templateCache = new Map<string, string>();
  const requirementCache = new Map<string, Awaited<ReturnType<typeof certificateRequirements>>>();
  for (const selection of selections) {
    const [userId, courseId, cohortId] = selection.split("|");
    if (!userId || !courseId || !cohortId) { skipped += 1; continue; }
    const [{ data: membership }, { data: cohort }, { data: activeCertificate }] = await Promise.all([
      supabase.from("cohort_memberships").select("id").eq("user_id", userId).eq("course_id", courseId).eq("cohort_id", cohortId).eq("status", "active").maybeSingle(),
      supabase.from("cohorts").select("course_id,status").eq("id", cohortId).maybeSingle(),
      supabase.from("certificates").select("id").eq("user_id", userId).eq("course_id", courseId).in("status", ["pending", "issued"]).maybeSingle(),
    ]);
    if (!membership || !cohort || cohort.course_id !== courseId || cohort.status !== "completed" || activeCertificate) { skipped += 1; continue; }

    if (!requirementCache.has(cohortId)) requirementCache.set(cohortId, await certificateRequirements(supabase, cohortId));
    const requirement = requirementCache.get(cohortId)?.get(userId);
    if (!requirement) { skipped += 1; continue; }
    if (!requirement.eligible) { unqualified += 1; continue; }

    let templateId = templateCache.get(courseId);
    if (!templateId) {
      let { data: template, error: templateError } = await supabase.from("certificate_templates").select("id").eq("course_id", courseId).maybeSingle();
      if (!template && !templateError) {
        const result = await supabase.from("certificate_templates").insert({ course_id: courseId, title: "Certificado de aprobación", signer_name: "CEO DE RODOX", signer_role: "CEO DE RODOX", minimum_score: 70, minimum_attendance: 80, academic_hours: 16 }).select("id").single();
        template = result.data;
        templateError = result.error;
      }
      if (templateError) { skipped += 1; continue; }
      if (!template) { skipped += 1; continue; }
      const createdTemplateId = String(template.id);
      templateId = createdTemplateId;
      templateCache.set(courseId, createdTemplateId);
    }
    const { error } = await supabase.from("certificates").insert({ user_id: userId, course_id: courseId, cohort_id: cohortId, template_id: templateId, status: "issued", issued_at: new Date().toISOString(), revoked_at: null });
    if (error) skipped += 1; else issued += 1;
  }
  revalidatePath("/admin/certificates"); revalidatePath("/learn/certificates");
  redirect(`/admin/certificates?saved=bulk&issued=${issued}&skipped=${skipped}&unqualified=${unqualified}`);
}

export async function updateCertificateTemplate(formData: FormData) {
  const { supabase } = await adminClient();
  const courseId = String(formData.get("courseId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const signerName = String(formData.get("signerName") ?? "").trim();
  const signerRole = String(formData.get("signerRole") ?? "").trim();
  const academicHours = Number(formData.get("academicHours") ?? 16);
  const minimumScore = Number(formData.get("minimumScore") ?? 70);
  const minimumAttendance = Number(formData.get("minimumAttendance") ?? 80);
  if (!courseId || title.length < 5 || signerName.length < 3 || signerRole.length < 3 || academicHours < 1 || academicHours > 1000 || minimumScore < 0 || minimumScore > 100 || minimumAttendance < 0 || minimumAttendance > 100) redirect("/admin/certificates/templates?error=Revisa+los+datos+de+la+plantilla");
  const { error } = await supabase.from("certificate_templates").upsert({ course_id: courseId, title, signer_name: signerName, signer_role: signerRole, academic_hours: academicHours, minimum_score: minimumScore, minimum_attendance: minimumAttendance, updated_at: new Date().toISOString() }, { onConflict: "course_id" });
  if (error) redirect(`/admin/certificates/templates?course=${courseId}&error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/certificates/templates"); revalidatePath("/admin/certificates");
  redirect(`/admin/certificates/templates?course=${courseId}&saved=template`);
}

export async function updateAdminCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const cohortId = String(formData.get("cohortId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const capacity = Number(formData.get("capacity") ?? 0);
  const status = String(formData.get("status") ?? "draft");
  const period = String(formData.get("period") ?? "").trim();
  const section = String(formData.get("section") ?? "").trim();
  const scheduleText = String(formData.get("scheduleText") ?? "").trim();
  const startDate = parseLimaInput(startsAt); const endDate = parseLimaInput(endsAt);
  const returnTo = `/admin/groups/${cohortId}?tab=information`;
  if (!cohortId || name.length < 3 || !period || !section || !scheduleText || !startDate || !endDate || capacity < 1 || endDate <= startDate || !["draft", "open", "in_progress", "completed", "cancelled"].includes(status)) redirect(appendQuery(returnTo, "error=Revisa+la+información+del+grupo"));
  const { count } = await supabase.from("cohort_memberships").select("id", { count: "exact", head: true }).eq("cohort_id", cohortId).eq("status", "active");
  if (capacity < (count ?? 0)) redirect(appendQuery(returnTo, "error=La+capacidad+no+puede+ser+menor+a+los+estudiantes+activos"));
  const { error } = await supabase.from("cohorts").update({ name, period, section, modality: "live", schedule_text: scheduleText, starts_at: startDate.toISOString(), ends_at: endDate.toISOString(), capacity, status }).eq("id", cohortId);
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+actualizar+el+grupo"));
  revalidatePath("/admin/groups"); revalidatePath(returnTo.split("?")[0]); revalidatePath("/learn/courses");
  redirect(appendQuery(returnTo, "saved=information"));
}

export async function assignInstructorToCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const cohortId = String(formData.get("cohortId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const assignmentRole = String(formData.get("assignmentRole") ?? "primary");
  const returnTo = `/admin/groups/${cohortId}?tab=teachers`;
  if (!cohortId || !userId || !["primary", "assistant", "coordinator", "support"].includes(assignmentRole)) redirect(appendQuery(returnTo, "error=Selecciona+un+docente+válido"));
  const { data: instructor } = await supabase.from("profiles").select("id,platform_role").eq("id", userId).single();
  if (instructor?.platform_role !== "instructor") redirect(appendQuery(returnTo, "error=El+perfil+seleccionado+no+es+docente"));
  const { error } = await supabase.from("cohort_instructors").upsert({ cohort_id: cohortId, user_id: userId, assignment_role: assignmentRole }, { onConflict: "cohort_id,user_id" });
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+asignar+el+docente"));
  revalidatePath(returnTo.split("?")[0]); revalidatePath("/instructor");
  redirect(appendQuery(returnTo, "saved=instructor"));
}

export async function setPlatformRole(formData: FormData) {
  const { supabase, user } = await adminClient();
  const profileId = String(formData.get("profileId") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!profileId || !["member", "instructor", "admin"].includes(role) || (profileId === user.id && role !== "admin")) redirect("/admin/users?error=Cambio+de+rol+inválido");
  const { data: updated, error } = await supabase.rpc("set_platform_role", { target_user: profileId, new_role: role });
  if (error || !updated) redirect("/admin/users?error=No+se+pudo+actualizar+el+rol");
  revalidatePath("/admin/users"); revalidatePath("/admin/courses/new"); revalidatePath("/instructor");
  redirect("/admin/users?roleUpdated=1");
}

export async function createPlatformAccount(formData: FormData) {
  await adminClient();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "member");
  const profileLabel = role === "instructor" ? "docente" : "estudiante";
  if (fullName.length < 3 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || !["member", "instructor"].includes(role)) redirect("/admin/users/new?error=Revisa+los+datos+de+la+cuenta");

  const supabaseAdmin = createSupabaseAdminClient();
  if (!supabaseAdmin) redirect("/admin/users/new?error=Falta+configurar+SUPABASE_SECRET_KEY");
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName }, app_metadata: { platform_role: role } });
  if (error || !data.user) redirect(`/admin/users/new?error=${encodeURIComponent(error?.message || "No se pudo crear la cuenta")}`);
  const { error: profileError } = await supabaseAdmin.from("profiles").update({ full_name: fullName, platform_role: role }).eq("id", data.user.id);
  if (profileError) {
    await supabaseAdmin.auth.admin.deleteUser(data.user.id);
    redirect("/admin/users/new?error=No+se+pudo+configurar+el+perfil");
  }
  revalidatePath("/admin/users"); revalidatePath("/admin/courses/new"); revalidatePath("/instructor");
  redirect(`/admin/users?accountCreated=${profileLabel}`);
}

const enrollmentErrors: Record<string, string> = {
  invalid: "La selección no es válida.",
  closed: "El grupo está finalizado o cancelado y no admite matrículas.",
  already_enrolled: "El estudiante ya está matriculado en este curso.",
  full: "El grupo ya no tiene vacantes.",
};

function revalidateEnrollments(cohortId: string) {
  for (const path of ["/admin/enrollments", "/admin/groups", "/admin/courses", "/admin/users", "/learn/courses", "/learn/calendar", `/admin/groups/${cohortId}`, `/instructor/groups/${cohortId}`]) revalidatePath(path);
}

export async function assignStudentToCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const userId = String(formData.get("userId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const returnTo = groupReturnPath(formData, "/admin/enrollments/new");
  if (!userId || !cohortId) redirect(appendQuery(returnTo, "error=Selecciona+un+estudiante+y+un+grupo"));
  const { data: result, error } = await supabase.rpc("enroll_student", { target_user: userId, target_cohort: cohortId });
  if (error) console.error("Student enrollment failed", { code: error.code, message: error.message, cohortId });
  if (error || result !== "enrolled") redirect(appendQuery(returnTo, `error=${encodeURIComponent(enrollmentErrors[String(result)] ?? "No se pudo crear la matrícula.")}`));
  revalidateEnrollments(cohortId);
  redirect(returnTo.startsWith("/admin/groups/") ? appendQuery(returnTo, "saved=student") : "/admin/enrollments?enrolled=1");
}

export async function withdrawStudentFromCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const membershipId = String(formData.get("membershipId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const returnTo = groupReturnPath(formData, "/admin/enrollments");
  if (!membershipId || !cohortId) redirect(appendQuery(returnTo, "error=Selecciona+una+matrícula+válida"));
  const { data: withdrawn, error } = await supabase.rpc("withdraw_student", { target_membership: membershipId });
  if (error) console.error("Student withdrawal failed", { code: error.code, message: error.message, membershipId });
  if (error) redirect(appendQuery(returnTo, "error=No+se+pudo+retirar+al+estudiante"));
  if (!withdrawn) redirect(appendQuery(returnTo, "error=La+matrícula+ya+no+estaba+activa"));
  revalidateEnrollments(cohortId);
  redirect(appendQuery(returnTo, "saved=withdrawn"));
}

export async function removeInstructorFromCohort(formData: FormData) {
  const { supabase } = await adminClient();
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const cohortId = String(formData.get("cohortId") ?? "");
  const returnTo = `/admin/groups/${encodeURIComponent(cohortId)}?tab=teachers`;
  if (!assignmentId || !cohortId) redirect(appendQuery(returnTo, "error=Selecciona+un+docente+válido"));
  const { data: removed, error } = await supabase.from("cohort_instructors").delete().eq("id", assignmentId).eq("cohort_id", cohortId).select("id");
  if (error || !removed?.length) redirect(appendQuery(returnTo, "error=No+se+pudo+retirar+al+docente"));
  revalidatePath("/admin/groups"); revalidatePath(`/admin/groups/${cohortId}`); revalidatePath(`/instructor/groups/${cohortId}`); revalidatePath("/instructor/courses");
  redirect(appendQuery(returnTo, "saved=instructor-removed"));
}

export async function moderateCourse(formData: FormData) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/admin");
  const courseId = String(formData.get("courseId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!["approved", "rejected"].includes(decision)) redirect("/admin/courses?error=Decisión+inválida");
  const { data, error } = await supabase.rpc("moderate_course", { course_uuid: courseId, requested_decision: decision, review_note: note });
  if (error || !data) redirect("/admin/courses?error=No+se+pudo+registrar+la+decisión");
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
  redirect(`/admin/courses?reviewed=${decision}`);
}
