import { movimientoSueldoBasico, normalizarDiasBoleta } from './dias-boleta';

describe('Días del sueldo básico', () => {
  it.each([21, 30, 15, 0])('usa los %i días laborados sin volver a descontar ausencias', (diasLab) => {
    const detalle = {
      diasLab, diasNL: 9,
      ingresos: [
        { concepto: 'SUELDO BASICO', monto: 1190, movim: '12 DIAS' },
        { concepto: 'REMUNERACION VACACIONAL', monto: 510, movim: '9 DIAS' },
      ],
    };
    const corregido = normalizarDiasBoleta(detalle);
    expect(corregido.ingresos[0]).toEqual({ concepto: 'SUELDO BASICO', monto: 1190, movim: `${diasLab} DIAS` });
    expect(corregido.ingresos[1]).toEqual(detalle.ingresos[1]);
    expect(detalle.ingresos[0].movim).toBe('12 DIAS');
    expect(normalizarDiasBoleta(corregido)).toEqual(corregido);
  });

  it('reconoce tildes, espacios y mayúsculas', () => {
    expect(movimientoSueldoBasico(' sueldo  básico ', 21)).toBe('21 DIAS');
  });

  it.each([undefined, null, '', 'incorrecto', Infinity])('conserva el movimiento si faltan días válidos (%s)', (diasLab) => {
    const detalle = { diasLab, ingresos: [{ concepto: 'SUELDO BASICO', movim: '12 DIAS' }] };
    expect(normalizarDiasBoleta(detalle)).toEqual(detalle);
  });
});
