import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANDINGS } from "@/lib/dominios";
import { HERRAMIENTAS, OTRAS_PAGINAS } from "./contenidos";
import { DEFINICIONES, type Valores } from "./definiciones";
import { TARJETAS_HERRAMIENTAS } from "./tarjetas";
import type { Contenido } from "./tipos";

const sitio = join(__dirname, "../..");
const todas: Contenido[] = Object.values(HERRAMIENTAS);

describe("herramientas del sitio", () => {
  it("cada una tiene página, está en LANDINGS y en el sitemap", () => {
    const sitemap = readFileSync(join(sitio, "sitemap.xml/route.ts"), "utf8");
    for (const h of todas) {
      expect(existsSync(join(sitio, h.ruta.slice(1), "page.tsx")), h.ruta).toBe(true);
      expect(LANDINGS as readonly string[]).toContain(h.ruta);
      expect(sitemap).toContain(`"${h.ruta}"`);
    }
  });

  it("título, descripción y enlaces relacionados válidos", () => {
    const rutas = new Set([...todas, ...OTRAS_PAGINAS].map((h) => h.ruta));
    for (const h of todas) {
      expect(h.titulo.length, h.titulo).toBeLessThanOrEqual(62);
      expect(h.descripcion.length, h.descripcion).toBeLessThanOrEqual(165);
      expect(h.preguntas.length).toBeGreaterThanOrEqual(4);
      for (const r of h.relacionadas) expect(rutas.has(r), `${h.ruta} → ${r}`).toBe(true);
      expect(h.relacionadas).not.toContain(h.ruta);
      expect(TARJETAS_HERRAMIENTAS.map((t) => t.nombre)).toContain(h.imagen ?? h.ruta.slice(1));
    }
  });

  it("cada calculadora da un resultado sin NaN con sus valores iniciales", () => {
    for (const [id, def] of Object.entries(DEFINICIONES)) {
      const v: Valores = {};
      for (const c of def.campos) v[c.clave] = typeof c.inicial === "function" ? c.inicial(v) : c.inicial;
      const r = def.calcular(v);
      const texto = JSON.stringify(r);
      expect(texto, id).not.toMatch(/NaN|Infinity|undefined/);
      expect(r.destacado.valor, id).toMatch(/\d/);
    }
  });
});

describe("compartir y notas", () => {
  it("parte la nota en frases sin cortar «p. m.»", async () => {
    const { frases } = await import("./compartir");
    expect(frases("Hora nocturna: de 7:00 p. m. a 6:00 a. m. Jornada de 42 horas. ¿Dudas? Pregunta.")).toEqual(["Hora nocturna: de 7:00 p. m. a 6:00 a. m.", "Jornada de 42 horas.", "¿Dudas? Pregunta."]);
  });

  it("el texto para compartir no repite el total", async () => {
    const { textoParaCompartir } = await import("./compartir");
    const t = textoParaCompartir({ destacado: { etiqueta: "Total", valor: "$10" }, filas: [{ etiqueta: "Prima", valor: "$4" }, { etiqueta: "Total", valor: "$10", fuerte: true }] }, "https://myhousecol.co/x");
    expect(t).toBe("*Total: $10*\n• Prima: $4\n\nCálculo aproximado hecho en https://myhousecol.co/x");
  });

  it("todas las notas de las calculadoras se parten en frases completas", async () => {
    const { frases } = await import("./compartir");
    for (const [id, def] of Object.entries(DEFINICIONES)) {
      const v: Valores = {};
      for (const c of def.campos) v[c.clave] = typeof c.inicial === "function" ? c.inicial(v) : c.inicial;
      const nota = def.calcular(v).nota;
      if (nota) for (const f of frases(nota)) expect(f.length, id).toBeGreaterThan(8);
    }
  });
});
