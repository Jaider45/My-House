import { notFound } from "next/navigation";
import { Aviso, Boton, Tarjeta, Titulo } from "@/components/ui";
import { obtenerContexto } from "@/lib/sesion";
import { cargarCatalogos } from "@/lib/catalogos";
import { formatearCOP } from "@/lib/dinero";
import { formatearFecha, hoy } from "@/lib/fechas";
import { FormularioMovimiento } from "../formulario";
import { eliminarMovimiento } from "../acciones";
import { FormularioAccion } from "@/components/ui/formulario-accion";

export const metadata = { title: "Movimiento" };

const ORIGEN = {
  manual: "registro manual",
  importacion: "importado de extracto",
  recurrente: "gasto recurrente",
  ocr: "factura escaneada",
  whatsapp: "WhatsApp",
  banco: "conexión bancaria",
} as const;

export default function Detalle({ params }: PageProps<"/movimientos/[id]">) {
  return (
    <>
      <Titulo>Movimiento</Titulo>
      <Contenido params={params} />
    </>
  );
}

async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await obtenerContexto();
  // El movimiento y los catálogos del formulario van en paralelo (solo quien puede editar ve el formulario).
  // Ver docs/MEJORAS.md («Rendimiento React»).
  const [{ data: m }, catalogos] = await Promise.all([
    ctx.supabase
      .from("transactions")
      .select("id, tipo, fecha, monto, account_id, cuenta_destino_id, category_id, member_id, tax_tag_id, debt_id, comercio, nota, ambito, cuotas, estado, origen, created_at")
      .eq("id", id)
      .maybeSingle(),
    ctx.puedeEditar ? cargarCatalogos(ctx) : null,
  ]);
  if (!m) notFound();

  const info = (
    <p className="mb-3 text-xs text-tenue">
      Origen: {ORIGEN[m.origen]} · creado el {formatearFecha(m.created_at.slice(0, 10))}
      {m.estado === "programado" && " · programado (al guardar queda confirmado)"}
    </p>
  );

  if (!ctx.puedeEditar) {
    return (
      <Tarjeta>
        {info}
        <p className="text-2xl font-bold">{formatearCOP(m.monto)}</p>
        <p className="text-sm text-tenue">
          {m.tipo} · {formatearFecha(m.fecha)} {m.comercio && `· ${m.comercio}`}
        </p>
        <Aviso tipo="info">Tu rol es de solo lectura.</Aviso>
      </Tarjeta>
    );
  }

  if (!catalogos) notFound(); // no pasa: puedeEditar ya se revisó arriba
  return (
    <div className="space-y-4">
      <Tarjeta>
        {info}
        <FormularioMovimiento catalogos={catalogos} movimiento={m} hoy={hoy()} miembroId={ctx.miembro.id} />
      </Tarjeta>
      <FormularioAccion accion={eliminarMovimiento}>
        <input type="hidden" name="id" value={m.id} />
        <Boton type="submit" variante="peligro" className="w-full">
          Eliminar movimiento
        </Boton>
      </FormularioAccion>
    </div>
  );
}
