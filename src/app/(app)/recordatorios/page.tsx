import { AccionPrincipal, Chip, Tarjeta, Titulo, cx } from "@/components/ui";
import { Ventana } from "@/components/ui/ventana";
import { PestanasPagos } from "../pestanas-secciones";
import { BotonGuia } from "@/components/guia/boton-guia";
import { obtenerContexto } from "@/lib/sesion";
import { formatearCOP } from "@/lib/dinero";
import { formatearMes, hoy, sumarDias } from "@/lib/fechas";
import { ETIQUETA_FRECUENCIA } from "@/lib/recurrentes";
import { proximaFecha, textoAviso } from "@/lib/recordatorios";
import { cambiarNovedades, cambiarRecordatorio, cambiarResumenSemanal } from "./acciones";
import { leerConfigHogar } from "@/lib/hogar";
import { FormularioRecordatorio } from "./formulario";
import { FormularioAccion } from "@/components/ui/formulario-accion";
import type { Estado } from "@/lib/acciones";

export const metadata = { title: "Recordatorios" };

export default function Recordatorios() {
  return <Contenido />;
}

type Item = { clave: string; id: string; tipo: "recordatorio" | "regla"; fecha: string; nombre: string; detalle: string; cuando: string; por: string; monto: number | null; activo: boolean };

const CANALES: Record<string, string> = { whatsapp: "WhatsApp", correo: "Correo", notificacion: "Notificación" };
const REPETIR: Record<string, string> = { una_vez: "Una vez", mensual: "Cada mes", anual: "Cada año" };
const mesCorto = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" });
const diaSemana = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", timeZone: "UTC" });

async function Contenido() {
  const ctx = await obtenerContexto(); // antes de hoy(): marca el render como dinámico
  const fecha = hoy();
  const [{ data: recordatorios }, { data: reglas }, { data: hogar }, { data: personas }] = await Promise.all([
    ctx.supabase.from("reminders").select("id, nombre, fecha, monto, repetir, avisos, canales, activo"),
    ctx.supabase.from("recurring_rules").select("id, descripcion, monto, frecuencia, proxima_fecha, recordar").eq("activa", true).eq("tipo", "gasto"),
    ctx.supabase.from("households").select("config").eq("id", ctx.hogar.id).single(),
    // Quienes también reciben los avisos: admin y editores con cuenta (el contador no).
    ctx.supabase.from("members").select("nombre").not("user_id", "is", null).in("rol", ["admin", "editor"]).neq("id", ctx.miembro.id),
  ]);
  const otros = (personas ?? []).map((p) => p.nombre.split(/\s+/)[0]).join(" y ");
  const { resumen_semanal: resumenSemanal, novedades } = leerConfigHogar(hogar?.config).correo;
  const items: Item[] = [
    ...(recordatorios ?? []).map((r) => ({
      clave: `r-${r.id}`,
      id: r.id,
      tipo: "recordatorio" as const,
      fecha: proximaFecha(r.fecha, r.repetir, fecha),
      nombre: r.nombre,
      detalle: REPETIR[r.repetir],
      cuando: r.avisos.map(textoAviso).join(", "),
      por: r.canales.map((c) => CANALES[c] ?? c).join(" y "),
      monto: r.monto,
      activo: r.activo,
    })),
    ...(reglas ?? []).map((r) => ({
      clave: `g-${r.id}`,
      id: r.id,
      tipo: "regla" as const,
      fecha: r.proxima_fecha,
      nombre: r.descripcion,
      detalle: `${ETIQUETA_FRECUENCIA[r.frecuencia]} · pago fijo`,
      cuando: "Si queda pendiente",
      por: "Correo",
      monto: r.monto,
      activo: r.recordar,
    })),
  ]
    .filter((i) => i.fecha >= fecha || i.tipo === "regla")
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const grupos = Map.groupBy(items, (i) => (i.fecha.slice(0, 4) === fecha.slice(0, 4) ? i.fecha.slice(0, 7) : i.fecha.slice(0, 4)));
  const pronto = sumarDias(fecha, 7);
  const proximo = items.find((i) => i.activo && i.fecha >= fecha);
  const ejemplo = proximo ? { nombre: proximo.nombre, monto: proximo.monto, dia: diaSemana.format(new Date(`${proximo.fecha}T00:00:00Z`)) } : null;

  return (
    <>
    <Titulo
      subtitulo="Las fechas importantes, para que nada se venza"
      accion={
        <>
          <BotonGuia id="recordatorio" />
          {ctx.puedeEditar && (
            <AccionPrincipal href="/recordatorios?nuevo=1" guia="nuevo-recordatorio">
              Nuevo recordatorio
            </AccionPrincipal>
          )}
        </>
      }
    >
      Recordatorios de pago
    </Titulo>
    <PestanasPagos activa="/recordatorios" />
    <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
      <section aria-label="Próximas fechas" className="rounded-2xl border border-borde bg-elevada px-4 pt-2 pb-4 md:px-6">
        {items.length === 0 && <p className="py-6 text-sm text-tenue">Aún no hay fechas. Crea un recordatorio o un pago fijo.</p>}
        {[...grupos.entries()].map(([grupo, lista]) => (
          <div key={grupo}>
            <p className="mt-[18px] mb-1 text-xs leading-4 font-bold tracking-[0.12em] uppercase first-letter:uppercase">
              {grupo.length === 4 ? grupo : formatearMes(grupo).replace(/ de \d{4}$/, "")}
            </p>
            {lista.map((r) => {
              const cerca = r.fecha <= pronto && r.activo;
              return (
                <div key={r.clave} className={cx("flex min-h-[76px] items-center gap-3.5 border-b border-divisor py-2.5 last:border-b-0", !r.activo && "opacity-60")}>
                  <div className={cx("flex size-14 shrink-0 flex-col items-center justify-center rounded-xl", cerca ? "bg-monte text-arena" : "bg-mosaico text-tinta")}>
                    <b className="text-[22px] leading-none">{Number(r.fecha.slice(8))}</b>
                    <span className="text-xs font-semibold">{mesCorto.format(new Date(`${r.fecha}T00:00:00Z`)).replace(".", "")}</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <b className="text-[15px]">{r.nombre}</b>
                    <span className="text-[13px] text-cuerpo">
                      {r.detalle}
                      {/* En celular el monto va aquí: en su propia columna empujaba el interruptor a otra línea. */}
                      <b className="text-tinta md:hidden"> · {r.monto ? formatearCOP(r.monto) : "Por definir"}</b>
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <Chip plano>{r.cuando}</Chip>
                      <Chip plano>{r.por}</Chip>
                    </span>
                  </div>
                  <b className="hidden min-w-[110px] text-right text-[15px] md:block">{r.monto ? formatearCOP(r.monto) : "Por definir"}</b>
                  {ctx.puedeEditar && (
                    <FormularioAccion accion={cambiarRecordatorio}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="tipo" value={r.tipo} />
                      <input type="hidden" name="activo" value={r.activo ? "0" : "1"} />
                      <button
                        type="submit"
                        role="switch"
                        aria-checked={r.activo}
                        aria-label={`Recordatorio de ${r.nombre}`}
                        className={cx(
                          "zona-toque relative h-[28px] w-12 shrink-0 rounded-full border transition",
                          r.activo ? "border-monte bg-monte" : "border-control bg-pista",
                        )}
                      >
                        <span className={cx("absolute top-0.5 size-[22px] rounded-full bg-white shadow-sm transition-all", r.activo ? "left-[22px]" : "left-0.5 shadow-[0_0_0_1px_var(--color-control)]")} />
                      </button>
                    </FormularioAccion>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      <aside className="flex min-w-0 flex-col gap-4">
        <Tarjeta titulo="Así llega el aviso">
          <div className="rounded-[14px] bg-[#e9f3ee] p-3">
            <div className="rounded-xl rounded-bl-[4px] bg-elevada px-3 py-2.5 text-sm leading-5 shadow-[0_1px_0_#d6e3dd]">
              <b>My House</b>
              <br />
              Hola {ctx.miembro.nombre.split(/\s+/)[0]}. {ejemplo ? <>El {ejemplo.dia} vence <b>{ejemplo.nombre}</b>{ejemplo.monto ? <> por <b>{formatearCOP(ejemplo.monto)}</b></> : null}.</> : <>Mañana vence un pago que agendaste.</>} Cuando lo pagues, márcalo en
              tus pagos fijos.
              <span className="block text-right text-[13px] text-tenue">7:00 a. m.</span>
            </div>
          </div>
          <div className="mt-3 flex justify-between gap-2.5 text-sm">
            <span className="text-cuerpo">Hora de los avisos</span>
            <b>7:00 a. m.</b>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Avisos por correo">
          <ul className="space-y-2 text-sm text-cuerpo">
            <li>
              <b className="text-tinta">Recordatorios</b> con el canal Correo: llegan a las 7:00 a. m. los días que elegiste.
            </li>
            <li>
              <b className="text-tinta">Pagos fijos vencidos</b>: si un pago sigue pendiente al día siguiente, te avisamos.
            </li>
            <li>
              <b className="text-tinta">Renta DIAN</b>: cuando alguien del hogar alcanza un tope para declarar.
            </li>
          </ul>
          <InterruptorCorreo
            accion={cambiarResumenSemanal}
            activo={resumenSemanal}
            titulo="Resumen de la semana"
            texto="Los lunes: gastos, ingresos y lo que vence."
            puede={ctx.esAdmin}
          />
          <InterruptorCorreo
            accion={cambiarNovedades}
            activo={novedades}
            titulo="Novedades y promociones"
            texto="Mejoras de My House y ofertas de los planes, muy de vez en cuando."
            puede={ctx.esAdmin}
          />
          <p className="mt-3 text-[13px] text-tenue">
            Llegan a los adultos del hogar con acceso{ctx.esAdmin ? "" : "; el resumen lo activa un administrador"}. WhatsApp y las notificaciones del
            celular quedan guardados como preferencia hasta que se conecten esos canales.
          </p>
        </Tarjeta>
      </aside>
    </div>
    {ctx.puedeEditar && (
      <Ventana titulo="Nuevo recordatorio" subtitulo="Una fecha de pago que no se te puede pasar." guia="form-recordatorio">
        <FormularioRecordatorio otros={otros} />
      </Ventana>
    )}
    </>
  );
}

/** Interruptor de una preferencia de correo del hogar (solo la cambia un administrador). */
function InterruptorCorreo({
  accion,
  activo,
  titulo,
  texto,
  puede,
}: {
  accion: (estado: Estado, datos: FormData) => Promise<Estado>;
  activo: boolean;
  titulo: string;
  texto: string;
  puede: boolean;
}) {
  return (
    <FormularioAccion accion={accion} className="mt-4 flex items-center justify-between gap-3 border-t border-divisor pt-4">
      <input type="hidden" name="activo" value={activo ? "0" : "1"} />
      <span className="text-sm">
        <b className="block">{titulo}</b>
        <span className="text-[13px] text-cuerpo">{texto}</span>
      </span>
      <button
        type="submit"
        role="switch"
        aria-checked={activo}
        aria-label={titulo}
        disabled={!puede}
        className={cx("zona-toque relative h-[28px] w-12 shrink-0 rounded-full border transition disabled:opacity-50", activo ? "border-monte bg-monte" : "border-control bg-pista")}
      >
        <span className={cx("absolute top-0.5 size-[22px] rounded-full bg-white shadow-sm transition-all", activo ? "left-[22px]" : "left-0.5 shadow-[0_0_0_1px_var(--color-control)]")} />
      </button>
    </FormularioAccion>
  );
}
