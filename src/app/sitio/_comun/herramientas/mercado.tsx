"use client";

import { evento } from "../medicion";
import { useState } from "react";

/**
 * Lista de mercado para imprimir (landing /lista-de-mercado): la persona marca lo que necesita, escribe cantidades y,
 * si quiere, un precio para saber cuánto llevar. Al imprimir solo sale la lista (`@media print`).
 */

export const CATEGORIAS_MERCADO: { nombre: string; items: string[] }[] = [
  { nombre: "Granos y abarrotes", items: ["Arroz", "Fríjol", "Lenteja", "Garbanzo", "Pasta", "Harina de maíz (arepas)", "Avena", "Azúcar o panela", "Sal", "Aceite", "Café", "Chocolate", "Atún", "Salsa de tomate"] },
  { nombre: "Frutas y verduras", items: ["Papa", "Plátano", "Yuca", "Cebolla cabezona", "Cebolla larga", "Tomate", "Zanahoria", "Ajo", "Limón", "Banano", "Aguacate", "Naranja", "Guayaba", "Lechuga", "Cilantro"] },
  { nombre: "Carnes, pollo y huevos", items: ["Huevos", "Pollo", "Carne de res", "Carne molida", "Cerdo", "Pescado", "Salchichas", "Jamón"] },
  { nombre: "Lácteos y panadería", items: ["Leche", "Queso", "Mantequilla", "Yogur", "Kumis", "Pan", "Arepas"] },
  { nombre: "Aseo de la casa", items: ["Jabón para ropa", "Suavizante", "Lavaloza", "Blanqueador", "Limpiador de pisos", "Esponjas", "Bolsas de basura", "Papel higiénico", "Servilletas"] },
  { nombre: "Aseo personal", items: ["Jabón de baño", "Champú", "Crema dental", "Desodorante", "Toallas higiénicas", "Pañales"] },
  { nombre: "Bebidas y mecato", items: ["Agua", "Jugos", "Gaseosa", "Galletas", "Mecato para las loncheras"] },
];

type Item = { marcado: boolean; cantidad: string; precio: number };
const clave = (c: string, i: string) => `${c}|${i}`;
const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;

export function ListaMercado() {
  const [items, setItems] = useState<Record<string, Item>>({});
  const [extras, setExtras] = useState<Record<string, string[]>>({});
  const [nuevo, setNuevo] = useState<Record<string, string>>({});
  const [precios, setPrecios] = useState(false);

  const item = (k: string): Item => items[k] ?? { marcado: false, cantidad: "", precio: 0 };
  const poner = (k: string, cambio: Partial<Item>) => setItems((x) => ({ ...x, [k]: { ...item(k), ...cambio } }));
  const marcados = Object.entries(items).filter(([, v]) => v.marcado);
  const total = marcados.reduce((s, [, v]) => s + v.precio, 0);
  // Sin nada marcado, se imprime la lista completa para llenar a mano.
  const vacia = marcados.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <style>{`@media print {
        @page { size: A4; margin: 12mm; }
        body * { visibility: hidden !important; }
        #lista-imprimible, #lista-imprimible * { visibility: visible !important; }
        #lista-imprimible { position: absolute; inset: 0; }
      }`}</style>
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <button type="button" onClick={() => {
            evento("compartir_resultado", { metodo: "imprimir", herramienta: "mercado" });
            window.print();
          }} className="inline-flex h-12 items-center rounded-xl bg-monte px-6 text-[16px] font-bold text-arena hover:bg-[#1b4a3e]">
          Imprimir o guardar en PDF
        </button>
        <label className="inline-flex items-center gap-2 text-[15px] font-semibold">
          <input type="checkbox" checked={precios} onChange={(e) => setPrecios(e.target.checked)} className="size-5 accent-monte" />
          Escribir precios para saber cuánto llevar
        </label>
        <span className="text-[14px] text-cuerpo">
          {marcados.length} productos{precios && total ? ` · ${pesos(total)}` : ""}
        </span>
      </div>

      <div id="lista-imprimible" className="rounded-3xl border border-borde bg-elevada p-5 text-tinta md:p-8 print:rounded-none print:border-0 print:p-0">
        <div className="mb-5 hidden print:block">
          <p className="text-2xl font-bold">Lista de mercado</p>
          <p className="text-sm">Fecha: ____________ · myhousecol.co/lista-de-mercado</p>
        </div>
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3 print:grid-cols-2 print:gap-y-3">
          {CATEGORIAS_MERCADO.map((c) => {
            const lista = [...c.items, ...(extras[c.nombre] ?? [])];
            return (
              <section key={c.nombre} className="flex flex-col gap-1.5 break-inside-avoid">
                <h3 className="mb-1 text-[15px] font-bold tracking-[0.06em] text-teja uppercase print:text-black">{c.nombre}</h3>
                {lista.map((nombre) => {
                  const k = clave(c.nombre, nombre);
                  const it = item(k);
                  return (
                    <div key={k} className={`flex items-center gap-2 ${it.marcado || vacia ? "" : "print:hidden"}`}>
                      <input id={k} type="checkbox" checked={it.marcado} onChange={(e) => poner(k, { marcado: e.target.checked })} className="size-5 flex-none accent-monte print:hidden" />
                      <span className="hidden size-4 flex-none border border-black print:inline-block" aria-hidden="true" />
                      <label htmlFor={k} className="min-w-0 flex-1 text-[15px] leading-5">
                        {nombre}
                      </label>
                      {it.marcado ? (
                        <>
                          <input aria-label={`Cantidad de ${nombre}`} placeholder="Cant." value={it.cantidad} onChange={(e) => poner(k, { cantidad: e.target.value.slice(0, 12) })} className="h-8 w-20 rounded-lg border border-borde bg-pagina px-2 text-[14px] print:border-0 print:bg-transparent print:p-0 print:placeholder:text-transparent" />
                          {precios ? (
                            <input
                              aria-label={`Precio de ${nombre}`}
                              inputMode="numeric"
                              placeholder="$"
                              value={it.precio ? it.precio.toLocaleString("es-CO") : ""}
                              onChange={(e) => poner(k, { precio: Number(e.target.value.replace(/\D/g, "").slice(0, 8)) || 0 })}
                              className="h-8 w-24 rounded-lg border border-borde bg-pagina px-2 text-right text-[14px] tabular-nums print:border-0 print:p-0"
                            />
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  );
                })}
                <form
                  className="mt-1 flex gap-2 print:hidden"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const t = (nuevo[c.nombre] ?? "").trim().slice(0, 40);
                    if (!t || lista.includes(t)) return;
                    setExtras((x) => ({ ...x, [c.nombre]: [...(x[c.nombre] ?? []), t] }));
                    poner(clave(c.nombre, t), { marcado: true });
                    setNuevo((x) => ({ ...x, [c.nombre]: "" }));
                  }}
                >
                  <input aria-label={`Agregar a ${c.nombre}`} placeholder="Agregar otro…" value={nuevo[c.nombre] ?? ""} onChange={(e) => setNuevo((x) => ({ ...x, [c.nombre]: e.target.value }))} className="h-9 min-w-0 flex-1 rounded-lg border border-borde bg-pagina px-2.5 text-[14px]" />
                  <button type="submit" className="h-9 rounded-lg border border-borde px-3 text-[14px] font-semibold hover:border-monte">
                    Agregar
                  </button>
                </form>
              </section>
            );
          })}
        </div>
        {precios && total ? <p className="mt-6 text-right text-lg font-bold tabular-nums">Total estimado: {pesos(total)}</p> : null}
      </div>
    </div>
  );
}
