"use server";

import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteServicio, hayServicio } from "@/lib/supabase/servicio";
import { mensajeError } from "@/lib/acciones";
import { enviarCorreo, sitio } from "@/lib/correo/enviar";
import {
  correo2faQuitada,
  correoCodigoRecuperar2fa,
  correoRecuperacion2faCancelada,
  correoRecuperacion2faEnCurso,
} from "@/lib/correo/correos";
import { formatearMomento } from "@/lib/correo/dispositivo";
import { MINUTOS_CODIGO_CORREO, pareceCodigoRespaldo } from "@/lib/dos-pasos";
import { nombreDe } from "@/lib/usuario";

type Resultado = { error?: string };
type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/**
 * Verifica el código de la app autenticadora y sube la sesión a AAL2 (las cookies nuevas las escribe el cliente
 * de servidor). Va en el servidor, no con supabase-js en el navegador: así /mfa no descarga ~260 KB de JS.
 * Ver docs/MEJORAS.md («Rendimiento React»). No redirige: navega el cliente (decisión 29 de CLAUDE.md).
 * Si había una recuperación por correo en curso, no la pidió esta persona (tiene su autenticador): se cancela y se
 * le avisa (decisión 50).
 */
export async function verificarMfa(codigo: string): Promise<Resultado> {
  const code = codigo.replace(/\D/g, "");
  if (code.length !== 6) return { error: "Escribe los 6 dígitos del código." };
  const supabase = await crearClienteServidor();
  const { data: factores, error: e } = await supabase.auth.mfa.listFactors();
  if (e) return { error: mensajeError(e) };
  const factor = factores.totp.find((f) => f.status === "verified");
  if (!factor) return { error: "No hay un autenticador configurado." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: mensajeError(error) };
  const { data: cancelada } = await supabase.rpc("cancelar_mi_recuperacion_2fa");
  if (cancelada) {
    const persona = await quienEs(supabase);
    if (persona) {
      await enviarCorreo({
        para: persona.email,
        etiqueta: "dos-pasos",
        contenido: correoRecuperacion2faCancelada({ nombre: persona.nombre, urlRecuperar: `${sitio()}/recuperar?email=${encodeURIComponent(persona.email)}` }),
      });
    }
  }
  return {};
}

async function quienEs(supabase: Cliente) {
  const { data } = await supabase.auth.getUser();
  return data.user?.email ? { id: data.user.id, email: data.user.email, nombre: nombreDe(data.user.user_metadata) || "" } : null;
}

/** Tras quitar la 2FA: token nuevo sin `mfa_activa` (el proxy ya no manda a /mfa) y correo de aviso. */
async function despuesDeQuitar(supabase: Cliente, como: "codigo" | "correo") {
  await supabase.auth.refreshSession();
  const persona = await quienEs(supabase);
  if (!persona) return;
  await enviarCorreo({
    para: persona.email,
    etiqueta: "dos-pasos",
    contenido: correo2faQuitada({
      nombre: persona.nombre,
      como,
      urlSeguridad: `${sitio()}/ajustes/seguridad`,
      urlRecuperar: `${sitio()}/recuperar?email=${encodeURIComponent(persona.email)}`,
    }),
  });
}

/** «Usar un código de respaldo»: con la contraseña ya puesta (AAL1), quita la 2FA al instante. */
export async function usarCodigoRespaldo(codigo: string): Promise<Resultado> {
  if (!pareceCodigoRespaldo(codigo)) return { error: "El código de respaldo tiene 10 letras y números, como ABCDE-23456." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("usar_codigo_respaldo", { p_codigo: codigo });
  if (error) return { error: mensajeError(error) };
  if (!data) return { error: "Ese código no es válido o ya se usó." };
  await despuesDeQuitar(supabase, "codigo");
  return {};
}

const SIN_SERVICIO = "La recuperación por correo no está disponible en este momento. Escríbenos a soporte para recuperar tu cuenta.";

/** «Recuperar por correo», paso 1: envía el código de 6 dígitos. La base lo genera solo para el servidor. */
export async function pedirCodigoCorreo(): Promise<Resultado & { correo?: string }> {
  if (!hayServicio()) return { error: SIN_SERVICIO };
  const supabase = await crearClienteServidor();
  const persona = await quienEs(supabase);
  if (!persona) return { error: "Tu sesión venció. Vuelve a ingresar." };
  const { data: codigo, error } = await crearClienteServicio().rpc("recuperacion_2fa_solicitar", { p_user: persona.id });
  if (error || !codigo) return { error: mensajeError(error) };
  const envio = await enviarCorreo({
    para: persona.email,
    etiqueta: "dos-pasos",
    contenido: correoCodigoRecuperar2fa({ nombre: persona.nombre, codigo, minutos: MINUTOS_CODIGO_CORREO }),
  });
  if (!envio.enviado) return { error: "No pudimos enviarte el correo. Inténtalo más tarde o escríbenos a soporte." };
  return { correo: persona.email.replace(/^(.).*?(@.*)$/, "$1•••$2") };
}

/** Paso 2: código del correo + contraseña. Si cuadran, la 2FA se podrá quitar en 24 h (llega un correo para cancelar). */
export async function confirmarCodigoCorreo(codigo: string, clave: string): Promise<Resultado & { listo?: string }> {
  if (!hayServicio()) return { error: SIN_SERVICIO };
  if (codigo.replace(/\D/g, "").length !== 6) return { error: "Escribe los 6 dígitos que te enviamos." };
  const supabase = await crearClienteServidor();
  const persona = await quienEs(supabase);
  if (!persona) return { error: "Tu sesión venció. Vuelve a ingresar." };
  const { data, error } = await crearClienteServicio().rpc("recuperacion_2fa_confirmar", { p_user: persona.id, p_codigo: codigo, p_clave: clave });
  if (error) return { error: mensajeError(error) };
  const r = data as { ok: boolean; error?: string; token?: string; listo_desde?: string };
  if (!r.ok || !r.token || !r.listo_desde) return { error: r.error ?? "No pudimos confirmar la recuperación." };
  const listo = formatearMomento(new Date(r.listo_desde));
  await enviarCorreo({
    para: persona.email,
    etiqueta: "dos-pasos",
    contenido: correoRecuperacion2faEnCurso({ nombre: persona.nombre, listo, urlCancelar: `${sitio()}/recuperar/cancelar-2fa?t=${r.token}` }),
  });
  return { listo };
}

/** Paso 3: pasadas las 24 h, quita la 2FA y cierra las demás sesiones. */
export async function aplicarRecuperacion(): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("aplicar_recuperacion_2fa");
  if (error) return { error: mensajeError(error) };
  if (!data) return { error: "Todavía no han pasado las 24 horas, o la recuperación se canceló." };
  await despuesDeQuitar(supabase, "correo");
  return {};
}
