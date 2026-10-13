import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props={params:Promise<{courseSlug:string;lessonId:string}>};

export default async function LegacyLessonPage({params}:Props){
 const{courseSlug,lessonId}=await params;
 const supabase=await createServerSupabaseClient();
 const{data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/auth?next=/learn/${courseSlug}/${lessonId}`);
 const{data:course}=await supabase.from("courses").select("id").eq("slug",courseSlug).maybeSingle();
 if(!course)notFound();
 const{data:lesson}=await supabase.from("lessons").select("id").eq("id",lessonId).eq("course_id",course.id).maybeSingle();
 if(!lesson)notFound();
 const{data:membership}=await supabase.from("cohort_memberships").select("cohort_id,cohorts!inner(course_id,status)").eq("user_id",user.id).eq("status","active").eq("cohorts.course_id",course.id).in("cohorts.status",["open","in_progress","completed"]).limit(1).maybeSingle();
 if(!membership)redirect("/learn/courses");
 redirect(`/learn/${courseSlug}?group=${membership.cohort_id}&tab=content`);
}
