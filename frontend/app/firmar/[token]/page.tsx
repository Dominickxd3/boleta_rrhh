"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Clock, Download, Mail } from "lucide-react";
import { apiFetch, API_URL } from "@/lib/api";
import SignatureOnDocument from "@/components/SignatureOnDocument";
import FloatingToolbar, { Icons } from "@/components/FloatingToolbar";
import type { InlineSignatureHandle } from "@/components/InlineSignature";
import BoletaBloques from "@/components/BoletaBloques";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Detalle } from "@/lib/types";

interface InfoFirma {
  boletaId: number;
  trabajador: string;
  dni: string;
  periodo: string;
  anio: number;
  mes: number;
  estado: string;
  yaFirmada: boolean;
  firmaExpira: string | null;
  detalle: Detalle;
}

interface RespuestaFirma {
  mensaje: string;
  urlVer: string;
  correoEstado?: "pendiente";
  pruebaLocal?: boolean;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 1.5;
const ZOOM_STEP = 0.1;

// Bloqueo por inactividad: si el usuario deja la pestaña abierta sin tocar nada,
// se bloquea la firma para no dejar enlaces abiertos indefinidamente.
const INACTIVIDAD_MS = 15 * 60 * 1000;

function VigenciaEnlace({ expira }: { expira: string }) {
  const fecha = new Date(expira);
  const ahora = new Date();
  const ms = Math.max(0, fecha.getTime() - ahora.getTime());
  const horas = Math.floor(ms / 3600000);
  const dias = Math.floor(horas / 24);
  const horasResto = horas % 24;
  const texto = dias > 0 ? `${dias} d ${horasResto} h` : `${horas} h`;

  return (
    <div className="mx-auto flex w-fit max-w-full items-center gap-3 rounded-2xl border border-amber-200/70 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 px-4 py-2.5 shadow-sm">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
        <Clock className="h-5 w-5" />
      </span>
      <div className="min-w-0 leading-tight">
        <p className="text-[10px] font-medium uppercase tracking-wide text-amber-600/80">
          Enlace válido hasta
        </p>
        <p className="truncate text-sm font-semibold text-neutral-800">
          {fecha.toLocaleString("es-PE", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
        Vence en {texto}
      </span>
    </div>
  );
}

export default function FirmarPage() {
  const { token } = useParams<{ token: string }>();
  const sigRef = useRef<InlineSignatureHandle>(null);
  const [info, setInfo] = useState<InfoFirma | null>(null);
  const [firma, setFirma] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<RespuestaFirma | null>(null);
  const [zoom, setZoom] = useState(1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [inactivo, setInactivo] = useState(false);
  const [mostrarTerminos, setMostrarTerminos] = useState(false);
  const [terminosMarcados, setTerminosMarcados] = useState(false);
  const [terminosAbiertos, setTerminosAbiertos] = useState(false);
  const isMobile = useIsMobile();
  const [padWidth, setPadWidth] = useState(300);
  const [cerrada, setCerrada] = useState(false);

  const cerrarPagina = useCallback(() => {
    window.close();
    setTimeout(() => setCerrada(true), 500);
  }, []);

  useEffect(() => {
    if (!resultado || info?.detalle.tipoDocumento !== 'GRATIFICACION') return;
    const timer = setTimeout(cerrarPagina, 8000);
    return () => clearTimeout(timer);
  }, [resultado, info, cerrarPagina]);

  useEffect(() => {
    const calc = () =>
      setPadWidth(Math.min(window.innerWidth - 32, 560));
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      setInactivo(false);
      clearTimeout(timer);
      timer = setTimeout(() => setInactivo(true), INACTIVIDAD_MS);
    };
    const eventos = [
      "pointerdown",
      "pointermove",
      "touchstart",
      "touchmove",
      "keydown",
      "scroll",
      "wheel",
    ];
    eventos.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      eventos.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      try {
        const datos = await apiFetch<InfoFirma>(`/firma/firma/${token}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setInfo(datos);
        setError("");
      } catch (e) {
        if (controller.signal.aborted) return;
        setError((e as Error).message);
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    }
    void cargar();
    return () => controller.abort();
  }, [token]);

  const firmar = useCallback(async () => {
    if (!mostrarTerminos || !terminosMarcados) {
      setError("Debe aceptar los términos y condiciones antes de firmar");
      return;
    }
    if (!firma) {
      setError("Debe dibujar su firma antes de continuar");
      return;
    }
    setError("");
    setEnviando(true);
    try {
      const res = await apiFetch<RespuestaFirma>(`/firma/firma/${token}`, {
        method: "POST",
        body: JSON.stringify({ firma, aceptaTerminos: true }),
      });
      setResultado(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }, [firma, token, mostrarTerminos, terminosMarcados]);

  const revisarFirma = useCallback(() => {
    if (!firma) {
      setError("Debe dibujar su firma antes de continuar");
      return;
    }
    setError("");
    setMostrarTerminos(true);
  }, [firma]);

  const onHistoryChange = useCallback(
    (state: { canUndo: boolean; canRedo: boolean }) => {
      setCanUndo(state.canUndo);
      setCanRedo(state.canRedo);
    },
    [],
  );

  const undo = useCallback(() => sigRef.current?.undo(), []);
  const redo = useCallback(() => sigRef.current?.redo(), []);
  const clearSign = useCallback(() => {
    sigRef.current?.clear();
    setFirma(null);
  }, []);

  const zoomIn = useCallback(
    () =>
      setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 10) / 10)),
    [],
  );
  const zoomOut = useCallback(
    () =>
      setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 10) / 10)),
    [],
  );
  const zoomReset = useCallback(() => setZoom(1), []);

  const actions = useMemo(
    () => [
      {
        id: "undo",
        label: "Deshacer (Ctrl+Z)",
        icon: Icons.undo,
        onClick: undo,
        disabled: !canUndo,
      },
      {
        id: "redo",
        label: "Rehacer (Ctrl+Y)",
        icon: Icons.redo,
        onClick: redo,
        disabled: !canRedo,
      },
      {
        id: "clear",
        label: "Borrar firma",
        icon: Icons.eraser,
        onClick: clearSign,
        disabled: !firma && !canUndo,
        danger: true,
        dividerBefore: true,
      },
      {
        id: "zoom-out",
        label: "Alejar",
        icon: Icons.zoomOut,
        onClick: zoomOut,
        disabled: zoom <= ZOOM_MIN,
        dividerBefore: true,
      },
      {
        id: "zoom-reset",
        label: `Zoom ${Math.round(zoom * 100)}%`,
        icon: Icons.resetZoom,
        onClick: zoomReset,
        disabled: zoom === 1,
      },
      {
        id: "zoom-in",
        label: "Acercar",
        icon: Icons.zoomIn,
        onClick: zoomIn,
        disabled: zoom >= ZOOM_MAX,
      },
      {
        id: "send",
        label: enviando ? "Firmando…" : "Firmar boleta",
        icon: Icons.send,
        onClick: revisarFirma,
        disabled: !firma || enviando,
        loading: enviando,
        primary: true,
        dividerBefore: true,
      },
    ],
    [
      undo,
      redo,
      canUndo,
      canRedo,
      clearSign,
      firma,
      zoom,
      zoomIn,
      zoomOut,
      zoomReset,
      revisarFirma,
      enviando,
    ],
  );

  if (inactivo) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow">
          <h1 className="mb-2 text-xl font-bold text-amber-700">
            Enlace inactivo
          </h1>
          <p className="mb-4 text-gray-600">
            La página estuvo abierta sin actividad durante un tiempo y se
            bloqueó por seguridad. Vuelve a abrir el enlace de firma para
            continuar.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-block rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            Recargar enlace
          </button>
        </div>
      </main>
    );
  }

  const renderTerminos = () => (
    <div id="condiciones" role="dialog" aria-modal="true" aria-label="Confirmación de firma electrónica" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-3 backdrop-blur-[1px] sm:p-6">
      <div className="flex w-full max-w-[520px] max-h-[calc(100dvh-1.5rem)] flex-col overflow-y-auto rounded-xl border border-neutral-200 bg-white p-4 shadow-sm sm:max-h-[calc(100dvh-3rem)] sm:p-5">
        <h1 className="text-lg font-bold text-neutral-900">
          Confirmación de firma electrónica
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-700">
          Antes de continuar, verifique que los datos personales, ingresos,
          descuentos y monto neto a pagar de su boleta sean correctos.
        </p>
        <p id="alcance-aceptacion" className="mt-2 text-xs leading-relaxed text-neutral-600">
          Si encuentra diferencias o tiene alguna consulta, comuníquese con
          Recursos Humanos antes de firmar.
        </p>
        <div className={`mt-3 flex min-h-0 flex-col overflow-hidden rounded-lg border border-neutral-200 ${terminosAbiertos ? "max-h-[360px] flex-1" : "shrink-0"}`}>
          <button
            type="button"
            aria-expanded={terminosAbiertos}
            aria-controls="texto-terminos-firma"
            onClick={() => setTerminosAbiertos((abiertos) => !abiertos)}
            className="shrink-0 cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-bold text-black underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <span
              aria-hidden="true"
              className={`mr-1 inline-block h-0 w-0 border-y-[5px] border-l-[7px] border-y-transparent border-l-current ${terminosAbiertos ? "rotate-90" : ""}`}
            />
            Términos y condiciones de firma electrónica
          </button>
          {terminosAbiertos && (
          <div
            id="texto-terminos-firma"
            role="region"
            aria-label="Términos y condiciones de firma electrónica"
            tabIndex={0}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain border-t border-neutral-200 px-3 py-3 text-sm leading-relaxed text-neutral-700 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <section>
              <h3 className="font-semibold text-neutral-900">1. Acceso y aceptación</h3>
              <p>
                La plataforma de Grupo Pecuario S.A.C. permite consultar, descargar
                y firmar electrónicamente las boletas de pago de los trabajadores.
              </p>
              <p className="mt-2">
                Al marcar la casilla de aceptación y pulsar «Continuar», el
                trabajador acepta las presentes condiciones y confirma el registro
                de la firma electrónica que ha dibujado previamente en el documento.
              </p>
              <p className="mt-2">
                La firma no implica conformidad definitiva con los importes
                registrados ni renuncia al derecho de reclamar diferencias
                remunerativas, conforme al artículo 20 del Decreto Supremo N.º
                001-98-TR y sus modificatorias.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">2. Revisión de la boleta</h3>
              <p>
                Antes de firmar, el trabajador debe revisar sus datos personales,
                documento de identidad, periodo de pago, días registrados,
                remuneraciones, ingresos, descuentos, aportes y monto neto a pagar.
              </p>
              <p className="mt-2">
                Si identifica diferencias o requiere alguna aclaración, podrá
                comunicarse con el área de Recursos Humanos. El trabajador puede
                decidir no firmar y solicitar las aclaraciones correspondientes,
                sin que ello implique renuncia a sus derechos laborales.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">3. Firma voluntaria y personal</h3>
              <p>
                La firma electrónica es una acción voluntaria y personal que debe
                realizar exclusivamente el titular de la boleta.
              </p>
              <p className="mt-2">
                Para completar el procedimiento, el trabajador debe dibujar su
                propia firma, revisar el documento y aceptar las condiciones
                establecidas. Al pulsar «Continuar», el sistema registrará la firma
                previamente dibujada y la incorporará a la boleta de pago
                correspondiente.
              </p>
              <p className="mt-2">
                Marcar únicamente la casilla de aceptación no registra la firma.
                El trabajador debe confirmar expresamente la operación mediante el
                botón «Continuar». La firma electrónica no limita el derecho a
                presentar posteriormente consultas, observaciones o reclamaciones
                laborales.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">4. Confidencialidad y seguridad</h3>
              <p>
                La boleta de pago contiene información personal, laboral y
                remunerativa de carácter confidencial. El enlace enviado al correo
                electrónico del trabajador es individual y no debe compartirse,
                publicarse ni facilitarse a terceros. Cualquier persona que obtenga
                un enlace válido podría acceder al documento.
              </p>
              <p className="mt-2">
                Se recomienda utilizar dispositivos seguros, proteger los documentos
                descargados y cerrar la página al finalizar, especialmente cuando
                se utilicen equipos compartidos.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">5. Registro, tratamiento de datos y conservación</h3>
              <p>
                Al confirmar la firma electrónica, la plataforma registrará la
                imagen de la firma, la fecha y hora de la operación y su asociación
                con la boleta de pago correspondiente. Esta información será
                utilizada para documentar la firma, mantener un registro de la
                operación y facilitar su consulta y verificación posterior.
              </p>
              <p className="mt-2">
                Los datos personales serán tratados por Grupo Pecuario S.A.C.
                conforme a la Ley N.º 29733, Ley de Protección de Datos Personales,
                y su Reglamento, aprobado mediante Decreto Supremo N.º 016-2024-JUS.
              </p>
              <p className="mt-2">
                La boleta firmada se conservará electrónicamente conforme a las
                obligaciones legales aplicables y las políticas de conservación
                informadas al trabajador.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">6. Consulta, descarga y envío del documento</h3>
              <p>
                Una vez registrada correctamente la firma electrónica, el trabajador
                podrá consultar y descargar su boleta mediante el mecanismo de
                acceso habilitado por la plataforma. El sistema intentará enviar
                una copia del documento firmado al correo electrónico registrado.
                Si ocurre un error durante el envío, la firma previamente registrada
                permanecerá conservada y se informará al trabajador sobre la incidencia.
              </p>
              <p className="mt-2">
                El registro de la firma y el envío del correo electrónico son
                operaciones independientes. Una falla en la entrega del correo no
                anula una firma correctamente registrada.
              </p>
            </section>
            <section>
              <h3 className="font-semibold text-neutral-900">7. Derechos del trabajador y atención de consultas</h3>
              <p>
                La firma electrónica de la boleta no implica renuncia a derechos
                laborales ni impide solicitar aclaraciones, comunicar errores o
                reclamar diferencias remunerativas.
              </p>
              <p className="mt-2">
                Si el trabajador no desea continuar con la firma, podrá seleccionar
                «Volver» para regresar a la revisión del documento sin registrar
                la firma. Para consultas, solicitudes de corrección o incidencias
                relacionadas con el acceso, la firma electrónica o el tratamiento
                de sus datos personales, podrá comunicarse con el área de Recursos
                Humanos.
              </p>
            </section>
          </div>
          )}
        </div>
        <label className="mt-3 flex min-w-0 shrink-0 cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 p-3 text-sm font-medium text-neutral-900">
          <input
            type="checkbox"
            checked={terminosMarcados}
            onChange={(event) => {
              const marcada = event.target.checked;
              setTerminosMarcados(marcada);
              void apiFetch(`/firma/firma/${token}/casilla`, {
                method: "POST",
                body: JSON.stringify({ marcada }),
              }).catch(() => {
                // La confirmación final vuelve a registrar la aceptación al firmar.
              });
            }}
            aria-describedby="alcance-aceptacion"
            className="mt-0.5 h-4 w-4 shrink-0 accent-green-600"
          />
          <span className="min-w-0 flex-1 break-words leading-5">He leído y acepto los términos y condiciones. Entiendo que al pulsar «Continuar» se registrará mi firma electrónica en esta boleta.</span>
        </label>
        <div className="mt-3 flex shrink-0 flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!terminosMarcados}
            onClick={firmar}
            className="flex-1 rounded-lg bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {enviando ? "Registrando firma…" : "Continuar"}
          </button>
          <button
            type="button"
            onClick={() => { setMostrarTerminos(false); setTerminosMarcados(false); }}
            className="flex-1 rounded-lg border border-neutral-300 px-4 py-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
          >
            Volver
          </button>
        </div>
      </div>
    </div>
  );

  if (cerrada) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow">
          <h1 className="mb-2 text-xl font-bold text-neutral-700">
            Ya puede cerrar esta pestaña
          </h1>
          <p className="text-sm text-gray-500">
            {resultado?.pruebaLocal ? 'La firma de prueba se completó. Gracias por usar BoletasGP.' : 'Su boleta ya quedó firmada. Gracias por usar BoletasGP.'}
          </p>
        </div>
      </main>
    );
  }

  if (cargando) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Cargando boleta…</p>
      </main>
    );
  }

  if (error && !info) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow">
          <h1 className="mb-2 text-xl font-bold text-gray-900">Enlace no válido</h1>
          <p className="text-gray-500">{error}</p>
        </div>
      </main>
    );
  }

  if (resultado && info) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4 py-8 text-neutral-900">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
            <Check aria-hidden="true" className="h-8 w-8 rounded-full border-2 border-current p-1" />
          </div>
          <h1 className="mb-3 text-xl font-bold">
            {resultado.pruebaLocal ? '¡Firma de prueba completada!' : info.detalle.tipoDocumento === 'GRATIFICACION' ? '¡Gratificación firmada correctamente!' : '¡Boleta firmada correctamente!'}
          </h1>
          <p className="text-sm leading-relaxed text-neutral-700">
            {resultado.pruebaLocal ? 'La firma se ha registrado en la vista local de prueba. Puede consultar el documento firmado de prueba.' : 'Su firma electrónica se registró correctamente y su documento se encuentra disponible para consulta y descarga.'}
          </p>
          <p className="my-6 flex items-start justify-center gap-2 text-left text-sm text-neutral-600">
            <Mail aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            {resultado.pruebaLocal ? 'La base de datos y los correos reales permanecen intactos.' : 'Se está preparando el envío de una copia al correo registrado. Ya puede consultar y descargar su boleta aquí.'}
          </p>
          <a href={resultado.urlVer} className="mb-3 flex w-full items-center justify-center gap-2 rounded-full bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700">
            <Download aria-hidden="true" className="h-4 w-4" />
            {resultado.pruebaLocal ? 'Ver documento de prueba' : 'Ver y descargar mi boleta'}
          </a>
          <button
            type="button"
            onClick={cerrarPagina}
            className="w-full rounded-full border border-neutral-300 px-4 py-3 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
          >
            Cerrar
          </button>
          {info.detalle.tipoDocumento === 'GRATIFICACION' && <p className="mt-3 text-xs text-neutral-500">Esta pestaña intentará cerrarse automáticamente.</p>}
        </div>
      </main>
    );
  }

  if (info?.yaFirmada) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl bg-white p-8 text-center shadow">
          <h1 className="mb-2 text-xl font-bold text-amber-700">
            Esta boleta ya fue firmada
          </h1>
          <p className="text-gray-600">
            Solo se puede firmar una vez. Si necesita ver su documento, use el
            enlace de consulta enviado por Recursos Humanos.
          </p>
        </div>
      </main>
    );
  }


  if (isMobile) {
    return (
      <main
        className="flex flex-col bg-neutral-100"
        style={{ height: "100dvh" }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {info!.firmaExpira && (
            <div className="mb-3">
              <VigenciaEnlace expira={info!.firmaExpira} />
            </div>
          )}
          <BoletaBloques
            ref={sigRef}
            representantePath={`/firma/firma/${token}/representante`}
            detalle={info!.detalle}
            trabajador={info!.trabajador}
            dni={info!.dni}
            periodo={info!.periodo}
            boletaId={info!.boletaId}
            firma={firma}
            padWidth={padWidth}
            canUndo={canUndo}
            onFirmaChange={setFirma}
            onHistoryChange={onHistoryChange}
            onUndo={undo}
            onClear={clearSign}
          />
        </div>

        <div className="border-t border-neutral-200 bg-white px-4 py-3">
          {error && (
            <p className="mb-2 text-center text-sm text-red-600">{error}</p>
          )}
          <button
            type="button"
            onClick={revisarFirma}
            disabled={!firma || enviando}
            className="h-12 w-full rounded-xl bg-green-600 text-sm font-semibold text-white disabled:opacity-50"
          >
            {enviando ? "Firmando…" : "Firmar boleta"}
          </button>
        </div>
        {mostrarTerminos && renderTerminos()}
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-100 py-6">
      <div className="mx-auto max-w-3xl px-4 pb-2">
        {info!.firmaExpira && (
          <VigenciaEnlace expira={info!.firmaExpira} />
        )}
      </div>
      <div className="flex justify-center overflow-auto px-4">
        <div
          className="origin-top transition-transform duration-200"
          style={{ transform: `scale(${zoom})` }}
        >
          <SignatureOnDocument
            ref={sigRef}
            pdfUrl={`${API_URL}/firma/firma/${token}/pdf`}
            onChange={setFirma}
            onHistoryChange={onHistoryChange}
          />
        </div>
      </div>

      {error && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-[60] -translate-x-1/2">
          <p className="rounded-full bg-red-600 px-4 py-2 text-sm text-white shadow-lg">
            {error}
          </p>
        </div>
      )}

      <FloatingToolbar
        actions={actions}
        hint={
          canUndo
            ? undefined
            : "Firme sobre la línea · Deshacer / Rehacer por trazo"
        }
      />
      {mostrarTerminos && renderTerminos()}
    </main>
  );
}
