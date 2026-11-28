"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Aviso, clasesBoton } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { cancelarRecuperacion2fa } from "./acciones";

/** Botón (no un GET): así los antivirus del correo que abren los enlaces no cancelan nada por su cuenta. */
export function FormularioCancelar() {
  const token = useSearchParams().get("t") ?? "";
  const [estado, accion] = useActionState(cancelarRecuperacion2fa, null);

  if (estado?.ok) {
    return (
      <div className="space-y-4">
        <Aviso tipo="ok">Cancelamos la recuperación: tu verificación en dos pasos sigue activa.</Aviso>
        <p className="text-sm text-cuerpo">
          Si no la pediste tú, alguien conoce tu contraseña y entró a tu correo. Cambia las dos ahora y marca «Cerrar sesión
          en mis otros dispositivos».
        </p>
        <Link href="/recuperar" className={clasesBoton("primario", "flex h-11 w-full items-center justify-center")}>
          Cambiar mi contraseña
        </Link>
      </div>
    );
  }

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="t" value={token} />
      <p className="text-sm text-cuerpo">
        Alguien pidió quitar la verificación en dos pasos de tu cuenta porque dice no tener la app autenticadora. Si no
        fuiste tú, cancélalo.
      </p>
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      <BotonEnviar variante="peligro" className="h-11 w-full" pendiente="Cancelando…">
        No fui yo: cancelar la recuperación
      </BotonEnviar>
    </form>
  );
}
