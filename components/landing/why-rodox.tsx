import { BookOpenCheck, CalendarCheck2, Video } from "lucide-react";

const reasons = [
  { icon: Video, title: "Participa en directo", text: "Interactúa con el docente y resuelve dudas durante cada clase." },
  { icon: BookOpenCheck, title: "Encuentra todo en tu aula", text: "Accede a tus cursos, clases y materiales desde un espacio ordenado." },
  { icon: CalendarCheck2, title: "Organiza tu tiempo", text: "Consulta tus próximas clases y fechas importantes en el calendario." },
];

export function WhyRodox() {
  return <section id="experiencia" className="section section--surface why-rodox"><div className="container why-rodox__layout">
    <div className="why-rodox__copy"><span className="eyebrow">La experiencia RODOx</span><h2>Todo lo necesario para avanzar, sin hacer complicada la plataforma.</h2><p>Nos concentramos en lo que importa: una buena clase en vivo, materiales accesibles y claridad sobre lo que viene después.</p></div>
    <div className="why-rodox__reasons">{reasons.map(({ icon: Icon, title, text }) => <article key={title}><span><Icon aria-hidden="true" /></span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
  </div></section>;
}
