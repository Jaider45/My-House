import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { FRECUENCIAS } from "@/lib/recurrentes";
import { mesDe, hoy } from "@/lib/fechas";
import { normalizarDescripcion } from "@/lib/importacion";
import { mensajeError, NO_ENCONTRADO, SOLO_LECTURA } from "@/lib/acciones";
import { MAX_LOTE, problemaDelPatron } from "@/lib/configuracion";
import * as config from "@/lib/configuracion/servidor";
import { anotar, hayCupo } from "./acceso";

/**
 * Herramientas del conector de Claude (decisión 61): solo la configuración del hogar —categorías, reglas por
 * comercio, recordatorios, pagos fijos y presupuesto—. No registra movimientos ni responde cifras de gastos.
 * Todo guarda con las mismas funciones de la app (`src/lib/configuracion/servidor.ts`).
 * Lo que es en lote o borra algo va en dos pasos: sin `confirmar` devuelve la vista previa; con `confirmar: true` lo hace.
 */

type Ctx = config.Ctx;

const texto = (t: string, error = false): CallToolResult => ({ content: [{ type: "text", text: t }], ...(error ? { isError: true } : {}) });
const json = (datos: unknown): CallToolResult => texto(JSON.stringify(datos, null, 1));
const VISTA_PREVIA =
  "VISTA PREVIA: todavía no se guardó nada. Muéstrale esto a la persona y, si está de acuerdo, vuelve a llamar la herramienta con los mismos datos y confirmar: true.";
const SIN_CUPO = "El hogar hizo muchos cambios desde Claude en la última hora. Espera un rato y vuelve a intentarlo.";

const id = z.uuid();
const confirmar = z.boolean().optional().describe("false o ausente = solo vista previa; true = hacerlo (después de que la persona lo aprobó).");
const fecha = z.iso.date().describe("AAAA-MM-DD");

/** Escribe con permiso, cupo y registro. */
async function escribir(ctx: Ctx, herramienta: string, accion: () => Promise<{ ok?: string; error?: string }>, resumen: (ok: string) => string): Promise<CallToolResult> {
  if (!ctx.puedeEditar) return texto(`${SOLO_LECTURA} Pídele a un administrador del hogar que te dé el rol de editor.`, true);
  if (!(await hayCupo(ctx))) return texto(SIN_CUPO, true);
  const r = await accion();
  if (r.error || !r.ok) return texto(r.error ?? "No pude guardarlo.", true);
  await anotar(ctx, herramienta, resumen(r.ok));
  return texto(r.ok);
}

async function leerConfiguracion(ctx: Ctx, secciones: Set<string>) {
  const s = ctx.supabase;
  const todo = secciones.size === 0;
  const quiere = (x: string) => todo || secciones.has(x);
  const [categorias, reglas, recordatorios, pagos, cuentas, presupuesto] = await Promise.all([
    s.from("categories").select("id, nombre, clase, tipo, padre_id, es_esencial, excluir_de_costo_vida, archivada").order("nombre"),
    quiere("reglas") ? s.from("merchant_rules").select("id, patron, category_id, ambito, activa").order("patron") : null,
    quiere("recordatorios") ? s.from("reminders").select("id, nombre, fecha, monto, repetir, avisos, canales, avisar_todos, activo").order("fecha") : null,
    quiere("pagos_fijos")
      ? s.from("recurring_rules").select("id, descripcion, monto, tipo, frecuencia, fecha_inicio, proxima_fecha, account_id, category_id, recordar, activa").order("descripcion")
      : null,
    quiere("cuentas") || quiere("pagos_fijos") ? s.from("accounts").select("id, nombre, tipo, entidad, archivada").order("nombre") : null,
    quiere("presupuesto") ? s.from("budgets_goals").select("category_id, monto, mes").eq("tipo", "presupuesto") : null,
  ]);
  const error = [categorias, reglas, recordatorios, pagos, cuentas, presupuesto].find((r) => r?.error)?.error;
  if (error) throw new Error(mensajeError(error));

  const cats = categorias.data ?? [];
  const nombre = new Map(cats.map((c) => [c.id, c.nombre]));
  const ruta = (cid: string | null) => {
    if (!cid) return null;
    const c = cats.find((x) => x.id === cid);
    if (!c) return null;
    return c.padre_id ? `${nombre.get(c.padre_id) ?? "?"} › ${c.nombre}` : c.nombre;
  };
  const mesActual = `${mesDe(hoy())}-01`;
  const salida: Record<string, unknown> = { hogar: ctx.hogar.nombre, tu_rol: ctx.miembro.rol, puedes_editar: ctx.puedeEditar };
  if (quiere("categorias")) {
    salida.categorias = cats
      .filter((c) => !c.padre_id)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        clase: p.clase,
        tipo: p.tipo,
        esencial: p.es_esencial,
        fuera_del_costo_de_vida: p.excluir_de_costo_vida,
        archivada: p.archivada,
        subcategorias: cats
          .filter((h) => h.padre_id === p.id)
          .map((h) => ({ id: h.id, nombre: h.nombre, tipo: h.tipo, esencial: h.es_esencial, archivada: h.archivada })),
      }));
  }
  if (reglas) salida.reglas_por_comercio = (reglas.data ?? []).map((r) => ({ ...r, categoria: ruta(r.category_id) }));
  if (recordatorios) salida.recordatorios = recordatorios.data ?? [];
  if (pagos) {
    const cuenta = new Map((cuentas?.data ?? []).map((c) => [c.id, c.nombre]));
    salida.pagos_fijos = (pagos.data ?? []).map((p) => ({ ...p, cuenta: cuenta.get(p.account_id) ?? null, categoria: ruta(p.category_id) }));
  }
  if (cuentas && quiere("cuentas")) salida.cuentas = (cuentas.data ?? []).filter((c) => !c.archivada).map((c) => ({ id: c.id, nombre: c.nombre, tipo: c.tipo, entidad: c.entidad }));
  if (presupuesto) {
    // Lo de este mes manda sobre lo que se repite (igual que la pantalla Presupuesto).
    const filas = (presupuesto.data ?? []).filter((b) => b.category_id && (b.mes === null || b.mes === mesActual));
    const porCategoria = new Map<string, { monto: number; solo_este_mes: boolean }>();
    for (const b of filas.sort((a, b) => (a.mes ? 1 : 0) - (b.mes ? 1 : 0))) porCategoria.set(b.category_id!, { monto: b.monto, solo_este_mes: b.mes !== null });
    salida.presupuesto_gasto_variable = [...porCategoria].map(([cid, v]) => ({ category_id: cid, categoria: ruta(cid), ...v }));
  }
  return salida;
}

export function registrarHerramientas(servidor: McpServer, ctx: Ctx) {
  // ── Leer ──────────────────────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "ver_configuracion",
    {
      title: "Ver la configuración del hogar",
      description:
        "Categorías (con subcategorías), reglas por comercio, recordatorios, pagos fijos, cuentas y presupuesto de gasto variable del hogar en My House, con sus id. Úsala primero: las demás herramientas piden estos id. No trae movimientos ni saldos. Montos en pesos colombianos enteros.",
      inputSchema: {
        secciones: z
          .array(z.enum(["categorias", "reglas", "recordatorios", "pagos_fijos", "cuentas", "presupuesto"]))
          .optional()
          .describe("Vacío = todo."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ secciones }) => {
      try {
        return json(await leerConfiguracion(ctx, new Set(secciones ?? [])));
      } catch (e) {
        return texto(e instanceof Error ? e.message : "No pude leer la configuración.", true);
      }
    },
  );

  // ── Categorías ────────────────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "guardar_categoria",
    {
      title: "Crear o editar una categoría",
      description:
        "Sin id crea una categoría (con padre_id, una subcategoría). Con id cambia solo los campos que mandes. La clase (gasto o ingreso) y el padre no cambian después de creada.",
      inputSchema: {
        id: id.optional(),
        nombre: z.string().max(60).optional(),
        padre_id: id.optional().describe("Categoría principal, para crear una subcategoría."),
        clase: z.enum(["gasto", "ingreso"]).optional().describe("Obligatoria al crear."),
        tipo: z.enum(["fijo", "variable"]).optional().describe("Fijo = se repite igual cada mes (arriendo); variable = cambia (mercado). Por defecto variable."),
        esencial: z.boolean().optional().describe("Necesaria para vivir: cuenta en el número mínimo del hogar."),
        fuera_del_costo_de_vida: z.boolean().optional().describe("Ahorro, inversión o plata que no es gasto de la casa."),
      },
      annotations: { destructiveHint: false },
    },
    async (a) =>
      escribir(
        ctx,
        "guardar_categoria",
        async () => {
          let base = { nombre: "", clase: a.clase, tipo: "variable" as "fijo" | "variable", es_esencial: false, excluir_de_costo_vida: false, padre_id: a.padre_id ?? null };
          if (a.id) {
            const { data } = await ctx.supabase.from("categories").select("nombre, clase, tipo, es_esencial, excluir_de_costo_vida, padre_id").eq("id", a.id).maybeSingle();
            if (!data) return { error: NO_ENCONTRADO };
            base = data;
          } else if (a.padre_id && !a.clase) {
            const { data } = await ctx.supabase.from("categories").select("clase").eq("id", a.padre_id).maybeSingle();
            if (!data) return { error: "No encontré esa categoría principal." };
            base.clase = data.clase;
          }
          const r = config.esquemaCategoria.safeParse({
            id: a.id,
            padre_id: base.padre_id,
            nombre: a.nombre ?? base.nombre,
            clase: base.clase,
            tipo: a.tipo ?? base.tipo,
            es_esencial: a.esencial ?? base.es_esencial,
            excluir_de_costo_vida: a.fuera_del_costo_de_vida ?? base.excluir_de_costo_vida,
          });
          if (!r.success) return { error: r.error.issues[0].message };
          return config.guardarCategoria(ctx, r.data);
        },
        (ok) => `${a.id ? "Editó" : "Creó"} la categoría${a.nombre ? ` «${a.nombre}»` : ""}. ${ok}`,
      ),
  );

  servidor.registerTool(
    "crear_categorias_en_lote",
    {
      title: "Crear varias categorías de una vez",
      description: `Crea categorías principales y subcategorías (hasta ${MAX_LOTE}). Lo que ya existe con el mismo nombre (sin importar tildes ni mayúsculas) se deja como está. Dos pasos: primero sin confirmar para ver qué es nuevo.`,
      inputSchema: {
        categorias: z
          .array(
            z.object({
              principal: z.string().min(1).max(60).describe("Nombre de la categoría principal (existente o nueva)."),
              subcategoria: z.string().min(1).max(60).optional().describe("Vacío = solo la principal."),
              clase: z.enum(["gasto", "ingreso"]),
              tipo: z.enum(["fijo", "variable"]).default("variable"),
              esencial: z.boolean().default(false),
            }),
          )
          .min(1)
          .max(MAX_LOTE),
        confirmar,
      },
    },
    async ({ categorias, confirmar: si }) => {
      const items = categorias.map((c) => ({ padre: c.principal, nombre: c.subcategoria ?? null, clase: c.clase, tipo: c.tipo, esencial: c.esencial, etiqueta: null }));
      if (!si) {
        const { data } = await ctx.supabase.from("categories").select("id, nombre, clase, padre_id");
        const cats = data ?? [];
        const k = normalizarDescripcion;
        const filas = items.map((i) => {
          const raiz = cats.find((c) => !c.padre_id && c.clase === i.clase && k(c.nombre) === k(i.padre));
          const existe = i.nombre ? !!raiz && cats.some((c) => c.padre_id === raiz.id && k(c.nombre) === k(i.nombre!)) : !!raiz;
          return `${existe ? "Ya existe" : "Nueva"}: ${i.padre}${i.nombre ? ` › ${i.nombre}` : ""} (${i.clase}, ${i.tipo}${i.esencial ? ", esencial" : ""})`;
        });
        return texto(`${VISTA_PREVIA}\n\n${filas.join("\n")}`);
      }
      return escribir(ctx, "crear_categorias_en_lote", () => config.importarCategorias(ctx, items), (ok) => ok);
    },
  );

  servidor.registerTool(
    "archivar_categoria",
    {
      title: "Archivar o reactivar una categoría",
      description:
        "Archivar la esconde de los formularios sin perder su historia (así se «borra» una categoría con movimientos). archivar: false la vuelve a mostrar.",
      inputSchema: { id, archivar: z.boolean() },
    },
    async ({ id: cid, archivar }) =>
      escribir(ctx, "archivar_categoria", () => config.archivarCategoria(ctx, cid, archivar), (ok) => `${archivar ? "Archivó" : "Reactivó"} una categoría. ${ok}`),
  );

  // ── Reglas por comercio ───────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "probar_regla_comercio",
    {
      title: "Probar una regla por comercio",
      description:
        "Sin guardar nada: a qué comercios de los últimos 12 meses aplicaría el patrón, cuántos tienen hoy otra categoría y si otra regla más específica le ganaría. La regla solo categoriza lo que llegue después; no cambia movimientos viejos.",
      inputSchema: { patron: z.string().min(2).max(80), category_id: id.optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ patron, category_id }) => {
      const r = await config.probarReglaComercio(ctx, patron, category_id ?? null);
      return "error" in r ? texto(r.error, true) : json(r.prueba);
    },
  );

  servidor.registerTool(
    "guardar_reglas_comercio",
    {
      title: "Crear o cambiar reglas por comercio",
      description:
        "Cada regla dice: si el comercio contiene el patrón (1 o 2 palabras, sin tildes ni mayúsculas), el movimiento va a esa categoría. Sirve en el asistente, el importador y WhatsApp. Si ya hay una regla con ese patrón, se reemplaza. La categoría debe ser de la misma clase que los movimientos (gasto o ingreso). Dos pasos: primero sin confirmar.",
      inputSchema: {
        reglas: z
          .array(
            z.object({
              id: id.optional().describe("Para cambiar una regla existente."),
              patron: z.string().min(2).max(80).describe("Por ejemplo «exito», «netflix», «edeq». No sirven canales como «nequi» o «pse»."),
              category_id: id,
              ambito: z.enum(["personal", "negocio"]).optional(),
            }),
          )
          .min(1)
          .max(MAX_LOTE),
        confirmar,
      },
    },
    async ({ reglas, confirmar: si }) => {
      const { data } = await ctx.supabase.from("categories").select("id, nombre, archivada");
      const cat = new Map((data ?? []).map((c) => [c.id, c]));
      const problemas = reglas.map((r) => problemaDelPatron(r.patron) ?? (cat.get(r.category_id) ? null : "No encontré esa categoría."));
      const lineas = reglas.map((r, i) => `${problemas[i] ? "✗" : "✓"} «${normalizarDescripcion(r.patron)}» → ${cat.get(r.category_id)?.nombre ?? r.category_id}${problemas[i] ? ` (${problemas[i]})` : ""}`);
      if (!si) return texto(`${VISTA_PREVIA}\n\n${lineas.join("\n")}`);
      if (!ctx.puedeEditar) return texto(SOLO_LECTURA, true);
      if (!(await hayCupo(ctx))) return texto(SIN_CUPO, true);
      const hechas: string[] = [];
      const fallas: string[] = [];
      for (const [i, r] of reglas.entries()) {
        if (problemas[i]) {
          fallas.push(`«${r.patron}»: ${problemas[i]}`);
          continue;
        }
        const res = await config.guardarReglaComercio(ctx, { id: r.id, patron: r.patron, category_id: r.category_id, ...(r.ambito ? { ambito: r.ambito } : {}) });
        if (res.error) fallas.push(`«${r.patron}»: ${res.error}`);
        else hechas.push(normalizarDescripcion(r.patron));
      }
      if (hechas.length) await anotar(ctx, "guardar_reglas_comercio", `Guardó ${hechas.length} regla(s): ${hechas.join(", ")}`);
      return texto([hechas.length ? `Guardé ${hechas.length} regla(s): ${hechas.join(", ")}.` : "", fallas.length ? `No guardé: ${fallas.join("; ")}` : ""].filter(Boolean).join("\n"), !hechas.length);
    },
  );

  servidor.registerTool(
    "pausar_regla_comercio",
    { title: "Pausar o activar una regla por comercio", inputSchema: { id, activa: z.boolean() } },
    async ({ id: rid, activa }) => escribir(ctx, "pausar_regla_comercio", () => config.cambiarReglaComercio(ctx, rid, activa), (ok) => ok),
  );

  servidor.registerTool(
    "eliminar_regla_comercio",
    { title: "Eliminar una regla por comercio", description: "Dos pasos: primero sin confirmar.", inputSchema: { id, confirmar }, annotations: { destructiveHint: true } },
    async ({ id: rid, confirmar: si }) => {
      if (!si) {
        const { data } = await ctx.supabase.from("merchant_rules").select("patron, categories(nombre)").eq("id", rid).maybeSingle();
        if (!data) return texto(NO_ENCONTRADO, true);
        return texto(`${VISTA_PREVIA}\n\nSe eliminará la regla «${data.patron}» → ${(data.categories as { nombre: string } | null)?.nombre ?? "?"}. Los movimientos ya registrados no cambian.`);
      }
      return escribir(ctx, "eliminar_regla_comercio", () => config.eliminarReglaComercio(ctx, rid), (ok) => ok);
    },
  );

  // ── Recordatorios ─────────────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "guardar_recordatorio",
    {
      title: "Crear o editar un recordatorio",
      description:
        "Un recordatorio avisa de un pago que no es fijo cada mes (impuesto predial, SOAT, matrícula). Para lo que se paga igual cada mes usa guardar_pago_fijo. Sin id crea; con id cambia solo lo que mandes.",
      inputSchema: {
        id: id.optional(),
        nombre: z.string().max(80).optional(),
        fecha: fecha.optional().describe("Día del pago (AAAA-MM-DD). Obligatoria al crear."),
        monto: z.number().int().min(0).optional().describe("Pesos; 0 o ausente = sin monto."),
        repetir: z.enum(["una_vez", "mensual", "anual"]).optional(),
        avisos: z.array(z.number().int()).optional().describe("Días antes para avisar: 0, 1, 3, 7, 14 o 30. Por defecto [3]."),
        canales: z.array(z.enum(["correo", "whatsapp", "notificacion"])).optional().describe("Por defecto [\"correo\"]."),
        avisar_a_todos: z.boolean().optional().describe("Avisar a todos los que registran en el hogar (por defecto sí)."),
      },
    },
    async (a) =>
      escribir(
        ctx,
        "guardar_recordatorio",
        async () => {
          let base: Omit<config.DatosRecordatorio, "id"> = { nombre: "", fecha: "", monto: null, repetir: "una_vez", avisos: [3], canales: ["correo"], avisar_todos: true };
          if (a.id) {
            const { data } = await ctx.supabase.from("reminders").select("nombre, fecha, monto, repetir, avisos, canales, avisar_todos").eq("id", a.id).maybeSingle();
            if (!data) return { error: NO_ENCONTRADO };
            base = data as typeof base;
          }
          const r = config.esquemaRecordatorio.safeParse({
            id: a.id,
            nombre: a.nombre ?? base.nombre,
            fecha: a.fecha ?? base.fecha,
            monto: a.monto ?? base.monto,
            repetir: a.repetir ?? base.repetir,
            avisos: a.avisos ?? base.avisos,
            canales: a.canales ?? base.canales,
            avisar_todos: a.avisar_a_todos ?? base.avisar_todos,
          });
          if (!r.success) return { error: r.error.issues[0].message };
          return config.guardarRecordatorio(ctx, r.data);
        },
        (ok) => `${a.id ? "Editó" : "Creó"} el recordatorio${a.nombre ? ` «${a.nombre}»` : ""}. ${ok}`,
      ),
  );

  servidor.registerTool(
    "pausar_recordatorio",
    {
      title: "Pausar o activar un recordatorio",
      description: "tipo «recordatorio» para un recordatorio; «pago_fijo» para el aviso de un pago fijo (no pausa el pago, solo su aviso).",
      inputSchema: { tipo: z.enum(["recordatorio", "pago_fijo"]), id, activo: z.boolean() },
    },
    async ({ tipo, id: rid, activo }) =>
      escribir(ctx, "pausar_recordatorio", () => config.cambiarRecordatorio(ctx, tipo === "pago_fijo" ? "regla" : "recordatorio", rid, activo), (ok) => ok),
  );

  servidor.registerTool(
    "eliminar_recordatorio",
    { title: "Eliminar un recordatorio", description: "Dos pasos: primero sin confirmar.", inputSchema: { id, confirmar }, annotations: { destructiveHint: true } },
    async ({ id: rid, confirmar: si }) => {
      if (!si) {
        const { data } = await ctx.supabase.from("reminders").select("nombre, fecha").eq("id", rid).maybeSingle();
        if (!data) return texto(NO_ENCONTRADO, true);
        return texto(`${VISTA_PREVIA}\n\nSe eliminará el recordatorio «${data.nombre}» del ${data.fecha}.`);
      }
      return escribir(ctx, "eliminar_recordatorio", () => config.eliminarRecordatorio(ctx, rid), (ok) => ok);
    },
  );

  // ── Pagos fijos ───────────────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "guardar_pago_fijo",
    {
      title: "Crear o editar un pago fijo",
      description:
        "Un pago (o ingreso) que se repite: arriendo, servicios, colegio, salario. Cuenta en el presupuesto y el costo de vida, y se programa en Movimientos 7 días antes para confirmarlo. Sin id crea; con id cambia solo lo que mandes (se reprograma desde hoy). Para pagar una tarjeta de crédito no uses esto: se maneja en Cuentas.",
      inputSchema: {
        id: id.optional(),
        descripcion: z.string().max(120).optional(),
        monto: z.number().int().positive().optional().describe("Pesos enteros."),
        tipo: z.enum(["gasto", "ingreso"]).optional().describe("Por defecto gasto."),
        account_id: id.optional().describe("Cuenta de donde sale (o a donde entra). Obligatoria al crear."),
        category_id: id.optional().describe("Obligatoria al crear; de la misma clase que el tipo."),
        frecuencia: z.enum(FRECUENCIAS).optional().describe("Por defecto mensual."),
        fecha_inicio: fecha.optional().describe("Primera fecha de pago; las siguientes salen de ella (día 31 no se corre)."),
        recordar: z.boolean().optional().describe("Avisar 3 días antes. Por defecto sí."),
      },
    },
    async (a) =>
      escribir(
        ctx,
        "guardar_pago_fijo",
        async () => {
          let base: Partial<config.DatosPagoFijo> = { tipo: "gasto", frecuencia: "mensual", recordar: true, fecha_inicio: hoy() };
          if (a.id) {
            const { data } = await ctx.supabase
              .from("recurring_rules")
              .select("descripcion, monto, tipo, account_id, category_id, frecuencia, fecha_inicio, recordar")
              .eq("id", a.id)
              .maybeSingle();
            if (!data) return { error: NO_ENCONTRADO };
            base = { ...data, category_id: data.category_id ?? undefined, tipo: data.tipo as "gasto" | "ingreso" };
          }
          const r = config.esquemaPagoFijo.safeParse({ ...base, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) });
          if (!r.success) return { error: r.error.issues[0].message };
          return config.guardarPagoFijo(ctx, r.data);
        },
        (ok) => `${a.id ? "Editó" : "Creó"} el pago fijo${a.descripcion ? ` «${a.descripcion}»` : ""}. ${ok}`,
      ),
  );

  servidor.registerTool(
    "pausar_pago_fijo",
    {
      title: "Pausar o reactivar un pago fijo",
      description: "Pausar quita sus pagos programados desde hoy (lo ya confirmado queda); reactivar lo programa de nuevo.",
      inputSchema: { id, activo: z.boolean() },
    },
    async ({ id: pid, activo }) => escribir(ctx, "pausar_pago_fijo", () => config.cambiarEstadoPagoFijo(ctx, pid, activo), (ok) => ok),
  );

  servidor.registerTool(
    "eliminar_pago_fijo",
    {
      title: "Eliminar un pago fijo",
      description: "Borra la regla y sus pagos programados pendientes; los pagos ya confirmados quedan como historia. Dos pasos: primero sin confirmar.",
      inputSchema: { id, confirmar },
      annotations: { destructiveHint: true },
    },
    async ({ id: pid, confirmar: si }) => {
      if (!si) {
        const { data } = await ctx.supabase.from("recurring_rules").select("descripcion, monto, frecuencia").eq("id", pid).maybeSingle();
        if (!data) return texto(NO_ENCONTRADO, true);
        return texto(`${VISTA_PREVIA}\n\nSe eliminará el pago fijo «${data.descripcion}» (${data.frecuencia}, $ ${data.monto.toLocaleString("es-CO")}) y sus pagos pendientes.`);
      }
      return escribir(ctx, "eliminar_pago_fijo", () => config.eliminarPagoFijo(ctx, pid), (ok) => ok);
    },
  );

  // ── Presupuesto ───────────────────────────────────────────────────────────────────────────────────────────────
  servidor.registerTool(
    "guardar_presupuesto",
    {
      title: "Fijar el presupuesto de gasto variable",
      description:
        "Monto mensual de gasto variable por categoría (mercado, transporte, salidas). Los pagos fijos ya suman solos al presupuesto de su categoría: aquí va solo lo variable. 0 lo quita. Por defecto se repite cada mes; solo_mes (AAAA-MM) lo deja solo para ese mes. Dos pasos: primero sin confirmar.",
      inputSchema: {
        presupuesto: z.array(z.object({ category_id: id, monto: z.number().int().min(0) })).min(1).max(MAX_LOTE),
        solo_mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
        confirmar,
      },
    },
    async ({ presupuesto, solo_mes, confirmar: si }) => {
      if (!si) {
        const { data } = await ctx.supabase.from("categories").select("id, nombre");
        const nombre = new Map((data ?? []).map((c) => [c.id, c.nombre]));
        const lineas = presupuesto.map((p) => `${nombre.get(p.category_id) ?? "Categoría desconocida"}: ${p.monto ? `$ ${p.monto.toLocaleString("es-CO")} al mes` : "quitar"}`);
        return texto(`${VISTA_PREVIA}\n\n${solo_mes ? `Solo para ${solo_mes}` : "Se repite cada mes"}:\n${lineas.join("\n")}`);
      }
      return escribir(ctx, "guardar_presupuesto", () => config.guardarPresupuesto(ctx, { items: presupuesto, soloMes: solo_mes ?? null }), (ok) => `${ok} (${presupuesto.length} categoría(s))`);
    },
  );
}

export const INSTRUCCIONES = `Conector de My House, la app de finanzas del hogar (Colombia, pesos COP enteros).
Sirve para organizar la configuración: categorías, reglas por comercio, recordatorios, pagos fijos y presupuesto.
No registra movimientos ni da cifras de gastos (eso se hace en la app).
1. Empieza con ver_configuracion para conocer lo que existe y sus id.
2. Antes de cambios en lote o de borrar, llama sin confirmar, muestra la vista previa a la persona y espera su sí.
3. Explica en español sencillo y tutea.`;
