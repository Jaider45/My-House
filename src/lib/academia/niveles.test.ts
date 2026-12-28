import { describe, expect, it } from "vitest";
import { CURSOS_INICIALES } from "./semilla";
import type { Curso } from ".";
import { NIVELES, armarNiveles, avanceNivel, fueraDelCamino, pasoDe, seguirCamino } from "./niveles";

const niveles = armarNiveles(CURSOS_INICIALES);

describe("tu camino", () => {
  it("cada lección aparece una sola vez", () => {
    const claves = NIVELES.flatMap((n) => n.claves);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("todas las lecciones de la semilla están en algún nivel", () => {
    expect(fueraDelCamino(CURSOS_INICIALES)).toEqual([]);
  });

  it("salta lo que no está publicado y esconde un nivel vacío", () => {
    const solo = armarNiveles([{ ...CURSOS_INICIALES[0], slug: "empieza", lecciones: CURSOS_INICIALES[0].lecciones.filter((l) => l.slug === "registrar") }]);
    expect(solo.map((n) => n.numero)).toEqual([1]);
    expect(solo[0].pasos.map((p) => p.clave)).toEqual(["empieza/registrar"]);
    expect(armarNiveles([])).toEqual([]);
  });

  it("una lección nueva fuera del camino deja visible su ruta", () => {
    const nueva: Curso = { ...CURSOS_INICIALES[0], slug: "nueva", lecciones: [{ ...CURSOS_INICIALES[0].lecciones[0], slug: "algo" }] };
    expect(fueraDelCamino([...CURSOS_INICIALES, nueva]).map((c) => c.slug)).toEqual(["nueva"]);
  });

  it("empieza en la primera lección, sigue el nivel empezado y termina en nada", () => {
    expect(seguirCamino(niveles, new Set())?.siguiente?.clave).toBe("empieza/registrar");
    expect(seguirCamino(niveles, new Set(["pareja/como-repartir"]))?.nivel.numero).toBe(3);
    const todas = new Set(niveles.flatMap((n) => n.pasos.map((p) => p.clave)));
    expect(seguirCamino(niveles, todas)).toBeNull();
    expect(avanceNivel(niveles[0], todas)).toMatchObject({ completo: true, porcentaje: 100, faltanMinutos: 0 });
  });

  it("anterior y siguiente cruzan de una ruta a otra dentro del nivel", () => {
    const p = pasoDe(niveles, "empieza", "invitar")!;
    expect(p.anterior?.clave).toBe("empieza/asistente");
    expect(p.siguiente?.clave).toBe("finanzas/fijos-y-variables");
    expect(pasoDe(niveles, "no", "existe")).toBeNull();
  });
});
