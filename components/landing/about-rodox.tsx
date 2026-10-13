import { CalendarDays, MessageCircleMore, Radio, Users } from "lucide-react";

const principles = [
  { icon: Radio, title: "Aprendizaje realmente en vivo", text: "Clases con interacción directa: pregunta, practica y recibe orientación en el momento." },
  { icon: Users, title: "Grupos con vacantes limitadas", text: "Grupos pensados para que el docente pueda acompañar el avance de cada estudiante." },
  { icon: CalendarDays, title: "Una ruta clara", text: "Fechas, clases y materiales organizados en un aula sencilla, sin distracciones innecesarias." },
  { icon: MessageCircleMore, title: "Acompañamiento cercano", text: "Docentes accesibles y una experiencia diseñada para que nunca aprendas completamente solo." },
];

export function AboutRodox() {
  return <section id="quienes-somos" className="section about-rodox"><div className="container">
    <div className="about-rodox__intro"><div><span className="eyebrow">Quiénes somos</span><h2>Una plataforma hecha para aprender acompañado.</h2></div><p>RODOx conecta a estudiantes con docentes expertos mediante cursos online en vivo. Reunimos las clases, el calendario y los materiales en un solo lugar para que aprender sea claro, cercano y práctico.</p></div>
    <div className="about-rodox__principles">{principles.map(({ icon: Icon, title, text }, index) => <article key={title}><div className="about-rodox__number">0{index + 1}</div><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}</div>
  </div></section>;
}
