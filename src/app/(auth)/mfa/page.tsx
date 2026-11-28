import { Suspense } from "react";
import { Tarjeta } from "@/components/ui";
import { crearClienteServidor } from "@/lib/supabase/server";
import { formatearMomento } from "@/lib/correo/dispositivo";
import { VerificarMfa, type Recuperacion } from "./verificar";

export const metadata = { title: "Verificación en dos pasos" };

export default function Mfa() {
  return (
    <Tarjeta titulo="Verificación en dos pasos">
      <Suspense>
        <Contenido />
      </Suspense>
    </Tarjeta>
  );
}

/** ¿Hay una recuperación por correo en curso? (decisión 50). La sesión es AAL1: la persona ya puso su contraseña. */
async function Contenido() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("mi_recuperacion_2fa");
  const r = data as { estado: "codigo" | "esperando" | null; listo_desde: string | null; listo_ya: boolean; tiene_clave: boolean } | null;
  const recuperacion: Recuperacion | null =
    r?.estado === "esperando" && r.listo_desde
      ? { estado: "esperando", listo: formatearMomento(new Date(r.listo_desde)), listoYa: r.listo_ya }
      : r?.estado === "codigo"
        ? { estado: "codigo" }
        : null;
  return <VerificarMfa recuperacion={recuperacion} tieneClave={r?.tiene_clave ?? true} />;
}
