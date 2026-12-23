import { describe, expect, it } from "vitest";
import { emparejarExtracto, type FilaExtracto, type Registrado } from ".";
import { buscarTransferenciaPendiente, cuentasMencionadas, esPagoTarjeta, pagoDeTarjeta, pareceEntrePropias, tarjetaDelPago, type CuentaPropia } from "./propias";
import { estadoTarjeta, limiteDePago, ultimoCorte } from "./tarjeta";

const BANCO = "00000000-0000-4000-8000-00000000000b";
const NEQUI = "00000000-0000-4000-8000-00000000000e";
const VISA = "00000000-0000-4000-8000-00000000000a";
const MASTER = "00000000-0000-4000-8000-00000000000c";

const banco: CuentaPropia = { id: BANCO, tipo: "banco", nombre: "Bancolombia Ahorros", entidad: "Bancolombia" };
const nequi: CuentaPropia = { id: NEQUI, tipo: "billetera", nombre: "Nequi", entidad: "Nequi" };
const visa: CuentaPropia = { id: VISA, tipo: "tarjeta", nombre: "Visa Oro", entidad: "Bancolombia", ultimos4: "4567" };
const master: CuentaPropia = { id: MASTER, tipo: "tarjeta", nombre: "Mastercard Falabella", entidad: "Falabella", ultimos4: "9012" };
const cuentas = [banco, nequi, visa];

const fila = (x: Partial<FilaExtracto>): FilaExtracto => ({ fecha: "2026-12-19", monto: 200_000, tipo: "gasto", descripcion: "TRANSFERENCIA NEQUI", ...x });
const mov = (x: Partial<Registrado>): Registrado => ({
  id: "m",
  fecha: "2026-12-19",
  monto: 200_000,
  tipo: "gasto",
  estado: "confirmado",
  category_id: null,
  debt_id: null,
  recurring_rule_id: null,
  comercio: null,
  account_id: BANCO,
  cuenta_destino_id: null,
  import_hash: null,
  import_hash_destino: null,
  origen: "importacion",
  ...x,
});

describe("esPagoTarjeta", () => {
  it("reconoce el pago de la tarjeta desde el banco", () => {
    for (const t of ["PAGO TARJETA CREDITO VISA", "PAGO TC 4567", "ABONO TARJ CRED", "PAGO PSE TARJETA DE CREDITO", "Pagué la tarjeta Visa"]) expect(esPagoTarjeta(t), t).toBe(true);
  });
  it("no confunde compras con la tarjeta ni otros pagos", () => {
    for (const t of ["COMPRA CON TARJETA DEBITO EXITO", "PAGO PSE COLSANITAS", "Pagué con la tarjeta en Éxito", "TRANSFERENCIA NEQUI", "COMPRA POS VISA RAPPI"]) expect(esPagoTarjeta(t), t).toBe(false);
  });
  it("en el extracto de la tarjeta, cualquier pago que entra, menos devoluciones", () => {
    expect(esPagoTarjeta("PAGO RECIBIDO GRACIAS", true)).toBe(true);
    expect(esPagoTarjeta("ABONO SUCURSAL VIRTUAL", true)).toBe(true);
    expect(esPagoTarjeta("DEVOLUCION PAGO AMAZON", true)).toBe(false);
  });
});

describe("cuentas propias en el texto", () => {
  it("encuentra la tarjeta por los últimos 4 o por su nombre", () => {
    expect(tarjetaDelPago("PAGO TC 4567", [banco, visa, master])).toEqual({ cuenta: visa, segura: true });
    expect(tarjetaDelPago("PAGO TARJETA FALABELLA", [banco, visa, master])).toEqual({ cuenta: master, segura: true });
    expect(tarjetaDelPago("PAGO TARJETA CREDITO", [banco, visa])).toEqual({ cuenta: visa, segura: true });
    expect(tarjetaDelPago("PAGO TARJETA CREDITO", [banco, visa, master])?.segura).toBe(false);
    expect(tarjetaDelPago("PAGO TARJETA", [banco])).toBeNull();
  });

  it("«TRANSFERENCIA NEQUI» nombra el Nequi propio; «PAGO NEQUI JUAN PEREZ» nombra a alguien de fuera", () => {
    expect(cuentasMencionadas("TRANSFERENCIA NEQUI", cuentas, BANCO)).toEqual([nequi]);
    expect(pareceEntrePropias("TRANSFERENCIA NEQUI", cuentas)).toBe(true);
    expect(pareceEntrePropias("RECIBISTE DE BANCOLOMBIA", cuentas)).toBe(true);
    expect(pareceEntrePropias("PAGO NEQUI JUAN PEREZ", cuentas)).toBe(false);
    expect(pareceEntrePropias("ENVIO A ANDRES GOMEZ", cuentas, ["Andrés Gómez"])).toBe(true);
  });
});

describe("emparejarExtracto entre cuentas propias", () => {
  it("el otro lado ya importado: lo que entró al Nequi se une con lo que sale del banco", () => {
    const enNequi = mov({ id: "n", tipo: "ingreso", account_id: NEQUI, comercio: "RECIBISTE DE BANCOLOMBIA", import_hash: "h-nequi", fecha: "2026-12-19" });
    const [r] = emparejarExtracto([fila({ fecha: "2026-12-20" })], ["h"], [enNequi], BANCO, { cuentas });
    expect(r).toMatchObject({ estado: "propia", par: { id: "n" }, cuenta: { id: NEQUI } });
  });

  it("y al revés: el Nequi reconoce lo que salió del banco", () => {
    const enBanco = mov({ id: "b", comercio: "TRANSFERENCIA NEQUI", import_hash: "h-banco" });
    const [r] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "RECIBISTE DE BANCOLOMBIA" })], ["h"], [enBanco], NEQUI, { cuentas });
    expect(r).toMatchObject({ estado: "propia", par: { id: "b" }, cuenta: { id: BANCO } });
  });

  it("no une si el otro lado tiene el nombre de alguien (fue un pago de verdad) o es otro monto", () => {
    const rosa = mov({ id: "n", tipo: "ingreso", account_id: NEQUI, comercio: "Doña Rosa", import_hash: "x" });
    expect(emparejarExtracto([fila({})], ["h"], [rosa], BANCO, { cuentas })[0].estado).toBe("nuevo");
    const otro = mov({ id: "n", tipo: "ingreso", account_id: NEQUI, comercio: "RECIBISTE", monto: 199_000, import_hash: "x" });
    expect(emparejarExtracto([fila({})], ["h"], [otro], BANCO, { cuentas })[0].estado).not.toBe("propia");
  });

  it("sin el otro lado, «TRANSFERENCIA NEQUI» queda nuevo pero sugiere el Nequi propio (casi siempre es a otra persona)", () => {
    expect(emparejarExtracto([fila({})], ["h"], [], BANCO, { cuentas })[0]).toEqual({ estado: "nuevo", sugerida: { id: NEQUI, nombre: "Nequi" } });
  });

  it("el pago de la tarjeta desde el banco es una transferencia a la tarjeta", () => {
    const [r] = emparejarExtracto([fila({ descripcion: "PAGO TC VISA 4567", monto: 1_234_000 })], ["h"], [], BANCO, { cuentas });
    expect(r).toEqual({ estado: "propia", cuenta: { id: VISA, nombre: "Visa Oro", segura: true } });
  });

  it("en el extracto de la tarjeta, el pago que entra viene del banco", () => {
    // Tarjeta sin banco y dos cuentas de donde pudo salir (banco y Nequi): se propone una y se marca para revisar.
    const sinBanco = { ...visa, entidad: null };
    const [r] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "PAGO RECIBIDO GRACIAS", monto: 1_234_000 })], ["h"], [], VISA, { cuentas: [banco, nequi, sinBanco] });
    expect(r.estado).toBe("propia");
    expect(r.cuenta?.segura).toBe(false);
    const [solo] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "PAGO RECIBIDO GRACIAS" })], ["h"], [], VISA, { cuentas: [banco, visa] });
    expect(solo.cuenta).toEqual({ id: BANCO, nombre: "Bancolombia Ahorros", segura: true });
  });

  it("confirma el pago fijo de la tarjeta aunque el monto cambie cada mes", () => {
    const pagoFijo = mov({ id: "pf", tipo: "transferencia", estado: "programado", account_id: BANCO, cuenta_destino_id: VISA, monto: 800_000, fecha: "2026-12-15", origen: "recurrente" });
    const [r] = emparejarExtracto([fila({ descripcion: "PAGO TC VISA", monto: 1_234_000, fecha: "2026-12-18" })], ["h"], [pagoFijo], BANCO, { cuentas });
    expect(r).toMatchObject({ estado: "pago_fijo", par: { id: "pf", programado: true } });
    // Desde la tarjeta también: el pago entra.
    const [t] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "PAGO RECIBIDO", monto: 1_234_000, fecha: "2026-12-18" })], ["h"], [pagoFijo], VISA, { cuentas });
    expect(t).toMatchObject({ estado: "pago_fijo", par: { id: "pf" } });
  });

  it("una transferencia ya conciliada por un lado sigue libre por el otro, y reimportar reconoce las dos huellas", () => {
    const t = mov({ id: "t", tipo: "transferencia", account_id: BANCO, cuenta_destino_id: NEQUI, import_hash: "h-banco", comercio: "A Nequi" });
    const [enNequi] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "RECIBISTE DE BANCOLOMBIA" })], ["h-nequi"], [t], NEQUI, { cuentas });
    expect(enNequi).toMatchObject({ estado: "registrado", par: { id: "t" } });
    const unida = { ...t, import_hash_destino: "h-nequi" };
    expect(emparejarExtracto([fila({ tipo: "ingreso" })], ["h-nequi"], [unida], NEQUI, { cuentas })[0].estado).toBe("duplicado");
    expect(emparejarExtracto([fila({})], ["h-banco"], [unida], BANCO, { cuentas })[0].estado).toBe("duplicado");
  });
});

describe("pagoDeTarjeta (asistente y WhatsApp)", () => {
  it("«pagué la Visa» con la tarjeta como cuenta leída: sale de la cuenta por defecto", () => {
    expect(pagoDeTarjeta({ tipo: "gasto", comercio: "Pago tarjeta Visa", account_id: VISA }, cuentas, BANCO)).toEqual({ origen: BANCO, tarjeta: visa });
  });
  it("con el banco leído, sale del banco hacia la única tarjeta", () => {
    expect(pagoDeTarjeta({ tipo: "gasto", comercio: "Pago tarjeta de crédito", account_id: NEQUI }, cuentas, BANCO)).toEqual({ origen: NEQUI, tarjeta: visa });
  });
  it("una compra normal no", () => {
    expect(pagoDeTarjeta({ tipo: "gasto", comercio: "Éxito", account_id: VISA }, cuentas, BANCO)).toBeNull();
  });
});

describe("buscarTransferenciaPendiente", () => {
  const pendiente = { id: "pf", fecha: "2026-12-30", monto: 800_000, account_id: BANCO, cuenta_destino_id: VISA, comercio: "Pago Visa" };
  it("la misma tarjeta, ±12 días, cualquier monto", () => {
    expect(buscarTransferenciaPendiente({ fecha: "2026-12-26", account_id: NEQUI, cuenta_destino_id: VISA }, [pendiente])?.id).toBe("pf");
    expect(buscarTransferenciaPendiente({ fecha: "2026-12-26", account_id: BANCO, cuenta_destino_id: MASTER }, [pendiente])).toBeNull();
    expect(buscarTransferenciaPendiente({ fecha: "2026-12-10", account_id: BANCO, cuenta_destino_id: VISA }, [pendiente])).toBeNull();
  });
});

describe("estadoTarjeta", () => {
  it("corte y fecha límite", () => {
    expect(ultimoCorte(15, "2026-12-22")).toBe("2026-12-15");
    expect(ultimoCorte(15, "2026-12-10")).toBe("2026-11-15");
    expect(ultimoCorte(31, "2026-12-10")).toBe("2026-11-30");
    expect(limiteDePago(30, "2026-12-15")).toBe("2026-12-30");
    expect(limiteDePago(5, "2026-12-15")).toBe("2027-01-05");
  });

  it("por pagar = deuda al corte − pagado desde el corte; lo comprado después va al otro extracto", () => {
    // Hoy debe $1.500.000: compró $300.000 después del corte y ya abonó $200.000 → al corte debía $1.400.000.
    const e = estadoTarjeta(
      { saldo: -1_500_000, dia_corte: 15, dia_pago: 30 },
      [
        { fecha: "2026-12-10", efecto: -50_000 },
        { fecha: "2026-12-18", efecto: -300_000 },
        { fecha: "2026-12-20", efecto: 200_000 },
      ],
      "2026-12-22",
    );
    expect(e).toEqual({ corte: "2026-12-15", limite: "2026-12-30", facturado: 1_400_000, pagado: 200_000, porPagar: 1_200_000, nuevas: 300_000, diferido: 0, vencido: false });
  });

  it("al día si ya pagó todo; vencido si pasó la fecha sin pagar", () => {
    expect(estadoTarjeta({ saldo: -100_000, dia_corte: 15, dia_pago: 30 }, [{ fecha: "2026-12-20", efecto: 400_000 }, { fecha: "2026-12-21", efecto: -100_000 }], "2026-12-22")?.porPagar).toBe(0);
    expect(estadoTarjeta({ saldo: -400_000, dia_corte: 15, dia_pago: 30 }, [], "2027-01-03")?.vencido).toBe(true);
    expect(estadoTarjeta({ saldo: -400_000, dia_corte: null, dia_pago: 30 }, [], "2027-01-03")).toBeNull();
  });
});

describe("de dónde vino el pago de la tarjeta", () => {
  it("sin pista en el texto, del banco de la misma entidad que la tarjeta", () => {
    const davivienda: CuentaPropia = { id: "00000000-0000-4000-8000-0000000000d1", tipo: "banco", nombre: "Davivienda", entidad: "Davivienda" };
    const [r] = emparejarExtracto([fila({ tipo: "ingreso", descripcion: "ABONO SUCURSAL VIRTUAL" })], ["h"], [], VISA, { cuentas: [davivienda, banco, nequi, visa] });
    expect(r.cuenta).toEqual({ id: BANCO, nombre: "Bancolombia Ahorros", segura: true });
  });
});
