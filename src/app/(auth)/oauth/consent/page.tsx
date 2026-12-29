import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Aviso, Tarjeta } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { crearClienteServidor } from "@/lib/supabase/server";
import { responderAutorizacion } from "./acciones";

export const metadata = { title: "Conectar con Claude" };

/**
 * Pantalla de autorización del conector (`authorization_url_path` del servidor OAuth de Supabase). El proxy ya exigió
 * sesión (y 2FA si la tiene): quien llega aquí entró a My House con su cuenta.
 */
export default function Consentimiento({ searchParams }: PageProps<"/oauth/consent">) {
  return (
    <Tarjeta titulo="Conectar con Claude">
      <Suspense>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </Tarjeta>
  );
}

const PUEDE = [
  "Ver tus categorías, reglas por comercio, recordatorios, pagos fijos, cuentas y presupuesto.",
  "Crear y cambiar esa configuración cuando tú se lo pidas.",
  "Antes de cambios grandes o de borrar algo, te mostrará lo que va a hacer para que lo apruebes.",
];
const NO_PUEDE = ["Ver ni registrar tus movimientos o saldos.", "Entrar a la configuración de tu cuenta, tu plan o tus pagos."];

async function Contenido({ searchParams }: Pick<PageProps<"/oauth/consent">, "searchParams">) {
  const p = await searchParams;
  const id = typeof p.authorization_id === "string" ? p.authorization_id : "";
  if (!id) return <Aviso>Falta la solicitud de Claude. Vuelve a Claude y conecta My House otra vez.</Aviso>;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id);
  if (error || !data) return <Aviso>Esta solicitud venció o ya se usó. Vuelve a Claude y conecta My House otra vez.</Aviso>;
  // Ya la había aprobado antes: Supabase devuelve directo la dirección de regreso.
  if (!("authorization_id" in data)) redirect(data.redirect_url);

  return (
    <div className="flex flex-col gap-5 text-[15px]">
      {p.error && <Aviso>No pude responder la solicitud. Inténtalo de nuevo.</Aviso>}
      <p>
        <b>{data.client.name || "Claude"}</b> quiere conectarse a My House con tu cuenta <b>{data.user.email}</b>.
      </p>
      <div>
        <p className="mb-2 font-semibold">Podrá:</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-cuerpo">
          {PUEDE.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 font-semibold">No podrá:</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-cuerpo">
          {NO_PUEDE.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-cuerpo">Puedes desconectarlo cuando quieras en Hogar y ajustes → Conectar con Claude.</p>
      {/* Un formulario por botón: el valor del botón que envía no siempre viaja (se deshabilita al enviar). */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <form action={responderAutorizacion} className="contents">
          <input type="hidden" name="authorization_id" value={data.authorization_id} />
          <input type="hidden" name="decision" value="negar" />
          <BotonEnviar variante="secundario" pendiente="Un momento…">
            No permitir
          </BotonEnviar>
        </form>
        <form action={responderAutorizacion} className="contents">
          <input type="hidden" name="authorization_id" value={data.authorization_id} />
          <input type="hidden" name="decision" value="aprobar" />
          <BotonEnviar pendiente="Conectando…">Permitir</BotonEnviar>
        </form>
      </div>
    </div>
  );
}
