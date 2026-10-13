"use client";

import { ArrowRight, CalendarDays, Radio, Search, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { catalogCourses, categories } from "@/lib/catalog/courses";

type Level = "Todos" | "Básico" | "Intermedio";

export function CatalogExplorer() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [level, setLevel] = useState<Level>("Todos");
  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase("es"));

  const filtered = useMemo(() => catalogCourses.filter((course) => {
    const matchesQuery = !deferredQuery || [course.title, course.category, course.summary, ...course.skills]
      .some((value) => value.toLocaleLowerCase("es").includes(deferredQuery));
    const matchesCategory = category === "Todos" || course.category === category;
    const matchesLevel = level === "Todos" || course.level === level;
    return matchesQuery && matchesCategory && matchesLevel;
  }), [category, deferredQuery, level]);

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
        <label className="level-filter"><SlidersHorizontal size={17} aria-hidden="true" /><span>Nivel</span><select value={level} onChange={(event) => setLevel(event.target.value as Level)}><option>Todos</option><option>Básico</option><option>Intermedio</option></select></label>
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
            const Icon = course.icon;
            const message = encodeURIComponent(`Hola, deseo recibir información sobre el curso ${course.title} de RODOx.`);
            const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
            const informationUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${message}` : `https://wa.me/?text=${message}`;
            return (
              <article className={`catalog-card catalog-card--${course.accent}`} key={course.slug}>
                <div className="catalog-card__top"><span className="catalog-card__icon"><Icon size={25} /></span><span className={course.featured ? "catalog-card__featured" : "catalog-card__status"}><CalendarDays size={15} />{course.featured ? "Próximo inicio" : "Inscripciones abiertas"}</span></div>
                <div className="catalog-card__art" aria-hidden="true"><span /><Icon /></div>
                <div className="catalog-card__category">{course.category}</div>
                <h3>{course.title}</h3>
                <p>{course.summary}</p>
                <div className="catalog-card__outcome"><span>Al terminar</span><strong>{course.outcome}</strong></div>
                <ul aria-label={`Habilidades de ${course.title}`}>{course.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
                <div className="catalog-card__pricing"><span>Precio inicial <s>S/ 100</s></span><strong>Promoción: S/ 60</strong><small>Clase + certificado</small></div>
                <footer><span>{course.level}</span><span><Radio size={15} />{course.format}</span></footer>
                <div className="catalog-card__actions"><a href={`/courses/${course.slug}`}>Ver programa <ArrowRight size={17} /></a><a className="catalog-card__info" href={informationUrl} target="_blank" rel="noreferrer">Pedir información</a></div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="catalog-empty"><Search size={25} /><h3>No encontramos esa combinación.</h3><p>Prueba con otra habilidad o limpia los filtros para ver todo el catálogo.</p><button className="button button--secondary" type="button" onClick={clearFilters}>Ver todos los cursos</button></div>
      )}
    </section>
  );
}
