"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function activityReturnPath(formData: FormData) {
  const requested = String(formData.get("returnTo") ?? "");
  return /^\/learn\/[a-z0-9-]+\?group=[0-9a-f-]+&tab=activities$/i.test(requested)
    ? requested
    : "/learn/activities";
}

function activityReturnWith(returnTo: string, parameter: string) {
  return `${returnTo}${returnTo.includes("?") ? "&" : "?"}${parameter}`;
}

export async function markAnnouncementsRead(announcementIds: string[]) {
  const ids = [...new Set(announcementIds)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 100);
  if (!ids.length) return { success: true };
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false };
  const { data: visibleAnnouncements, error: visibilityError } = await supabase
    .from("course_announcements")
    .select("id")
    .in("id", ids)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString());
  if (visibilityError || !visibleAnnouncements?.length) return { success: false };
  const readAt = new Date().toISOString();
  const { error } = await supabase.from("announcement_reads").upsert(
    visibleAnnouncements.map((announcement) => ({ announcement_id: announcement.id, user_id: user.id, read_at: readAt })),
    { onConflict: "announcement_id,user_id" },
  );
  return { success: !error };
}

export async function completeLesson(formData: FormData) {
  const lessonId = String(formData.get("lessonId") ?? "");
  const courseSlug = String(formData.get("courseSlug") ?? "");
  const nextLessonId = String(formData.get("nextLessonId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(lessonId) || !/^[a-z0-9-]+$/i.test(courseSlug)) redirect("/learn/courses");
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=/learn/${courseSlug}/${lessonId}`);
  const { data: lesson } = await supabase.from("lessons").select("id,course_id,courses!inner(slug)").eq("id", lessonId).eq("courses.slug", courseSlug).maybeSingle();
  if (!lesson) redirect("/learn/courses");
  const { data: membership } = await supabase.from("cohort_memberships").select("id,cohorts!inner(course_id)").eq("user_id", user.id).eq("status", "active").eq("cohorts.course_id", lesson.course_id).limit(1).maybeSingle();
  if (!membership) redirect("/learn/courses");
  const completedAt = new Date().toISOString();
  const { error } = await supabase.from("lesson_progress").upsert({ user_id: user.id, lesson_id: lessonId, completed_at: completedAt, updated_at: completedAt }, { onConflict: "user_id,lesson_id" });
  if (error) redirect(`/learn/${courseSlug}/${lessonId}?error=No+se+pudo+guardar+el+avance`);
  revalidatePath(`/learn/${courseSlug}`);
  revalidatePath(`/learn/${courseSlug}/${lessonId}`);
  redirect(nextLessonId && /^[0-9a-f-]{36}$/i.test(nextLessonId) ? `/learn/${courseSlug}/${nextLessonId}` : `/learn/${courseSlug}`);
}

export async function submitStudentActivity(formData: FormData) {
  const returnTo = activityReturnPath(formData);
  const activityId = String(formData.get("activityId") ?? "");
  const submissionUrl = String(formData.get("submissionUrl") ?? "").trim();
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(submissionUrl);
  } catch {
    redirect(activityReturnWith(returnTo, "error=Ingresa+un+enlace+válido"));
  }
  if (parsedUrl.protocol !== "https:") redirect(activityReturnWith(returnTo, "error=El+enlace+debe+usar+HTTPS"));

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent(returnTo)}`);

  const { data: activity } = await supabase
    .from("activities")
    .select("id,status,opens_at,due_at,cohort_id")
    .eq("id", activityId)
    .in("status", ["published", "in_review"])
    .maybeSingle();
  if (!activity) redirect(activityReturnWith(returnTo, "error=La+actividad+no+está+disponible"));
  const { data: membership } = await supabase.from("cohort_memberships").select("id").eq("cohort_id", activity.cohort_id).eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!membership) redirect(activityReturnWith(returnTo, "error=No+tienes+acceso+a+esta+actividad"));

  const now = new Date();
  if (activity.opens_at && now < new Date(activity.opens_at)) redirect(activityReturnWith(returnTo, "error=La+actividad+todavía+no+está+abierta"));
  if (activity.due_at && now > new Date(activity.due_at)) redirect(activityReturnWith(returnTo, "error=La+fecha+de+entrega+ya+terminó"));

  const { data: existing } = await supabase.from("activity_submissions").select("status").eq("activity_id", activityId).eq("user_id", user.id).maybeSingle();
  if (existing?.status === "reviewed") redirect(activityReturnWith(returnTo, "error=Una+entrega+revisada+ya+no+puede+modificarse"));

  const submittedAt = now.toISOString();
  const { error } = await supabase.from("activity_submissions").upsert({ activity_id: activityId, user_id: user.id, submission_url: parsedUrl.toString(), status: "submitted", submitted_at: submittedAt }, { onConflict: "activity_id,user_id" });
  if (error) redirect(activityReturnWith(returnTo, "error=No+se+pudo+guardar+la+entrega"));
  revalidatePath(returnTo.split("?")[0]);
  revalidatePath("/learn/activities");
  redirect(activityReturnWith(returnTo, "saved=1"));
}
