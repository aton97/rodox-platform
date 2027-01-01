"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "@/components/landing/public.module.css";
import { Logo } from "@/components/ui/logo";

const links = [
  { key: "inicio", label: "Inicio", href: "/" },
  { key: "cursos", label: "Cursos", href: "/courses" },
  { key: "como-funciona", label: "Cómo funciona", href: "/#como-funciona" },
  { key: "preguntas", label: "Preguntas", href: "/#preguntas" },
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
      setActiveSection(hash === "como-funciona" || hash === "preguntas" ? hash : "inicio");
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
    ? <a key={href} href={href} aria-current={activeSection === key ? "page" : undefined} onClick={() => handleNavigation(key)}>{label}</a>
    : <Link key={href} href={href} aria-current={activeSection === key ? "location" : undefined} scroll onClick={() => handleNavigation(key)}>{label}</Link>;
  return (
    <header className={styles.header}>
      <div className={`${styles.wrap} ${styles.headerInner}`}>
        <Logo />
        <nav id="navegacion" className={`${styles.nav} ${open ? styles.navOpen : ""}`} aria-label="Navegación principal">
          {links.map(navigationLink)}
          <Link className={styles.aula} href="/auth?next=%2Flearn" onClick={() => setOpen(false)}>Aula virtual</Link>
        </nav>
        <button className={styles.menuButton} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="navegacion" aria-label={open ? "Cerrar menú" : "Abrir menú"}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
