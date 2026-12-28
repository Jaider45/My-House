import { describe, expect, it } from "vitest";
import { comercioVacio, faltantes, preguntaDe } from "./faltantes";

describe("faltantes", () => {
  it("lista lo vacío en el orden en que se pregunta, con la categoría al final", () => {
    expect(faltantes({ monto: null, fecha: null, comercio: "", categoria: null })).toEqual(["monto", "fecha", "comercio", "categoria"]);
    expect(faltantes({ monto: 25000, fecha: "2026-12-01", comercio: "Éxito", categoria: "id" })).toEqual([]);
  });

  it("toma como vacío el comercio que el modelo no supo", () => {
    for (const c of ["", "  ", "No especificado", "desconocido", "N/A", "Comprobante", "sin nombre", "Pago", "compra", "Pago por identificar", "gasto sin identificar"]) expect(comercioVacio(c)).toBe(true);
    expect(comercioVacio("Panadería La Espiga")).toBe(false);
  });

  it("pregunta con las palabras de la app según el tipo", () => {
    expect(preguntaDe("comercio")).toBe("¿En qué lugar realizaste la compra?");
    expect(preguntaDe("categoria")).toBe("¿Cuál es la categoría de este gasto?");
    expect(preguntaDe("comercio", "ingreso")).toBe("¿Quién te hizo este pago?");
  });
});
