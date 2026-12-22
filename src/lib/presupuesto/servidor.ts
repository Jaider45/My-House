import "server-only";
import type { obtenerContexto } from "@/lib/sesion";
import { hoy, mesDe, rangoMes } from "@/lib/fechas";
import { formatearCOP } from "@/lib/dinero";
import { montoMensual } from "@/lib/recurrentes";
import type { PlanMes } from "@/lib/finanzas";
import { armarPlan } from ".";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

export type ReglaActiva = {
  id: string;
  descripcion: string;
  monto: number;
  tipo: "gasto" | "ingreso" | "transferencia";
  account_id: string;
  category_id: string;
  frecuencia: Parameters<typeof armarPlan>[0]["reglas"][number]["frecuencia"];
  fecha_inicio: string;
  ocurrencias: number;
};

/** Pagos fijos activos + gasto variable presupuestado, y el plan del mes que sale de ellos. */
export async function cargarPlan(ctx: Ctx, mes: string, hoy: string): Promise<{ plan: PlanMes; reglas: ReglaActiva[]; presupuestos: { category_id: string; monto: number }[] }> {
  const [{ data: reglas }, { data: presupuestos }] = await Promise.all([
    ctx.supabase
      .from("recurring_rules")
      .select("id, descripcion, monto, tipo, account_id, category_id, frecuencia, fecha_inicio, ocurrencias")
      .eq("activa", true)
      // Pagar la tarjeta desde el banco es una transferencia: no es gasto (decisión 9).
      .neq("tipo", "transferencia")
      .order("monto", { ascending: false }),
    ctx.supabase.from("budgets_goals").select("category_id, monto, mes").eq("tipo", "presupuesto"),
  ]);
  const lista = (reglas ?? []) as ReglaActiva[];
  // Un presupuesto con `mes` («Repetir cada mes» apagado) solo cuenta en ese mes.
  const montos = (presupuestos ?? [])
    .filter((p): p is { category_id: string; monto: number; mes: string | null } => !!p.category_id && (!p.mes || p.mes.slice(0, 7) === mes))
    .map(({ category_id, monto }) => ({ category_id, monto }));
  return { plan: armarPlan({ mes, hoy, hasta: rangoMes(mes).hasta, reglas: lista, presupuestos: montos }), reglas: lista, presupuestos: montos };
}

/**
 * Lo que queda del presupuesto de la categoría principal en el mes en curso, para responder algo útil al guardar («Te quedan
 * $ 180.000 en Mercado este mes»). Mismo criterio que Presupuesto: pagos fijos (equivalente mensual) + gasto variable
 * presupuestado, contra lo confirmado en la categoría y sus subcategorías. Si no hay presupuesto o algo falla, calla.
 */
export async function restoDelPresupuesto(ctx: Ctx, m: { category_id: string | null; fecha: string }): Promise<string | null> {
  if (!m.category_id) return null;
  try {
    const mes = mesDe(m.fecha);
    const fechaHoy = hoy();
    // Solo el mes en curso: de un mes cerrado, «te quedan» no ayuda (y el texto dice «este mes»).
    if (mes !== mesDe(fechaHoy)) return null;
    const { desde, hasta } = rangoMes(mes);
    const [{ data: cats }, { reglas, presupuestos }] = await Promise.all([
      ctx.supabase.from("categories").select("id, nombre, padre_id"),
      cargarPlan(ctx, mes, fechaHoy),
    ]);
    const lista = cats ?? [];
    const propia = lista.find((c) => c.id === m.category_id);
    if (!propia) return null;
    const raiz = lista.find((c) => c.id === (propia.padre_id ?? propia.id));
    if (!raiz) return null;
    const delArbol = new Set([raiz.id, ...lista.filter((c) => c.padre_id === raiz.id).map((c) => c.id)]);
    const fijos = reglas
      .filter((r) => r.tipo === "gasto" && r.category_id && delArbol.has(r.category_id))
      .reduce((t, r) => t + montoMensual(r.monto, r.frecuencia), 0);
    const adicional = presupuestos.filter((p) => delArbol.has(p.category_id)).reduce((t, p) => t + p.monto, 0);
    const tope = Math.round(fijos + adicional);
    if (tope <= 0) return null;
    const { data: gastos } = await ctx.supabase
      .from("transactions")
      .select("monto")
      .eq("tipo", "gasto")
      .eq("estado", "confirmado")
      .in("category_id", [...delArbol])
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .limit(5000);
    const queda = tope - (gastos ?? []).reduce((t, g) => t + g.monto, 0);
    return queda >= 0
      ? `Te quedan ${formatearCOP(queda)} en ${raiz.nombre} este mes.`
      : `Vas ${formatearCOP(-queda)} por encima de lo presupuestado en ${raiz.nombre} este mes.`;
  } catch {
    return null;
  }
}
