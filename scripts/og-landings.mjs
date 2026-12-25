// Tarjetas para compartir de las landings (public/og/*.png, 1200×630) y el favicon.ico.
// Uso: CHROME=/ruta/a/chrome node scripts/og-landings.mjs  (necesita internet para la fuente Figtree)
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { TRAZOS } from "../src/components/marca-datos.ts";
import { TARJETAS_HERRAMIENTAS } from "../src/app/sitio/_comun/herramientas/tarjetas.ts";

const CHROME = process.env.CHROME;
if (!CHROME) throw new Error("Falta CHROME con la ruta al ejecutable de Chrome o Chromium");

const isotipo = (tam) => `<svg width="${tam}" height="${tam}" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="225" fill="#faf5ee"/>
  <g transform="translate(194.56 194.56) scale(2.48)"><path d="${TRAZOS.Q1}" fill="#143d33"/><path d="${TRAZOS.Q2}" fill="#e0643c"/></g></svg>`;

const TARJETAS = [
  { nombre: "inicio", antetitulo: "Control de gastos del hogar", titulo: "Sabe cuánto cuesta <em>sostener tu casa</em>, al peso.", pie: "Gratis · Sin conectar tu banco · Para toda la familia" },
  { nombre: "renta", antetitulo: "Declaración de renta 2027", titulo: "¿Debo declarar renta? <em>Calcula tus topes</em> en pesos.", pie: "Calculadora gratis · Año gravable 2026 · Persona por persona" },
  { nombre: "plantillas", antetitulo: "Plantillas de ahorro 2027", titulo: "Arma tu plantilla y <em>colorea cada casilla</em> que ahorras.", pie: "Gratis · Para imprimir o guardar en PDF · 1, 2, 5 y 10 millones" },
  { nombre: "whatsapp", antetitulo: "Registro de gastos", titulo: "Toma la foto. <em>Listo, quedó registrado.</em>", pie: "Escribe, sube la factura o mándala por WhatsApp" },
  ...TARJETAS_HERRAMIENTAS,
];
// Solo algunas: SOLO=nombre1,nombre2 node scripts/og-landings.mjs
const SOLO = process.env.SOLO?.split(",");

const html = (t) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@500;700&display=block" rel="stylesheet">
<style>
  *{margin:0;box-sizing:border-box} html,body{width:1200px;height:630px}
  body{font-family:Figtree,sans-serif;background:#143d33;color:#faf5ee;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
  .marca{display:flex;align-items:center;gap:18px;font-size:34px;font-weight:700}
  .ante{font-size:24px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#cfe0d9;margin-bottom:22px}
  h1{font-size:76px;line-height:1.04;font-weight:700;letter-spacing:-.02em;max-width:960px} em{font-style:normal;color:#e0643c}
  .pie{font-size:28px;font-weight:500;color:#cfe0d9} .dominio{position:absolute;right:80px;bottom:72px;font-size:28px;font-weight:700}
  .circulo{position:absolute;right:-140px;top:-160px;width:520px;height:520px;border-radius:50%;border:56px solid #1b4a3e}
</style></head><body><div class="circulo"></div>
<div class="marca">${isotipo(64)}My House</div>
<div><p class="ante">${t.antetitulo}</p><h1>${t.titulo}</h1></div>
<p class="pie">${t.pie}</p><span class="dominio">myhousecol.co</span></body></html>`;

const tmp = mkdtempSync(join(tmpdir(), "og-"));
mkdirSync("public/og", { recursive: true });
for (const t of TARJETAS.filter((x) => !SOLO || SOLO.includes(x.nombre))) {
  const archivo = join(tmp, `${t.nombre}.html`);
  writeFileSync(archivo, html(t));
  const crudo = join(tmp, `${t.nombre}.png`);
  execFileSync(CHROME, ["--headless=new", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=5000", `--screenshot=${crudo}`, `file://${archivo}`], { stdio: "ignore" });
  await sharp(crudo).resize(1200, 630).png({ compressionLevel: 9, palette: true }).toFile(`public/og/${t.nombre}.png`);
}

// favicon.ico con un PNG de 48 px adentro (lo aceptan todos los navegadores actuales y Google).
const png = await sharp("public/iconos/icono-512.png").resize(48, 48).png().toBuffer();
const cabecera = Buffer.alloc(22);
cabecera.writeUInt16LE(0, 0); cabecera.writeUInt16LE(1, 2); cabecera.writeUInt16LE(1, 4);
cabecera.writeUInt8(48, 6); cabecera.writeUInt8(48, 7); cabecera.writeUInt16LE(1, 10); cabecera.writeUInt16LE(32, 12);
cabecera.writeUInt32LE(png.length, 14); cabecera.writeUInt32LE(22, 18);
writeFileSync("src/app/favicon.ico", Buffer.concat([cabecera, png]));
console.log("Tarjetas en public/og y src/app/favicon.ico");
