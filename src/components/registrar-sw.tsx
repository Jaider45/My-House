"use client";

import { useEffect } from "react";
import { esHostSitio } from "@/lib/dominios";

/** Registra el service worker en producción (en desarrollo interfiere con la recarga en caliente). */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // La landing (dominio principal) no es la app: no se instala ni guarda nada.
    if (esHostSitio(location.host)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
