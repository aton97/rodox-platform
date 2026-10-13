import { InterestForm } from "@/components/forms/interest-form";

export function InterestSection() {
  return <section id="unete" className="section waitlist"><div className="container waitlist-grid"><div><span className="eyebrow">Próximas fechas</span><h2>Sé parte de los próximos cursos.</h2><p>Estamos preparando nuevas experiencias en vivo en RODOx. Déjanos tus datos y sé de los primeros en enterarte.</p><div className="waitlist-proof"><span>01</span><p><strong>Aprendizaje práctico</strong>Rutas enfocadas en construir.</p></div><div className="waitlist-proof"><span>02</span><p><strong>Personas cercanas</strong>Experiencia que entiende tu contexto.</p></div><div className="waitlist-proof"><span>03</span><p><strong>Comunidad desde el inicio</strong>Avanza acompañado.</p></div></div><InterestForm /></div></section>;
}
