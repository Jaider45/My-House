import Link from "next/link";
import { Barra, cx } from "@/components/ui";
import type { Curso } from "@/lib/academia";
import { avanceNivel, hrefPaso, type Nivel } from "@/lib/academia/niveles";
import { MarcaPaso } from "./marca-paso";

const COLOR_NUMERO: Record<Curso["color"], string> = {
  monte: "bg-monte text-arena",
  teja: "bg-[#b9502e] text-arena",
  mar: "bg-[#2c5a4d] text-arena",
  arena: "bg-[#e9dccb] text-monte",
};

/** «Tu camino»: los 4 niveles, con el actual abierto. Ningún nivel se bloquea: cada quien entra donde le duele. */
export function Camino({ niveles, vistas, actual }: { niveles: Nivel[]; vistas: Set<string>; actual?: number }) {
  return (
    <section aria-labelledby="tu-camino" className="flex flex-col gap-3">
      <div>
        <h2 id="tu-camino" className="text-lg leading-6 font-bold">
          Tu camino
        </h2>
        <p className="text-sm leading-[21px] text-cuerpo">Ve en orden o entra directo a lo que necesitas hoy.</p>
      </div>
      {niveles.map((n) => {
        const a = avanceNivel(n, vistas);
        return (
          <details key={n.numero} open={n.numero === actual} className="group rounded-[18px] border border-borde bg-elevada">
            <summary className="flex cursor-pointer list-none items-start gap-3.5 rounded-[18px] p-4 hover:bg-arena md:p-5 [&::-webkit-details-marker]:hidden">
              <span className={cx("inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-xl font-bold", COLOR_NUMERO[n.color])}>
                <span className="sr-only">Nivel </span>
                {n.numero}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <b className="text-[17px] leading-[23px]">{n.titulo}</b>
                <span className="text-sm leading-[21px] text-cuerpo">{n.descripcion}</span>
                {a.hechas > 0 && <Barra porcentaje={a.porcentaje} tono={a.completo ? "ok" : "marca"} />}
                <span className="text-[13px] text-tenue">
                  {a.completo ? `Completado · ${a.total} lecciones` : a.hechas ? `${a.hechas} de ${a.total} lecciones · faltan ${a.faltanMinutos} min` : `${a.total} lecciones · ${a.faltanMinutos} min`}
                </span>
              </span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-3 shrink-0 text-tenue transition-transform group-open:rotate-180">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <ol className="flex flex-col border-t border-borde p-2">
              {n.pasos.map((p, i) => {
                const hecha = vistas.has(p.clave);
                const sigue = n.numero === actual && p.clave === a.siguiente?.clave;
                return (
                  <li key={p.clave}>
                    <Link href={hrefPaso(p)} className={cx("flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 py-2 text-[15px] leading-5", sigue ? "bg-seleccion font-bold" : "hover:bg-mosaico")}>
                      <MarcaPaso numero={i + 1} hecha={hecha} actual={sigue} />
                      <span className="min-w-0 flex-1">{p.leccion.titulo}</span>
                      <span className="shrink-0 text-[13px] font-normal text-tenue">{p.leccion.minutos} min</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
    </section>
  );
}
