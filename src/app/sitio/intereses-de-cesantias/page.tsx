import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /intereses-de-cesantias (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.intereses;

export const metadata = metadatosHerramienta(h);

export default function LandingInteresesDeCesantias() {
  return <PaginaHerramienta h={h} />;
}
