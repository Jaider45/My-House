import { describe, expect, it } from "vitest";
import { avanceCurso, buscar as buscarEn, claveLeccion, continuar as continuarEn, esVideoPropio, portadaVideo, leccionDe as leccionEn, leerVistasAcademia as leerEn } from ".";
import { CURSOS_INICIALES as CURSOS } from "./semilla";
import { bloquesATexto, problemasLeccion, textoABloques } from "./texto";

const leccionDe = (c: string, l: string) => leccionEn(CURSOS, c, l);
const buscar = (q: string) => buscarEn(CURSOS, q);
const continuar = (v: Set<string>) => continuarEn(CURSOS, v);
const leerVistasAcademia = (m: unknown) => leerEn(m, CURSOS);
import { guiaPorId } from "@/lib/guias";

describe("catálogo de la Academia", () => {
  it("cursos y lecciones con slugs únicos, minutos y contenido", () => {
    expect(new Set(CURSOS.map((c) => c.slug)).size).toBe(CURSOS.length);
    for (const c of CURSOS) {
      expect(c.lecciones.length, c.slug).toBeGreaterThan(1);
      expect(new Set(c.lecciones.map((l) => l.slug)).size, c.slug).toBe(c.lecciones.length);
      for (const l of c.lecciones) {
        expect(l.minutos, l.slug).toBeGreaterThan(0);
        expect(l.bloques.some((b) => "p" in b), l.slug).toBe(true);
      }
    }
  });

  it("las guías y repasos que citan las lecciones existen y son coherentes", () => {
    for (const c of CURSOS)
      for (const l of c.lecciones)
        for (const b of l.bloques) {
          if ("guia" in b) expect(guiaPorId(b.guia.id), `${c.slug}/${l.slug}`).toBeDefined();
          if ("quiz" in b) expect(b.quiz.opciones[b.quiz.correcta], `${c.slug}/${l.slug}`).toBeDefined();
          if ("aplica" in b) expect(b.aplica.href.startsWith("/"), `${c.slug}/${l.slug}`).toBe(true);
        }
  });

  it("los enlaces de las pantallas apuntan a lecciones que existen", () => {
    for (const [curso, leccion] of [
      ["deudas", "bola-de-nieve-o-avalancha"],
      ["empieza", "pagos-fijos"],
      ["empieza", "registrar"],
      ["finanzas", "presupuesto-que-se-cumple"],
      ["finanzas", "numero-minimo"],
      ["finanzas", "cuando-te-pasas"],
      ["ahorro", "cuanto-fondo"],
      ["renta", "soportes"],
    ])
      expect(leccionDe(curso, leccion), `${curso}/${leccion}`).not.toBeNull();
  });
});

describe("avance", () => {
  const pareja = CURSOS.find((c) => c.slug === "pareja")!;

  it("lee solo claves que existen", () => {
    expect(leerVistasAcademia({ academia: ["pareja/como-repartir", "inventado/x", 3] })).toEqual(["pareja/como-repartir"]);
    expect(leerVistasAcademia(null)).toEqual([]);
  });

  it("cuenta lecciones hechas, minutos que faltan y la siguiente", () => {
    const vistas = new Set([claveLeccion("pareja", pareja.lecciones[0].slug)]);
    const a = avanceCurso(pareja, vistas);
    expect(a.hechas).toBe(1);
    expect(a.siguiente?.slug).toBe(pareja.lecciones[1].slug);
    expect(a.faltanMinutos).toBe(pareja.lecciones.slice(1).reduce((s, l) => s + l.minutos, 0));
    expect(continuar(vistas)?.curso.slug).toBe("pareja");
    expect(continuar(new Set())).toBeNull();
  });

  it("anterior y siguiente dentro del curso", () => {
    const l = leccionDe("pareja", pareja.lecciones[1].slug)!;
    expect(l.anterior?.slug).toBe(pareja.lecciones[0].slug);
    expect(l.siguiente?.slug).toBe(pareja.lecciones[2]?.slug);
    expect(leccionDe("pareja", "no-existe")).toBeNull();
  });

  it("busca sin tildes ni mayúsculas", () => {
    expect(buscar("EMERGENCIA").some((r) => r.leccion.slug === "cuanto-fondo")).toBe(true);
    expect(buscar("x")).toEqual([]);
  });
});

describe("editor de lecciones", () => {
  it("el texto del editor y los bloques van y vuelven sin perder nada", () => {
    for (const c of CURSOS)
      for (const l of c.lecciones) {
        const { contenido, extras } = bloquesATexto(l.bloques);
        const vuelta = textoABloques(contenido, extras);
        const orden = (bs: typeof l.bloques) => bs.map((b) => JSON.stringify(b)).sort();
        expect(orden(vuelta), `${c.slug}/${l.slug}`).toEqual(orden(l.bloques));
      }
  });
});

describe("videos propios", () => {
  it("solo acepta archivos .mp4 de la carpeta academia (nunca el archivo de un hogar)", () => {
    expect(esVideoPropio("academia/01-fondo-de-emergencia.mp4")).toBe(true);
    for (const x of ["academia/../8a1f/comprobantes/x.mp4", "8a1f/comprobantes/x.mp4", "academia/x.jpg", "academia/a/b.mp4", "https://youtube.com/watch?v=1", "/academia/x.mp4", "academia/x.mp4\n"])
      expect(esVideoPropio(x), x).toBe(false);
  });
  it("la portada usa el mismo nombre", () => expect(portadaVideo("academia/01-fondo.mp4")).toBe("academia/01-fondo.jpg"));
  it("se puede publicar con archivo propio o enlace https, no con otra cosa", () => {
    const p = (url: string) => problemasLeccion("Título de prueba", 3, [{ video: { url, duracion: "1:00" } }]);
    expect(p("academia/01-fondo.mp4")).toEqual([]);
    expect(p("https://youtube.com/x")).toEqual([]);
    expect(p("otra/cosa.mp4")).toHaveLength(1);
  });
});
