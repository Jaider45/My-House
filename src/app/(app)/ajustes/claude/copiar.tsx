"use client";

import { useState } from "react";
import { Boton } from "@/components/ui";

export function CopiarDireccion({ direccion }: { direccion: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={direccion}
        aria-label="Dirección del conector"
        className="min-w-0 flex-1 rounded-xl border border-control bg-mosaico px-3 font-mono text-sm"
        onFocus={(e) => e.target.select()}
      />
      <Boton
        type="button"
        variante="secundario"
        onClick={async () => {
          await navigator.clipboard.writeText(direccion).catch(() => {});
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        }}
      >
        {copiado ? "Copiada" : "Copiar"}
      </Boton>
    </div>
  );
}
