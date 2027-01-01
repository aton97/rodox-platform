"use client";

import { createContext, useContext, useState } from "react";
import { InterestForm } from "@/components/forms/interest-form";
import styles from "@/components/landing/public.module.css";

export type GroupOption = { start: string; detail: string; availability: string; open: boolean };

type Enrollment = { groups: GroupOption[]; selected: number; select: (index: number) => void };
const EnrollmentContext = createContext<Enrollment>({ groups: [], selected: 0, select: () => {} });

function useEnrollment() {
  const { groups, selected, select } = useContext(EnrollmentContext);
  const group = groups[selected] as GroupOption | undefined;
  return { groups, selected, select, group, action: group?.open ? "Separar mi vacante" : "Avisarme" };
}

/** Comparte el horario elegido entre la tarjeta de inscripción, el formulario y la barra del celular. */
export function EnrollmentProvider({ groups, children }: { groups: GroupOption[]; children: React.ReactNode }) {
  const [selected, select] = useState(() => Math.max(0, groups.findIndex((group) => group.open)));
  return <EnrollmentContext value={{ groups, selected, select }}>{children}</EnrollmentContext>;
}

export function GroupPicker() {
  const { groups, selected, select, group, action } = useEnrollment();
  return <>
    {groups.length ? <fieldset className={styles.groups}>
      <legend>Elige tu horario</legend>
      {groups.map((item, index) => <label className={styles.group} key={index}>
        <input type="radio" name="grupo" checked={index === selected} onChange={() => select(index)} />
        <span><strong>{item.start}</strong>{item.detail}</span>
        <b>{item.availability}</b>
      </label>)}
    </fieldset> : <div className={styles.soon}><strong>Próxima fecha por anunciar</strong><p>Déjanos tus datos y serás de los primeros en enterarte.</p></div>}
    <a className={`${styles.button} ${styles.wide}`} href="#unete">{action}</a>
    {group ? <p className={styles.note} aria-live="polite">{group.open
      ? `Elegiste el grupo del ${group.start.toLowerCase()}. Te escribimos para confirmar; todavía no pagas nada.`
      : "Este grupo está completo. Te avisamos si se libera una vacante o abrimos otra fecha."}</p> : null}
  </>;
}

export function EnrollmentForm({ course }: { course: string }) {
  const { group, action } = useEnrollment();
  return <section id="unete" className={`${styles.section} ${styles.soft}`}><div className={`${styles.wrap} ${styles.split} ${styles.centered}`}>
    <div className={styles.stack}>
      <h2 className={styles.title}>{group?.open ? "Separa tu vacante" : "Entérate de la próxima fecha"}</h2>
      <p className={styles.text}>{group?.open
        ? `Grupo del ${group.start.toLowerCase()}. Te escribimos para confirmar tu inscripción; todavía no pagas nada.`
        : `Déjanos tus datos y te escribiremos cuando haya una vacante para ${course}.`}</p>
    </div>
    <InterestForm action={action} interest={group ? `${course} · ${group.open ? "" : "completo, "}grupo del ${group.start.toLowerCase()}${group.detail ? ` (${group.detail})` : ""}` : course} />
  </div></section>;
}

export function EnrollmentBar({ price }: { price: string }) {
  const { group, action } = useEnrollment();
  return <div className={styles.bar}>
    <span><strong>{price}</strong>{group ? group.open ? `Inicia el ${group.start.toLowerCase()}` : "Grupo completo" : "Fecha por anunciar"}</span>
    <a className={styles.button} href="#unete">{action}</a>
  </div>;
}
