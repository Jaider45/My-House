import { describe, expect, it } from "vitest";
import { claveNombre, leerCategorias, PLANTILLA_CATEGORIAS, vistaPrevia } from "./importar";

describe("leerCategorias", () => {
  it("lee la plantilla CSV con sus columnas", () => {
    const { items, errores } = leerCategorias(PLANTILLA_CATEGORIAS);
    expect(errores).toEqual([]);
    expect(items).toHaveLength(6);
    expect(items[2]).toEqual({ padre: "Salud", nombre: "Medicina prepagada", clase: "gasto", tipo: "fijo", esencial: true, etiqueta: "medicina_prepagada" });
    expect(items[5]).toMatchObject({ padre: "Salario", nombre: null, clase: "ingreso" });
  });

  it("acepta lo copiado de Excel (tabs), punto y coma y encabezados con otras palabras", () => {
    const excel = "Grupo\tSubcategoria\tTipo\nMercado\tFrutas\tvariable\nMercado\tAseo\tFijo";
    expect(leerCategorias(excel).items.map((i) => [i.padre, i.nombre, i.tipo])).toEqual([
      ["Mercado", "Frutas", "variable"],
      ["Mercado", "Aseo", "fijo"],
    ]);
    const pc = 'Categoría;Subcategoría;Esencial\n"Transporte; público";Bus;x';
    expect(leerCategorias(pc).items[0]).toMatchObject({ padre: "Transporte; público", nombre: "Bus", esencial: true });
  });

  it("una por línea con «>», «›» o «/», y la clase de la pestaña", () => {
    const { items } = leerCategorias("Mascotas > Veterinario\nMascotas › Comida\nHijos / Colegio\nRegalos", "gasto");
    expect(items.map((i) => `${i.padre}|${i.nombre ?? ""}`)).toEqual(["Mascotas|Veterinario", "Mascotas|Comida", "Hijos|Colegio", "Regalos|"]);
    expect(leerCategorias("Bonos > Navidad", "ingreso").items[0].clase).toBe("ingreso");
  });

  it("con sangría: las líneas con espacios, tab o viñeta son hijas de la anterior", () => {
    const { items } = leerCategorias("Hogar\n  Aseo\n\t Reparaciones\n- Muebles\nOcio\n• Cine");
    expect(items.map((i) => `${i.padre}|${i.nombre ?? ""}`)).toEqual(["Hogar|", "Hogar|Aseo", "Hogar|Reparaciones", "Hogar|Muebles", "Ocio|", "Ocio|Cine"]);
  });

  it("señala filas malas sin perder las buenas, y quita repetidos sin importar tildes ni mayúsculas", () => {
    const { items, errores } = leerCategorias("Categoría,Subcategoría,Clase,Tipo\n,Sin padre,gasto,fijo\nSalud,Médico,otra,fijo\nSalud,Médico,gasto,mensual\nSalud,Medico,gasto,fijo\nSALUD,médico,gasto,fijo");
    expect(errores).toEqual(["Fila 2: falta la categoría.", "Fila 3: la clase es «gasto» o «ingreso».", "Fila 4: el tipo es «fijo» o «variable»."]);
    expect(items).toHaveLength(1);
  });

  it("vacío y límite de filas", () => {
    expect(leerCategorias("  \n ").errores[0]).toMatch(/Pega/);
    const muchas = Array.from({ length: 520 }, (_, i) => `Cat ${i}`).join("\n");
    const r = leerCategorias(muchas);
    expect(r.items).toHaveLength(500);
    expect(r.errores[0]).toMatch(/hasta 500/);
  });
});

describe("vistaPrevia", () => {
  it("marca lo nuevo y lo que ya existe en el hogar", () => {
    const existentes = [
      { id: "s", nombre: "Salud", padre_id: null, clase: "gasto" as const },
      { id: "m", nombre: "Médico", padre_id: "s", clase: "gasto" as const },
    ];
    const { items } = leerCategorias("Salud > medico\nSalud > Odontología\nMascotas > Veterinario");
    const v = vistaPrevia(items, existentes);
    expect(v.grupos).toEqual([
      { padre: "Salud", clase: "gasto", nueva: false, hijas: [{ nombre: "medico", nueva: false }, { nombre: "Odontología", nueva: true }] },
      { padre: "Mascotas", clase: "gasto", nueva: true, hijas: [{ nombre: "Veterinario", nueva: true }] },
    ]);
    expect(v.nuevas).toBe(3);
    expect(claveNombre(" Médico  General ")).toBe("medico general");
  });
});
