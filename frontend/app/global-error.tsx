"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-2xl font-semibold">Algo salió mal</h1>
          <p className="max-w-md text-sm text-muted-foreground">
            {error.message || "Ocurrió un error inesperado."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              Reintentar
            </button>
            <Link
              href="/turnos"
              className="rounded-md border px-3 py-1.5 text-sm"
            >
              Ir a Turnos
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
