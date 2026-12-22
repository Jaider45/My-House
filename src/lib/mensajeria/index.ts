/**
 * Mensajes que llegan por WhatsApp (decisión 56). Puro: entiende el texto y arma las respuestas; el servidor
 * (`/api/mensajes`) hace lo demás. Lo que no es un comando es un gasto o ingreso para el asistente
 * («almuerzo 32 mil nequi»).
 */

export type Comando =
  | { tipo: "vincular"; codigo: string }
  | { tipo: "ayuda" }
  | { tipo: "recordar"; hora: number }
  | { tipo: "baja" }
  | { tipo: "registro"; texto: string };

const sinTildes = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/**
 * Número de quien escribe, en formato +57…: acepta lo que mandan Evolution («573001234567@s.whatsapp.net») y Meta
 * («573001234567»). Un celular colombiano de 10 dígitos que empieza por 3 se completa con +57. null si no es válido.
 */
export function normalizarTelefono(crudo: string): string | null {
  // Grupos (@g.us), listas de difusión y estados no son una persona: nunca se registran.
  const dominio = crudo.split("@")[1];
  if (dominio && dominio !== "s.whatsapp.net" && dominio !== "c.us") return null;
  const digitos = crudo.split("@")[0].replace(/[^0-9]/g, "");
  const tel = digitos.length === 10 && digitos.startsWith("3") ? `+57${digitos}` : `+${digitos}`;
  return /^\+[1-9][0-9]{7,14}$/.test(tel) ? tel : null;
}

/** Hora del día (0–23) en «20», «8pm», «8 pm», «8:30 p.m.», «20:00». null si no se entiende. */
export function leerHora(texto: string): number | null {
  const m = sinTildes(texto).match(/^(\d{1,2})(?::\d{2})?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const sufijo = m[2]?.replace(/[\s.]/g, "");
  if (sufijo === "pm" && h < 12) h += 12;
  if (sufijo === "am" && h === 12) h = 0;
  return h >= 0 && h <= 23 ? h : null;
}

/** Qué pide el mensaje. */
export function interpretar(texto: string): Comando {
  const limpio = texto.trim();
  const t = sinTildes(limpio);
  const vincular = t.match(/^vincular\s+([a-z0-9]{6})$/);
  if (vincular) return { tipo: "vincular", codigo: vincular[1].toUpperCase() };
  if (/^(ayuda|hola|menu|\?)$/.test(t)) return { tipo: "ayuda" };
  if (/^(baja|no recordar|no me recuerdes|parar|stop)$/.test(t)) return { tipo: "baja" };
  const recordar = t.match(/^recuerdame\s+(?:a las\s+)?(.+)$|^recordar\s+(?:a las\s+)?(.+)$/);
  if (recordar) {
    const hora = leerHora(recordar[1] ?? recordar[2]);
    if (hora !== null) return { tipo: "recordar", hora };
  }
  return { tipo: "registro", texto: limpio.slice(0, 1000) };
}

/** «8:00 p. m.» para confirmar la hora elegida. */
export function formatearHora(h: number): string {
  const doce = h % 12 === 0 ? 12 : h % 12;
  return `${doce}:00 ${h < 12 ? "a. m." : "p. m."}`;
}

export const RESPUESTAS = {
  ayuda:
    "Escríbeme tus gastos como se los dirías a alguien, por ejemplo:\n• almuerzo 32 mil nequi\n• mercado 180.000 con la visa\n• me pagaron el salario 4.500.000\n\nTambién puedes mandarme la foto de la factura.\n\nOtros comandos:\n• recordar 8pm: te escribo cada noche si no has registrado nada\n• baja: no te vuelvo a recordar",
  noVinculado:
    "Aún no conozco este número. Abre My House → Registrar → «Por WhatsApp» y toca «Vincular mi WhatsApp»: te doy un código para mandarme aquí.",
  vinculado: (nombre: string) =>
    `¡Listo${nombre ? `, ${nombre}` : ""}! Ya puedes registrar desde aquí. Escribe «almuerzo 32 mil nequi» o mándame la foto de la factura.\n\n¿Quieres que te recuerde cada noche? Escribe «recordar 8pm».`,
  codigoInvalido: "Ese código no sirve o ya venció. Pide uno nuevo en My House → Registrar → «Por WhatsApp».",
  recordar: (h: number) => `Hecho: si a las ${formatearHora(h)} no has registrado nada ese día, te escribo. Para quitarlo, escribe «baja».`,
  baja: "Listo, no te vuelvo a recordar. Puedes seguir registrando por aquí cuando quieras.",
  soloLectura: "Tu rol en el hogar es de solo lectura: no puedo registrar desde este número.",
  sinIa: "El asistente no está configurado en tu hogar. Registra el gasto en la app con «Escribirlo».",
  error: "Tuve un problema registrando eso. Inténtalo otra vez en un momento o regístralo en la app.",
  recordatorio: (nombre: string) =>
    `Hola${nombre ? ` ${nombre.split(" ")[0]}` : ""} 👋 Hoy no has registrado gastos en My House. ¿Gastaste algo? Escríbemelo aquí, por ejemplo «almuerzo 25 mil nequi». Si no gastaste nada, ignora este mensaje.`,
} as const;
