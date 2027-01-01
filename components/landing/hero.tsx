import Image from "next/image";
import Link from "next/link";
import { formatStartDay, groupAvailability, type PublicCourse } from "@/lib/catalog/courses";
import styles from "./public.module.css";

/** Portada. Destaca el próximo curso con vacantes o, si no hay fechas, el primero de la lista. */
export function Hero({ courses }: { courses: PublicCourse[] }) {
  const next = courses.find((course) => course.groups.some((group) => group.seats_left)) ?? courses[0];
  const group = next?.groups.find((item) => item.seats_left);
  return <section id="inicio" className={styles.navy}><div className={`${styles.wrap} ${styles.hero}`}>
    <div className={styles.heroCopy}>
      <h1 className={styles.heroTitle}>Aprende tecnología en vivo, con un docente que te responde</h1>
      <p className={styles.text}>Clases con horario fijo, práctica en cada sesión y certificado digital al aprobar.</p>
      <div className={styles.actions}>
        <a className={`${styles.button} ${styles.light}`} href="#proximos-cursos">Ver cursos y fechas</a>
        <a className={`${styles.button} ${styles.onNavy}`} href="#como-funciona">Cómo funciona</a>
      </div>
    </div>
    <div className={styles.heroCard}>
      <Image className={styles.heroPhoto} src="/images/live/hero-live-python.png" alt="Docente explicando durante una clase en vivo" width={1536} height={864} priority sizes="(max-width: 860px) 100vw, 540px" />
      {next ? <div className={styles.heroNext}>
        <div>
          <span>{group ? `Próximo inicio: ${formatStartDay(group.starts_at)}` : "Próxima fecha por anunciar"}</span>
          <strong>{next.title}</strong>
          {group ? <span>{groupAvailability(group)}</span> : null}
        </div>
        <Link className={styles.button} href={`/courses/${next.slug}`}>Ver curso</Link>
      </div> : null}
    </div>
  </div></section>;
}
