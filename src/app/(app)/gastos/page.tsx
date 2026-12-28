import Link from "next/link";
import { Campo, Tarjeta, Titulo, Vacio, cx } from "@/components/ui";
import { CampoMonto } from "@/components/ui/campo-monto";
import { FormularioAccion } from "@/components/ui/formulario-accion";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { obtenerContexto } from "@/lib/sesion";
import { formatearCOP } from "@/lib/dinero";
import { formatearMes, hoy, mesDe, rangoMes, sumarDias, sumarMeses } from "@/lib/fechas";
import { leerConfigHogar } from "@/lib/hogar";
import { analizarGastos, gastoPorMes, PERIODOS, type CatAnalisis, type FilaCategoria, type MovGasto } from "@/lib/analisis";
import { PestanasMovimientos } from "../pestanas-secciones";
import { guardarHormiga } from "./acciones";

export const metadata = { title: "Análisis de gastos" };

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/** La misma fecha `n` meses antes (el 31 pasa al último día del mes si ese mes es más corto). */
function mismaFechaAntes(fecha: string, n: number): string {
  const mes = sumarMeses(mesDe(fecha), -n);
  const { hasta } = rangoMes(mes);
  return fecha.slice(8) > hasta.slice(8) ? hasta : `${mes}-${fecha.slice(8)}`;
}

/** Gastos confirmados entre dos fechas, de a 1000 filas (PostgREST corta ahí). */
async function gastos(ctx: Ctx, desde: string, hasta: string): Promise<MovGasto[]> {
  const filas: MovGasto[] = [];
  for (let i = 0; i < 50; i++) {
    const { data, error } = await ctx.supabase
      .from("transactions")
      .select("fecha, monto, comercio, category_id")
      .eq("tipo", "gasto")
      .eq("estado", "confirmado")
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha")
      .order("id")
      .range(i * 1000, i * 1000 + 999);
    if (error) throw new Error(error.message);
    filas.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return filas;
}

/**
 * Análisis de gastos (decisión 54): en qué se va la plata, cómo cambia mes a mes y los gastos hormiga. Cifras grandes
 * arriba; barras de un solo color (una serie) con el monto escrito; tablas donde importa leer fila por fila.
 */
export default async function AnalisisGastos({ searchParams }: PageProps<"/gastos">) {
  const ctx = await obtenerContexto(); // antes de hoy(): marca el render como dinámico
  const fecha = hoy();
  const sp = await searchParams;
  const periodo = PERIODOS.find((p) => p.valor === sp.periodo) ?? PERIODOS[0];
  const mesActual = mesDe(fecha);
  const desde = `${sumarMeses(mesActual, -(periodo.meses - 1))}-01`;
  // El anterior, del mismo largo y hasta el mismo día: noviembre 1–27 contra octubre 1–27.
  const antesDesde = `${sumarMeses(mesActual, -(2 * periodo.meses - 1))}-01`;
  const antesHasta = periodo.meses === 1 ? mismaFechaAntes(fecha, 1) : sumarDias(desde, -1);
  const mesesTendencia = Array.from({ length: periodo.meses === 12 ? 12 : 6 }, (_, i) => sumarMeses(mesActual, i - (periodo.meses === 12 ? 11 : 5)));
  const inicioConsulta = [antesDesde, `${mesesTendencia[0]}-01`].sort()[0];

  const [todos, { data: categorias }, { data: hogar }] = await Promise.all([
    gastos(ctx, inicioConsulta, fecha),
    ctx.supabase.from("categories").select("id, nombre, padre_id, tipo, es_esencial, excluir_de_costo_vida"),
    ctx.supabase.from("households").select("config").eq("id", ctx.hogar.id).single(),
  ]);
  const cats = (categorias ?? []) as CatAnalisis[];
  const config = leerConfigHogar(hogar?.config).hormiga;
  const a = analizarGastos({
    movimientos: todos.filter((m) => m.fecha >= desde),
    anteriores: todos.filter((m) => m.fecha >= antesDesde && m.fecha <= antesHasta),
    categorias: cats,
    meses: periodo.meses,
    hormiga: config,
  });
  const tendencia = gastoPorMes(todos, cats, mesesTendencia);
  const nombrePeriodo = periodo.meses === 1 ? formatearMes(mesActual) : periodo.texto.toLowerCase();

  return (
    <>
      <Titulo subtitulo="En qué se va la plata de la casa y cuánto se escapa en gastos pequeños">Análisis de gastos</Titulo>
      <PestanasMovimientos activa="/gastos" />
      <div className="flex flex-col gap-4">
        {/* En celular, control segmentado a todo el ancho con nombres cortos (los largos partían en dos líneas). */}
        <nav aria-label="Periodo" className="grid grid-cols-3 gap-1 rounded-xl bg-mosaico p-1 md:flex md:self-start">
          {PERIODOS.map((p) => (
            <Link
              key={p.valor}
              href={p.valor === "mes" ? "/gastos" : `/gastos?periodo=${p.valor}`}
              aria-current={p.valor === periodo.valor ? "page" : undefined}
              className={cx(
                "rounded-lg px-3 py-2 text-center text-sm font-semibold whitespace-nowrap transition-colors md:py-1.5",
                p.valor === periodo.valor ? "bg-elevada text-tinta shadow-[0_0_0_1px_var(--color-borde)]" : "text-tenue",
              )}
            >
              <span className="md:hidden">{p.corto}</span>
              <span className="hidden md:inline">{p.texto}</span>
            </Link>
          ))}
        </nav>

        {a.total === 0 ? (
          <Tarjeta>
            <Vacio>
              No hay gastos confirmados en {nombrePeriodo}. Registra o <Link href="/importar" className="font-semibold underline">importa tu extracto</Link> para ver el análisis.
            </Vacio>
          </Tarjeta>
        ) : (
          <>
            <section aria-label="Resumen" className="grid gap-3 sm:grid-cols-3">
              <Cifra titulo={`Gastado · ${nombrePeriodo}`} valor={formatearCOP(a.total)}>
                {a.variacion === null ? "Sin datos del periodo anterior" : <Variacion pct={a.variacion} anterior={a.totalAnterior} />}
              </Cifra>
              <Cifra titulo="Lo que más pesa" valor={a.porCategoria[0]?.nombre ?? "—"}>
                {a.porCategoria[0] ? `${formatearCOP(a.porCategoria[0].total)} · ${a.porCategoria[0].pct.toLocaleString("es-CO")} % del total` : ""}
              </Cifra>
              <Cifra titulo="Gastos hormiga" valor={formatearCOP(a.hormiga.total)} alerta={a.hormiga.total > 0}>
                {a.hormiga.total > 0 ? `${a.hormiga.compras} compras pequeñas · ${formatearCOP(a.hormiga.anual)} al año a este ritmo` : "No encontramos compras pequeñas repetidas"}
              </Cifra>
            </section>

            <Tarjeta titulo="¿En qué gastas más?" subtitulo={`Por categoría principal, ${nombrePeriodo}. Toca una para ver sus subcategorías.`}>
              <BarrasCategorias filas={a.porCategoria} total={a.total} />
              <p className="mt-3 text-xs text-tenue">Sin el ahorro ni la inversión: mover plata a un ahorro no es gastarla.</p>
            </Tarjeta>

            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Tarjeta titulo="Cómo va mes a mes" subtitulo={`Gasto total de los últimos ${mesesTendencia.length} meses`}>
                <Tendencia meses={tendencia} actual={mesActual} />
              </Tarjeta>
              <Tarjeta titulo="Dónde más compras" subtitulo={`Los 10 comercios con más gasto, ${nombrePeriodo}`}>
                <TablaComercios comercios={a.comercios} />
              </Tarjeta>
            </div>

            <Tarjeta
              titulo="Gastos hormiga"
              subtitulo={`Compras de hasta ${formatearCOP(config.tope)} en cosas no esenciales que se repiten ${config.veces} o más veces al mes. Solas parecen poco; juntas, no.`}
            >
              {a.hormiga.comercios.length ? (
                <TablaHormiga hormigas={a.hormiga.comercios} meses={periodo.meses} />
              ) : (
                <Vacio>En {nombrePeriodo} no hay compras pequeñas que se repitan tanto. ¡Bien!</Vacio>
              )}
              {ctx.esAdmin && (
                <details className="mt-4 rounded-xl bg-mosaico p-3">
                  <summary className="cursor-pointer text-sm font-semibold">Ajustar qué cuenta como gasto hormiga</summary>
                  <FormularioAccion accion={guardarHormiga} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <CampoMonto etiqueta="Compras de hasta" name="tope" valorInicial={config.tope} />
                    <Campo etiqueta="Veces al mes (mínimo)" name="veces" type="number" min={2} max={31} defaultValue={config.veces} required />
                    <BotonEnviar variante="secundario">Guardar</BotonEnviar>
                  </FormularioAccion>
                </details>
              )}
            </Tarjeta>
          </>
        )}
      </div>
    </>
  );
}

function Cifra({ titulo, valor, alerta, children }: { titulo: string; valor: string; alerta?: boolean; children: React.ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-1 rounded-2xl border border-borde bg-elevada p-4", alerta && "border-alerta-tinta/30")}>
      <span className="text-[13px] font-semibold text-tenue first-letter:uppercase">{titulo}</span>
      <b className="truncate text-[24px] leading-8 text-tinta">{valor}</b>
      <span className="text-[13px] text-cuerpo">{children}</span>
    </div>
  );
}

/** Subió (gastaste más) es una señal de alerta; bajó, buena. Con flecha y texto: nunca solo el color. */
function Variacion({ pct, anterior }: { pct: number; anterior: number }) {
  if (pct === 0) return <>Igual que el periodo anterior ({formatearCOP(anterior)})</>;
  const subio = pct > 0;
  return (
    <span className={subio ? "text-alerta-tinta" : "text-ok-tinta"}>
      {subio ? "▲" : "▼"} {Math.abs(pct)} % {subio ? "más" : "menos"} que el periodo anterior ({formatearCOP(anterior)})
    </span>
  );
}

/** Barras horizontales de una sola serie, ordenadas, con el monto y el % escritos (no hace falta leyenda). */
function BarrasCategorias({ filas, total }: { filas: FilaCategoria[]; total: number }) {
  const max = Math.max(1, ...filas.map((f) => f.total));
  return (
    <ul className="flex flex-col gap-1" aria-label="Gasto por categoría">
      {filas.map((f) => (
        <li key={f.id ?? "sin"}>
          <details className="group">
            <summary
              className="grid cursor-pointer list-none grid-cols-[minmax(96px,30%)_minmax(0,1fr)] items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-mosaico md:grid-cols-[minmax(140px,22%)_minmax(0,1fr)_150px]"
              title={`${f.nombre}: ${formatearCOP(f.total)} (${f.pct.toLocaleString("es-CO")} %)`}
            >
              <span className="truncate text-sm font-medium">
                <span className="mr-1 inline-block text-tenue transition group-open:rotate-90" aria-hidden>
                  ›
                </span>
                {f.nombre}
              </span>
              <span className="flex items-center gap-2">
                <span className="h-5 rounded-r-[4px] bg-monte" style={{ width: `${Math.max(1, (f.total / max) * 100)}%` }} />
                <span className="text-xs whitespace-nowrap text-cuerpo md:hidden">{formatearCOP(f.total)}</span>
              </span>
              <span className="hidden text-right text-sm md:block">
                <b>{formatearCOP(f.total)}</b> <span className="text-tenue">· {f.pct.toLocaleString("es-CO")} %</span>
              </span>
            </summary>
            <ul className="mt-1 mb-2 ml-6 flex flex-col gap-1 border-l border-borde pl-3 text-sm">
              {f.hijas.map((h) => (
                <li key={h.id ?? "general"} className="flex justify-between gap-3">
                  <span className="truncate text-cuerpo">{h.nombre}</span>
                  <span className="whitespace-nowrap">
                    {formatearCOP(h.total)} <span className="text-tenue">· {Math.round((h.total / Math.max(1, total)) * 1000) / 10} %</span>
                  </span>
                </li>
              ))}
              {f.anterior > 0 && (
                <li className="text-xs text-tenue">
                  Periodo anterior: {formatearCOP(f.anterior)} ({f.total >= f.anterior ? "▲" : "▼"} {Math.abs(Math.round(((f.total - f.anterior) / f.anterior) * 100))} %)
                </li>
              )}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}

/** Columnas por mes (una serie). El mes en curso va en teja y se aclara que aún no termina. */
function Tendencia({ meses, actual }: { meses: { mes: string; total: number }[]; actual: string }) {
  const max = Math.max(1, ...meses.map((m) => m.total));
  const corto = (mes: string) => formatearMes(mes).slice(0, 3);
  return (
    <div>
      <div className="flex h-48 items-end gap-2" role="img" aria-label={meses.map((m) => `${formatearMes(m.mes)}: ${formatearCOP(m.total)}`).join(" · ")}>
        {meses.map((m) => (
          <div key={m.mes} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${formatearMes(m.mes)}: ${formatearCOP(m.total)}${m.mes === actual ? " (en curso)" : ""}`}>
            <span className="text-[10px] whitespace-nowrap text-tenue">{m.total ? `${Math.round(m.total / 100_000) / 10} M` : ""}</span>
            <div
              className={cx("w-full max-w-10 rounded-t-[4px]", m.mes === actual ? "bg-teja" : "bg-monte")}
              style={{ height: `${m.total ? Math.max(2, (m.total / max) * 85) : 0}%` }}
            />
            <span className="text-[11px] text-tenue capitalize">{corto(m.mes)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-tenue">
        <span className="mr-1 inline-block size-2.5 rounded-sm bg-teja align-middle" /> Mes en curso (aún no termina). Valores en millones de pesos.
      </p>
    </div>
  );
}

function TablaComercios({ comercios }: { comercios: { nombre: string; veces: number; total: number }[] }) {
  if (!comercios.length) return <Vacio>Sin comercios con nombre en este periodo.</Vacio>;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-tenue">
            <th className="py-1 font-semibold">Comercio</th>
            <th className="py-1 text-right font-semibold">Compras</th>
            <th className="py-1 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divisor">
          {comercios.map((c) => (
            <tr key={c.nombre}>
              <td className="max-w-0 truncate py-1.5 pr-2">{c.nombre}</td>
              <td className="py-1.5 text-right text-cuerpo">{c.veces}</td>
              <td className="py-1.5 text-right font-semibold">{formatearCOP(c.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablaHormiga({ hormigas, meses }: { hormigas: { nombre: string; veces: number; total: number; promedio: number; anual: number }[]; meses: number }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-tenue">
            <th className="py-1 font-semibold">Comercio</th>
            <th className="py-1 text-right font-semibold">{meses === 1 ? "Veces" : "Veces/mes"}</th>
            <th className="py-1 text-right font-semibold">Promedio</th>
            <th className="py-1 text-right font-semibold">En el periodo</th>
            <th className="py-1 text-right font-semibold">Al año</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divisor">
          {hormigas.map((h) => (
            <tr key={h.nombre}>
              <td className="max-w-0 truncate py-1.5 pr-2">{h.nombre}</td>
              <td className="py-1.5 text-right text-cuerpo">{meses === 1 ? h.veces : Math.round((h.veces / meses) * 10) / 10}</td>
              <td className="py-1.5 text-right text-cuerpo">{formatearCOP(h.promedio)}</td>
              <td className="py-1.5 text-right font-semibold">{formatearCOP(h.total)}</td>
              <td className="py-1.5 text-right text-alerta-tinta">{formatearCOP(h.anual)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
