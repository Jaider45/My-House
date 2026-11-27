import { describe, expect, it } from "vitest";
import { agruparParaIa, categoriaPorNombre, claveAgrupar, crearSugeridor, reglasPorAprender, type Fuentes } from ".";

const fuentes = (cambios: Partial<Fuentes> = {}): Fuentes => ({
  clases: new Map([
    ["c-mercado", "gasto"],
    ["c-servicios", "gasto"],
    ["c-ocio", "gasto"],
    ["c-salario", "ingreso"],
  ]),
  reglas: [],
  globales: [],
  historial: [],
  ...cambios,
});

describe("crearSugeridor", () => {
  it("la regla de la familia gana sobre el historial y las reglas generales", () => {
    const sugerir = crearSugeridor(
      fuentes({
        reglas: [{ patron: "exito", category_id: "c-ocio", ambito: null, activa: true }],
        globales: [{ patron: "exito", category_id: "c-mercado", ambito: null, activa: true }],
        historial: [{ comercio: "COMPRA EN EXITO LAURELES", category_id: "c-mercado", tipo: "gasto" }],
      }),
    );
    expect(sugerir({ descripcion: "COMPRA EN ÉXITO LAURELES", tipo: "gasto" })).toEqual({ category_id: "c-ocio", fuente: "regla" });
  });

  it("usa la categoría más repetida del mismo comercio, o de su patrón", () => {
    const sugerir = crearSugeridor(
      fuentes({
        historial: [
          { comercio: "PAGO PSE EPM SERVICIOS", category_id: "c-servicios", tipo: "gasto" },
          { comercio: "PAGO PSE EPM SERVICIOS", category_id: "c-servicios", tipo: "gasto" },
          { comercio: "PAGO PSE EPM SERVICIOS", category_id: "c-ocio", tipo: "gasto" },
        ],
      }),
    );
    expect(sugerir({ descripcion: "Pago PSE EPM servicios", tipo: "gasto" })).toEqual({ category_id: "c-servicios", fuente: "historial" });
    // Mismo patrón («epm servicios») aunque el banco cambie el prefijo.
    expect(sugerir({ descripcion: "DEBITO AUTOMATICO EPM SERVICIOS 0803", tipo: "gasto" })?.category_id).toBe("c-servicios");
  });

  it("no propone una categoría de gasto para un ingreso", () => {
    const sugerir = crearSugeridor(fuentes({ reglas: [{ patron: "nequi", category_id: "c-mercado", ambito: null, activa: true }] }));
    expect(sugerir({ descripcion: "TRANSF NEQUI JUAN", tipo: "ingreso" })).toBeNull();
    expect(sugerir({ descripcion: "TRANSF NEQUI JUAN", tipo: "gasto" })?.fuente).toBe("regla");
  });

  it("ignora reglas inactivas y categorías archivadas", () => {
    const sugerir = crearSugeridor(
      fuentes({
        reglas: [{ patron: "netflix", category_id: "c-ocio", ambito: null, activa: false }],
        historial: [{ comercio: "NETFLIX.COM", category_id: "c-archivada", tipo: "gasto" }],
      }),
    );
    expect(sugerir({ descripcion: "NETFLIX.COM", tipo: "gasto" })).toBeNull();
  });

  it("cae a las reglas generales cuando no hay nada del hogar", () => {
    const sugerir = crearSugeridor(fuentes({ globales: [{ patron: "terpel", category_id: "c-servicios", ambito: null, activa: true }] }));
    expect(sugerir({ descripcion: "GASOLINA TERPEL", tipo: "gasto" })).toEqual({ category_id: "c-servicios", fuente: "global" });
  });
});

describe("agruparParaIa", () => {
  it("pregunta una sola vez por el mismo comercio y respeta el máximo", () => {
    const grupos = agruparParaIa(
      [
        { descripcion: "NETFLIX.COM", tipo: "gasto" },
        { descripcion: "netflix com", tipo: "gasto" },
        { descripcion: "UBER TRIP", tipo: "gasto" },
        { descripcion: "", tipo: "gasto" },
        { descripcion: "RAPPI", tipo: "gasto" },
      ],
      2,
    );
    expect(grupos.map((g) => g.descripcion)).toEqual(["NETFLIX.COM", "UBER TRIP"]);
    expect(claveAgrupar({ descripcion: "NETFLIX.COM", tipo: "gasto" })).toBe(claveAgrupar({ descripcion: "netflix com", tipo: "gasto" }));
  });
});

describe("reglasPorAprender", () => {
  it("aprende por patrón la categoría más elegida y no repite reglas que ya existen", () => {
    const nuevas = reglasPorAprender(
      [
        { descripcion: "COMPRA D1 TIENDA", category_id: "c-mercado" },
        { descripcion: "COMPRA D1 TIENDA", category_id: "c-mercado" },
        { descripcion: "COMPRA D1 TIENDA", category_id: "c-ocio" },
        { descripcion: "NETFLIX.COM", category_id: "c-ocio" },
        { descripcion: "COMPRA POS 123", category_id: "c-ocio" }, // sin patrón: no se aprende
      ],
      [{ patron: "netflix com", category_id: "c-ocio", ambito: null, activa: true }],
    );
    expect(nuevas).toEqual([{ patron: "d1 tienda", category_id: "c-mercado" }]);
  });

  it("corrige una regla que apuntaba a otra categoría o estaba apagada", () => {
    expect(reglasPorAprender([{ descripcion: "Netflix.com", category_id: "c-ocio" }], [{ patron: "netflix com", category_id: "c-mercado", ambito: null, activa: true }])).toEqual([
      { patron: "netflix com", category_id: "c-ocio" },
    ]);
    expect(reglasPorAprender([{ descripcion: "Netflix.com", category_id: "c-ocio" }], [{ patron: "netflix com", category_id: "c-ocio", ambito: null, activa: false }])).toHaveLength(1);
  });
});

describe("categoriaPorNombre", () => {
  const opciones = [
    { id: "c-hogar", etiqueta: "Hogar", nombre: "Hogar" },
    { id: "c-mercado", etiqueta: "Hogar › Mercado", nombre: "Mercado" },
  ];
  it("encuentra por etiqueta completa o por nombre, sin importar tildes ni mayúsculas", () => {
    expect(categoriaPorNombre("Hogar › Mercado", opciones)).toBe("c-mercado");
    expect(categoriaPorNombre("MERCADO", opciones)).toBe("c-mercado");
    expect(categoriaPorNombre("Viajes", opciones)).toBeNull();
    expect(categoriaPorNombre(null, opciones)).toBeNull();
  });
});
