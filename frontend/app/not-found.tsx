import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">Página no encontrada</h1>
      <p className="text-sm text-muted-foreground">
        La página que buscás no existe.
      </p>
      <Link
        href="/turnos"
        className="rounded-md border bg-secondary px-3 py-1.5 text-sm"
      >
        Ir a Turnos
      </Link>
    </main>
  );
}
