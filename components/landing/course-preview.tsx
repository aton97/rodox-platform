import Image from "next/image";
import Link from "next/link";
import { courseTheme, formatStartDay, groupAvailability, type PublicCourse } from "@/lib/catalog/courses";
import { Price } from "./price";
import styles from "./public.module.css";

export function CoursePreview({ courses }: { courses: PublicCourse[] }) {
  return <section id="proximos-cursos" className={styles.section}><div className={styles.wrap}>
    <div className={styles.sectionHead}>
      <h2 className={styles.title}>Elige tu curso y tu fecha</h2>
      <Link className={styles.textLink} href="/courses">Ver todos los cursos</Link>
    </div>
    {courses.length
      ? <div className={styles.cards}>{courses.slice(0, 3).map((course) => <CourseCard course={course} key={course.slug} />)}</div>
      : <p className={styles.text}>Estamos preparando las próximas fechas. <a className={styles.textLink} href="#unete">Déjanos tus datos</a> y te avisaremos.</p>}
  </div></section>;
}

function CourseCard({ course }: { course: PublicCourse }) {
  const group = course.groups.find((item) => item.seats_left) ?? course.groups[0];
  const theme = courseTheme(course);
  const facts = group
    ? [["Inicio", formatStartDay(group.starts_at)], ["Horario", group.schedule || "Por confirmar"], ["Vacantes", groupAvailability(group)]]
    : [["Inicio", "Fecha por anunciar"], ["Nivel", course.level], ["Duración", `${course.academic_hours} horas académicas`]];
  return <article className={styles.card}>
    <div className={styles.art}><Image src={theme.hero} alt="" fill sizes="(max-width: 700px) 100vw, 370px" /></div>
    <div className={styles.cardBody}>
      <span className={styles.category}>{theme.category}</span>
      <h3>{course.title}</h3>
      <p className={styles.text}>{course.summary}</p>
      <dl className={styles.facts}>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className={styles.cardFoot}>
        <Price course={course} />
        <Link className={`${styles.button} ${group?.seats_left ? "" : styles.outline}`} href={`/courses/${course.slug}`} aria-label={`Ver curso ${course.title}`}>Ver curso</Link>
      </div>
    </div>
  </article>;
}
