import styles from "./public.module.css";

// Cuando haya proyectos y opiniones reales, con permiso de cada alumno, van aquí.
export function Students() {
  return <section className={styles.section}><div className={`${styles.wrap} ${styles.split} ${styles.centered}`}>
    <div className={styles.stack}>
      <h2 className={styles.title}>Lo que logran nuestros alumnos</h2>
      <p className={styles.text}>Aquí publicaremos los proyectos que nuestros alumnos terminan en clase y lo que cuentan de su experiencia.</p>
    </div>
    <div className={styles.students}>Muy pronto, los primeros proyectos</div>
  </div></section>;
}
