import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /calculadora-salario-neto (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.neto;

export const metadata = metadatosHerramienta(h);

export default function LandingCalculadoraSalarioNeto() {
  return <PaginaHerramienta h={h} />;
}
