import { describe, expect, it } from "vitest";
import { amortizacion, cdt, cuatroPorMil, cuotaFija, fondoEmergencia, gastoHormiga, interesCompuesto, planDeudas, regla503020, vivienda } from "./finanzas";
import {
  AUXILIO_TRANSPORTE, SMMLV, basePrestaciones, cesantias, dias360, diasVacaciones, horasExtra, indemnizacion, interesesCesantias, liquidacion, prima,
  salarioNeto, seguridadIndependiente, tieneAuxilio, valorVacaciones,
} from "./laboral";

describe("laboral", () => {
  it("cuenta días con el año de 360", () => {
    expect(dias360("2026-01-01", "2026-12-31")).toBe(360);
    expect(dias360("2027-02-01", "2027-02-28")).toBe(30);
    expect(dias360("2027-03-15", "2027-06-30")).toBe(106);
    expect(dias360("2027-05-31", "2027-05-31")).toBe(1);
    expect(dias360("2027-06-01", "2027-01-01")).toBe(0);
    expect(dias360("", "2027-01-01")).toBe(0);
  });

  it("calcula las prestaciones de un salario mínimo de 2027", () => {
    expect(tieneAuxilio(SMMLV)).toBe(true);
    expect(tieneAuxilio(2 * SMMLV + 1)).toBe(false);
    const base = basePrestaciones(SMMLV);
    expect(base).toBe(SMMLV + AUXILIO_TRANSPORTE);
    expect(base).toBe(2_222_000);
    expect(cesantias(base, 360)).toBe(2_222_000);
    expect(interesesCesantias(2_222_000, 360)).toBe(266_640);
    expect(prima(base, 180)).toBe(1_111_000);
    expect(prima(base, 400)).toBe(1_111_000);
    expect(diasVacaciones(360)).toBe(15);
    expect(valorVacaciones(SMMLV, 15)).toBe(963_873);
  });

  it("calcula la indemnización del artículo 64", () => {
    expect(indemnizacion({ salario: 3_000_000, tipo: "indefinido", ingreso: "2024-01-01", retiro: "2026-12-31" })).toEqual({ dias: 70, valor: 7_000_000 });
    expect(indemnizacion({ salario: 3_000_000, tipo: "indefinido", ingreso: "2026-10-01", retiro: "2026-12-31" }).dias).toBe(30);
    expect(indemnizacion({ salario: 30_000_000, tipo: "indefinido", ingreso: "2025-01-01", retiro: "2026-12-31" }).dias).toBe(35);
    expect(indemnizacion({ salario: 3_000_000, tipo: "fijo", ingreso: "2026-01-01", retiro: "2026-10-31", finPactado: "2026-12-31" }).dias).toBe(60);
    expect(indemnizacion({ salario: 3_000_000, tipo: "obra", ingreso: "2026-01-01", retiro: "2026-12-31" }).dias).toBe(15);
  });

  it("liquida un contrato con renuncia y con despido", () => {
    const base = { salario: SMMLV, auxilio: true, ingreso: "2025-03-01", retiro: "2027-03-31", vacacionesTomadas: 15, tipo: "indefinido" as const };
    const ren = liquidacion({ ...base, fin: "renuncia" });
    expect(ren.diasAnio).toBe(90);
    expect(ren.cesantias).toBe(555_500);
    expect(ren.intereses).toBe(16_665);
    expect(ren.prima).toBe(555_500);
    expect(ren.diasVacaciones).toBeCloseTo(16.25, 2);
    expect(ren.indemnizacion).toBe(0);
    const des = liquidacion({ ...base, fin: "despido" });
    expect(des.indemnizacion).toBeGreaterThan(0);
    expect(des.total).toBe(ren.total + des.indemnizacion);
  });

  it("calcula horas extra con la jornada de 42 horas", () => {
    const h = horasExtra(SMMLV, { extraDiurna: 2, extraNocturna: 0, nocturna: 0, dominicalDiurna: 8, dominicalNocturna: 0, extraDominicalDiurna: 0, extraDominicalNocturna: 0 }, 0.9);
    expect(h.hora).toBe(9_180);
    expect(h.detalle[0].valorHora).toBe(11_475);
    expect(h.detalle[3].valor).toBe(Math.round((SMMLV / 210) * 0.9 * 8));
  });

  it("calcula el neto y la seguridad social del independiente", () => {
    expect(salarioNeto(SMMLV)).toMatchObject({ salud: 77_110, pension: 77_110, fsp: 0, neto: 2_067_780 });
    expect(salarioNeto(10_000_000).fsp).toBe(100_000);
    expect(seguridadIndependiente(5_000_000)).toMatchObject({ ibc: 2_000_000, salud: 250_000, pension: 320_000, total: 570_000, minimo: false });
    expect(seguridadIndependiente(1_000_000).ibc).toBe(SMMLV);
  });
});

describe("finanzas", () => {
  it("arma la cuota fija y la tabla de amortización", () => {
    expect(cuotaFija(1_200_000, 0, 12)).toBe(100_000);
    const tabla = amortizacion(10_000_000, 0.24, 36);
    expect(tabla).toHaveLength(36);
    expect(tabla.at(-1)?.saldo).toBe(0);
    expect(tabla.reduce((s, f) => s + f.capital, 0)).toBe(10_000_000);
    expect(Math.abs(tabla[5].cuota - cuotaFija(10_000_000, 0.24, 36))).toBeLessThanOrEqual(1);
  });

  it("calcula CDT, interés compuesto y 4×1000", () => {
    expect(cdt(10_000_000, 0.1, 365)).toEqual({ bruto: 1_000_000, retencion: 40_000, neto: 960_000, final: 10_960_000 });
    expect(interesCompuesto(1_000_000, 0, 0.1, 1).final).toBe(1_100_000);
    expect(interesCompuesto(0, 100_000, 0, 2)).toMatchObject({ final: 2_400_000, intereses: 0 });
    expect(cuatroPorMil(1_000_000, false, 55_673).mes).toBe(4_000);
    expect(cuatroPorMil(1_000_000, true, 55_673).mes).toBe(0);
    expect(cuatroPorMil(30_000_000, true, 55_673).gravado).toBe(30_000_000 - 350 * 55_673);
  });

  it("revisa un crédito de vivienda contra el 30 % del ingreso", () => {
    const v = vivienda({ valor: 300_000_000, inicial: 90_000_000, eaAnual: 0.12, anios: 20, ingreso: 8_000_000, vis: false });
    expect(v.prestamo).toBe(210_000_000);
    expect(v.inicialMinima).toBe(90_000_000);
    expect(v.faltaInicial).toBe(0);
    expect(v.porcentajeIngreso).toBeGreaterThan(0.25);
    expect(vivienda({ valor: 150_000_000, inicial: 10_000_000, eaAnual: 0.12, anios: 20, ingreso: 4_000_000, vis: true }).faltaInicial).toBe(20_000_000);
  });

  it("reparte el presupuesto, el fondo y el gasto hormiga", () => {
    expect(regla503020(3_000_001)).toEqual({ necesidades: 1_500_001, gustos: 900_000, ahorro: 600_000 });
    expect(fondoEmergencia(2_000_000, "estable", 1_000_000, 500_000)).toMatchObject({ meses: 3, meta: 6_000_000, falta: 5_000_000, mesesParaLlegar: 10 });
    expect(fondoEmergencia(2_000_000, "variable", 0, 0).mesesParaLlegar).toBeNull();
    expect(gastoHormiga(30_000, 0).mes).toBe(130_000);
  });

  it("planea el pago de deudas y detecta cuando no alcanza", () => {
    const deudas = [
      { nombre: "Tarjeta", saldo: 4_000_000, ea: 0.28, minimo: 200_000 },
      { nombre: "Libre inversión", saldo: 1_000_000, ea: 0.18, minimo: 80_000 },
    ];
    const bola = planDeudas(deudas, 200_000, "bola");
    const ava = planDeudas(deudas, 200_000, "avalancha");
    expect(bola?.orden[0].nombre).toBe("Libre inversión");
    expect(ava?.orden[0].nombre).toBe("Tarjeta");
    expect(ava!.intereses).toBeLessThanOrEqual(bola!.intereses);
    expect(planDeudas([{ nombre: "X", saldo: 1_000_000, ea: 1, minimo: 10_000 }], 0, "bola")).toBeNull();
  });
});
