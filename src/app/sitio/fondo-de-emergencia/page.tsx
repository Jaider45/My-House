import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /fondo-de-emergencia (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.fondo;

export const metadata = metadatosHerramienta(h);

export default function LandingFondoDeEmergencia() {
  return <PaginaHerramienta h={h} />;
}
