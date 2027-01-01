import styles from "./public.module.css";

const steps = [
  ["Separas tu vacante", "Dejas tus datos y te escribimos para confirmar tu inscripción. Recién ahí pagas."],
  ["Entras a clase en vivo", "Preguntas al momento y practicas con tu docente y tu grupo."],
  ["Repasas cuando quieras", "Los materiales y las grabaciones publicadas quedan en tu aula."],
  ["Recibes tu certificado", "Al aprobar, obtienes un certificado digital con código de verificación."],
];

export function HowItWorks() {
  return <section id="como-funciona" className={`${styles.section} ${styles.soft}`}><div className={styles.wrap}>
    <h2 className={styles.title}>Así será tu curso</h2>
    <ol className={styles.steps}>{steps.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ol>
  </div></section>;
}
