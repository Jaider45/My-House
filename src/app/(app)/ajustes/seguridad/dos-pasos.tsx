"use client";

import { useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "@/components/ui";
import { archivoCodigos, CANTIDAD_CODIGOS } from "@/lib/dos-pasos";
import { confirmarDosPasos, desactivarDosPasos, generarCodigosRespaldo, iniciarDosPasos, type Inscripcion } from "./acciones";

/**
 * `inicial`: factor verificado que la página ya consultó en el servidor (null = 2FA inactiva).
 * `codigosDisponibles`: códigos de respaldo sin usar (decisión 50).
 */
export function DosPasos({ inicial, codigosDisponibles, correo }: { inicial: string | null; codigosDisponibles: number; correo: string }) {
  const [activo, setActivo] = useState<string | null>(inicial);
  const [inscripcion, setInscripcion] = useState<Inscripcion>();
  const [codigos, setCodigos] = useState<string[]>();
  const [disponibles, setDisponibles] = useState(codigosDisponibles);
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "ok"; texto: string }>();
  const [pendiente, iniciar] = useTransition();

  const activar = () =>
    iniciar(async () => {
      const r = await iniciarDosPasos();
      if ("error" in r) return setMensaje({ tipo: "error", texto: r.error });
      setMensaje(undefined);
      setInscripcion(r.inscripcion);
    });

  const confirmar = (datos: FormData) =>
    iniciar(async () => {
      if (!inscripcion) return;
      const r = await confirmarDosPasos(inscripcion.factorId, String(datos.get("codigo") ?? ""));
      if (r.error) return setMensaje({ tipo: "error", texto: r.error });
      setActivo(inscripcion.factorId);
      setInscripcion(undefined);
      setMensaje({ tipo: "ok", texto: "Verificación en dos pasos activada. Se te pedirá el código al ingresar." });
      if (r.codigos?.length) {
        setCodigos(r.codigos);
        setDisponibles(r.codigos.length);
      }
    });

  const generar = () =>
    iniciar(async () => {
      if (disponibles > 0 && !window.confirm("Los códigos de respaldo que tienes dejarán de servir. ¿Generar nuevos?")) return;
      const r = await generarCodigosRespaldo();
      if (r.error || !r.codigos) return setMensaje({ tipo: "error", texto: r.error ?? "No pudimos generar los códigos." });
      setMensaje(undefined);
      setCodigos(r.codigos);
      setDisponibles(r.codigos.length);
    });

  const desactivar = () =>
    iniciar(async () => {
      if (!activo) return;
      const { error } = await desactivarDosPasos(activo);
      if (error) return setMensaje({ tipo: "error", texto: error });
      setActivo(null);
      setCodigos(undefined);
      setDisponibles(0);
      setMensaje({ tipo: "ok", texto: "Verificación en dos pasos desactivada." });
    });

  return (
    <div className="space-y-4">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {activo ? (
        <>
          <p className="text-sm">
            Estado: <strong className="text-ok-tinta">activa</strong>. Al ingresar se te pide el código de tu app
            autenticadora.
          </p>
          {codigos ? (
            <CodigosNuevos codigos={codigos} correo={correo} listo={() => setCodigos(undefined)} />
          ) : (
            <div className="space-y-2 rounded-xl border border-cuerpo/20 p-4">
              <p className="text-sm font-semibold text-tinta">Códigos de respaldo</p>
              <p className="text-sm text-cuerpo">
                {disponibles > 0
                  ? `Te quedan ${disponibles} de ${CANTIDAD_CODIGOS}. Sirven para entrar si pierdes tu app autenticadora.`
                  : "No tienes códigos de respaldo. Genéralos: sin ellos, si pierdes tu celular tendrás que esperar 24 horas para recuperar tu cuenta por correo."}
              </p>
              <Boton type="button" variante="secundario" onClick={generar} disabled={pendiente}>
                {disponibles > 0 ? "Generar nuevos" : "Generar códigos"}
              </Boton>
            </div>
          )}
          <Boton variante="peligro" onClick={desactivar} disabled={pendiente}>
            Desactivar
          </Boton>
        </>
      ) : inscripcion ? (
        <form action={confirmar} className="space-y-4">
          <p className="text-sm">
            1. Escanea el código con Google Authenticator, Microsoft Authenticator o similar.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URI SVG generado por Supabase */}
          <img src={inscripcion.qr} alt="Código QR para la app autenticadora" className="mx-auto size-48 rounded-lg bg-white p-2" />
          <p className="text-center text-xs break-all text-tenue">Clave manual: {inscripcion.secreto}</p>
          <p className="text-sm">2. Escribe el código de 6 dígitos que muestra la app.</p>
          <Campo etiqueta="Código" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
          <Boton type="submit" className="w-full" disabled={pendiente}>
            {pendiente ? "Verificando…" : "Confirmar"}
          </Boton>
        </form>
      ) : (
        <>
          <p className="text-sm">
            Estado: <strong>inactiva</strong>. Recomendada: protege tu información financiera aunque alguien conozca tu
            contraseña.
          </p>
          <Boton onClick={activar} disabled={pendiente} data-guia="activar-2fa">
            {pendiente ? "Preparando…" : "Activar"}
          </Boton>
        </>
      )}
    </div>
  );
}

/** Se muestran una sola vez: la base solo guarda su huella. */
function CodigosNuevos({ codigos, correo, listo }: { codigos: string[]; correo: string; listo: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const texto = () => archivoCodigos(codigos, correo, new Date().toLocaleDateString("es-CO", { dateStyle: "long", timeZone: "America/Bogota" }));

  const copiar = async () => {
    await navigator.clipboard.writeText(texto());
    setCopiado(true);
  };

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([texto()], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-house-codigos-respaldo.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 rounded-xl border border-alerta-tinta/40 bg-alerta-fondo p-4">
      <p className="text-sm font-semibold text-alerta-tinta">Guarda tus códigos de respaldo</p>
      <p className="text-sm text-cuerpo">
        Si pierdes tu celular, cada uno te deja entrar una vez. Guárdalos fuera del celular (en tu gestor de contraseñas o
        impresos): no los volverás a ver.
      </p>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg bg-elevada p-3 font-mono text-sm tracking-wider text-tinta">
        {codigos.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Boton type="button" variante="secundario" onClick={copiar}>
          {copiado ? "Copiados" : "Copiar"}
        </Boton>
        <Boton type="button" variante="secundario" onClick={descargar}>
          Descargar
        </Boton>
        <Boton type="button" onClick={listo}>
          Ya los guardé
        </Boton>
      </div>
    </div>
  );
}
