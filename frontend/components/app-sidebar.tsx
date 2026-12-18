"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronsUpDown,
  ClipboardList,
  FileText,
  FolderOpen,
  Gift,
  Home,
  LogOut,
  RefreshCcw,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  clearToken,
  clearUsuario,
  getUsuario,
  apiFetch,
  type Usuario,
} from "@/lib/api";
import Swal from "sweetalert2";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";

type Item = { title: string; url: string; icon: LucideIcon };

const DOCUMENTOS: Item[] = [
  { title: "Boletas de pago", url: "/panel/boletas", icon: FileText },
  { title: "Gratificación", url: "/panel/gratificacion", icon: Gift },
];

const ROLES: Record<string, string> = {
  admin: "Administrador",
  rrhh: "Recursos Humanos",
};

// Ítem activo en negro, como el resto de la identidad del panel.
const ESTILO_ITEM =
  "h-9 gap-3 rounded-lg text-[14px] [&_svg]:size-[18px] data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2.5! group-data-[collapsible=icon]:[&_svg]:size-5";

function etiquetaRol(rol: string): string {
  if (ROLES[rol]) return ROLES[rol];
  if (!rol) return "Usuario";
  return rol.charAt(0).toUpperCase() + rol.slice(1);
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/[\s,]+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "U") + (partes[1]?.[0] ?? "")).toUpperCase();
}

function Avatar({ usuario }: { usuario: { nombre: string; avatarUrl?: string } }) {
  if (usuario.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={usuario.avatarUrl}
        alt={usuario.nombre}
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
      {iniciales(usuario.nombre || "Usuario")}
    </div>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const isMobile = useIsMobile();
  const { toggleSidebar, state } = useSidebar();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [docsAbierto, setDocsAbierto] = useState(true);

  useEffect(() => {
    setUsuario(getUsuario());
  }, []);

  const esActivo = (url: string) =>
    pathname === url || (url !== "/panel" && pathname.startsWith(url));

  const salir = async () => {
    const conf = await Swal.fire({
      icon: "question",
      title: "Cerrar sesión",
      text: "¿Seguro que deseas cerrar sesión?",
      showCancelButton: true,
      confirmButtonText: "Sí, salir",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
    });
    if (!conf.isConfirmed) return;
    apiFetch("/auth/logout", { method: "POST" }).catch(() => undefined);
    clearToken();
    clearUsuario();
    router.replace("/login");
  };

  const cambiarCuenta = async () => {
    const conf = await Swal.fire({
      icon: "question",
      title: "Cambiar cuenta",
      text: "¿Deseas cambiar de cuenta? Se cerrará la sesión actual.",
      showCancelButton: true,
      confirmButtonText: "Sí, cambiar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#2563eb",
    });
    if (!conf.isConfirmed) return;
    clearToken();
    clearUsuario();
    router.replace("/login");
  };

  const enlace = (item: Item, sub = false) => (
    <SidebarMenuItem key={item.url}>
      <SidebarMenuButton
        render={<Link href={item.url} />}
        isActive={esActivo(item.url)}
        tooltip={item.title}
        className={`${ESTILO_ITEM} ${
          sub
            ? "pl-9 group-data-[collapsible=icon]:bg-sidebar-accent group-data-[collapsible=icon]:data-active:bg-sidebar-primary"
            : ""
        }`}
      >
        <item.icon />
        <span>{item.title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );

  const nombre = usuario?.nombre || "Usuario";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="pt-4">
        <SidebarMenu className="group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              onClick={toggleSidebar}
              aria-label={state === "expanded" ? "Contraer menú" : "Expandir menú"}
              tooltip="Expandir menú"
              className="h-12 cursor-pointer gap-3 hover:bg-transparent active:bg-transparent group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-0!"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo_gp_icono.png"
                alt="Grupo Pecuario"
                className="size-10 shrink-0 object-contain"
              />
              <div className="flex min-w-0 flex-col leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[15px] font-bold text-sidebar-foreground">
                  Boletas RRHH
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  Grupo Pecuario
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator className="hidden group-data-[collapsible=icon]:block" />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Espacio de trabajo
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1 group-data-[collapsible=icon]:items-center">
              {enlace({ title: "Inicio", url: "/panel", icon: Home })}
              {enlace({ title: "Trabajadores", url: "/panel/trabajadores", icon: Users })}

              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setDocsAbierto((v) => !v)}
                  aria-expanded={docsAbierto}
                  tooltip="Documentos"
                  className={`${ESTILO_ITEM} font-medium`}
                >
                  <FolderOpen />
                  <span>Documentos</span>
                  <ChevronDown
                    className={`ml-auto size-4! transition-transform group-data-[collapsible=icon]:hidden ${
                      docsAbierto ? "" : "-rotate-90"
                    }`}
                  />
                </SidebarMenuButton>
              </SidebarMenuItem>
              {docsAbierto && DOCUMENTOS.map((d) => enlace(d, true))}

              {enlace({ title: "Configuración", url: "/panel/configuracion", icon: Settings })}
              {usuario?.rol === "admin" &&
                enlace({ title: "Auditoría de firmas", url: "/panel/auditoria", icon: ClipboardList })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu className="group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="h-14 gap-3 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-0.5!"
                  />
                }
              >
                <Avatar usuario={{ nombre, avatarUrl: usuario?.avatarUrl }} />
                <div className="flex min-w-0 flex-col gap-0.5 text-left leading-tight group-data-[collapsible=icon]:hidden">
                  <span className="truncate text-sm font-semibold">{nombre}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {etiquetaRol(usuario?.rol || "")}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                side={isMobile ? "top" : "right"}
                sideOffset={4}
                className="w-56 max-w-[calc(100vw-2rem)]"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex flex-col gap-1">
                    <span className="text-sm font-semibold">{nombre}</span>
                    <span className="text-xs text-muted-foreground">
                      @{usuario?.username || "usuario"} ·{" "}
                      {etiquetaRol(usuario?.rol || "")}
                    </span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={cambiarCuenta}>
                  <RefreshCcw />
                  Cambiar cuenta
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={salir}>
                  <LogOut />
                  Salir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
