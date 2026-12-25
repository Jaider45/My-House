import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-de-vacaciones (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.vacaciones;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraDeVacaciones() {
  return <PaginaHerramienta h={h} />;
}
