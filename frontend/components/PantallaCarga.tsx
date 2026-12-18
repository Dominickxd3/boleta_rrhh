"use client";

import { useState } from "react";
import { getUsuario } from "@/lib/api";

/** Evento que avisa al panel que la primera página ya cargó sus datos. */
export const EVENTO_PANEL_LISTO = "panel-listo";
/** Marca que deja el login para que el panel muestre esta pantalla al entrar. */
export const CLAVE_RECIEN_INGRESO = "recien_ingreso";

export function avisarPanelListo() {
  window.dispatchEvent(new Event(EVENTO_PANEL_LISTO));
}

/** "Ortiz Castillo, Dominick Salim" → "Dominick"; "Juan Pérez" → "Juan". */
function primerNombre(nombre?: string | null) {
  if (!nombre) return "";
  const parte = nombre.includes(",") ? nombre.split(",")[1] : nombre;
  const n = parte.trim().split(/\s+/)[0] ?? "";
  return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : "";
}

export default function PantallaCarga({
  saliendo = false,
}: {
  saliendo?: boolean;
}) {
  // Solo se muestra en el navegador (después de un clic o de montar el panel),
  // así que puede leer sessionStorage directamente.
  const [nombre] = useState(() => primerNombre(getUsuario()?.nombre));

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center bg-white transition-opacity duration-300 ${
        saliendo ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo_gp_icono.png"
        alt="Grupo Pecuario"
        className="carga-logo h-20 w-20 object-contain"
      />
      <p className="mt-5 text-lg font-bold text-gray-900">Boletas RRHH</p>
      <p className="mt-1.5 text-sm text-gray-500">
        {nombre ? `Hola, ${nombre}. ` : ""}Preparando tu espacio…
      </p>
      <div className="mt-5 h-1 w-56 overflow-hidden rounded-full bg-gray-100">
        <div className="carga-barra h-full w-2/5 rounded-full bg-gray-900" />
      </div>
    </div>
  );
}
