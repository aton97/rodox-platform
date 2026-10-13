import { ArrowUpRight } from "lucide-react";
import { SectionTitle } from "@/components/ui/section-title";

const steps = [
  ["01", "Aprende", "Cursos prácticos impartidos por personas cercanas a tu realidad."],
  ["02", "Construye", "Aplica lo aprendido desarrollando proyectos."],
  ["03", "Comparte", "Colabora con otros miembros de la comunidad."],
  ["04", "Enseña", "Cuando estés preparado, conviértete en instructor y comparte lo que sabes."],
];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="section">
      <div className="container">
        <SectionTitle eyebrow="Cómo funciona" title="Una rueda que convierte conocimiento en experiencia." description="En RODOx, aprender es solo el comienzo." />
        <div className="steps-grid">
          {steps.map(([number, title, text], index) => (
            <article className="step-card" key={number}>
              <span>{number}</span><ArrowUpRight size={18} /><h3>{title}</h3><p>{text}</p>
              {index === 3 && <small>Vuelve al inicio ↻</small>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
