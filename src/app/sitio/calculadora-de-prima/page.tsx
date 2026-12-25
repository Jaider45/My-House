import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-de-prima (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.prima;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraDePrima() {
  return <PaginaHerramienta h={h} />;
}
