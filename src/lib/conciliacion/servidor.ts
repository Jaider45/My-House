import "server-only";
import type { obtenerContexto } from "@/lib/sesion";
import { formatearCOP } from "@/lib/dinero";
import { formatearDia, sumarDias } from "@/lib/fechas";
import { mensajeError } from "@/lib/acciones";
import { esGenerica } from "@/lib/comprobantes";
import { buscarPar, buscarRegistrado, VENTANA_DIAS, type Candidato, type Par, type Pago } from ".";
import { buscarTransferenciaPendiente, type TransferenciaPendiente } from "./propias";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

const COLUMNAS = "id, fecha, monto, tipo, estado, category_id, debt_id, recurring_rule_id, comercio";

/**
 * Movimientos del mismo tipo cerca de la fecha. Antes, si un pago fijo activo vence en esa ventana y aún no se
 * programó (se programan 7 días antes), se generan los del mes: así un pago adelantado encuentra su pendiente y el
 * cron no lo vuelve a crear después.
 */
export async function candidatosCerca(ctx: Ctx, tipo: Pago["tipo"], fecha: string, raiz?: (id: string | null) => string | null): Promise<Candidato[]> {
  if (ctx.puedeEditar) {
    const { data: regla } = await ctx.supabase
      .from("recurring_rules")
      .select("id")
      .eq("activa", true)
      .eq("tipo", tipo)
      .lte("proxima_fecha", sumarDias(fecha, VENTANA_DIAS))
      .limit(1)
      .maybeSingle();
    if (regla) await ctx.supabase.rpc("generar_pagos_mes", { p_household: ctx.hogar.id });
  }
  const [{ data }, aRaiz] = await Promise.all([
    ctx.supabase
      .from("transactions")
      .select(COLUMNAS)
      .eq("tipo", tipo)
      .gte("fecha", sumarDias(fecha, -VENTANA_DIAS))
      .lte("fecha", sumarDias(fecha, VENTANA_DIAS))
      .limit(200),
    raiz ?? raices(ctx),
  ]);
  return ((data ?? []) as Candidato[]).map((c) => ({ ...c, raiz: aRaiz(c.category_id) }));
}

/** Categoría principal de cada categoría («Vivienda» para «Vivienda › Arriendo»). */
export async function raices(ctx: Ctx): Promise<(id: string | null) => string | null> {
  const { data } = await ctx.supabase.from("categories").select("id, padre_id");
  const padre = new Map((data ?? []).map((c) => [c.id, c.padre_id]));
  return (id) => {
    let actual = id;
    for (let i = 0; actual && padre.get(actual) && i < 5; i++) actual = padre.get(actual)!;
    return actual;
  };
}

/** Busca el par del pago en la base (ver `buscarPar`). */
export async function conciliar(ctx: Ctx, pago: Pago, o: { soloPendientes?: boolean } = {}): Promise<Par | null> {
  if (pago.tipo === "transferencia") return null;
  const raiz = await raices(ctx);
  const candidatos = await candidatosCerca(ctx, pago.tipo, pago.fecha, raiz);
  return buscarPar({ ...pago, raiz: raiz(pago.category_id ?? null) }, candidatos, o);
}

export type DatosPago = {
  monto: number;
  fecha: string;
  /** Solo si se eligió o se leyó: si no, el pendiente conserva su cuenta. */
  account_id?: string | null;
  category_id?: string | null;
  debt_id?: string | null;
  comercio?: string | null;
  client_id?: string | null;
  tax_tag_id?: string | null;
};

/**
 * Aplica el par sobre el movimiento existente: confirma el pago fijo con el monto y la fecha reales, liga la deuda o
 * no hace nada si ya estaba. Devuelve el id que queda y una frase para la familia.
 */
export async function aplicarPar(ctx: Ctx, par: Par, d: DatosPago): Promise<{ id: string; texto: string }> {
  const c = par.candidato;
  const nombre = c.comercio || "el movimiento";
  const debt_id = c.debt_id ?? d.debt_id ?? null;
  const category_id = c.category_id ?? d.category_id ?? null;
  if (par.motivo === "pago_fijo") {
    const { error } = await ctx.supabase
      .from("transactions")
      .update({
        estado: "confirmado",
        monto: d.monto,
        fecha: d.fecha,
        debt_id,
        category_id,
        ...(d.account_id ? { account_id: d.account_id } : {}),
        ...(d.client_id ? { client_id: d.client_id } : {}),
        ...(d.tax_tag_id ? { tax_tag_id: d.tax_tag_id } : {}),
      })
      .eq("id", c.id);
    if (error) throw new Error(mensajeError(error));
    const cambio = d.monto !== c.monto ? ` (estaba en ${formatearCOP(c.monto)})` : "";
    return { id: c.id, texto: `Era el pago fijo «${nombre}» del ${formatearDia(c.fecha)}: lo marqué como pagado por ${formatearCOP(d.monto)}${cambio}, sin duplicarlo.` };
  }
  // El existente vino del extracto con un texto genérico («TRANSFERENCIA NEQUI») y el pago trae a quién fue
  // («Juan Pérez», de la captura): queda el nombre; el texto del banco ya está en descripcion_banco.
  const renombrar = d.comercio && esGenerica(c.comercio) && !esGenerica(d.comercio) ? d.comercio : null;
  if (debt_id !== c.debt_id || category_id !== c.category_id || renombrar) {
    const { error } = await ctx.supabase
      .from("transactions")
      .update({ debt_id, category_id, ...(renombrar ? { comercio: renombrar } : {}) })
      .eq("id", c.id);
    if (error) throw new Error(mensajeError(error));
  }
  if (renombrar && par.motivo === "mismo") {
    return { id: c.id, texto: `Ya estaba del extracto como «${c.comercio}» del ${formatearDia(c.fecha)}: le puse «${renombrar}» y guardé el comprobante, sin duplicarlo.` };
  }
  return par.motivo === "ligar_deuda"
    ? { id: c.id, texto: `Ya estaba registrado como «${nombre}» del ${formatearDia(c.fecha)}: lo dejé como abono a la deuda, sin duplicarlo.` }
    : { id: c.id, texto: `Ya estaba registrado (${nombre} del ${formatearDia(c.fecha)}): no lo dupliqué.` };
}

/**
 * Marcar un pago fijo como pagado. Si ese pago ya se había registrado (comprobante, a mano o importado), se unen:
 * queda el registrado —con sus soportes— ligado al pago fijo y a su deuda, y el pendiente se borra.
 */
export async function confirmarPendiente(ctx: Ctx, id: string): Promise<{ ok: boolean; texto: string }> {
  const { data: pendiente } = await ctx.supabase.from("transactions").select(COLUMNAS).eq("id", id).maybeSingle();
  if (!pendiente) return { ok: false, texto: "" };
  if (pendiente.estado === "programado" && pendiente.tipo !== "transferencia") {
    const { data } = await ctx.supabase
      .from("transactions")
      .select(COLUMNAS)
      .eq("tipo", pendiente.tipo)
      .eq("estado", "confirmado")
      .is("recurring_rule_id", null)
      .gte("fecha", sumarDias(pendiente.fecha, -VENTANA_DIAS))
      .lte("fecha", sumarDias(pendiente.fecha, VENTANA_DIAS))
      .limit(200);
    const registrado = buscarRegistrado(pendiente as Candidato, (data ?? []) as Candidato[]);
    if (registrado) {
      const { error } = await ctx.supabase
        .from("transactions")
        .update({
          recurring_rule_id: pendiente.recurring_rule_id,
          debt_id: registrado.debt_id ?? pendiente.debt_id,
          category_id: registrado.category_id ?? pendiente.category_id,
        })
        .eq("id", registrado.id);
      if (error) throw new Error(mensajeError(error));
      const borrado = await ctx.supabase.from("transactions").delete().eq("id", pendiente.id).select("id");
      if (borrado.error) throw new Error(mensajeError(borrado.error));
      return {
        ok: true,
        texto: `Ya estaba registrado (${registrado.comercio || "movimiento"} del ${formatearDia(registrado.fecha)}, ${formatearCOP(registrado.monto)}): lo uní con este pago fijo, sin duplicarlo.`,
      };
    }
  }
  const { data, error } = await ctx.supabase.from("transactions").update({ estado: "confirmado" }).eq("id", id).select("id");
  if (error) throw new Error(mensajeError(error));
  return { ok: data.length > 0, texto: "Confirmado." };
}

/**
 * Pagar la tarjeta (transferencia banco → tarjeta) confirma su pago fijo pendiente en vez de crear otra
 * transferencia (decisión 58): el pendiente toma el monto, la fecha y la cuenta reales. null = no había pendiente.
 */
export async function confirmarTransferenciaPendiente(
  ctx: Ctx,
  p: { fecha: string; monto: number; account_id: string; cuenta_destino_id: string },
): Promise<{ id: string; texto: string } | null> {
  const { data } = await ctx.supabase
    .from("transactions")
    .select("id, fecha, monto, account_id, cuenta_destino_id, comercio")
    .eq("tipo", "transferencia")
    .eq("estado", "programado")
    .eq("cuenta_destino_id", p.cuenta_destino_id)
    .gte("fecha", sumarDias(p.fecha, -12))
    .lte("fecha", sumarDias(p.fecha, 12))
    .limit(20);
  const t = buscarTransferenciaPendiente(p, (data ?? []) as TransferenciaPendiente[]);
  if (!t) return null;
  const { data: hecho, error } = await ctx.supabase
    .from("transactions")
    .update({ estado: "confirmado", monto: p.monto, fecha: p.fecha, account_id: p.account_id })
    .eq("id", t.id)
    .select("id");
  if (error) throw new Error(mensajeError(error));
  if (!hecho.length) return null;
  const cambio = t.monto !== p.monto ? ` (estaba en ${formatearCOP(t.monto)})` : "";
  return { id: t.id, texto: `Era el pago fijo «${t.comercio || "pago de la tarjeta"}» del ${formatearDia(t.fecha)}: lo marqué como pagado por ${formatearCOP(p.monto)}${cambio}, sin duplicarlo.` };
}
