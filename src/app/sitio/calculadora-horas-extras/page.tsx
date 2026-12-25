import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-horas-extras (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.horas;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraHorasExtras() {
  return <PaginaHerramienta h={h} />;
}
