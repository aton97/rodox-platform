import { BriefcaseBusiness, Layers3, TrendingUp, UsersRound } from "lucide-react";
import { SectionTitle } from "@/components/ui/section-title";

const items = [
  ["Aprendizaje cercano", "Aprende con estudiantes avanzados y egresados que entienden tu contexto.", UsersRound],
  ["Proyectos prácticos", "Cada curso busca terminar en algo que puedas construir y mostrar.", Layers3],
  ["Comunidad", "No estudies solo. Aprende junto a personas que tienen objetivos similares.", BriefcaseBusiness],
  ["Crecimiento", "Hoy puedes ser estudiante. Mañana mentor. Después instructor.", TrendingUp],
];

export function Benefits() {
  return <section id="comunidad" className="section"><div className="container"><SectionTitle eyebrow="Por qué RODOx" title="No necesitas un profesor lejano. Necesitas a alguien que ya pasó por ahí." />
    <div className="benefits-grid">{items.map(([title, text, Icon]) => { const BenefitIcon = Icon as typeof UsersRound; return <article key={title as string}><BenefitIcon /><h3>{title as string}</h3><p>{text as string}</p></article>; })}</div>
  </div></section>;
}
