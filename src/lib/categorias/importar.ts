/**
 * Importar categorías en bloque (decisión 52). Puro y liviano: corre en el navegador para mostrar la vista previa.
 * Acepta tres formas:
 * 1. CSV o lo copiado de Excel/Sheets, con encabezados (Categoría, Subcategoría, Clase, Tipo, Esencial, Etiqueta DIAN).
 * 2. Una por línea: «Mascotas > Veterinario» (también «›», «/» o «:»). Una línea sin separador es solo la categoría.
 * 3. Con sangría: la categoría sin sangría y, debajo, sus subcategorías con espacios, tab, «-» o «•».
 */

export type ItemCategoria = {
  padre: string;
  /** null = solo la categoría padre. */
  nombre: string | null;
  clase: "gasto" | "ingreso";
  tipo: "fijo" | "variable";
  esencial: boolean;
  /** Código o nombre de la etiqueta DIAN (se resuelve en la base). */
  etiqueta: string | null;
};

export type Lectura = { items: ItemCategoria[]; errores: string[] };

export const MAX_CATEGORIAS_IMPORTAR = 500;

export const PLANTILLA_CATEGORIAS = [
  "Categoría,Subcategoría,Clase,Tipo,Esencial,Etiqueta DIAN",
  "Vivienda,Arriendo,gasto,fijo,sí,",
  "Vivienda,Servicios públicos,gasto,fijo,sí,",
  "Salud,Medicina prepagada,gasto,fijo,sí,medicina_prepagada",
  "Mascotas,Veterinario,gasto,variable,no,",
  "Mascotas,Comida,gasto,variable,sí,",
  "Salario,,ingreso,fijo,no,rentas_trabajo",
].join("\n");

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const limpiar = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 60);

/** Igual al buscar categorías: sin tildes, sin mayúsculas y sin espacios de más. */
export const claveNombre = (t: string) => sinTildes(limpiar(t));

const SI = new Set(["si", "sí", "s", "x", "yes", "true", "1", "esencial"]);

function columnaDe(encabezado: string): keyof ItemCategoria | null {
  const e = sinTildes(encabezado);
  if (/^(sub ?categoria|hija|subcat)/.test(e)) return "nombre";
  if (/^(categoria|padre|grupo|cat)/.test(e)) return "padre";
  if (/^(clase|gasto ?\/ ?ingreso|movimiento)/.test(e)) return "clase";
  if (/^(tipo|fijo|frecuencia)/.test(e)) return "tipo";
  if (/^(esencial|basica|necesaria)/.test(e)) return "esencial";
  if (/(dian|etiqueta|tributari)/.test(e)) return "etiqueta";
  return null;
}

/** Separa una línea de CSV respetando comillas. */
function celdas(linea: string, sep: string): string[] {
  const salida: string[] = [];
  let actual = "";
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (c === '"') {
      if (comillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else comillas = !comillas;
    } else if (c === sep && !comillas) {
      salida.push(actual);
      actual = "";
    } else actual += c;
  }
  salida.push(actual);
  return salida.map((x) => x.trim());
}

const separadorCsv = (linea: string) => (linea.includes("\t") ? "\t" : linea.split(";").length > linea.split(",").length ? ";" : ",");

function claseDe(v: string, porDefecto: ItemCategoria["clase"]): ItemCategoria["clase"] | null {
  const e = sinTildes(v);
  if (!e) return porDefecto;
  if (e.startsWith("gast") || e === "egreso") return "gasto";
  if (e.startsWith("ingres")) return "ingreso";
  return null;
}

function tipoDe(v: string): ItemCategoria["tipo"] | null {
  const e = sinTildes(v);
  if (!e || e.startsWith("var")) return "variable";
  if (e.startsWith("fij")) return "fijo";
  return null;
}

/** Lee el texto pegado o el archivo. `clase`: la de la pestaña abierta, para filas que no la digan. */
export function leerCategorias(texto: string, clase: ItemCategoria["clase"] = "gasto"): Lectura {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const errores: string[] = [];
  const items: ItemCategoria[] = [];
  if (!lineas.length) return { items, errores: ["Pega tus categorías o elige un archivo."] };

  const sep = separadorCsv(lineas[0]);
  const columnas = celdas(lineas[0], sep).map(columnaDe);
  const conEncabezado = columnas.includes("padre");

  if (conEncabezado) {
    lineas.slice(1).forEach((linea, i) => {
      const fila = i + 2;
      const valores: Partial<Record<keyof ItemCategoria, string>> = {};
      celdas(linea, sep).forEach((v, j) => {
        const c = columnas[j];
        if (c) valores[c] = v;
      });
      const padre = limpiar(valores.padre ?? "");
      if (!padre) return errores.push(`Fila ${fila}: falta la categoría.`);
      const cl = claseDe(valores.clase ?? "", clase);
      const tipo = tipoDe(valores.tipo ?? "");
      if (!cl) return errores.push(`Fila ${fila}: la clase es «gasto» o «ingreso».`);
      if (!tipo) return errores.push(`Fila ${fila}: el tipo es «fijo» o «variable».`);
      items.push({
        padre,
        nombre: limpiar(valores.nombre ?? "") || null,
        clase: cl,
        tipo,
        esencial: SI.has(sinTildes(valores.esencial ?? "")),
        etiqueta: limpiar(valores.etiqueta ?? "") || null,
      });
    });
  } else {
    // Una por línea («Padre > Hija») o con sangría.
    let padreActual: string | null = null;
    for (const linea of lineas) {
      const sangria = /^(\s+|[-•*·]\s*)/.test(linea);
      const texto = linea.replace(/^[\s\-•*·]+/, "");
      const partes = texto.split(/\s*(?:>|›|»|\/|:)\s*/).map(limpiar).filter(Boolean);
      if (!partes.length) continue;
      if (partes.length >= 2) {
        padreActual = partes[0];
        items.push({ padre: partes[0], nombre: partes.slice(1).join(" "), clase, tipo: "variable", esencial: false, etiqueta: null });
      } else if (sangria && padreActual) {
        items.push({ padre: padreActual, nombre: partes[0], clase, tipo: "variable", esencial: false, etiqueta: null });
      } else {
        padreActual = partes[0];
        items.push({ padre: partes[0], nombre: null, clase, tipo: "variable", esencial: false, etiqueta: null });
      }
    }
  }

  // Sin repetidos (misma clase, padre y nombre, sin tildes ni mayúsculas): gana la primera.
  const vistos = new Set<string>();
  const unicos = items.filter((it) => {
    const k = `${it.clase}|${claveNombre(it.padre)}|${it.nombre ? claveNombre(it.nombre) : ""}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  if (unicos.length > MAX_CATEGORIAS_IMPORTAR) errores.push(`Son ${unicos.length} filas: importa hasta ${MAX_CATEGORIAS_IMPORTAR} de una vez.`);
  return { items: unicos.slice(0, MAX_CATEGORIAS_IMPORTAR), errores };
}

export type Existente = { nombre: string; padre_id: string | null; clase: "gasto" | "ingreso"; id: string };

/** Vista previa: cada categoría padre con sus hijas, marcando lo nuevo y lo que ya existe en el hogar. */
export function vistaPrevia(items: ItemCategoria[], existentes: Existente[]) {
  const raices = new Map(existentes.filter((c) => !c.padre_id).map((c) => [`${c.clase}|${claveNombre(c.nombre)}`, c]));
  const hijas = new Set(existentes.filter((c) => c.padre_id).map((c) => `${c.padre_id}|${claveNombre(c.nombre)}`));
  const grupos = new Map<string, { padre: string; clase: ItemCategoria["clase"]; nueva: boolean; hijas: { nombre: string; nueva: boolean }[] }>();
  for (const it of items) {
    const k = `${it.clase}|${claveNombre(it.padre)}`;
    const raiz = raices.get(k);
    const g = grupos.get(k) ?? { padre: it.padre, clase: it.clase, nueva: !raiz, hijas: [] };
    if (it.nombre && !g.hijas.some((h) => claveNombre(h.nombre) === claveNombre(it.nombre!))) {
      g.hijas.push({ nombre: it.nombre, nueva: !raiz || !hijas.has(`${raiz.id}|${claveNombre(it.nombre)}`) });
    }
    grupos.set(k, g);
  }
  const lista = [...grupos.values()];
  const nuevas = lista.filter((g) => g.nueva).length + lista.reduce((s, g) => s + g.hijas.filter((h) => h.nueva).length, 0);
  return { grupos: lista, nuevas };
}
