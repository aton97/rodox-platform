import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function LegacyInstructorCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?next=/instructor/courses/${courseId}`);
  const { data } = await supabase.from("cohort_instructors").select("cohort_id,cohorts!inner(course_id)").eq("user_id", user.id).eq("cohorts.course_id", courseId).limit(1).maybeSingle();
  if (!data) notFound();
  redirect(`/instructor/groups/${data.cohort_id}`);
}
