export type TipoDocumento = 'MENSUAL' | 'GRATIFICACION';

// Los documentos anteriores al módulo conservan sus conceptos originales.
export function tipoDocumento(detalle: unknown): TipoDocumento {
  const d = detalle as { tipoDocumento?: TipoDocumento; ingresos?: { concepto?: string }[] } | null;
  if (d?.tipoDocumento === 'GRATIFICACION' || d?.tipoDocumento === 'MENSUAL') return d.tipoDocumento;
  return d?.ingresos?.some((i) => /^GRATIF(?:\.|\s)\s*(?:F\.?\s*PATRIAS|NAVIDAD)/i.test(i.concepto ?? ''))
    ? 'GRATIFICACION' : 'MENSUAL';
}

export function tipoDocumentoJson(json: string): TipoDocumento {
  try { return tipoDocumento(JSON.parse(json)); } catch { return 'MENSUAL'; }
}

// SQL Server de BoletaRRHH no admite JSON_VALUE; el snapshot se guarda con JSON.stringify.
export const condicionGratificacion = `(CONVERT(nvarchar(max), b.detalle_json) LIKE '%"tipoDocumento":"GRATIFICACION"%' OR
  (CONVERT(nvarchar(max), b.detalle_json) NOT LIKE '%"tipoDocumento":"MENSUAL"%' AND
   (CONVERT(nvarchar(max), b.detalle_json) LIKE '%"concepto":"GRATIF F.PATRIAS NAVIDAD%' OR
    CONVERT(nvarchar(max), b.detalle_json) LIKE '%"concepto":"GRATIF. F. PATRIAS%' OR
    CONVERT(nvarchar(max), b.detalle_json) LIKE '%"concepto":"GRATIF. NAVIDAD%')))`;

export function semestreGratificacion(periodo: string): string | undefined {
  const anio = periodo.slice(0, 4);
  const mes = periodo.slice(4, 6);
  if (mes === '07') return `FIESTAS PATRIAS ${anio} - ENERO A JUNIO ${anio}`;
  if (mes === '12') return `NAVIDAD ${anio} - JULIO A DICIEMBRE ${anio}`;
  return undefined;
}

export function cierreGratificacion(json: string): string | undefined {
  try {
    const d = JSON.parse(json);
    if (/^\d{8}$/.test(d.fechaFinPeriodo ?? '')) return d.fechaFinPeriodo;
    const fecha = String(d.periodoTexto ?? '').match(/Al (\d{2})\/(\d{2})\/(\d{4})/i);
    return fecha ? `${fecha[3]}${fecha[2]}${fecha[1]}` : undefined;
  } catch { return undefined; }
}
