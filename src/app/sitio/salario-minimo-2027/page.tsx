import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /salario-minimo-2027 (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.minimo;

export const metadata = metadatosHerramienta(h);

export default function LandingSalarioMinimo() {
  return <PaginaHerramienta h={h} />;
}
