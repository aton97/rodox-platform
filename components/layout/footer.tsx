import { Logo } from "@/components/ui/logo";
import styles from "@/components/landing/public.module.css";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

export function Footer() {
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_BUSINESS_NUMBER ?? "").replace(/\D/g, "");
  const whatsappMessage = encodeURIComponent("Hola, deseo recibir información sobre los cursos de RODOx.");
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}` : `https://wa.me/?text=${whatsappMessage}`;
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerInner}`}>
        <div><Logo /><span>Cursos de tecnología en vivo</span></div>
        <nav aria-label="Enlaces del pie"><Link href="/">Inicio</Link><Link href="/courses">Cursos</Link><Link href="/#como-funciona">Cómo funciona</Link><Link href="/#preguntas">Preguntas</Link></nav>
        <nav className="footer-socials" aria-label="Redes sociales"><a href={process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://www.facebook.com/"} target="_blank" rel="noreferrer" aria-label="Facebook"><b>f</b></a><a href={process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/"} target="_blank" rel="noreferrer" aria-label="Instagram"><b>◎</b></a><a href={process.env.NEXT_PUBLIC_LINKEDIN_URL || "https://www.linkedin.com/"} target="_blank" rel="noreferrer" aria-label="LinkedIn"><b>in</b></a><a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle/></a></nav>
      </div>
    </footer>
  );
}
