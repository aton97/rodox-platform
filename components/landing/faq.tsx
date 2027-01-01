import styles from "./public.module.css";

const general: [string, string][] = [
  ["¿Necesito experiencia?", "Depende del curso. Los de nivel básico empiezan desde cero; el nivel aparece en cada ficha."],
  ["¿Cuándo pago?", "Primero separas tu vacante. Te escribimos para confirmarla y ahí te explicamos cómo pagar."],
  ["¿Qué pasa si falto a una clase?", "Puedes repasar con los materiales y la grabación, cuando el docente la publique en tu aula."],
  ["¿Qué necesito para las clases?", "Una computadora y conexión a internet."],
  ["¿Cómo obtengo el certificado?", "Debes alcanzar la nota y la asistencia mínimas del curso."],
];

export function Faq({ level }: { level?: string }) {
  const questions = level
    ? [["¿Necesito experiencia?", level === "Básico" ? "No. El curso empieza desde cero." : `Es un curso de nivel ${level.toLowerCase()}, así que conviene tener conocimientos previos del tema. Si tienes dudas, escríbenos.`], ...general.slice(1)]
    : general;
  return <section id="preguntas" className={`${styles.section} ${styles.ruled}`}><div className={`${styles.wrap} ${styles.split}`}>
    <h2 className={styles.title}>Preguntas antes de inscribirte</h2>
    <div className={styles.faq}>{questions.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </div></section>;
}
