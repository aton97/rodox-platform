"use client";

import { type FormEvent, type InputHTMLAttributes, useState } from "react";
import styles from "@/components/landing/public.module.css";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { interestLeadSchema, type InterestLeadInput } from "@/lib/validations/interest-lead";

type FormValues = Pick<InterestLeadInput, "full_name" | "whatsapp" | "email" | "profile_type">;
const empty: FormValues = { full_name: "", whatsapp: "", email: "", profile_type: "learner" };
type Status = "idle" | "loading" | "success" | "error";

/** `interest` es el curso y el grupo elegidos. Sin él, pregunta si la persona quiere aprender o enseñar. */
export function InterestForm({ interest, action = "Quiero que me escriban" }: { interest?: string; action?: string }) {
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = (field: keyof FormValues, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    if (status !== "idle") setStatus("idle");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "loading") return;
    const result = interestLeadSchema.safeParse({ ...form, interests: (interest ?? "").slice(0, 300), message: "" });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
      setErrors(fieldErrors);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setStatus("error"); return; }
    setStatus("loading");
    const { error } = await supabase.from("interest_leads").insert({ ...result.data, source: "landing" });
    if (error) { setStatus("error"); return; }
    setForm(empty);
    setErrors({});
    setStatus("success");
  }

  const field = (name: "full_name" | "whatsapp" | "email") => ({ id: `interes-${name}`, error: errors[name], value: form[name], onChange: (value: string) => update(name, value) });

  return <form className={styles.form} onSubmit={submit} noValidate>
    {interest ? null : <fieldset className={styles.profile}>
      <legend>¿Cómo quieres participar?</legend>
      {(["learner", "instructor"] as const).map((type) => <label key={type}>
        <input type="radio" name="profile_type" value={type} checked={form.profile_type === type} onChange={() => update("profile_type", type)} />
        {type === "learner" ? "Quiero aprender" : "Quiero enseñar"}
      </label>)}
    </fieldset>}
    <Field label="Nombre" autoComplete="name" required {...field("full_name")} />
    <Field label="WhatsApp (opcional)" type="tel" autoComplete="tel" {...field("whatsapp")} />
    <Field label="Correo" type="email" autoComplete="email" required {...field("email")} />
    <button className={styles.button} type="submit" disabled={status === "loading"}>{status === "loading" ? "Enviando..." : action}</button>
    <p className={styles.note}>Solo te escribiremos sobre los cursos de RODOx.</p>
    <div aria-live="polite">
      {status === "success" ? <p className={styles.success}>¡Listo! Recibimos tus datos y te escribiremos pronto.</p> : null}
      {status === "error" ? <p className={styles.error}>No pudimos enviar tus datos. Inténtalo nuevamente en unos minutos.</p> : null}
    </div>
  </form>;
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { id: string; label: string; error?: string; onChange: (value: string) => void };

function Field({ id, label, error, onChange, ...input }: FieldProps) {
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <input {...input} id={id} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
    {error ? <small id={`${id}-error`}>{error}</small> : null}
  </div>;
}
