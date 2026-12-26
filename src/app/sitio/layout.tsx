import Script from "next/script";
import type { ReactNode } from "react";
import { dominiosSeparados } from "@/lib/dominios";
import { MedicionClics } from "./_comun/medicion-clics";

/**
 * Google Analytics 4 solo en el sitio público (myhousecol.co). La app no se mide: es privada y tiene datos financieros.
 * Solo carga con dominios separados (producción), para que las pruebas locales no ensucien las cifras.
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-JDKB8MSD1J";

export default function LayoutSitio({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <MedicionClics />
      {dominiosSeparados() ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}',{allow_google_signals:false,allow_ad_personalization_signals:false});`}
          </Script>
        </>
      ) : null}
    </>
  );
}
