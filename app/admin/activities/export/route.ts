import { createServerSupabaseClient } from "@/lib/supabase/server";

const csv = (value:unknown) => `"${String(value ?? "").replaceAll('"','""')}"`;
export async function GET(){
 const supabase=await createServerSupabaseClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return new Response("No autorizado",{status:401});const {data:profile}=await supabase.from("profiles").select("platform_role").eq("id",user.id).single();if(profile?.platform_role!=="admin")return new Response("Prohibido",{status:403});
 const {data}=await supabase.from("activities").select("title,activity_type,status,opens_at,due_at,courses(title),cohorts(name)").order("created_at",{ascending:false});
 const rows=["Actividad,Tipo,Curso,Grupo,Apertura,Cierre,Estado",...(data??[]).map(item=>{const course=Array.isArray(item.courses)?item.courses[0]:item.courses;const cohort=Array.isArray(item.cohorts)?item.cohorts[0]:item.cohorts;return [item.title,item.activity_type,course?.title,cohort?.name,item.opens_at,item.due_at,item.status].map(csv).join(",")})];
 return new Response(`\uFEFF${rows.join("\r\n")}`,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=actividades-rodox.csv","Cache-Control":"no-store"}});
}
