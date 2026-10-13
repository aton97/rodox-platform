"use client";

import { ArrowLeft, ArrowRight, CalendarDays, Radio } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const slides = [
  { image: "/images/live/hero-live-python.png", eyebrow: "Clases en vivo", title: <>Aprende <em>en vivo.</em><br/>Pregunta, practica y avanza.</>, description: "Cursos online con fechas, docentes expertos y acompañamiento real." },
  { image: "/images/live/course-sql.png", eyebrow: "Aprendizaje acompañado", title: <>Resuelve tus dudas <em>en el momento.</em></>, description: "Participa, comparte pantalla y aprende junto a tu docente y compañeros." },
  { image: "/images/live/course-git.png", eyebrow: "Grupos con vacantes limitadas", title: <>Avanza con una ruta <em>y un horario claros.</em></>, description: "Clases programadas, materiales organizados y acceso desde un solo lugar." },
];

export function Hero() {
  const [active, setActive] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 7000); return () => window.clearInterval(timer); }, []);
  const show = (index: number) => setActive((index + slides.length) % slides.length);

  return <section id="inicio" className="live-hero" aria-roledescription="carrusel" aria-label="Cursos en vivo RODOx">
    {slides.map((slide, index) => <div className={`live-hero__slide${index === active ? " is-active" : ""}`} key={slide.image} aria-hidden={index !== active}>
      <Image src={slide.image} alt="" fill priority={index === 0} sizes="100vw" className="live-hero__image"/>
      <div className="live-hero__shade"/>
      <div className="container live-hero__content"><span className="live-pill"><Radio/>{slide.eyebrow}</span><h1>{slide.title}</h1><p>{slide.description}</p><div className="live-hero__actions"><Link className="button" href="/courses">Explorar cursos <ArrowRight/></Link><a className="button button--glass" href="#proximos-cursos"><CalendarDays/>Ver agenda</a></div></div>
    </div>)}
    <button className="live-hero__arrow live-hero__arrow--left" type="button" aria-label="Diapositiva anterior" onClick={() => show(active - 1)}><ArrowLeft/></button>
    <button className="live-hero__arrow live-hero__arrow--right" type="button" aria-label="Diapositiva siguiente" onClick={() => show(active + 1)}><ArrowRight/></button>
    <div className="live-hero__dots">{slides.map((slide, index) => <button type="button" key={slide.image} className={index === active ? "active" : ""} aria-label={`Mostrar diapositiva ${index + 1}`} aria-current={index === active} onClick={() => show(index)}/>)}</div>
  </section>;
}
