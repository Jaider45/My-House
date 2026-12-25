import { describe, expect, it } from "vitest";
import { casillas, cuota, LISTAS, METAS, nombreArchivo, normalizarMeta, periodos, PLAZOS, svgPlantilla, type Estilo, type Frecuencia } from "./plantilla-ahorro";

const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);

describe("plantilla de ahorro", () => {
  it("las casillas suman la meta exacta en toda combinación", () => {
    for (const meta of [...METAS, 150_000, 1_234_000, 37_500_000, 100_000_000])
      for (const meses of PLAZOS)
        for (const frecuencia of ["semanal", "quincenal", "mensual"] as Frecuencia[])
          for (const estilo of ["variado", "igual"] as Estilo[]) {
            const l = casillas({ meta, meses, frecuencia, estilo });
            expect(suma(l)).toBe(meta);
            expect(l.every((v) => v > 0 && Number.isInteger(v))).toBe(true);
            expect(l.length).toBeLessThanOrEqual(96);
          }
  });

  it("montos iguales: una casilla por periodo", () => {
    expect(periodos(12, "semanal")).toBe(52);
    expect(periodos(6, "quincenal")).toBe(12);
    expect(cuota(5_000_000, 12, "quincenal")).toBe(209_000);
    const l = casillas({ meta: 5_000_000, meses: 12, frecuencia: "quincenal", estilo: "igual" });
    expect(l).toHaveLength(24);
    expect(l[0]).toBe(209_000);
  });

  it("montos variados: varios valores bonitos y orden estable", () => {
    const o = { meta: 5_000_000, meses: 12, frecuencia: "quincenal" as const, estilo: "variado" as const };
    const l = casillas(o);
    expect(new Set(l).size).toBeGreaterThanOrEqual(3);
    expect(l.length).toBeGreaterThanOrEqual(36);
    expect(casillas(o)).toEqual(l);
  });

  it("normaliza la meta y nombra los archivos", () => {
    expect(normalizarMeta(12)).toBe(100_000);
    expect(normalizarMeta(1_234_567)).toBe(1_235_000);
    expect(normalizarMeta(Number.NaN)).toBe(5_000_000);
    expect(nombreArchivo(1_000_000, 6)).toBe("ahorro-1-millon-6-meses");
    expect(nombreArchivo(10_000_000, 12)).toBe("ahorro-10-millones-12-meses");
  });

  it("dibuja una hoja con la meta", () => {
    for (const o of LISTAS) {
      const s = svgPlantilla(o);
      expect(s.startsWith("<svg")).toBe(true);
      expect(s).toContain("Meta: $");
    }
  });
});

describe("meta frente al ingreso", () => {
  it("clasifica el esfuerzo y sugiere una meta o un plazo realistas", async () => {
    const { evaluarIngreso } = await import("./plantilla-ahorro");
    expect(evaluarIngreso(5_000_000, 12, 6_000_000)).toMatchObject({ aporteMensual: 417_000, porcentaje: 7, esfuerzo: "comoda" });
    expect(evaluarIngreso(5_000_000, 12, 2_500_000).esfuerzo).toBe("exigente");
    const alta = evaluarIngreso(5_000_000, 6, 1_750_000);
    expect(alta).toMatchObject({ aporteMensual: 834_000, porcentaje: 48, esfuerzo: "alta", metaSugerida: 2_100_000, mesesSugeridos: 15 });
  });
});
