// Plantillas de ahorro listas de la landing /plantillas-de-ahorro: public/plantillas/<nombre>.png (840×1188) y .pdf (A4).
// Uso: CHROME=/ruta/a/chrome node scripts/plantillas-ahorro.mjs  (necesita internet para la fuente Figtree)
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { LISTAS, nombreArchivo, svgPlantilla } from "../src/lib/plantilla-ahorro.ts";

const CHROME = process.env.CHROME;
if (!CHROME) throw new Error("Falta CHROME con la ruta al ejecutable de Chrome o Chromium");

const html = (svg) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=block" rel="stylesheet">
<style>@page{size:A4;margin:0} *{margin:0} html,body{width:840px;height:1188px} svg{display:block;width:100%;height:auto}
@media print{html,body{width:210mm;height:297mm}}</style></head><body>${svg}</body></html>`;

const tmp = mkdtempSync(join(tmpdir(), "plantillas-"));
mkdirSync("public/plantillas", { recursive: true });
const chrome = (args) => execFileSync(CHROME, ["--headless=new", "--no-sandbox", "--hide-scrollbars", "--virtual-time-budget=5000", ...args], { stdio: "ignore" });
for (const o of LISTAS) {
  const nombre = nombreArchivo(o.meta, o.meses);
  const archivo = join(tmp, `${nombre}.html`);
  writeFileSync(archivo, html(svgPlantilla(o)));
  const crudo = join(tmp, `${nombre}.png`);
  chrome(["--force-device-scale-factor=1", "--window-size=840,1188", `--screenshot=${crudo}`, `file://${archivo}`]);
  await sharp(crudo).resize(840, 1188).png({ compressionLevel: 9, palette: true }).toFile(`public/plantillas/${nombre}.png`);
  chrome(["--no-pdf-header-footer", `--print-to-pdf=public/plantillas/${nombre}.pdf`, `file://${archivo}`]);
}
console.log(`${LISTAS.length} plantillas en public/plantillas`);
