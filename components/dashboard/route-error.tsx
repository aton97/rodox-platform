"use client";

import { CircleAlert, RotateCcw } from "lucide-react";
import { useEffect } from "react";

export function RouteError({ error, retry, space }: { error: Error & { digest?: string }; retry: () => void; space: string }) {
  useEffect(() => {
    console.error(`[${space}]`, error);
  }, [error, space]);

  return (
    <main className="route-state" role="alert">
      <section>
        <CircleAlert aria-hidden="true" />
        <span>{space}</span>
        <h1>No pudimos cargar esta sección</h1>
        <p>Tu información permanece segura. Intenta nuevamente para recuperar la vista.</p>
        <button className="button" type="button" onClick={retry}>
          <RotateCcw aria-hidden="true" /> Volver a intentar
        </button>
        {error.digest ? <small>Código de referencia: {error.digest}</small> : null}
      </section>
    </main>
  );
}
