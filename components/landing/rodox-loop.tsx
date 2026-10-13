import { SectionTitle } from "@/components/ui/section-title";

const labels = ["Aprender", "Practicar", "Construir", "Compartir", "Enseñar"];

export function RodoxLoop() {
  return <section className="section loop-section"><div className="container"><SectionTitle eyebrow="El ciclo RODOx" title="El conocimiento sigue rodando." description="Cada persona que aprende puede convertirse mañana en quien enseña." centered /><div className="loop-visual">{labels.map((label, i) => <div className="loop-step" key={label}><span>0{i + 1}</span><strong>{label}</strong>{i < labels.length - 1 ? <b>→</b> : <b>↻</b>}</div>)}</div></div></section>;
}
