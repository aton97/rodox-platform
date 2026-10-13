import { redirect } from "next/navigation";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export type PlatformRole = "admin" | "instructor" | "member";

const roleHome: Record<PlatformRole, string> = {
  admin: "/admin/courses",
  instructor: "/instructor/courses",
  member: "/learn/courses",
};

export async function requirePlatformRole(expectedRole: PlatformRole, requestedPath: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/auth?next=${encodeURIComponent(requestedPath)}`);

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("platform_role")
    .eq("id", user.id)
    .single();

  if (error || !profile) redirect("/auth?error=No+se+pudo+validar+tu+perfil");

  const role = profile.platform_role as PlatformRole;
  if (role !== expectedRole) redirect(roleHome[role] ?? "/auth");

  return { user, role };
}
