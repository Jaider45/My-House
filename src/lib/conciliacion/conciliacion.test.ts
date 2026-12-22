import { describe, expect, it } from "vitest";
import { buscarPar, buscarRegistrado, emparejarExtracto, similares, sugerirContraparte, type Candidato, type FilaExtracto, type Pago, type Registrado } from ".";

const DEUDAS = "11111111-1111-4111-8111-111111111111";
const MERCADO = "22222222-2222-4222-8222-222222222222";
const DEUDA = "33333333-3333-4333-8333-333333333333";
const OTRA_DEUDA = "44444444-4444-4444-8444-444444444444";
const REGLA = "55555555-5555-4555-8555-555555555555";

const c = (x: Partial<Candidato>): Candidato => ({
  id: "c",
  fecha: "2026-11-10",
  monto: 450_000,
  tipo: "gasto",
  estado: "confirmado",
  category_id: null,
  debt_id: null,
  recurring_rule_id: null,
  comercio: null,
  ...x,
});
const p = (x: Partial<Pago>): Pago => ({ tipo: "gasto", fecha: "2026-11-10", monto: 450_000, category_id: null, comercio: null, ...x });

describe("similares", () => {
  it("compara palabras significativas sin tildes ni palabras de relleno", () => {
    expect(similares("Cuota Bancolombia", "BANCOLOMBIA PSE 0012")).toBe(true);
    expect(similares("Pago cuota", "Cuota abono")).toBe(false);
    expect(similares("Enel", "Codensa")).toBe(false);
    expect(similares(null, "Algo")).toBe(false);
  });
});

describe("buscarPar", () => {
  it("el mismo monto a ±2 días ya estaba registrado", () => {
    expect(buscarPar(p({}), [c({ fecha: "2026-11-12" })])?.motivo).toBe("mismo");
    expect(buscarPar(p({}), [c({ fecha: "2026-11-13" })])).toBeNull();
  });

  it("confirma la cuota pendiente de la deuda aunque el monto cambie un poco", () => {
    const pendiente = c({ id: "prog", estado: "programado", fecha: "2026-11-15", monto: 430_000, debt_id: DEUDA, category_id: DEUDAS });
    const par = buscarPar(p({ debt_id: DEUDA, category_id: DEUDAS, comercio: "Banco" }), [pendiente]);
    expect(par).toEqual({ candidato: pendiente, motivo: "pago_fijo" });
  });

  it("no cruza deudas distintas", () => {
    const pendiente = c({ estado: "programado", debt_id: OTRA_DEUDA });
    expect(buscarPar(p({ debt_id: DEUDA }), [pendiente])).toBeNull();
  });

  it("el pago fijo que nombró la familia gana aunque el monto sea otro", () => {
    const pendiente = c({ id: "arriendo", estado: "programado", fecha: "2026-11-25", monto: 1_800_000, recurring_rule_id: REGLA });
    expect(buscarPar(p({ monto: 1_850_000, recurring_rule_id: REGLA }), [pendiente])?.candidato.id).toBe("arriendo");
  });

  it("reconoce el pago fijo por el nombre con monto parecido", () => {
    const pendiente = c({ estado: "programado", comercio: "Internet Claro", monto: 120_000, fecha: "2026-11-05" });
    expect(buscarPar(p({ comercio: "CLARO COLOMBIA", monto: 125_900 }), [pendiente])?.motivo).toBe("pago_fijo");
    expect(buscarPar(p({ comercio: "CLARO COLOMBIA", monto: 200_000 }), [pendiente])).toBeNull();
  });

  it("por categoría solo con el mismo monto: un mercado de otro valor no confirma el pago fijo de mercado", () => {
    const pendiente = c({ estado: "programado", category_id: MERCADO, monto: 800_000 });
    expect(buscarPar(p({ category_id: MERCADO, monto: 750_000, comercio: "Éxito" }), [pendiente])).toBeNull();
    expect(buscarPar(p({ category_id: MERCADO, monto: 800_000, fecha: "2026-11-16" }), [pendiente])?.motivo).toBe("pago_fijo");
  });

  it("un gasto registrado sin deuda se liga a la deuda que se abona", () => {
    const registrado = c({ id: "r", fecha: "2026-11-07", category_id: DEUDAS });
    expect(buscarPar(p({ debt_id: DEUDA, category_id: DEUDAS }), [registrado])).toEqual({ candidato: registrado, motivo: "ligar_deuda" });
  });

  it("en el registro a mano solo mira pendientes", () => {
    expect(buscarPar(p({}), [c({})], { soloPendientes: true })).toBeNull();
    expect(buscarPar(p({}), [c({ estado: "programado" })], { soloPendientes: true })?.motivo).toBe("pago_fijo");
  });

  it("prefiere el candidato más cercano", () => {
    const lejos = c({ id: "lejos", estado: "programado", debt_id: DEUDA, fecha: "2026-11-01" });
    const cerca = c({ id: "cerca", estado: "programado", debt_id: DEUDA, fecha: "2026-11-11" });
    expect(buscarPar(p({ debt_id: DEUDA }), [lejos, cerca])?.candidato.id).toBe("cerca");
  });

  it("ignora otro tipo", () => {
    expect(buscarPar(p({ tipo: "ingreso" }), [c({})])).toBeNull();
  });
});

describe("buscarRegistrado", () => {
  const pendiente = c({ id: "prog", estado: "programado", fecha: "2026-11-15", recurring_rule_id: REGLA, comercio: "Cuota Bancolombia", debt_id: DEUDA });

  it("encuentra el comprobante ya registrado de ese pago fijo", () => {
    const comprobante = c({ id: "ocr", fecha: "2026-11-13", comercio: "Bancolombia" });
    expect(buscarRegistrado(pendiente, [comprobante])?.id).toBe("ocr");
  });

  it("no une con movimientos de otro pago fijo ni con otro monto sin relación", () => {
    expect(buscarRegistrado(pendiente, [c({ recurring_rule_id: "otra", comercio: "Bancolombia" })])).toBeNull();
    expect(buscarRegistrado(pendiente, [c({ monto: 90_000, comercio: "Panadería" })])).toBeNull();
  });
});

describe("familia de categorías", () => {
  it("un arriendo registrado en «Vivienda» confirma el pago fijo de «Vivienda › Arriendo» aunque el monto cambie", () => {
    const pendiente = c({ estado: "programado", category_id: "arriendo", raiz: "vivienda", monto: 1_200_000, fecha: "2026-11-05", comercio: "Arriendo" });
    expect(buscarPar(p({ category_id: "vivienda", raiz: "vivienda", monto: 1_250_000, comercio: "Don Carlos" }), [pendiente], { soloPendientes: true })?.motivo).toBe("pago_fijo");
    expect(buscarPar(p({ category_id: "mercado", raiz: "hogar", monto: 1_250_000, comercio: "Don Carlos" }), [pendiente], { soloPendientes: true })).toBeNull();
  });
});

describe("similares con canales de pago", () => {
  it("«Nequi» no hace parecidos a dos pagos: dice cómo se pagó, no a quién", () => {
    expect(similares("TRANSFERENCIA NEQUI", "Nequi Juan")).toBe(false);
    expect(similares("PAGO NEQUI JUAN PEREZ", "Juan Pérez")).toBe(true);
  });
});

const CUENTA = "banco";
const r = (x: Partial<Registrado>): Registrado => ({ ...c({}), account_id: CUENTA, cuenta_destino_id: null, import_hash: null, origen: "ocr", ...x });
const fila = (x: Partial<FilaExtracto>): FilaExtracto => ({ fecha: "2026-11-11", monto: 450_000, tipo: "gasto", descripcion: "TRANSFERENCIA NEQUI", ...x });

describe("emparejarExtracto", () => {
  it("la captura de Nequi («Juan Pérez») y la fila «TRANSFERENCIA NEQUI» del banco son el mismo pago", () => {
    const captura = r({ id: "captura", comercio: "Juan Pérez", fecha: "2026-11-10" });
    const [x] = emparejarExtracto([fila({})], ["h"], [captura], CUENTA);
    expect(x).toEqual({ estado: "registrado", par: { id: "captura", comercio: "Juan Pérez", fecha: "2026-11-10", monto: 450_000, programado: false } });
  });

  it("el banco asienta hasta 5 días después, no 6", () => {
    const captura = r({ comercio: "Juan Pérez", fecha: "2026-11-05" });
    expect(emparejarExtracto([fila({ fecha: "2026-11-10" })], ["h"], [captura], CUENTA)[0].estado).toBe("registrado");
    expect(emparejarExtracto([fila({ fecha: "2026-11-11" })], ["h"], [captura], CUENTA)[0].estado).toBe("nuevo");
  });

  it("un nombre que contradice (Éxito vs Juan Pérez) no se une solo: pregunta", () => {
    const captura = r({ comercio: "Juan Pérez" });
    expect(emparejarExtracto([fila({ descripcion: "COMPRA POS EXITO CL80" })], ["h"], [captura], CUENTA)[0].estado).toBe("posible");
  });

  it("registrado en otra cuenta (eligió mal la cuenta): pregunta", () => {
    const captura = r({ comercio: "Juan Pérez", account_id: "nequi" });
    expect(emparejarExtracto([fila({})], ["h"], [captura], CUENTA)[0].estado).toBe("posible");
  });

  it("el pago fijo pendiente se confirma con la fila del banco aunque la descripción sea genérica", () => {
    const arriendo = r({ id: "arriendo", estado: "programado", comercio: "Arriendo", monto: 1_200_000, fecha: "2026-11-05", origen: "recurrente" });
    const [x] = emparejarExtracto([fila({ monto: 1_200_000, fecha: "2026-11-08" })], ["h"], [arriendo], CUENTA);
    expect(x.estado).toBe("pago_fijo");
    expect(x.par?.programado).toBe(true);
  });

  it("el pago de la tarjeta (transferencia registrada) es la fila de gasto del banco", () => {
    const pagoTarjeta = r({ tipo: "transferencia", comercio: "Pago tarjeta Visa", cuenta_destino_id: "visa" });
    expect(emparejarExtracto([fila({ descripcion: "PAGO TARJETA VISA" })], ["h"], [pagoTarjeta], CUENTA)[0].estado).toBe("registrado");
  });

  it("dos capturas de $450.000 y dos filas: cada una con la de su fecha", () => {
    const a = r({ id: "a", comercio: "Juan", fecha: "2026-11-01" });
    const b = r({ id: "b", comercio: "Rosa", fecha: "2026-11-09" });
    const pares = emparejarExtracto([fila({ fecha: "2026-11-10" }), fila({ fecha: "2026-11-02" })], ["h1", "h2"], [a, b], CUENTA);
    expect(pares.map((x) => x.par?.id)).toEqual(["b", "a"]);
  });

  it("dos capturas idénticas el mismo día para una sola fila: no adivina", () => {
    const pares = emparejarExtracto([fila({})], ["h"], [r({ id: "a", comercio: "Juan" }), r({ id: "b", comercio: "Rosa" })], CUENTA);
    expect(pares[0].estado).toBe("posible");
  });

  it("lo ya importado es duplicado y no se une dos veces", () => {
    const ya = r({ import_hash: "h", origen: "importacion" });
    expect(emparejarExtracto([fila({})], ["h"], [ya], CUENTA)[0].estado).toBe("duplicado");
  });
});

describe("sugerirContraparte", () => {
  const historia = [
    { fecha: "2026-09-10", monto: 350_000, tipo: "gasto", comercio: "Doña Rosa (aseo)", category_id: "aseo" },
    { fecha: "2026-10-10", monto: 350_000, tipo: "gasto", comercio: "doña rosa (aseo)", category_id: "aseo" },
    { fecha: "2026-10-12", monto: 351_000, tipo: "gasto", comercio: "Transferencia Nequi", category_id: null },
  ];
  it("una transferencia genérica del mismo monto de siempre: «¿Es Doña Rosa?»", () => {
    expect(sugerirContraparte(fila({ monto: 350_000 }), historia)).toEqual({ comercio: "Doña Rosa (aseo)", category_id: "aseo", veces: 2 });
  });
  it("no sugiere para una descripción que ya dice a quién, ni con montos distintos", () => {
    expect(sugerirContraparte(fila({ monto: 350_000, descripcion: "PAGO ENEL" }), historia)).toBeNull();
    expect(sugerirContraparte(fila({ monto: 90_000 }), historia)).toBeNull();
  });
});

describe("captura que llega después del extracto", () => {
  it("encuentra la fila genérica importada aunque el banco la asentara 4 días después", () => {
    const importado = c({ id: "banco", comercio: "TRANSFERENCIA NEQUI", fecha: "2026-11-14" });
    expect(buscarPar(p({ comercio: "Juan Pérez" }), [importado])?.candidato.id).toBe("banco");
  });
  it("con un nombre del banco que sí dice a quién, sigue la regla de ±2 días", () => {
    expect(buscarPar(p({ comercio: "Juan Pérez" }), [c({ comercio: "COMPRA EXITO", fecha: "2026-11-14" })])).toBeNull();
  });
});
