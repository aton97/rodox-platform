"use client";

import { ArrowRight, CalendarDays, Radio, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { courseDetail } from "@/lib/catalog/course-details";
import { courseTheme, formatPrice, formatStart, type PublicCourse } from "@/lib/catalog/courses";

const levels = ["Todos", "Básico", "Intermedio", "Avanzado"];

function statusLabel(course: PublicCourse) {
  const group = course.groups[0];
  if (!group) return "Próximamente";
  return group.seats_left ? `Inicia el ${formatStart(group.starts_at)}` : "Grupo completo";
}

export function CatalogExplorer({ courses }: { courses: PublicCourse[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [level, setLevel] = useState("Todos");
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase("es"));

  const categories = useMemo(() => ["Todos", ...new Set(courses.map((course) => courseTheme(course).category))], [courses]);
  const filtered = useMemo(() => courses.filter((course) => {
    const matchesQuery = !deferredQuery || [course.title, courseTheme(course).category, course.summary, ...(courseDetail(course.slug)?.skills ?? [])]
      .some((value) => value.toLocaleLowerCase("es").includes(deferredQuery));
    const matchesCategory = category === "Todos" || courseTheme(course).category === category;
    const matchesLevel = level === "Todos" || course.level === level;
    return matchesQuery && matchesCategory && matchesLevel;
  }), [category, courses, deferredQuery, level]);

  const hasFilters = query || category !== "Todos" || level !== "Todos";
  const clearFilters = () => { setQuery(""); setCategory("Todos"); setLevel("Todos"); };

  return (
    <section className="catalog-explorer" aria-labelledby="catalog-title">
      <div className="catalog-toolbar">
        <label className="catalog-search">
          <span className="sr-only">Buscar cursos</span>
          <Search size={18} aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca por curso, habilidad o área" />
          {query ? <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={16} /></button> : null}
        </label>
        <label className="level-filter"><SlidersHorizontal size={17} aria-hidden="true" /><span>Nivel</span><select value={level} onChange={(event) => setLevel(event.target.value)}>{levels.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>

      <div className="category-tabs" role="group" aria-label="Filtrar por categoría">
        {categories.map((item) => <button type="button" className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)} key={item}>{item}</button>)}
      </div>

      <div className="catalog-results-heading">
        <div><span>{String(filtered.length).padStart(2, "0")}</span><h2 id="catalog-title">Cursos disponibles</h2></div>
        {hasFilters ? <button type="button" onClick={clearFilters}>Limpiar filtros</button> : <p>Programas prácticos · Clases en vivo</p>}
      </div>

      {filtered.length ? (
        <div className="catalog-grid">
          {filtered.map((course) => {
            const theme = courseTheme(course);
            const Icon = theme.icon;
            const detail = courseDetail(course.slug);
            const next = course.groups[0];
            return (
              <article className={`catalog-card catalog-card--${theme.accent}`} key={course.slug}>
                <div className="catalog-card__top"><span className="catalog-card__icon"><Icon size={25} /></span><span className={next?.seats_left ? "catalog-card__featured" : "catalog-card__status"}><CalendarDays size={15} />{statusLabel(course)}</span></div>
                <div className="catalog-card__art" aria-hidden="true"><span /><Icon /></div>
                <div className="catalog-card__category">{theme.category}</div>
                <h3>{course.title}</h3>
                <p>{course.summary}</p>
                {detail ? <div className="catalog-card__outcome"><span>Al terminar</span><strong>{detail.outcome}</strong></div> : null}
                {detail ? <ul aria-label={`Habilidades de ${course.title}`}>{detail.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul> : null}
                <div className="catalog-card__pricing">{course.price_cents ? <>{course.list_price_cents ? <span>Precio regular <s>{formatPrice(course.list_price_cents, course.currency)}</s></span> : null}<strong>{formatPrice(course.price_cents, course.currency)}</strong><small>Clases + certificado</small></> : <strong>Consulta el precio</strong>}</div>
                <footer><span>{course.level}</span><span><Radio size={15} />Curso en vivo</span></footer>
                <div className="catalog-card__actions"><a href={`/courses/${course.slug}`}>Ver programa <ArrowRight size={17} /></a><a className="catalog-card__info" href={`/courses/${course.slug}#unete`}>Pedir información</a></div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="catalog-empty"><Search size={25} />{courses.length ? <><h3>No encontramos esa combinación.</h3><p>Prueba con otra habilidad o limpia los filtros para ver todo el catálogo.</p><button className="button button--secondary" type="button" onClick={clearFilters}>Ver todos los cursos</button></> : <><h3>Estamos preparando los próximos cursos.</h3><p>Déjanos tus datos y te avisaremos cuando abramos inscripciones.</p><Link className="button button--secondary" href="/#unete">Avisarme</Link></>}</div>
      )}
    </section>
  );
}
