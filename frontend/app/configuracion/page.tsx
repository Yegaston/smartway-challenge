import { Suspense } from "react";
import { ConfiguracionView } from "./configuracion-view";

export default function ConfiguracionPage() {
  return (
    <Suspense fallback={<ConfiguracionLoading />}>
      <ConfiguracionView />
    </Suspense>
  );
}

function ConfiguracionLoading() {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
      Cargando...
    </div>
  );
}
