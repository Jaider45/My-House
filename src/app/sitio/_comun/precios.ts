import { cacheLife } from "next/cache";

/**
 * Precios de los planes para las landings. Salen de `planes` (lectura pública para anon, decisión 34) con fetch
 * directo a PostgREST: supabase-js usa `Date.now()` y no sirve dentro de `use cache`. Se refresca cada hora; si la
 * base no responde se usan los precios sembrados en la migración `planes`.
 */

export type PreciosPlanes = { hogar: number; hogarAnual: number; familia: number; familiaAnual: number };

const SEMBRADOS: PreciosPlanes = { hogar: 29900, hogarAnual: 299000, familia: 49900, familiaAnual: 499000 };

export async function obtenerPrecios(): Promise<PreciosPlanes> {
  "use cache";
  cacheLife("hours");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !llave) return SEMBRADOS;
  try {
    const r = await fetch(`${url}/rest/v1/planes?select=codigo,precio_mensual,precio_anual&codigo=in.(hogar,familia)`, {
      headers: { apikey: llave, Authorization: `Bearer ${llave}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return SEMBRADOS;
    const filas = (await r.json()) as { codigo: string; precio_mensual: number; precio_anual: number }[];
    const de = (c: string) => filas.find((f) => f.codigo === c);
    return {
      hogar: Number(de("hogar")?.precio_mensual) || SEMBRADOS.hogar,
      hogarAnual: Number(de("hogar")?.precio_anual) || SEMBRADOS.hogarAnual,
      familia: Number(de("familia")?.precio_mensual) || SEMBRADOS.familia,
      familiaAnual: Number(de("familia")?.precio_anual) || SEMBRADOS.familiaAnual,
    };
  } catch {
    return SEMBRADOS;
  }
}
