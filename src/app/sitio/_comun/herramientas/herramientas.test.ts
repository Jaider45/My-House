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
