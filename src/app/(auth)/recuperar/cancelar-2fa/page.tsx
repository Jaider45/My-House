import { Suspense } from "react";
import { Tarjeta } from "@/components/ui";
import { FormularioCancelar } from "./formulario";

export const metadata = { title: "Cancelar la recuperación" };

export default function CancelarRecuperacion() {
  return (
    <Tarjeta titulo="¿No fuiste tú?">
      <Suspense>
        <FormularioCancelar />
      </Suspense>
    </Tarjeta>
  );
}
