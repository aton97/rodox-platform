"use client";

import { CheckCircle2, LoaderCircle } from "lucide-react";
import { cloneElement, FormEvent, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { interestLeadSchema, type InterestLeadInput } from "@/lib/validations/interest-lead";

const empty: InterestLeadInput = { full_name: "", email: "", whatsapp: "", profile_type: "learner", interests: "", message: "" };
type Status = "idle" | "loading" | "success" | "error";

export function InterestForm({ course = "" }: { course?: string }) {
  const initial = { ...empty, interests: course };
  const [form, setForm] = useState(initial);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const selectProfile = (event: Event) => {
      const target = event.target as HTMLElement;
      const profile = target.closest<HTMLElement>("[data-profile]")?.dataset.profile;
      if (profile === "learner" || profile === "instructor") setForm((current) => ({ ...current, profile_type: profile }));
    };
    document.addEventListener("click", selectProfile);
    return () => document.removeEventListener("click", selectProfile);
  }, []);

  const update = (field: keyof InterestLeadInput, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    if (status !== "idle") setStatus("idle");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "loading") return;
    const result = interestLeadSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
      setErrors(fieldErrors);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setStatus("error"); return; }
    setStatus("loading");
    const { error } = await supabase.from("interest_leads").insert({ ...result.data, source: "landing" });
    if (error) { setStatus("error"); return; }
    setForm({ ...initial, profile_type: result.data.profile_type });
    setErrors({});
    setStatus("success");
  }

  return <form className="interest-form" onSubmit={submit} noValidate>
    <fieldset className="profile-selector"><legend>¿Cómo quieres participar?</legend>{(["learner", "instructor"] as const).map((type) => <label key={type} className={form.profile_type === type ? "selected" : ""}><input type="radio" name="profile_type" value={type} checked={form.profile_type === type} onChange={() => update("profile_type", type)} /><span>{type === "learner" ? "Quiero aprender" : "Quiero enseñar"}</span></label>)}</fieldset>
    <div className="form-grid">
      <Field label="Nombre completo" required error={errors.full_name}><input autoComplete="name" value={form.full_name} onChange={(e) => update("full_name", e.target.value)} /></Field>
      <Field label="Correo electrónico" required error={errors.email}><input type="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} /></Field>
      <Field label="WhatsApp" error={errors.whatsapp}><input type="tel" autoComplete="tel" placeholder="+51 999 999 999" value={form.whatsapp} onChange={(e) => update("whatsapp", e.target.value)} /></Field>
      <Field label={form.profile_type === "learner" ? "¿Qué te interesa aprender?" : "¿Qué te interesa enseñar?"} error={errors.interests}><input maxLength={300} placeholder="Ej. Python, SQL, desarrollo web" value={form.interests} onChange={(e) => update("interests", e.target.value)} /></Field>
      <Field wide label="Mensaje opcional" error={errors.message}><textarea rows={4} maxLength={1000} placeholder="Cuéntanos un poco sobre ti..." value={form.message} onChange={(e) => update("message", e.target.value)} /></Field>
    </div>
    <button className="button form-submit" type="submit" disabled={status === "loading"}>{status === "loading" ? <><LoaderCircle className="spin" size={18} /> Enviando...</> : course ? "Enviar solicitud" : "Recibir próximas fechas"}</button>
    <p className="form-note">Sin spam. Solo te escribiremos sobre los cursos de RODOx.</p>
    <div aria-live="polite">{status === "success" && <p className="form-message success"><CheckCircle2 size={18} /> {course ? "¡Listo! Recibimos tu solicitud y te escribiremos pronto." : "¡Listo! Te avisaremos cuando publiquemos nuevas fechas."}</p>}{status === "error" && <p className="form-message error">No pudimos registrar tu solicitud. Inténtalo nuevamente en unos minutos.</p>}</div>
  </form>;
}

function Field({ label, required, error, wide, children }: { label: string; required?: boolean; error?: string; wide?: boolean; children: React.ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }> }) {
  const id = label.toLowerCase().replaceAll(/[^a-záéíóúñ]+/g, "-");
  return <label className={`field${wide ? " field--wide" : ""}`} htmlFor={id}><span>{label}{required && <b aria-hidden="true"> *</b>}</span>{cloneElement(children, { id, "aria-invalid": Boolean(error), "aria-describedby": error ? `${id}-error` : undefined })}{error && <small id={`${id}-error`}>{error}</small>}</label>;
}
