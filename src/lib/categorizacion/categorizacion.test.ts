import { describe, expect, it } from "vitest";
import { agruparParaIa, categoriaPorNombre, claveAgrupar, codificarNueva, crearSugeridor, leerNueva, nuevaDesdeTexto, opcionesConNueva, reglasPorAprender, type Fuentes } from ".";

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

describe("categorías nuevas que propone la IA (decisión 53)", () => {
  it("lee «Padre › Hija», «Padre > Hija» o solo el padre", () => {
    expect(nuevaDesdeTexto("Mascotas › Veterinario", "gasto")).toEqual({ clase: "gasto", padre: "Mascotas", nombre: "Veterinario" });
    expect(nuevaDesdeTexto("  Mascotas >  Peluquería canina ", "gasto")).toEqual({ clase: "gasto", padre: "Mascotas", nombre: "Peluquería canina" });
    expect(nuevaDesdeTexto("Arriendos recibidos", "ingreso")).toEqual({ clase: "ingreso", padre: "Arriendos recibidos", nombre: null });
    expect(nuevaDesdeTexto(null, "gasto")).toBeNull();
    expect(nuevaDesdeTexto("  ", "gasto")).toBeNull();
  });

  it("viaja como un valor del selector y se recupera igual", () => {
    const n = { clase: "gasto" as const, padre: "Mascotas", nombre: "Veterinario" };
    const valor = codificarNueva(n);
    expect(valor).toBe("nueva:gasto|Mascotas|Veterinario");
    expect(leerNueva(valor)).toEqual(n);
    expect(leerNueva(codificarNueva({ clase: "ingreso", padre: "Bonos", nombre: null }))).toEqual({ clase: "ingreso", padre: "Bonos", nombre: null });
    // La barra vertical no puede romper el valor; una id normal no es nueva.
    expect(leerNueva(codificarNueva({ clase: "gasto", padre: "A|B", nombre: "C" }))).toEqual({ clase: "gasto", padre: "A/B", nombre: "C" });
    expect(leerNueva("4f9c0b9e-1111-4222-8333-444455556666")).toBeNull();
    expect(leerNueva("nueva:otra|X|")).toBeNull();
  });

  it("el selector muestra la nueva arriba, también si se copió desde otra fila", () => {
    const existentes = [{ id: "salud", etiqueta: "Salud" }];
    const sugerencia = { category_id: "nueva:gasto|Mascotas|Veterinario", fuente: "ia" as const, nueva: { clase: "gasto" as const, padre: "Mascotas", nombre: "Veterinario" } };
    expect(opcionesConNueva(existentes, sugerencia).map((o) => o.etiqueta)).toEqual(["✚ Nueva: Mascotas › Veterinario", "Salud"]);
    expect(opcionesConNueva(existentes, null, "nueva:gasto|Mascotas|Veterinario")[0]).toMatchObject({ nueva: true, etiqueta: "✚ Nueva: Mascotas › Veterinario" });
    expect(opcionesConNueva(existentes, null, "salud")).toEqual([{ id: "salud", etiqueta: "Salud", nueva: false }]);
  });
});
