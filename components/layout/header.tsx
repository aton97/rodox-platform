"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/logo";

const links = [
  { key: "inicio", label: "Inicio", href: "/" },
  { key: "cursos", label: "Cursos", href: "/courses" },
  { key: "quienes-somos", label: "Quiénes somos", href: "/#quienes-somos" },
  { key: "experiencia", label: "Experiencia RODOx", href: "/#experiencia" },
] as const;

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("inicio");

  useEffect(() => {
    const updateActiveSection = () => {
      if (pathname.startsWith("/courses")) return setActiveSection("cursos");
      if (pathname !== "/") return setActiveSection("");
      const hash = window.location.hash.slice(1);
      setActiveSection(hash === "quienes-somos" || hash === "experiencia" ? hash : "inicio");
    };
    updateActiveSection();
    window.addEventListener("hashchange", updateActiveSection);
    return () => window.removeEventListener("hashchange", updateActiveSection);
  }, [pathname]);

  const handleNavigation = (key: string) => {
    setOpen(false);
    setActiveSection(key);
  };
  const navigationLink = ({ key, label, href }: (typeof links)[number]) => href === "/" || href === "/courses"
    ? <a key={href} className={activeSection === key ? "active" : ""} href={href} aria-current={activeSection === key ? "page" : undefined} onClick={() => handleNavigation(key)}>{label}</a>
    : <Link key={href} className={activeSection === key ? "active" : ""} href={href} aria-current={activeSection === key ? "location" : undefined} scroll onClick={() => handleNavigation(key)}>{label}</Link>;
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Navegación principal">
          {links.map(navigationLink)}
        </nav>
        <div className="header-actions">
          <Link className="login-button" href="/auth?next=%2Flearn"><span>Aula Virtual</span></Link>
        </div>
        <button className="menu-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Cerrar menú" : "Abrir menú"}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Navegación móvil">
          {links.map(navigationLink)}
          <Link className="mobile-aula-cta" href="/auth?next=%2Flearn" onClick={() => setOpen(false)}>Aula Virtual</Link>
        </nav>
      )}
    </header>
  );
}
