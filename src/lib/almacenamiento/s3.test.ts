import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { codificar, prefirmar } = await import("./s3");

describe("firma S3 (SigV4 por query string)", () => {
  it("coincide con el ejemplo oficial de AWS (GET test.txt, 24 h)", () => {
    // docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
    const ruta = prefirmar({
      metodo: "GET",
      ruta: "/test.txt",
      host: "examplebucket.s3.amazonaws.com",
      region: "us-east-1",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      segundos: 86400,
      ahora: new Date("2013-05-24T00:00:00Z"),
    });
    expect(ruta).toContain("X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request");
    expect(ruta).toMatch(/X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  });

  it("firma las cabeceras que el navegador debe mandar (no puede cambiar el tipo del archivo)", () => {
    const base = { metodo: "PUT" as const, ruta: "/b/h/x.jpg", host: "c.r2.cloudflarestorage.com", region: "auto", accessKeyId: "k", secretAccessKey: "s", segundos: 600, ahora: new Date("2026-11-27T00:00:00Z") };
    const jpg = prefirmar({ ...base, cabeceras: { "Content-Type": "image/jpeg" } });
    const pdf = prefirmar({ ...base, cabeceras: { "Content-Type": "application/pdf" } });
    expect(jpg).toContain("X-Amz-SignedHeaders=content-type%3Bhost");
    expect(jpg.split("X-Amz-Signature=")[1]).not.toBe(pdf.split("X-Amz-Signature=")[1]);
  });

  it("codifica como pide AWS: deja / en rutas y escapa lo demás", () => {
    expect(codificar("a b/c+d", true)).toBe("a%20b/c%2Bd");
    expect(codificar("a/b")).toBe("a%2Fb");
    expect(codificar("(x)!*'")).toBe("%28x%29%21%2A%27");
  });
});
