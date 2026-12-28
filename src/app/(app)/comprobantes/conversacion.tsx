"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { CuadroIcono, cx } from "@/components/ui";
import { FormularioAccion } from "@/components/ui/formulario-accion";
import { Logo } from "@/components/marca";
import { formatearCOP } from "@/lib/dinero";
import { formatearFecha } from "@/lib/fechas";
import { iconoCategoria } from "@/lib/categorias/iconos";
import { deshacerComprobante, refrescarAsistente, reintentarComprobante } from "./acciones";
import { subirComprobantes } from "./chat";
import { ResolverRapido, type Catalogo } from "./formularios";
import { comercioVacio } from "@/lib/comprobantes/faltantes";
import type { EstadoRecibo, EventoAsistente, Mensaje, Recibo } from "./tipos";

const MAX_ARCHIVOS = 5;

type Paso = "subiendo" | "leyendo" | "revisando";
/** Un comprobante del mensaje que se está enviando: primero «leyendo», luego el recibo listo. */
type Pieza = { id?: string; nombre: string | null; vista?: string; pdf: boolean; paso: Paso; listo?: Recibo };
/** Un mensaje enviado desde esta pantalla, hasta que la conversación guardada lo trae. */
type Turno = {
  clave: string;
  texto: string;
  fuentes: File[];
  vistas: (string | undefined)[];
  mensaje?: string;
  piezas: Pieza[];
  respuesta?: Mensaje | null;
  error?: string;
  inicio: number;
  activo: boolean;
};

const hora = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
const dia = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" });
const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso));

const ESTADO: Record<EstadoRecibo, { texto: string; clase: string }> = {
  procesando: { texto: "Leyendo…", clase: "bg-pista text-cuerpo" },
  registrado: { texto: "Registrado", clase: "bg-ok-fondo text-ok-tinta" },
  soporte: { texto: "Adjuntado", clase: "bg-seleccion text-tinta" },
  por_revisar: { texto: "Falta un dato", clase: "bg-alerta-fondo text-alerta-tinta" },
  descartado: { texto: "Descartado", clase: "bg-pista text-cuerpo" },
  error: { texto: "No se pudo leer", clase: "bg-error-fondo text-error-tinta" },
};

const SUGERENCIAS: { icono: string; texto: string; accion: "camara" | "adjuntar" | string }[] = [
  { icono: "📸", texto: "Tomar foto de una factura", accion: "camara" },
  { icono: "📄", texto: "Subir un PDF o una captura", accion: "adjuntar" },
  { icono: "✍️", texto: "Almuerzo 25 mil con la Visa", accion: "Almuerzo 25 mil con la Visa" },
  { icono: "⛽", texto: "Gasolina 80 mil ayer", accion: "Gasolina 80 mil ayer" },
];

export function Asistente({
  mensajes,
  recibos,
  autores,
  nombre,
  habilitado,
  puedeEditar,
  catalogo,
  pie,
}: {
  /** La conversación guardada, de la más vieja a la más nueva. */
  mensajes: Mensaje[];
  recibos: Record<string, Recibo>;
  /** user_id → primer nombre, para saber quién escribió cada mensaje. */
  autores: Record<string, string>;
  nombre: string;
  habilitado: boolean;
  puedeEditar: boolean;
  catalogo: Catalogo;
  /** Aviso de configuración o con qué modelo se lee. */
  pie?: ReactNode;
}) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState("");
  const [archivos, setArchivos] = useState<{ archivo: File; vista?: string }[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [, refrescar] = useTransition();
  const controlador = useRef<AbortController | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const adjuntar = useRef<HTMLInputElement>(null);
  const camara = useRef<HTMLInputElement>(null);
  const enviando = turnos.some((t) => t.activo);

  // Lo que ya trae la conversación guardada deja de mostrarse como «en vivo».
  const guardados = useMemo(() => new Set(mensajes.map((m) => m.id)), [mensajes]);
  // Si se canceló a mitad de camino, la respuesta guardada (con lo que alcanzó a leer) reemplaza al turno en vivo.
  const respondidos = useMemo(() => new Set(mensajes.filter((m) => m.autor === "asistente").flatMap((m) => m.receipt_ids)), [mensajes]);
  const vivos = turnos.filter((t) => !((t.respuesta && guardados.has(t.respuesta.id)) || (!t.activo && t.piezas.some((p) => p.id && respondidos.has(p.id)))));
  const enVivo = new Set(vivos.flatMap((t) => [t.mensaje, t.respuesta?.id].filter(Boolean) as string[]));
  const historia = mensajes.filter((m) => !enVivo.has(m.id));

  // El reloj de «llevo 12 s» solo corre mientras algo se está leyendo.
  useEffect(() => {
    if (!enviando) return;
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [enviando]);

  // Siempre a lo último: al abrir, al enviar y con cada comprobante que llega.
  const primera = useRef(true);
  useLayoutEffect(() => {
    if (!historia.length && !vivos.length) return;
    fin.current?.scrollIntoView({ block: "end", behavior: primera.current ? "auto" : "smooth" });
    primera.current = false;
  }, [historia.length, vivos.length, turnos]);

  // El campo crece con el texto, hasta ~5 líneas.
  useLayoutEffect(() => {
    const t = campo.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${Math.min(t.scrollHeight, 140)}px`;
  }, [texto]);

  const agregar = (lista: FileList | File[] | null) => {
    const nuevos = Array.from(lista ?? []).map((archivo) => ({ archivo, vista: archivo.type.startsWith("image/") ? URL.createObjectURL(archivo) : undefined }));
    setArchivos((a) => [...a, ...nuevos].slice(0, MAX_ARCHIVOS));
  };

  const actualizar = (clave: string, cambio: (t: Turno) => Turno) => setTurnos((ts) => ts.map((t) => (t.clave === clave ? cambio(t) : t)));

  async function enviar(textoEnviado: string, fuentes: File[], vistas: (string | undefined)[]) {
    const clave = crypto.randomUUID?.() ?? String(Date.now());
    const piezas: Pieza[] = fuentes.length
      ? fuentes.map((f, i) => ({ nombre: f.name, vista: vistas[i], pdf: f.type === "application/pdf", paso: "subiendo" }))
      : [{ nombre: null, pdf: false, paso: "leyendo" }];
    setTurnos((ts) => [...ts, { clave, texto: textoEnviado, fuentes, vistas, piezas, inicio: Date.now(), activo: true }]);
    setAhora(Date.now());
    const control = new AbortController();
    controlador.current = control;
    let empezo = false;
    let cancelado = false;
    try {
      const rutas = fuentes.length ? await subirComprobantes(fuentes) : [];
      if (control.signal.aborted) throw new DOMException("cancelado", "AbortError");
      actualizar(clave, (t) => ({ ...t, piezas: t.piezas.map((p) => ({ ...p, paso: "leyendo" })) }));
      const r = await fetch("/api/asistente", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto: textoEnviado, rutas }),
        signal: control.signal,
      });
      if (!r.ok || !r.body) throw new Error(r.status === 403 ? "No tienes permiso para esto." : "No pude hablar con el asistente. Revisa tu conexión.");
      if (!r.headers.get("content-type")?.includes("ndjson")) throw new Error("Tu sesión se cerró. Vuelve a entrar.");
      const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      for (;;) {
        const { value, done } = await lector.read();
        if (done) break;
        resto += value;
        const lineas = resto.split("\n");
        resto = lineas.pop() ?? "";
        for (const linea of lineas) {
          if (!linea.trim()) continue;
          const e = JSON.parse(linea) as EventoAsistente;
          if (e.tipo === "inicio") {
            empezo = true;
            actualizar(clave, (t) => ({ ...t, mensaje: e.mensaje ?? undefined, piezas: t.piezas.map((p, i) => ({ ...p, id: e.recibos[i]?.id })) }));
          } else if (e.tipo === "paso") {
            actualizar(clave, (t) => ({ ...t, piezas: t.piezas.map((p) => (p.id === e.recibo ? { ...p, paso: e.paso } : p)) }));
          } else if (e.tipo === "recibo") {
            actualizar(clave, (t) => ({ ...t, piezas: t.piezas.map((p) => (p.id === e.recibo.id ? { ...p, listo: e.recibo } : p)) }));
          } else if (e.tipo === "fin") {
            actualizar(clave, (t) => ({ ...t, respuesta: e.respuesta }));
          } else if (e.tipo === "error") {
            actualizar(clave, (t) => ({ ...t, error: e.error }));
          }
        }
      }
    } catch (e) {
      cancelado = e instanceof DOMException && e.name === "AbortError";
      actualizar(clave, (t) => ({ ...t, error: cancelado ? "Cancelaste el envío." : e instanceof Error ? e.message : "Algo falló. Intenta de nuevo." }));
    } finally {
      actualizar(clave, (t) => ({ ...t, activo: false }));
      controlador.current = null;
      // Trae la conversación guardada y vacía la caché de Movimientos e Inicio (lo registrado ya está ahí).
      if (empezo) refrescar(() => refrescarAsistente());
      // Al cancelar, el servidor tarda un momento en guardar lo que alcanzó a leer: se vuelve a traer.
      if (empezo && cancelado) setTimeout(() => refrescar(() => refrescarAsistente()), 3500);
    }
  }

  function alEnviar() {
    if (!habilitado || enviando || (!texto.trim() && !archivos.length)) return;
    const fuentes = archivos.map((a) => a.archivo);
    const vistas = archivos.map((a) => a.vista);
    setTexto("");
    setArchivos([]);
    void enviar(texto.trim(), fuentes, vistas);
  }

  function sugerir(accion: string) {
    if (accion === "camara") return camara.current?.click();
    if (accion === "adjuntar") return adjuntar.current?.click();
    setTexto(accion);
    campo.current?.focus();
  }

  const vacio = !historia.length && !vivos.length;

  return (
    <section
      aria-label="Conversación con el asistente"
      onDragOver={(e) => {
        if (!puedeEditar) return;
        e.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setArrastrando(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrando(false);
        if (puedeEditar && habilitado) agregar(e.dataTransfer.files);
      }}
      className="relative flex min-h-[calc(100dvh-230px)] min-w-0 flex-col rounded-3xl border border-borde bg-elevada lg:min-h-[calc(100dvh-170px)]"
    >
      {arrastrando && (
        <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-[20px] border-2 border-dashed border-teja bg-arena/90 text-[15px] font-semibold text-tinta">
          Suelta aquí tus facturas, PDF o capturas
        </div>
      )}

      <div role="log" aria-live="polite" aria-relevant="additions" className="flex flex-1 flex-col gap-5 px-3.5 pt-5 pb-4 md:px-7 md:pt-7">
        {vacio ? (
          <Bienvenida nombre={nombre} habilitado={habilitado && puedeEditar} onSugerir={sugerir} />
        ) : (
          historia.map((m, i) => (
            <div key={m.id} className="flex flex-col gap-5">
              {(i === 0 || diaDe(historia[i - 1].created_at) !== diaDe(m.created_at)) && <Separador fecha={m.created_at} />}
              {m.autor === "usuario" ? (
                <BurbujaUsuario
                  texto={m.texto}
                  adjuntos={m.receipt_ids.map((id) => recibos[id]?.nombre_archivo).filter((n): n is string => !!n)}
                  pie={`${(m.created_by && autores[m.created_by]) || "Tú"} · ${hora.format(new Date(m.created_at))}`}
                />
              ) : (
                <RespuestaAsistente texto={m.texto} pie={hora.format(new Date(m.created_at))}>
                  {m.receipt_ids.map((id) => recibos[id]).filter((r): r is Recibo => !!r).map((r) => (
                    <TarjetaRecibo key={r.id} recibo={r} catalogo={catalogo} puedeEditar={puedeEditar} />
                  ))}
                </RespuestaAsistente>
              )}
            </div>
          ))
        )}

        {vivos.map((t) => (
          <div key={t.clave} className="flex flex-col gap-5">
            <BurbujaUsuario
              texto={t.texto || (t.fuentes.length === 1 ? "Te mando este comprobante" : `Te mando ${t.fuentes.length} comprobantes`)}
              adjuntos={t.fuentes.map((f) => f.name)}
              vistas={t.vistas}
              pie={`Tú · ${hora.format(new Date(t.inicio))}`}
            />
            <RespuestaAsistente texto={t.respuesta?.texto} pensando={t.activo && !t.respuesta} pie={t.respuesta ? hora.format(new Date(t.respuesta.created_at)) : undefined}>
              {t.piezas.map((p, i) => {
                const r = (p.id && recibos[p.id]) || p.listo;
                return r && r.estado !== "procesando" ? (
                  <TarjetaRecibo key={p.id ?? i} recibo={r} catalogo={catalogo} puedeEditar={puedeEditar} />
                ) : t.error && !t.activo ? null : (
                  <TarjetaLeyendo key={p.id ?? i} pieza={p} segundos={Math.max(0, Math.round((ahora - t.inicio) / 1000))} />
                );
              })}
              {t.error && !t.respuesta && (
                <div className="mh-entrar flex flex-wrap items-center gap-3 rounded-2xl border border-error/30 bg-error-fondo px-4 py-3 text-sm text-error-tinta">
                  <span className="min-w-0 flex-1">{t.error}</span>
                  {!t.mensaje && (
                    <button
                      type="button"
                      onClick={() => {
                        setTurnos((ts) => ts.filter((x) => x.clave !== t.clave));
                        void enviar(t.texto, t.fuentes, t.vistas);
                      }}
                      className="inline-flex h-9 items-center rounded-full bg-elevada px-4 font-semibold text-tinta shadow-sm"
                    >
                      Volver a intentar
                    </button>
                  )}
                </div>
              )}
            </RespuestaAsistente>
          </div>
        ))}
        {/* El margen deja lo último por encima del cuadro de escribir (y de la barra inferior en el celular). */}
        <div ref={fin} className="h-px scroll-mb-[250px] lg:scroll-mb-[170px]" />
      </div>

      {puedeEditar && (
        <div id="subir" data-guia="compositor" className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 scroll-mt-4 rounded-b-3xl bg-gradient-to-t from-elevada from-70% to-transparent px-2.5 pt-3 pb-2.5 md:px-5 md:pb-4 lg:bottom-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              alEnviar();
            }}
            className={cx(
              "rounded-[26px] border bg-elevada shadow-[0_10px_30px_-14px_rgba(20,61,51,0.35)] transition focus-within:border-monte",
              habilitado ? "border-borde" : "border-borde opacity-70",
            )}
          >
            {archivos.length > 0 && (
              <div className="flex gap-2 overflow-x-auto px-3 pt-3">
                {archivos.map((a, i) => (
                  <span key={`${a.archivo.name}-${i}`} className="mh-entrar relative shrink-0">
                    <Miniatura vista={a.vista} pdf={a.archivo.type === "application/pdf"} nombre={a.archivo.name} tamano={60} />
                    <button
                      type="button"
                      aria-label={`Quitar ${a.archivo.name}`}
                      onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}
                      className="absolute -top-1.5 -right-1.5 inline-flex size-6 items-center justify-center rounded-full bg-monte text-[13px] text-arena shadow"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <input ref={adjuntar} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => (agregar(e.target.files), (e.target.value = ""))} />
            <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (agregar(e.target.files), (e.target.value = ""))} />
            <label className="sr-only" htmlFor="chat-texto">
              Mensaje
            </label>
            <textarea
              ref={campo}
              id="chat-texto"
              name="texto"
              rows={1}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  alEnviar();
                }
              }}
              onPaste={(e) => {
                const pegados = Array.from(e.clipboardData.files);
                if (pegados.length) {
                  e.preventDefault();
                  agregar(pegados);
                }
              }}
              disabled={!habilitado}
              autoComplete="off"
              maxLength={1000}
              placeholder={habilitado ? "Escribe un gasto o adjunta una factura…" : "El asistente no está configurado"}
              className="block max-h-[140px] w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[16px] leading-6 outline-none placeholder:text-tenue"
            />
            <div className="flex items-center gap-1 px-2 pb-2">
              <BotonIcono etiqueta="Tomar foto" disabled={!habilitado} onClick={() => camara.current?.click()}>
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </BotonIcono>
              <BotonIcono etiqueta="Adjuntar archivo" disabled={!habilitado} onClick={() => adjuntar.current?.click()}>
                <path d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3l8-8" />
              </BotonIcono>
              <span className="ml-1 hidden text-xs text-tenue md:inline">Enter para enviar · Shift + Enter, nueva línea</span>
              <span className="flex-1" />
              {enviando ? (
                <button
                  type="button"
                  aria-label="Detener"
                  onClick={() => controlador.current?.abort()}
                  className="inline-flex size-10 items-center justify-center rounded-full bg-tinta text-arena transition active:scale-95"
                >
                  <span className="size-3 rounded-[3px] bg-arena" aria-hidden />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Enviar"
                  disabled={!habilitado || (!texto.trim() && !archivos.length)}
                  className="inline-flex size-10 items-center justify-center rounded-full bg-monte text-arena transition active:scale-95 disabled:bg-pista disabled:text-tenue"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M12 19V5M6 11l6-6 6 6" />
                  </svg>
                </button>
              )}
            </div>
          </form>
          {pie && <div className="mt-2 px-2 text-center text-xs text-tenue">{pie}</div>}
        </div>
      )}
    </section>
  );
}

function BotonIcono({ etiqueta, disabled, onClick, children }: { etiqueta: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-cuerpo transition hover:bg-mosaico hover:text-tinta disabled:opacity-40"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

function Bienvenida({ nombre, habilitado, onSugerir }: { nombre: string; habilitado: boolean; onSugerir: (accion: string) => void }) {
  return (
    <div className="mh-entrar mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-6 py-8 text-center">
      <span className="relative inline-flex size-[72px] items-center justify-center rounded-[22px] bg-gradient-to-br from-monte to-[#2b6a59] shadow-[0_14px_34px_-12px_rgba(20,61,51,0.6)]">
        <span className="mh-latido absolute inset-0 rounded-[22px] bg-teja/40" aria-hidden />
        <span className="relative">
          <Logo forma="isotipo" alto={38} negativo />
        </span>
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="text-[26px] leading-8 font-bold tracking-[-0.01em] md:text-[30px] md:leading-9">Hola {nombre}, ¿qué registramos?</h2>
        <p className="text-[15px] leading-[22px] text-cuerpo">
          Mándame una foto de la factura, un PDF, una captura de Nequi o escríbeme el gasto. Lo registro con su categoría y, si me falta algo, te pregunto.
        </p>
      </div>
      {habilitado && (
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          {SUGERENCIAS.map((s) => (
            <button
              key={s.texto}
              type="button"
              onClick={() => onSugerir(s.accion)}
              className="flex items-center gap-3 rounded-2xl border border-borde bg-elevada px-4 py-3 text-left text-sm font-semibold transition hover:-translate-y-0.5 hover:border-monte hover:shadow-[0_8px_20px_-12px_rgba(20,61,51,0.4)] active:translate-y-0"
            >
              <span className="text-xl" aria-hidden>
                {s.icono}
              </span>
              {s.texto}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Separador({ fecha }: { fecha: string }) {
  return (
    <div className="flex items-center gap-3 text-xs font-semibold text-tenue">
      <span className="h-px flex-1 bg-divisor" />
      <span className="first-letter:uppercase">{dia.format(new Date(fecha))}</span>
      <span className="h-px flex-1 bg-divisor" />
    </div>
  );
}

function Miniatura({ vista, pdf, nombre, tamano }: { vista?: string; pdf: boolean; nombre: string; tamano: number }) {
  if (vista)
    // eslint-disable-next-line @next/next/no-img-element -- vista local (blob:) del archivo antes de subirlo
    return <img src={vista} alt={nombre} width={tamano} height={tamano} className="rounded-xl border border-black/5 object-cover" style={{ width: tamano, height: tamano }} />;
  return (
    <span className="inline-flex flex-col items-center justify-center rounded-xl bg-arena text-[10px] font-bold text-monte ring-1 ring-borde" style={{ width: tamano, height: tamano }} title={nombre}>
      {pdf ? "PDF" : (nombre.split(".").pop() ?? "IMG").toUpperCase().slice(0, 4)}
    </span>
  );
}

function BurbujaUsuario({ texto, adjuntos, vistas, pie }: { texto: string; adjuntos: string[]; vistas?: (string | undefined)[]; pie: string }) {
  return (
    <div className="mh-entrar flex flex-col items-end gap-1">
      {adjuntos.length > 0 && (
        <div className="flex max-w-[88%] flex-wrap justify-end gap-1.5">
          {adjuntos.map((n, i) =>
            vistas?.[i] ? (
              <Miniatura key={i} vista={vistas[i]} pdf={false} nombre={n} tamano={84} />
            ) : (
              <span key={i} className="inline-flex max-w-[220px] items-center gap-2 rounded-xl bg-seleccion py-1.5 pr-3 pl-1.5 text-[13px]">
                <Miniatura pdf={/\.pdf$/i.test(n)} nombre={n} tamano={32} />
                <span className="truncate">{n}</span>
              </span>
            ),
          )}
        </div>
      )}
      <div className="max-w-[88%] rounded-[22px] rounded-br-md bg-monte px-4 py-2.5 text-[15px] leading-[22px] whitespace-pre-line text-arena shadow-sm md:max-w-[560px]">{texto}</div>
      <span className="px-1 text-[11px] text-tenue">{pie}</span>
    </div>
  );
}

function Avatar({ pensando }: { pensando?: boolean }) {
  return (
    <span className="relative mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-monte to-[#2b6a59] shadow-sm">
      {pensando && <span className="mh-latido absolute inset-0 rounded-full bg-teja/60" aria-hidden />}
      <span className="relative">
        <Logo forma="isotipo" alto={18} negativo />
      </span>
    </span>
  );
}

function RespuestaAsistente({ texto, pensando, pie, children }: { texto?: string; pensando?: boolean; pie?: string; children?: ReactNode }) {
  return (
    <div className="mh-entrar flex items-start gap-3">
      <Avatar pensando={pensando} />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:max-w-[640px]">
        {texto ? <p className="pt-1 text-[15px] leading-6 whitespace-pre-line text-tinta">{texto}</p> : pensando ? <p className="pt-1.5 text-sm font-semibold text-cuerpo">Trabajando en ello…</p> : null}
        {children}
        {pie && <span className="text-[11px] text-tenue">My House · {pie}</span>}
      </div>
    </div>
  );
}

const TEXTO_PASO: Record<Paso, string> = {
  subiendo: "Subiendo…",
  leyendo: "Leyendo",
  revisando: "Buscando si ya existe y eligiendo la categoría…",
};

function TarjetaLeyendo({ pieza, segundos }: { pieza: Pieza; segundos: number }) {
  const paso = pieza.paso === "leyendo" ? (segundos > 20 ? "Sigo leyendo: este tiene bastante detalle…" : pieza.nombre ? "Leyendo el comprobante…" : "Entendiendo tu mensaje…") : TEXTO_PASO[pieza.paso];
  return (
    <div className="mh-entrar flex items-center gap-3 rounded-2xl border border-borde bg-elevada p-3.5" aria-busy="true">
      {pieza.nombre ? <Miniatura vista={pieza.vista} pdf={pieza.pdf} nombre={pieza.nombre} tamano={44} /> : <span className="mh-brillo size-11 shrink-0 rounded-xl" />}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="min-w-0 flex-1 truncate">{paso}</span>
          <span aria-hidden className="text-xs font-normal text-tenue tabular-nums">{segundos} s</span>
        </div>
        <span className="mh-brillo h-2 w-3/4 rounded-full" />
        <span className="mh-brillo h-2 w-1/2 rounded-full" />
      </div>
    </div>
  );
}

function TarjetaRecibo({ recibo: r, catalogo, puedeEditar }: { recibo: Recibo; catalogo: Catalogo; puedeEditar: boolean }) {
  const d = r.datos ?? {};
  const e = ESTADO[r.estado];
  const ingreso = d.tipo === "ingreso";
  const revisar = r.estado === "por_revisar";
  const detalles = [d.fecha && formatearFecha(d.fecha), d.categoria, d.cuenta, d.ambito === "negocio" && "Negocio", d.etiqueta_dian && `DIAN: ${d.etiqueta_dian}`].filter(Boolean) as string[];
  return (
    <div
      id={`r-${r.id}`}
      className={cx(
        "mh-entrar scroll-mt-24 rounded-2xl border p-3.5 shadow-[0_1px_2px_rgba(20,61,51,0.06)] md:p-4",
        revisar ? "border-alerta/50 bg-[linear-gradient(180deg,var(--color-alerta-fondo),var(--color-elevada)_70%)]" : r.estado === "error" ? "border-error/30 bg-elevada" : "border-borde bg-elevada",
      )}
    >
      <div className="flex items-start gap-3">
        <CuadroIcono nombre={iconoCategoria(d.categoria ?? d.comercio, ingreso ? "ingreso" : "gasto")} tamano={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <b className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-5 break-words">{(!comercioVacio(d.comercio) && d.comercio) || r.nombre_archivo || "Comprobante"}</b>
            {d.total ? (
              <b className={cx("shrink-0 text-[17px] leading-5 tabular-nums", ingreso ? "text-ok-tinta" : "text-tinta")}>
                {ingreso ? "+" : "−"}
                {formatearCOP(d.total)}
              </b>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-cuerpo">
            <span className={cx("inline-flex h-[22px] items-center rounded-full px-2 text-xs font-semibold", e.clase)}>{e.texto}</span>
            {detalles.length > 0 && <span className="min-w-0">{detalles.join(" · ")}</span>}
          </div>
        </div>
      </div>
      {r.pregunta && r.estado !== "registrado" && !(revisar && puedeEditar) && <p className={cx("mt-2.5 text-sm", revisar ? "font-semibold text-tinta" : "text-cuerpo")}>{r.pregunta}</p>}
      {revisar && puedeEditar && <ResolverRapido recibo={r} catalogo={catalogo} />}
      {(r.transaction_id || (r.estado === "registrado" && puedeEditar) || (r.estado === "error" && puedeEditar)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.transaction_id && (r.estado === "registrado" || r.estado === "soporte") && (
            <Link href={`/movimientos/${r.transaction_id}`} className="inline-flex h-9 items-center rounded-full bg-seleccion px-3.5 text-sm font-semibold text-tinta transition hover:bg-mosaico">
              Ver movimiento
            </Link>
          )}
          {r.estado === "registrado" && puedeEditar && (
            <FormularioAccion accion={deshacerComprobante}>
              <input type="hidden" name="id" value={r.id} />
              <button type="submit" className="inline-flex h-9 items-center rounded-full px-3.5 text-sm font-semibold text-cuerpo transition hover:bg-mosaico hover:text-tinta">
                Deshacer
              </button>
            </FormularioAccion>
          )}
          {r.estado === "error" && puedeEditar && (
            <FormularioAccion accion={reintentarComprobante}>
              <input type="hidden" name="id" value={r.id} />
              <BotonReintentar />
            </FormularioAccion>
          )}
        </div>
      )}
    </div>
  );
}

function BotonReintentar() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded-full bg-monte px-4 text-sm font-semibold text-arena transition active:scale-95 disabled:opacity-70">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={pending ? "animate-spin" : undefined}>
        <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
      </svg>
      {pending ? "Leyendo…" : "Volver a leer"}
    </button>
  );
}


/** En el celular el resumen del mes y las reglas se pliegan arriba del chat; en laptop van a la derecha, abiertos. */
export function PanelPlegable({ resumen, children }: { resumen: ReactNode; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        data-guia="asistente-panel"
        aria-expanded={abierto}
        onClick={() => setAbierto(!abierto)}
        className="flex items-center gap-3 rounded-2xl border border-borde bg-elevada px-4 py-3 text-left text-sm lg:hidden"
      >
        <span className="min-w-0 flex-1">{resumen}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className={cx("transition", abierto && "rotate-180")}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className={cx(abierto ? "flex" : "hidden", "flex-col gap-4 lg:flex")}>{children}</div>
    </>
  );
}
