import { Aviso, Boton, EnlaceBoton, Tarjeta, Titulo, Vacio } from "@/components/ui";
import { obtenerContexto } from "@/lib/sesion";
import { cargarCatalogos } from "@/lib/catalogos";
import { formatearFecha } from "@/lib/fechas";
import type { Mapeo } from "@/lib/importacion";
import { iaDelHogar } from "@/lib/ia";
import { deshacerLote } from "./acciones";
import { Importador } from "./importador";
import { FormularioAccion } from "@/components/ui/formulario-accion";
import { PestanasMovimientos } from "../pestanas-secciones";
import { BotonGuia } from "@/components/guia/boton-guia";
import { EnlacesUtiles } from "@/components/ofertas-app";

export const metadata = { title: "Importar extracto" };

export default function Importar() {
  return (
    <>
      <Titulo subtitulo="Trae el mes completo desde el PDF o CSV de tu banco, sin duplicados" accion={<BotonGuia id="importar" />}>
        Importar extracto
      </Titulo>
      <PestanasMovimientos activa="/importar" />
      <Contenido />
    </>
  );
}

async function Contenido() {
  const ctx = await obtenerContexto();
  if (!ctx.puedeEditar) return <Aviso>Tu rol es de solo lectura.</Aviso>;
  const [catalogos, { data: cuentas }, { data: lotes }, { data: formatos }, ia] = await Promise.all([
    cargarCatalogos(ctx),
    ctx.supabase.from("accounts").select("id, nombre, mapeo_csv").eq("archivada", false).order("created_at"),
    ctx.supabase
      .from("import_batches")
      .select("id, archivo_nombre, filas_importadas, created_at, accounts(nombre)")
      .order("created_at", { ascending: false })
      .limit(10),
    ctx.supabase.from("formatos_extracto").select("banco, encabezados, mapeo").eq("pais", ctx.hogar.pais),
    iaDelHogar(ctx),
  ]);

  if (!cuentas?.length) {
    return (
      <div className="space-y-3">
        <Aviso tipo="info">Primero crea la cuenta a la que pertenece el extracto.</Aviso>
        <EnlaceBoton href="/cuentas" className="w-full">
          Crear cuenta
        </EnlaceBoton>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-tenue">
        Descarga el extracto desde la banca en línea, en PDF (el formato habitual) o CSV. Se detectan los movimientos que
        ya estaban (aunque los extractos se solapen), se recuerda el formato de cada cuenta y las categorías salen de tus
        reglas, de lo que ya categorizaste y, si falta, de la IA. Lo que corrijas se aprende para el próximo extracto.
      </p>
      <Importador
        cuentas={cuentas.map((c) => ({ ...c, mapeo_csv: c.mapeo_csv as Mapeo | null }))}
        categorias={catalogos.categorias}
        formatos={(formatos ?? []).map((f) => ({ ...f, mapeo: f.mapeo as Mapeo }))}
        iaDisponible={!!ia}
      />
      <Tarjeta titulo="Importaciones recientes" guia="importaciones">
        {lotes?.length ? (
          <ul className="divide-y divide-divisor">
            {lotes.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium">{l.archivo_nombre}</span>
                  <span className="text-xs text-tenue">
                    {l.accounts?.nombre} · {l.filas_importadas} movimientos · {formatearFecha(l.created_at.slice(0, 10))}
                  </span>
                </span>
                <FormularioAccion accion={deshacerLote}>
                  <input type="hidden" name="id" value={l.id} />
                  <Boton type="submit" variante="peligro" className="min-h-9 px-3 text-xs">
                    Deshacer
                  </Boton>
                </FormularioAccion>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Aún no has importado extractos.</Vacio>
        )}
      </Tarjeta>
      <EnlacesUtiles lugar="importar" titulo="Cómo descargar el extracto de tu banco" />
    </div>
  );
}
