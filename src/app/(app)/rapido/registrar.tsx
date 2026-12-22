"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Aviso, clasesBoton, cx } from "@/components/ui";
import { Icono, type NombreIcono } from "@/components/marca";
import { MarcoVentana } from "@/components/ui/ventana";
import { BotonGuia } from "@/components/guia/boton-guia";
import { adjuntarComprobantes } from "../comprobantes/chat";
import { enviarAlAsistente } from "../comprobantes/acciones";
import { RegistroRapido, type Sugerencia } from "./registro-rapido";
import { PorWhatsApp, type DatosWhatsapp } from "./por-whatsapp";
import type { Categoria } from "@/lib/categorias";
import type { CuentaOpcion } from "@/lib/catalogos";
import type { OpcionDeuda } from "@/components/ui/campo-deuda";

export type DatosEscribir = { cuentas: CuentaOpcion[]; categorias: Categoria[]; deudas?: OpcionDeuda[]; frecuentes: string[]; sugerencias: Sugerencia[]; hoy: string; soloGasto?: boolean; trm?: number | null };

export type Modo = "escribir" | "foto" | "whatsapp";

/** Caché donde `public/sw.js` deja lo compartido a My House. */
const CACHE_COMPARTIDO = "my-house-compartido";

const MODOS: { id: Modo; texto: string; icono: NombreIcono }[] = [
  { id: "escribir", texto: "Escribirlo", icono: "egresos" },
  { id: "foto", texto: "Foto o PDF", icono: "documentos" },
  { id: "whatsapp", texto: "Por WhatsApp", icono: "conectividad" },
];

/**
 * Registrar movimiento (diseño «Registrar»): ventana con tres formas de registrar. Abierta sobre la pantalla en la
 * que estabas (ruta interceptada) se cierra volviendo atrás; abierta directo (enlace, recarga) vuelve a Inicio.
 */
export function VentanaRegistrar({
  datos,
  sinCuentas,
  iaLista,
  sobrePantalla,
  whatsapp = null,
}: {
  /** Datos de «Escribirlo»; null = rol de solo lectura. */
  datos: DatosEscribir | null;
  sinCuentas?: boolean;
  iaLista: boolean;
  /** Se abrió encima de otra pantalla (ruta interceptada). */
  sobrePantalla: boolean;
  /** Registrar por WhatsApp (null = el canal no está configurado). */
  whatsapp?: DatosWhatsapp;
}) {
  const router = useRouter();
  const inicial = useSearchParams().get("modo");
  const [modo, setModo] = useState<Modo>(inicial === "foto" || inicial === "whatsapp" ? inicial : "escribir");
  const cerrar = useCallback(() => (sobrePantalla ? router.back() : router.push("/")), [router, sobrePantalla]);
  // Abierta encima de otra pantalla: la ranura paralela conserva lo último al navegar, así que se cierra sola en
  // cuanto la URL deja de ser /rapido (antes lo hacía una ruta comodín que Next 16 rechaza por chocar con las demás).
  const ruta = usePathname();
  if (sobrePantalla && ruta !== "/rapido") return null;

  return (
    <MarcoVentana
      titulo="Registrar movimiento"
      alCerrar={cerrar}
      guia="registrar"
      accionesTitulo={<BotonGuia id="gasto" className="h-10" />}
    >
      <div role="tablist" aria-label="Cómo registrar" className="mb-4 grid grid-cols-3 gap-2">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={modo === m.id}
            data-guia={`modo-${m.id}`}
            onClick={() => setModo(m.id)}
            className={cx(
              "flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 text-sm font-semibold",
              modo === m.id ? "border-2 border-monte bg-seleccion" : "border border-control bg-elevada hover:bg-mosaico",
            )}
          >
            <Icono nombre={m.icono} tamano={24} />
            {m.texto}
          </button>
        ))}
      </div>
      {modo === "escribir" &&
        (!datos ? (
          <div className="pb-5">
            <Aviso>Tu rol es de solo lectura.</Aviso>
          </div>
        ) : sinCuentas ? (
          <div className="space-y-3 pb-5">
            <Aviso tipo="info">Para registrar, primero crea una cuenta (banco, efectivo o tarjeta).</Aviso>
            <Link href="/cuentas?nuevo=1" className={clasesBoton("primario", "w-full")}>
              Crear cuenta
            </Link>
          </div>
        ) : (
          <RegistroRapido {...datos} alGuardar={cerrar} />
        ))}
      {modo === "foto" && <SubirComprobantes habilitado={iaLista} />}
      {modo === "whatsapp" && <PorWhatsApp datos={whatsapp} />}
    </MarcoVentana>
  );
}

/** «Foto o PDF»: sube al asistente de comprobantes (los lee, los registra y pregunta lo que no sepa). */
function SubirComprobantes({ habilitado }: { habilitado: boolean }) {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const adjuntar = useRef<HTMLInputElement>(null);
  const camara = useRef<HTMLInputElement>(null);
  const [estado, accion, enviando] = useActionState(async (previo: Awaited<ReturnType<typeof enviarAlAsistente>>, datos: FormData) => {
    const fallo = await adjuntarComprobantes(archivos, datos);
    if (fallo) return { error: fallo };
    const r = await enviarAlAsistente(previo, datos);
    if (!r?.error) setArchivos([]);
    return r;
  }, null);
  const agregar = (lista: FileList | null) => setArchivos((a) => [...a, ...Array.from(lista ?? [])].slice(0, 5));
  // «Compartir a My House» (share_target): el service worker dejó los archivos en una caché; se toman y se borran.
  const compartido = useSearchParams().get("compartido") === "1";
  useEffect(() => {
    if (!compartido || !habilitado || typeof caches === "undefined") return;
    let vigente = true;
    (async () => {
      const cache = await caches.open(CACHE_COMPARTIDO);
      const claves = await cache.keys();
      const recibidos = await Promise.all(
        claves.map(async (k) => {
          const r = await cache.match(k);
          if (!r) return null;
          const nombre = decodeURIComponent(r.headers.get("x-nombre") ?? "compartido");
          return new File([await r.blob()], nombre, { type: r.headers.get("content-type") ?? "" });
        }),
      );
      await caches.delete(CACHE_COMPARTIDO);
      const listos = recibidos.filter((f): f is File => f !== null);
      if (vigente && listos.length) setArchivos((a) => [...a, ...listos].slice(0, 5));
    })().catch(() => {});
    return () => {
      vigente = false;
    };
  }, [compartido, habilitado]);

  if (!habilitado)
    return (
      <div className="pb-5">
        <Aviso tipo="info">El asistente de comprobantes no está configurado en este hogar. Puedes escribir el gasto en «Escribirlo».</Aviso>
      </div>
    );
  return (
    <form action={accion} className="flex flex-col gap-3 pb-5">
      <input ref={adjuntar} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => (agregar(e.target.files), (e.target.value = ""))} />
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (agregar(e.target.files), (e.target.value = ""))} />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          agregar(e.dataTransfer.files);
        }}
        className={cx("flex flex-col items-center gap-2.5 rounded-2xl border-2 border-dashed bg-pagina px-5 py-7 text-center", arrastrando ? "border-teja" : "border-control")}
      >
        <Icono nombre="documentos" tamano={36} />
        <b className="text-[17px]">Toma una foto o suelta aquí la factura</b>
        <span className="text-sm text-cuerpo">
          Sirve foto, PDF o captura de Nequi o Daviplata. Leemos comercio, fecha y monto, y te preguntamos solo lo que no sepamos.
        </span>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={() => camara.current?.click()} className={clasesBoton("primario")}>
            Tomar foto
          </button>
          <button type="button" onClick={() => adjuntar.current?.click()} className={clasesBoton("secundario")}>
            Elegir archivo
          </button>
        </div>
      </div>
      {archivos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {archivos.map((a, i) => (
            <span key={`${a.name}-${i}`} className="inline-flex items-center gap-2 rounded-[10px] bg-seleccion py-1.5 pr-1 pl-2.5 text-[13px]">
              <span className="max-w-[180px] truncate">{a.name}</span>
              <button type="button" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} className="size-8 rounded-md hover:bg-mosaico">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {estado?.error && <Aviso>{estado.error}</Aviso>}
      {estado?.ok && (
        <Aviso tipo="ok">
          {estado.ok}{" "}
          <Link href="/comprobantes" className="font-semibold underline">
            Ver en el asistente
          </Link>
        </Aviso>
      )}
      <p className="text-[13px] text-tenue">Puedes subir hasta 5 a la vez. Quedan como soporte para la renta.</p>
      {archivos.length > 0 && (
        <button type="submit" disabled={enviando} className={clasesBoton("primario", "self-end")}>
          {enviando ? `Leyendo ${archivos.length > 1 ? `${archivos.length} comprobantes` : "el comprobante"}…` : `Enviar ${archivos.length > 1 ? `${archivos.length} comprobantes` : "comprobante"}`}
        </button>
      )}
    </form>
  );
}
