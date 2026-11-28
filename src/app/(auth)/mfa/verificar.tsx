"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Aviso, Boton, Campo } from "@/components/ui";
import { CampoContrasena } from "@/components/ui/campo-contrasena";
import { destinoSeguro } from "@/lib/rutas";
import { HORAS_ESPERA, pareceCodigoRespaldo } from "@/lib/dos-pasos";
import { cerrarSesion } from "../acciones";
import { aplicarRecuperacion, confirmarCodigoCorreo, pedirCodigoCorreo, usarCodigoRespaldo, verificarMfa } from "./acciones";

/** Recuperación por correo en curso (la página la lee en el servidor). */
export type Recuperacion = { estado: "codigo" } | { estado: "esperando"; listo: string; listoYa: boolean };

type Modo = "codigo" | "perdido" | "respaldo" | "correo" | "esperando";

/**
 * /mfa: el código de la app autenticadora y, si se perdió, «¿Perdiste tu autenticador?» (decisión 50): un código de
 * respaldo la quita al instante; por correo (código + contraseña) se quita a las 24 h.
 */
export function VerificarMfa({ recuperacion, tieneClave }: { recuperacion: Recuperacion | null; tieneClave: boolean }) {
  const router = useRouter();
  const siguiente = destinoSeguro(useSearchParams().get("siguiente"));
  const [modo, setModo] = useState<Modo>(recuperacion?.estado === "codigo" ? "correo" : "codigo");
  const [error, setError] = useState<string>();
  const [pendiente, iniciar] = useTransition();

  /** Ya sin 2FA: a Seguridad, para activarla de nuevo con el celular nuevo. */
  const recuperada = () => {
    router.replace("/ajustes/seguridad?recuperada=1");
    router.refresh();
  };

  const accion = (fn: () => Promise<{ error?: string }>, despues: () => void) => {
    setError(undefined);
    iniciar(async () => {
      const r = await fn();
      if (r.error) return setError(r.error);
      despues();
    });
  };

  const cambiar = (m: Modo) => {
    setError(undefined);
    setModo(m);
  };

  return (
    <div className="space-y-4">
      {recuperacion?.estado === "esperando" && modo === "codigo" && (
        <EnCurso recuperacion={recuperacion} pendiente={pendiente} aplicar={() => accion(aplicarRecuperacion, recuperada)} />
      )}

      {modo === "codigo" && (
        <CodigoAutenticador
          pendiente={pendiente}
          verificar={(code) => accion(() => verificarMfa(code), () => {
            router.replace(siguiente);
            router.refresh();
          })}
        />
      )}

      {modo === "perdido" && (
        <div className="space-y-3">
          <p className="text-sm text-cuerpo">Elige cómo quieres recuperar tu cuenta:</p>
          <Opcion titulo="Tengo un código de respaldo" detalle="Los 10 códigos que guardaste al activar la verificación. Entras de una vez." onClick={() => cambiar("respaldo")} />
          <Opcion
            titulo="Recuperar por correo"
            detalle={`Te enviamos un código. Por seguridad, la verificación se quita ${HORAS_ESPERA} horas después y te avisamos para que puedas cancelar si no fuiste tú.`}
            onClick={() => cambiar("correo")}
          />
        </div>
      )}

      {modo === "respaldo" && <CodigoRespaldo pendiente={pendiente} usar={(c) => accion(() => usarCodigoRespaldo(c), recuperada)} />}

      {modo === "correo" && (
        <PorCorreo
          yaEnviado={recuperacion?.estado === "codigo"}
          tieneClave={tieneClave}
          pendiente={pendiente}
          iniciar={iniciar}
          alTerminar={() => cambiar("esperando")}
        />
      )}

      {modo === "esperando" && (
        <Aviso tipo="ok">
          Listo. En {HORAS_ESPERA} horas podrás entrar sin el código: vuelve a esta pantalla y toca «Quitar la verificación».
          Te enviamos un correo con la fecha y un enlace para cancelar si no fuiste tú.
        </Aviso>
      )}

      {error && <Aviso>{error}</Aviso>}

      {modo === "codigo" ? (
        <button type="button" onClick={() => cambiar("perdido")} className="w-full text-center text-sm font-semibold text-monte underline-offset-4 hover:underline">
          ¿Perdiste tu autenticador?
        </button>
      ) : (
        <Boton type="button" variante="fantasma" className="w-full" onClick={() => cambiar("codigo")}>
          Volver al código de la app
        </Boton>
      )}

      <form action={cerrarSesion}>
        <Boton type="submit" variante="secundario" className="w-full">
          Cerrar sesión
        </Boton>
      </form>
    </div>
  );
}

function CodigoAutenticador({ pendiente, verificar }: { pendiente: boolean; verificar: (codigo: string) => void }) {
  const [codigo, setCodigo] = useState("");
  const formulario = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formulario}
      action={(datos) => {
        verificar(String(datos.get("codigo") ?? ""));
        setCodigo("");
      }}
      className="space-y-4"
    >
      <p className="text-sm text-tenue">Escribe el código de 6 dígitos de tu app autenticadora.</p>
      <Campo
        etiqueta="Código"
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        required
        autoFocus
        value={codigo}
        // Acepta "123 456" pegado; con los 6 dígitos se envía solo.
        onChange={(e) => {
          const limpio = e.target.value.replace(/\D/g, "").slice(0, 6);
          setCodigo(limpio);
          if (limpio.length === 6 && !pendiente) queueMicrotask(() => formulario.current?.requestSubmit());
        }}
        className="[&_input]:text-center [&_input]:text-[22px] [&_input]:font-semibold [&_input]:tracking-[0.4em]"
      />
      <Boton type="submit" className="h-11 w-full" disabled={pendiente || codigo.length < 6}>
        {pendiente ? "Verificando…" : "Verificar"}
      </Boton>
    </form>
  );
}

function EnCurso({ recuperacion, pendiente, aplicar }: { recuperacion: { listo: string; listoYa: boolean }; pendiente: boolean; aplicar: () => void }) {
  if (!recuperacion.listoYa) {
    return (
      <Aviso tipo="info">
        Tienes una recuperación en curso: podrás entrar sin el código desde el {recuperacion.listo}. Si entras con tu app
        autenticadora, se cancela.
      </Aviso>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-ok-tinta/30 bg-ok-fondo p-4">
      <p className="text-sm text-ok-tinta">Ya pasaron las {HORAS_ESPERA} horas de tu recuperación por correo.</p>
      <Boton type="button" className="w-full" disabled={pendiente} onClick={aplicar}>
        {pendiente ? "Quitando…" : "Quitar la verificación y entrar"}
      </Boton>
    </div>
  );
}

function Opcion({ titulo, detalle, onClick }: { titulo: string; detalle: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full rounded-xl border border-cuerpo/20 bg-elevada p-4 text-left hover:bg-mosaico">
      <span className="block text-sm font-semibold text-tinta">{titulo}</span>
      <span className="mt-1 block text-xs text-tenue">{detalle}</span>
    </button>
  );
}

function CodigoRespaldo({ pendiente, usar }: { pendiente: boolean; usar: (codigo: string) => void }) {
  const [codigo, setCodigo] = useState("");
  return (
    <form action={() => usar(codigo)} className="space-y-4">
      <p className="text-sm text-tenue">
        Escribe uno de tus códigos de respaldo. Quitaremos la verificación en dos pasos, cerraremos tu sesión en los demás
        dispositivos y te llevaremos a activarla de nuevo.
      </p>
      <Campo
        etiqueta="Código de respaldo"
        name="respaldo"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="ABCDE-23456"
        required
        autoFocus
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.toUpperCase().slice(0, 13))}
        className="[&_input]:text-center [&_input]:font-semibold [&_input]:tracking-[0.2em]"
      />
      <Boton type="submit" className="h-11 w-full" disabled={pendiente || !pareceCodigoRespaldo(codigo)}>
        {pendiente ? "Comprobando…" : "Usar código"}
      </Boton>
    </form>
  );
}

function PorCorreo({
  yaEnviado,
  tieneClave,
  pendiente,
  iniciar,
  alTerminar,
}: {
  yaEnviado: boolean;
  tieneClave: boolean;
  pendiente: boolean;
  iniciar: (fn: () => Promise<void>) => void;
  alTerminar: () => void;
}) {
  const [enviado, setEnviado] = useState<string | null>(yaEnviado ? "tu correo" : null);
  const [error, setError] = useState<string>();
  const [codigo, setCodigo] = useState("");

  const pedir = () =>
    iniciar(async () => {
      setError(undefined);
      const r = await pedirCodigoCorreo();
      if (r.error) return setError(r.error);
      setEnviado(r.correo ?? "tu correo");
    });

  const confirmar = (datos: FormData) =>
    iniciar(async () => {
      setError(undefined);
      const r = await confirmarCodigoCorreo(codigo, String(datos.get("clave") ?? ""));
      if (r.error) return setError(r.error);
      alTerminar();
    });

  if (!enviado) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-tenue">
          Te enviaremos un código de 6 dígitos a tu correo.{tieneClave ? " Lo escribes junto con tu contraseña." : ""}
        </p>
        {error && <Aviso>{error}</Aviso>}
        <Boton type="button" className="h-11 w-full" disabled={pendiente} onClick={pedir}>
          {pendiente ? "Enviando…" : "Enviarme el código"}
        </Boton>
      </div>
    );
  }

  return (
    <form action={confirmar} className="space-y-4">
      <p className="text-sm text-tenue">
        Te enviamos un código a <b>{enviado}</b>. Vence en 30 minutos.
      </p>
      <Campo
        etiqueta="Código del correo"
        name="codigo-correo"
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        autoFocus
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="[&_input]:text-center [&_input]:text-[22px] [&_input]:font-semibold [&_input]:tracking-[0.4em]"
      />
      {tieneClave && <CampoContrasena etiqueta="Tu contraseña" name="clave" autoComplete="current-password" required />}
      {error && <Aviso>{error}</Aviso>}
      <Boton type="submit" className="h-11 w-full" disabled={pendiente || codigo.length < 6}>
        {pendiente ? "Confirmando…" : "Confirmar"}
      </Boton>
      <button type="button" onClick={pedir} disabled={pendiente} className="w-full text-center text-xs text-tenue underline-offset-4 hover:underline">
        Enviarme otro código
      </button>
    </form>
  );
}
