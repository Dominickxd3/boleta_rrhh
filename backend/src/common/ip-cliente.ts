/**
 * IP del cliente detrás de IIS/ARR y del router.
 * IIS añade el puerto ("1.2.3.4:5678") en X-Forwarded-For; aquí se quita.
 * Se prefiere la primera IP pública de la cadena; si todas son internas
 * (el router hace NAT), se devuelve la primera, sin puerto.
 */

type Cabeceras = Record<string, string | string[] | undefined>;

export function normalizarIp(valor: string | null | undefined): string | null {
  let ip = String(valor ?? '').trim();
  if (!ip || ip.toLowerCase() === 'unknown') return null;
  const bracket = /^\[([^\]]+)\](?::\d+)?$/.exec(ip); // [::1]:443
  if (bracket) ip = bracket[1];
  else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(':')); // 1.2.3.4:5678
  if (ip.toLowerCase().startsWith('::ffff:') && ip.includes('.')) ip = ip.slice(7);
  return ip || null;
}

export function esIpInterna(ip: string): boolean {
  if (/^(10\.|127\.|192\.168\.|169\.254\.)/.test(ip)) return true;
  const m = /^172\.(\d+)\./.exec(ip);
  if (m && Number(m[1]) >= 16 && Number(m[1]) <= 31) return true;
  const v6 = ip.toLowerCase();
  return v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80');
}

function primera(h: string | string[] | undefined): string[] {
  const v = Array.isArray(h) ? h.join(',') : h;
  return v ? v.split(',') : [];
}

export function ipCliente(headers: Cabeceras, remota?: string | null): string | null {
  const candidatas = [
    ...primera(headers['cf-connecting-ip']),
    ...primera(headers['x-real-ip']),
    ...primera(headers['x-forwarded-for']),
    remota ?? '',
  ]
    .map(normalizarIp)
    .filter((ip): ip is string => Boolean(ip));
  return candidatas.find((ip) => !esIpInterna(ip)) ?? candidatas[0] ?? null;
}
