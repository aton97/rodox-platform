"use client";

import { X } from "lucide-react";
import { ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function CenteredModal({ triggerLabel, triggerIcon, triggerDisabled = false, title, description, closeLabel = "Cerrar formulario", variant = "default", headerIcon, children }: { triggerLabel: string; triggerIcon?: ReactNode; triggerDisabled?: boolean; title: string; description: string; closeLabel?: string; variant?: "default" | "result" | "roster"; headerIcon?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dirtyRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  const requestClose = useCallback(() => {
    if (dirtyRef.current && !window.confirm("Hay cambios sin guardar. ¿Deseas cerrar el formulario?")) return;
    dirtyRef.current = false;
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]');
    focusable?.[0]?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); requestClose(); return; }
      if (event.key !== "Tab" || !focusable?.length) return;
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    function onSuccess(event: Event) {
      if (!dialog?.contains(event.target as Node)) return;
      dirtyRef.current = false;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("centered-modal-success", onSuccess);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("centered-modal-success", onSuccess);
    };
  }, [open, requestClose]);

  const modal = open ? createPortal(
    <div className={`centered-modal-overlay${variant === "result" ? " centered-modal-overlay--result" : ""}${variant === "roster" ? " centered-modal-overlay--roster" : ""}`} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <div ref={dialogRef} className={`centered-modal${variant === "result" ? " centered-modal--result" : ""}${variant === "roster" ? " centered-modal--roster" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} onInput={() => { dirtyRef.current = true; }} onClick={(event) => { if ((event.target as Element).closest("[data-modal-close]")) requestClose(); }}>
        <header><div className="centered-modal__heading">{headerIcon ? <span className="centered-modal__heading-icon">{headerIcon}</span> : null}<span><h2 id={titleId}>{title}</h2><p id={descriptionId}>{description}</p></span></div><button type="button" onClick={requestClose} aria-label={closeLabel}><X/></button></header>
        <div className="centered-modal__content">{children}</div>
      </div>
    </div>,
    document.body,
  ) : null;

  return <><button ref={triggerRef} type="button" className="button" disabled={triggerDisabled} onClick={() => setOpen(true)}>{triggerIcon}{triggerLabel}</button>{modal}</>;
}
