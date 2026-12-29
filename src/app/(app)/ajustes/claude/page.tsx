import { Tarjeta, Titulo } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { FormularioAccion } from "@/components/ui/formulario-accion";
import { obtenerContexto } from "@/lib/sesion";
import { formatearMomento } from "@/lib/consola/formato";
import { PestanasConfiguracion } from "../pestanas";
import { desconectarClaude } from "./acciones";
import { CopiarDireccion } from "./copiar";

export const metadata = { title: "Conectar con Claude" };

const PASOS = [
  "En Claude (claude.ai o la app de escritorio) abre Configuración → Conectores.",
  "Toca «Agregar conector personalizado», ponle de nombre My House y pega la dirección de arriba.",
  "Toca «Conectar»: se abre My House. Entra con tu cuenta y toca «Permitir».",
  "Listo. En un chat nuevo pídele, por ejemplo: «Revisa mis categorías de My House y propón cómo ordenarlas».",
];

const EJEMPLOS = [
  "Ármame las categorías para una familia con dos hijos en el colegio.",
  "Crea reglas para que Éxito, D1 y Ara vayan a Mercado.",
  "Programa el arriendo de $ 1.800.000 el 5 de cada mes desde la cuenta Bancolombia.",
  "Recuérdame el SOAT el 14 de marzo, una semana antes.",
  "Pon $ 900.000 de presupuesto para Mercado y $ 300.000 para Salidas.",
];

/** Ajustes → Conectar con Claude (decisión 61): dirección del conector, pasos, conexiones y lo que cambió Claude. */
export default async function ConectarClaude() {
  const ctx = await obtenerContexto();
  const direccion = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/api/mcp`;
  const [permisos, { data: cambios }] = await Promise.all([
    ctx.supabase.auth.oauth.listGrants().catch(() => ({ data: null, error: null })),
    ctx.supabase.from("conector_registro").select("id, herramienta, resumen, created_at").order("created_at", { ascending: false }).limit(15),
  ]);
  const conexiones = permisos.data ?? [];

  return (
    <>
      <Titulo subtitulo="Organiza tus categorías, reglas, recordatorios, pagos fijos y presupuesto conversando con Claude">Conectar con Claude</Titulo>
      <PestanasConfiguracion actual="/ajustes/claude" />

      <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-2">
        <Tarjeta titulo="Cómo conectarlo" subtitulo="Gratis en todos los planes. Necesitas una cuenta de Claude que permita conectores.">
          <div className="flex flex-col gap-4 text-[15px]">
            <CopiarDireccion direccion={direccion} />
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              {PASOS.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            <p className="text-sm text-cuerpo">
              Claude solo ve y cambia la configuración del hogar, nunca tus movimientos ni saldos. Antes de cambios grandes o de borrar algo te muestra lo
              que va a hacer y espera tu sí. {ctx.puedeEditar ? "" : "Con tu rol de solo lectura podrá ver, pero no cambiar nada."}
            </p>
          </div>
        </Tarjeta>

        <div className="flex flex-col gap-4 md:gap-5">
          <Tarjeta titulo="Ideas para pedirle">
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] text-cuerpo">
              {EJEMPLOS.map((e) => (
                <li key={e}>«{e}»</li>
              ))}
            </ul>
          </Tarjeta>

          <Tarjeta titulo="Conexiones activas" subtitulo="Las apps que autorizaste con tu cuenta">
            {conexiones.length ? (
              <ul className="flex flex-col divide-y divide-divisor">
                {conexiones.map((g) => (
                  <li key={g.client.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <b className="block truncate">{g.client.name || "Claude"}</b>
                      <span className="text-[13px] text-cuerpo">Desde {formatearMomento(g.granted_at)}</span>
                    </span>
                    <FormularioAccion accion={desconectarClaude} className="flex shrink-0 items-center gap-2">
                      <input type="hidden" name="cliente" value={g.client.id} />
                      <BotonEnviar variante="secundario" pendiente="Desconectando…">
                        Desconectar
                      </BotonEnviar>
                    </FormularioAccion>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] text-cuerpo">Todavía no has conectado Claude.</p>
            )}
          </Tarjeta>

          <Tarjeta titulo="Lo que cambió Claude" subtitulo="Los últimos cambios hechos desde Claude en este hogar">
            {cambios?.length ? (
              <ul className="flex flex-col divide-y divide-divisor text-[15px]">
                {cambios.map((c) => (
                  <li key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                    <span className="block">{c.resumen}</span>
                    <span className="text-[13px] text-cuerpo">{formatearMomento(c.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] text-cuerpo">Aún no hay cambios hechos desde Claude.</p>
            )}
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
