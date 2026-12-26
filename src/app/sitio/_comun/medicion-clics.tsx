"use client";

import { useEffect } from "react";
import { evento } from "./medicion";

/**
 * Mide los clics del sitio público que llevan a la app: crear cuenta (`clic_registro`) y entrar (`clic_ingreso`), con la
 * página y el texto del botón; y las descargas de plantillas (`descargar_plantilla`). Un solo oyente para todas las landings, sin tocar cada enlace.
 */
export function MedicionClics() {
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        return;
      }
      const datos = { pagina: window.location.pathname, texto: (a.textContent ?? "").trim().slice(0, 60) };
      if (a.hasAttribute("download")) evento("descargar_plantilla", { ...datos, archivo: url.pathname.split("/").pop() ?? "" });
      else if (url.pathname.startsWith("/registro")) evento("clic_registro", datos);
      else if (url.pathname.startsWith("/ingresar")) evento("clic_ingreso", datos);
    };
    document.addEventListener("click", clic, { capture: true });
    return () => document.removeEventListener("click", clic, { capture: true });
  }, []);
  return null;
}
