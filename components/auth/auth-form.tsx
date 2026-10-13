"use client";

import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function AuthForm({ nextPath = "/learn/courses" }: { nextPath?: string }) {
  const router = useRouter(); const [loading, setLoading] = useState(false); const [message, setMessage] = useState("");
  const [email, setEmail] = useState(""); const [showPassword, setShowPassword] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setMessage(""); const data = new FormData(event.currentTarget); const password = String(data.get("password")); const client = getSupabaseBrowserClient();
    if (!client) { setMessage("Supabase local no está disponible."); setLoading(false); return; }
    const result = await client.auth.signInWithPassword({ email, password });
    if (result.error) { setMessage("Correo o contraseña incorrectos. Revisa tus datos e inténtalo nuevamente."); setLoading(false); return; }
    const { data: profile } = await client.from("profiles").select("platform_role").eq("id", result.data.user.id).single();
    const role = profile?.platform_role;
    const roleHome = role === "admin" ? "/admin/courses" : role === "instructor" ? "/instructor/courses" : "/learn/courses";
    const rolePrefix = role === "admin" ? "/admin" : role === "instructor" ? "/instructor" : "/learn";
    router.replace(nextPath.startsWith(rolePrefix) ? nextPath : roleHome); router.refresh();
  }
  async function recoverPassword() {
    if (!email) { setMessage("Escribe primero el correo de tu cuenta."); return; }
    const client = getSupabaseBrowserClient(); if (!client) { setMessage("Supabase local no está disponible."); return; }
    setLoading(true); setMessage(""); const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/update-password` });
    setMessage(error ? "No pudimos enviar las instrucciones. Inténtalo nuevamente." : "Si el correo está registrado, recibirás instrucciones para cambiar tu contraseña."); setLoading(false);
  }
  return <section className="auth-access"><form className="auth-form" onSubmit={submit}><div className="auth-form__heading"><span><UserRound/></span><small>Bienvenido de nuevo</small><h2>Ingresar</h2><p>Accede al aula virtual con la cuenta proporcionada por RODOx.</p></div>
    <label>Correo electrónico<div className="auth-input"><Mail/><input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="tu@correo.com"/></div></label>
    <label>Contraseña<div className="auth-input"><LockKeyhole/><input name="password" type={showPassword ? "text" : "password"} required minLength={6} autoComplete="current-password" placeholder="Ingresa tu contraseña"/><button type="button" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>
    <div className="auth-form__options"><span>Acceso personal e intransferible</span><button type="button" onClick={recoverPassword}>¿Olvidaste tu contraseña?</button></div>
    <button className="button auth-submit" disabled={loading}>{loading ? <><LoaderCircle className="spin"/>Procesando...</> : <>Continuar <ArrowRight/></>}</button>
    {message ? <p className="auth-message" role="status">{message}</p> : null}<footer><ShieldCheck/>Acceso seguro y protegido</footer>
  </form></section>;
}
