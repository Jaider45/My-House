/**
 * «Tu camino»: las lecciones de la Academia en 4 niveles, de ordenar la casa a crecer. Es solo un orden de lectura:
 * cada lección sigue viviendo en su ruta (misma dirección y misma clave de avance «ruta/lección»). Las claves que la
 * base no devuelve (ocultas o borradas en la consola) se saltan; las lecciones nuevas que no estén aquí se ven en su ruta.
 */
import { claveLeccion, leccionDe, type Curso, type Leccion } from "./index";

type Definicion = { numero: number; titulo: string; descripcion: string; color: Curso["color"]; claves: string[] };

export const NIVELES: Definicion[] = [
  {
    numero: 1,
    titulo: "Ordena la casa",
    descripcion: "Mira qué entra, qué sale y si te alcanza hasta fin de mes.",
    color: "monte",
    claves: [
      "empieza/registrar",
      "empieza/asistente",
      "empieza/invitar",
      "finanzas/fijos-y-variables",
      "empieza/pagos-fijos",
      "finanzas/numero-minimo",
      "palabras/patrimonio-neto",
      "finanzas/el-mes-que-viene",
    ],
  },
  {
    numero: 2,
    titulo: "Sal del apuro",
    descripcion: "Un presupuesto que se cumple, un fondo para imprevistos y un plan para las deudas.",
    color: "teja",
    claves: [
      "empieza/presupuesto",
      "finanzas/presupuesto-que-se-cumple",
      "finanzas/presupuesto-por-quincena",
      "finanzas/cuando-te-pasas",
      "ahorro/cuanto-fondo",
      "ahorro/donde-guardarlo",
      "ahorro/subir-el-aporte",
      "deudas/bola-de-nieve-o-avalancha",
      "deudas/tarjeta-de-credito",
      "deudas/negociar",
      "deudas/compra-de-cartera",
      "deudas/datacredito",
      "deudas/gota-a-gota",
    ],
  },
  {
    numero: 3,
    titulo: "Pareja, renta y protección",
    descripcion: "Pónganse de acuerdo en casa, prepara la renta y cuida tu plata de las estafas.",
    color: "mar",
    claves: [
      "pareja/numeros-sobre-la-mesa",
      "pareja/como-repartir",
      "pareja/reunion-mensual",
      "pareja/ninos-y-mesada",
      "renta/quien-declara",
      "renta/soportes",
      "renta/deducciones",
      "renta/temporada-de-renta",
      "invertir/inversion-o-estafa",
    ],
  },
  {
    numero: 4,
    titulo: "Haz crecer tu plata",
    descripcion: "Con la casa en orden, aprende lo básico para invertir y pensar en el futuro.",
    color: "arena",
    claves: [
      "invertir/tres-preguntas",
      "palabras/interes-compuesto",
      "palabras/cdt",
      "invertir/cdt-o-fondo",
      "invertir/diversificar",
      "futuro/arrendar-o-comprar",
      "futuro/tu-pension",
    ],
  },
];

export type Paso = { clave: string; curso: Curso; leccion: Leccion };
export type Nivel = Omit<Definicion, "claves"> & { pasos: Paso[] };

/** Los niveles con las lecciones publicadas. Un nivel sin lecciones visibles no se muestra. */
export function armarNiveles(cursos: Curso[]): Nivel[] {
  return NIVELES.map(({ claves, ...n }) => ({
    ...n,
    pasos: claves.flatMap((clave) => {
      const [curso, leccion] = clave.split("/");
      const l = leccionDe(cursos, curso, leccion);
      return l ? [{ clave, curso: l.curso, leccion: l.leccion }] : [];
    }),
  })).filter((n) => n.pasos.length > 0);
}

export const hrefPaso = (p: Paso) => `/academia/${p.clave}?camino=1`;

export function avanceNivel(nivel: Nivel, vistas: Set<string>) {
  const pendientes = nivel.pasos.filter((p) => !vistas.has(p.clave));
  const total = nivel.pasos.length;
  const hechas = total - pendientes.length;
  return {
    hechas,
    total,
    porcentaje: Math.round((hechas * 100) / total),
    faltanMinutos: pendientes.reduce((s, p) => s + p.leccion.minutos, 0),
    siguiente: pendientes[0] ?? null,
    completo: pendientes.length === 0,
  };
}

/** El paso que sigue: en el primer nivel ya empezado y sin terminar; si no hay, en el primero sin terminar. */
export function seguirCamino(niveles: Nivel[], vistas: Set<string>) {
  const abiertos = niveles.map((nivel) => ({ nivel, ...avanceNivel(nivel, vistas) })).filter((a) => !a.completo);
  return abiertos.find((a) => a.hechas > 0) ?? abiertos[0] ?? null;
}

/** Dónde está una lección en el camino, con su anterior y su siguiente dentro del nivel. */
export function pasoDe(niveles: Nivel[], curso: string, leccion: string) {
  const clave = claveLeccion(curso, leccion);
  for (const nivel of niveles) {
    const i = nivel.pasos.findIndex((p) => p.clave === clave);
    if (i >= 0) return { nivel, indice: i, anterior: nivel.pasos[i - 1], siguiente: nivel.pasos[i + 1] };
  }
  return null;
}

/** Rutas con alguna lección que no está en el camino: se muestran aparte para que nada quede escondido. */
export function fueraDelCamino(cursos: Curso[]) {
  const claves = new Set(NIVELES.flatMap((n) => n.claves));
  return cursos.filter((c) => c.lecciones.some((l) => !claves.has(claveLeccion(c.slug, l.slug))));
}
