// Plantillas HTML de los correos a trabajadores.
// HTML para clientes de correo: tablas y estilos en línea, sin SVG ni CSS externo.

import type { IconoCorreo } from './iconos-correo';

/** Content-ID de un ícono adjunto en línea (ver iconos-correo.ts). */
export function cidIcono(nombre: IconoCorreo): string {
  return `ic-${nombre}`;
}

/** Íconos que usa un HTML ya armado, para adjuntar solo esos. */
export function iconosUsados(html: string): IconoCorreo[] {
  const usados = new Set<IconoCorreo>();
  for (const m of html.matchAll(/cid:ic-([A-Za-z]+)/g))
    usados.add(m[1] as IconoCorreo);
  return [...usados];
}

function img(nombre: IconoCorreo, px: number, estilo = ''): string {
  return `<img src="cid:${cidIcono(nombre)}" width="${px}" height="${px}" alt="" style="display:inline-block;width:${px}px;height:${px}px;border:0;vertical-align:middle;${estilo}">`;
}

/** Content-ID del logo adjunto en línea (ver ADJUNTO_LOGO en mail.service.ts). */
export const CID_LOGO = 'logo-gp';

const FUENTE =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const NAVY = '#1e2a55';
const TEXTO = '#111827';
const GRIS = '#6b7280';
const GRIS_CLARO = '#9ca3af';
const LINEA = '#e5e7eb';
const FONDO_SUAVE = '#f4f4f5';
const VERDE = '#15803d';

export function escaparHtml(valor: string): string {
  return valor.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}

/** "DOMINICK SALIM" → "Dominick". Vacío si no hay nombre. */
export function primerNombre(nombres?: string | null): string {
  const primero = (nombres || '').trim().split(/\s+/)[0] || '';
  if (!primero) return '';
  return (
    primero.charAt(0).toLocaleUpperCase('es') +
    primero.slice(1).toLocaleLowerCase('es')
  );
}

function saludo(nombres?: string | null): string {
  const nombre = primerNombre(nombres);
  return nombre ? `Hola, ${escaparHtml(nombre)}.` : 'Hola.';
}

function separador(margen = '24px 0'): string {
  return `<tr><td style="padding:${margen}"><div style="height:1px;line-height:1px;background:${LINEA}">&nbsp;</div></td></tr>`;
}

function icono(nombre: IconoCorreo, fondo = '#ffffff', borde = LINEA): string {
  return `<td width="36" valign="middle" style="width:36px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td width="34" height="34" align="center" valign="middle" style="width:34px;height:34px;border:1px solid ${borde};border-radius:8px;background:${fondo}">${img(nombre, 18)}</td>
    </tr></table>
  </td>`;
}

function filaDato(etiqueta: string, valor: string, colorValor = TEXTO): string {
  return `<tr>
    <td style="padding:5px 0;font-size:13px;color:${GRIS}">${etiqueta}</td>
    <td align="right" style="padding:5px 0;font-size:13px;color:${colorValor};font-weight:600">${valor}</td>
  </tr>`;
}

function marco(contenido: string, anio: string, preencabezado: string): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${FONDO_SUAVE}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preencabezado}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FONDO_SUAVE}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;font-family:${FUENTE};color:${TEXTO}">
<tr><td style="padding:28px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr><td>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td valign="middle" style="padding-right:10px"><img src="cid:${CID_LOGO}" width="40" height="40" alt="Grupo Pecuario" style="display:block;width:40px;height:40px;border:0"></td>
          <td valign="middle" style="font-size:17px;font-weight:600;color:${NAVY};letter-spacing:-0.2px">Grupo Pecuario.</td>
        </tr></table>
      </td>
      <td align="right" style="font-size:11px;color:${GRIS};letter-spacing:0.6px;text-transform:uppercase">Recursos Humanos</td>
    </tr></table>
  </td></tr>
  ${separador('20px 0 24px')}
  ${contenido}
  ${separador('24px 0 20px')}
  <tr><td style="padding-bottom:28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td>
        <div style="font-size:13px;font-weight:600;color:${TEXTO}">Grupo Pecuario S.A.C.</div>
        <div style="font-size:12px;color:${GRIS};margin-top:2px">Comunicación interna · ${anio}</div>
      </td>
      <td align="right" valign="middle">${img('escudo', 18)}</td>
    </tr></table>
  </td></tr>
</table>
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

function ayuda(titulo: string, legal: string): string {
  return `<tr><td>
    <div style="font-size:13px;font-weight:600;color:${TEXTO}">${titulo}</div>
    <div style="font-size:13px;color:${GRIS};margin-top:4px;line-height:1.5">Si tienes consultas sobre tu documento, comunícate con el área de Recursos Humanos.</div>
    <div style="font-size:11px;color:${GRIS_CLARO};margin-top:14px;line-height:1.5">${legal}</div>
  </td></tr>`;
}

export interface DatosDocumento {
  /** Ej. "Boleta de gratificación" o "Boleta de pago". */
  documento: string;
  /** Ej. "Diciembre 2026". */
  periodo: string;
  anio: string;
  nombres?: string | null;
}

/** Correo "tu documento ya está disponible", con el enlace para consultarlo y firmarlo. */
export function htmlDocumentoDisponible(
  d: DatosDocumento & { url: string; horas: number; esGratificacion: boolean },
): string {
  const doc = escaparHtml(d.documento);
  const periodo = escaparHtml(d.periodo);
  const url = escaparHtml(d.url);
  const titulo = d.esGratificacion
    ? 'Tu gratificación<br>ya está disponible.'
    : 'Tu boleta de pago<br>ya está disponible.';
  const contenido = `
  <tr><td style="font-size:11px;color:${GRIS};letter-spacing:0.6px;text-transform:uppercase">Documentos laborales / ${escaparHtml(d.anio)}</td></tr>
  <tr><td style="padding-top:8px;font-size:24px;line-height:1.25;font-weight:600;color:${TEXTO};letter-spacing:-0.3px">${titulo}</td></tr>
  <tr><td style="padding-top:8px;font-size:14px;color:${GRIS}">${periodo.replace(' ', ' de ')}</td></tr>
  <tr><td style="padding-top:22px;font-size:14px;font-weight:600">${saludo(d.nombres)}</td></tr>
  <tr><td style="padding-top:10px;font-size:14px;line-height:1.6;color:#374151">Ya puedes consultar tu ${doc.toLowerCase()} y, si lo deseas, firmarla electrónicamente desde nuestra plataforma.</td></tr>
  <tr><td style="padding-top:18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FONDO_SUAVE};border-radius:10px">
      <tr><td style="padding:14px 14px 0">
        <a href="${url}" style="text-decoration:none;color:${TEXTO}">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          ${icono('documento')}
          <td style="padding-left:10px">
            <div style="font-size:14px;font-weight:600;color:${TEXTO}">${doc}</div>
            <div style="font-size:12px;color:${GRIS};margin-top:2px">${periodo}</div>
          </td>
          <td align="right" valign="top">${img('flecha', 14)}</td>
        </tr></table>
        </a>
      </td></tr>
      <tr><td style="padding:12px 14px 0"><div style="height:1px;line-height:1px;background:#e4e4e7">&nbsp;</div></td></tr>
      <tr><td style="padding:8px 14px 10px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filaDato('Disponibilidad', 'Lista para consultar', VERDE)}</table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding-top:16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td align="center" bgcolor="#18181b" style="border-radius:8px">
        <a href="${url}" style="display:block;padding:14px 20px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;font-family:${FUENTE}">Consultar documento&nbsp;&nbsp;${img('flechaBoton', 14, 'margin-top:-2px')}</a>
      </td>
    </tr></table>
  </td></tr>
  <tr><td align="center" style="padding-top:14px;font-size:12px;color:${GRIS}">${img('candado', 13, 'margin:-2px 4px 0 0')}Enlace personal · Válido durante ${d.horas} horas</td></tr>
  ${separador()}
  ${ayuda('Estamos para ayudarte.', 'La consulta y firma de la boleta no implican conformidad con los importes registrados ni renuncia a tus derechos laborales, conforme al D.S. N.º 001-98-TR.')}`;
  return marco(
    contenido,
    d.anio,
    `Tu ${doc.toLowerCase()} de ${periodo} ya está disponible.`,
  );
}

/** Correo "todo listo, tu boleta está firmada", con el PDF cifrado adjunto. */
export function htmlDocumentoFirmado(d: DatosDocumento): string {
  const doc = escaparHtml(d.documento);
  const periodo = escaparHtml(d.periodo);
  const contenido = `
  <tr><td>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td width="44" height="44" align="center" valign="middle" style="width:44px;height:44px;border-radius:22px;background:#e8f5ec">${img('check', 22)}</td>
    </tr></table>
  </td></tr>
  <tr><td style="padding-top:16px;font-size:24px;line-height:1.25;font-weight:600;color:${TEXTO};letter-spacing:-0.3px">Todo listo.<br>Tu boleta está firmada.</td></tr>
  <tr><td style="padding-top:8px;font-size:14px;color:${GRIS}">La firma electrónica se registró correctamente.</td></tr>
  <tr><td style="padding-top:22px;font-size:14px;font-weight:600">${saludo(d.nombres)}</td></tr>
  <tr><td style="padding-top:10px;font-size:14px;line-height:1.6;color:#374151">Adjuntamos una copia de tu ${doc.toLowerCase()} firmada para que puedas conservarla y consultarla cuando lo necesites.</td></tr>
  <tr><td style="padding-top:18px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINEA};border-radius:10px">
      <tr><td style="padding:14px 14px 0">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          ${icono('documentoFirmado', FONDO_SUAVE, FONDO_SUAVE)}
          <td style="padding-left:10px">
            <div style="font-size:14px;font-weight:600;color:${TEXTO}">${doc}</div>
            <div style="font-size:12px;color:${GRIS};margin-top:2px">${periodo} · PDF adjunto</div>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:12px 14px 0"><div style="height:1px;line-height:1px;background:${LINEA}">&nbsp;</div></td></tr>
      <tr><td style="padding:8px 14px 10px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${filaDato('Estado del documento', `${img('checkCirculo', 13, 'margin:-2px 4px 0 0')}Firmado`, VERDE)}
          ${filaDato('Protección del archivo', 'PDF cifrado')}
        </table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding-top:14px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FONDO_SUAVE};border-radius:10px">
      <tr><td style="padding:14px">
        <div style="font-size:13px;font-weight:600;color:${TEXTO}">${img('candadoOscuro', 14, 'margin:-3px 6px 0 0')}Tu documento está protegido</div>
        <div style="font-size:13px;color:#374151;margin-top:6px;line-height:1.5">Para abrir el PDF adjunto, utiliza tu número de DNI sin espacios ni guiones.</div>
      </td></tr>
    </table>
  </td></tr>
  ${separador()}
  ${ayuda('¿Tienes alguna consulta?', 'La firma electrónica no implica renuncia a tus derechos laborales ni al derecho de reclamar diferencias remunerativas.')}`;
  return marco(
    contenido,
    d.anio,
    `Tu ${doc.toLowerCase()} de ${periodo} quedó firmada. Te adjuntamos la copia.`,
  );
}
