"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Aviso, claseControl, clasesBoton } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { desvincularWhatsapp, guardarRecordatorioWhatsapp, pedirCodigoWhatsapp } from "./acciones-whatsapp";

/** Estado de WhatsApp de la persona (null = el canal no está configurado en esta instalación). */
export type DatosWhatsapp = {
  /** Número de My House en WhatsApp, solo dígitos («573001234567»). */
  numero: string;
  /** Número vinculado (verificado) de la persona, o null. */
  vinculado: string | null;
  recordatorioHora: number | null;
  puedeUsar: boolean;
} | null;

const HORAS = [18, 19, 20, 21, 22, 7, 8, 12, 13];
const etiquetaHora = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "a. m." : "p. m."}`;
const enlace = (numero: string, texto?: string) => `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

function Ejemplo() {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-[#e9f3ee] p-4">
      <span className="self-end rounded-xl rounded-br-[4px] bg-[#d9fdd3] px-3 py-2 text-[15px]">almuerzo 32 mil nequi</span>
      <span className="max-w-[85%] self-start rounded-xl rounded-bl-[4px] bg-white px-3 py-2 text-[15px]">
        <b>My House</b>
        <br />
        Restaurante: $ 32.000 registrado.
        <br />
        Te quedan $ 180.000 en Restaurantes y salidas este mes.
      </span>
    </div>
  );
}

/** «Por WhatsApp»: vincular el número con un código, abrir el chat y el recordatorio diario (decisión 56). */
export function PorWhatsApp({ datos }: { datos: DatosWhatsapp }) {
  const router = useRouter();
  const [codigo, setCodigo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pidiendo, iniciar] = useTransition();
  const [estadoHora, accionHora] = useActionState(guardarRecordatorioWhatsapp, null);
  const [estadoBaja, accionBaja] = useActionState(desvincularWhatsapp, null);

  if (!datos)
    return (
      <div className="flex flex-col gap-3 pb-5">
        <Ejemplo />
        <Aviso tipo="info">Muy pronto: estamos conectando My House con WhatsApp. Mientras tanto, usa «Escribirlo» o «Foto o PDF».</Aviso>
      </div>
    );
  if (!datos.puedeUsar)
    return (
      <div className="pb-5">
        <Aviso tipo="info">Registrar por WhatsApp es para quienes editan el hogar. Con tu rol, usa «Escribirlo».</Aviso>
      </div>
    );

  if (!datos.vinculado)
    return (
      <div className="flex flex-col gap-3 pb-5">
        <Ejemplo />
        <p className="text-[15px] leading-[23px] text-cuerpo">
          Escribe el gasto como se lo dirías a alguien, o mándale la foto de la factura, y queda registrado. Primero vincula tu número: te damos
          un código y lo mandas desde tu WhatsApp.
        </p>
        {!codigo ? (
          <button
            type="button"
            disabled={pidiendo}
            onClick={() =>
              iniciar(async () => {
                const r = await pedirCodigoWhatsapp();
                if ("error" in r) return setError(r.error);
                setCodigo(r.codigo);
                setError(null);
              })
            }
            className={clasesBoton("primario", "self-start")}
          >
            {pidiendo ? "Generando…" : "Vincular mi WhatsApp"}
          </button>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl border border-control bg-elevada p-4">
            <span className="text-sm text-cuerpo">Tu código (vence en 15 minutos):</span>
            <b className="text-3xl tracking-[0.2em]">{codigo}</b>
            <a href={enlace(datos.numero, `vincular ${codigo}`)} target="_blank" rel="noopener" className={clasesBoton("primario", "self-start")}>
              Abrir WhatsApp y enviarlo
            </a>
            <span className="text-[13px] text-tenue">
              Se abre el chat con «vincular {codigo}» ya escrito: solo toca enviar. Después vuelve aquí.
            </span>
            <button type="button" onClick={() => router.refresh()} className={clasesBoton("secundario", "self-start")}>
              Ya lo envié
            </button>
          </div>
        )}
        {error && <Aviso>{error}</Aviso>}
      </div>
    );

  return (
    <div className="flex flex-col gap-4 pb-5">
      <Aviso tipo="ok">
        Tu WhatsApp <b>{datos.vinculado}</b> está vinculado. Escribe tus gastos o manda fotos de facturas al chat de My House.
      </Aviso>
      <a href={enlace(datos.numero)} target="_blank" rel="noopener" className={clasesBoton("primario", "self-start")}>
        Abrir el chat de My House
      </a>
      <form action={accionHora} className="flex flex-col gap-2">
        <label htmlFor="hora-recordatorio" className="text-[13px] font-semibold text-cuerpo">
          Recordatorio diario si ese día no registraste nada
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <select id="hora-recordatorio" name="hora" defaultValue={datos.recordatorioHora ?? ""} className={`${claseControl} w-auto`}>
            <option value="">Sin recordatorio</option>
            {[...new Set([...(datos.recordatorioHora !== null ? [datos.recordatorioHora] : []), ...HORAS])].map((h) => (
              <option key={h} value={h}>
                {etiquetaHora(h)}
              </option>
            ))}
          </select>
          <BotonEnviar variante="secundario">Guardar</BotonEnviar>
        </div>
        {estadoHora?.error && <Aviso>{estadoHora.error}</Aviso>}
        {estadoHora?.ok && <Aviso tipo="ok">{estadoHora.ok}</Aviso>}
      </form>
      <form action={accionBaja}>
        <button type="submit" className="text-sm font-semibold text-cuerpo underline-offset-4 hover:underline">
          Desvincular este número
        </button>
        {estadoBaja?.error && <Aviso>{estadoBaja.error}</Aviso>}
      </form>
    </div>
  );
}
