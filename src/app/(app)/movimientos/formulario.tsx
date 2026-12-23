"use client";

import { useActionState, useState } from "react";
import { AreaTexto, Campo, Casilla, Selector } from "@/components/ui";
import { BotonEnviar } from "@/components/ui/boton-enviar";
import { CampoMonto } from "@/components/ui/campo-monto";
import { MensajeEstado } from "@/components/ui/estado";
import { opcionesCategoria } from "@/lib/categorias";
import type { Catalogos } from "@/lib/catalogos";
import { guardarMovimiento } from "./acciones";
import { esCategoriaDeudas } from "@/lib/deudas";
import { CampoDeuda, type OpcionDeuda } from "@/components/ui/campo-deuda";

export type MovimientoEditable = {
  id: string;
  tipo: "ingreso" | "gasto" | "transferencia";
  fecha: string;
  monto: number;
  account_id: string;
  cuenta_destino_id: string | null;
  category_id: string | null;
  member_id: string | null;
  tax_tag_id: string | null;
  debt_id?: string | null;
  comercio: string | null;
  nota: string | null;
  ambito: "personal" | "negocio";
  cuotas?: number;
};

const TIPOS = [
  { valor: "gasto", texto: "Gasto" },
  { valor: "ingreso", texto: "Ingreso" },
  { valor: "transferencia", texto: "Transferencia" },
] as const;

export function SelectorTipo({ tipo, onCambio, incluirTransferencia = true }: { tipo: string; onCambio: (t: MovimientoEditable["tipo"]) => void; incluirTransferencia?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Tipo" className="inline-flex gap-1 self-start rounded-[10px] bg-mosaico p-1">
      {TIPOS.filter((t) => incluirTransferencia || t.valor !== "transferencia").map((t) => (
        <button
          key={t.valor}
          type="button"
          role="radio"
          aria-checked={tipo === t.valor}
          onClick={() => onCambio(t.valor)}
          className={`h-9 rounded-lg px-3.5 text-sm font-semibold ${
            tipo === t.valor ? "bg-elevada text-tinta shadow-[0_0_0_1px_var(--color-borde)]" : "text-cuerpo"
          }`}
        >
          {t.texto}
        </button>
      ))}
    </div>
  );
}

export function FormularioMovimiento({ catalogos, movimiento, hoy, miembroId }: { catalogos: Catalogos; movimiento?: MovimientoEditable; hoy: string; miembroId: string }) {
  const [estado, accion] = useActionState(guardarMovimiento, null);
  const [tipo, setTipo] = useState<MovimientoEditable["tipo"]>(movimiento?.tipo ?? "gasto");
  const cats = tipo === "transferencia" ? [] : opcionesCategoria(catalogos.categorias, tipo);
  const [categoria, setCategoria] = useState(movimiento?.category_id ?? "");
  const [deuda, setDeuda] = useState(movimiento?.debt_id ?? "");
  const [cuenta, setCuenta] = useState(movimiento?.account_id ?? catalogos.cuentas[0]?.id ?? "");
  const enTarjeta = tipo === "gasto" && catalogos.cuentas.find((c) => c.id === cuenta)?.tipo === "tarjeta";
  const [monto, setMonto] = useState(movimiento?.monto ?? 0);
  const [montoInicial, setMontoInicial] = useState(movimiento?.monto ?? 0);
  const [versionMonto, setVersionMonto] = useState(0);
  const deudas: OpcionDeuda[] = catalogos.deudas ?? [];
  const conDeuda = tipo === "gasto" && esCategoriaDeudas(catalogos.categorias, categoria) && deudas.length > 0;
  const elegirDeuda = (d: OpcionDeuda | null) => {
    setDeuda(d?.id ?? "");
    if (d?.cuota && (!monto || deudas.some((x) => x.cuota === monto))) {
      setMonto(d.cuota);
      setMontoInicial(d.cuota);
      setVersionMonto((n) => n + 1);
    }
  };

  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={movimiento?.id ?? ""} />
      <input type="hidden" name="tipo" value={tipo} />
      <SelectorTipo
        tipo={tipo}
        onCambio={(t) => {
          setTipo(t);
          setCategoria("");
        }}
      />
      <CampoMonto key={versionMonto} etiqueta="Monto" name="monto" valorInicial={montoInicial} onCambio={setMonto} grande autoFocus={!movimiento && !versionMonto} />
      <Campo etiqueta="Fecha" name="fecha" type="date" defaultValue={movimiento?.fecha ?? hoy} required />

      <Selector etiqueta={tipo === "transferencia" ? "Desde la cuenta" : "Cuenta"} name="account_id" value={cuenta} onChange={(e) => setCuenta(e.target.value)} required>
        {catalogos.cuentas.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </Selector>

      {tipo === "transferencia" ? (
        <Selector etiqueta="Hacia la cuenta" name="cuenta_destino_id" defaultValue={movimiento?.cuenta_destino_id ?? ""} required>
          <option value="">Elige…</option>
          {catalogos.cuentas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </Selector>
      ) : (
        <Selector key={tipo} etiqueta="Categoría" name="category_id" value={categoria} onChange={(e) => setCategoria(e.target.value)} required>
          <option value="">Elige…</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.etiqueta}
            </option>
          ))}
        </Selector>
      )}

      {enTarjeta ? (
        <div className="flex flex-col gap-1">
          <Selector etiqueta="Cuotas" name="cuotas" defaultValue={String(movimiento?.cuotas ?? 1)}>
            {Array.from({ length: 48 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Una sola (sin diferir)" : `${n} cuotas`}
              </option>
            ))}
          </Selector>
          <p className="text-xs text-tenue">El gasto cuenta completo hoy; cada extracto de la tarjeta cobra una cuota.</p>
        </div>
      ) : (
        <input type="hidden" name="cuotas" value="1" />
      )}

      {conDeuda ? <CampoDeuda deudas={deudas} valor={deuda} onCambio={elegirDeuda} /> : <input type="hidden" name="debt_id" value={tipo === "gasto" ? deuda : ""} />}

      <Campo
        etiqueta={tipo === "ingreso" ? "Pagador (opcional)" : "Comercio o descripción (opcional)"}
        name="comercio"
        defaultValue={movimiento?.comercio ?? ""}
        maxLength={200}
      />

      {movimiento?.comercio && !movimiento.category_id && tipo !== "transferencia" && (
        <Casilla etiqueta={`Aplicar la categoría a los demás «${movimiento.comercio}» sin categoría`} name="aplicar_similares" defaultChecked />
      )}

      <details className="rounded-xl bg-mosaico p-3" open={Boolean(movimiento?.tax_tag_id || movimiento?.nota || movimiento?.ambito === "negocio")}>
        <summary className="cursor-pointer text-sm font-semibold">Más detalles</summary>
        <div className="mt-3 space-y-3">
          <Selector etiqueta="Persona (a quién se atribuye)" name="member_id" defaultValue={movimiento ? (movimiento.member_id ?? "") : miembroId}>
            <option value="">Del hogar (titular de la cuenta)</option>
            {catalogos.miembros.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
                {m.es_dependiente ? " (dependiente)" : ""}
              </option>
            ))}
          </Selector>
          <Selector etiqueta="Etiqueta DIAN" name="tax_tag_id" defaultValue={movimiento?.tax_tag_id ?? ""}>
            <option value="">Ninguna</option>
            {catalogos.etiquetas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Selector>
          {tipo !== "transferencia" && (
            <Selector etiqueta="Ámbito" name="ambito" defaultValue={movimiento?.ambito ?? "personal"}>
              <option value="personal">Personal / del hogar</option>
              <option value="negocio">Negocio (trabajo independiente)</option>
            </Selector>
          )}
          <AreaTexto etiqueta="Nota" name="nota" defaultValue={movimiento?.nota ?? ""} maxLength={1000} />
        </div>
      </details>

      <MensajeEstado estado={estado} />
      <BotonEnviar className="w-full">{movimiento ? "Guardar cambios" : "Guardar"}</BotonEnviar>
    </form>
  );
}
