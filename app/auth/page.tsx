import { AuthForm } from "@/components/auth/auth-form";
import { Logo } from "@/components/ui/logo";
import { BarChart3, FolderOpen, Video } from "lucide-react";

type Props = { searchParams: Promise<{ next?: string }> };

export default async function AuthPage({ searchParams }: Props) {
  const requestedPath = (await searchParams).next;
  const nextPath = requestedPath?.startsWith("/") && !requestedPath.startsWith("//") ? requestedPath : "/learn/courses";
  const isAdmin = nextPath.startsWith("/admin");
  return <main className="auth-page"><section className="auth-intro"><div className="auth-intro__brand"><span>{isAdmin ? "ADMINISTRACIÓN" : "AULA VIRTUAL"}</span><Logo /></div><div className="auth-intro__content"><h1>{isAdmin ? "Acceso al panel" : "Continúa aprendiendo"}</h1><p>{isAdmin ? "Inicia sesión para gestionar la plataforma y revisar cursos." : "Entra a tus cursos, próximas clases y materiales."}</p>{!isAdmin ? <div className="auth-benefits"><article><Video/><div><strong>Clases en vivo</strong><span>Participa en clases interactivas con tu docente.</span></div></article><article><FolderOpen/><div><strong>Materiales organizados</strong><span>Encuentra guías y recursos de cada clase.</span></div></article><article><BarChart3/><div><strong>Grabaciones y avisos</strong><span>Revisa tus clases y novedades del curso.</span></div></article></div> : null}</div></section><AuthForm nextPath={nextPath} /></main>;
}
