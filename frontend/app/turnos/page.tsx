import { Suspense } from "react";
import { TurnosView } from "./turnos-view";

export default function TurnosPage() {
  return (
    <Suspense fallback={<TurnosLoading />}>
      <TurnosView />
    </Suspense>
  );
}

function TurnosLoading() {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Cargando...
    </div>
  );
}
