import { describe, expect, it } from "vitest";
import { archivoCodigos, normalizarCodigoRespaldo, pareceCodigoRespaldo } from ".";

describe("códigos de respaldo", () => {
  it("acepta el código con o sin guion, en minúsculas o con espacios", () => {
    expect(normalizarCodigoRespaldo("abcde-23456")).toBe("ABCDE23456");
    expect(normalizarCodigoRespaldo(" ABCDE 23456 ")).toBe("ABCDE23456");
    expect(pareceCodigoRespaldo("abcde-2345")).toBe(false);
    expect(pareceCodigoRespaldo("abcde-23456")).toBe(true);
  });

  it("el archivo trae la cuenta y los códigos numerados", () => {
    const texto = archivoCodigos(["AAAAA-BBBBB", "CCCCC-DDDDD"], "ana@correo.co", "27 nov 2026");
    expect(texto).toContain("Cuenta: ana@correo.co");
    expect(texto).toContain(" 1. AAAAA-BBBBB");
    expect(texto).toContain(" 2. CCCCC-DDDDD");
    expect(texto).toMatch(/una sola vez/);
  });
});
