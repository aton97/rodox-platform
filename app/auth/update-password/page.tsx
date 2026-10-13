"use client";

import { LockKeyhole, ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter(); const [message, setMessage] = useState(""); const [loading, setLoading] = useState(false);
  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); const password = String(new FormData(event.currentTarget).get("password") ?? ""); const client = getSupabaseBrowserClient();
    if (!client) { setMessage("Supabase no está disponible."); setLoading(false); return; }
    const { error } = await client.auth.updateUser({ password });
    if (error) { setMessage("El enlace expiró o la contraseña no cumple los requisitos."); setLoading(false); return; }
    router.replace("/learn"); router.refresh();
  }
  return <main className="password-update-page"><form className="auth-form" onSubmit={updatePassword}><Logo/><div className="auth-form__heading"><span><LockKeyhole/></span><small>Recuperación segura</small><h2>Nueva contraseña</h2><p>Define una contraseña de al menos ocho caracteres para volver al aula.</p></div><label>Nueva contraseña<div className="auth-input"><LockKeyhole/><input name="password" type="password" minLength={8} required autoComplete="new-password"/></div></label><button className="button auth-submit" disabled={loading}>{loading ? "Actualizando..." : "Guardar contraseña"}</button>{message ? <p className="auth-message" role="alert">{message}</p> : null}<footer><ShieldCheck/>Proceso protegido por RODOx</footer></form></main>;
}
