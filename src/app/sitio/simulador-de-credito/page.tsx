import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /simulador-de-credito (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.credito;

export const metadata = metadatosHerramienta(h);

export default function LandingSimuladorDeCredito() {
  return <PaginaHerramienta h={h} />;
}
