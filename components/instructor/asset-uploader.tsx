"use client";

import { FileUp, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const allowed = ["video/mp4","video/webm","image/jpeg","image/png","image/webp","application/pdf","application/zip","text/plain"];

export function AssetUploader({ courseId, cohortId, lessonId }: { courseId: string; cohortId: string; lessonId: string }) {
  const router = useRouter(); const [loading, setLoading] = useState(false); const [message, setMessage] = useState("");
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setMessage("");
    const form = event.currentTarget; const data = new FormData(form); const file = data.get("file") as File; const title = String(data.get("title") ?? "").trim(); const status = String(data.get("status") ?? "published");
    if (!file?.size || file.size > 104857600 || !allowed.includes(file.type)) { setMessage("Archivo no permitido o mayor de 100 MB."); setLoading(false); return; }
    const client = getSupabaseBrowserClient(); if (!client) { setMessage("Supabase no está disponible."); setLoading(false); return; }
    const { data: { user } } = await client.auth.getUser(); if (!user) { setMessage("La sesión expiró."); setLoading(false); return; }
    const extension = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "bin";
    const path = `${courseId}/${lessonId}/${crypto.randomUUID()}.${extension}`;
    const uploaded = await client.storage.from("course-assets").upload(path, file, { contentType: file.type, upsert: false });
    if (uploaded.error) { setMessage("No se pudo subir el archivo."); setLoading(false); return; }
    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : "document";
    const registered = await client.from("course_assets").insert({ course_id: courseId, lesson_id: lessonId, uploader_id: user.id, storage_path: path, title: title || file.name, kind, mime_type: file.type, size_bytes: file.size, status: status === "hidden" ? "hidden" : "published" });
    if (registered.error) { await client.storage.from("course-assets").remove([path]); setMessage("No se pudo asociar el archivo a la lección."); setLoading(false); return; }
    form.reset(); setMessage("Archivo añadido correctamente."); setLoading(false); form.dispatchEvent(new Event("centered-modal-success", { bubbles: true })); router.replace(`/instructor/groups/${cohortId}?tab=content&saved=1`); router.refresh();
  }
  return <form className="asset-uploader teacher-modal-form" onSubmit={upload}><label className="teacher-modal-form__wide">Nombre del recurso<input name="title" maxLength={180} placeholder="Ej. Guía de introducción"/></label><label className="teacher-modal-form__wide">Archivo<input name="file" type="file" accept=".mp4,.webm,.jpg,.jpeg,.png,.webp,.pdf,.zip,.txt" required/></label><label>Visibilidad<select name="status" defaultValue="published"><option value="published">Publicado</option><option value="hidden">Oculto</option></select></label>{message ? <p className="teacher-modal-form__wide" role="status">{message}</p> : null}<footer><button type="button" data-modal-close className="button button--secondary">Cancelar</button><button className="button" disabled={loading}>{loading ? <LoaderCircle className="spin"/> : <FileUp/>}{loading ? "Subiendo..." : "Añadir recurso"}</button></footer></form>;
}
