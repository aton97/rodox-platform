import type { Metadata } from "next";
import { ArrowRight, Award, BadgeCheck, CalendarDays, Clock3, Layers3, Radio, Users } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { InterestSection } from "@/components/landing/interest-section";
import { courseDetail, courseProgram } from "@/lib/catalog/course-details";
import { courseTheme, formatPrice, formatRange, formatStart, groupAvailability } from "@/lib/catalog/courses";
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
  const theme = courseTheme(course);
  const program = courseProgram(course.modules, detail);
  const hours = `${course.academic_hours} horas académicas`;
  return <><Header /><main className={`course-landing catalog-card--${theme.accent}`}>
    <section className="course-landing-hero"><div className="container"><div className="course-landing-hero__grid"><div className="course-landing-hero__copy"><h1>{course.title}</h1><p>{course.summary}</p><div className="course-hero-meta"><span><Radio/>En vivo</span><span><Clock3/>{hours}</span><span><Layers3/>Nivel {course.level.toLowerCase()}</span></div></div><div className="course-landing-visual" aria-label={`Representación visual de ${course.title}`}><div className="course-hero-art"><Image src={theme.hero} alt={`Ilustración tecnológica del curso ${course.title}`} fill sizes="(max-width: 900px) 100vw, 52vw"/></div>{detail ? <div className="course-hero-skills">{detail.skills.map((skill) => <span key={skill}>{skill}</span>)}</div> : null}</div></div></div></section>

    <section className="course-info-section"><div className="container course-info-grid"><div className="course-info-copy"><span className="eyebrow">Información del curso</span><h2>{detail?.promise ?? "Aprende en vivo, practicando clase a clase."}</h2><p>Avanza paso a paso con clases en vivo, práctica guiada y materiales organizados para aplicar lo aprendido en un proyecto real.</p>{detail ? <div className="course-result"><Award/><span><small>Al finalizar el curso</small><strong>{detail.outcome}</strong></span></div> : null}</div><div className="course-facts"><h3>Detalles del curso</h3><article><Clock3/><span>Duración</span><strong>{hours}</strong></article><article><Radio/><span>Modalidad</span><strong>100% en vivo</strong></article><article><Layers3/><span>Nivel</span><strong>{course.level}</strong></article></div></div></section>

    <section className="course-dates-section" id="fechas"><div className="container"><span className="eyebrow">{course.groups.length ? "Próximas fechas" : "Próxima edición"}</span><h2>{course.groups.length ? "Un horario claro para organizar tu aprendizaje." : "Estamos preparando la próxima fecha."}</h2>
      {course.groups.length ? <div className="course-date-list">{course.groups.map((group) => <article key={`${group.name}-${group.starts_at}`}><div><CalendarDays/><span>Inicio</span><strong>{formatStart(group.starts_at)}</strong></div><div><CalendarDays/><span>Duración</span><strong>{formatRange(group)}</strong></div><div><Clock3/><span>Horario</span><strong>{group.schedule || "Por confirmar"}</strong></div><div><Users/><span>{group.teacher ? `Con ${group.teacher}` : "Disponibilidad"}</span><strong>{groupAvailability(group)}</strong></div><b className={group.seats_left ? undefined : "is-full"}><i/>{group.seats_left ? "Inscripciones abiertas" : "Grupo completo"}</b><a className="button course-date-cta" href="#unete">{group.seats_left ? "Solicitar vacante" : "Avisarme"} <ArrowRight/></a></article>)}</div> : <p className="course-dates-empty">Déjanos tus datos y te avisaremos cuando abramos inscripciones. <a className="button" href="#unete">Avisarme <ArrowRight/></a></p>}
    </div></section>

    <section className="course-investment"><div className="container"><div className="course-section-heading course-section-heading--centered"><div><span className="eyebrow">Inversión</span><h2>Una sola tarifa, clara y accesible.</h2><p>Incluye las clases en vivo y el certificado digital al aprobar el curso.</p></div></div><div className="course-price-grid course-price-grid--single"><article className="featured">{course.list_price_cents ? <b>Promoción vigente</b> : null}<Users/><span>Tarifa única</span><div className="course-price-offer">{course.list_price_cents ? <small>Precio regular <s>{formatPrice(course.list_price_cents, course.currency)}</s></small> : null}<strong>{course.price_cents ? formatPrice(course.price_cents, course.currency) : "Consulta el precio"}</strong><em>Clases + certificado</em></div></article></div></div></section>

    {program.length ? <section className="course-syllabus-section"><div className="container"><div className="course-section-heading"><div><span className="eyebrow">Contenido del curso</span><h2>Una ruta práctica, unidad por unidad.</h2></div><p>Cada etapa combina conceptos, ejercicios en vivo y avances para el proyecto final.</p></div><div className="course-syllabus-grid">{program.map((module,index)=><article key={module.title}><span>{String(index+1).padStart(2,"0")}</span><h3>{module.title}</h3>{module.description ? <p>{module.description}</p> : null}{module.topics.length ? <ul>{module.topics.map((topic,position)=><li key={position}>{topic}</li>)}</ul> : null}</article>)}</div></div></section> : null}

    <section className="course-certificate"><div className="container"><div className="course-certificate__copy"><BadgeCheck/><span className="eyebrow">Certificado RODOx</span><h2>Un respaldo profesional para tu aprendizaje.</h2><p>Al aprobar el curso, recibirás un certificado digital verificable que acredita las competencias desarrolladas.</p><ul><li><BadgeCheck/>Identidad y curso verificados</li><li><BadgeCheck/>Código único de validación</li><li><BadgeCheck/>{hours} acreditadas</li></ul></div><div className="certificate-preview"><div className="certificate-preview__inner"><i className="certificate-corner certificate-corner--tl"/><i className="certificate-corner certificate-corner--tr"/><i className="certificate-corner certificate-corner--bl"/><i className="certificate-corner certificate-corner--br"/><header><strong>RODO<span>x</span></strong><small>FORMACIÓN PROFESIONAL EN VIVO</small></header><div className="certificate-title"><span>◆</span><strong>CERTIFICADO DE APROBACIÓN</strong><span>◆</span></div><p>Se otorga el presente certificado a</p><h3>NOMBRE DEL ESTUDIANTE</h3><p>por haber aprobado satisfactoriamente el curso</p><h4>{course.title}</h4><div className="certificate-meta"><span><Clock3/>Duración: <b>{hours}</b></span><span><Radio/>Modalidad: <b>100% en vivo</b></span></div><footer><span className="certificate-signature"><i>Firma autorizada</i><b>Dirección Académica</b></span><div className="certificate-seal"><Award/><small>RODOx</small></div><span className="certificate-signature"><i>Firma autorizada</i><b>CEO DE RODOX</b></span><span className="certificate-verification"><i className="certificate-qr" aria-hidden="true"/><b>RX-{course.slug.slice(0,3).toUpperCase()}-0001</b><small>Verifica la autenticidad<br/>del certificado</small></span></footer></div></div></div></section>
    <InterestSection course={course.title} />
  </main><Footer /></>;
}
