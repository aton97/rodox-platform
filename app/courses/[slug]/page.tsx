import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnrollmentBar, EnrollmentForm, EnrollmentProvider, GroupPicker } from "@/components/catalog/course-enrollment";
import { Faq } from "@/components/landing/faq";
import { Price } from "@/components/landing/price";
import styles from "@/components/landing/public.module.css";
import { Teachers } from "@/components/landing/teachers";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { courseDetail, courseProgram } from "@/lib/catalog/course-details";
import { courseTheme, formatPrice, formatStartDay, groupAvailability } from "@/lib/catalog/courses";
import { getPublicCourses } from "@/lib/catalog/public-courses";

type Props = { params: Promise<{ slug: string }> };

async function findCourse(slug: string) {
  const courses = await getPublicCourses();
  if (!courses) throw new Error("No se pudo cargar el curso.");
  return courses.find((course) => course.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = await findCourse(slug);
  if (!course) return { title: "Curso no encontrado | RODOx" };
  return { title: `${course.title} | RODOx`, description: course.summary, alternates: { canonical: `/courses/${slug}` } };
}

export default async function CourseDetailPage({ params }: Props) {
  const { slug } = await params;
  const course = await findCourse(slug);
  if (!course) notFound();
  const detail = courseDetail(slug);
  const program = courseProgram(course.modules, detail);
  const hours = `${course.academic_hours} horas académicas`;
  const groups = course.groups.map((group) => ({
    start: capitalize(formatStartDay(group.starts_at)),
    detail: [group.schedule || "Horario por confirmar", group.teacher ? `con ${group.teacher}` : ""].filter(Boolean).join(", "),
    availability: groupAvailability(group),
    open: group.seats_left > 0,
  }));

  return <EnrollmentProvider groups={groups}><Header /><div className={styles.page}><main>
    <section className={styles.navy}><div className={`${styles.wrap} ${styles.courseHero}`}>
      <div className={styles.heroCopy}>
        <Link className={styles.textLink} href="/courses">Todos los cursos</Link>
        <h1 className={styles.heroTitle}>{course.title}</h1>
        <p className={styles.text}>{course.summary}</p>
        <ul className={styles.tags}><li>Nivel {course.level.toLowerCase()}</li><li>{hours}</li><li>En vivo</li><li>Certificado al aprobar</li></ul>
        <div className={styles.art}><Image src={courseTheme(course).hero} alt="" fill sizes="540px" /></div>
      </div>
      <div className={styles.enroll}>
        <Price course={course} note="Pago único, con certificado" />
        <GroupPicker />
      </div>
    </div></section>

    {detail ? <section className={styles.section}><div className={`${styles.wrap} ${styles.split}`}>
      <div className={styles.stack}><h2 className={styles.title}>{detail.outcome}</h2><p className={styles.text}>{detail.promise}</p></div>
      <div className={styles.lists}>
        <div><h3>Es para ti si eres</h3><ul>{detail.audience.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div><h3>Qué necesitas</h3><ul>{detail.prerequisites.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </div>
    </div></section> : null}

    {program.length ? <section className={`${styles.section} ${styles.soft}`}><div className={`${styles.wrap} ${styles.split}`}>
      <div className={styles.stack}><h2 className={styles.title}>Qué vas a aprender</h2><p className={styles.text}>{program.length === 1 ? "Una unidad" : `${program.length} unidades`}, con práctica en vivo.</p></div>
      <div className={styles.stack}>{program.map((module, index) => <details className={styles.unit} key={index} open={index === 0}>
        <summary>{module.title}</summary>
        {module.description ? <p>{module.description}</p> : null}
        {module.topics.length ? <ul>{module.topics.map((topic, position) => <li key={position}>{topic}</li>)}</ul> : null}
      </details>)}</div>
    </div></section> : null}

    <Teachers courses={[course]} />

    <section className={styles.section}><div className={`${styles.wrap} ${styles.split} ${styles.centered}`}>
      <div className={styles.stack}><h2 className={styles.title}>Un certificado que se puede comprobar</h2><p className={styles.text}>Al aprobar recibes un certificado digital. Cualquier persona puede verificarlo con su código.</p></div>
      <div className={styles.certificate}><div><span>Certificado de aprobación</span><strong>Nombre del estudiante</strong><b>{course.title}</b><span>{hours}, 100% en vivo</span></div></div>
    </div></section>

    <Faq level={course.level} />
    <EnrollmentForm course={course.title} />
  </main><Footer /><EnrollmentBar price={course.price_cents ? formatPrice(course.price_cents, course.currency) : "Consulta el precio"} /></div></EnrollmentProvider>;
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
