import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-de-indemnizacion (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.indemnizacion;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraDeIndemnizacion() {
  return <PaginaHerramienta h={h} />;
}
