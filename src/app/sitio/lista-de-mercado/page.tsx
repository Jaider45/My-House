import { HERRAMIENTAS } from "../_comun/herramientas/contenidos";
import { metadatosHerramienta, PaginaHerramienta } from "../_comun/herramientas/pagina";

/** Herramienta /lista-de-mercado (contenido en `_comun/herramientas/contenidos`). */
const h = HERRAMIENTAS.mercado;

export const metadata = metadatosHerramienta(h);

export default function LandingListaDeMercado() {
  return <PaginaHerramienta h={h} />;
}
