import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-de-cesantias (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.cesantias;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraDeCesantias() {
  return <PaginaHerramienta h={h} />;
}
