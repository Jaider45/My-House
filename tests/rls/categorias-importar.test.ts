import { afterAll, describe, expect, it } from "vitest";
import { entornoDePrueba } from "./utilidades";

/** Importar categorías en bloque y etiqueta DIAN sugerida (migración categorias_importar, decisiones 52 y 53). */
const entorno = entornoDePrueba();
afterAll(() => entorno.limpiar());

const item = (padre: string, nombre: string | null, extra: Record<string, unknown> = {}) => ({ padre, nombre, clase: "gasto", tipo: "variable", esencial: false, etiqueta: null, ...extra });

describe("importar_categorias", () => {
  it("crea padres e hijas que faltan, reutiliza las que existen (sin tildes ni mayúsculas) y pone la etiqueta DIAN", async () => {
    const { db } = await entorno.usuario("cat-importar");
    const hogar = await entorno.hogar(db, "Hogar categorías");
    const { data: antes } = await db.from("categories").select("id, nombre, padre_id").eq("clase", "gasto");
    const salud = antes!.find((c) => c.nombre === "Salud" && !c.padre_id);
    expect(salud).toBeTruthy();

    const { data, error } = await db.rpc("importar_categorias", {
      p_hogar: hogar,
      p_items: [
        item("SALUD", "Medicina prepagada", { tipo: "fijo", esencial: true, etiqueta: "Medicina prepagada" }),
        item("Acuarios", "Veterinario"),
        item("acuarios", "Comida", { esencial: true }),
        item("Coleccionismo", null, { etiqueta: "no_existe" }),
      ],
    });
    expect(error).toBeNull();
    expect(data).toMatchObject({ padres: 2, hijas: 3, etiquetas_desconocidas: ["no_existe"] });

    const { data: despues } = await db.from("categories").select("id, nombre, padre_id, tipo, es_esencial, tax_tags(codigo)").eq("clase", "gasto");
    const prepagada = despues!.find((c) => c.nombre === "Medicina prepagada");
    expect(prepagada).toMatchObject({ padre_id: salud!.id, tipo: "fijo", es_esencial: true });
    expect((prepagada!.tax_tags as unknown as { codigo: string }).codigo).toBe("medicina_prepagada");
    const acuarios = despues!.filter((c) => c.nombre === "Acuarios");
    expect(acuarios).toHaveLength(1);
    expect(despues!.filter((c) => c.padre_id === acuarios[0].id).map((c) => c.nombre).sort()).toEqual(["Comida", "Veterinario"]);
    // Las ids vuelven por «clase|padre|hija» para asignarlas sin otra consulta.
    expect((data as { ids: Record<string, string> }).ids["gasto|acuarios|veterinario"]).toBe(despues!.find((c) => c.nombre === "Veterinario")!.id);

    // Volver a importar lo mismo no duplica nada.
    const otra = await db.rpc("importar_categorias", { p_hogar: hogar, p_items: [item("Acuarios", "veterinario"), item("salud", "medicina prepagada")] });
    expect(otra.data).toMatchObject({ padres: 0, hijas: 0, existentes: 2 });
  });

  it("es todo o nada, y otro hogar o un contador no pueden importar", async () => {
    const { db } = await entorno.usuario("cat-todo-nada");
    const hogar = await entorno.hogar(db, "Hogar todo o nada");
    const mala = await db.rpc("importar_categorias", { p_hogar: hogar, p_items: [item("Viajes", "Hoteles"), item("Viajes", "Tiquetes", { clase: "otra" })] });
    expect(mala.error?.message).toMatch(/gasto o ingreso/);
    expect((await db.from("categories").select("id").eq("nombre", "Viajes")).data).toHaveLength(0);

    const { db: ajeno } = await entorno.usuario("cat-ajeno");
    await entorno.hogar(ajeno, "Hogar ajeno");
    expect((await ajeno.rpc("importar_categorias", { p_hogar: hogar, p_items: [item("Intruso", null)] })).error?.message).toMatch(/solo lectura/);
    expect((await db.rpc("importar_categorias", { p_hogar: hogar, p_items: [] })).error?.message).toMatch(/No hay categorías/);
  });
});

describe("etiqueta DIAN de la categoría en los movimientos", () => {
  it("un movimiento toma la etiqueta de su categoría; la que trae se respeta; quitarla a mano se respeta", async () => {
    const { db } = await entorno.usuario("cat-dian");
    const hogar = await entorno.hogar(db, "Hogar DIAN");
    const { data: salud } = await db.from("categories").select("id, tax_tag_id, tax_tags(codigo)").eq("nombre", "Salud").is("padre_id", null).single();
    expect((salud!.tax_tags as unknown as { codigo: string }).codigo).toBe("medicina_prepagada");
    const { data: mercado } = await db.from("categories").select("id").eq("nombre", "Mercado").is("padre_id", null).single();
    const { data: gmf } = await db.from("tax_tags").select("id").eq("pais", "CO").eq("codigo", "gmf").single();
    const { data: cuenta } = await db.from("accounts").insert({ household_id: hogar, nombre: "Cuenta DIAN", tipo: "banco" }).select("id").single();
    const mov = (extra: Record<string, unknown>) => ({ household_id: hogar, account_id: cuenta!.id, tipo: "gasto", monto: 1000, fecha: "2026-11-20", comercio: "x", ...extra });

    const { data: a } = await db.from("transactions").insert(mov({ category_id: salud!.id })).select("id, tax_tag_id").single();
    expect(a!.tax_tag_id).toBe(salud!.tax_tag_id);

    const { data: b } = await db.from("transactions").insert(mov({ category_id: salud!.id, tax_tag_id: gmf!.id })).select("tax_tag_id").single();
    expect(b!.tax_tag_id).toBe(gmf!.id);

    const { data: c } = await db.from("transactions").insert(mov({ category_id: mercado!.id })).select("id, tax_tag_id").single();
    expect(c!.tax_tag_id).toBeNull();
    const { data: c2 } = await db.from("transactions").update({ category_id: salud!.id }).eq("id", c!.id).select("tax_tag_id").single();
    expect(c2!.tax_tag_id).toBe(salud!.tax_tag_id);

    const { data: a2 } = await db.from("transactions").update({ tax_tag_id: null }).eq("id", a!.id).select("tax_tag_id").single();
    expect(a2!.tax_tag_id).toBeNull();
  });
});
