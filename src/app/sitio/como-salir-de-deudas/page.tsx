import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /como-salir-de-deudas (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.deudas;

export const metadata = metadatosHerramienta(h);

export default function LandingComoSalirDeDeudas() {
  return <PaginaHerramienta h={h} />;
}
