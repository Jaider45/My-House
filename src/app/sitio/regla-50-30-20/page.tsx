import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /regla-50-30-20 (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.presupuesto;

export const metadata = metadatosHerramienta(h);

export default function LandingRegla() {
  return <PaginaHerramienta h={h} />;
}
