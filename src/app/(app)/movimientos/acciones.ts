"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenerContexto } from "@/lib/sesion";
import { trmDelHogar } from "@/lib/trm/servidor";
import { dolaresAPesos, formatearTrm } from "@/lib/trm";
import { idDe, mensajeError, NO_ENCONTRADO, SOLO_LECTURA, type Estado } from "@/lib/acciones";
import { movimientoDesdeFormulario } from "@/lib/ingesta";
import { formatearCOP } from "@/lib/dinero";
import { hoy, mesDe } from "@/lib/fechas";
import { restoDelPresupuesto } from "@/lib/presupuesto/servidor";
import { z } from "zod";
import { aplicarPar, conciliar, confirmarPendiente, confirmarTransferenciaPendiente } from "@/lib/conciliacion/servidor";
import type { Movimiento } from "@/lib/ingesta";
import { aprenderCategorias } from "@/lib/categorizacion/servidor";
import { sincronizarPagosTarjeta } from "@/lib/conciliacion/tarjetas-servidor";

type Ctx = Awaited<ReturnType<typeof obtenerContexto>>;

/**
 * Registro nuevo: si es un pago fijo pendiente (o la cuota pendiente de la deuda elegida), lo confirma en vez de
 * crear otro. Devuelve la frase para la familia, o null si no había par.
 */
async function confirmarSiEsPendiente(ctx: Ctx, m: Movimiento, client_id: string | null = null): Promise<string | null> {
  if (!ctx.puedeEditar || m.estado !== "confirmado") return null;
  if (m.tipo === "transferencia") {
    // Pagar la tarjeta confirma su pago fijo pendiente (decisión 58).
    if (!m.cuenta_destino_id) return null;
    const r = await confirmarTransferenciaPendiente(ctx, { fecha: m.fecha, monto: m.monto, account_id: m.account_id, cuenta_destino_id: m.cuenta_destino_id });
    return r?.texto ?? null;
  }
  const par = await conciliar(ctx, { tipo: m.tipo, fecha: m.fecha, monto: m.monto, category_id: m.category_id, comercio: m.comercio, debt_id: m.debt_id }, { soloPendientes: true });
  if (!par) return null;
  const r = await aplicarPar(ctx, par, { monto: m.monto, fecha: m.fecha, account_id: m.account_id, category_id: m.category_id, debt_id: m.debt_id, client_id, tax_tag_id: m.tax_tag_id });
  return r.texto;
}

/** Tras guardar: el pago fijo de las tarjetas sigue al extracto (decisión 59), y se vacía la caché. */
async function refrescar(ctx?: Ctx) {
  if (ctx?.puedeEditar) await sincronizarPagosTarjeta(ctx.supabase, hoy(), [ctx.hogar.id]);
  revalidatePath("/movimientos");
  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath("/recurrentes");
  revalidatePath("/deudas");
}

export async function guardarMovimiento(_: Estado, datos: FormData): Promise<Estado> {
  const r = movimientoDesdeFormulario(datos);
  if (!r.ok) return { error: r.error };
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: "Tu rol es de solo lectura." };

  const id = String(datos.get("id") ?? "");
  // Al editar se conserva el origen; guardar a mano un programado lo confirma.
  const m = r.movimiento;
  const cambios = {
    tipo: m.tipo,
    fecha: m.fecha,
    monto: m.monto,
    account_id: m.account_id,
    cuenta_destino_id: m.cuenta_destino_id,
    category_id: m.category_id,
    member_id: m.member_id,
    tax_tag_id: m.tax_tag_id,
    debt_id: m.debt_id,
    comercio: m.comercio,
    nota: m.nota,
    ambito: m.ambito,
    cuotas: m.cuotas,
    estado: "confirmado" as const,
  };
  let confirmado: string | null = null;
  if (!id) {
    try {
      confirmado = await confirmarSiEsPendiente(ctx, m);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No pude guardarlo." };
    }
  }
  const { error } = confirmado
    ? { error: null }
    : id
    ? await ctx.supabase.from("transactions").update(cambios).eq("id", id)
    : await ctx.supabase.from("transactions").insert({ ...r.movimiento, household_id: ctx.hogar.id });
  if (error) return { error: mensajeError(error) };

  // Clasificar de una vez lo importado sin categoría del mismo comercio.
  if (id && datos.get("aplicar_similares") === "on" && m.comercio && m.category_id) {
    await ctx.supabase
      .from("transactions")
      .update({ category_id: m.category_id })
      .is("category_id", null)
      .eq("tipo", m.tipo)
      .eq("comercio", m.comercio);
  }
  // Corregir la categoría enseña: la próxima vez ese comercio sale con ella (importador y «Categorizar»).
  if (id && m.comercio && m.category_id && m.tipo !== "transferencia") {
    await aprenderCategorias(ctx, [{ descripcion: m.comercio, category_id: m.category_id }]);
  }
  await refrescar(ctx);
  redirect(`/movimientos?mes=${mesDe(r.movimiento.fecha)}`);
}

/** Registro rápido: guarda y se queda en la pantalla para el siguiente. */
export async function registrarRapido(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeRegistrar) return { error: "Tu rol es de solo lectura." };
  // El rol Familiar solo registra gastos (la base también lo exige).
  if (!ctx.puedeEditar && datos.get("tipo") !== "gasto") return { error: "Tu rol solo registra gastos." };
  // Pago en dólares: se convierte en el servidor con la TRM del hogar y queda anotado en la nota.
  const usd = Number(String(datos.get("usd") ?? "").replace(",", "."));
  if (datos.get("usd") !== null && String(datos.get("usd")).trim() !== "") {
    if (!(usd > 0 && usd < 1e9)) return { error: "Escribe el valor en dólares." };
    const trm = await trmDelHogar(ctx);
    if (!trm) return { error: "Aún no hay TRM para convertir. Escribe el valor en pesos." };
    datos.set("monto", String(dolaresAPesos(usd, trm.valor)));
    const nota = String(datos.get("nota") ?? "").trim();
    datos.set("nota", `${nota ? `${nota} · ` : ""}US$ ${usd.toLocaleString("es-CO", { maximumFractionDigits: 2 })} a TRM ${formatearTrm(trm.valor)}`);
  }
  datos.set("member_id", ctx.miembro.id);
  // «Guardar sin categoría»: entra a Movimientos → Por revisar, que lista lo que tiene concepto y no categoría.
  const sinCategoria = datos.get("revisar_despues") === "1" && !String(datos.get("category_id") ?? "");
  if (sinCategoria && !String(datos.get("comercio") ?? "").trim()) datos.set("comercio", "Sin detalle");
  const r = movimientoDesdeFormulario(datos);
  if (!r.ok) return { error: r.error };
  // Clave que generó el dispositivo: si este mismo registro ya llegó (la respuesta se perdió y la cola lo reenvió),
  // la restricción única lo rechaza y se responde como guardado, sin duplicarlo.
  const clave = String(datos.get("clave") ?? "");
  const client_id = z.uuid().safeParse(clave).success ? clave : null;
  try {
    const texto = await confirmarSiEsPendiente(ctx, r.movimiento, client_id);
    if (texto) {
      await refrescar(ctx);
      return { ok: texto };
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pude guardarlo." };
  }
  // Lo que tardó en el navegador (solo para métricas; un registro reenviado desde la cola no se mide).
  const ms = Number(datos.get("duracion_ms"));
  const registro_ms = Number.isInteger(ms) && ms > 0 && ms <= 600_000 && !datos.get("en_cola") ? ms : null;
  const { error } = await ctx.supabase.from("transactions").insert({ ...r.movimiento, household_id: ctx.hogar.id, client_id, registro_ms });
  const listo = `${r.movimiento.tipo === "ingreso" ? "Ingreso" : "Gasto"} de ${formatearCOP(r.movimiento.monto)} guardado.`;
  if (error?.code === "23505" && client_id && error.message.includes("transactions_client_id_unico")) return { ok: listo };
  if (error) return { error: mensajeError(error) };
  await refrescar(ctx);
  if (sinCategoria) return { ok: `${listo} Quedó en «Por revisar» para ponerle categoría después.` };
  const resto = r.movimiento.tipo === "gasto" && r.movimiento.estado === "confirmado" ? await restoDelPresupuesto(ctx, r.movimiento) : null;
  return { ok: resto ? `${listo} ${resto}` : listo };
}


export async function eliminarMovimiento(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  const { data, error } = await ctx.supabase.from("transactions").delete().eq("id", id).select("fecha").maybeSingle();
  if (error) return { error: mensajeError(error) };
  if (!data) return { error: NO_ENCONTRADO };
  await refrescar(ctx);
  redirect(`/movimientos?mes=${mesDe(data.fecha)}`);
}

export async function confirmarMovimiento(_: Estado, datos: FormData): Promise<Estado> {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return { error: SOLO_LECTURA };
  const id = idDe(datos);
  if (!id) return { error: NO_ENCONTRADO };
  try {
    const r = await confirmarPendiente(ctx, id);
    if (!r.ok) return { error: NO_ENCONTRADO };
    await refrescar(ctx);
    return { ok: r.texto };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No pude confirmarlo." };
  }
}
