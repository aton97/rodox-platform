import type { Metadata } from "next";
import { ArrowRight, Award, BadgeCheck, CalendarDays, Clock3, Layers3, Radio, Users } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { courseDetails } from "@/lib/catalog/course-details";
import { catalogCourses } from "@/lib/catalog/courses";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return catalogCourses.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const course = catalogCourses.find((item) => item.slug === slug);
  if (!course) return { title: "Curso no encontrado | RODOx" };
  return { title: `${course.title} | RODOx`, description: course.summary, alternates: { canonical: `/courses/${slug}` } };
}

export default async function CourseDetailPage({ params }: Props) {
  const { slug } = await params;
  const course = catalogCourses.find((item) => item.slug === slug);
  const detail = courseDetails[slug];
  if (!course || !detail) notFound();
  const nextDate = "26 de agosto";
  const reservationMessage = encodeURIComponent(`Hola, deseo reservar una vacante para el curso ${course.title} de RODOx.`);
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
  const reservationUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${reservationMessage}` : `https://wa.me/?text=${reservationMessage}`;
  return <><Header /><main className={`course-landing catalog-card--${course.accent}`}>
    <section className="course-landing-hero"><div className="container"><div className="course-landing-hero__grid"><div className="course-landing-hero__copy"><h1>{course.title}</h1><p>{course.summary}</p><div className="course-hero-meta"><span><Radio/>En vivo</span><span><Clock3/>16 horas académicas</span><span><Layers3/>Nivel {course.level.toLowerCase()}</span></div></div><div className="course-landing-visual" aria-label={`Representación visual de ${course.title}`}><div className="course-hero-art"><Image src={`/images/course-heroes/${course.slug}.png`} alt={`Ilustración tecnológica del curso ${course.title}`} fill sizes="(max-width: 900px) 100vw, 52vw"/></div><div className="course-hero-skills"><span>{course.skills[0]}</span><span>{course.skills[1]}</span><span>{course.skills[2]}</span></div></div></div></div></section>

    <section className="course-info-section"><div className="container course-info-grid"><div className="course-info-copy"><span className="eyebrow">Información del curso</span><h2>{detail.promise}</h2><p>Avanza paso a paso con clases en vivo, práctica guiada y materiales organizados para aplicar lo aprendido en un proyecto real.</p><div className="course-result"><Award/><span><small>Al finalizar el curso</small><strong>{course.outcome}</strong></span></div></div><div className="course-facts"><h3>Detalles del curso</h3><article><Clock3/><span>Duración</span><strong>16 horas académicas</strong></article><article><Radio/><span>Modalidad</span><strong>100% en vivo</strong></article><article><Layers3/><span>Nivel</span><strong>{course.level}</strong></article></div></div></section>

    <section className="course-dates-section" id="fechas"><div className="container"><span className="eyebrow">Próxima edición</span><h2>Un horario claro para organizar tu aprendizaje.</h2><div className="course-date-list"><article><div><CalendarDays/><span>Inicio</span><strong>{nextDate}</strong></div><div><CalendarDays/><span>Días</span><strong>Lunes y miércoles</strong></div><div><Clock3/><span>Horario</span><strong>7:00 p. m. – 9:00 p. m.</strong></div><div><Users/><span>Disponibilidad</span><strong>20 vacantes</strong></div><b><i/>Inscripciones abiertas</b><a className="button course-date-cta" href={reservationUrl} target="_blank" rel="noreferrer">Reservar vacante <ArrowRight/></a></article></div></div></section>

    <section className="course-investment"><div className="container"><div className="course-section-heading course-section-heading--centered"><div><span className="eyebrow">Inversión</span><h2>Una sola tarifa, clara y accesible.</h2><p>La promoción incluye las clases en vivo y el certificado digital del curso.</p></div></div><div className="course-price-grid course-price-grid--single"><article className="featured"><b>Promoción vigente</b><Users/><span>Tarifa única</span><div className="course-price-offer"><small>Precio inicial <s>S/ 100</s></small><strong>S/ 60</strong><em>Clase + certificado</em></div></article></div></div></section>

    <section className="course-syllabus-section"><div className="container"><div className="course-section-heading"><div><span className="eyebrow">Contenido del curso</span><h2>Una ruta práctica, unidad por unidad.</h2></div><p>Cada etapa combina conceptos, ejercicios en vivo y avances para el proyecto final.</p></div><div className="course-syllabus-grid">{detail.modules.map((module,index)=><article key={module.title}><span>{String(index+1).padStart(2,"0")}</span><h3>{module.title}</h3><p>{module.description}</p><ul>{module.topics.map(topic=><li key={topic}>{topic}</li>)}</ul></article>)}</div></div></section>

    <section className="course-certificate"><div className="container"><div className="course-certificate__copy"><BadgeCheck/><span className="eyebrow">Certificado RODOx</span><h2>Un respaldo profesional para tu aprendizaje.</h2><p>Al aprobar el curso, recibirás un certificado digital verificable que acredita las competencias desarrolladas.</p><ul><li><BadgeCheck/>Identidad y curso verificados</li><li><BadgeCheck/>Código único de validación</li><li><BadgeCheck/>16 horas académicas acreditadas</li></ul></div><div className="certificate-preview"><div className="certificate-preview__inner"><i className="certificate-corner certificate-corner--tl"/><i className="certificate-corner certificate-corner--tr"/><i className="certificate-corner certificate-corner--bl"/><i className="certificate-corner certificate-corner--br"/><header><strong>RODO<span>x</span></strong><small>FORMACIÓN PROFESIONAL EN VIVO</small></header><div className="certificate-title"><span>◆</span><strong>CERTIFICADO DE APROBACIÓN</strong><span>◆</span></div><p>Se otorga el presente certificado a</p><h3>NOMBRE DEL ESTUDIANTE</h3><p>por haber aprobado satisfactoriamente el curso</p><h4>{course.title}</h4><div className="certificate-meta"><span><Clock3/>Duración: <b>16 horas académicas</b></span><span><Radio/>Modalidad: <b>100% en vivo</b></span></div><footer><span className="certificate-signature"><i>Firma autorizada</i><b>Dirección Académica</b></span><div className="certificate-seal"><Award/><small>RODOx</small></div><span className="certificate-signature"><i>Firma autorizada</i><b>CEO DE RODOX</b></span><span className="certificate-verification"><i className="certificate-qr" aria-hidden="true"/><b>RX-{course.slug.slice(0,3).toUpperCase()}-2026-0001</b><small>Verifica la autenticidad<br/>del certificado</small></span></footer></div></div></div></section>
  </main><Footer /></>;
}
