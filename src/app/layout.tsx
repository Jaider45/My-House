import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";
import { RegistrarServiceWorker } from "@/components/registrar-sw";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "My House", template: "%s · My House" },
  description: "Finanzas del hogar: gastos, costo de vida y renta en orden.",
  applicationName: "My House",
  // «default»: el iPhone pinta la barra de estado con letras oscuras y no la monta encima de la app. Con
  // «black-translucent» el título quedaba debajo de la hora, en blanco sobre fondo claro.
  appleWebApp: { capable: true, title: "My House", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  // App privada: que ninguna pantalla (acceso, invitaciones) aparezca en buscadores. Ver también robots.ts.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // El color de la página: la barra de estado se funde con la app, como en una app nativa.
  themeColor: "#f2efea",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${figtree.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
