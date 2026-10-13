import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

const benefits = ["Crea tu curso", "Dicta clases en vivo", "Construye reputación", "Fortalece tu perfil profesional", "Genera ingresos", "Ayuda a otros estudiantes"];

export function InstructorCta() {
  return <section id="ensenar" className="section"><div className="container instructor-panel"><div><span className="eyebrow">Para quienes comparten</span><h2>¿Sabes algo que otros quieren aprender?</h2><p>Si eres estudiante avanzado, egresado o joven profesional, RODOx te permitirá convertir lo que sabes en una experiencia de enseñanza.</p><Link className="button" href="/instructor">Quiero enseñar <ArrowRight size={18} /></Link></div><ul>{benefits.map((item) => <li key={item}><Check size={16} />{item}</li>)}</ul></div></section>;
}
