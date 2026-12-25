import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /seguridad-social-independientes (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.independiente;

export const metadata = metadatosHerramienta(h);

export default function LandingSeguridadSocialIndependientes() {
  return <PaginaHerramienta h={h} />;
}
