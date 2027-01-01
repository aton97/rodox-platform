/* eslint-disable @next/next/no-html-link-for-pages */
import { ArrowRight, BookOpen, CalendarDays, Clock3, Radio, Users } from "lucide-react";
import Image from "next/image";
import { courseTheme, formatPrice, formatStart, groupAvailability } from "@/lib/catalog/courses";
import { getPublicCourses } from "@/lib/catalog/public-courses";

const assurances = [[Radio,"Clases en directo","Interacción real con tu docente y compañeros."],[BookOpen,"Materiales incluidos","Recursos organizados para cada clase."],[CalendarDays,"Calendario organizado","Fechas y horarios claros para planificarte."],[Users,"Vacantes limitadas","Grupos reducidos para una mejor experiencia."]] as const;

export async function CoursePreview() {
  const courses = (await getPublicCourses())?.slice(0, 3) ?? [];
  return <section id="proximos-cursos" className="live-courses"><div className="container"><div className="live-courses__heading"><div><span>Agenda RODOx</span><h2>Próximos cursos en vivo</h2></div><a href="/courses">Ver todos los cursos <ArrowRight/></a></div>
    {courses.length ? <div className="live-course-grid">{courses.map((course) => {
      const group = course.groups[0];
      return <article className="live-course-card" key={course.slug}>
        <div className="live-course-card__media"><Image src={courseTheme(course).photo} alt="" fill sizes="(max-width: 768px) 100vw, 33vw"/><span><Radio/>En vivo</span></div>
        <div className="live-course-card__body"><h3>{course.title}</h3>
          {group?.teacher ? <div className="live-teacher"><span>{group.teacher.slice(0, 1).toUpperCase()}</span><div><strong>Con {group.teacher}</strong><small>Docente del curso</small></div></div> : null}
          <div className="live-course-card__schedule"><span><CalendarDays/>{group ? `Inicia: ${formatStart(group.starts_at)}` : "Próxima fecha por anunciar"}</span>{group?.schedule ? <span><Clock3/>{group.schedule}</span> : null}</div>
          <div className="live-course-card__meta"><span><Users/>{groupAvailability(group)}</span><div className="live-course-card__pricing">{course.price_cents ? <>{course.list_price_cents ? <span>Precio regular: <s>{formatPrice(course.list_price_cents, course.currency)}</s></span> : null}<strong>{formatPrice(course.price_cents, course.currency)}</strong><small>Clases + certificado</small></> : <strong>Consulta el precio</strong>}</div></div>
          <div className="live-course-card__actions"><a className="live-course-card__action" href={`/courses/${course.slug}`}>VER CURSO <ArrowRight/></a><a className="live-course-card__action live-course-card__action--info" href={`/courses/${course.slug}#unete`}>PEDIR INFORMACIÓN</a></div>
        </div>
      </article>;
    })}</div> : <p className="live-courses__empty">Estamos preparando las próximas fechas. <a href="#unete">Déjanos tus datos</a> y te avisaremos.</p>}
    <div className="live-assurances">{assurances.map(([Icon,title,description]) => <article key={title}><span><Icon/></span><div><strong>{title}</strong><p>{description}</p></div></article>)}</div>
  </div></section>;
}
