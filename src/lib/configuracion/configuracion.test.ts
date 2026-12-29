import { describe, expect, it } from "vitest";
import { problemaDelPatron, probarPatron } from "./index";

describe("problemaDelPatron", () => {
  it("acepta nombres de comercio", () => {
    expect(problemaDelPatron("Éxito")).toBeNull();
    expect(problemaDelPatron("netflix")).toBeNull();
    expect(problemaDelPatron("D1")).toBeNull();
  });

  it("rechaza canales y palabras del banco, que mandarían todo a una categoría", () => {
    expect(problemaDelPatron("nequi")).toMatch(/no dice a quién/);
    expect(problemaDelPatron("pago pse")).toMatch(/no dice a quién/);
    expect(problemaDelPatron("transferencia")).toMatch(/no dice a quién/);
  });

  it("pide al menos 2 letras", () => {
    expect(problemaDelPatron(" a ")).toMatch(/al menos 2/);
  });
});

describe("probarPatron", () => {
  const mercado = "cat-mercado";
  const salidas = "cat-salidas";
  const movimientos = [
    { comercio: "EXITO LAURELES", category_id: mercado, tipo: "gasto" },
    { comercio: "Éxito Laureles", category_id: null, tipo: "gasto" },
    { comercio: "COMPRA EN EXITO EXPRESS", category_id: salidas, tipo: "gasto" },
    { comercio: "EXITOSO SAS", category_id: salidas, tipo: "gasto" },
    { comercio: "D1 CENTRO", category_id: mercado, tipo: "gasto" },
  ];

  it("cuenta coincidencias por palabra completa, sin tildes ni mayúsculas", () => {
    const r = probarPatron("exito", mercado, movimientos, []);
    expect(r.coinciden).toBe(3);
    expect(r.conOtraCategoria).toBe(2);
    expect(r.ejemplos.map((e) => e.comercio)).toContain("COMPRA EN EXITO EXPRESS");
    expect(r.ejemplos.map((e) => e.comercio)).not.toContain("EXITOSO SAS");
    expect(r.laGanaria).toBeNull();
  });

  it("avisa si una regla más específica ya existente le ganaría", () => {
    const r = probarPatron("exito", mercado, movimientos, [{ patron: "exito express", category_id: salidas, ambito: null, activa: true }]);
    expect(r.laGanaria).toBe("exito express");
  });

  it("ignora reglas pausadas y la misma regla que se está probando", () => {
    const reglas = [
      { patron: "exito express", category_id: salidas, ambito: null, activa: false },
      { patron: "EXITO", category_id: salidas, ambito: null, activa: true },
    ];
    expect(probarPatron("exito", mercado, movimientos, reglas).laGanaria).toBeNull();
  });
});
