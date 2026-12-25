import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-interes-compuesto (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.compuesto;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraInteresCompuesto() {
  return <PaginaHerramienta h={h} />;
}
