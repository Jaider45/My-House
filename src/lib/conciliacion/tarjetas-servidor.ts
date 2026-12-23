import type { Servicio } from "@/lib/supabase/servicio";
import { sumarDias } from "@/lib/fechas";
import { estadoTarjeta, ultimoCorte, type Diferida, type EstadoTarjeta, type MovTarjeta } from "./tarjeta";

/**
 * Estado del extracto de cada tarjeta (decisión 58) y el pago fijo de la tarjeta igual al extracto (decisión 59).
 * Recibe el cliente: con la sesión de la persona (RLS) o el del cron (service_role, filtrado por `hogares`).
 */

type Tarjeta = { id: string; dia_corte: number | null; dia_pago: number | null };

/** Cuánto pagar de cada tarjeta con día de corte: movimientos desde el corte y compras a cuotas. */
export async function estadosDeTarjetas(db: Servicio, tarjetas: Tarjeta[], saldo: Map<string, number>, fecha: string): Promise<Map<string, EstadoTarjeta>> {
  const extracto = new Map<string, EstadoTarjeta>();
  const conCorte = tarjetas.filter((c) => c.dia_corte);
  if (!conCorte.length) return extracto;
  const desde = conCorte.map((c) => ultimoCorte(c.dia_corte!, fecha)).sort()[0];
  const ids = conCorte.map((c) => c.id).join(",");
  const [{ data: recientes }, { data: cuotas }] = await Promise.all([
    db
      .from("transactions")
      .select("fecha, monto, tipo, account_id, cuenta_destino_id")
      .eq("estado", "confirmado")
      .gt("fecha", desde)
      .or(`account_id.in.(${ids}),cuenta_destino_id.in.(${ids})`)
      .limit(5000),
    // Compras a cuotas de los últimos 4 años (48 cuotas como máximo).
    db
      .from("transactions")
      .select("fecha, monto, cuotas, account_id")
      .eq("estado", "confirmado")
      .eq("tipo", "gasto")
      .gt("cuotas", 1)
      .gte("fecha", sumarDias(fecha, -4 * 366))
      .in("account_id", conCorte.map((c) => c.id))
      .limit(2000),
  ]);
  for (const c of conCorte) {
    const movs: MovTarjeta[] = (recientes ?? []).flatMap((m) =>
      m.cuenta_destino_id === c.id
        ? [{ fecha: m.fecha, efecto: m.monto }]
        : m.account_id === c.id
          ? [{ fecha: m.fecha, efecto: m.tipo === "ingreso" ? m.monto : -m.monto }]
          : [],
    );
    const diferidas: Diferida[] = (cuotas ?? []).filter((d) => d.account_id === c.id).map((d) => ({ fecha: d.fecha, monto: d.monto, cuotas: d.cuotas }));
    const e = estadoTarjeta({ saldo: saldo.get(c.id) ?? 0, dia_corte: c.dia_corte, dia_pago: c.dia_pago }, movs, fecha, diferidas);
    if (e) extracto.set(c.id, e);
  }
  return extracto;
}

/**
 * El pago fijo de una tarjeta (transferencia programada hacia ella) cobra lo que dice el extracto, no un monto fijo:
 * el pendiente del periodo del último corte toma «por pagar» (si es mayor que 0). Devuelve cuántos cambió. Nunca
 * rompe a quien lo llama.
 */
export async function sincronizarPagosTarjeta(db: Servicio, fecha: string, hogares?: string[]): Promise<number> {
  try {
    let q = db.from("accounts").select("id, household_id, dia_corte, dia_pago").eq("tipo", "tarjeta").eq("archivada", false).not("dia_corte", "is", null);
    if (hogares) q = q.in("household_id", hogares);
    const { data: tarjetas } = await q;
    if (!tarjetas?.length) return 0;
    const ids = tarjetas.map((t) => t.id);
    const { data: pendientes } = await db
      .from("transactions")
      .select("id, monto, fecha, cuenta_destino_id")
      .eq("estado", "programado")
      .eq("tipo", "transferencia")
      .not("recurring_rule_id", "is", null)
      .in("cuenta_destino_id", ids)
      .gte("fecha", sumarDias(fecha, -45));
    if (!pendientes?.length) return 0;
    const conPendiente = tarjetas.filter((t) => pendientes.some((p) => p.cuenta_destino_id === t.id));
    const { data: saldos } = await db.from("account_balances").select("account_id, saldo").in("account_id", conPendiente.map((t) => t.id));
    const saldo = new Map((saldos ?? []).map((s) => [s.account_id!, s.saldo ?? 0]));
    const estados = await estadosDeTarjetas(db, conPendiente, saldo, fecha);
    let cambiados = 0;
    for (const p of pendientes) {
      const e = estados.get(p.cuenta_destino_id!);
      if (!e || !e.porPagar || p.monto === e.porPagar) continue;
      // Solo el pago del extracto que cerró en ese corte: después del corte y hasta 10 días tras el límite.
      const hasta = sumarDias(e.limite ?? sumarDias(e.corte, 30), 10);
      if (p.fecha <= e.corte || p.fecha > hasta) continue;
      const { data } = await db.from("transactions").update({ monto: e.porPagar }).eq("id", p.id).eq("estado", "programado").select("id");
      cambiados += data?.length ?? 0;
    }
    return cambiados;
  } catch {
    return 0;
  }
}
