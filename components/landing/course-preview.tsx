/* eslint-disable @next/next/no-html-link-for-pages */
import { ArrowRight, BookOpen, CalendarDays, Clock3, Radio, Users } from "lucide-react";
import Image from "next/image";

const courses = [
  { slug: "python-desde-cero", image: "/images/live/course-python.png", title: "Python desde cero", teacher: "Sebastián R.", role: "Desarrollador y docente", date: "26 de agosto", schedule: "Lun. y Mié. · 7:00 p. m.", seats: 12 },
  { slug: "sql-bases-de-datos", image: "/images/live/course-sql.png", title: "SQL para análisis de datos", teacher: "Camila Torres", role: "Analista de datos", date: "28 de agosto", schedule: "Mar. y Jue. · 7:00 p. m.", seats: 9 },
  { slug: "git-github", image: "/images/live/course-git.png", title: "Git y GitHub en equipo", teacher: "Andrés Molina", role: "Ingeniero de software", date: "2 de septiembre", schedule: "Lun. y Mié. · 8:00 p. m.", seats: 15 },
];
const assurances = [[Radio,"Clases en directo","Interacción real con tu docente y compañeros."],[BookOpen,"Materiales incluidos","Recursos organizados para cada clase."],[CalendarDays,"Calendario organizado","Fechas y horarios claros para planificarte."],[Users,"Vacantes limitadas","Grupos reducidos para una mejor experiencia."]] as const;

export function CoursePreview() {
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
  const informationUrl = (title: string) => {
    const message = encodeURIComponent(`Hola, deseo recibir información sobre el curso ${title} de RODOx.`);
    return whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${message}` : `https://wa.me/?text=${message}`;
  };
  return <section id="proximos-cursos" className="live-courses"><div className="container"><div className="live-courses__heading"><div><span>Agenda RODOx</span><h2>Próximos cursos en vivo</h2></div><a href="/courses">Ver todos los cursos <ArrowRight/></a></div>
    <div className="live-course-grid">{courses.map((course) => <article className="live-course-card" key={course.slug}><div className="live-course-card__media"><Image src={course.image} alt={`Docente de ${course.title} durante una clase en vivo`} fill sizes="(max-width: 768px) 100vw, 33vw"/><span><Radio/>En vivo</span></div><div className="live-course-card__body"><h3>{course.title}</h3><div className="live-teacher"><span>{course.teacher.slice(0,1)}</span><div><strong>Con {course.teacher}</strong><small>{course.role}</small></div></div><div className="live-course-card__schedule"><span><CalendarDays/>Inicia: {course.date}</span><span><Clock3/>{course.schedule}</span></div><div className="live-course-card__meta"><span><Users/>{course.seats} vacantes restantes</span><div className="live-course-card__pricing"><span>Precio inicial: <s>S/ 100</s></span><strong>Promoción: S/ 60</strong><small>Clase + certificado</small></div></div><div className="live-course-card__actions"><a className="live-course-card__action" href={`/courses/${course.slug}`}>VER CURSO <ArrowRight/></a><a className="live-course-card__action live-course-card__action--info" href={informationUrl(course.title)} target="_blank" rel="noreferrer">PEDIR INFORMACIÓN</a></div></div></article>)}</div>
    <div className="live-assurances">{assurances.map(([Icon,title,description]) => <article key={title}><span><Icon/></span><div><strong>{title}</strong><p>{description}</p></div></article>)}</div>
  </div></section>;
}
