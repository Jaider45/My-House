import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-de-liquidacion (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.liquidacion;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraDeLiquidacion() {
  return <PaginaHerramienta h={h} />;
}
