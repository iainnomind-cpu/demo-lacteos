import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import RegistroSW from "@/components/RegistroSW";
import { ProveedorDatos } from "@/lib/store";

// Una sola familia para todo el sistema: grotesca utilitaria, con cifras
// tabulares para que las columnas de kilos y pesos alineen.
const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  title: "Itzania Lácteos | Sistema de control",
  description:
    "Control de acopio de leche, producción por cuajada, inventario, rutas, punto de venta y balance semanal. Funciona sin internet.",
  manifest: "/manifest.webmanifest",
  applicationName: "Itzania",
  appleWebApp: { capable: true, title: "Itzania", statusBarStyle: "default" },
  icons: { icon: "/icono.svg", apple: "/icono.svg" },
};

export const viewport: Viewport = {
  themeColor: "#141a18",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable}>
      <body>
        <ProveedorDatos>
          <RegistroSW />
          <div className="flex min-h-screen flex-col lg:flex-row">
            <Nav />
            <main className="min-w-0 flex-1">{children}</main>
          </div>
        </ProveedorDatos>
      </body>
    </html>
  );
}
