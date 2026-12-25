import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /simulador-cdt (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.cdt;

export const metadata = metadatosHerramienta(h);

export default function LandingSimuladorCdt() {
  return <PaginaHerramienta h={h} />;
}
