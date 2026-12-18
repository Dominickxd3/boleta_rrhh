"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { clearToken, clearUsuario, getToken } from "@/lib/api";
import PantallaCarga, { CLAVE_RECIEN_INGRESO, EVENTO_PANEL_LISTO } from "@/components/PantallaCarga";
import { AppSidebar } from "@/components/app-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const INACTIVIDAD_MS = 5 * 60 * 1000;
const AVISO_ANTES_MS = 60 * 1000;

const TITULOS: Record<string, string> = {
  "/panel": "Inicio",
  "/panel/trabajadores": "Trabajadores",
  "/panel/boletas": "Boletas de pago",
  "/panel/gratificacion": "Gratificación",
  "/panel/auditoria": "Auditoría de firmas",
  "/panel/configuracion": "Configuración",
};

export default function PanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [avisoInactividad, setAvisoInactividad] = useState(false);
  const [segundosRestantes, setSegundosRestantes] = useState(60);
  const [montado, setMontado] = useState(false);
  const resetRef = useRef<() => void>(() => {});
  // Pantalla de carga al entrar desde el login: se queda hasta que la primera
  // página avisa que cargó sus datos (máximo 12 s) y luego se desvanece.
  const [carga, setCarga] = useState<"no" | "visible" | "saliendo">("no");

  useEffect(() => {
    if (sessionStorage.getItem(CLAVE_RECIEN_INGRESO) !== "1") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lee sessionStorage, solo existe en el cliente
    setCarga("visible");
    const inicio = Date.now();
    let fin: ReturnType<typeof setTimeout>;
    const ocultar = () => {
      // La marca se borra recién aquí: en desarrollo React monta dos veces y el
      // segundo montaje debe volver a encontrarla.
      sessionStorage.removeItem(CLAVE_RECIEN_INGRESO);
      window.removeEventListener(EVENTO_PANEL_LISTO, ocultar);
      clearTimeout(tope);
      fin = setTimeout(() => {
        setCarga("saliendo");
        fin = setTimeout(() => setCarga("no"), 300);
      }, Math.max(0, 700 - (Date.now() - inicio)));
    };
    const tope = setTimeout(ocultar, 12000);
    window.addEventListener(EVENTO_PANEL_LISTO, ocultar);
    return () => {
      window.removeEventListener(EVENTO_PANEL_LISTO, ocultar);
      clearTimeout(tope);
      clearTimeout(fin);
    };
  }, []);

  // El panel depende de sessionStorage y de la fecha del navegador (filtros de
  // periodo, etiquetas "(En curso)/(Futuro)"). Ese HTML se prerenderizaba en el
  // build y, al cambiar el mes, no coincidía con el cliente (React #418).
  // Renderizar el contenido recién después de montar evita el desajuste de
  // hidratación y sirve datos correctos desde el primer render del cliente.
  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    const pagina = TITULOS[pathname] || "Panel";
    const aplicar = () => {
      document.title = `${pagina} · Boletas RRHH`;
    };
    aplicar();
    // Next.js reaplica los metadatos después del render; reafirmamos en ticks posteriores
    const id1 = setTimeout(aplicar, 100);
    const id2 = setTimeout(aplicar, 500);
    return () => {
      clearTimeout(id1);
      clearTimeout(id2);
    };
  }, [pathname]);

  useEffect(() => {
    if (!getToken()) {
      clearToken();
      clearUsuario();
      router.replace("/login");
    }
  }, [router]);

  // Sesión por inactividad (5 minutos): avisa 60s antes y permite continuar.
  useEffect(() => {
    if (!getToken()) return;

    let avisoTimer: ReturnType<typeof setTimeout>;
    let cierreTimer: ReturnType<typeof setTimeout>;
    let contador: ReturnType<typeof setInterval>;

    const forzarCierre = () => {
      clearToken();
      clearUsuario();
      setAvisoInactividad(false);
      router.replace("/login");
    };

    const reset = () => {
      clearTimeout(avisoTimer);
      clearTimeout(cierreTimer);
      clearInterval(contador);
      setAvisoInactividad(false);
      avisoTimer = setTimeout(() => {
        setAvisoInactividad(true);
        const fin = Date.now() + AVISO_ANTES_MS;
        setSegundosRestantes(60);
        contador = setInterval(() => {
          const restante = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
          setSegundosRestantes(restante);
          if (restante <= 0) {
            clearInterval(contador);
            forzarCierre();
          }
        }, 1000);
        cierreTimer = setTimeout(forzarCierre, AVISO_ANTES_MS);
      }, INACTIVIDAD_MS - AVISO_ANTES_MS);
    };

    resetRef.current = reset;
    const eventos = [
      "pointerdown",
      "pointermove",
      "keydown",
      "touchstart",
      "scroll",
      "wheel",
    ];
    eventos.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();

    return () => {
      clearTimeout(avisoTimer);
      clearTimeout(cierreTimer);
      clearInterval(contador);
      eventos.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [router]);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-slate-50">
        {/* Solo en móvil: es la única forma de abrir el menú. En escritorio se usa el logo del sidebar. */}
        <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b bg-background px-4 md:hidden">
          <SidebarTrigger />
          <div className="h-5 w-px bg-border" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo_gp_icono.png" alt="" className="size-7 object-contain" />
          <span className="truncate text-sm font-semibold text-foreground">
            {TITULOS[pathname] || "Panel"}
          </span>
        </header>
        <div className="min-w-0 flex-1">
          <div className="w-full px-3 py-4 sm:px-4 sm:py-6 lg:px-8">
            {montado ? (
              <div key={pathname} className="anim-pagina">
                {children}
              </div>
            ) : (
              <div className="space-y-4" aria-hidden>
                <Skeleton className="h-9 w-56" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-64 w-full" />
              </div>
            )}
          </div>
        </div>
      </SidebarInset>

      {carga !== "no" && <PantallaCarga saliendo={carga === "saliendo"} />}

      {avisoInactividad && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
              <Clock className="h-6 w-6 text-amber-600" />
            </div>
            <h2 className="mb-2 text-lg font-bold text-amber-700">
              Tu sesión está por expirar
            </h2>
            <p className="mb-4 text-gray-600">
              Por inactividad, tu sesión se cerrará en{" "}
              <b>{segundosRestantes}</b> {segundosRestantes === 1 ? "segundo" : "segundos"}.
            </p>
            <button
              onClick={resetRef.current}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              Continuar sesión
            </button>
          </div>
        </div>
      )}
    </SidebarProvider>
  );
}
