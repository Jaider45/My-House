import { describe, expect, it } from "vitest";
import { planDeshacer, previoDe, type MovLote } from "./deshacer";
import { corteDe, cuotasFacturadas, estadoTarjeta, porFacturar } from "./tarjeta";

const BANCO = "banco";
const NEQUI = "nequi";
const VISA = "visa";

const mov = (m: Partial<MovLote> & { id: string }): MovLote => ({
  tipo: "gasto",
  account_id: BANCO,
  cuenta_destino_id: null,
  import_hash: null,
  import_hash_destino: null,
  import_batch_id: null,
  comercio: null,
  descripcion_banco: null,
  ...m,
});

describe("previoDe", () => {
  it("guarda solo las columnas que cambian", () => {
    expect(previoDe({ tipo: "ingreso", account_id: NEQUI, import_hash: "h1", comercio: "x" }, { tipo: "transferencia", account_id: NEQUI, import_hash_destino: "h2" })).toEqual({
      tipo: "ingreso",
      import_hash_destino: null,
    });
  });
  it("ignora columnas que no son de la conciliación", () => {
    expect(previoDe({ nota: "a" }, { nota: "b" })).toEqual({});
  });
});

describe("planDeshacer", () => {
  it("devuelve a como estaba lo que el lote unió sin crear (captura, pago fijo)", () => {
    const p = planDeshacer("L", [], [{ lote_id: "L", transaction_id: "t1", previo: { import_hash: null, estado: "programado", monto: 100 } }]);
    expect(p.cambios).toEqual([{ id: "t1", cambios: { import_hash: null, estado: "programado", monto: 100 } }]);
    expect(p.unionesBorrar).toEqual([]);
  });

  it("banco importado después volvió transferencia el ingreso del Nequi: deshacer el banco lo devuelve a ingreso", () => {
    // El lote del banco (L) unió el ingreso que había creado el lote del Nequi (N).
    const previo = { tipo: "ingreso", account_id: NEQUI, cuenta_destino_id: null, import_hash: "hn", import_hash_destino: null, comercio: "RECIBISTE", category_id: "c" };
    const p = planDeshacer("L", [], [{ lote_id: "L", transaction_id: "t1", previo }]);
    expect(p.cambios[0].cambios).toEqual(previo);
  });

  it("deshacer el Nequi (que creó el ingreso) deja el gasto del banco que lo había vuelto transferencia", () => {
    const creado = mov({ id: "t1", tipo: "transferencia", account_id: BANCO, cuenta_destino_id: NEQUI, import_hash: "hb", import_hash_destino: "hn", import_batch_id: "N", comercio: "A Nequi", descripcion_banco: "TRANSFERENCIA NEQUI" });
    const p = planDeshacer("N", [creado], [{ lote_id: "B", transaction_id: "t1", previo: { tipo: "ingreso", account_id: NEQUI, cuenta_destino_id: null, import_hash: "hn", import_hash_destino: null } }]);
    expect(p.cambios).toEqual([
      { id: "t1", cambios: { tipo: "gasto", cuenta_destino_id: null, import_hash_destino: null, category_id: null, comercio: "TRANSFERENCIA NEQUI", import_batch_id: "B" } },
    ]);
    expect(p.unionesBorrar).toEqual([{ lote_id: "B", transaction_id: "t1" }]);
  });

  it("deshacer el banco (que creó el gasto) deja el ingreso del Nequi que lo volvió transferencia", () => {
    const creado = mov({ id: "t1", tipo: "transferencia", account_id: BANCO, cuenta_destino_id: NEQUI, import_hash: "hb", import_hash_destino: "hn", import_batch_id: "B" });
    const p = planDeshacer("B", [creado], [{ lote_id: "N", transaction_id: "t1", previo: { tipo: "gasto", cuenta_destino_id: null, import_hash_destino: null } }]);
    expect(p.cambios[0]).toEqual({
      id: "t1",
      cambios: { tipo: "ingreso", account_id: NEQUI, cuenta_destino_id: null, import_hash: "hn", import_hash_destino: null, descripcion_banco: null, category_id: null, comercio: "Sin detalle", import_batch_id: "N" },
    });
  });

  it("pago de tarjeta creado por el banco y conciliado por la tarjeta: deshacer el banco solo quita su huella", () => {
    const creado = mov({ id: "t1", tipo: "transferencia", account_id: BANCO, cuenta_destino_id: VISA, import_hash: "hb", import_hash_destino: "hv", import_batch_id: "B" });
    const p = planDeshacer("B", [creado], [{ lote_id: "V", transaction_id: "t1", previo: { import_hash_destino: null, descripcion_banco: null } }]);
    expect(p.cambios).toEqual([{ id: "t1", cambios: { import_hash: null, import_batch_id: "V" } }]);
  });

  it("lo creado sin uniones de otros lotes no se toca: se borra con el lote", () => {
    const p = planDeshacer("L", [mov({ id: "t1", import_batch_id: "L", import_hash: "h" })], []);
    expect(p).toEqual({ cambios: [], unionesBorrar: [] });
  });
});

describe("compras a cuotas", () => {
  it("el primer corte después de la compra la trae", () => {
    expect(corteDe(5, "2026-12-03")).toBe("2026-12-05");
    expect(corteDe(5, "2026-12-05")).toBe("2026-12-05");
    expect(corteDe(5, "2026-12-06")).toBe("2027-01-05");
  });

  it("cuenta las cuotas cobradas hasta el corte", () => {
    const d = { fecha: "2026-10-10", monto: 1_200_000, cuotas: 12 };
    expect(cuotasFacturadas(d, 5, "2026-11-05")).toBe(1);
    expect(cuotasFacturadas(d, 5, "2026-12-05")).toBe(2);
    expect(cuotasFacturadas(d, 5, "2026-10-05")).toBe(0);
    expect(cuotasFacturadas(d, 5, "2028-01-05")).toBe(12);
    expect(porFacturar(d, 5, "2026-12-05")).toBe(1_000_000);
    expect(porFacturar(d, 5, "2028-01-05")).toBe(0);
  });

  it("la última cuota se lleva el redondeo", () => {
    const d = { fecha: "2026-10-10", monto: 100_000, cuotas: 3 };
    expect(porFacturar(d, 5, "2026-11-05")).toBe(66_667);
    expect(porFacturar(d, 5, "2026-12-05")).toBe(33_334);
    expect(porFacturar(d, 5, "2027-01-05")).toBe(0);
  });

  it("por pagar no incluye lo que falta facturar de las compras a cuotas", () => {
    // Deuda de 1.300.000: un televisor de 1.200.000 a 12 cuotas (2 cobradas al corte del 5 de diciembre) + 100.000.
    const tv = { fecha: "2026-10-10", monto: 1_200_000, cuotas: 12 };
    const e = estadoTarjeta({ saldo: -1_300_000, dia_corte: 5, dia_pago: 20 }, [], "2026-12-10", [tv])!;
    expect(e.diferido).toBe(1_000_000);
    expect(e.facturado).toBe(300_000);
    expect(e.porPagar).toBe(300_000);
  });

  it("una compra a cuotas después del corte va completa a compras nuevas, sin restarse dos veces", () => {
    const d = { fecha: "2026-12-08", monto: 600_000, cuotas: 6 };
    const e = estadoTarjeta({ saldo: -700_000, dia_corte: 5, dia_pago: 20 }, [{ fecha: "2026-12-08", efecto: -600_000 }], "2026-12-10", [d])!;
    expect(e.diferido).toBe(0);
    expect(e.nuevas).toBe(600_000);
    expect(e.porPagar).toBe(100_000);
  });
});
