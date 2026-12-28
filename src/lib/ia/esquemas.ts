import * as z from "zod/v4";

/** Esquemas de salida y textos de sistema, comunes a todos los proveedores de IA. */

export const LecturaComprobante = z.object({
  es_comprobante: z.boolean().describe("false si la imagen o el texto no describe un pago, compra o ingreso"),
  tipo: z.enum(["gasto", "ingreso"]),
  comercio: z.string().describe("Nombre corto del comercio, persona o entidad (p. ej. «Éxito Calle 80», «Enel»). Si un mensaje escrito no lo dice, lo que se compró o pagó («Almuerzo», «Gasolina»). Si no hay ni comercio ni qué se compró, cadena vacía \"\": la app se lo pregunta a la persona. Nunca inventes un relleno («No especificado», «Pago», «Pago por identificar»)"),
  fecha: z.string().nullable().describe("Fecha del pago en formato YYYY-MM-DD, o null si no se lee"),
  total: z.number().int().nullable().describe("Total pagado en pesos colombianos, entero y positivo, sin centavos; null si no se lee"),
  categoria: z.string().nullable().describe("Exactamente uno de los nombres de categoría dados, o null si ninguno encaja"),
  confianza: z.number().int().describe("0 a 100: qué tan seguro estás de comercio, total, fecha y categoría juntos"),
  cuenta: z.string().nullable().describe("Exactamente uno de los nombres de cuenta dados si el comprobante muestra el medio de pago; si no, null"),
  etiqueta_dian: z.string().nullable().describe("Exactamente una de las etiquetas tributarias dadas si aplica (medicina prepagada, dependientes…), o null"),
  ambito: z.enum(["personal", "negocio"]).nullable().describe("negocio solo si es claramente un gasto o ingreso del trabajo independiente; null si no se sabe"),
  deuda: z
    .string()
    .nullable()
    .describe("Exactamente uno de los nombres de deuda dados si es el pago o la cuota de esa deuda (lo muestra el comprobante o lo dice la familia); si no, null"),
  pago_fijo: z
    .string()
    .nullable()
    .describe("Exactamente uno de los pagos fijos dados si este pago es ese pago fijo (arriendo, servicio, cuota…); si no, null"),
  pregunta: z.string().nullable().describe("Si falta un dato para registrarlo, la pregunta corta para la familia; si no falta nada, null"),
});
export type LecturaComprobante = z.infer<typeof LecturaComprobante>;

export const LecturaExtracto = z.object({
  banco: z.string().nullable(),
  filas: z
    .array(
      z.object({
        fecha: z.string().describe("YYYY-MM-DD"),
        descripcion: z.string().describe("Descripción tal como aparece en el extracto"),
        valor: z.number().int().describe("Pesos enteros: negativo para débitos, cargos y compras; positivo para abonos y consignaciones"),
      }),
    )
    .describe("Todos los movimientos del extracto, en orden; sin saldos, totales ni intereses informativos"),
});
export type LecturaExtracto = z.infer<typeof LecturaExtracto>;

export const CategorizacionMovimientos = z.object({
  items: z
    .array(
      z.object({
        indice: z.number().int().describe("El número del movimiento en la lista"),
        categoria: z.string().nullable().describe("Exactamente una de las categorías dadas para su tipo, o null si ninguna encaja o no sabes qué es"),
        nueva_categoria: z
          .string()
          .nullable()
          .describe("Solo si categoria es null porque ninguna encaja pero sí sabes qué es: «Categoría › Subcategoría» a crear (reusa una categoría principal existente si sirve). Si no, null"),
        etiqueta_dian: z.string().nullable().describe("Código de una etiqueta DIAN dada que aplique con claridad a este movimiento, o null"),
        confianza: z.number().int().describe("0 a 100: qué tan seguro estás de la categoría (o de la nueva)"),
      }),
    )
    .describe("Un elemento por cada movimiento de la lista"),
});
export type CategorizacionMovimientos = z.infer<typeof CategorizacionMovimientos>;

export type ContextoCategorizacion = {
  gasto: string[];
  ingreso: string[];
  /** Lo que la familia ya enseñó («netflix → Entretenimiento»): sirve de ejemplo. */
  ejemplos: string[];
  /** Etiquetas DIAN del país («gmf: GMF (4×1000)»). Vacío = no se etiqueta. */
  etiquetasDian?: string[];
  hogar?: string;
};

export const sistemaCategorizacion = (c: ContextoCategorizacion) =>
  `Clasificas movimientos de extractos bancarios de un hogar en Colombia en las categorías del hogar.
Las descripciones vienen como las escribe el banco: abreviadas, en mayúsculas, con prefijos como «COMPRA EN», «PAGO PSE», «TRANSF» o códigos. Reconoce el comercio detrás (EPM = servicios públicos, D1/Ara/Éxito/Olímpica = mercado, Terpel/Primax = gasolina, Uber/Didi = transporte, Netflix/Spotify = suscripciones…).
Categorías de gasto: ${c.gasto.join(", ")}.
Categorías de ingreso: ${c.ingreso.join(", ")}.
Usa solo una categoría del tipo del movimiento, escrita exactamente como aparece. Si no reconoces el comercio, responde null con confianza baja: es mejor dejarlo sin categoría que adivinar.
Si sabes qué es pero ninguna categoría encaja (por ejemplo una veterinaria y el hogar no tiene «Mascotas»), deja categoria en null y propón en nueva_categoria «Categoría › Subcategoría», corta y en español, reusando una categoría principal existente cuando sirva. No propongas una nueva si una existente sirve.${c.etiquetasDian?.length ? `
Etiquetas DIAN (código: nombre): ${c.etiquetasDian.join("; ")}. Pon etiqueta_dian solo cuando el movimiento claramente corresponde (GMF o 4×1000 → gmf, medicina prepagada, intereses de crédito de vivienda, aportes voluntarios a pensión o AFC, salario → rentas_trabajo, honorarios, dividendos). Si dudas, null.` : ""}${c.ejemplos.length ? `
Así ha categorizado la familia (patrón → categoría), síguelo:
${c.ejemplos.join("\n")}` : ""}${c.hogar ? `\n${c.hogar}` : ""}`;

export const mensajeCategorizacion = (items: { descripcion: string; tipo: "gasto" | "ingreso" }[]) =>
  `Categoriza estos movimientos (número | tipo | descripción):\n${items.map((m, i) => `${i} | ${m.tipo} | ${m.descripcion}`).join("\n")}`;

export type ContextoLectura = {
  hoy: string;
  categorias: string[];
  cuentas: string[];
  etiquetas: string[];
  /** Deudas activas del hogar (nombres), para ligar el pago a su cuota. */
  deudas?: string[];
  /** Pagos fijos activos (descripciones), para reconocer cuál se está pagando. */
  pagosFijos?: string[];
  /** Personas del hogar y lo que la familia contó (describirHogar). Puede ir vacío. */
  hogar?: string;
};

export const sistemaComprobante = (c: ContextoLectura) =>
  `Eres el asistente de comprobantes de My House, una app de finanzas de un hogar en Colombia.
Lees facturas, recibos, capturas de transferencias (Nequi, Daviplata, bancos) y mensajes cortos, y devuelves los datos para registrar el movimiento.
Hoy es ${c.hoy} (zona America/Bogota). Los montos están en pesos colombianos: el punto separa miles («$ 286.400» son 286400).
Usa el total final pagado (con impuestos y propina), no subtotales. Si el año no aparece, asume el más reciente que no sea futuro.
Categorías de gasto e ingreso del hogar: ${c.categorias.join(", ")}.
Cuentas del hogar: ${c.cuentas.join(", ")}.
Etiquetas tributarias: ${c.etiquetas.join(", ")}.${c.deudas?.length ? `
Deudas del hogar: ${c.deudas.join(", ")}. Si el pago es la cuota o un abono de una de ellas, ponla en "deuda" y usa la categoría Deudas.` : ""}${c.pagosFijos?.length ? `
Pagos fijos del hogar: ${c.pagosFijos.join(", ")}. Si el pago es uno de ellos, ponlo en "pago_fijo".` : ""}${c.hogar ? `\n${c.hogar}\nUsa este contexto para elegir la categoría (p. ej. colegio o pediatra de los niños) y la etiqueta «Dependientes» cuando el gasto sea de una persona a cargo.` : ""}
Si algo no se lee con seguridad, déjalo en null y pon una pregunta corta en español (tuteo) en "pregunta".`;

export const mensajeComprobante = (entrada: { conArchivo: boolean; texto?: string }) =>
  entrada.conArchivo
    ? `Lee este comprobante${entrada.texto ? `. La familia escribió: «${entrada.texto}»` : ""}.`
    : `La familia escribió: «${entrada.texto ?? ""}». Si describe un gasto o ingreso, extrae sus datos.`;

export const sistemaExtracto = (hoy: string) => `Extraes movimientos de extractos bancarios y de tarjetas de crédito de Colombia. Hoy es ${hoy}.
Los montos van en pesos enteros (el punto separa miles). Incluye cada movimiento una sola vez, también los de varias páginas.
No incluyas saldos iniciales o finales, totales, cupos ni resúmenes. En tarjetas, las compras y avances son negativos y los pagos a la tarjeta positivos.`;
