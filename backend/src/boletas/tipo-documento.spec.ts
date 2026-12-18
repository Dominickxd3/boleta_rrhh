import { BoletasService } from './boletas.service';
import { cierreGratificacion, semestreGratificacion, tipoDocumentoJson } from './tipo-documento';

describe('Gratificaciones', () => {
  const mensual = { ingresos: [{ concepto: 'SUELDO BASICO', monto: 1700 }] };
  const gratificacion = {
    ingresos: [
      { concepto: 'GRATIF F.PATRIAS NAVIDAD LEY 3', monto: 1690.56 },
      { concepto: 'BONIF. EXTRAORD. LEY 30334', monto: 152.15 },
    ],
    netoPagar: 1842.71,
    periodoTexto: '12/2026 - Del 01/12/2026 Al 15/12/2026',
  };

  it('identifica los semestres de referencia de julio y diciembre', () => {
    expect(semestreGratificacion('202607')).toBe('FIESTAS PATRIAS 2026 - ENERO A JUNIO 2026');
    expect(semestreGratificacion('202612')).toBe('NAVIDAD 2026 - JULIO A DICIEMBRE 2026');
    expect(semestreGratificacion('202606')).toBeUndefined();
  });

  it('reconoce snapshots previos al módulo y su fecha de cierre', () => {
    expect(tipoDocumentoJson(JSON.stringify(mensual))).toBe('MENSUAL');
    expect(tipoDocumentoJson(JSON.stringify(gratificacion))).toBe('GRATIFICACION');
    expect(cierreGratificacion(JSON.stringify(gratificacion))).toBe('20261215');
  });

  it('genera la gratificación junto a la boleta mensual firmada sin duplicarla', async () => {
    const firmada = { id: 1, trabajadorId: 7, periodo: '202612', estado: 'FIRMADA', detalleJson: JSON.stringify(mensual) };
    const registros: Record<string, unknown>[] = [firmada];
    const repo = {
      find: jest.fn(async () => registros),
      create: jest.fn((documento: Record<string, unknown>) => ({ ...documento, id: 2 })),
      save: jest.fn(async (documento: Record<string, unknown>) => {
        if (!registros.includes(documento)) registros.push(documento);
        return documento;
      }),
    };
    const servicio = Object.assign(Object.create(BoletasService.prototype) as BoletasService, {
      repo, config: { get: (_clave: string, valor: string) => valor }, cachéPorArea: new Map(),
    });
    const detalle = { ...gratificacion, tipoDocumento: 'GRATIFICACION', correl: '14' };
    const nueva = await servicio.crearDesdeNomina(7, '202612', detalle);
    expect(nueva?.tipo).toBe('GRATIFICACION');
    expect(registros).toHaveLength(2);
    expect(firmada.detalleJson).toBe(JSON.stringify(mensual));
    expect(await servicio.crearDesdeNomina(7, '202612', detalle)).toBeNull();
    expect(registros).toHaveLength(2);
  });
});
