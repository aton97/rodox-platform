import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { cache } from "react";
import { byNextStart, type PublicCourse } from "./courses";

/** Cursos publicados, leídos en cada visita. Devuelve null si no se pudieron cargar. */
export const getPublicCourses = cache(async (): Promise<PublicCourse[] | null> => {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  // Sin sesión: la web pública muestra lo mismo a todos.
  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.rpc("public_catalog");
  if (error) {
    console.error("Public catalog query failed", { code: error.code, message: error.message });
    return null;
  }
  return (data as PublicCourse[]).sort(byNextStart);
});
