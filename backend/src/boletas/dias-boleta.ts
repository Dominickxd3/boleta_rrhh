/** totDias/diasLab ya contiene los días laborados, sin vacaciones ni faltas. */
export function movimientoSueldoBasico(concepto: string, dias: unknown): string | undefined {
  const nombre = concepto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toUpperCase();
  if (nombre !== 'SUELDO BASICO' || dias == null || dias === '') return undefined;
  const numero = Number(dias);
  if (!Number.isFinite(numero)) return undefined;
  return `${Math.round(Math.max(0, numero))} DIAS`;
}

/** Corrige también los movimientos históricos sin alterar importes ni el snapshot. */
export function normalizarDiasBoleta<T extends {
  diasLab?: unknown;
  ingresos?: { concepto: string; movim?: string }[];
}>(detalle: T): T {
  if (!detalle || !Array.isArray(detalle.ingresos)) return detalle;
  return {
    ...detalle,
    ingresos: detalle.ingresos.map((item) => {
      const movim = movimientoSueldoBasico(item.concepto, detalle.diasLab);
      return movim === undefined ? item : { ...item, movim };
    }),
  };
}
