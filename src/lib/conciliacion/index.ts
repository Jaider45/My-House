import { normalizarDescripcion } from "@/lib/importacion";
import { CANALES } from "@/lib/comprobantes";
import { cuentasMencionadas, esPagoTarjeta, pareceEntrePropias, tarjetaDelPago, type CuentaPropia } from "./propias";

/**
 * Conciliación: decide si un pago que llega (comprobante del asistente, registro a mano, abono a una deuda) es el
 * mismo que ya está en la base, para no duplicarlo. Puro, sin base: las acciones traen los candidatos.
 *
 * - **Mismo movimiento**: igual tipo y monto a ±2 días (la regla de siempre del asistente).
 * - **Pago fijo pendiente** (programado): el pago lo confirma. Coincide por la regla o la deuda que dijo la familia
 *   (±20 días, cualquier monto), por la misma deuda (±10 días, monto ±25 %: los intereses cambian la cuota), por el
 *   nombre (±10 días, monto ±15 %), por la categoría con el mismo monto (±10 días, ±2 %) o por la misma categoría
 *   principal con monto parecido (±10 días, ±15 %).
 * - **Abono sin deuda**: un gasto ya registrado con el mismo monto (±5 días) y sin deuda se liga a la deuda.
 */

export type Candidato = {
  id: string;
  fecha: string;
  monto: number;
  tipo: "gasto" | "ingreso" | "transferencia";
  estado: "confirmado" | "programado";
  category_id: string | null;
  debt_id: string | null;
  recurring_rule_id: string | null;
  comercio: string | null;
  /** Categoría principal (la raíz del árbol): «Vivienda» para «Vivienda › Arriendo». La llena el servidor. */
  raiz?: string | null;
};

export type Pago = {
  tipo: "gasto" | "ingreso" | "transferencia";
  fecha: string;
  monto: number;
  category_id: string | null;
  comercio: string | null;
  /** Deuda que se está pagando (la eligió la familia o la leyó el asistente). */
  debt_id?: string | null;
  /** Pago fijo que la familia o el asistente dijo que es. */
  recurring_rule_id?: string | null;
  raiz?: string | null;
};

export type Par = {
  candidato: Candidato;
  /** mismo = ya estaba registrado; pago_fijo = confirma un pendiente; ligar_deuda = el registrado pasa a ser abono. */
  motivo: "mismo" | "pago_fijo" | "ligar_deuda";
};

/** Días para buscar candidatos en la base (el máximo de las reglas). */
export const VENTANA_DIAS = 20;

const dia = (f: string) => Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)) - 1, Number(f.slice(8, 10))) / 86_400_000;
export const diasEntre = (a: string, b: string) => Math.abs(dia(a) - dia(b));
const relativa = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b, 1);

/** Palabras que no distinguen un pago de otro. */
const VACIAS = new Set([
  ..."pago pagos cuota abono compra transferencia transf envio enviado recibido para del los las por con sas ltda".split(" "),
  ...CANALES.split(" "),
]);
const palabras = (t: string | null) => new Set(normalizarDescripcion(t ?? "").split(" ").filter((p) => p.length >= 4 && !VACIAS.has(p) && !/^\d+$/.test(p)));

/** Dos descripciones hablan de lo mismo si comparten al menos una palabra significativa («Cuota Bancolombia» ~ «BANCOLOMBIA PSE»). */
export function similares(a: string | null, b: string | null): boolean {
  const x = palabras(a);
  if (!x.size) return false;
  for (const p of palabras(b)) if (x.has(p)) return true;
  return false;
}

/** ¿El pago confirma este pendiente? Devuelve el puntaje (menor = mejor) o null. */
export function puntajePendiente(p: Pago, c: Candidato): number | null {
  const d = diasEntre(p.fecha, c.fecha);
  const r = relativa(p.monto, c.monto);
  if (p.debt_id && c.debt_id && p.debt_id !== c.debt_id) return null;
  if (p.recurring_rule_id && c.recurring_rule_id === p.recurring_rule_id && d <= 20) return d / 10;
  if (p.debt_id && c.debt_id === p.debt_id && d <= 20 && r <= 0.5) return d / 10 + r;
  if (d > 10) return null;
  if (p.debt_id && c.debt_id === p.debt_id && r <= 0.25) return d + r * 30;
  if (similares(p.comercio, c.comercio) && r <= 0.15) return d + r * 30;
  if (p.category_id && c.category_id === p.category_id && r <= 0.02) return d + r * 30 + 1;
  // La misma familia de categorías («Vivienda» y «Vivienda › Arriendo») con monto parecido: quien registra a mano
  // suele elegir la principal, y el pago fijo vive en la hija.
  if (p.raiz && c.raiz === p.raiz && r <= 0.15) return d + r * 30 + 1.5;
  if (p.monto === c.monto && d <= 2) return d + 2;
  return null;
}

/** ¿Es el mismo movimiento ya confirmado (o el abono que la deuda necesita)? */
function puntajeConfirmado(p: Pago, c: Candidato): { puntaje: number; motivo: Par["motivo"] } | null {
  const d = diasEntre(p.fecha, c.fecha);
  if (p.debt_id && c.debt_id && p.debt_id !== c.debt_id) return null;
  if (p.monto === c.monto && d <= 2) return { puntaje: d + (p.debt_id && !c.debt_id ? 0.5 : 0), motivo: p.debt_id && !c.debt_id ? "ligar_deuda" : "mismo" };
  // Ya importado del extracto con un texto que no dice a quién («TRANSFERENCIA NEQUI»): la captura llega con el
  // nombre, y el banco pudo asentarlo hasta 5 días después.
  if (p.monto === c.monto && d <= 5 && c.comercio && !palabras(c.comercio).size && palabras(p.comercio).size && !p.debt_id) return { puntaje: d + 1, motivo: "mismo" };
  if (p.debt_id && c.debt_id === p.debt_id && relativa(p.monto, c.monto) <= 0.02 && d <= 5) return { puntaje: d, motivo: "mismo" };
  if (p.debt_id && !c.debt_id && p.monto === c.monto && d <= 5 && (c.category_id === p.category_id || !c.category_id || similares(p.comercio, c.comercio))) {
    return { puntaje: d + 1, motivo: "ligar_deuda" };
  }
  return null;
}

/**
 * El movimiento existente que ya representa este pago, o null si hay que crearlo. Con `soloPendientes` (registro a
 * mano) no se miran los confirmados: dos cafés del mismo valor el mismo día son dos gastos.
 */
export function buscarPar(p: Pago, candidatos: Candidato[], o: { soloPendientes?: boolean } = {}): Par | null {
  let mejor: { par: Par; puntaje: number } | null = null;
  for (const c of candidatos) {
    if (c.tipo !== p.tipo) continue;
    let par: Par | null = null;
    let puntaje: number | null = null;
    if (c.estado === "programado") {
      puntaje = puntajePendiente(p, c);
      if (puntaje != null) par = { candidato: c, motivo: "pago_fijo" };
    } else if (!o.soloPendientes) {
      const x = puntajeConfirmado(p, c);
      if (x) {
        puntaje = x.puntaje;
        par = { candidato: c, motivo: x.motivo };
      }
    }
    if (par && puntaje != null && (!mejor || puntaje < mejor.puntaje)) mejor = { par, puntaje };
  }
  return mejor?.par ?? null;
}

/**
 * Al marcar un pago fijo como pagado: el movimiento ya registrado (comprobante, a mano, importado) que es ese mismo
 * pago, para unirlos en vez de tener dos. Solo confirmados que no vienen de otro pago fijo.
 */
export function buscarRegistrado(pendiente: Candidato, confirmados: Candidato[]): Candidato | null {
  let mejor: { c: Candidato; puntaje: number } | null = null;
  for (const c of confirmados) {
    if (c.id === pendiente.id || c.estado !== "confirmado" || c.recurring_rule_id || c.tipo !== pendiente.tipo) continue;
    const puntaje = puntajePendiente({ ...c, recurring_rule_id: null }, pendiente);
    if (puntaje != null && (!mejor || puntaje < mejor.puntaje)) mejor = { c, puntaje };
  }
  return mejor?.c ?? null;
}

// ───────────────────────────── extractos (importador) ─────────────────────────────

/** Movimiento de la base visto por el importador: lo de la cuenta del extracto y lo no importado de las demás. */
export type Registrado = Candidato & {
  account_id: string;
  cuenta_destino_id: string | null;
  import_hash: string | null;
  /** Huella del lado que entra de una transferencia (decisión 58). */
  import_hash_destino?: string | null;
  origen: string;
};

/** Fila del extracto ya leída (ver `leerFilas`). */
export type FilaExtracto = { fecha: string; monto: number; tipo: "gasto" | "ingreso"; descripcion: string };

/**
 * - `duplicado`: la huella ya está en la cuenta (ya se importó).
 * - `registrado`: es un movimiento que la familia ya registró (captura, a mano, WhatsApp): se **une** —queda el
 *   nombre que puso la familia («Juan Pérez») y el extracto le da la huella y el texto del banco—.
 * - `pago_fijo`: confirma el pago fijo pendiente con el monto y la fecha del banco.
 * - `propia`: plata entre cuentas de la familia (pago de la tarjeta, del banco al Nequi propio): se guarda como
 *   transferencia, no como gasto ni ingreso. Con `par`, el otro lado ya estaba importado y se une con él.
 * - `posible`: se parece a uno registrado pero hay dudas (otra cuenta, otro nombre): decide la persona.
 * - `nuevo`: no estaba.
 */
export type Clasificacion = "nuevo" | "duplicado" | "registrado" | "pago_fijo" | "propia" | "posible";
export type Emparejado = {
  estado: Clasificacion;
  /** El movimiento existente con que se une (registrado, pago_fijo, propia) o se podría unir (posible). */
  par?: { id: string; comercio: string | null; fecha: string; monto: number; programado: boolean };
  /** `propia`: la otra cuenta de la familia (adonde va o de donde viene). `segura` = no hubo que adivinar entre varias. */
  cuenta?: { id: string; nombre: string; segura: boolean };
  /** `nuevo` con un texto que nombra una cuenta propia («TRANSFERENCIA NEQUI» y la familia tiene Nequi): ¿fue a esa? */
  sugerida?: { id: string; nombre: string };
};

/** Cuentas y nombres de la familia, para reconocer la plata que se mueve entre sus propias cuentas. */
export type Propias = { cuentas?: CuentaPropia[]; nombres?: string[] };

/** El banco asienta el mismo día o después (fines de semana, festivos, PSE): hasta 5 días tarde, 2 antes. */
const ANTES = 2;
const DESPUES = 5;
/** Entre cuentas propias los dos lados se asientan casi juntos (Nequi al instante, PSE al día siguiente). */
const ENTRE_PROPIAS = 3;

/** Días que el banco asentó después del registro (negativo = antes). */
const retraso = (banco: string, registro: string) => dia(banco) - dia(registro);

/** ¿El movimiento existente sale (gasto) o entra (ingreso) por esta cuenta? Las transferencias cuentan por lado. */
function sentidoEn(e: Registrado, cuentaId: string): "gasto" | "ingreso" | null {
  if (e.tipo !== "transferencia") return e.tipo;
  if (e.account_id === cuentaId) return "gasto";
  if (e.cuenta_destino_id === cuentaId) return "ingreso";
  return null;
}

/** ¿Sigue sin conciliar por el lado de esta cuenta? Una transferencia tiene una huella por lado. */
function libreEn(e: Registrado, cuentaId: string): boolean {
  if (e.tipo === "transferencia") {
    if (e.cuenta_destino_id === cuentaId) return !e.import_hash_destino;
    if (e.account_id === cuentaId) return !e.import_hash;
  }
  return !e.import_hash && e.origen !== "importacion";
}

type Opcion = { fila: number; e: Registrado; puntaje: number; estado: Exclude<Clasificacion, "nuevo" | "duplicado"> };
type Contexto = { cuentaId: string; cuentas: CuentaPropia[]; nombres: string[]; enTarjeta: boolean };

/** ¿El texto del banco dice que es plata entre cuentas propias (pago de tarjeta, recarga a Nequi propio)? */
const textoPropio = (f: FilaExtracto, x: Contexto) =>
  esPagoTarjeta(f.descripcion, x.enTarjeta && f.tipo === "ingreso") || pareceEntrePropias(f.descripcion, x.cuentas, x.nombres);

/** Cómo calza una fila con un movimiento existente, o null si no puede ser el mismo. */
function evaluar(f: FilaExtracto, e: Registrado, x: Contexto): Omit<Opcion, "fila" | "e"> | null {
  const { cuentaId } = x;
  const propia = e.account_id === cuentaId || e.cuenta_destino_id === cuentaId;
  if (e.estado === "programado") {
    const d = diasEntre(f.fecha, e.fecha);
    // Pago fijo de la tarjeta (transferencia banco → tarjeta): el monto cambia cada mes con el extracto, así que
    // basta con que sea de esta cuenta, en el sentido correcto, cerca de la fecha y con texto de pago entre cuentas.
    if (e.tipo === "transferencia") {
      if (!propia || sentidoEn(e, cuentaId) !== f.tipo || d > 12) return null;
      if (f.monto === e.monto) return { puntaje: d + 1, estado: "pago_fijo" };
      return textoPropio(f, x) ? { puntaje: d + 2 + relativa(f.monto, e.monto), estado: "pago_fijo" } : null;
    }
    if (e.tipo !== f.tipo) return null;
    // El extracto no dice la categoría: el nombre, o el monto exacto cerca de la fecha (arriendo por «TRANSFERENCIA NEQUI»).
    const p = puntajePendiente({ tipo: f.tipo, fecha: f.fecha, monto: f.monto, category_id: null, comercio: f.descripcion }, e);
    const puntaje = p ?? (f.monto === e.monto && d <= 10 ? d + 3 : null);
    return puntaje == null ? null : { puntaje: puntaje + (propia ? 0 : 1), estado: "pago_fijo" };
  }
  if (sentidoEn(e, propia ? cuentaId : e.account_id) !== f.tipo || f.monto !== e.monto) return null;
  const d = retraso(f.fecha, e.fecha);
  if (d < -ANTES || d > DESPUES) return null;
  // Nombre: el del banco y el de la familia comparten una palabra, o el del banco no dice nada («TRANSFERENCIA NEQUI»).
  const generico = !palabras(f.descripcion).size || !palabras(e.comercio).size;
  const parecido = similares(f.descripcion, e.comercio);
  const puntaje = Math.abs(d) + (d < 0 ? 0.5 : 0) + (propia ? 0 : 3) + (parecido ? 0 : generico ? 0.5 : 2);
  // Se une solo si no hay dudas: su propia cuenta y un nombre que no contradice. Si no, que decida la persona.
  return { puntaje, estado: propia && (parecido || generico) ? "registrado" : "posible" };
}

/**
 * El otro lado de una transferencia propia ya importado como gasto o ingreso suelto: sale $200.000 del banco
 * («TRANSFERENCIA NEQUI») y entra lo mismo al Nequi («RECIBISTE DE BANCOLOMBIA»). Mismo monto, sentido contrario,
 * otra cuenta de la familia, ±3 días y ninguno de los dos textos nombra a alguien de fuera.
 */
function otroLado(f: FilaExtracto, e: Registrado, x: Contexto): number | null {
  if (e.estado !== "confirmado" || e.tipo === "transferencia" || e.tipo === f.tipo || e.monto !== f.monto) return null;
  if (e.account_id === x.cuentaId || e.debt_id || e.recurring_rule_id) return null;
  if (!x.cuentas.some((c) => c.id === e.account_id)) return null;
  const d = Math.abs(retraso(f.fecha, e.fecha));
  if (d > ENTRE_PROPIAS) return null;
  if (!textoPropio(f, x) || !pareceEntrePropias(e.comercio, x.cuentas, x.nombres)) return null;
  return d + 1.5;
}

/** Sin el otro lado: el pago de la tarjeta se reconoce por el texto; a la tarjeta, o desde el banco al pagarla. */
function porTexto(f: FilaExtracto, x: Contexto): Emparejado | null {
  const otras = x.cuentas.filter((c) => c.id !== x.cuentaId);
  if (x.enTarjeta) {
    if (f.tipo !== "ingreso" || !esPagoTarjeta(f.descripcion, true)) return null;
    // Entró un pago a la tarjeta: ¿desde qué cuenta? La que nombra el texto, o la única de banco o billetera.
    const origenes = otras.filter((c) => c.tipo !== "tarjeta");
    // La que nombra el texto; si no, las del mismo banco de la tarjeta (la Visa Bancolombia se paga desde Bancolombia).
    const tarjeta = x.cuentas.find((c) => c.id === x.cuentaId);
    const nombradas = cuentasMencionadas(f.descripcion, origenes);
    const mismoBanco = tarjeta?.entidad ? origenes.filter((c) => c.tipo === "banco" && c.entidad?.toLowerCase() === tarjeta.entidad!.toLowerCase()) : [];
    const lista = nombradas.length ? nombradas : mismoBanco.length ? mismoBanco : origenes;
    const c = lista[0];
    return c ? { estado: "propia", cuenta: { id: c.id, nombre: c.nombre, segura: lista.length === 1 } } : null;
  }
  if (f.tipo === "gasto" && esPagoTarjeta(f.descripcion)) {
    const t = tarjetaDelPago(f.descripcion, otras);
    return t ? { estado: "propia", cuenta: { id: t.cuenta.id, nombre: t.cuenta.nombre, segura: t.segura } } : null;
  }
  return null;
}

/**
 * Empareja cada fila del extracto con lo que ya está en la base. Cada movimiento existente se usa una vez y gana la
 * pareja más clara (menor puntaje) de todo el archivo, no la primera fila que llegue.
 */
export function emparejarExtracto(filas: FilaExtracto[], hashes: string[], existentes: Registrado[], cuentaId: string, o: Propias = {}): Emparejado[] {
  const cuentas = o.cuentas ?? [];
  const x: Contexto = { cuentaId, cuentas, nombres: o.nombres ?? [], enTarjeta: cuentas.find((c) => c.id === cuentaId)?.tipo === "tarjeta" };
  const importadas = new Set<string>();
  for (const e of existentes) {
    if (e.account_id === cuentaId && e.import_hash) importadas.add(e.import_hash);
    if (e.cuenta_destino_id === cuentaId && e.import_hash_destino) importadas.add(e.import_hash_destino);
  }
  const libres = existentes.filter((e) => libreEn(e, cuentaId));
  const r: Emparejado[] = filas.map((_, i) => ({ estado: importadas.has(hashes[i]) ? "duplicado" : "nuevo" }));

  const opciones: Opcion[] = [];
  filas.forEach((f, fila) => {
    if (r[fila].estado === "duplicado") return;
    for (const e of libres) {
      const v = evaluar(f, e, x);
      if (v) opciones.push({ fila, e, ...v });
    }
    if (cuentas.length)
      for (const e of existentes) {
        const p = otroLado(f, e, x);
        if (p != null) opciones.push({ fila, e, puntaje: p, estado: "propia" });
      }
  });
  opciones.sort((a, b) => a.puntaje - b.puntaje);
  const usados = new Set<string>();
  for (const op of opciones) {
    if (r[op.fila].par || usados.has(op.e.id)) continue;
    usados.add(op.e.id);
    // Empate con otro movimiento igual de probable (dos de $50.000 el mismo día): no adivinar, preguntar.
    const empate = opciones.some((y) => y.fila === op.fila && y.e.id !== op.e.id && !usados.has(y.e.id) && y.puntaje === op.puntaje);
    const otra = op.estado === "propia" ? cuentas.find((c) => c.id === op.e.account_id) : undefined;
    r[op.fila] = {
      estado: empate && op.estado === "registrado" ? "posible" : op.estado,
      par: { id: op.e.id, comercio: op.e.comercio, fecha: op.e.fecha, monto: op.e.monto, programado: op.e.estado === "programado" },
      ...(otra ? { cuenta: { id: otra.id, nombre: otra.nombre, segura: true } } : {}),
    };
  }

  // Lo que quedó nuevo: el pago de la tarjeta por su texto, o la sugerencia de una cuenta propia que el texto nombra.
  if (cuentas.length)
    filas.forEach((f, i) => {
      if (r[i].estado !== "nuevo") return;
      const t = porTexto(f, x);
      if (t) return void (r[i] = t);
      const nombrada = pareceEntrePropias(f.descripcion, cuentas, x.nombres) ? cuentasMencionadas(f.descripcion, cuentas, cuentaId) : [];
      if (nombrada.length === 1) r[i] = { estado: "nuevo", sugerida: { id: nombrada[0].id, nombre: nombrada[0].nombre } };
    });
  return r;
}

/**
 * Para una transferencia genérica sin pareja («TRANSFERENCIA NEQUI» por $350.000): a quién se le ha pagado ese
 * mismo monto antes. Devuelve el nombre y la categoría más repetidos, o null si no hay historia clara.
 */
export function sugerirContraparte(
  f: FilaExtracto,
  historia: { fecha: string; monto: number; tipo: string; comercio: string | null; category_id: string | null }[],
): { comercio: string; category_id: string | null; veces: number } | null {
  if (palabras(f.descripcion).size) return null;
  const votos = new Map<string, { comercio: string; category_id: string | null; veces: number }>();
  for (const h of historia) {
    if (h.tipo !== f.tipo || !h.comercio || !palabras(h.comercio).size || relativa(h.monto, f.monto) > 0.03) continue;
    if (h.fecha >= f.fecha || diasEntre(h.fecha, f.fecha) > 200) continue;
    const k = normalizarDescripcion(h.comercio);
    const v = votos.get(k) ?? { comercio: h.comercio, category_id: h.category_id, veces: 0 };
    v.veces++;
    v.category_id ??= h.category_id;
    votos.set(k, v);
  }
  const [mejor, segundo] = [...votos.values()].sort((a, b) => b.veces - a.veces);
  return mejor && (!segundo || mejor.veces > segundo.veces) ? mejor : null;
}
