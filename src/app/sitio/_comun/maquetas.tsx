import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "@/components/marca";
import { formatearCOP as cop } from "@/lib/dinero";

/**
 * Maquetas de pantallas de la app para las landings: dibujan lo que la app muestra con cifras de ejemplo (el lienzo
 * de diseño incrusta las pantallas reales; aquí son versiones livianas en HTML, sin datos de nadie).
 */

type Tono = "ok" | "alerta" | "error";
const CHIP: Record<Tono, string> = {
  ok: "bg-ok-fondo text-ok-tinta",
  alerta: "bg-alerta-fondo text-alerta-tinta",
  error: "bg-error-fondo text-error-tinta",
};
const BARRA: Record<Tono, string> = { ok: "bg-ok", alerta: "bg-alerta", error: "bg-error" };

export function Chip({ tono, children }: { tono: Tono; children: ReactNode }) {
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${CHIP[tono]}`}>{children}</span>;
}

function Barra({ pct, tono }: { pct: number; tono: Tono }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-pista">
      <div className={`h-full rounded-full ${BARRA[tono]}`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  );
}

function Fila({ icono, titulo, meta, valor, extra }: { icono: NombreIcono; titulo: string; meta: string; valor: string; extra?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="flex size-9 flex-none items-center justify-center rounded-lg bg-mosaico">
        <Icono nombre={icono} tamano={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{titulo}</p>
        <p className="truncate text-xs text-cuerpo">{meta}</p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="text-sm font-bold tabular-nums">{valor}</span>
        {extra}
      </div>
    </div>
  );
}

function Caja({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-borde bg-elevada p-4 ${className}`}>{children}</div>;
}

function Indicador({ titulo, valor, nota, tono, compacto }: { titulo: string; valor: string; nota: string; tono?: Tono; compacto?: boolean }) {
  return (
    <Caja className={compacto ? "p-3" : ""}>
      <p className="text-xs text-cuerpo">{titulo}</p>
      <p className={`mt-1 font-bold tabular-nums ${compacto ? "text-[15px]" : "text-xl"}`}>{valor}</p>
      <p className={`mt-1 text-xs ${tono ? `${CHIP[tono]} inline-block rounded-full px-2 py-0.5 font-semibold` : "text-cuerpo"}`}>{nota}</p>
    </Caja>
  );
}

const CATEGORIAS: { icono: NombreIcono; nombre: string; gastado: number; presupuesto: number; tono: Tono; estado: string }[] = [
  { icono: "arriendo", nombre: "Vivienda", gastado: 2_850_000, presupuesto: 2_850_000, tono: "ok", estado: "En rango" },
  { icono: "mercado", nombre: "Mercado", gastado: 1_116_000, presupuesto: 1_200_000, tono: "alerta", estado: "Atento" },
  { icono: "transporte", nombre: "Transporte", gastado: 412_000, presupuesto: 520_000, tono: "ok", estado: "En rango" },
  { icono: "entretenimiento", nombre: "Salidas", gastado: 468_000, presupuesto: 350_000, tono: "error", estado: "Excedido" },
  { icono: "educacion", nombre: "Educación", gastado: 980_000, presupuesto: 980_000, tono: "ok", estado: "En rango" },
];

/** Resumen del mes (Inicio): indicadores y categorías con semáforo. `compacto` = versión de celular. */
export function ResumenMes({ compacto }: { compacto?: boolean }) {
  const indicadores = (
    <div className={`grid gap-3 ${compacto ? "grid-cols-2" : "grid-cols-4"}`}>
      <Indicador compacto={compacto} titulo="Número mínimo" valor={cop(9_738_933)} nota="1,22 veces cubierto" tono="ok" />
      <Indicador compacto={compacto} titulo="Gasto pronosticado" valor={cop(8_910_000)} nota="Cierre del mes" />
      <Indicador compacto={compacto} titulo="Pagos pendientes" valor={cop(1_640_000)} nota="3 esta semana" tono="alerta" />
      <Indicador compacto={compacto} titulo="Ahorro proyectado" valor={cop(2_150_000)} nota="Ingresos − costo de vida" />
    </div>
  );
  return (
    <div className={`flex flex-col gap-4 text-tinta ${compacto ? "p-4" : "p-7"}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-cuerpo">Hogar Rodríguez Gómez</p>
          <p className={`font-bold ${compacto ? "text-xl" : "text-2xl"}`}>Resumen de noviembre</p>
        </div>
        {!compacto && <span className="rounded-xl bg-monte px-4 py-2 text-sm font-bold text-arena">+ Registrar</span>}
      </div>
      {indicadores}
      <div className={`grid gap-4 ${compacto ? "" : "grid-cols-[1.4fr_1fr]"}`}>
        <Caja>
          <p className="mb-1 text-sm font-bold">Dónde se va la plata</p>
          {CATEGORIAS.slice(0, compacto ? 4 : 5).map((c) => (
            <div key={c.nombre} className="py-2">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Icono nombre={c.icono} tamano={18} />
                  {c.nombre}
                </span>
                <span className="tabular-nums text-cuerpo">
                  {cop(c.gastado)}
                  {!compacto && <span className="text-cuerpo"> / {cop(c.presupuesto)}</span>}
                </span>
              </div>
              <Barra pct={(c.gastado / c.presupuesto) * 100} tono={c.tono} />
            </div>
          ))}
        </Caja>
        {!compacto && (
          <Caja>
            <p className="mb-1 text-sm font-bold">Esta semana vence</p>
            <Fila icono="servicios" titulo="Servicios públicos" meta="Vence el jueves" valor={cop(386_000)} extra={<Chip tono="alerta">Pendiente</Chip>} />
            <Fila icono="educacion" titulo="Jardín infantil" meta="Vence el viernes" valor={cop(980_000)} extra={<Chip tono="alerta">Pendiente</Chip>} />
            <Fila icono="cuentas" titulo="Visa · por pagar" meta="Extracto del 5" valor={cop(1_234_000)} extra={<Chip tono="ok">Programado</Chip>} />
          </Caja>
        )}
      </div>
    </div>
  );
}

export function PanelPresupuesto() {
  return (
    <div className="flex flex-col gap-3 p-5 text-tinta">
      {CATEGORIAS.map((c) => (
        <Caja key={c.nombre}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-bold">
              <Icono nombre={c.icono} tamano={20} />
              {c.nombre}
            </span>
            <Chip tono={c.tono}>{c.estado}</Chip>
          </div>
          <Barra pct={(c.gastado / c.presupuesto) * 100} tono={c.tono} />
          <p className="mt-2 text-xs text-cuerpo tabular-nums">
            {cop(c.gastado)} de {cop(c.presupuesto)} · promedio 3 meses {cop(Math.round(c.presupuesto * 0.94))}
          </p>
        </Caja>
      ))}
    </div>
  );
}

export function PanelPagosFijos() {
  return (
    <div className="p-5 text-tinta">
      <Caja>
        <Fila icono="arriendo" titulo="Arriendo" meta="Día 1 · Bancolombia" valor={cop(2_850_000)} extra={<Chip tono="ok">Pagado</Chip>} />
        <Fila icono="conectividad" titulo="Internet y celulares" meta="Día 8 · Visa" valor={cop(189_900)} extra={<Chip tono="ok">Pagado</Chip>} />
        <Fila icono="servicios" titulo="Servicios públicos" meta="Día 15 · Bancolombia" valor={cop(386_000)} extra={<Chip tono="error">Vencido</Chip>} />
        <Fila icono="educacion" titulo="Jardín infantil" meta="Día 20 · Nequi" valor={cop(980_000)} extra={<Chip tono="alerta">Pendiente</Chip>} />
        <Fila icono="cuentas" titulo="Pago Visa" meta="Día 25 · monto del extracto" valor={cop(1_234_000)} extra={<Chip tono="alerta">Pendiente</Chip>} />
        <Fila icono="salud" titulo="Medicina prepagada" meta="Día 28 · Débito automático" valor={cop(612_000)} extra={<Chip tono="alerta">Pendiente</Chip>} />
      </Caja>
    </div>
  );
}

function Meta({ icono, nombre, ahorrado, objetivo, tono, estado, nota }: { icono: NombreIcono; nombre: string; ahorrado: number; objetivo: number; tono: Tono; estado: string; nota: string }) {
  return (
    <Caja>
      <div className="mb-2 flex items-center gap-2">
        <Icono nombre={icono} tamano={20} />
        <span className="flex-1 text-sm font-bold">{nombre}</span>
        <Chip tono={tono}>{estado}</Chip>
      </div>
      <p className="text-lg font-bold tabular-nums">
        {cop(ahorrado)} <span className="text-sm font-normal text-cuerpo">de {cop(objetivo)}</span>
      </p>
      <div className="my-2">
        <Barra pct={(ahorrado / objetivo) * 100} tono={tono} />
      </div>
      <p className="text-xs text-cuerpo">{nota}</p>
    </Caja>
  );
}

export function PanelMetas() {
  return (
    <div className="flex flex-col gap-3 p-5 text-tinta">
      <Meta icono="ahorro" nombre="Fondo de emergencia" ahorrado={21_400_000} objetivo={29_216_799} tono="alerta" estado="Atrasada" nota="Sube el aporte $ 216.686 al mes para llegar a tiempo." />
      <Meta icono="educacion" nombre="Matrícula 2027" ahorrado={3_900_000} objetivo={6_500_000} tono="ok" estado="A tiempo" nota="Aporte de $ 650.000 al mes, llegas en abril." />
      <Meta icono="meta" nombre="Viaje de diciembre" ahorrado={1_250_000} objetivo={4_000_000} tono="ok" estado="A tiempo" nota="Aporte de $ 450.000 al mes." />
    </div>
  );
}

export function PanelDeudas() {
  return (
    <div className="flex flex-col gap-3 p-5 text-tinta">
      {[
        { n: "Crédito de vehículo", total: 48_000_000, pagado: 31_200_000, libre: "Quedas libre en marzo de 2028" },
        { n: "Tarjeta Visa (compras a cuotas)", total: 3_600_000, pagado: 1_800_000, libre: "6 cuotas por facturar" },
        { n: "Préstamo familiar", total: 5_000_000, pagado: 4_000_000, libre: "Faltan 2 abonos" },
      ].map((d) => (
        <Caja key={d.n}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-bold">{d.n}</span>
            <span className="text-sm font-bold tabular-nums">{cop(d.total - d.pagado)}</span>
          </div>
          <Barra pct={(d.pagado / d.total) * 100} tono="ok" />
          <p className="mt-2 text-xs text-cuerpo">
            Pagado {cop(d.pagado)} de {cop(d.total)} · {d.libre}
          </p>
        </Caja>
      ))}
    </div>
  );
}

/** Renta DIAN: semáforo de topes por persona. */
export function PanelRenta({ compacto }: { compacto?: boolean }) {
  const topes: { n: string; valor: number; tope: number }[] = [
    { n: "Ingresos brutos", valor: 64_100_000, tope: 73_323_600 },
    { n: "Consumos con tarjeta", valor: 31_000_000, tope: 73_323_600 },
    { n: "Compras y consumos", valor: 58_900_000, tope: 73_323_600 },
    { n: "Consignaciones", valor: 77_400_000, tope: 73_323_600 },
    { n: "Patrimonio bruto", valor: 140_000_000, tope: 235_683_000 },
  ];
  return (
    <div className={`flex flex-col gap-4 text-tinta ${compacto ? "p-4" : "p-6"}`}>
      <div>
        <p className="text-xs text-cuerpo">Año gravable 2026 · UVT $ 52.374</p>
        <p className="text-xl font-bold">Renta DIAN</p>
      </div>
      <Caja>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Icono nombre="familia" tamano={20} />
            Andrés
          </span>
          <Chip tono="error">Obligado</Chip>
        </div>
        {topes.map((t) => {
          const p = t.valor / t.tope;
          const tono: Tono = p >= 1 ? "error" : p >= 0.7 ? "alerta" : "ok";
          return (
            <div key={t.n} className="py-1.5">
              <div className="mb-1 flex justify-between gap-2 text-xs">
                <span className="font-semibold">{t.n}</span>
                <span className="text-cuerpo tabular-nums">{Math.floor(p * 100)} %</span>
              </div>
              <Barra pct={p * 100} tono={tono} />
            </div>
          );
        })}
      </Caja>
      <Caja>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold">
            <Icono nombre="familia" tamano={20} />
            Camila
          </span>
          <Chip tono="alerta">Cerca · 82 %</Chip>
        </div>
      </Caja>
      {!compacto && (
        <Caja className="bg-alerta-fondo">
          <p className="text-sm font-bold text-alerta-tinta">Qué hacer ahora</p>
          <p className="mt-1 text-xs text-alerta-tinta">Sube los certificados de ingresos y retenciones. Tu plazo según los dos últimos dígitos de la cédula: 19 de agosto.</p>
        </Caja>
      )}
    </div>
  );
}

/** Conversación de WhatsApp con el registro de un gasto. */
export function ChatWhatsApp({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col gap-2.5 rounded-[20px] bg-[#e9f3ee] p-[18px] text-[15px] leading-[21px] text-tinta ${className}`} aria-hidden="true">
      <div className="max-w-[85%] self-end rounded-[14px_14px_4px_14px] bg-[#d9fdd3] px-3 py-2.5">
        <div className="mb-1.5 flex h-[90px] items-center justify-center rounded-lg bg-white text-[13px] text-cuerpo">Foto · factura del supermercado</div>
        Mercado de la semana
        <div className="text-right text-[11px] text-cuerpo">7:42 a. m.</div>
      </div>
      <div className="max-w-[85%] self-start rounded-[14px_14px_14px_4px] bg-white px-3 py-2.5">
        <b>My House</b>
        <br />
        Registré <b>{cop(286_400)}</b> en <b>Mercado</b> desde la Visa. Te quedan <b>{cop(84_000)}</b> del presupuesto de mercado este mes.
        <div className="text-right text-[11px] text-cuerpo">7:42 a. m.</div>
      </div>
      <div className="max-w-[85%] self-end rounded-[14px_14px_4px_14px] bg-[#d9fdd3] px-3 py-2.5">
        almuerzo 32 mil
        <div className="text-right text-[11px] text-cuerpo">1:15 p. m.</div>
      </div>
      <div className="max-w-[85%] self-start rounded-[14px_14px_14px_4px] bg-white px-3 py-2.5">
        Listo: <b>{cop(32_000)}</b> en <b>Restaurantes</b>, hoy.
        <div className="text-right text-[11px] text-cuerpo">1:15 p. m.</div>
      </div>
    </div>
  );
}

/** Pantalla del asistente de comprobantes (lo que leyó de una factura). */
export function PanelComprobante({ compacto }: { compacto?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 text-tinta ${compacto ? "p-4" : "p-6"}`}>
      <p className="text-xl font-bold">Registrar</p>
      <div className="flex gap-1 rounded-xl bg-pista p-1 text-xs font-semibold">
        <span className="flex-1 rounded-lg py-1.5 text-center text-cuerpo">Escribirlo</span>
        <span className="flex-1 rounded-lg bg-elevada py-1.5 text-center">Foto o PDF</span>
        <span className="flex-1 rounded-lg py-1.5 text-center text-cuerpo">WhatsApp</span>
      </div>
      <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-control bg-elevada text-sm text-cuerpo">factura-supermercado.jpg</div>
      <Caja>
        <p className="mb-1 text-xs font-semibold text-ok-tinta">Leído por el asistente · confianza 94 %</p>
        <Fila icono="mercado" titulo="Supermercado" meta="Hoy · Mercado · Visa" valor={cop(286_400)} />
        <div className="mt-2 flex gap-2">
          <Chip tono="ok">Registrado</Chip>
          <Chip tono="alerta">Soporte guardado</Chip>
        </div>
      </Caja>
      <Caja>
        <Fila icono="documentos" titulo="Captura de Nequi" meta="Ayer · ¿A quién le pagaste?" valor={cop(120_000)} extra={<Chip tono="alerta">Por revisar</Chip>} />
      </Caja>
    </div>
  );
}
