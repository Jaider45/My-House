import { describe, expect, it } from "vitest";
import { formatearHora, interpretar, leerHora, normalizarTelefono } from ".";

describe("normalizarTelefono", () => {
  it("acepta lo que mandan Evolution y Meta", () => {
    expect(normalizarTelefono("573001234567@s.whatsapp.net")).toBe("+573001234567");
    expect(normalizarTelefono("573001234567")).toBe("+573001234567");
    expect(normalizarTelefono("+57 300 123 4567")).toBe("+573001234567");
  });
  it("completa un celular colombiano de 10 dígitos", () => {
    expect(normalizarTelefono("3001234567")).toBe("+573001234567");
  });
  it("rechaza lo que no es un número", () => {
    expect(normalizarTelefono("120363025012345678@g.us")).toBeNull();
    expect(normalizarTelefono("status@broadcast")).toBeNull();
    expect(normalizarTelefono("123")).toBeNull();
  });
});

describe("leerHora", () => {
  it.each([
    ["20", 20],
    ["8pm", 20],
    ["8 pm", 20],
    ["8:30 p.m.", 20],
    ["7 a.m.", 7],
    ["12am", 0],
    ["12 pm", 12],
    ["21:00", 21],
  ])("%s → %i", (t, h) => expect(leerHora(t)).toBe(h));
  it("rechaza horas imposibles", () => {
    expect(leerHora("25")).toBeNull();
    expect(leerHora("mañana")).toBeNull();
  });
});

describe("interpretar", () => {
  it("vincular con código, sin importar mayúsculas", () => {
    expect(interpretar("vincular ab3k9z")).toEqual({ tipo: "vincular", codigo: "AB3K9Z" });
    expect(interpretar("  Vincular AB3K9Z ")).toEqual({ tipo: "vincular", codigo: "AB3K9Z" });
  });
  it("comandos de ayuda, recordatorio y baja", () => {
    expect(interpretar("Ayuda")).toEqual({ tipo: "ayuda" });
    expect(interpretar("recordar 8pm")).toEqual({ tipo: "recordar", hora: 20 });
    expect(interpretar("recuérdame a las 9 pm")).toEqual({ tipo: "recordar", hora: 21 });
    expect(interpretar("BAJA")).toEqual({ tipo: "baja" });
  });
  it("lo demás es un registro para el asistente", () => {
    expect(interpretar("almuerzo 32 mil nequi")).toEqual({ tipo: "registro", texto: "almuerzo 32 mil nequi" });
    // «recordar» sin hora válida no es comando: se lo pasa al asistente tal cual.
    expect(interpretar("recordar pagar el gas").tipo).toBe("registro");
  });
});

it("formatearHora", () => {
  expect(formatearHora(20)).toBe("8:00 p. m.");
  expect(formatearHora(0)).toBe("12:00 a. m.");
  expect(formatearHora(12)).toBe("12:00 p. m.");
});
