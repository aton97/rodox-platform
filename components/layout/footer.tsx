import { Logo } from "@/components/ui/logo";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

export function Footer() {
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
  const whatsappMessage = encodeURIComponent("Hola, deseo recibir información sobre los cursos de RODOx.");
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}` : `https://wa.me/?text=${whatsappMessage}`;
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div><Logo /><p>Aprende. Construye. Enseña.</p></div>
        <nav aria-label="Enlaces del pie"><Link href="/">Inicio</Link><Link href="/courses">Cursos</Link><Link href="/#quienes-somos">Quiénes somos</Link><Link href="/#experiencia">Experiencia RODOx</Link></nav>
        <nav className="footer-socials" aria-label="Redes sociales"><a href={process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://www.facebook.com/"} target="_blank" rel="noreferrer" aria-label="Facebook"><b>f</b></a><a href={process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/"} target="_blank" rel="noreferrer" aria-label="Instagram"><b>◎</b></a><a href={process.env.NEXT_PUBLIC_LINKEDIN_URL || "https://www.linkedin.com/"} target="_blank" rel="noreferrer" aria-label="LinkedIn"><b>in</b></a><a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle/></a></nav>
      </div>
      <div className="container footer-bottom"><span>© 2026 RODOx.</span><span>Hecho para quienes nunca dejan de aprender.</span></div>
    </footer>
  );
}
