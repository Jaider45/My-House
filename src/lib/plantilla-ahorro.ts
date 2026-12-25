/**
 * Plantillas de ahorro para imprimir (landing /plantillas-de-ahorro). Reparte una meta en casillas que suman la meta
 * exacta y dibuja la hoja como SVG (tamaño carta en proporción A4): la misma función sirve para la vista previa,
 * la impresión del navegador y las imágenes y PDF de `scripts/plantillas-ahorro.mjs`.
 * Sin dependencias: Node la importa directo desde el script.
 */

export type Frecuencia = "semanal" | "quincenal" | "mensual";
export type Estilo = "variado" | "igual";

export type OpcionesPlantilla = { meta: number; meses: number; frecuencia: Frecuencia; estilo: Estilo };

export const METAS = [1_000_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000] as const;
export const PLAZOS = [3, 6, 12] as const;
export const META_MINIMA = 100_000;
export const META_MAXIMA = 100_000_000;

const POR_MES: Record<Frecuencia, number> = { semanal: 52 / 12, quincenal: 2, mensual: 1 };
const NOMBRE_PERIODO: Record<Frecuencia, [string, string]> = {
  semanal: ["semana", "semanas"],
  quincenal: ["quincena", "quincenas"],
  mensual: ["mes", "meses"],
};

/** Cuántas veces ahorras en el plazo: 12 meses semanal = 52, quincenal = 24, mensual = 12. */
export function periodos(meses: number, frecuencia: Frecuencia): number {
  return Math.max(1, Math.round(meses * POR_MES[frecuencia]));
}

export function nombrePeriodo(frecuencia: Frecuencia, plural = false): string {
  return NOMBRE_PERIODO[frecuencia][plural ? 1 : 0];
}

/** Lo que toca apartar cada vez, redondeado hacia arriba a mil pesos. */
export function cuota(meta: number, meses: number, frecuencia: Frecuencia): number {
  return Math.ceil(meta / periodos(meses, frecuencia) / 1000) * 1000;
}

/** Meta válida para el generador: entera, redondeada a mil y dentro de los límites. */
export function normalizarMeta(valor: number): number {
  if (!Number.isFinite(valor)) return METAS[3];
  return Math.min(META_MAXIMA, Math.max(META_MINIMA, Math.round(valor / 1000) * 1000));
}

/** Número «bonito» más cercano (1, 2 o 5 por potencia de 10, en escala logarítmica), nunca menos de mil pesos. */
function bonito(n: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(n, 1)));
  const candidatos = [1, 2, 5, 10].map((m) => m * base);
  const cerca = candidatos.reduce((a, b) => (Math.abs(Math.log(b / n)) < Math.abs(Math.log(a / n)) ? b : a));
  return Math.max(1000, cerca);
}

/** Generador pseudoaleatorio con semilla: la misma meta da siempre el mismo orden (servidor y navegador igual). */
function azar(semilla: number) {
  let s = semilla >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const MAX_CASILLAS = 96;

/** Cuatro valores bonitos alrededor del promedio, el mismo número de casillas de cada uno y el resto del más grande al más pequeño. */
function repartir(total: number, objetivo: number): number[] {
  const promedio = total / objetivo;
  const valores = [...new Set([promedio / 4, promedio / 2, promedio, promedio * 2].map(bonito))].sort((a, b) => b - a);
  const juego = valores.reduce((a, b) => a + b, 0);
  const n = Math.floor(total / juego);
  const lista: number[] = valores.flatMap((v) => Array<number>(n).fill(v));
  let resta = total - n * juego;
  for (const v of valores) {
    while (resta >= v) {
      lista.push(v);
      resta -= v;
    }
  }
  if (resta > 0) lista.push(resta);
  return lista;
}

/**
 * Casillas de la plantilla, que siempre suman `meta`.
 * - igual: una casilla por periodo con la cuota; la última se ajusta para cerrar la meta.
 * - variado: el estilo de casillas más usado en Colombia. Cuatro valores bonitos alrededor del promedio, con el mismo
 *   número de casillas cada uno (36 a 90 en total); se barajan para que la hoja se vea mezclada.
 */
export function casillas({ meta, meses, frecuencia, estilo }: OpcionesPlantilla): number[] {
  const total = normalizarMeta(meta);
  const p = periodos(meses, frecuencia);
  if (estilo === "igual") {
    const c = cuota(total, meses, frecuencia);
    const lista: number[] = [];
    let resta = total;
    while (resta > 0 && lista.length < p) {
      const v = lista.length === p - 1 ? resta : Math.min(c, resta);
      lista.push(v);
      resta -= v;
    }
    return lista;
  }
  // Los valores bonitos pueden quedar bajo el promedio: si salen demasiadas casillas, se pide un poco menos.
  let objetivo = Math.min(90, Math.max(36, p * 3));
  let lista = repartir(total, objetivo);
  while (lista.length > MAX_CASILLAS && objetivo > 12) lista = repartir(total, (objetivo *= 0.85));
  const r = azar(total + meses * 7 + p);
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

const miles = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
export const pesos = (n: number) => `$${miles.format(n)}`;

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Columnas y filas para que la cuadrícula quepa en el espacio de la hoja con casillas casi cuadradas. */
function cuadricula(n: number, ancho: number, alto: number) {
  let mejor = { cols: 1, filas: n, lado: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const filas = Math.ceil(n / cols);
    const lado = Math.min(ancho / cols, alto / filas);
    if (lado > mejor.lado) mejor = { cols, filas, lado };
  }
  return mejor;
}

export const ANCHO_HOJA = 840;
export const ALTO_HOJA = 1188;

/** Hoja de la plantilla en SVG (840 × 1188, proporción A4). `fuente` cambia la familia tipográfica. */
export function svgPlantilla(opciones: OpcionesPlantilla, fuente = "Figtree, Arial, sans-serif"): string {
  const meta = normalizarMeta(opciones.meta);
  const lista = casillas({ ...opciones, meta });
  const p = periodos(opciones.meses, opciones.frecuencia);
  const subtitulo = opciones.estilo === "igual"
    ? `${p} ${nombrePeriodo(opciones.frecuencia, p !== 1)} · ${pesos(cuota(meta, opciones.meses, opciones.frecuencia))} cada ${nombrePeriodo(opciones.frecuencia)}`
    : `En ${opciones.meses} meses · unos ${pesos(cuota(meta, opciones.meses, opciones.frecuencia))} cada ${nombrePeriodo(opciones.frecuencia)}`;

  const margen = 48;
  const arriba = 270;
  const abajo = 96;
  const zonaAncho = ANCHO_HOJA - margen * 2;
  const zonaAlto = ALTO_HOJA - arriba - abajo;
  const hueco = 8;
  const { cols, filas, lado } = cuadricula(lista.length, zonaAncho + hueco, zonaAlto + hueco);
  const celdaAncho = Math.min(lado * 1.6, (zonaAncho + hueco) / cols) - hueco;
  const celdaAlto = Math.min(140, lado, (zonaAlto + hueco) / filas) - hueco;
  const inicioX = margen + (zonaAncho - (cols * (celdaAncho + hueco) - hueco)) / 2;
  const masLargo = Math.max(...lista.map((v) => pesos(v).length));
  const letra = Math.max(9, Math.min(26, celdaAlto * 0.32, (celdaAncho * 0.86) / (masLargo * 0.62)));

  const igual = opciones.estilo === "igual";
  const celdas = lista
    .map((v, i) => {
      const x = inicioX + (i % cols) * (celdaAncho + hueco);
      const y = arriba + 8 + Math.floor(i / cols) * (celdaAlto + hueco);
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${celdaAncho.toFixed(1)}" height="${celdaAlto.toFixed(1)}" rx="${Math.min(12, celdaAlto / 5).toFixed(1)}" fill="#fffaf2" stroke="#143d33" stroke-width="1.5"/>`
        + `<text x="${(x + celdaAncho / 2).toFixed(1)}" y="${(y + celdaAlto / 2).toFixed(1)}" font-size="${letra.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-weight="700" fill="#143d33">${pesos(v)}</text>`
        + (igual ? `<text x="${(x + 12).toFixed(1)}" y="${(y + 24).toFixed(1)}" font-size="14" fill="#4a5652">${i + 1}</text>` : "");
    })
    .join("");

  const linea = (x: number, y: number, ancho: number, texto: string) =>
    `<text x="${x}" y="${y}" font-size="18" fill="#4a5652">${texto}</text><line x1="${x + texto.length * 9 + 8}" y1="${y + 4}" x2="${x + ancho}" y2="${y + 4}" stroke="#7a8380" stroke-width="1"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO_HOJA} ${ALTO_HOJA}" width="${ANCHO_HOJA}" height="${ALTO_HOJA}" font-family="${fuente}" role="img" aria-label="${escapar(`Plantilla de ahorro de ${pesos(meta)} con ${lista.length} casillas`)}">`
    + `<rect width="${ANCHO_HOJA}" height="${ALTO_HOJA}" fill="#ffffff"/>`
    + `<rect x="0" y="0" width="${ANCHO_HOJA}" height="14" fill="#e0643c"/>`
    + `<text x="${margen}" y="76" font-size="18" font-weight="700" letter-spacing="2.5" fill="#e0643c">PLANTILLA DE AHORRO</text>`
    + `<text x="${margen}" y="138" font-size="54" font-weight="700" fill="#143d33">Meta: ${pesos(meta)}</text>`
    + `<text x="${margen}" y="178" font-size="22" fill="#4a5652">${escapar(subtitulo)}</text>`
    + linea(margen, 228, 340, "Para:")
    + linea(margen + 380, 228, 364, "Empiezo el:")
    + celdas
    + `<text x="${margen}" y="${ALTO_HOJA - 52}" font-size="16" fill="#4a5652">Colorea cada casilla cuando guardes ese valor. Al llenar todas, juntaste ${pesos(meta)}.</text>`
    + `<text x="${ANCHO_HOJA - margen}" y="${ALTO_HOJA - 24}" font-size="15" font-weight="700" text-anchor="end" fill="#143d33">myhousecol.co/plantillas-de-ahorro</text>`
    + `</svg>`;
}

/** Nombre de archivo de una plantilla lista: ahorro-5-millones-12-meses. */
export function nombreArchivo(meta: number, meses: number): string {
  const m = meta / 1_000_000;
  return `ahorro-${m}-${m === 1 ? "millon" : "millones"}-${meses}-meses`;
}

/** Plantillas listas para descargar (public/plantillas/<nombre>.png y .pdf), las búsquedas más comunes. */
export const LISTAS: OpcionesPlantilla[] = [
  { meta: 1_000_000, meses: 6, frecuencia: "quincenal", estilo: "variado" },
  { meta: 2_000_000, meses: 6, frecuencia: "quincenal", estilo: "variado" },
  { meta: 3_000_000, meses: 12, frecuencia: "quincenal", estilo: "variado" },
  { meta: 5_000_000, meses: 6, frecuencia: "quincenal", estilo: "variado" },
  { meta: 5_000_000, meses: 12, frecuencia: "quincenal", estilo: "variado" },
  { meta: 10_000_000, meses: 12, frecuencia: "quincenal", estilo: "variado" },
];

export type Esfuerzo = "comoda" | "exigente" | "alta";

/**
 * Qué tan realista es la meta frente a lo que entra al mes. Referencia común: ahorrar entre el 10 % y el 20 % del
 * ingreso. `metaSugerida` = lo que se junta en el mismo plazo con el 20 % (redondeado hacia abajo a $100.000);
 * `mesesSugeridos` = cuánto tarda la meta con ese 20 %.
 */
export function evaluarIngreso(meta: number, meses: number, ingreso: number) {
  const aporteMensual = Math.ceil(meta / meses / 1000) * 1000;
  const porcentaje = Math.round((aporteMensual / ingreso) * 100);
  const esfuerzo: Esfuerzo = porcentaje <= 10 ? "comoda" : porcentaje <= 20 ? "exigente" : "alta";
  const tope = ingreso * 0.2;
  return {
    aporteMensual,
    porcentaje,
    esfuerzo,
    metaSugerida: Math.max(META_MINIMA, Math.floor((tope * meses) / 100_000) * 100_000),
    mesesSugeridos: Math.ceil(meta / tope),
  };
}
