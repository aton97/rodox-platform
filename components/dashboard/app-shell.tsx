"use client";

import { BadgeCheck, BookOpen, CalendarDays, CircleHelp, ClipboardCheck, GraduationCap, Inbox, Layers3, LogOut, Menu, Settings, UserCheck, Users, Video, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/logo";

type Space = "learn" | "studio" | "admin";
type NavItem = { href: string; label: string; icon: typeof BookOpen; exact?: boolean; courseRoom?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const studentModulePaths = ["/learn/calendar", "/learn/activities", "/learn/certificates", "/learn/help"];

function isNavItemActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  if (item.courseRoom) {
    return pathname === item.href || (pathname.startsWith("/learn/") && !studentModulePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`)));
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const navigation: Record<Space, NavGroup[]> = {
  learn: [
    { label: "Aula virtual", items: [
      { href: "/learn/courses", label: "Mis cursos", icon: BookOpen, courseRoom: true },
      { href: "/learn/calendar", label: "Calendario", icon: CalendarDays },
      { href: "/learn/activities", label: "Actividades", icon: ClipboardCheck },
      { href: "/learn/certificates", label: "Certificados", icon: BadgeCheck },
    ] },
    { label: "Soporte", items: [{ href: "/learn/help", label: "Ayuda", icon: CircleHelp }] },
  ],
  studio: [
    { label: "Campus docente", items: [
      { href: "/instructor/courses", label: "Cursos asignados", icon: BookOpen },
      { href: "/instructor/calendar", label: "Calendario", icon: CalendarDays },
      { href: "/instructor/activities", label: "Actividades", icon: ClipboardCheck },
      { href: "/instructor/attendance", label: "Asistencia", icon: UserCheck },
    ] },
    { label: "Soporte", items: [{ href: "/instructor/help", label: "Ayuda", icon: CircleHelp }] },
  ],
  admin: [
    { label: "Administración", items: [
      { href: "/admin/courses", label: "Cursos", icon: BookOpen },
      { href: "/admin/groups", label: "Grupos", icon: Layers3 },
      { href: "/admin/classes", label: "Clases", icon: Video },
      { href: "/admin/users", label: "Usuarios", icon: Users },
      { href: "/admin/enrollments", label: "Matrículas", icon: GraduationCap },
      { href: "/admin/leads", label: "Interesados", icon: Inbox },
      { href: "/admin/activities", label: "Actividades", icon: ClipboardCheck },
      { href: "/admin/attendance", label: "Asistencia", icon: UserCheck },
      { href: "/admin/certificates", label: "Certificados", icon: BadgeCheck },
    ] },
    { label: "Sistema", items: [{ href: "/admin/settings", label: "Configuración", icon: Settings }] },
  ],
};

const spaceNames: Record<Space, string> = { learn: "Aula virtual", studio: "Panel docente", admin: "Administración" };

export function AppShell({ space, userEmail, children }: { space: Space; userEmail?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const accountName = userEmail ? userEmail.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Usuario RODOx";
  const accountRole = space === "learn" ? "Estudiante" : space === "studio" ? "Docente" : "Administrador";
  const accountInitials = accountName.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return <div className={`app-frame app-frame--${space}`}>
    <a className="skip-link" href="#app-main-content">Saltar al contenido principal</a>
    <header className="app-topbar">
      <div className="app-topbar__brand"><Logo/><span aria-hidden="true"/><strong>{spaceNames[space]}</strong></div>
      <div className="app-topbar__actions">
        {userEmail ? <div className="app-profile"><span>{accountInitials}</span><div><strong>{accountName}</strong><small>{accountRole}</small></div></div> : null}
        <form action="/auth/signout" method="post"><button type="submit" className="app-signout"><LogOut/>Cerrar sesión</button></form>
        <button className="app-menu-button" type="button" aria-label={menuOpen ? "Cerrar navegación" : "Abrir navegación"} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X/> : <Menu/>}</button>
      </div>
    </header>
    <div className="app-layout">
      <aside className={menuOpen ? "app-sidebar is-open" : "app-sidebar"}>
        <div className="app-sidebar__brand"><Logo/><span>{spaceNames[space]}</span></div>
        <nav aria-label={`Navegación de ${spaceNames[space]}`}>
          {navigation[space].map((group) => <div className="app-nav-group" key={group.label}><span>{group.label}</span>{group.items.map((item) => { const active = isNavItemActive(pathname, item); const Icon = item.icon; return <Link key={item.href} href={item.href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined} onClick={() => setMenuOpen(false)}><Icon/>{item.label}</Link>; })}</div>)}
        </nav>
        <div className="app-sidebar__account">{userEmail ? <div className="app-sidebar-profile"><span>{accountInitials}</span><div><strong>{accountName}</strong><small>{accountRole}</small></div></div> : null}<form action="/auth/signout" method="post"><button type="submit"><LogOut/>Cerrar sesión</button></form></div>
      </aside>
      <div id="app-main-content" className="app-content" tabIndex={-1}>{children}</div>
    </div>
  </div>;
}

export function PageHeading({ section, title, description, action }: { section: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><span className="eyebrow">{section}</span><h1>{title}</h1><p>{description}</p></div>{action ? <div className="page-heading__action">{action}</div> : null}</div>;
}
