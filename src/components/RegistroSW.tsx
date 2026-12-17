"use client";

import { useEffect } from "react";

/**
 * Registra el service worker que permite abrir el sistema sin internet.
 *
 * En desarrollo no se registra: interferiría con la recarga en caliente y
 * dejaría versiones viejas guardadas mientras se programa.
 */
export default function RegistroSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const registrar = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Sin service worker el sistema sigue funcionando con los datos
        // locales; solo deja de abrir estando cerrado el navegador sin red.
      });
    };
    if (document.readyState === "complete") registrar();
    else window.addEventListener("load", registrar, { once: true });
  }, []);

  return null;
}
