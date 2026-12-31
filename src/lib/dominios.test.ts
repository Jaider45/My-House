import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RUTAS_APP, dominioCompartido } from "./dominios";

/** Primeros segmentos de las páginas de src/app (sin grupos, slots, privadas, `.well-known`, api ni el sitio). */
function segmentosApp(dir = join(__dirname, "../app")): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => {
      if (d.name.startsWith("(")) return segmentosApp(join(dir, d.name));
      if (/^[@_[.]/.test(d.name) || d.name === "api" || d.name === "sitio" || d.name === "legal") return [];
      return [d.name];
    });
}

describe("RUTAS_APP", () => {
  it("incluye cada pantalla de la app, para que el dominio principal la redirija y no responda 404", () => {
    const faltan = segmentosApp().filter((s) => !RUTAS_APP.has(s) && s !== "terminos" && s !== "privacidad");
    expect(faltan).toEqual([]);
  });
});

describe("dominioCompartido", () => {
  it("comparte las cookies cuando la app es subdominio del sitio", () => {
    expect(dominioCompartido("app.myhousecol.co", "myhousecol.co")).toBe("myhousecol.co");
    expect(dominioCompartido("app.casa.test:3100", "casa.test:3100")).toBe("casa.test");
  });
  it("no comparte entre dominios distintos ni en local", () => {
    expect(dominioCompartido("app.otro.co", "myhousecol.co")).toBeUndefined();
    expect(dominioCompartido("localhost:3000", "localhost:3000")).toBeUndefined();
    expect(dominioCompartido("", "")).toBeUndefined();
    expect(dominioCompartido("xmyhousecol.co", "myhousecol.co")).toBeUndefined();
  });
});
