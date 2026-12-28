import { describe, expect, it } from "vitest";
import { formatearCOP } from "@/lib/dinero";
import { textoRespuesta } from "./respuesta";

describe("textoRespuesta", () => {
  it("un registrado: solo el total (la tarjeta trae el detalle)", () => {
    expect(textoRespuesta([{ estado: "registrado", resumen: "Éxito: $ 45.900 registrado.", registrado: 45900 }])).toBe(`Listo: registré 1 movimiento por ${formatearCOP(45900)}.`);
  });
  it("varios mezclados: total, soporte y lo que falta", () => {
    const texto = textoRespuesta([
      { estado: "registrado", resumen: "", registrado: 10000 },
      { estado: "registrado", resumen: "", registrado: 5000 },
      { estado: "soporte", resumen: "Enel: ya estaba registrado; adjunté la factura." },
      { estado: "por_revisar", resumen: "" },
      { estado: "error", resumen: "" },
    ]);
    expect(texto.split("\n")).toEqual([
      `Listo: registré 2 movimientos por ${formatearCOP(15000)}.`,
      "Enel: ya estaba registrado; adjunté la factura.",
      "1 necesita un dato tuyo.",
      "1 no se pudo leer.",
    ]);
  });
  it("uno solo que no se registró", () => {
    expect(textoRespuesta([{ estado: "por_revisar", resumen: "" }])).toBe("Casi listo: me falta un dato para registrarlo.");
    expect(textoRespuesta([{ estado: "descartado", resumen: "" }])).toBe("No parece un pago, así que no registré nada.");
    expect(textoRespuesta([{ estado: "error", resumen: "" }])).toBe("No pude leerlo. Puedes volver a intentarlo.");
  });
  it("un pago fijo confirmado cuenta como registrado y no repite su línea", () => {
    expect(textoRespuesta([{ estado: "soporte", resumen: "Arriendo: confirmé el pago fijo.", registrado: 1200000 }])).toBe(`Listo: registré 1 movimiento por ${formatearCOP(1200000)}.`);
  });
  it("con un solo comprobante por revisar, hace la pregunta", () => {
    expect(textoRespuesta([{ estado: "por_revisar", resumen: "x", pregunta: "¿En qué lugar realizaste la compra?" }])).toBe("Casi listo. ¿En qué lugar realizaste la compra?");
  });
});
