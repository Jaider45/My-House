import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /gastos-hormiga (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.hormiga;

export const metadata = metadatosHerramienta(h);

export default function LandingGastosHormiga() {
  return <PaginaHerramienta h={h} />;
}
