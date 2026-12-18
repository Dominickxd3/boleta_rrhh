import { NominaService } from './nomina.service';

describe('Importación de planilla y trabajadores nuevos', () => {
  it('crea como inactivo al trabajador que solo aparece en la planilla', async () => {
    const creados: Record<string, unknown>[] = [];
    const servicio = Object.create(NominaService.prototype) as NominaService;
    Object.assign(servicio, {
      logger: { log: jest.fn(), warn: jest.fn() },
      config: { get: (_k: string, d: string) => d },
      dataSource: {
        query: jest.fn().mockResolvedValue([
          {
            id_traba: 7,
            id_concep: 1,
            tra_nrodni: '12345678',
            tra_nombre: 'ANA',
            tra_apepat: 'PEREZ',
            tra_apemat: 'DIAZ',
            cc_descri: 'COM LOGISTICA',
            rem_fecini: '20200701',
            rem_fecfin: '20201215',
          },
        ]),
      },
      workers: {
        findAll: jest.fn().mockResolvedValue([]),
        create: jest.fn(async (dto: Record<string, unknown>) => {
          creados.push(dto);
          return { id: 1, ...dto };
        }),
      },
      boletas: { crearDesdeNomina: jest.fn().mockResolvedValue({ id: 99 }) },
      auditoria: { registrar: jest.fn() },
      enSerie: (fn: () => Promise<unknown>) => fn(),
    });

    const res = await servicio.importar('202012', '14');

    expect(res.trabajadoresCreados).toBe(1);
    expect(creados[0]).toMatchObject({ dni: '12345678', activo: false });
  });
});

describe('Tipo de documento al importar', () => {
  const armar = (tipoErp: unknown[]) => {
    const crear = jest.fn().mockResolvedValue({ id: 1 });
    const servicio = Object.create(NominaService.prototype) as NominaService;
    Object.assign(servicio, {
      logger: { log: jest.fn(), warn: jest.fn() },
      config: { get: (_k: string, d: string) => d },
      dataSource: {
        query: jest.fn((consulta: string) =>
          consulta.includes('MA002101')
            ? Promise.resolve(tipoErp)
            : Promise.resolve([
                // Concepto 19 = SEGURO VIDA LEY en planillas mensuales
                {
                  id_traba: 7,
                  id_concep: 19,
                  con_descri: 'SEGURO VIDA LEY 18 A 36 AÑOS',
                  tra_nrodni: '12345678',
                  rem_fecini: '20251001',
                  rem_fecfin: '20251031',
                },
              ]),
        ),
      },
      workers: {
        findAll: jest.fn().mockResolvedValue([{ id: 3, dni: '12345678' }]),
        create: jest.fn(),
      },
      boletas: { crearDesdeNomina: crear },
      auditoria: { registrar: jest.fn() },
      enSerie: (fn: () => Promise<unknown>) => fn(),
    });
    return { servicio, crear };
  };

  it('usa el tipo del periodo del ERP, no los códigos de concepto', async () => {
    const { servicio, crear } = armar([{ tipo: 'MENSUAL' }]);
    await servicio.importar('202510', '10');
    expect(crear.mock.calls[0][2]).toMatchObject({ tipoDocumento: 'MENSUAL' });
  });

  it('marca gratificación cuando el ERP lo indica', async () => {
    const { servicio, crear } = armar([{ tipo: 'GRATIFICACION' }]);
    await servicio.importar('202512', '14');
    expect(crear.mock.calls[0][2]).toMatchObject({
      tipoDocumento: 'GRATIFICACION',
    });
  });
});
