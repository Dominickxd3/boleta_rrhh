"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getUsuario } from "@/lib/api";
import { nombreMes } from "@/lib/format";
import { getPeriodoPersistido } from "@/lib/periodo";

type ResumenFirma = {
  trabajadorId: number;
  dni: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  activo: boolean;
  boletaId: number | null;
  periodo: string | null;
  estadoBoleta: string | null;
  fechaFirmado: string | null;
  terminosAceptadosEn: string | null;
  terminosVersion: string | null;
  ultimoAcceso: string | null;
  ultimaIp: string | null;
  ipFirma: string | null;
  fechaFirmaAuditada: string | null;
  tipoEnlace: string | null;
  ultimaCasillaEn: string | null;
  ultimaCasilla: string | null;
  accesos: number;
};

type EventoFirma = {
  id: number;
  boletaId: number;
  evento: string;
  tipoEnlace: string;
  fecha: string;
  ip: string | null;
  userAgent: string | null;
};

const etiquetasEvento: Record<string, string> = {
  enlace_abierto: "Enlace consultado",
  casilla_marcada: "Marcó la casilla",
  casilla_desmarcada: "Desmarcó la casilla",
  firma_registrada: "Firma registrada",
};

function fechaLocal(valor: string | null): string {
  return valor ? new Date(valor).toLocaleString("es-PE", {
    timeZone: "America/Lima", dateStyle: "short", timeStyle: "medium",
  }) : "—";
}

function nombreCompleto(row: ResumenFirma): string {
  return `${row.apellidoPaterno} ${row.apellidoMaterno} ${row.nombres}`.trim();
}

function mesVisible(mes: number): string {
  return nombreMes(mes);
}

function estadoTexto(row: ResumenFirma): string {
  if (!row.boletaId) return "Sin boleta";
  return row.estadoBoleta === "FIRMADA" ? `Firmada ${fechaLocal(row.fechaFirmado)}` : "Sin firmar";
}

function casillaTexto(row: ResumenFirma): string {
  if (row.ultimaCasilla === "casilla_marcada") return `Marcada ${fechaLocal(row.ultimaCasillaEn)}`;
  if (row.ultimaCasilla === "casilla_desmarcada") return `Desmarcada ${fechaLocal(row.ultimaCasillaEn)}`;
  return "—";
}

// IIS guardaba "ip:puerto"; se muestra sin puerto.
function limpiarIp(ip: string): string {
  return /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip) ? ip.slice(0, ip.lastIndexOf(":")) : ip;
}

function esIpInterna(ip: string): boolean {
  return /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || ip === "::1";
}

function ipTexto(row: ResumenFirma): string {
  const origen = row.ultimaIp ? "acceso" : row.ipFirma ? "firma" : null;
  const valor = row.ultimaIp ?? row.ipFirma;
  if (!valor || !origen) return "—";
  const ip = limpiarIp(valor);
  return `${ip} (${origen}${esIpInterna(ip) ? " · red interna" : ""})`;
}

function descargarCsv(filas: ResumenFirma[], periodo: string) {
  const columnas = ["DNI", "Trabajador", "Periodo", "Boleta", "Estado", "Consultas del enlace", "Último acceso (Lima)", "IP de acceso", "IP de firma", "Fecha de auditoría de firma (Lima)", "Tipo de enlace", "Última acción de casilla", "Fecha de casilla (Lima)", "Aceptación confirmada (Lima)", "Firma (Lima)", "Versión de términos"];
  const datos = filas.map((r) => [r.dni, nombreCompleto(r), periodo, r.boletaId ?? "", r.boletaId ? r.estadoBoleta : "SIN BOLETA", r.accesos, fechaLocal(r.ultimoAcceso), r.ultimaIp ?? "", r.ipFirma ?? "", fechaLocal(r.fechaFirmaAuditada), r.tipoEnlace ?? "", r.ultimaCasilla ?? "", fechaLocal(r.ultimaCasillaEn), fechaLocal(r.terminosAceptadosEn), fechaLocal(r.fechaFirmado), r.terminosVersion ?? ""]);
  const escapar = (valor: unknown) => {
    const texto = String(valor ?? "");
    const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
    return `"${seguro.replaceAll('"', '""')}"`;
  };
  const contenido = `\uFEFF${[columnas, ...datos].map((fila) => fila.map(escapar).join(";")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `auditoria-firmas-${periodo}.csv`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AuditoriaFirmasPage() {
  const router = useRouter();
  const [autorizado, setAutorizado] = useState(false);
  const [periodos, setPeriodos] = useState<string[]>([]);
  const [periodo, setPeriodo] = useState(() => {
    const inicial = getPeriodoPersistido();
    return `${inicial.anio}${inicial.mes}`;
  });
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [filas, setFilas] = useState<ResumenFirma[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [eventos, setEventos] = useState<EventoFirma[]>([]);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  useEffect(() => {
    if (getUsuario()?.rol !== "admin") router.replace("/panel");
    else setAutorizado(true);
  }, [router]);

  useEffect(() => {
    if (!autorizado) return;
    void apiFetch<string[]>("/auditoria/firmas/periodos")
      .then((lista) => {
        setPeriodos(lista);
        setPeriodo((actual) => lista.includes(actual) ? actual : lista[0] ?? actual);
      })
      .catch((err) => setError((err as Error).message));
  }, [autorizado]);

  useEffect(() => {
    const timer = setTimeout(() => setBusquedaAplicada(busqueda.trim()), 300);
    return () => clearTimeout(timer);
  }, [busqueda]);

  const cargar = useCallback(async () => {
    if (!autorizado) return;
    setCargando(true);
    setError("");
    setDetalleId(null);
    try {
      const params = new URLSearchParams({ periodo });
      if (busquedaAplicada) params.set("busqueda", busquedaAplicada);
      setFilas(await apiFetch<ResumenFirma[]>(`/auditoria/firmas/resumen?${params}`));
    } catch (err) {
      setError((err as Error).message);
      setFilas([]);
    } finally {
      setCargando(false);
    }
  }, [autorizado, periodo, busquedaAplicada]);

  useEffect(() => { void cargar(); }, [cargar]);

  const anios = useMemo(() => [...new Set([...periodos.map((p) => p.slice(0, 4)), periodo.slice(0, 4)])].sort().reverse(), [periodos, periodo]);
  const meses = useMemo(() => periodos.filter((p) => p.startsWith(periodo.slice(0, 4))).map((p) => p.slice(4)).sort((a, b) => Number(b) - Number(a)), [periodos, periodo]);
  const resumen = useMemo(() => ({
    trabajadores: new Set(filas.map((r) => r.trabajadorId)).size,
    firmadas: filas.filter((r) => r.estadoBoleta === "FIRMADA").length,
    sinFirma: filas.filter((r) => r.boletaId && r.estadoBoleta !== "FIRMADA").length,
    sinBoleta: filas.filter((r) => !r.boletaId).length,
  }), [filas]);

  const mostrarDetalle = async (row: ResumenFirma) => {
    if (!row.boletaId) return;
    if (detalleId === row.boletaId) { setDetalleId(null); return; }
    setDetalleId(row.boletaId);
    setEventos([]);
    setCargandoDetalle(true);
    try {
      const params = new URLSearchParams({ periodo, dni: row.dni, limite: "1000" });
      const lista = await apiFetch<EventoFirma[]>(`/auditoria/firmas?${params}`);
      setEventos(lista.filter((e) => e.boletaId === row.boletaId));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const historial = (row: ResumenFirma) => detalleId === row.boletaId && row.boletaId ? (
    <div className="rounded-lg bg-slate-50 p-3 text-sm">
      <h2 className="mb-2 font-semibold">Eventos de esta boleta</h2>
      {cargandoDetalle ? <p>Cargando…</p> : eventos.length ? <ul className="space-y-1">{eventos.map((e) => <li key={e.id}>{fechaLocal(e.fecha)} · {etiquetasEvento[e.evento] ?? e.evento} · IP {e.ip ? limpiarIp(e.ip) : "—"} · {e.tipoEnlace}</li>)}</ul> : <p className="text-slate-500">No hay eventos registrados para esta boleta.</p>}
    </div>
  ) : null;

  if (!autorizado) return null;

  return (
    <main className="space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Auditoría de firmas</h1>
        <p className="mt-1 text-sm text-slate-600">Todos los trabajadores del periodo, incluidos los que aún no tienen boleta o no han abierto el enlace. Los eventos de acceso se registran desde que se habilitó esta auditoría.</p>
      </div>

      <div className="grid grid-cols-2 items-end gap-3 rounded-xl border bg-white p-4 sm:flex sm:flex-wrap">
        <label className="min-w-0 text-sm font-medium">Año
          <select className="mt-1 block w-full rounded-md border px-3 py-2 sm:min-w-28" value={periodo.slice(0, 4)} onChange={(e) => {
            const primero = periodos.find((p) => p.startsWith(e.target.value));
            if (primero) setPeriodo(primero);
          }}>
            {anios.map((anio) => <option key={anio} value={anio}>{anio}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">Mes
          <select className="mt-1 block w-full rounded-md border px-3 py-2 sm:min-w-40" value={periodo.slice(4)} onChange={(e) => setPeriodo(`${periodo.slice(0, 4)}${e.target.value}`)}>
            {(meses.length ? meses : [periodo.slice(4)]).map((mes) => <option key={mes} value={mes}>{mesVisible(Number(mes))}</option>)}
          </select>
        </label>
        <label className="col-span-2 min-w-0 text-sm font-medium sm:min-w-52 sm:flex-1">Buscar por DNI o nombre
          <input className="mt-1 block w-full rounded-md border px-3 py-2" placeholder="Escriba DNI o nombre" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <button className="col-span-2 rounded-md border px-4 py-2 text-sm font-semibold disabled:opacity-50" type="button" disabled={!filas.length} onClick={() => descargarCsv(filas, periodo)}>Descargar reporte CSV</button>
      </div>

      <p className="text-sm text-slate-600">{mesVisible(Number(periodo.slice(4)))} {periodo.slice(0, 4)} · {resumen.trabajadores} trabajadores · {resumen.firmadas} firmadas · {resumen.sinFirma} sin firmar · {resumen.sinBoleta} sin boleta</p>
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="hidden max-w-full overflow-x-auto rounded-xl border bg-white md:block">
        <table className="w-full min-w-[1200px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-700"><tr>{["Trabajador", "Boleta", "Estado", "Accesos", "Último acceso", "IP", "Casilla", "Aceptación al firmar", "Historial"].map((titulo) => <th key={titulo} className="whitespace-nowrap px-4 py-3">{titulo}</th>)}</tr></thead>
          <tbody className="divide-y">
            {filas.map((row) => <Fragment key={`${row.trabajadorId}-${row.boletaId ?? 0}`}><tr>
              <td className="min-w-64 px-4 py-3 font-medium">{nombreCompleto(row)}<div className="text-xs font-normal text-slate-500">DNI {row.dni}{!row.activo ? " · Inactivo" : ""}</div></td>
              <td className="whitespace-nowrap px-4 py-3">{row.boletaId ? `N.º ${row.boletaId}` : "Sin boleta"}</td>
              <td className="whitespace-nowrap px-4 py-3">{estadoTexto(row)}</td>
              <td className="px-4 py-3">{row.accesos}</td>
              <td className="whitespace-nowrap px-4 py-3">{fechaLocal(row.ultimoAcceso)}</td>
              <td className="whitespace-nowrap px-4 py-3">{ipTexto(row)}</td>
              <td className="whitespace-nowrap px-4 py-3">{casillaTexto(row)}</td>
              <td className="whitespace-nowrap px-4 py-3">{row.terminosAceptadosEn ? fechaLocal(row.terminosAceptadosEn) : "—"}</td>
              <td className="whitespace-nowrap px-4 py-3">{row.boletaId && <button type="button" className="font-semibold text-blue-700 underline" onClick={() => void mostrarDetalle(row)}>{detalleId === row.boletaId ? "Ocultar" : "Ver eventos"}</button>}</td>
            </tr>
            {detalleId === row.boletaId && row.boletaId && <tr><td colSpan={9} className="bg-slate-50 px-4 py-3">{historial(row)}</td></tr>}</Fragment>)}
            {!cargando && !filas.length && <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">No hay trabajadores que coincidan con la búsqueda.</td></tr>}
          </tbody>
        </table>
        {cargando && <p className="p-4 text-sm text-slate-500">Cargando trabajadores…</p>}
      </div>
      <div className="space-y-2.5 md:hidden">
        {filas.map((row) => <article key={`${row.trabajadorId}-${row.boletaId ?? 0}`} className="min-w-0 rounded-xl border bg-white p-3.5 shadow-sm">
          <h2 className="break-words font-semibold text-slate-900">{nombreCompleto(row)}</h2>
          <p className="text-xs text-slate-500">DNI {row.dni} · {row.boletaId ? `Boleta N.º ${row.boletaId}` : "Sin boleta"}{!row.activo ? " · Inactivo" : ""}</p>
          <p className="mt-2 text-sm font-medium text-slate-700">{estadoTexto(row)}</p>
          <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t pt-2.5 text-sm">
            <div><dt className="text-xs text-slate-500">Accesos</dt><dd className="font-medium">{row.accesos}</dd></div>
            <div><dt className="text-xs text-slate-500">Último acceso</dt><dd className="font-medium">{fechaLocal(row.ultimoAcceso)}</dd></div>
            <div className="col-span-2"><dt className="text-xs text-slate-500">IP</dt><dd className="break-words font-medium">{ipTexto(row)}</dd></div>
            <div><dt className="text-xs text-slate-500">Casilla</dt><dd>{casillaTexto(row)}</dd></div>
            <div><dt className="text-xs text-slate-500">Aceptación al firmar</dt><dd>{row.terminosAceptadosEn ? fechaLocal(row.terminosAceptadosEn) : "—"}</dd></div>
          </dl>
          {row.boletaId && <button type="button" className="mt-3 font-semibold text-blue-700 underline" onClick={() => void mostrarDetalle(row)}>{detalleId === row.boletaId ? "Ocultar eventos" : "Ver eventos"}</button>}
          {historial(row) && <div className="mt-3">{historial(row)}</div>}
        </article>)}
        {!cargando && !filas.length && <p className="rounded-xl border bg-white p-5 text-center text-sm text-slate-500">No hay trabajadores que coincidan con la búsqueda.</p>}
        {cargando && <p className="rounded-xl border bg-white p-4 text-sm text-slate-500">Cargando trabajadores…</p>}
      </div>
      <p className="text-xs text-slate-500">«Accesos» y «Último acceso» se registran desde que se habilitó esta auditoría. Una IP marcada «firma» procede del registro anterior de firma, no de una visita al enlace. Una consulta del enlace puede proceder de una vista previa del correo; la IP no verifica por sí sola la identidad de quien utilizó el dispositivo. «Red interna» indica que se guardó la IP del router de la empresa y no la del trabajador.</p>
    </main>
  );
}
