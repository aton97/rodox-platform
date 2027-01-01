import { InterestForm } from "@/components/forms/interest-form";
import styles from "./public.module.css";

export function InterestSection() {
  return <section id="unete" className={`${styles.section} ${styles.soft}`}><div className={`${styles.wrap} ${styles.split} ${styles.centered}`}>
    <div className={styles.stack}>
      <h2 className={styles.title}>¿No sabes qué curso elegir?</h2>
      <p className={styles.text}>Cuéntanos cómo contactarte y te ayudamos a encontrar el que va contigo.</p>
    </div>
    <InterestForm />
  </div></section>;
}
