import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /simulador-credito-de-vivienda (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.vivienda;

export const metadata = metadatosHerramienta(h);

export default function LandingSimuladorCreditoDeVivienda() {
  return <PaginaHerramienta h={h} />;
}
