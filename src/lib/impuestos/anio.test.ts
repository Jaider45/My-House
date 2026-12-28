import { describe, expect, it } from "vitest";
import { elegirAnioRenta } from "./anio";

describe("año gravable por defecto", () => {
  it("usa el año actual si ya está publicado", () => expect(elegirAnioRenta([2025, 2026, 2027], 2027)).toBe(2027));
  it("en enero, sin la UVT nueva, sigue con el último publicado", () => expect(elegirAnioRenta([2026, 2025], 2027)).toBe(2026));
  it("no se adelanta a un año futuro ya cargado", () => expect(elegirAnioRenta([2025, 2026, 2027], 2026)).toBe(2026));
  it("sin parámetros del país, deja el actual", () => expect(elegirAnioRenta([], 2027)).toBe(2027));
});
