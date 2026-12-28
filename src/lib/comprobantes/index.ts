import { normalizarDescripcion } from "@/lib/importacion";
import { parsearFecha } from "@/lib/fechas";
import { comercioVacio, faltantes, preguntaDe } from "./faltantes";

export { comercioVacio, faltantes, preguntaDe, type Faltante } from "./faltantes";

/** Lo que devuelve el modelo (ver src/lib/ia). Se repite aquí para que esta lógica no dependa del SDK. */
export type Lectura = {
  es_comprobante: boolean;
  tipo: "gasto" | "ingreso";
  comercio: string;
  fecha: string | null;
  total: number | null;
  categoria: string | null;
  confianza: number;
  cuenta: string | null;
  etiqueta_dian: string | null;
  ambito: "personal" | "negocio" | null;
  /** Nombre de la deuda que se paga, si el modelo la reconoció. */
  deuda?: string | null;
  /** Pago fijo que es, si el modelo lo reconoció. */
  pago_fijo?: string | null;
  pregunta: string | null;
};

export type Opcion = { id: string; nombre: string };
export type ReglaComercio = { patron: string; category_id: string; ambito: "personal" | "negocio" | null; activa: boolean };

export type Decision =
  | { accion: "descartar"; motivo: string }
  | {
      accion: "registrar" | "revisar";
      pregunta: string | null;
      tipo: "gasto" | "ingreso";
      comercio: string;
      fecha: string | null;
      monto: number | null;
      category_id: string | null;
      account_id: string | null;
      /** La cuenta salió del comprobante (si no, es la cuenta por defecto y un pago fijo conserva la suya). */
      cuentaLeida: boolean;
      tax_tag_id: string | null;
      debt_id: string | null;
      recurring_rule_id: string | null;
      ambito: "personal" | "negocio";
      /** La categoría vino de una regla aprendida y no del modelo. */
      porRegla: boolean;
    };

/** Confianza mínima para registrar sin preguntar (la consola la cambia: `plataforma_config.ia_umbral`). */
export const CONFIANZA_MINIMA = 70;

const clave = (t: string) => normalizarDescripcion(t);
const buscar = (opciones: Opcion[], nombre: string | null) => (nombre ? (opciones.find((o) => clave(o.nombre) === clave(nombre))?.id ?? null) : null);

/** Reglas globales (por nombre de categoría) con la categoría del hogar que se llama igual; sin ella no aplican. */
export function reglasGlobalesDelHogar(globales: { patron: string; categoria: string; ambito: "personal" | "negocio" | null }[], categorias: Opcion[]): ReglaComercio[] {
  return globales.flatMap((g) => {
    const id = buscar(categorias, g.categoria);
    return id ? [{ patron: g.patron, category_id: id, ambito: g.ambito, activa: true }] : [];
  });
}

/** Regla activa cuyo patrón aparece en el comercio; si varias, la más específica (patrón más largo). */
export function reglaPara(comercio: string, reglas: ReglaComercio[]): ReglaComercio | undefined {
  const c = ` ${clave(comercio)} `;
  return reglas
    .filter((r) => r.activa && c.includes(` ${clave(r.patron)} `))
    .sort((a, b) => b.patron.length - a.patron.length)[0];
}

/**
 * Canales por donde se mueve la plata (Nequi, Daviplata, Bre-B…): dicen cómo se pagó, no a quién. «TRANSFERENCIA
 * NEQUI» no identifica a nadie: aprender «nequi» mandaría todas las transferencias a la misma categoría.
 */
export const CANALES = "nequi daviplata transfiya breb bre llave llaves dale movii ahorromano bancamia";

/**
 * Palabras con que los bancos envuelven al comercio («COMPRA EN», «PAGO PSE», «TRANSF A»…). No identifican a nadie:
 * un patrón «pago pse» mandaría todos los pagos PSE a la misma categoría.
 */
const RUIDO = new Set(
  (
    CANALES + " " +
    "compra compras pago pagos pse abono abonos transferencia transf trans traslado retiro retiros cargo cargos debito " +
    "credito automatico automatica domiciliacion consignacion deposito recibido recibida enviado enviada avance cuota nro num ref referencia comp tarj tarjeta " +
    "pos web internet app movil virtual canal sucursal oficina cajero atm ach nacional internacional por con del los las " +
    "para que una sas ltda cia s a de en el la y a"
  ).split(" "),
);

/** Palabra que identifica: 3+ letras, o corta con letras y números («D1», «3B»). */
const significativa = (p: string) => !RUIDO.has(p) && !/^\d+$/.test(p) && (p.length > 2 || (/\d/.test(p) && /[a-z]/.test(p)));

/** Patrón para aprender una regla a partir del comercio: las dos primeras palabras significativas. */
export function patronDe(comercio: string): string {
  return clave(comercio).split(" ").filter(significativa).slice(0, 2).join(" ");
}

/** Descripción que no dice a quién se pagó («TRANSFERENCIA NEQUI», «PAGO PSE 0012»): solo canal y relleno. */
export const esGenerica = (descripcion: string | null) => !patronDe(descripcion ?? "");

/**
 * Decide qué hacer con un comprobante leído: registrarlo, pedir que se revise (falta un dato o la lectura es
 * dudosa) o descartarlo (no es un comprobante). La duplicidad contra movimientos existentes se revisa aparte.
 */
export function decidir(
  l: Lectura,
  o: {
    categorias: Opcion[];
    cuentas: Opcion[];
    etiquetas: Opcion[];
    reglas: ReglaComercio[];
    /** Reglas de la plataforma (consola → Catálogos): solo si ninguna del hogar aplica. */
    reglasGlobales?: ReglaComercio[];
    /** Deudas activas y pagos fijos activos (descripción como nombre). */
    deudas?: Opcion[];
    pagosFijos?: Opcion[];
    /** Categoría raíz Deudas: la de un pago a una deuda si el modelo no dio otra. */
    categoriaDeudas?: string | null;
    umbral?: number;
    hoy: string;
    cuentaPorDefecto: string | null;
    /** Mensaje escrito (sin archivo): si no dice la fecha, es de hoy («almuerzo 32 mil nequi»). */
    fechaPorDefecto?: string | null;
  },
): Decision {
  if (!l.es_comprobante) return { accion: "descartar", motivo: l.pregunta ?? "No parece un comprobante de pago." };

  const regla = reglaPara(l.comercio, o.reglas) ?? reglaPara(l.comercio, o.reglasGlobales ?? []);
  const debt_id = buscar(o.deudas ?? [], l.deuda ?? null);
  const recurring_rule_id = buscar(o.pagosFijos ?? [], l.pago_fijo ?? null);
  const category_id = regla?.category_id ?? buscar(o.categorias, l.categoria) ?? (debt_id ? (o.categoriaDeudas ?? null) : null);
  const cuentaLeida = buscar(o.cuentas, l.cuenta);
  const fecha = l.fecha ? parsearFecha(l.fecha) : null;
  const fechaValida = fecha && fecha <= o.hoy ? fecha : !l.fecha && o.fechaPorDefecto ? o.fechaPorDefecto : null;
  const monto = l.total && l.total > 0 ? Math.round(l.total) : null;

  // Lo que falta lo pregunta la app con sus palabras (no se vuelve a llamar al modelo); la pregunta del modelo solo
  // se usa cuando todo está pero la lectura es dudosa.
  const falta = faltantes({ monto, fecha: fechaValida, comercio: l.comercio, categoria: category_id })[0];
  const pregunta = falta
    ? preguntaDe(falta, l.tipo)
    : !regla && l.confianza < (o.umbral ?? CONFIANZA_MINIMA)
      ? (l.pregunta ?? "¿Confirmas estos datos?")
      : null;

  return {
    accion: pregunta ? "revisar" : "registrar",
    pregunta,
    tipo: l.tipo,
    comercio: comercioVacio(l.comercio) ? "" : l.comercio.trim().slice(0, 200),
    fecha: fechaValida,
    monto,
    category_id,
    account_id: cuentaLeida ?? o.cuentaPorDefecto,
    cuentaLeida: !!cuentaLeida,
    tax_tag_id: buscar(o.etiquetas, l.etiqueta_dian),
    debt_id: l.tipo === "gasto" ? debt_id : null,
    recurring_rule_id,
    ambito: regla?.ambito ?? l.ambito ?? "personal",
    porRegla: !!regla,
  };
}
