"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  BadgeCheck,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Link2,
  Lock,
  Mail,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import Swal from "sweetalert2";
import { apiFetch, API_URL, getToken } from "@/lib/api";
import AreaSelect from "@/components/AreaSelect";
import DetalleContenido from "@/components/BoletaContenido";
import {
  Boleta,
  CorreoEstado,
  EnviarMasivoResultado,
  GenerarResultado,
  Periodo,
  PorAreaResultado,
} from "@/lib/types";
import { nombreMes } from "@/lib/format";
import {
  esPeriodoCerrado,
  esPeriodoEnCurso,
  getPeriodoPersistido,
  guardarPeriodoPersistido,
} from "@/lib/periodo";

const estadoSmtpInfo = (estado?: EnviarMasivoResultado["smtpEstado"]) => {
  switch (estado) {
    case "ok":
      return {
        texto: "Servidor de correo operativo",
        color: "#16a34a",
        fondo: "#ecfdf5",
        borde: "#a7f3d0",
      };
    case "auth":
      return {
        texto:
          "La cuenta de correo rechazó el acceso. Revisa la cuenta Gmail (posible aviso de seguridad) o el permiso de aplicaciones.",
        color: "#b91c1c",
        fondo: "#fef2f2",
        borde: "#fecaca",
      };
    case "cuota":
      return {
        texto: "Se alcanzó el límite de envíos del día permitido por el proveedor.",
        color: "#b45309",
        fondo: "#fffbeb",
        borde: "#fde68a",
      };
    case "rechazado":
      return {
        texto:
          "El proveedor de correo rechazó el mensaje de forma permanente. Revisa tu cuenta Gmail (posible bloqueo por actividad sospechosa).",
        color: "#b91c1c",
        fondo: "#fef2f2",
        borde: "#fecaca",
      };
    case "bloqueado":
      return {
        texto:
          "El proveedor de correo rechazó algunos envíos de forma temporal (se reintentaron). Espera un momento y vuelve a intentar.",
        color: "#b45309",
        fondo: "#fffbeb",
        borde: "#fde68a",
      };
    case "indisponible":
      return {
        texto: "El servidor de correo no está disponible en este momento",
        color: "#b45309",
        fondo: "#fffbeb",
        borde: "#fde68a",
      };
    default:
      return {
        texto: "El envío de correo no está configurado (avisa al administrador)",
        color: "#6b7280",
        fondo: "#f3f4f6",
        borde: "#e5e7eb",
      };
  }
};

const resumenEnvioHtml = (res: EnviarMasivoResultado): string => {
  const pct = res.limiteDiario
    ? Math.min(100, Math.round(((res.usadosHoy ?? 0) / res.limiteDiario) * 100))
    : 0;
  const colorBarra = pct >= 90 ? "#dc2626" : pct >= 70 ? "#d97706" : "#16a34a";
  const smtp = estadoSmtpInfo(res.smtpEstado);

  let html = `<div style="text-align:left;font-size:13px;line-height:1.55">`;

  // Tarjetas de resultado
  html += `<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
    <div style="flex:1;min-width:88px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:8px 10px;text-align:center">
      <div style="font-size:20px;font-weight:700;color:#059669">${res.enviados}</div>
      <div style="color:#047857;font-size:11px">Enviados</div>
    </div>
    <div style="flex:1;min-width:88px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px 10px;text-align:center">
      <div style="font-size:20px;font-weight:700;color:#dc2626">${res.errores}</div>
      <div style="color:#b91c1c;font-size:11px">Con error</div>
    </div>
    <div style="flex:1;min-width:88px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:8px 10px;text-align:center">
      <div style="font-size:20px;font-weight:700;color:#d97706">${res.sinEmail}</div>
      <div style="color:#b45309;font-size:11px">Sin correo</div>
    </div>
    <div style="flex:1;min-width:88px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:8px 10px;text-align:center">
      <div style="font-size:20px;font-weight:700;color:#2563eb">${res.yaEnviados}</div>
      <div style="color:#1d4ed8;font-size:11px">Ya enviados</div>
    </div>
  </div>`;

  // Duración
  if (res.duracionSeg !== undefined) {
    const m = Math.floor(res.duracionSeg / 60);
    const s = res.duracionSeg % 60;
    html += `<p style="margin:0 0 8px;color:#374151">⏱️ <b>Duración:</b> ${m > 0 ? `${m} min ` : ""}${s} s</p>`;
  }

  // Tope alcanzado
  if (res.topeAlcanzado) {
    html += `<p style="margin:0 0 8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:8px;padding:8px 10px"><b>⚠️ Límite de envíos de hoy alcanzado.</b> El lote se detuvo para no superar el máximo del día.</p>`;
  }

  // Errores detalle
  if (res.erroresDetalle && res.erroresDetalle.length > 0) {
    const lista = res.erroresDetalle
      .slice(0, 8)
      .map((d) => `• ${d.nombre} <span style="color:#9ca3af">(${d.periodo})</span> — <span style="color:#dc2626">${d.motivo}</span>`)
      .join("<br/>");
    const resto =
      res.erroresDetalle.length > 8
        ? `<br/><span style="color:#6b7280">…y ${res.erroresDetalle.length - 8} más</span>`
        : "";
    html += `<div style="margin:8px 0;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;background:#fff7f7"><b style="color:#b91c1c">No enviados (${res.erroresDetalle.length}):</b><br/>${lista}${resto}</div>`;
  }

  // Saltadas por periodo no cerrado
  if (res.bloqueadasDetalle && res.bloqueadasDetalle.length > 0) {
    const lista = res.bloqueadasDetalle
      .slice(0, 8)
      .map((d) => `• ${d.nombre} <span style="color:#9ca3af">(${d.periodo})</span>`)
      .join("<br/>");
    const resto =
      res.bloqueadasDetalle.length > 8
        ? `<br/><span style="color:#6b7280">…y ${res.bloqueadasDetalle.length - 8} más</span>`
        : "";
    html += `<div style="margin:8px 0;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;background:#f8fafc"><b style="color:#334155">Saltadas por periodo no cerrado (${res.bloqueadasDetalle.length}):</b><br/>${lista}${resto}</div>`;
  }

  // Sin correo detalle
  if (res.sinEmailDetalle && res.sinEmailDetalle.length > 0) {
    const lista = res.sinEmailDetalle
      .map((d) => `• ${d.nombre} <span style="color:#9ca3af">(${d.area})</span>`)
      .join("<br/>");
    html += `<div style="margin:8px 0;border:1px solid #fde68a;border-radius:8px;padding:8px 10px;background:#fffbeb"><b style="color:#b45309">Sin correo asignado (${res.sinEmailDetalle.length}):</b><br/>${lista}</div>`;
  }

  // Estado SMTP
  html += `<div style="margin:8px 0;border:1px solid ${smtp.borde};border-radius:8px;padding:8px 10px;background:${smtp.fondo};color:${smtp.color}">📧 <b>Estado del correo:</b> ${smtp.texto}`;
  if (res.ultimoError) {
    html += `<br/><span style="font-size:11px;opacity:.85">Detalle: ${res.ultimoError}</span>`;
  }
  html += `</div>`;

  // Envíos del día
  if (res.limiteDiario !== undefined && res.usadosHoy !== undefined) {
    html += `<div style="margin:8px 0;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px;background:#f9fafb">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#374151;margin-bottom:4px">
        <span><b>Enviados hoy:</b> ${res.usadosHoy} de ${res.limiteDiario}</span>
        <span style="color:#059669"><b>${res.restantesHoy} disponibles hoy</b></span>
      </div>
      <div style="background:#e5e7eb;border-radius:9999px;height:8px;overflow:hidden">
        <div style="background:${colorBarra};height:8px;width:${pct}%"></div>
      </div>
    </div>`;
  }

  html += `</div>`;
  return html;
};

// Clasifica la boleta para etiqueta/detalle de estado
/** Gratificación: julio = 1.er semestre, diciembre = 2.º semestre. */
function nombreSemestre(mes: number): string {
  return mes <= 7 ? "Enero – Julio" : "Julio – Diciembre";
}

function estadoBoleta(b: Boleta): {
  etiqueta: string;
  style: string;
  vencido: boolean;
} {
  if (b.estado === "FIRMADA") {
    return { etiqueta: b.firmaPrueba ? "Firmada (prueba)" : "Firmada", style: "bg-green-100 text-green-700", vencido: false };
  }
  if (!b.emailEnviado) {
    return { etiqueta: "Pendiente", style: "bg-amber-100 text-amber-700", vencido: false };
  }
  if (b.firmaExpira && new Date(b.firmaExpira).getTime() < Date.now()) {
    return {
      etiqueta: "Enlace vencido",
      style: "bg-red-100 text-red-700",
      vencido: true,
    };
  }
  return { etiqueta: "Enviado sin firmar", style: "bg-blue-100 text-blue-700", vencido: false };
}

export default function BoletasPage() {
  const esGratificacion = usePathname() === '/panel/gratificacion';
  const tipo = esGratificacion ? 'GRATIFICACION' : 'MENSUAL';
  // Una sola lectura de sessionStorage al montar. El layout del panel solo
  // renderiza en el cliente, así que no hay desajuste de hidratación.
  const [periodoSeleccion] = useState(() => getPeriodoPersistido(tipo));
  const [anio, setAnio] = useState(periodoSeleccion.anio);
  const [mes, setMes] = useState(periodoSeleccion.mes);

  // Boletas y Gratificación comparten este componente: si cambia la ruta,
  // se carga el periodo guardado de la otra vista durante el render.
  const [tipoCargado, setTipoCargado] = useState(tipo);
  if (tipoCargado !== tipo) {
    const p = getPeriodoPersistido(tipo);
    setTipoCargado(tipo);
    setAnio(p.anio);
    setMes(p.mes);
  }

  const cambiarAnio = (nuevoAnio: string) => {
    setAnio(nuevoAnio);
    guardarPeriodoPersistido(nuevoAnio, mes, tipo);
    setPorArea({ total: 0, areas: [] });
    setSeleccionadas(new Set());
  };

  const cambiarMes = (nuevoMes: string) => {
    setMes(nuevoMes);
    guardarPeriodoPersistido(anio, nuevoMes, tipo);
    setPorArea({ total: 0, areas: [] });
    setSeleccionadas(new Set());
  };
  const [porArea, setPorArea] = useState<PorAreaResultado>({
    total: 0,
    areas: [],
  });
  const [busqueda, setBusqueda] = useState("");
  const [areaFiltro, setAreaFiltro] = useState("");
  const [tab, setTab] = useState<"todos" | "pendientes" | "sinCorreo" | "firmadas">(
    "todos",
  );
  const [pagina, setPagina] = useState(1);
  const POR_PAGINA = 10;

  const [vista, setVista] = useState<Boleta | null>(null);
  const [generando, setGenerando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // Boletas cuyo correo se está enviando ahora (spinner en su fila).
  const [enviandoIds, setEnviandoIds] = useState<Set<number>>(() => new Set());
  const [progresoEnvio, setProgresoEnvio] = useState<{ hechos: number; total: number } | null>(null);
  const cambiarEnviando = (ids: number[], activo: boolean) =>
    setEnviandoIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (activo) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  /** Marca en la tabla, sin recargarla, las boletas cuyo correo ya salió. */
  const marcarEnviadas = (ids: number[]) => {
    const set = new Set(ids);
    const ahora = new Date().toISOString();
    setPorArea((prev) => ({
      ...prev,
      areas: prev.areas.map((a) => ({
        ...a,
        boletas: a.boletas.map((b) => (set.has(b.id) ? { ...b, emailEnviado: true, fechaEmail: ahora } : b)),
      })),
    }));
  };
  const [seleccionadas, setSeleccionadas] = useState<Set<number>>(new Set());
  const [correoEstado, setCorreoEstado] = useState<CorreoEstado | null>(null);

  const cargarCorreoEstado = useCallback(() => {
    apiFetch<CorreoEstado>("/boletas/correo-estado")
      .then(setCorreoEstado)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    cargarCorreoEstado();
  }, [cargarCorreoEstado]);

  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  // Hasta que llega el catálogo del ERP no se conocen las fechas reales del periodo.
  const [periodosListos, setPeriodosListos] = useState(false);

  // Periodo (año-mes-tipo) al que corresponde lo que hay en porArea.
  const [claveCargada, setClaveCargada] = useState("");
  const solicitudPorArea = useRef(0);
  const cargarPorArea = useCallback(async () => {
    const solicitud = ++solicitudPorArea.current;
    try {
      const data = await apiFetch<PorAreaResultado>(
        `/boletas/por-area?anio=${anio}&mes=${mes}&tipo=${tipo}`,
      );
      if (solicitud === solicitudPorArea.current) {
        setPorArea(data);
        setClaveCargada(`${anio}-${mes}-${tipo}`);
      }
    } catch {
      /* noop */
    }
  }, [anio, mes, tipo]);

  useEffect(() => {
    setSeleccionadas(new Set());
    cargarPorArea();
    return () => { solicitudPorArea.current++; };
  }, [cargarPorArea]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const es = new EventSource(
      `${API_URL}/realtime/boletas?token=${encodeURIComponent(token)}`,
    );
    const onFirmada = () => cargarPorArea();
    es.addEventListener("boleta.firmada", onFirmada);
    return () => {
      es.removeEventListener("boleta.firmada", onFirmada);
      es.close();
    };
  }, [cargarPorArea]);

  // Respaldo por si el stream SSE falla (p. ej. buffering de IIS/proxy):
  // el panel igual se refresca solo y detecta firmas en tiempo real.
  useEffect(() => {
    const id = setInterval(() => cargarPorArea(), 30000);
    return () => clearInterval(id);
  }, [cargarPorArea]);

  // Catálogo de periodos del ERP: al abrir, al volver a la pestaña y al refrescar,
  // para que un periodo recién creado en el ERP aparezca sin recargar la página.
  const cargarPeriodos = useCallback(async (): Promise<Periodo[] | null> => {
    try {
      const lista = await apiFetch<Periodo[]>("/nomina/periodos");
      setPeriodos(lista);
      return lista;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    apiFetch<Periodo[]>("/nomina/periodos")
      .then(setPeriodos)
      .catch(() => undefined)
      .finally(() => setPeriodosListos(true));
    const alVolver = () => {
      if (document.visibilityState === "visible") void cargarPeriodos();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [cargarPeriodos]);

  useEffect(() => {
    setPagina(1);
  }, [busqueda, areaFiltro, tab]);

  const boletas = useMemo(() => porArea.areas.flatMap((a) => a.boletas), [porArea]);

  const kpis = useMemo(
    () => ({
      total: porArea.total,
      firmadas: porArea.areas.reduce((a, b) => a + b.firmadas, 0),
      pendientes: porArea.areas.reduce((a, b) => a + b.pendientes, 0),
      sinCorreo: porArea.areas.reduce((a, b) => a + b.sinCorreo, 0),
    }),
    [porArea],
  );

  const porcentajeFirmadas = kpis.total > 0 ? (kpis.firmadas / kpis.total) * 100 : 0;

  const tabs = [
    { id: "todos" as const, label: "Todos", count: kpis.total },
    { id: "pendientes" as const, label: "Pendientes de firma", count: kpis.pendientes },
    { id: "sinCorreo" as const, label: "Falta enviar correo", count: kpis.sinCorreo },
    { id: "firmadas" as const, label: "Firmadas", count: kpis.firmadas },
  ];

  const visibles = useMemo(() => {
    let r = boletas;
    if (busqueda) {
      const q = busqueda.toLowerCase();
      r = r.filter(
        (b) =>
          b.trabajador.nombreCompleto.toLowerCase().includes(q) ||
          b.trabajador.dni.includes(q),
      );
    }
    if (areaFiltro) r = r.filter((b) => b.trabajador.area === areaFiltro);
    if (tab === "pendientes") r = r.filter((b) => b.estado === "PENDIENTE");
    if (tab === "sinCorreo") r = r.filter((b) => !b.emailEnviado);
    if (tab === "firmadas") r = r.filter((b) => b.estado === "FIRMADA");
    return [...r].sort((a, b) =>
      a.trabajador.nombreCompleto.localeCompare(b.trabajador.nombreCompleto),
    );
  }, [boletas, busqueda, areaFiltro, tab]);

  const abrirDetalle = useCallback((b: Boleta) => {
    setVista(b);
    apiFetch<Boleta>(`/boletas/${b.id}`)
      .then((completa) => setVista(completa))
      .catch(() => {});
  }, []);

  const areas = useMemo(
    () =>
      Array.from(
        new Set(boletas.map((b) => b.trabajador.area).filter((a): a is string => !!a)),
      ).sort(),
    [boletas],
  );

  const pendientesVisibles = useMemo(
    () => visibles.filter((b) => b.estado !== "FIRMADA"),
    [visibles],
  );

  const totalPaginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const paginados = visibles.slice(
    (pagina - 1) * POR_PAGINA,
    Math.min(pagina * POR_PAGINA, visibles.length),
  );

  // Años con periodos en el ERP (del tipo de esta vista) + el año actual.
  // Un año futuro aparece solo cuando el ERP crea su primer periodo.
  const aniosDisponibles = useMemo(() => {
    const anios = new Set<number>([new Date().getFullYear(), Number(anio)]);
    for (const p of periodos) {
      if (p.tipo === tipo) anios.add(Number(p.rem_anomes.slice(0, 4)));
    }
    return [...anios].filter((a) => a >= 2020).sort((a, b) => a - b);
  }, [periodos, tipo, anio]);

  const buscarPeriodo = useCallback((todos: Periodo[]) => {
    const anomes = `${anio}${mes}`;
    const lista = todos.filter((p) => p.rem_anomes === anomes && p.tipo === tipo);
    return (
      lista.find((p) => p.st_anulado === "0") ??
      lista.find((p) => p.rem_correl === mes) ??
      lista[0]
    );
  }, [anio, mes, tipo]);
  const periodoDelMes = useMemo(() => buscarPeriodo(periodos), [buscarPeriodo, periodos]);

  // Regla de negocio: ¿El período seleccionado está cerrado o en curso?
  const fechaHoy = new Date();
  const hoy8 = `${fechaHoy.getFullYear()}${String(fechaHoy.getMonth() + 1).padStart(2, '0')}${String(fechaHoy.getDate()).padStart(2, '0')}`;
  // Si el ERP no trae el periodo de gratificación, se usa su cierre habitual:
  // el 15 de julio (Fiestas Patrias) o el 15 de diciembre (Navidad).
  const finGratificacion = periodoDelMes?.rem_fecfin || `${anio}${mes}15`;
  const iniGratificacion = periodoDelMes?.rem_fecini || `${anio}${mes}01`;
  const esCerrado = useMemo(() => {
    if (esGratificacion) return finGratificacion < hoy8;
    if (porArea.periodoInfo) return porArea.periodoInfo.esCerrado;
    return esPeriodoCerrado(anio, mes);
  }, [porArea.periodoInfo, anio, mes, esGratificacion, finGratificacion, hoy8]);

  const esEnCurso = useMemo(() => {
    if (esGratificacion) return iniGratificacion <= hoy8 && finGratificacion >= hoy8;
    if (porArea.periodoInfo) return porArea.periodoInfo.esEnCurso;
    return esPeriodoEnCurso(anio, mes);
  }, [porArea.periodoInfo, anio, mes, esGratificacion, iniGratificacion, finGratificacion, hoy8]);

  const envioMasivoBloqueado = !esCerrado;

  // Lectura del ERP en segundo plano: la pantalla sigue usable y se avisa con
  // una barra arriba y un mensaje pequeño al terminar. El reporte del ERP
  // tarda ~4 s por periodo y no depende de esta app.
  const [importando, setImportando] = useState<string | null>(null);
  // Resultado de la lectura del ERP: aviso flotante arriba a la derecha, bajo
  // los selectores de año y mes (clase aviso-erp en globals.css).
  // Aviso discreto arriba a la derecha con el resultado de la lectura del ERP.
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string; id: number } | null>(null);
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cerrarAviso = () => {
    if (timerAviso.current) clearTimeout(timerAviso.current);
    setAviso(null);
  };
  const mostrarResultado = (ok: boolean, texto: string) => {
    if (timerAviso.current) clearTimeout(timerAviso.current);
    setAviso({ ok, texto, id: Date.now() });
    timerAviso.current = setTimeout(() => setAviso(null), ok ? 4500 : 9000);
  };
  const autoImportados = useRef(new Set<string>());

  const generar = async (automatico = false) => {
    const anomes = `${anio}${mes}`;
    if (generando) return;
    // Al refrescar a mano se vuelve a leer el catálogo del ERP, por si el periodo es nuevo.
    const periodo = automatico ? periodoDelMes : buscarPeriodo((await cargarPeriodos()) ?? periodos);
    if (!periodo) {
      if (!automatico) {
        Swal.fire({
          icon: "warning",
          title: "Sin periodo en el ERP",
          text: `No hay ${esGratificacion ? 'gratificación' : 'planilla mensual'} en ${anomes} en el ERP.`,
          confirmButtonColor: "#2563eb",
        });
      }
      return;
    }
    const etiqueta = `${anomes}/${periodo.rem_correl}`;
    setGenerando(true);
    setImportando(automatico
      ? `Este periodo aún no tenía ${esGratificacion ? 'gratificaciones' : 'boletas'}: importando ${etiqueta} desde el ERP…`
      : `Actualizando ${etiqueta} desde el ERP…`);
    try {
      const res = await apiFetch<GenerarResultado>("/nomina/generar", {
        method: "POST",
        body: JSON.stringify({
          anomes,
          correl: periodo.rem_correl,
        }),
      });
      await cargarPorArea();
      mostrarResultado(
        true,
          res.boletasGeneradas > 0
            ? `Se importaron ${res.boletasGeneradas} ${esGratificacion ? 'gratificaciones' : 'boletas'}` +
              (res.trabajadoresCreados > 0 ? ` y ${res.trabajadoresCreados} trabajadores nuevos` : "")
            : res.trabajadores > 0
              ? `Actualizado desde el ERP: ${res.trabajadores} trabajadores, sin boletas nuevas`
              : `El ERP aún no tiene datos para ${etiqueta}`,
      );
    } catch (err) {
      mostrarResultado(false, `No se pudo leer el ERP: ${(err as Error).message}`);
    } finally {
      setGenerando(false);
      setImportando(null);
    }
  };

  // Si el periodo existe en el ERP pero aún no tiene boletas, se importa solo
  // (una vez por periodo mientras la página esté abierta).
  const claveActual = `${anio}-${mes}-${tipo}`;
  // Los avisos de estado se muestran solo con datos reales (periodos del ERP y
  // boletas del periodo elegido); antes se veía "en curso" por un instante.
  const datosListos = claveCargada === claveActual;
  const estadoListo = periodosListos && datosListos;
  useEffect(() => {
    if (claveCargada !== claveActual || porArea.total > 0 || !periodoDelMes || generando) return;
    // Solo periodos recientes (en curso o cerrados hace menos de 60 días): abrir
    // un año antiguo no debe importar boletas viejas sin que nadie lo pida.
    const limite = new Date(Date.now() - 60 * 86_400_000);
    const limite8 = `${limite.getFullYear()}${String(limite.getMonth() + 1).padStart(2, "0")}${String(limite.getDate()).padStart(2, "0")}`;
    if (!periodoDelMes.rem_fecfin || periodoDelMes.rem_fecfin.replace(/-/g, "").slice(0, 8) < limite8) return;
    if (autoImportados.current.has(claveActual)) return;
    autoImportados.current.add(claveActual);
    void generar(true);
    // generar depende del periodo actual, ya incluido en claveActual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveCargada, claveActual, porArea.total, periodoDelMes, generando]);

  const enviarCorreo = async (b: Boleta) => {
    // Nota: el envío individual siempre está permitido.
    // Solo el envío masivo se bloquea mientras el período está en curso.
    const email = b.trabajador.email?.trim();
    if (!email) {
      await Swal.fire({
        icon: "warning",
        title: "Sin correo registrado",
        text: `El trabajador ${b.trabajador.nombreCompleto} no tiene email registrado. Edítalo en Trabajadores o usa "Marcar como enviado".`,
      });
      return;
    }
    const conf = await Swal.fire({
      icon: "question",
      title: "Enviar correo",
      text: `¿Enviar el link de firma al correo ${email} de ${b.trabajador.nombreCompleto}?`,
      showCancelButton: true,
      confirmButtonText: "Enviar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#2563eb",
    });
    if (!conf.isConfirmed) return;
    // Sin ventanas que bloqueen: la fila muestra "Enviando…" y al terminar sale
    // un aviso discreto. La tabla se actualiza en el sitio y se refresca por detrás.
    cambiarEnviando([b.id], true);
    try {
      await apiFetch(`/boletas/${b.id}/enviar-correo`, { method: "POST" });
      marcarEnviadas([b.id]);
      mostrarResultado(true, `Correo enviado a ${email}`);
      void cargarPorArea();
      cargarCorreoEstado();
    } catch (err) {
      mostrarResultado(false, `No se pudo enviar a ${email}: ${(err as Error).message}`);
    } finally {
      cambiarEnviando([b.id], false);
    }
  };

  const revertirFirma = async (b: Boleta) => {
    const conf = await Swal.fire({
      icon: "warning",
      title: "Revertir firma",
      text: `¿Revertir la firma de ${b.trabajador.nombreCompleto}? Se borrará la firma actual, se generará un nuevo enlace y el trabajador deberá firmar de nuevo.`,
      showCancelButton: true,
      confirmButtonText: "Sí, revertir",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
    });
    if (!conf.isConfirmed) return;
    try {
      await apiFetch(`/boletas/${b.id}/revertir-firma`, { method: "POST" });
      await Swal.fire({
        icon: "success",
        title: "Firma revertida",
        text: "La boleta quedó pendiente. Reenvía el enlace para que firme de nuevo.",
        timer: 2500,
        showConfirmButton: false,
      });
      cargarPorArea();
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Error",
        text: (err as Error).message,
      });
    }
  };

  const toggleSeleccion = (id: number) => {
    if (envioMasivoBloqueado) return;
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleTodos = (marcar: boolean) => {
    if (envioMasivoBloqueado) return;
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      for (const b of visibles) {
        if (b.estado === "FIRMADA") continue;
        if (marcar) {
          next.add(b.id);
        } else {
          next.delete(b.id);
        }
      }
      return next;
    });
  };

  const enviarSeleccionadas = async () => {
    if (envioMasivoBloqueado) {
      await Swal.fire({
        icon: "warning",
        title: "Período en curso",
        text: `El período actual permanece bloqueado para el envío masivo hasta que finalice ${esGratificacion ? 'el período de gratificación' : 'el mes'}.`,
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    const ids = Array.from(seleccionadas);
    const conf = await Swal.fire({
      icon: "question",
      title: "Enviar correos",
      text: `¿Enviar o reenviar el link de firma a los ${ids.length} trabajadores seleccionados?`,
      showCancelButton: true,
      confirmButtonText: "Enviar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#2563eb",
    });
    if (!conf.isConfirmed) return;
    // Se envía por tandas para mostrar el avance y marcar cada fila al salir su
    // correo. El servidor mantiene la pausa entre correos que pide Gmail.
    const TANDA = 5;
    const inicio = Date.now();
    const total: EnviarMasivoResultado = {
      total: ids.length, enviados: 0, sinEmail: 0, yaEnviados: 0, errores: 0,
      sinEmailDetalle: [], erroresDetalle: [], bloqueadas: 0, bloqueadasDetalle: [],
    };
    let fallo: string | null = null;
    setEnviando(true);
    setProgresoEnvio({ hechos: 0, total: ids.length });
    for (let i = 0; i < ids.length; i += TANDA) {
      const tanda = ids.slice(i, i + TANDA);
      cambiarEnviando(tanda, true);
      try {
        const res = await apiFetch<EnviarMasivoResultado>("/boletas/enviar-masivo", {
          method: "POST",
          body: JSON.stringify({ ids: tanda }),
        });
        total.enviados += res.enviados;
        total.sinEmail += res.sinEmail;
        total.yaEnviados += res.yaEnviados;
        total.errores += res.errores;
        total.bloqueadas = (total.bloqueadas ?? 0) + (res.bloqueadas ?? 0);
        total.sinEmailDetalle!.push(...(res.sinEmailDetalle ?? []));
        total.erroresDetalle!.push(...(res.erroresDetalle ?? []));
        total.bloqueadasDetalle!.push(...(res.bloqueadasDetalle ?? []));
        Object.assign(total, {
          topeAlcanzado: res.topeAlcanzado, usadosHoy: res.usadosHoy, restantesHoy: res.restantesHoy,
          limiteDiario: res.limiteDiario, smtpEstado: res.smtpEstado,
          ultimoError: res.ultimoError, ultimoErrorFecha: res.ultimoErrorFecha,
        });
        // Las que no dieron error ni quedaron sin correo/bloqueadas salieron.
        const noSalieron = new Set([
          ...(res.erroresDetalle ?? []).map((e) => e.nombre),
          ...(res.sinEmailDetalle ?? []).map((e) => e.nombre),
          ...(res.bloqueadasDetalle ?? []).map((e) => e.nombre),
        ]);
        if (res.enviados > 0) {
          marcarEnviadas(
            boletas.filter((b) => tanda.includes(b.id) && !noSalieron.has(b.trabajador.nombreCompleto)).map((b) => b.id),
          );
        }
        setSeleccionadas((prev) => {
          const next = new Set(prev);
          tanda.forEach((id) => next.delete(id));
          return next;
        });
      } catch (err) {
        fallo = (err as Error).message;
      } finally {
        cambiarEnviando(tanda, false);
      }
      setProgresoEnvio({ hechos: Math.min(i + TANDA, ids.length), total: ids.length });
      if (fallo || total.topeAlcanzado) break;
    }
    total.duracionSeg = Math.round((Date.now() - inicio) / 1000);
    setProgresoEnvio(null);
    setEnviando(false);
    void cargarPorArea();
    cargarCorreoEstado();

    const conProblemas =
      !!fallo || total.errores > 0 || total.sinEmail > 0 || !!total.topeAlcanzado || (total.bloqueadas ?? 0) > 0;
    if (!conProblemas) {
      mostrarResultado(true, `${total.enviados} ${total.enviados === 1 ? "correo enviado" : "correos enviados"}`);
      return;
    }
    // Solo si algo no salió se abre el resumen detallado.
    void Swal.fire({
      icon: total.enviados === 0 ? "error" : "warning",
      title: fallo ? "El envío se detuvo" : total.enviados === 0 ? "Ninguno enviado" : "Envío con observaciones",
      html: (fallo ? `<p style="margin:0 0 10px;color:#b91c1c">${fallo}</p>` : "") + resumenEnvioHtml(total),
      width: 480,
      confirmButtonColor: "#111827",
    });
  };

  const copiar = async (id: number | null, texto: string, label: string) => {
    let enlace = texto;
    try {
      if (id != null) {
        const res = await apiFetch<{ urlFirma: string }>(`/boletas/${id}/copiar-link`, { method: "POST" });
        enlace = res.urlFirma;
      }
    } catch (err) {
      await Swal.fire({ icon: "error", title: "No se pudo obtener el enlace", text: (err as Error).message });
      return;
    }
    try {
      let copiado = false;
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(enlace);
          copiado = true;
        } catch { /* Usar la alternativa para navegadores que bloquean clipboard. */ }
      }
      if (!copiado) {
        const campo = document.createElement("textarea");
        campo.value = enlace;
        campo.style.position = "fixed";
        campo.style.opacity = "0";
        document.body.appendChild(campo);
        try {
          campo.focus();
          campo.select();
          copiado = document.execCommand("copy");
        } finally {
          campo.remove();
        }
      }
      if (!copiado) throw new Error("Portapapeles no disponible");
      await Swal.fire({
        icon: "success",
        title: "Copiado",
        text: `${label} copiado`,
        timer: 1500,
        showConfirmButton: false,
      });
    } catch {
      window.prompt("Copiar manualmente:", enlace);
    }
  };

  const exportar = async () => {
    try {
      const token = getToken();
      const params = new URLSearchParams({ anio, mes, tipo });
      const res = await fetch(`${API_URL}/boletas/exportar?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("No se pudo exportar");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${esGratificacion ? 'gratificaciones' : 'boletas'}_${anio}-${mes}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Error",
        text: (err as Error).message,
      });
    }
  };

  const accionIcono =
    "rounded-lg bg-gray-100 p-1.5 text-gray-700 hover:bg-gray-200";

  return (
    <div className="space-y-6">
      {aviso && (
        <div
          key={aviso.id}
          role="status"
          aria-live="polite"
          className="aviso-suave fixed right-4 top-4 z-[80] flex w-[min(22rem,calc(100vw-2rem))] items-start gap-2.5 rounded-lg border border-gray-200 bg-white/95 px-3.5 py-3 text-sm shadow-lg shadow-gray-900/5 backdrop-blur"
        >
          {aviso.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          )}
          <p className="min-w-0 flex-1 leading-snug text-gray-700">{aviso.texto}</p>
          <button
            type="button"
            onClick={cerrarAviso}
            aria-label="Cerrar aviso"
            className="-m-1 rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold">{esGratificacion ? 'Gratificación' : 'Boletas'}</h1>
            {!estadoListo ? null : esEnCurso ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-0.5 text-xs font-semibold text-amber-800">
                <Lock className="h-3.5 w-3.5 text-amber-700" />
                Período en curso – envío masivo bloqueado
              </span>
            ) : esCerrado ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-medium text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />
                Período cerrado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-300 px-3 py-0.5 text-xs font-medium text-slate-700">
                <Lock className="h-3.5 w-3.5 text-slate-600" />
                Período no cerrado – envío bloqueado
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 ml-auto">
          <select
            value={anio}
            onChange={(e) => cambiarAnio(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            {aniosDisponibles.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={mes}
            onChange={(e) => cambiarMes(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2"
          >
            {(esGratificacion ? [7, 12] : Array.from({ length: 12 }, (_, i) => i + 1)).map((m) => {
              const val = String(m).padStart(2, "0");
              const grat = esGratificacion ? periodos.find((p) => p.tipo === tipo && p.rem_anomes === `${anio}${val}`) : undefined;
              const fin = grat?.rem_fecfin || `${anio}${val}15`;
              const ini = grat?.rem_fecini || `${anio}${val}01`;
              const mCerrado = esGratificacion ? fin < hoy8 : esPeriodoCerrado(anio, val);
              const mEnCurso = esGratificacion ? ini <= hoy8 && fin >= hoy8 : esPeriodoEnCurso(anio, val);
              const nombre = esGratificacion ? nombreSemestre(m) : nombreMes(m);
              const etiqueta = esGratificacion && !grat && periodos.length > 0
                ? `${nombre} (Sin gratificación)`
                : mEnCurso
                ? `${nombre} (En curso)`
                : mCerrado
                  ? nombre
                  : `${nombre} (Futuro)`;
              return (
                <option key={m} value={val}>
                  {etiqueta}
                </option>
              );
            })}
          </select>
          <button
            onClick={() => void generar()}
            disabled={generando}
            title={esGratificacion ? 'Refrescar gratificaciones del período' : 'Refrescar boletas del período'}
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${generando ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* ====== Importación desde el ERP (no bloquea la pantalla) ====== */}
      {importando ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 shadow-sm">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
          <span className="font-medium">{importando}</span>
          <span className="ml-auto hidden text-xs text-blue-700 sm:inline">Puedes seguir usando la página.</span>
        </div>
      ) : null}

      {progresoEnvio && (
        <div role="status" className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm shadow-sm">
          <div className="flex items-center gap-3">
            <Send className="h-4 w-4 shrink-0 text-gray-500" />
            <span className="font-medium text-gray-800">
              Enviando correos… {progresoEnvio.hechos} de {progresoEnvio.total}
            </span>
            <span className="ml-auto hidden text-xs text-gray-500 sm:inline">
              Puedes seguir revisando la lista. No cierres esta página.
            </span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-gray-900 transition-[width] duration-500"
              style={{ width: `${Math.max(4, (progresoEnvio.hechos / progresoEnvio.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* ====== Banner Informativo Período en Curso ====== */}
      {estadoListo && envioMasivoBloqueado && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900">
              {esEnCurso
                ? "Período en curso – envío masivo bloqueado"
                : "Período no cerrado – envío masivo bloqueado"}
            </p>
            <p className="mt-0.5 text-amber-800">
              Las boletas de este período están disponibles únicamente para consulta y visualización. El envío masivo de correos permanecerá bloqueado hasta que finalice {esGratificacion ? 'el período de gratificación' : 'el mes'} para prevenir envíos prematuros.
            </p>
          </div>
        </div>
      )}

      {/* ====== KPIs ====== */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <FileText className="h-4 w-4 text-gray-500" />
            {esGratificacion ? "Total de gratificaciones" : "Total de boletas"}
          </p>
          <p className="mt-3 text-3xl font-bold text-gray-900">{datosListos ? kpis.total : "—"}</p>
          <p className="mt-2 text-sm text-gray-500">Documentos registrados</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <FileCheck2 className="h-4 w-4 text-gray-500" />
            {esGratificacion ? "Gratificaciones firmadas" : "Boletas firmadas"}
          </p>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {datosListos ? kpis.firmadas : "—"}
            {datosListos && <span className="ml-1.5 text-base font-semibold text-gray-400">/ {kpis.total}</span>}
          </p>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(porcentajeFirmadas)}
            aria-label="Porcentaje firmado"
          >
            <div
              className="h-full rounded-full bg-green-600 transition-[width] duration-700"
              style={{ width: `${porcentajeFirmadas}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-gray-500">{datosListos ? `${porcentajeFirmadas.toFixed(1)}% completado` : "Cargando…"}</p>
        </div>

        <div
          className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1"
          title={
            !correoEstado
              ? undefined
              : correoEstado.restantesHoy <= 0
                ? "Se alcanzó el límite de envíos de hoy"
                : correoEstado.ultimoError
                  ? `Detalle: ${correoEstado.ultimoError}`
                  : `Enviados hoy: ${correoEstado.usadosHoy} de ${correoEstado.limiteDiario}`
          }
        >
          <p className="flex items-center gap-2 text-sm font-medium text-gray-600">
            <Mail className="h-4 w-4 text-gray-500" />
            Capacidad de envío
            {correoEstado && (
              <span
                className={`ml-auto h-2 w-2 rounded-full ${
                  correoEstado.restantesHoy <= 0
                    ? "bg-red-500"
                    : correoEstado.estado === "ok"
                      ? "bg-green-500"
                      : "bg-amber-500"
                }`}
                aria-hidden
              />
            )}
          </p>
          <p
            className={`mt-3 text-3xl font-bold ${
              correoEstado && correoEstado.restantesHoy <= 0 ? "text-red-600" : "text-gray-900"
            }`}
          >
            {correoEstado ? correoEstado.restantesHoy : "—"}
          </p>
          <p className="mt-2 text-sm text-gray-500">
            {!correoEstado
              ? "Consultando el correo…"
              : correoEstado.restantesHoy <= 0
                ? "Límite de hoy alcanzado"
                : correoEstado.estado === "bloqueado" || correoEstado.estado === "indisponible"
                  ? "El correo tiene problemas"
                  : "Correos disponibles hoy"}
          </p>
        </div>
      </div>

      {/* ====== Filtros y acciones ====== */}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o DNI…"
            className="w-full sm:max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <AreaSelect
            value={areaFiltro}
            onChange={setAreaFiltro}
            areas={areas}
            className="w-full sm:max-w-xs"
          />
          <select
            value={tab}
            onChange={(e) => setTab(e.target.value as typeof tab)}
            aria-label="Filtrar por estado"
            className="w-full sm:w-auto sm:min-w-56 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700"
          >
            {tabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id === "todos" ? "Todos los estados" : t.label} ({t.count})
              </option>
            ))}
          </select>
        </div>
        <div className="ml-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-2">
            {(seleccionadas.size > 0 || enviando) && (
              <button
                onClick={enviarSeleccionadas}
                disabled={enviando || envioMasivoBloqueado}
                title={
                  envioMasivoBloqueado
                    ? "El envío masivo está bloqueado para el período en curso hasta fin de mes"
                    : `Enviar ${seleccionadas.size} boletas`
                }
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {envioMasivoBloqueado ? (
                  <Lock className="h-4 w-4 text-amber-600" />
                ) : enviando ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {enviando ? "Enviando…" : `Enviar (${seleccionadas.size})`}
              </button>
            )}
            <button
              onClick={exportar}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 font-medium hover:bg-gray-50"
            >
              <Download className="h-4 w-4" />
              Exportar Excel
            </button>
          </div>
        </div>
      </div>

      {/* ====== Tarjetas (móvil) ====== */}
      <div className="space-y-3 md:hidden">
        <label
          className={`flex items-center gap-2 px-1 text-sm font-medium ${
            envioMasivoBloqueado
              ? "text-gray-400 cursor-not-allowed"
              : "text-gray-700"
          }`}
        >
          <input
            type="checkbox"
            checked={
              !envioMasivoBloqueado &&
              pendientesVisibles.length > 0 &&
              pendientesVisibles.every((b) => seleccionadas.has(b.id))
            }
            disabled={envioMasivoBloqueado || pendientesVisibles.length === 0}
            onChange={(e) => toggleTodos(e.target.checked)}
            className="h-4 w-4 disabled:opacity-40 disabled:cursor-not-allowed"
          />
          {envioMasivoBloqueado
            ? "Selección bloqueada (período en curso)"
            : "Seleccionar sin firmar"}
        </label>
        {paginados.map((b) => (
          <div
            key={b.id}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-neutral-900">
                  {b.trabajador.nombreCompleto}
                </p>
                <p className="text-xs text-gray-500">
                  DNI {b.trabajador.dni} · Periodo {b.periodo}
                </p>
                {b.trabajador.area && (
                  <p className="mt-0.5 text-xs text-gray-500">
                    {b.trabajador.area}
                  </p>
                )}
              </div>
              {(() => {
                  const st = estadoBoleta(b);
                  return (
                    <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${st.style}`}>
                      {st.etiqueta}
                    </span>
                  );
                })()}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={seleccionadas.has(b.id)}
                  disabled={envioMasivoBloqueado}
                  onChange={() => toggleSeleccion(b.id)}
                  className="h-4 w-4 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Seleccionar boleta"
                  title={
                    envioMasivoBloqueado
                      ? "Envío masivo bloqueado para el período en curso"
                      : "Seleccionar boleta"
                  }
                />
                {enviandoIds.has(b.id) ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                    <RefreshCw className="h-3 w-3 animate-spin" /> Enviando…
                  </span>
                ) : b.emailEnviado ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    <BadgeCheck className="h-3 w-3" /> Enviado
                  </span>
                ) : (
                  <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                    No enviado
                  </span>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  onClick={() => abrirDetalle(b)}
                  title="Ver detalle"
                  className={accionIcono}
                >
                  <Eye className="h-4 w-4" />
                </button>
                {b.urlFirma && b.estado !== "FIRMADA" && (
                  <button
                    onClick={() => copiar(b.id, b.urlFirma!, "Link de firma")}
                    title="Copiar link"
                    className={accionIcono}
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                )}
                {b.estado === "FIRMADA" && b.urlVer && (
                  <a
                    href={b.urlVer}
                    target="_blank"
                    rel="noreferrer"
                    title="Ver documento firmado"
                    className={accionIcono}
                  >
                    <FileCheck2 className="h-4 w-4" />
                  </a>
                )}
                {b.estado === "FIRMADA" && (
                  <button
                    onClick={() => revertirFirma(b)}
                    title="Revertir firma"
                    className={accionIcono}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                )}
                {b.estado !== "FIRMADA" && (
                  <button
                    onClick={() => enviarCorreo(b)}
                    disabled={enviandoIds.has(b.id)}
                    title={b.emailEnviado ? "Reenviar correo" : "Enviar correo"}
                    className={accionIcono}
                  >
                    {enviandoIds.has(b.id) ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {visibles.length === 0 && (
          <p className="rounded-xl bg-white px-4 py-8 text-center text-sm text-gray-400">
            {datosListos ? "No hay boletas que coincidan con los filtros" : "Cargando…"}
          </p>
        )}
        {visibles.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
            <p className="text-sm text-gray-500">
              Página {pagina} de {totalPaginas}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                disabled={pagina <= 1}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                disabled={pagina >= totalPaginas}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ====== Tabla (escritorio) ====== */}
      <div className="hidden bg-white rounded-xl shadow overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2 w-10">
                  <input
                    type="checkbox"
                    checked={
                      !envioMasivoBloqueado &&
                      pendientesVisibles.length > 0 &&
                      pendientesVisibles.every((b) => seleccionadas.has(b.id))
                    }
                    disabled={envioMasivoBloqueado || pendientesVisibles.length === 0}
                    onChange={(e) => toggleTodos(e.target.checked)}
                    title={
                      envioMasivoBloqueado
                        ? "Envío masivo bloqueado para el período en curso"
                        : "Seleccionar todos los pendientes"
                    }
                    className="h-4 w-4 disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                </th>
                <th className="text-left px-4 py-2">DNI</th>
                <th className="text-left px-4 py-2">Trabajador</th>
                <th className="hidden md:table-cell text-left px-4 py-2">Área</th>
                <th className="text-left px-4 py-2">Estado</th>
                <th className="text-left px-4 py-2">Correo</th>
                <th className="text-left px-4 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginados.map((b) => (
                <tr key={b.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      checked={seleccionadas.has(b.id)}
                      disabled={envioMasivoBloqueado}
                      onChange={() => toggleSeleccion(b.id)}
                      title={
                        envioMasivoBloqueado
                          ? "Envío masivo bloqueado para el período en curso"
                          : "Seleccionar boleta"
                      }
                      className="h-4 w-4 disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="px-4 py-2">{b.trabajador.dni}</td>
                  <td className="px-4 py-2 font-medium">
                    {b.trabajador.nombreCompleto}
                  </td>
                  <td className="hidden md:table-cell px-4 py-2 text-gray-500">
                    {b.trabajador.area || "—"}
                  </td>
                  <td className="px-4 py-2 text-center">
                    {(() => {
                    const st = estadoBoleta(b);
                    return (
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${st.style}`}>
                        {st.etiqueta}
                      </span>
                    );
                  })()}
                  </td>
                  <td className="px-4 py-2">
                    {enviandoIds.has(b.id) ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        <RefreshCw className="h-3 w-3 animate-spin" /> Enviando…
                      </span>
                    ) : b.emailEnviado ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        <BadgeCheck className="h-3 w-3" /> Enviado
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                        No enviado
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => abrirDetalle(b)}
                        title="Ver detalle"
                        className={accionIcono}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {b.urlFirma && b.estado !== "FIRMADA" && (
                        <button
                          onClick={() => copiar(b.id, b.urlFirma!, "Link de firma")}
                          title="Copiar link de firma"
                          className={accionIcono}
                        >
                          <Link2 className="h-4 w-4" />
                        </button>
                      )}
                      {b.estado === "FIRMADA" && b.urlVer && (
                        <a
                          href={b.urlVer}
                          target="_blank"
                          rel="noreferrer"
                          title="Ver documento firmado"
                          className={accionIcono}
                        >
                          <FileCheck2 className="h-4 w-4" />
                        </a>
                      )}
                      {b.estado === "FIRMADA" && (
                        <button
                          onClick={() => revertirFirma(b)}
                          title="Revertir firma"
                          className={accionIcono}
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      )}
                      {b.estado !== "FIRMADA" && (
                        <button
                          onClick={() => enviarCorreo(b)}
                          disabled={enviandoIds.has(b.id)}
                          title={b.emailEnviado ? "Reenviar correo" : "Enviar correo"}
                          className={accionIcono}
                        >
                          {enviandoIds.has(b.id) ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <p className="text-gray-400">
                      {!datosListos ? (
                        <span className="inline-flex items-center gap-2"><RefreshCw className="h-4 w-4 animate-spin" /> Cargando…</span>
                      ) : importando && porArea.total === 0
                        ? "Importando desde el ERP… aparecerán aquí en unos segundos."
                        : porArea.total === 0
                        ? `No hay ${esGratificacion ? "gratificaciones" : "boletas"} para ${esGratificacion ? nombreSemestre(Number(mes)) : nombreMes(Number(mes))} ${anio}${periodoDelMes ? "." : " en el ERP."}`
                        : "No hay boletas que coincidan con los filtros"}
                    </p>
                    {datosListos && porArea.total === 0 && !importando && periodoDelMes && (
                      <button
                        onClick={() => void generar()}
                        disabled={generando}
                        className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white font-medium hover:bg-blue-700 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${generando ? "animate-spin" : ""}`}
                        />
                        Refrescar boletas
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {visibles.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3">
            <p className="text-sm text-gray-500">
              Mostrando {paginados.length > 0 ? (pagina - 1) * POR_PAGINA + 1 : 0}–
              {Math.min(pagina * POR_PAGINA, visibles.length)} de {visibles.length}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                disabled={pagina <= 1}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
              >
                Anterior
              </button>
              <span className="text-sm text-gray-500">
                Página {pagina} de {totalPaginas}
              </span>
              <button
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                disabled={pagina >= totalPaginas}
                className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ====== Modal Ver detalle ====== */}
      {vista && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setVista(null)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold">Detalle de boleta</h2>
              <button
                onClick={() => setVista(null)}
                title="Cerrar"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              {vista.detalle && (
                <DetalleContenido
                  detalle={vista.detalle}
                  trabajador={vista.trabajador.nombreCompleto}
                  dni={vista.trabajador.dni}
                  periodo={vista.periodo}
                  boletaId={vista.id}
                />
              )}
            </div>
            <div className="flex justify-end border-t border-gray-100 px-5 py-4">
              {vista.urlFirma && vista.estado !== "FIRMADA" && (
                <button
                  onClick={() => copiar(vista.id, vista.urlFirma!, "Link de firma")}
                  className="mr-auto inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
                >
                  <Link2 className="h-4 w-4" />
                  Copiar link
                </button>
              )}
              <button
                onClick={() => setVista(null)}
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
