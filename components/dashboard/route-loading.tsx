import { LoaderCircle } from "lucide-react";

export function RouteLoading({ space }: { space: "Administración" | "Campus docente" | "Aula virtual" }) {
  return (
    <main className="route-state" aria-busy="true" aria-live="polite">
      <section>
        <LoaderCircle className="spin" aria-hidden="true" />
        <span>{space}</span>
        <h1>Preparando tu espacio</h1>
        <p>Estamos organizando la información más reciente.</p>
      </section>
    </main>
  );
}
