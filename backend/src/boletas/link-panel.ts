import { createHmac, timingSafeEqual } from 'node:crypto';

/** Enlace independiente del token de correo; tokenVer se renueva al firmar o revertir. */
export function tokenPanel(id: number, tokenVer: string): string {
  const firma = createHmac('sha256', tokenVer).update(`firma-panel:${id}`).digest('base64url');
  return `panel.${id}.${firma}`;
}

export function validarTokenPanel(token: string, id: number, tokenVer: string): boolean {
  const esperado = Buffer.from(tokenPanel(id, tokenVer));
  const recibido = Buffer.from(token);
  return esperado.length === recibido.length && timingSafeEqual(esperado, recibido);
}
