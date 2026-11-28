import { describe, expect, it } from "vitest";
import { analizarGastos, gastoPorMes, type CatAnalisis, type MovGasto } from ".";

const cat = (id: string, nombre: string, extra: Partial<CatAnalisis> = {}): CatAnalisis => ({ id, nombre, padre_id: null, tipo: "variable", es_esencial: false, excluir_de_costo_vida: false, ...extra });
const categorias = [
  cat("mercado", "Mercado", { es_esencial: true }),
  cat("frutas", "Frutas", { padre_id: "mercado", es_esencial: true }),
  cat("ocio", "Entretenimiento"),
  cat("cafe", "Cafés y antojos", { padre_id: "ocio" }),
  cat("arriendo", "Vivienda", { tipo: "fijo", es_esencial: true }),
  cat("ahorro", "Ahorro e inversión", { excluir_de_costo_vida: true }),
];
const m = (monto: number, category_id: string | null, comercio: string | null = null, fecha = "2026-11-10"): MovGasto => ({ fecha, monto, comercio, category_id });
const base = { anteriores: [] as MovGasto[], categorias, meses: 1, hormiga: { tope: 25_000, veces: 4 } };

describe("analizarGastos", () => {
  it("agrupa por categoría principal con sus subcategorías, ordenado, y deja fuera el ahorro", () => {
    const a = analizarGastos({
      ...base,
      movimientos: [m(1_500_000, "arriendo"), m(300_000, "mercado"), m(100_000, "frutas"), m(50_000, null), m(800_000, "ahorro")],
    });
    expect(a.total).toBe(1_950_000);
    expect(a.porCategoria.map((f) => [f.nombre, f.total, f.pct])).toEqual([
      ["Vivienda", 1_500_000, 76.9],
      ["Mercado", 400_000, 20.5],
      ["Sin categoría", 50_000, 2.6],
    ]);
    expect(a.porCategoria[1].hijas).toEqual([
      { id: null, nombre: "Mercado (general)", total: 300_000 },
      { id: "frutas", nombre: "Frutas", total: 100_000 },
    ]);
  });

  it("compara con el periodo anterior", () => {
    const a = analizarGastos({ ...base, movimientos: [m(120_000, "mercado")], anteriores: [m(100_000, "mercado"), m(50_000, "ocio")] });
    expect(a.totalAnterior).toBe(150_000);
    expect(a.variacion).toBe(-20);
    expect(a.porCategoria[0].anterior).toBe(100_000);
    expect(analizarGastos({ ...base, movimientos: [m(1, "mercado")] }).variacion).toBeNull();
  });

  it("gasto hormiga: compras pequeñas, no esenciales, que se repiten 4 o más veces al mes", () => {
    const cafes = Array.from({ length: 6 }, (_, i) => m(8_500, "cafe", `COMPRA EN JUAN VALDEZ ${i}`));
    const tienda = Array.from({ length: 5 }, () => m(4_000, null, "TIENDA DON PEPE"));
    const frutas = Array.from({ length: 8 }, () => m(12_000, "frutas", "FRUVER LA 80")); // esencial: no es hormiga
    const pocas = Array.from({ length: 3 }, () => m(9_000, "ocio", "CINE COLOMBIA")); // menos de 4
    const caras = Array.from({ length: 5 }, () => m(60_000, "ocio", "BAR EL CIELO")); // más del tope
    const a = analizarGastos({ ...base, movimientos: [...cafes, ...tienda, ...frutas, ...pocas, ...caras] });
    expect(a.hormiga.comercios.map((h) => [h.nombre, h.veces, h.total, h.promedio, h.anual])).toEqual([
      ["JUAN VALDEZ", 6, 51_000, 8_500, 612_000],
      ["TIENDA DON PEPE", 5, 20_000, 4_000, 240_000],
    ]);
    expect(a.hormiga).toMatchObject({ total: 71_000, compras: 11, anual: 852_000 });
  });

  it("en varios meses, la frecuencia es el promedio mensual", () => {
    const tresMeses = Array.from({ length: 9 }, () => m(5_000, "ocio", "OXXO"));
    expect(analizarGastos({ ...base, meses: 3, movimientos: tresMeses }).hormiga.comercios).toHaveLength(0); // 3 por mes
    const doce = Array.from({ length: 12 }, () => m(5_000, "ocio", "OXXO"));
    const a = analizarGastos({ ...base, meses: 3, movimientos: doce });
    expect(a.hormiga.comercios[0]).toMatchObject({ veces: 12, total: 60_000, anual: 240_000 });
  });

  it("top de comercios por total", () => {
    const a = analizarGastos({ ...base, movimientos: [m(10_000, null, "D1 CALLE 10"), m(20_000, null, "D1 CALLE 10"), m(50_000, null, "EXITO"), m(1, null, null)] });
    expect(a.comercios).toEqual([
      { nombre: "EXITO", veces: 1, total: 50_000 },
      { nombre: "D1 CALLE", veces: 2, total: 30_000 },
    ]);
  });
});

describe("nombre visible del comercio", () => {
  it("quita lo que agrega el banco", async () => {
    const { bonito } = await import(".");
    expect(bonito("COMPRA EN  JUAN VALDEZ 0")).toBe("JUAN VALDEZ");
    expect(bonito("PAGO PSE EPM")).toBe("EPM");
    expect(bonito("Debito automatico Netflix #4471")).toBe("Netflix");
    expect(bonito("TIENDA DON PEPE")).toBe("TIENDA DON PEPE");
  });
});

describe("gastoPorMes", () => {
  it("suma por mes, con ceros y sin el ahorro", () => {
    const r = gastoPorMes([m(100, "mercado", null, "2026-09-03"), m(50, "ocio", null, "2026-11-01"), m(999, "ahorro", null, "2026-11-02"), m(7, null, null, "2026-08-30")], categorias, ["2026-09", "2026-10", "2026-11"]);
    expect(r).toEqual([
      { mes: "2026-09", total: 100 },
      { mes: "2026-10", total: 0 },
      { mes: "2026-11", total: 50 },
    ]);
  });
});
