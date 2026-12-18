import { NominaService } from './nomina.service';

describe('Movimientos de nómina', () => {
  const servicio = Object.create(NominaService.prototype) as NominaService;

  it('importa 21 días de sueldo y 9 de vacaciones aunque DiaBasico sea cero', () => {
    const base = { totDias: 21, totDiasFalta: 9, DiaBasico: 0, Stip: '01' };
    const filas = [
      { ...base, con_descri: 'SUELDO BASICO', Ingresos: 1190, Horas: 0 },
      { ...base, con_descri: 'REMUNERACION VACACIONAL', Ingresos: 510, Horas: 9 },
    ] as Parameters<NominaService['buildDetalle']>[0];
    const detalle = servicio['buildDetalle'](filas);
    expect(detalle.diasLab).toBe(21);
    expect(detalle.diasNL).toBe(9);
    expect(detalle.ingresos.map((i) => i.movim)).toEqual(['21 DIAS', '9 DIAS']);
    expect(detalle.netoPagar).toBe(1700);
  });

  it('usa la fecha laboral y no la inscripción al régimen para el ingreso', () => {
    const detalle = servicio['buildDetalle']([{
      id_traba: 1, per_fecini: '20180801', reg_fecins: '20011212',
      rem_fecini: '20260901', rem_fecfin: '20260930',
    }] as Parameters<NominaService['buildDetalle']>[0]);
    expect(detalle.fIngreso).toBe('01/08/2018');
  });

  it('genera el periodo de planilla con Setiembre', () => {
    const detalle = servicio['buildDetalle']([{
      rem_fecini: '20260901', rem_fecfin: '20260930',
    }] as Parameters<NominaService['buildDetalle']>[0]);
    expect(detalle.periodoPlanilla).toBe('MES: 09 - 2026 - Del 01 Setiembre 2026 al 30 Setiembre 2026');
  });
});
