import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3000"),
  title: "RODOx | Aprende. Construye. Enseña.",
  description:
    "RODOx es una comunidad de aprendizaje tecnológico donde estudiantes avanzados, egresados y jóvenes profesionales comparten conocimientos mediante experiencias prácticas.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "RODOx | Aprende. Construye. Enseña.",
    description: "Aprendizaje tecnológico práctico, cercano y en comunidad.",
    type: "website",
    locale: "es_PE",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Algunas extensiones del navegador agregan atributos a <html> antes de que cargue React.
  return (
    <html lang="es" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
