import { afterAll, describe, expect, it } from "vitest";
import { entornoDePrueba } from "./utilidades";

/** Registro de cambios del conector de Claude (migración conector_claude, decisión 61). */
const entorno = entornoDePrueba();
afterAll(() => entorno.limpiar());

describe("conector_registro", () => {
  it("lo escribe quien edita en su hogar, lo leen sus miembros y nadie lo cambia ni lo borra", async () => {
    const { db } = await entorno.usuario("conector-duena");
    const hogar = await entorno.hogar(db, "Hogar conector");
    const { data: yo } = await db.auth.getUser();

    const nuevo = await db.from("conector_registro").insert({ household_id: hogar, herramienta: "guardar_categoria", resumen: "Creó «Mascotas»" }).select("id, user_id").single();
    expect(nuevo.error).toBeNull();
    expect(nuevo.data!.user_id).toBe(yo.user!.id);

    // No puede firmar a nombre de otra persona.
    const falso = await db.from("conector_registro").insert({ household_id: hogar, herramienta: "x", resumen: "x", user_id: "00000000-0000-0000-0000-000000000000" });
    expect(falso.error).not.toBeNull();

    // Inmutable para la persona.
    await db.from("conector_registro").update({ resumen: "cambiado" }).eq("id", nuevo.data!.id);
    await db.from("conector_registro").delete().eq("id", nuevo.data!.id);
    const { data: sigue } = await db.from("conector_registro").select("resumen").eq("id", nuevo.data!.id).single();
    expect(sigue!.resumen).toBe("Creó «Mascotas»");
  });

  it("otro hogar no lo ve ni escribe en él", async () => {
    const { db } = await entorno.usuario("conector-a");
    const hogar = await entorno.hogar(db, "Hogar A conector");
    await db.from("conector_registro").insert({ household_id: hogar, herramienta: "guardar_presupuesto", resumen: "Presupuesto guardado." });

    const { db: ajeno } = await entorno.usuario("conector-b");
    await entorno.hogar(ajeno, "Hogar B conector");
    expect((await ajeno.from("conector_registro").select("id").eq("household_id", hogar)).data).toHaveLength(0);
    expect((await ajeno.from("conector_registro").insert({ household_id: hogar, herramienta: "x", resumen: "intruso" })).error).not.toBeNull();
  });
});
