import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-4x1000 (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.gmf;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraX() {
  return <PaginaHerramienta h={h} />;
}
