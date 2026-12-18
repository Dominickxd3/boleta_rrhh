import { PdfService } from './pdf.service';

describe('Días del PDF', () => {
  it('respeta cero días no laborados aunque exista descuento por falta', () => {
    const servicio = Object.create(PdfService.prototype) as PdfService;
    const detalle = servicio['parseDetalle'](JSON.stringify({
      diasLab: 30, diasNL: 0,
      ingresos: [{ concepto: 'SUELDO BASICO', monto: 1700, movim: '30 DIAS' }],
      descuentos: [{ concepto: 'DESCUENTO POR INASISTENCIA', monto: 10, movim: '1 HORAS' }],
    }));
    expect(detalle.diasNL).toBe(0);
    expect(detalle.descuentos[0].movim).toBe('');
  });

  it('muestra Setiembre al generar PDF desde un detalle antiguo', () => {
    const servicio = Object.create(PdfService.prototype) as PdfService;
    const detalle = servicio['parseDetalle'](JSON.stringify({
      periodoPlanilla: 'MES: 09 - 2026 - Del 01 Septiembre 2026 al 30 Septiembre 2026',
    }));
    expect(detalle.periodoPlanilla).toBe('MES: 09 - 2026 - Del 01 Setiembre 2026 al 30 Setiembre 2026');
  });
});
