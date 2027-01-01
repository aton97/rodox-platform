import type { PublicCourse } from "@/lib/catalog/courses";
import styles from "./public.module.css";

/** Docentes asignados a los grupos publicados. Sin docentes, la sección no aparece. */
export function Teachers({ courses }: { courses: PublicCourse[] }) {
  const teachers = new Map<string, Set<string>>();
  for (const course of courses) for (const { teacher } of course.groups) {
    if (teacher) teachers.set(teacher, (teachers.get(teacher) ?? new Set()).add(course.title));
  }
  if (!teachers.size) return null;
  return <section className={`${styles.section} ${styles.navy}`}><div className={`${styles.wrap} ${styles.split} ${styles.centered}`}>
    <div className={styles.stack}>
      <h2 className={styles.title}>Conoce a quien te va a enseñar</h2>
      <p className={styles.text}>Da la clase en vivo y responde tus preguntas en cada sesión.</p>
    </div>
    <ul className={styles.teachers}>{[...teachers].map(([name, titles]) => <li key={name}>
      <span className={styles.initial} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
      <div><strong>{name}</strong><span className={styles.text}>Docente de {[...titles].join(", ")}</span></div>
    </li>)}</ul>
  </div></section>;
}
