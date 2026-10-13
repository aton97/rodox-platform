import type { Metadata } from "next";
import { ArrowDown, CalendarDays, Radio, Users } from "lucide-react";
import Image from "next/image";
import { CatalogExplorer } from "@/components/catalog/catalog-explorer";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

export const metadata: Metadata = {
  title: "Cursos online en vivo | RODOx",
  description: "Explora cursos online en vivo con fechas definidas, docentes expertos y acompañamiento real.",
  alternates: { canonical: "/courses" },
};

export default function CoursesPage() {
  return (
    <>
      <Header />
      <main className="catalog-page">
        <section className="catalog-hero">
          <div className="catalog-hero__grid" aria-hidden="true" />
          <div className="container catalog-hero__inner">
            <div className="catalog-hero__copy">
              <span className="eyebrow">Cursos online en vivo</span>
              <h1>Encuentra tu próxima<br /><em>clase en vivo.</em></h1>
              <p>Elige una fecha, conoce a tu docente y aprende acompañado en grupos con vacantes limitadas.</p>
              <a href="#explorar" className="catalog-scroll">Explorar catálogo <ArrowDown size={16} /></a>
            </div>
            <aside className="catalog-live-visual" aria-label="Clase online en vivo de RODOx">
              <Image src="/images/live/hero-live-python.png" alt="Docente de programación impartiendo una clase online en vivo" fill priority sizes="(max-width: 768px) 100vw, 48vw" />
              <div className="catalog-live-visual__shade" />
              <span className="catalog-live-visual__badge"><Radio/>Clase en vivo</span>
              <div className="catalog-live-visual__info"><small>Próximo inicio</small><strong>Python desde cero</strong><p><CalendarDays/>26 de agosto · 7:00 p. m.</p><span><Users/>Vacantes limitadas</span></div>
            </aside>
          </div>
        </section>

        <div id="explorar" className="container catalog-content">
          <CatalogExplorer />
        </div>

      </main>
      <Footer />
    </>
  );
}
