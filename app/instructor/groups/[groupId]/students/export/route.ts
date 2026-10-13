import { createServerSupabaseClient } from "@/lib/supabase/server";

type Params = { params: Promise<{ groupId: string }> };

function csv(value: unknown) {
  const raw = String(value ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: Request, { params }: Params) {
  const { groupId } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("No autorizado", { status: 401 });

  const { data: assignment, error: assignmentError } = await supabase
    .from("cohort_instructors")
    .select("cohort_id")
    .eq("cohort_id", groupId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (assignmentError || !assignment) return new Response("Prohibido", { status: 403 });

  const url = new URL(request.url);
  const requestedStatus = url.searchParams.get("status") ?? "all";
  const status = ["active", "completed", "cancelled"].includes(requestedStatus) ? requestedStatus : "all";
  const term = (url.searchParams.get("q") ?? "").trim().toLocaleLowerCase("es");

  let membershipsQuery = supabase.from("cohort_memberships").select("user_id,status,joined_at").eq("cohort_id", groupId).order("joined_at", { ascending: false });
  if (status !== "all") membershipsQuery = membershipsQuery.eq("status", status);
  const [{ data: memberships, error: membershipsError }, { data: sessions, error: sessionsError }, { data: activities, error: activitiesError }] = await Promise.all([
    membershipsQuery,
    supabase.from("live_sessions").select("id").eq("cohort_id", groupId),
    supabase.from("activities").select("id,points,status").eq("cohort_id", groupId).in("status", ["published", "in_review", "finalized"]),
  ]);
  if (membershipsError || sessionsError || activitiesError) return new Response("No se pudo preparar la exportación", { status: 500 });

  const userIds = (memberships ?? []).map((membership) => membership.user_id);
  const sessionIds = (sessions ?? []).map((session) => session.id);
  const activityIds = (activities ?? []).map((activity) => activity.id);
  const [{ data: profiles, error: profilesError }, { data: attendance, error: attendanceError }, { data: submissions, error: submissionsError }] = await Promise.all([
    userIds.length ? supabase.from("profiles").select("id,full_name").in("id", userIds) : Promise.resolve({ data: [], error: null }),
    sessionIds.length ? supabase.from("attendance_records").select("user_id,status").in("session_id", sessionIds) : Promise.resolve({ data: [], error: null }),
    activityIds.length ? supabase.from("activity_submissions").select("activity_id,user_id,status,score").in("activity_id", activityIds) : Promise.resolve({ data: [], error: null }),
  ]);
  if (profilesError || attendanceError || submissionsError) return new Response("No se pudieron cargar los indicadores académicos", { status: 500 });

  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  const activityById = new Map((activities ?? []).map((activity) => [activity.id, activity]));
  const statusLabels: Record<string, string> = { active: "Activo", completed: "Completado", cancelled: "Retirado" };
  const filtered = (memberships ?? []).filter((membership) => !term || (profileById.get(membership.user_id) ?? "Estudiante RODOx").toLocaleLowerCase("es").includes(term));
  const rows = [
    "Estudiante,Estado,Fecha de matrícula,Clases registradas,Asistencias,Ausencias,Tardanzas,Porcentaje de asistencia,Actividades publicadas,Entregas,Revisadas,Puntos obtenidos,Puntos posibles,Rendimiento",
    ...filtered.map((membership) => {
      const records = (attendance ?? []).filter((record) => record.user_id === membership.user_id);
      const attended = records.filter((record) => ["present", "late", "early_departure"].includes(record.status)).length;
      const absences = records.filter((record) => record.status === "absent").length;
      const late = records.filter((record) => record.status === "late").length;
      const studentSubmissions = (submissions ?? []).filter((submission) => submission.user_id === membership.user_id);
      const reviewed = studentSubmissions.filter((submission) => submission.status === "reviewed" && submission.score !== null);
      const obtained = reviewed.reduce((sum, submission) => sum + Number(submission.score), 0);
      const possible = reviewed.reduce((sum, submission) => sum + Number(activityById.get(submission.activity_id)?.points ?? 0), 0);
      return [profileById.get(membership.user_id) ?? "Estudiante RODOx", statusLabels[membership.status] ?? membership.status, membership.joined_at, records.length, attended, absences, late, records.length ? `${Math.round(attended / records.length * 100)}%` : "Sin registros", activityIds.length, studentSubmissions.length, reviewed.length, obtained, possible, possible ? `${Math.round(obtained / possible * 100)}%` : "Sin calificaciones"].map(csv).join(",");
    }),
  ];

  return new Response(`\uFEFF${rows.join("\r\n")}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=estudiantes-rodox.csv", "Cache-Control": "no-store" } });
}
