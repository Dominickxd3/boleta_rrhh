import { Boleta } from './boleta.entity';
import { BoletasService } from './boletas.service';
import { EventBusService } from '../events/event-bus.service';
import { FirmaService } from '../firma/firma.service';
import { tokenPanel } from './link-panel';

describe('Firma en la vista local', () => {
  const anterior = process.env.LOCAL_READ_ONLY;
  afterEach(() => {
    if (anterior === undefined) delete process.env.LOCAL_READ_ONLY;
    else process.env.LOCAL_READ_ONLY = anterior;
  });

  it('completa la firma de prueba sin guardar archivos ni enviar correo', async () => {
    process.env.LOCAL_READ_ONLY = 'true';
    const boleta = { id: 8, periodo: '202612', anio: 2026, mes: 12, estado: 'PENDIENTE', tokenVer: 'verificacion-prueba' } as Boleta;
    const repo = { findOne: jest.fn().mockResolvedValue(boleta), save: jest.fn() };
    const pdf = { generarBoleta: jest.fn(), guardarEnDisco: jest.fn() };
    const boletas = {
      aplicarFirmaPrueba: (b: Boleta) => b,
      registrarFirmaPrueba: jest.fn((b: Boleta) => ({ ...b, estado: 'FIRMADA', fechaFirmado: new Date(), firmaPrueba: true })),
      nombreTrabajador: () => 'Trabajador de prueba',
    };
    const servicio = Object.assign(Object.create(FirmaService.prototype) as FirmaService, {
      repo, pdf, boletas, config: { get: () => 'http://127.0.0.1:3100' },
    });
    const resultado = await servicio.firmar(tokenPanel(boleta.id, boleta.tokenVer!), 'data:image/png;base64,cHJ1ZWJh', undefined, true);
    expect(resultado).toMatchObject({ pruebaLocal: true });
    expect(repo.save).not.toHaveBeenCalled();
    expect(pdf.guardarEnDisco).not.toHaveBeenCalled();
    expect(boletas.registrarFirmaPrueba).toHaveBeenCalledTimes(1);
  });

  it('actualiza la boleta y los contadores del panel sin cambiar el registro original', () => {
    process.env.LOCAL_READ_ONLY = 'true';
    const events = new EventBusService();
    const item = { id: 8, estado: 'PENDIENTE', firmaPrueba: false };
    const area = { boletas: [item], firmadas: 0, pendientes: 1 };
    const servicio = Object.assign(Object.create(BoletasService.prototype) as BoletasService, {
      firmasPrueba: new Map(),
      cachéPorArea: new Map([['2026-12--GRATIFICACION', { expira: Date.now() + 10000, data: { total: 1, areas: [area] } }]]),
      events,
    });
    servicio.onModuleInit();
    const boleta = { id: 8, periodo: '202612', anio: 2026, mes: 12, estado: 'PENDIENTE' } as Boleta;
    const prueba = servicio.registrarFirmaPrueba(boleta, 'data:image/png;base64,cHJ1ZWJh');
    expect(prueba.estado).toBe('FIRMADA');
    expect(prueba.firmaPrueba).toBe(true);
    expect(boleta.estado).toBe('PENDIENTE');
    expect(item.estado).toBe('FIRMADA');
    expect(item.firmaPrueba).toBe(true);
    expect(area.firmadas).toBe(1);
    expect(area.pendientes).toBe(0);
    expect(servicio.aplicarFirmaPrueba(boleta).estado).toBe('FIRMADA');
  });
});
