import { SectionTitle } from "@/components/ui/section-title";

const faqs = [
  ["¿Qué es RODOx?", "Una comunidad de aprendizaje tecnológico basada en experiencias prácticas y conocimiento compartido entre personas cercanas a la realidad universitaria."],
  ["¿Quiénes pueden enseñar?", "Estudiantes avanzados, egresados y jóvenes profesionales con experiencia práctica y ganas de convertirla en una experiencia de aprendizaje clara."],
  ["¿Quiénes pueden estudiar?", "Personas que quieren comenzar o fortalecer habilidades tecnológicas, sin necesidad de pertenecer a una universidad específica."],
  ["¿Los cursos serán en vivo?", "Sí. Los cursos y talleres se dictan en directo, con fechas y horarios anunciados antes de cada apertura."],
  ["¿Cómo puedo enterarme de los próximos cursos?", "Completa el formulario indicando si quieres aprender o enseñar. Te avisaremos cuando publiquemos nuevas fechas."],
];

export function Faq() {
  return <section className="section faq"><div className="container faq-grid"><SectionTitle eyebrow="Preguntas frecuentes" title="Lo esencial, antes de empezar." /><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}</div></div></section>;
}
