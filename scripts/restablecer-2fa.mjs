// Quita la verificación en dos pasos de una cuenta que perdió su app autenticadora. Último recurso (decisión 50):
// las personas se recuperan solas en /mfa (códigos de respaldo o por correo con 24 h de espera) y Soporte puede
// hacerlo desde Consola → Usuarios. Este script es para el equipo de My House, que no puede recuperarse solo, cuando no
// hay otro superadmin que lo haga.
//
// Uso:  node scripts/restablecer-2fa.mjs correo@dominio.com
//       (en la nube: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/restablecer-2fa.mjs ...)
//
// Confirma antes con la persona por otro medio que de verdad es ella. Queda en la auditoría como «Sistema (script)».
// Al entrar de nuevo le pedirá solo la contraseña; en /consola, activar otra vez la verificación.
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";

const archivo = existsSync(".env.local")
  ? Object.fromEntries(
      readFileSync(".env.local", "utf8")
        .split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
    )
  : {};
const URL = process.env.SUPABASE_URL ?? archivo.NEXT_PUBLIC_SUPABASE_URL;
const LLAVE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? archivo.SUPABASE_SERVICE_ROLE_KEY;

const correo = process.argv[2]?.trim().toLowerCase();
if (!correo) {
  console.error("Uso: node scripts/restablecer-2fa.mjs correo@dominio.com");
  process.exit(1);
}
if (!URL || !LLAVE) {
  console.error("Faltan la URL de Supabase y la llave service_role (.env.local o variables de entorno).");
  process.exit(1);
}

const admin = createClient(URL, LLAVE, { auth: { persistSession: false } });

let usuario = null;
for (let page = 1; !usuario; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  usuario = data.users.find((u) => u.email?.toLowerCase() === correo) ?? null;
  if (data.users.length < 1000) break;
}
if (!usuario) {
  console.error(`No hay una cuenta con ${correo}.`);
  process.exit(1);
}

const { data: lista, error: eLista } = await admin.auth.admin.mfa.listFactors({ userId: usuario.id });
if (eLista) throw eLista;
for (const f of lista.factors) {
  const { error } = await admin.auth.admin.mfa.deleteFactor({ userId: usuario.id, id: f.id });
  if (error) throw error;
}

// Códigos de respaldo y recuperaciones en curso (si la base ya tiene la migración recuperar_2fa).
const codigos = await admin.from("codigos_respaldo").delete().eq("user_id", usuario.id);
if (!codigos.error) {
  await admin.from("recuperaciones_2fa").update({ estado: "aplicada", actualizado: new Date().toISOString() }).eq("user_id", usuario.id).in("estado", ["codigo", "esperando"]);
}

const { error: eAudit } = await admin.from("auditoria").insert({
  quien: null,
  quien_nombre: "Sistema (script)",
  accion: "restablecio_2fa",
  objeto_tipo: "usuario",
  objeto_id: usuario.id,
  objeto_nombre: correo,
});
if (eAudit) console.warn(`Aviso: no quedó en la auditoría (${eAudit.message}).`);

console.log(`Listo: ${correo} ya no tiene verificación en dos pasos (${lista.factors.length} autenticador(es) quitado(s)).`);
console.log("Que entre con su contraseña y la active de nuevo en Configuración → Seguridad (o en /consola).");
