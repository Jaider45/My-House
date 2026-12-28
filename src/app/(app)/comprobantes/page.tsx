import Link from "next/link";
import { FilaLista, Tarjeta, Titulo, cx } from "@/components/ui";
import { BotonGuia } from "@/components/guia/boton-guia";
import { obtenerContexto } from "@/lib/sesion";
import { formatearCOP } from "@/lib/dinero";
import { hoy, mesDe } from "@/lib/fechas";
import { opcionesCategoria, type Categoria } from "@/lib/categorias";
import { iconoCategoria } from "@/lib/categorias/iconos";
import { iaDelHogar } from "@/lib/ia";
import { NOMBRE_PROVEEDOR } from "@/lib/ia/proveedores";
import { cambiarRegla } from "./acciones";
import { Asistente, PanelPlegable } from "./conversacion";
import type { Catalogo } from "./formularios";
import { COLUMNAS_MENSAJE, COLUMNAS_RECIBO, type Mensaje, type Recibo } from "./tipos";
import { esCategoriaDeudas } from "@/lib/deudas";
import { FormularioAccion } from "@/components/ui/formulario-accion";

export const metadata = { title: "Asistente" };

const dia = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" });


export default function Comprobantes() {
  return (
    <>
      <Titulo subtitulo="Fotos, PDF, capturas o un mensaje: lo registro y lo categorizo por ti" accion={<BotonGuia id="asistente" />}>
        Asistente
      </Titulo>
      <Contenido />
    </>
  );
}

async function Contenido() {
  const ctx = await obtenerContexto(); // antes de hoy(): marca el render como dinámico
  const fecha = hoy();
  const mes = mesDe(fecha);
  const [{ data: mensajes }, { data: recibos }, { data: reglas }, { data: categorias }, { data: cuentas }, { data: miembros }, ia, { data: deudas }] = await Promise.all([
    ctx.supabase.from("assistant_messages").select(COLUMNAS_MENSAJE).order("created_at", { ascending: false }).limit(40),
    ctx.supabase.from("receipts").select(COLUMNAS_RECIBO).gte("created_at", `${mes}-01`).order("created_at", { ascending: false }).limit(300),
    ctx.supabase.from("merchant_rules").select("id, patron, activa, categories(nombre)").order("created_at"),
    ctx.supabase.from("categories").select("id, nombre, padre_id, clase, tipo, es_esencial, excluir_de_costo_vida, archivada"),
    ctx.supabase.from("accounts").select("id, nombre").eq("archivada", false).order("created_at"),
    ctx.supabase.from("members").select("nombre, user_id"),
    iaDelHogar(ctx),
    ctx.supabase.from("debts").select("id, nombre, cuota").eq("archivada", false).order("created_at"),
  ]);
  const lista = (recibos ?? []) as Recibo[];
  const porId = new Map(lista.map((r) => [r.id, r]));
  // Recibos de mensajes de meses anteriores (la conversación muestra 40 mensajes).
  const faltan = [...new Set((mensajes ?? []).flatMap((m) => m.receipt_ids))].filter((id) => !porId.has(id));
  if (faltan.length) {
    const { data } = await ctx.supabase.from("receipts").select(COLUMNAS_RECIBO).in("id", faltan);
    for (const r of (data ?? []) as Recibo[]) porId.set(r.id, r);
  }
  // Cronológico; con la misma hora, el mensaje de la familia antes que la respuesta.
  const conversacion = ([...(mensajes ?? [])] as Mensaje[]).sort((a, b) => a.created_at.localeCompare(b.created_at) || (a.autor === "usuario" ? -1 : 1));
  const autores = Object.fromEntries((miembros ?? []).filter((m) => m.user_id).map((m) => [m.user_id!, m.nombre.split(" ")[0]]));
  const cats = (categorias ?? []) as Categoria[];
  const minus = (x: string) => x.toLowerCase();
  // Las categorías que más se usaron este mes, para ofrecerlas con un toque al revisar.
  const usadas = (clase: "gasto" | "ingreso") => {
    const cuenta = new Map<string, number>();
    for (const r of lista) {
      const c = r.datos?.categoria && cats.find((x) => x.clase === clase && minus(x.nombre) === minus(r.datos.categoria!));
      if (c && (r.estado === "registrado" || r.estado === "soporte")) cuenta.set(c.id, (cuenta.get(c.id) ?? 0) + 1);
    }
    return [...cuenta].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id);
  };
  const catalogo: Catalogo = {
    categorias: { gasto: opcionesCategoria(cats, "gasto"), ingreso: opcionesCategoria(cats, "ingreso") },
    cuentas: (cuentas ?? []).map((c) => ({ id: c.id, etiqueta: c.nombre })),
    deudas: deudas ?? [],
    categoriasDeudas: cats.filter((c) => esCategoriaDeudas(cats, c.id)).map((c) => c.id),
    recientes: { gasto: usadas("gasto"), ingreso: usadas("ingreso") },
    porNombre: {
      categoria: Object.fromEntries(cats.map((c) => [minus(c.nombre), c.id])),
      cuenta: Object.fromEntries((cuentas ?? []).map((c) => [minus(c.nombre), c.id])),
      deuda: Object.fromEntries((deudas ?? []).map((x) => [minus(x.nombre), x.id])),
    },
    hoy: fecha,
  };
  const pendientes = lista.filter((r) => r.estado === "por_revisar");
  const cuenta = (n: Recibo["estado"][]) => lista.filter((r) => n.includes(r.estado)).length;
  const nombreMes = dia.format(new Date(`${fecha}T12:00:00Z`)).split(" ").at(-1) ?? "";

  return (
    <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <Asistente
        mensajes={conversacion}
        recibos={Object.fromEntries(porId)}
        autores={autores}
        nombre={ctx.miembro.nombre.split(" ")[0]}
        habilitado={ia !== null}
        puedeEditar={ctx.puedeEditar}
        catalogo={catalogo}
        pie={
          ia ? (
            <>
              Lee con {NOMBRE_PROVEEDOR[ia.proveedor]}
              {ctx.esAdmin && (
                <>
                  {" · "}
                  <Link href="/ajustes#asistente" className="underline">
                    Cambiar
                  </Link>
                </>
              )}
              <span className="hidden md:inline"> · Revisa lo importante: la IA puede equivocarse.</span>
            </>
          ) : (
            <>El asistente necesita una llave de IA (Claude o GPT) en Integraciones. Mientras tanto puedes resolver lo pendiente.</>
          )
        }
      />

      <aside className="order-first flex min-w-0 flex-col gap-4 lg:sticky lg:top-4 lg:order-none">
        <PanelPlegable
          resumen={
            <>
              <b className="first-letter:uppercase">{nombreMes}</b>: {lista.length} leídos · {cuenta(["registrado"])} registrados
              {pendientes.length > 0 && <b className="text-alerta-tinta"> · {pendientes.length} por revisar</b>}
            </>
          }
        >
          <Tarjeta>
            <p className="mb-3 text-xs leading-4 font-bold tracking-[0.12em] uppercase">{nombreMes}</p>
            <div className="grid grid-cols-2 gap-3.5">
              {[
                [lista.length, "comprobantes leídos"],
                [cuenta(["registrado"]), "registrados solos"],
                [pendientes.length, "por revisar"],
                [cuenta(["soporte"]), "duplicados evitados"],
              ].map(([n, t]) => (
                <div key={t}>
                  <b className="text-[26px] tabular-nums">{n}</b>
                  <div className="text-[13px] text-tenue">{t}</div>
                </div>
              ))}
            </div>
          </Tarjeta>

          {pendientes.length > 0 && (
            <Tarjeta titulo="Por revisar" guia="asistente-revisar">
              {pendientes.slice(0, 5).map((r) => (
                <a key={r.id} href={`#r-${r.id}`} className="block rounded-lg hover:bg-mosaico">
                  <FilaLista
                    icono={iconoCategoria(r.datos.categoria ?? r.datos.comercio)}
                    titulo={r.datos.comercio || r.nombre_archivo || "Comprobante"}
                    detalle={r.pregunta ?? undefined}
                    valor={r.datos.total ? formatearCOP(r.datos.total) : undefined}
                  />
                </a>
              ))}
            </Tarjeta>
          )}

          <Tarjeta titulo="Reglas que aprendí" subtitulo="Así categorizo sin preguntarte" guia="reglas">
            {reglas?.length ? (
              reglas.map((r) => (
                <div key={r.id} className="flex min-h-12 items-center gap-2.5 border-b border-divisor last:border-b-0">
                  <span className="min-w-0 flex-1 text-sm">
                    <b className="first-letter:uppercase">{r.patron}</b> → {r.categories?.nombre}
                  </span>
                  {ctx.puedeEditar && (
                    <FormularioAccion accion={cambiarRegla}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="activa" value={r.activa ? "0" : "1"} />
                      <button
                        type="submit"
                        role="switch"
                        aria-checked={r.activa}
                        aria-label={`Regla ${r.patron}`}
                        className={cx("relative h-[26px] w-11 rounded-full border transition", r.activa ? "border-monte bg-monte" : "border-control bg-pista")}
                      >
                        <span className={cx("absolute top-0.5 size-5 rounded-full bg-white transition-all", r.activa ? "left-5" : "left-0.5 shadow-[0_0_0_1px_var(--color-control)]")} />
                      </button>
                    </FormularioAccion>
                  )}
                </div>
              ))
            ) : (
              <p className="text-sm text-tenue">
                Cuando me digas en qué categoría va un comercio, lo recuerdo. También aprendo de las{" "}
                <Link href="/movimientos?categoria=sin" className="font-semibold text-tinta underline">
                  categorías que asignas
                </Link>
                .
              </p>
            )}
          </Tarjeta>
        </PanelPlegable>
      </aside>
    </div>
  );
}
